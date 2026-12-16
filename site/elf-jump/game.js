(() => {
  "use strict";

  const STORAGE_KEY = "elf_jump_scores_v1";
  const WORLD_W = 420;
  const GRAVITY = 1380;
  const JUMP_VY = -645;
  const BOOST_VY = -1020;
  const MOVE_SPEED = 360;
  const PIXELS_PER_METER = 18;

  // Height thresholds for introducing new candy-cane types
  const MOVING_UNLOCK_M = 80;
  const BREAKABLE_UNLOCK_M = 180;

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const startPrompt = document.getElementById("start-prompt");
  const gameoverCard = document.getElementById("gameover-card");
  const goScore = document.getElementById("go-score");
  const goMeta = document.getElementById("go-meta");
  const btnRetry = document.getElementById("btn-retry");
  const btnSound = document.getElementById("btn-sound");
  const btnScores = document.getElementById("btn-scores");
  const scoresOverlay = document.getElementById("scores-overlay");
  const btnCloseScores = document.getElementById("btn-close-scores");
  const btnScoresOk = document.getElementById("btn-scores-ok");
  const btnResetScores = document.getElementById("btn-reset-scores");
  const statBest = document.getElementById("stat-best");
  const statJumps = document.getElementById("stat-jumps");
  const topList = document.getElementById("top-list");

  // Audio synth
  let soundOn = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(f1, f2, dur, type = "sine", vol = 0.11) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  const sfxBounce = () => playTone(320, 620, 0.1, "triangle", 0.12);
  const sfxSnap = () => {
    playTone(300, 110, 0.14, "sawtooth", 0.12);
    playTone(540, 240, 0.09, "square", 0.08);
  };
  const sfxBoost = () => {
    playTone(440, 1180, 0.22, "triangle", 0.14);
    setTimeout(() => playTone(880, 1560, 0.16, "sine", 0.1), 70);
  };
  const sfxFall = () => playTone(380, 75, 0.38, "sawtooth", 0.14);

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { best: 0, totalJumps: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        best: Number(p.best) || 0,
        totalJumps: Number(p.totalJumps) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { best: 0, totalJumps: 0, top: [] };
    }
  }

  function saveScores(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage errors
    }
  }

  let scores = loadScores();

  // Viewport (vertical play column centered cleanly on desktop, full width on mobile)
  let width = 0;
  let height = 0;
  let dpr = 1;
  let colScale = 1;
  let colOffX = 0;
  let viewH = 640;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    // Keep playfield ~420px logical width; cap column width on wide desktops
    const targetDisplayW = Math.min(width, Math.max(360, height * 0.66));
    colScale = targetDisplayW / WORLD_W;
    colOffX = (width - WORLD_W * colScale) / 2;
    viewH = height / colScale;
  }

  // State
  let state = "PLAYING"; // PLAYING | DEAD
  let hasMoved = false;
  let score = 0;
  let runJumps = 0;
  let cameraY = 0; // decreases as elf climbs upward (negative Y is up)
  let startY = 0;
  let highestPlatY = 0;
  let animTime = 0;
  let lastTs = 0;

  const elf = {
    x: WORLD_W / 2,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 1,
    squash: 0,
  };

  let platforms = [];
  let brokenHalves = [];
  let particles = [];
  let popups = [];
  let stars = [];
  let snowflakes = [];

  // Input state
  const keys = { left: false, right: false };
  let pointerDir = 0; // -1 | 0 | 1

  function initScenery() {
    stars = Array.from({ length: 55 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random(),
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));
    snowflakes = Array.from({ length: 48 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * 700,
      r: 1.2 + Math.random() * 2,
      vy: 25 + Math.random() * 40,
      vx: -8 - Math.random() * 14,
    }));
  }

  function createPlatform(y, forceType = null, prevType = "static") {
    const heightM = Math.max(0, Math.floor((startY - y) / PIXELS_PER_METER));
    const w = Math.max(60, 76 - Math.min(14, heightM * 0.02));
    const x = 14 + Math.random() * (WORLD_W - w - 28);

    let type = forceType || "static";
    if (!forceType) {
      const r = Math.random();
      // Never spawn two breakable canes in a row so every climb path stays 100% reachable
      const breakChance =
        prevType !== "breakable" && heightM >= BREAKABLE_UNLOCK_M
          ? Math.min(0.28, 0.14 + (heightM - BREAKABLE_UNLOCK_M) * 0.0006)
          : 0;
      const moveChance =
        heightM >= MOVING_UNLOCK_M
          ? Math.min(0.36, 0.16 + (heightM - MOVING_UNLOCK_M) * 0.0007)
          : 0;
      if (r < breakChance) type = "breakable";
      else if (r < breakChance + moveChance) type = "moving";
    }

    const dir = Math.random() < 0.5 ? 1 : -1;
    const speed = type === "moving" ? (65 + Math.random() * 50 + Math.min(55, heightM * 0.1)) * dir : 0;
    const hasSpring = type === "static" && heightM > 20 && Math.random() < 0.11;

    return {
      x,
      y,
      w,
      h: 14,
      type, // "static" | "moving" | "breakable"
      vx: speed,
      hasSpring,
      broken: false,
      springPop: 0,
    };
  }

  function resetGame() {
    state = "PLAYING";
    hasMoved = false;
    score = 0;
    runJumps = 0;
    startY = viewH - 90;
    cameraY = 0;
    platforms = [];
    brokenHalves = [];
    particles = [];
    popups = [];

    elf.x = WORLD_W / 2;
    elf.y = startY - 36;
    elf.vx = 0;
    elf.vy = JUMP_VY;
    elf.facing = 1;
    elf.squash = 0;

    // Guaranteed safe starter candy cane directly under elf
    platforms.push({
      x: WORLD_W / 2 - 48,
      y: startY,
      w: 96,
      h: 14,
      type: "static",
      vx: 0,
      hasSpring: false,
      broken: false,
      springPop: 0,
    });

    // Generate initial climb (strictly within reachable jump apex ~150px)
    let curY = startY - 62;
    let prevType = "static";
    while (curY > -viewH) {
      const plat = createPlatform(curY, curY > startY - 240 ? "static" : null, prevType);
      platforms.push(plat);
      prevType = plat.type;
      curY -= 56 + Math.random() * 28;
    }
    highestPlatY = curY;

    gameoverCard.classList.add("hidden");
    startPrompt.classList.remove("hidden");
    updateHud();
    canvas.focus({ preventScroll: true });
  }

  function updateHud() {
    hudScore.textContent = `${score}m`;
    hudBest.textContent = `${scores.best}m`;
  }

  function spawnSparkles(x, y, count, colors = ["#ffffff", "#fbbf24", "#ef4444"]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        r: 2 + Math.random() * 2.8,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color: colors[i % colors.length],
      });
    }
  }

  function triggerGameOver() {
    if (state === "DEAD") return;
    state = "DEAD";
    sfxFall();

    if (score > scores.best) scores.best = score;
    scores.totalJumps += runJumps;
    if (score > 0) {
      scores.top.push({
        score,
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      });
      scores.top.sort((a, b) => b.score - a.score);
      scores.top = scores.top.slice(0, 5);
    }
    saveScores(scores);
    updateHud();

    goScore.textContent = `${score}m`;
    goMeta.textContent = `Best Height: ${scores.best}m • Jumps: ${runJumps}`;
    gameoverCard.classList.remove("hidden");
  }

  function openScores() {
    statBest.textContent = `${scores.best}m`;
    statJumps.textContent = String(scores.totalJumps);
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No climbs yet — bounce up!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((r, i) => `<li><span>#${i + 1} — ${r.date}</span><strong>${r.score}m</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  // Controls
  document.addEventListener("keydown", (e) => {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (state === "DEAD" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      resetGame();
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      keys.left = true;
      hasMoved = true;
      startPrompt.classList.add("hidden");
      ensureAudio();
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      keys.right = true;
      hasMoved = true;
      startPrompt.classList.add("hidden");
      ensureAudio();
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  });

  function updatePointerControl(clientX) {
    const rect = canvas.getBoundingClientRect();
    const relX = clientX - rect.left;
    pointerDir = relX < rect.width * 0.5 ? -1 : 1;
    hasMoved = true;
    startPrompt.classList.add("hidden");
    ensureAudio();
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (state === "DEAD") return;
    updatePointerControl(e.clientX);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (pointerDir !== 0 && state === "PLAYING") {
      updatePointerControl(e.clientX);
    }
  });

  window.addEventListener("pointerup", () => {
    pointerDir = 0;
  });
  window.addEventListener("pointercancel", () => {
    pointerDir = 0;
  });

  btnRetry.addEventListener("click", resetGame);
  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });
  btnScores.addEventListener("click", openScores);
  btnCloseScores.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnScoresOk.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnResetScores.addEventListener("click", () => {
    scores = { best: 0, totalJumps: 0, top: [] };
    saveScores(scores);
    updateHud();
    openScores();
  });

  window.addEventListener("resize", resize);

  // Update
  function update(dt) {
    animTime += dt;

    for (const f of snowflakes) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > viewH + 10) {
        f.y = -6;
        f.x = Math.random() * WORLD_W;
      }
      if (f.x < -6) f.x = WORLD_W + 6;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * 0.35 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
    }

    // Broken candy-cane halves tumbling down
    for (let i = brokenHalves.length - 1; i >= 0; i--) {
      const h = brokenHalves[i];
      h.vy += GRAVITY * 0.75 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vrot * dt;
      h.life -= dt;
      if (h.life <= 0) brokenHalves.splice(i, 1);
    }

    // Moving platforms
    for (const p of platforms) {
      if (p.type === "moving" && !p.broken) {
        p.x += p.vx * dt;
        if (p.x < 10) {
          p.x = 10;
          p.vx = Math.abs(p.vx);
        } else if (p.x + p.w > WORLD_W - 10) {
          p.x = WORLD_W - 10 - p.w;
          p.vx = -Math.abs(p.vx);
        }
      }
      if (p.springPop > 0) p.springPop = Math.max(0, p.springPop - dt * 4);
    }

    if (state !== "PLAYING") return;

    // Horizontal movement
    let inputDir = 0;
    if (keys.left) inputDir -= 1;
    if (keys.right) inputDir += 1;
    if (inputDir === 0) inputDir = pointerDir;

    const targetVx = inputDir * MOVE_SPEED;
    elf.vx += (targetVx - elf.vx) * Math.min(1, dt * 14);
    if (Math.abs(inputDir) > 0) elf.facing = inputDir;

    const prevBottom = elf.y + 18;
    elf.vy += GRAVITY * dt;
    elf.x += elf.vx * dt;
    elf.y += elf.vy * dt;
    if (elf.squash > 0) elf.squash = Math.max(0, elf.squash - dt * 6);

    // Classic Doodle Jump horizontal screen wrap
    if (elf.x < -16) elf.x = WORLD_W + 16;
    if (elf.x > WORLD_W + 16) elf.x = -16;

    // Check landing on candy-cane platforms while falling
    if (elf.vy > 0) {
      const newBottom = elf.y + 18;
      for (const p of platforms) {
        if (p.broken) continue;
        const withinX = elf.x + 12 > p.x && elf.x - 12 < p.x + p.w;
        if (withinX && prevBottom <= p.y + 8 && newBottom >= p.y) {
          elf.y = p.y - 18;
          elf.squash = 1;
          runJumps += 1;

          if (p.hasSpring) {
            elf.vy = BOOST_VY;
            p.springPop = 1;
            sfxBoost();
            spawnSparkles(elf.x, p.y, 16, ["#fbbf24", "#4ade80", "#ffffff", "#ef4444"]);
            popups.push({ x: elf.x, y: p.y - 20, vy: -55, text: "⭐ SUPER BOUNCE!", life: 0.85, maxLife: 0.85 });
          } else {
            elf.vy = JUMP_VY;
            if (p.type === "breakable") {
              p.broken = true;
              sfxSnap();
              spawnSparkles(p.x + p.w * 0.5, p.y, 10, ["#f472b6", "#ffffff", "#bae6fd"]);
              // Snap into two falling halves
              brokenHalves.push(
                { x: p.x + p.w * 0.25, y: p.y, w: p.w * 0.48, h: p.h, vx: -55, vy: 40, rot: 0, vrot: -4.2, life: 0.9 },
                { x: p.x + p.w * 0.75, y: p.y, w: p.w * 0.48, h: p.h, vx: 55, vy: 40, rot: 0, vrot: 4.2, life: 0.9 }
              );
            } else {
              sfxBounce();
              spawnSparkles(elf.x, p.y, 5, ["#ffffff", "#bae6fd"]);
            }
          }
          break;
        }
      }
    }

    // Camera follows elf upward only
    const targetCamY = elf.y - viewH * 0.44;
    if (targetCamY < cameraY) {
      cameraY = targetCamY;
    }

    // Update height score
    const curHeight = Math.max(0, Math.floor((startY - elf.y) / PIXELS_PER_METER));
    if (curHeight > score) {
      const prevScore = score;
      score = curHeight;
      updateHud();
      if (prevScore < MOVING_UNLOCK_M && score >= MOVING_UNLOCK_M) {
        popups.push({ x: WORLD_W / 2, y: cameraY + 120, vy: -30, text: "🍬 MOVING CANES!", life: 1.4, maxLife: 1.4 });
      } else if (prevScore < BREAKABLE_UNLOCK_M && score >= BREAKABLE_UNLOCK_M) {
        popups.push({ x: WORLD_W / 2, y: cameraY + 120, vy: -30, text: "❄️ CRACKED CANES!", life: 1.4, maxLife: 1.4 });
      }
    }

    // Spawn new candy canes ahead of camera (max gap <= 108px so every cane is always reachable!)
    const diff = Math.min(1, score / 450);
    while (highestPlatY > cameraY - viewH * 0.7) {
      const prevPlat = platforms[platforms.length - 1];
      const prevType = prevPlat ? prevPlat.type : "static";
      const maxStep = Math.min(108, 82 + diff * 26);
      const minStep = 56 + diff * 14;
      const gap = minStep + Math.random() * Math.max(12, maxStep - minStep);
      highestPlatY -= gap;
      platforms.push(createPlatform(highestPlatY, null, prevType));
    }

    // Prune platforms below screen
    const cullY = cameraY + viewH + 60;
    for (let i = platforms.length - 1; i >= 0; i--) {
      if (platforms[i].y > cullY) platforms.splice(i, 1);
    }

    // Fall below screen -> Game Over
    if (elf.y - cameraY > viewH + 40) {
      triggerGameOver();
    }
  }

  // Drawing
  function drawCandyCanePlatform(p) {
    if (p.broken) return;
    const x = p.x;
    const y = p.y;
    const w = p.w;
    const h = p.h;

    ctx.save();

    // Base color & stripe color by cane type
    let baseCol = "#f8fafc";
    let stripeCol = "#dc2626"; // Classic red/white
    let borderCol = "#991b1b";

    if (p.type === "moving") {
      baseCol = "#f0fdf4";
      stripeCol = "#16a34a"; // Peppermint green moving cane
      borderCol = "#166534";
    } else if (p.type === "breakable") {
      baseCol = "#e0f2fe";
      stripeCol = "#f472b6"; // Frosted cracked pink/ice breakable cane
      borderCol = "#0284c7";
    }

    // Drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 3, w, h, h / 2);
    ctx.fill();

    // Rounded candy-cane bar
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();

    // Diagonal peppermint stripes clipped inside cane
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.clip();
    ctx.strokeStyle = stripeCol;
    ctx.lineWidth = 6;
    for (let sx = x - 14; sx < x + w + 14; sx += 16) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h + 2);
      ctx.lineTo(sx + 10, y - 2);
      ctx.stroke();
    }
    ctx.restore();

    // Gloss highlight along top
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 2, w - 12, 3.5, 2);
    ctx.fill();

    // Crisp outline
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.stroke();

    // Subtle zigzag crack in the middle for breakable canes
    if (p.type === "breakable") {
      const mx = x + w * 0.5;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx - 3, y);
      ctx.lineTo(mx + 2, y + h * 0.5);
      ctx.lineTo(mx - 2, y + h);
      ctx.stroke();
    }

    // Optional Golden Star Spring Booster on top of static cane
    if (p.hasSpring) {
      const sx = x + w * 0.5;
      const bounceH = 10 + p.springPop * 8;
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - 7, y);
      ctx.lineTo(sx + 7, y - bounceH * 0.5);
      ctx.lineTo(sx - 7, y - bounceH);
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(sx, y - bounceH - 3, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawElf() {
    ctx.save();
    ctx.translate(elf.x, elf.y);

    const stretchX = 1 + elf.squash * 0.22;
    const stretchY = 1 - elf.squash * 0.22;
    ctx.scale(elf.facing * stretchX, stretchY);

    // Boots
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.roundRect(-9, 10, 7, 9, 3);
    ctx.roundRect(2, 10, 7, 9, 3);
    ctx.fill();

    // Festive green elf tunic
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.roundRect(-11, -7, 22, 20, 7);
    ctx.fill();

    // Belt + gold buckle
    ctx.fillStyle = "#111827";
    ctx.fillRect(-11, 4, 22, 4.5);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-3, 3.5, 6, 5.5);

    // Red scarf tail
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-11, -7, 22, 4);

    // Pointy elf ear
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(-15, -17);
    ctx.lineTo(-8, -11);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -15, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheek & bright eye
    ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
    ctx.beginPath();
    ctx.arc(4, -12, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(3.5, -16, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Festive elf hat + white trim + pom-pom
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-10, -21);
    ctx.lineTo(-3, -36);
    ctx.lineTo(10, -21);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-11, -23, 22, 4);
    ctx.beginPath();
    ctx.arc(-3, -37, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // Outer dark sky fill
    ctx.fillStyle = "#050d1e";
    ctx.fillRect(0, 0, width, height);

    // Play column transform
    ctx.save();
    ctx.translate(colOffX, 0);
    ctx.scale(colScale, colScale);

    // Clip to play column
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, viewH);
    ctx.clip();

    // Night sky gradient (deepens gently with altitude)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    skyGrad.addColorStop(0, "#050d1e");
    skyGrad.addColorStop(0.55, "#10284c");
    skyGrad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, WORLD_W, viewH);

    // Twinkling stars
    for (const st of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.8 + st.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y * viewH, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle Northern Lights ribbon
    const auroraY = viewH * 0.24;
    const aGrad = ctx.createLinearGradient(0, auroraY - 30, 0, auroraY + 60);
    aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
    aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
    aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(0, auroraY + 60);
    for (let x = 0; x <= WORLD_W; x += 24) {
      ctx.lineTo(x, auroraY + Math.sin(x * 0.015 + animTime * 0.9) * 16);
    }
    ctx.lineTo(WORLD_W, auroraY + 60);
    ctx.closePath();
    ctx.fill();

    // World space (scrolled by cameraY)
    ctx.save();
    ctx.translate(0, -cameraY);

    // Starting snowy floor
    const floorY = startY + 26;
    if (floorY < cameraY + viewH + 80) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(0, floorY, WORLD_W, 180);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, floorY, WORLD_W, 12);
    }

    // Candy-cane platforms
    for (const p of platforms) drawCandyCanePlatform(p);

    // Snapped candy-cane halves
    for (const h of brokenHalves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, h.life);
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.fillStyle = "#e0f2fe";
      ctx.strokeStyle = "#f472b6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-h.w / 2, -h.h / 2, h.w, h.h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Elf
    drawElf();

    // Particles & popups
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = "900 16px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = "#fde047";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Screen-space snow
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    for (const f of snowflakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle mobile left/right touch hints at bottom corners
    const hintAlpha = hasMoved ? 0.16 : 0.45;
    ctx.fillStyle = `rgba(248, 250, 252, ${hintAlpha})`;
    ctx.font = "bold 22px -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("◀", 16, viewH - 22);
    ctx.textAlign = "right";
    ctx.fillText("▶", WORLD_W - 16, viewH - 22);

    // Subtle column side borders on desktop
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, WORLD_W, viewH);

    ctx.restore();
    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  initScenery();
  resize();
  resetGame();
  requestAnimationFrame(loop);
})();
