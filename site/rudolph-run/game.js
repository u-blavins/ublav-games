(() => {
  "use strict";

  const STORAGE_KEY = "rudolph_run_scores_v1";
  const GRAVITY = 2150;
  const JUMP_VY = -720;
  const FAST_FALL_VY = 760;
  const GROUND_HEIGHT = 86;

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudTreats = document.getElementById("hud-treats");
  const startPrompt = document.getElementById("start-prompt");
  const gameoverCard = document.getElementById("gameover-card");
  const goReason = document.getElementById("go-reason");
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
  const statTreats = document.getElementById("stat-treats");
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

  function playTone(f1, f2, dur, type = "sine", vol = 0.12) {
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

  const sfxJump = () => playTone(340, 680, 0.11, "triangle", 0.12);
  const sfxDuck = () => playTone(240, 150, 0.07, "sine", 0.08);
  const sfxTreat = () => {
    playTone(880, 1320, 0.1, "sine", 0.12);
    setTimeout(() => playTone(1320, 1760, 0.1, "sine", 0.09), 50);
  };
  const sfxMilestone = () => {
    playTone(587, 880, 0.12, "triangle", 0.11);
    setTimeout(() => playTone(880, 1174, 0.14, "triangle", 0.1), 80);
  };
  const sfxCrash = () => playTone(190, 50, 0.25, "sawtooth", 0.17);

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { best: 0, totalTreats: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        best: Number(p.best) || 0,
        totalTreats: Number(p.totalTreats) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { best: 0, totalTreats: 0, top: [] };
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

  // Viewport
  let width = 0;
  let height = 0;
  let dpr = 1;

  function groundY() {
    return height - GROUND_HEIGHT;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    rudolph.x = Math.min(160, Math.max(76, width * 0.18));
    if (rudolph.onGround) {
      rudolph.y = groundY();
    }
    if (snowflakes.length === 0) initScenery();
  }

  // State
  let state = "READY"; // READY | PLAYING | DEAD
  let distance = 0;
  let lastMilestone = 0;
  let runTreats = 0;
  let speed = 340;
  let scrollX = 0;
  let animTime = 0;
  let shakeTime = 0;
  let nextSpawnIn = 1.1;
  let deadLockUntil = 0;
  let lastTs = 0;

  const rudolph = {
    x: 110,
    y: 0,
    vy: 0,
    onGround: true,
    duckHeld: false,
    duckTimer: 0, // timed slide on mobile swipe-down
    runPhase: 0,
  };

  let obstacles = [];
  let treats = [];
  let particles = [];
  let popups = [];
  let snowflakes = [];
  let stars = [];

  function initScenery() {
    snowflakes = Array.from({ length: 60 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.1,
      vy: 22 + Math.random() * 38,
      vx: -40 - Math.random() * 55,
    }));
    stars = Array.from({ length: 50 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: 0.8 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function isDucking() {
    return rudolph.onGround && (rudolph.duckHeld || rudolph.duckTimer > 0);
  }

  function updateHud() {
    hudScore.textContent = `${Math.floor(distance)}m`;
    hudBest.textContent = `${scores.best}m`;
    hudTreats.textContent = String(runTreats);
  }

  function spawnBurst(x, y, count, colors = ["#ffffff", "#fbbf24"]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 45 + Math.random() * 165;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s - 40,
        vy: Math.sin(a) * s - 40,
        r: 2 + Math.random() * 3,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color: colors[i % colors.length],
      });
    }
  }

  function resetGame() {
    state = "READY";
    distance = 0;
    lastMilestone = 0;
    runTreats = 0;
    speed = 340;
    obstacles = [];
    treats = [];
    particles = [];
    popups = [];
    shakeTime = 0;
    nextSpawnIn = 0.85;

    rudolph.y = groundY();
    rudolph.vy = 0;
    rudolph.onGround = true;
    rudolph.duckHeld = false;
    rudolph.duckTimer = 0;

    gameoverCard.classList.add("hidden");
    startPrompt.classList.remove("hidden");
    updateHud();
    canvas.focus({ preventScroll: true });
  }

  function startRun() {
    if (state !== "READY") return;
    state = "PLAYING";
    startPrompt.classList.add("hidden");
    ensureAudio();
  }

  function doJump() {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (state === "DEAD") {
      if (performance.now() >= deadLockUntil) resetGame();
      return;
    }
    if (state === "READY") startRun();
    if (rudolph.onGround) {
      rudolph.vy = JUMP_VY;
      rudolph.onGround = false;
      rudolph.duckTimer = 0;
      sfxJump();
      spawnBurst(rudolph.x, groundY(), 6, ["#ffffff", "#bae6fd"]);
    }
  }

  function doDuck(isSwipe = false) {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (state === "READY") startRun();
    if (state !== "PLAYING") return;

    if (!rudolph.onGround) {
      // Fast-fall slam straight to snow!
      rudolph.vy = Math.max(rudolph.vy, FAST_FALL_VY);
    }
    if (isSwipe) {
      rudolph.duckTimer = 0.65; // comfortable timed slide on swipe down
      sfxDuck();
    } else if (!rudolph.duckHeld) {
      rudolph.duckHeld = true;
      sfxDuck();
    }
  }

  function spawnObstacle() {
    const gY = groundY();
    const spawnX = width + 60;
    const allowAerial = distance >= 45;
    const r = Math.random();

    if (allowAerial && r < 0.36) {
      // Distinct festive aerial obstacles (duck underneath!)
      const kinds = ["robin", "biplane", "comet"];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      // Clear antler/head height so ducking glides safely underneath
      const clearDuckH = 38;
      obstacles.push({
        kind,
        x: spawnX,
        y: gY - clearDuckH - 26,
        w: kind === "biplane" ? 54 : kind === "robin" ? 44 : 38,
        h: 28,
        aerial: true,
        wingPhase: Math.random() * Math.PI * 2,
      });
    } else if (r < 0.6) {
      // Snowman (single or double)
      const dbl = distance > 120 && Math.random() < 0.38;
      obstacles.push({
        kind: "snowman",
        x: spawnX,
        y: gY - 52,
        w: dbl ? 60 : 32,
        h: 52,
        double: dbl,
        aerial: false,
      });
    } else if (r < 0.82) {
      // Gift stack
      obstacles.push({
        kind: "gifts",
        x: spawnX,
        y: gY - 40,
        w: 46,
        h: 40,
        aerial: false,
      });
    } else {
      // Glittering ice spikes
      obstacles.push({
        kind: "ice",
        x: spawnX,
        y: gY - 44,
        w: 44,
        h: 44,
        aerial: false,
      });
    }

    // Optional bonus carrot floating above ground obstacle or low beneath aerial obstacle
    if (Math.random() < 0.35) {
      const lastOb = obstacles[obstacles.length - 1];
      const ty = lastOb.aerial ? gY - 20 : gY - 105;
      treats.push({ x: spawnX + lastOb.w * 0.5, y: ty, collected: false });
    }
  }

  function die(reason) {
    if (state === "DEAD") return;
    state = "DEAD";
    deadLockUntil = performance.now() + 420;
    shakeTime = 0.25;
    sfxCrash();
    spawnBurst(rudolph.x, rudolph.y - 25, 22, ["#ffffff", "#ef4444", "#fbbf24"]);

    const finalDist = Math.floor(distance);
    if (finalDist > scores.best) scores.best = finalDist;
    scores.totalTreats += runTreats;
    if (finalDist > 0) {
      scores.top.push({
        score: finalDist,
        treats: runTreats,
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      });
      scores.top.sort((a, b) => b.score - a.score);
      scores.top = scores.top.slice(0, 5);
    }
    saveScores(scores);
    updateHud();

    goReason.textContent = reason;
    goScore.textContent = `${finalDist}m`;
    goMeta.textContent = `Best: ${scores.best}m • Carrots: ${runTreats} 🥕`;
    gameoverCard.classList.remove("hidden");
  }

  function openScores() {
    statBest.textContent = `${scores.best}m`;
    statTreats.textContent = String(scores.totalTreats);
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No runs yet — start sprinting!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((r, i) => `<li><span>#${i + 1} — ${r.date}</span><strong>${r.score}m (${r.treats} 🥕)</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  // Input: Swipe up/down + Tap to jump + Keyboard
  let touchStart = null;
  let swipeHandled = false;

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    touchStart = { x: e.clientX, y: e.clientY };
    swipeHandled = false;
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!touchStart || swipeHandled) return;
    const dy = e.clientY - touchStart.y;
    if (dy < -24) {
      swipeHandled = true;
      doJump();
    } else if (dy > 24) {
      swipeHandled = true;
      doDuck(true);
    }
  });

  canvas.addEventListener("pointerup", () => {
    if (touchStart && !swipeHandled) {
      doJump();
    }
    touchStart = null;
    swipeHandled = false;
  });

  document.addEventListener("keydown", (e) => {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (e.code === "Space" || e.key === " " || e.code === "ArrowUp" || e.code === "KeyW") {
      if (e.repeat) return;
      e.preventDefault();
      doJump();
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      doDuck(false);
    } else if (state === "DEAD" && e.code === "Enter" && performance.now() >= deadLockUntil) {
      e.preventDefault();
      resetGame();
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.code === "ArrowDown" || e.code === "KeyS") {
      rudolph.duckHeld = false;
    }
  });

  btnRetry.addEventListener("click", (e) => {
    e.stopPropagation();
    resetGame();
  });
  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });
  btnScores.addEventListener("click", openScores);
  btnCloseScores.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnScoresOk.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnResetScores.addEventListener("click", () => {
    scores = { best: 0, totalTreats: 0, top: [] };
    saveScores(scores);
    updateHud();
    openScores();
  });

  window.addEventListener("resize", resize);

  // Update
  function update(dt) {
    animTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    const activeSpeed = state === "PLAYING" ? speed : state === "READY" ? 90 : 0;
    scrollX += activeSpeed * dt;

    for (const f of snowflakes) {
      f.x += (f.vx - activeSpeed * 0.25) * dt;
      f.y += f.vy * dt;
      if (f.y > height) {
        f.y = -4;
        f.x = Math.random() * width;
      }
      if (f.x < -6) f.x = width + 6;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 420 * dt;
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

    if (state !== "PLAYING") {
      if (state === "READY") rudolph.runPhase += dt * 7;
      return;
    }

    // Distance & speed ramp
    distance += (speed * dt) / 22;
    speed = Math.min(720, 340 + distance * 0.55);
    rudolph.runPhase += dt * (11 + (speed - 340) * 0.02);

    const curMilestone = Math.floor(distance / 100);
    if (curMilestone > lastMilestone) {
      lastMilestone = curMilestone;
      sfxMilestone();
      popups.push({ x: rudolph.x + 30, y: rudolph.y - 70, vy: -45, text: `✨ ${curMilestone * 100}m!`, life: 0.9, maxLife: 0.9 });
    }
    updateHud();

    // Rudolph jump & duck physics
    if (rudolph.duckTimer > 0) rudolph.duckTimer = Math.max(0, rudolph.duckTimer - dt);

    const gY = groundY();
    if (!rudolph.onGround) {
      rudolph.vy += GRAVITY * dt;
      rudolph.y += rudolph.vy * dt;
      if (rudolph.y >= gY) {
        rudolph.y = gY;
        rudolph.vy = 0;
        rudolph.onGround = true;
        spawnBurst(rudolph.x, gY, 5, ["#ffffff"]);
      }
    } else if (isDucking() && Math.random() < 0.35) {
      particles.push({
        x: rudolph.x - 16,
        y: gY - 2,
        vx: -speed * 0.3,
        vy: -20 - Math.random() * 35,
        r: 2,
        life: 0.25,
        maxLife: 0.25,
        color: "#ffffff",
      });
    }

    // Spawn obstacles
    nextSpawnIn -= dt;
    if (nextSpawnIn <= 0) {
      spawnObstacle();
      const minGap = Math.max(0.68, 1.32 - (speed - 340) * 0.0014);
      nextSpawnIn = minGap + Math.random() * 0.65;
    }

    // Rudolph hitbox (shrinks cleanly when ducking!)
    const ducking = isDucking();
    const rW = ducking ? 40 : 32;
    const rH = ducking ? 26 : 50;
    const rLeft = rudolph.x - rW * 0.45;
    const rRight = rudolph.x + rW * 0.48;
    const rTop = rudolph.y - rH + 4;
    const rBot = rudolph.y - 2;

    // Update obstacles & check collisions
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.x -= (ob.aerial ? speed * 1.12 : speed) * dt;
      if (ob.x + ob.w < -80) {
        obstacles.splice(i, 1);
        continue;
      }

      if (rRight > ob.x + 6 && rLeft < ob.x + ob.w - 6 && rBot > ob.y + 5 && rTop < ob.y + ob.h - 4) {
        const msg =
          ob.kind === "robin"
            ? "🐦 DUCK UNDER THE CHRISTMAS ROBIN!"
            : ob.kind === "biplane"
            ? "✈️ DUCK UNDER THE TOY BIPLANE!"
            : ob.kind === "comet"
            ? "☄️ DODGE THE BAUBLE COMET!"
            : ob.kind === "snowman"
            ? "⛄ BUMPED A SNOWMAN!"
            : ob.kind === "gifts"
            ? "🎁 TRIPPED ON PRESENTS!"
            : "🧊 HIT AN ICE SPIKE!";
        die(msg);
        return;
      }
    }

    // Update treats
    for (let i = treats.length - 1; i >= 0; i--) {
      const t = treats[i];
      t.x -= speed * dt;
      if (t.x < -40) {
        treats.splice(i, 1);
        continue;
      }
      if (!t.collected && Math.hypot(rudolph.x - t.x, (rTop + rBot) * 0.5 - t.y) < 30) {
        t.collected = true;
        runTreats += 1;
        distance += 10;
        sfxTreat();
        spawnBurst(t.x, t.y, 10, ["#fb923c", "#4ade80", "#fde047"]);
        popups.push({ x: t.x, y: t.y - 12, vy: -48, text: "+10m 🥕", life: 0.75, maxLife: 0.75 });
      }
    }
  }

  // Drawing
  function drawSky() {
    // Subtle day/night winter cycle every 400m
    const nightPhase = 0.5 + 0.5 * Math.cos((distance / 400) * Math.PI);
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, nightPhase > 0.35 ? "#050d1e" : "#1e3a5f");
    grad.addColorStop(0.55, nightPhase > 0.35 ? "#10284c" : "#2563eb");
    grad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Stars
    for (const st of stars) {
      const a = (0.25 + 0.75 * Math.abs(Math.sin(animTime * 1.8 + st.phase))) * Math.max(0.25, nightPhase);
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Northern lights ribbon
    const baseY = height * 0.22;
    const aGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 55);
    aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
    aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
    aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 55);
    for (let x = 0; x <= width; x += 30) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.008 + animTime * 0.9) * 16);
    }
    ctx.lineTo(width, baseY + 55);
    ctx.closePath();
    ctx.fill();

    // Parallax snowy mountains
    const gY = groundY();
    const step = 220;
    const off = (scrollX * 0.14) % step;
    ctx.fillStyle = "#162d4d";
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let x = -step; x <= width + step; x += step) {
      ctx.lineTo(x - off + step * 0.5, gY - 135);
      ctx.lineTo(x - off + step, gY);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawRudolph() {
    const ducking = isDucking();
    ctx.save();
    ctx.translate(rudolph.x, rudolph.y);

    // Shadow on snow
    const alt = Math.max(0, groundY() - rudolph.y);
    ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, alt + 2, Math.max(10, 22 - alt * 0.08), 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (ducking) {
      // Aerodynamic low slide!
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-18, -6, 10, 6);
      ctx.fillRect(8, -6, 10, 6);

      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(-22, -20, 40, 16, 8);
      ctx.fill();

      // Scarf trailing
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(6, -19, 8, 14);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-28, -16, 10, 5);

      // Head tucked forward + flat antlers
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.arc(20, -14, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(15, -21);
      ctx.lineTo(4, -26);
      ctx.moveTo(10, -24);
      ctx.lineTo(13, -27);
      ctx.stroke();

      // Glowing red nose
      ctx.fillStyle = "#ef4444";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(29, -14, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      // Galloping upright Rudolph!
      const stride = rudolph.onGround ? Math.sin(rudolph.runPhase) * 9 : 7;
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, -16);
      ctx.lineTo(-10 - stride, -2);
      ctx.moveTo(-4, -16);
      ctx.lineTo(-4 + stride, -2);
      ctx.moveTo(8, -16);
      ctx.lineTo(8 + stride, -2);
      ctx.moveTo(14, -16);
      ctx.lineTo(14 - stride, -2);
      ctx.stroke();

      // Little white tail
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(-18, -26, 4, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.roundRect(-16, -34, 32, 20, 9);
      ctx.fill();

      // Neck & green festive scarf
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(6, -46, 12, 20, 5);
      ctx.fill();
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(5, -34, 14, 5);
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(-2, -33, 8, 4);

      // Head
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.arc(16, -46, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Antlers
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(12, -54);
      ctx.lineTo(8, -64);
      ctx.moveTo(10, -59);
      ctx.lineTo(15, -62);
      ctx.moveTo(17, -54);
      ctx.lineTo(20, -64);
      ctx.stroke();

      // Eye
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(19, -48, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Glowing red Rudolph nose!
      ctx.fillStyle = "#ef4444";
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.arc(26, -45, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawObstacle(ob) {
    ctx.save();
    if (ob.kind === "snowman") {
      const drawOne = (cx, baseY) => {
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(cx, baseY - 14, 14, 0, Math.PI * 2);
        ctx.arc(cx, baseY - 33, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(cx - 10, baseY - 25, 20, 4);
        ctx.fillStyle = "#fb923c";
        ctx.beginPath();
        ctx.moveTo(cx - 4, baseY - 34);
        ctx.lineTo(cx - 14, baseY - 32);
        ctx.lineTo(cx - 4, baseY - 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#111827";
        ctx.fillRect(cx - 8, baseY - 51, 16, 10);
        ctx.fillRect(cx - 11, baseY - 43, 22, 3);
      };
      drawOne(ob.x + 16, ob.y + ob.h);
      if (ob.double) drawOne(ob.x + 44, ob.y + ob.h);
    } else if (ob.kind === "gifts") {
      // Stacked wrapped presents
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.roundRect(ob.x, ob.y + 12, 28, 28, 4);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(ob.x + 11, ob.y + 12, 5, 28);
      ctx.fillRect(ob.x, ob.y + 23, 28, 5);

      ctx.fillStyle = "#2563eb";
      ctx.beginPath();
      ctx.roundRect(ob.x + 22, ob.y + 18, 24, 22, 4);
      ctx.fill();
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(ob.x + 31, ob.y + 18, 5, 22);

      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.roundRect(ob.x + 10, ob.y, 20, 14, 3);
      ctx.fill();
    } else if (ob.kind === "ice") {
      // Glittering ice spikes
      const g = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.45, "#7dd3fc");
      g.addColorStop(1, "#0284c7");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y + ob.h);
      ctx.lineTo(ob.x + 10, ob.y + 6);
      ctx.lineTo(ob.x + 20, ob.y + ob.h);
      ctx.lineTo(ob.x + 26, ob.y);
      ctx.lineTo(ob.x + 36, ob.y + ob.h);
      ctx.lineTo(ob.x + 41, ob.y + 14);
      ctx.lineTo(ob.x + 46, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
    } else if (ob.kind === "robin") {
      // Plump red-breasted Christmas Robin with flapping wings & tiny Santa hat
      const cx = ob.x + ob.w * 0.5;
      const cy = ob.y + ob.h * 0.5 + Math.sin(animTime * 10 + ob.wingPhase) * 3;
      const flap = Math.sin(animTime * 16 + ob.wingPhase) * 10;

      // Tail feathers
      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy);
      ctx.lineTo(cx + 22, cy - 5);
      ctx.lineTo(cx + 21, cy + 4);
      ctx.closePath();
      ctx.fill();

      // Brown bird body + iconic red robin breast
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath();
      ctx.arc(cx - 5, cy + 2, 7.5, 0, Math.PI * 2);
      ctx.fill();

      // Flapping wing
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 2);
      ctx.quadraticCurveTo(cx + 8, cy - 10 + flap, cx + 15, cy - 2 + flap);
      ctx.stroke();

      // Beak & eye
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy - 2);
      ctx.lineTo(cx - 21, cy);
      ctx.lineTo(cx - 13, cy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 3, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Tiny Santa hat
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 8);
      ctx.lineTo(cx - 2, cy - 17);
      ctx.lineTo(cx + 1, cy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 17, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (ob.kind === "biplane") {
      // Crimson & gold wooden Christmas Toy Biplane with spinning propeller
      const cx = ob.x + ob.w * 0.5;
      const cy = ob.y + ob.h * 0.5 + Math.sin(animTime * 8 + ob.wingPhase) * 2.5;

      // Tail fin
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(cx + 16, cy);
      ctx.lineTo(cx + 25, cy - 11);
      ctx.lineTo(cx + 25, cy + 2);
      ctx.closePath();
      ctx.fill();

      // Fuselage
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.roundRect(cx - 20, cy - 6, 40, 12, 6);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(cx - 14, cy - 1, 28, 3);

      // Top & bottom biplane wings + struts
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - 14, 22, 4, 2);
      ctx.roundRect(cx - 8, cy + 7, 18, 4, 2);
      ctx.fill();
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 10);
      ctx.lineTo(cx - 4, cy + 7);
      ctx.moveTo(cx + 5, cy - 10);
      ctx.lineTo(cx + 5, cy + 7);
      ctx.stroke();

      // Spinning silver propeller at nose
      const propH = 5 + Math.abs(Math.sin(animTime * 42)) * 9;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 22, cy - propH);
      ctx.lineTo(cx - 22, cy + propH);
      ctx.stroke();
    } else if (ob.kind === "comet") {
      // Glowing Gold & Crimson Bauble Comet with sparkling tail
      const cx = ob.x + 15;
      const cy = ob.y + ob.h * 0.5;

      // Sparkling golden comet tail
      const tailGrad = ctx.createLinearGradient(cx, cy, cx + 44, cy);
      tailGrad.addColorStop(0, "rgba(251, 191, 36, 0.85)");
      tailGrad.addColorStop(0.5, "rgba(239, 68, 68, 0.45)");
      tailGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 46, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.closePath();
      ctx.fill();

      // Glossy bauble core
      const bGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 13);
      bGrad.addColorStop(0, "#fde68a");
      bGrad.addColorStop(0.5, "#ef4444");
      bGrad.addColorStop(1, "#991b1b");
      ctx.fillStyle = bGrad;
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Star glint on bauble
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
    ctx.translate(sx, sy);

    drawSky();

    // Snowy ground track
    const gY = groundY();
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, gY, width, GROUND_HEIGHT);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, gY, width, 14);

    // Scrolling snow tracks
    const trackStep = 52;
    const tOff = scrollX % trackStep;
    ctx.fillStyle = "rgba(148, 163, 184, 0.38)";
    for (let x = -trackStep; x < width + trackStep; x += trackStep) {
      ctx.beginPath();
      ctx.roundRect(x - tOff, gY + 20, 22, 4, 2);
      ctx.fill();
    }

    // Bonus Carrots
    for (const t of treats) {
      if (t.collected) continue;
      const bob = Math.sin(animTime * 6 + t.x * 0.03) * 4;
      ctx.save();
      ctx.translate(t.x, t.y + bob);
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(10, -4);
      ctx.lineTo(10, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(9, -5, 5, 8);
      ctx.restore();
    }

    // Obstacles & Rudolph
    for (const ob of obstacles) drawObstacle(ob);
    drawRudolph();

    // Particles & Popups
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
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

    // Snowflakes
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    for (const f of snowflakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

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

  resize();
  resetGame();
  requestAnimationFrame(loop);
})();
