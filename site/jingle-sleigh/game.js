(() => {
  "use strict";

  const STORAGE_KEY = "jingle_sleigh_scores_v1";
  const GRAVITY = 1280;
  const FLAP_VY = -405;
  const MAX_FALL_VY = 560;
  const GROUND_HEIGHT = 64;

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudGifts = document.getElementById("hud-gifts");
  const startPrompt = document.getElementById("start-prompt");
  const rotateBanner = document.getElementById("rotate-banner");
  const btnDismissRotate = document.getElementById("btn-dismiss-rotate");
  const gameoverCard = document.getElementById("gameover-card");
  const goMedal = document.getElementById("go-medal");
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
  const statGifts = document.getElementById("stat-gifts");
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

  const sfxFlap = () => {
    playTone(460, 740, 0.09, "triangle", 0.11);
    playTone(1320, 1680, 0.06, "sine", 0.045);
  };
  const sfxScore = () => {
    playTone(784, 1046, 0.1, "sine", 0.12);
    setTimeout(() => playTone(1046, 1318, 0.1, "sine", 0.09), 55);
  };
  const sfxGift = () => {
    playTone(880, 1320, 0.1, "triangle", 0.13);
    setTimeout(() => playTone(1320, 1760, 0.12, "sine", 0.11), 60);
  };
  const sfxCrash = () => {
    playTone(210, 52, 0.28, "sawtooth", 0.18);
    playTone(120, 40, 0.22, "square", 0.12);
  };

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { best: 0, totalGifts: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        best: Number(p.best) || 0,
        totalGifts: Number(p.totalGifts) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { best: 0, totalGifts: 0, top: [] };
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

  // Viewport & State
  let width = 0;
  let height = 0;
  let dpr = 1;

  let state = "READY"; // READY | PLAYING | DEAD
  let score = 0;
  let runGifts = 0;
  let scrollX = 0;
  let animTime = 0;
  let shakeTime = 0;
  let flashAlpha = 0;
  let deadLockUntil = 0;
  let lastTs = 0;

  const sleigh = {
    x: 110,
    y: 200,
    vy: 0,
    rot: 0,
  };

  let obstacles = [];
  let particles = [];
  let popups = [];
  let snowflakes = [];
  let stars = [];
  let houses = [];

  function groundY() {
    return height - GROUND_HEIGHT;
  }

  function initScenery() {
    snowflakes = Array.from({ length: 65 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.2,
      vy: 24 + Math.random() * 38,
      vx: -35 - Math.random() * 45,
    }));

    stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    houses = [];
    for (let i = 0; i < 14; i++) {
      houses.push({
        x: i * 110 + Math.random() * 30,
        w: 52 + Math.random() * 34,
        h: 34 + Math.random() * 32,
        lit: Math.random() > 0.25,
      });
    }
  }

  let rotateDismissed = false;

  function checkOrientation() {
    if (!rotateBanner) return;
    const isMobilePortrait = window.innerWidth < window.innerHeight && window.innerWidth < 768;
    if (!isMobilePortrait) rotateDismissed = false; // re-arm if they rotate back later
    rotateBanner.classList.toggle("hidden", !isMobilePortrait || rotateDismissed);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    sleigh.x = Math.min(165, Math.max(82, width * 0.24));
    if (state === "READY") {
      sleigh.y = groundY() * 0.46;
    }
    if (snowflakes.length === 0) initScenery();
    checkOrientation();
  }

  function updateHud() {
    hudScore.textContent = String(score);
    hudBest.textContent = String(scores.best);
    hudGifts.textContent = String(runGifts);
  }

  function spawnSparkles(x, y, count, colors = ["#fde047", "#ffffff", "#f87171"]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 45 + Math.random() * 150;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s - 45,
        vy: Math.sin(a) * s,
        r: 2 + Math.random() * 3,
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color: colors[i % colors.length],
      });
    }
  }

  function spawnObstacle(xPos) {
    const gY = groundY();
    const diff = Math.min(1, score / 35);
    const minGap = Math.max(134, Math.min(166, gY * 0.28));
    const gap = Math.max(minGap - diff * 18, 128);
    const marginTop = 74;
    const marginBot = 78;
    const usable = Math.max(60, gY - marginTop - marginBot - gap);
    const gapTop = marginTop + Math.random() * usable;

    const hasGift = Math.random() < 0.42;
    const giftColors = ["#ef4444", "#22c55e", "#3b82f6", "#a855f7"];

    obstacles.push({
      x: xPos,
      w: 62,
      gapTop,
      gapBot: gapTop + gap,
      passed: false,
      style: Math.random() < 0.5 ? "chimney" : "tree",
      gift: hasGift
        ? {
            y: gapTop + gap * (0.3 + Math.random() * 0.4),
            collected: false,
            color: giftColors[Math.floor(Math.random() * giftColors.length)],
          }
        : null,
    });
  }

  function resetGame() {
    state = "READY";
    score = 0;
    runGifts = 0;
    obstacles = [];
    particles = [];
    popups = [];
    shakeTime = 0;
    flashAlpha = 0;
    sleigh.x = Math.min(165, Math.max(82, width * 0.26));
    sleigh.y = groundY() * 0.46;
    sleigh.vy = 0;
    sleigh.rot = 0;

    gameoverCard.classList.add("hidden");
    startPrompt.classList.remove("hidden");
    updateHud();
    canvas.focus({ preventScroll: true });
  }

  function flap() {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (state === "DEAD") {
      if (performance.now() >= deadLockUntil) resetGame();
      return;
    }

    if (state === "READY") {
      state = "PLAYING";
      startPrompt.classList.add("hidden");
      ensureAudio();
      // Consistent short run-up regardless of screen width (no long wait on laptops!)
      let nextX = sleigh.x + Math.min(440, Math.max(290, width * 0.42));
      const fillUntil = Math.max(width + 200, nextX + 600);
      while (nextX < fillUntil) {
        spawnObstacle(nextX);
        nextX += 275;
      }
    }

    sleigh.vy = FLAP_VY;
    sfxFlap();
    spawnSparkles(sleigh.x - 24, sleigh.y + 8, 7, ["#fde047", "#fef9c3", "#38bdf8"]);
  }

  function die(reasonText) {
    if (state === "DEAD") return;
    state = "DEAD";
    deadLockUntil = performance.now() + 450;
    shakeTime = 0.26;
    flashAlpha = 0.55;
    sfxCrash();
    spawnSparkles(sleigh.x, sleigh.y, 26, ["#ffffff", "#fbbf24", "#ef4444", "#4ade80"]);

    if (score > scores.best) scores.best = score;
    scores.totalGifts += runGifts;
    if (score > 0) {
      scores.top.push({
        score,
        gifts: runGifts,
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      });
      scores.top.sort((a, b) => b.score - a.score);
      scores.top = scores.top.slice(0, 5);
    }
    saveScores(scores);
    updateHud();

    let medal = "";
    if (score >= 50) medal = "🌟";
    else if (score >= 30) medal = "🥇";
    else if (score >= 15) medal = "🥈";
    else if (score >= 5) medal = "🥉";
    goMedal.textContent = medal;
    goReason.textContent = reasonText;
    goScore.textContent = String(score);
    goMeta.textContent = `Best: ${scores.best} • Gifts: ${runGifts} 🎁`;
    gameoverCard.classList.remove("hidden");
  }

  function openScores() {
    statBest.textContent = String(scores.best);
    statGifts.textContent = String(scores.totalGifts);
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No flights yet — take off!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((r, i) => `<li><span>#${i + 1} — ${r.date}</span><strong>${r.score} (${r.gifts} 🎁)</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  // Input
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    flap();
  });

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.key === " " || e.code === "ArrowUp" || e.code === "KeyW") {
      if (e.repeat) return;
      e.preventDefault();
      flap();
    } else if (state === "DEAD" && e.code === "Enter") {
      e.preventDefault();
      if (performance.now() >= deadLockUntil) resetGame();
    }
  });

  btnRetry.addEventListener("click", (e) => {
    e.stopPropagation();
    resetGame();
  });
  if (btnDismissRotate) {
    btnDismissRotate.addEventListener("click", (e) => {
      e.stopPropagation();
      rotateDismissed = true;
      rotateBanner.classList.add("hidden");
      canvas.focus({ preventScroll: true });
    });
  }
  window.addEventListener("orientationchange", checkOrientation);
  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });
  btnScores.addEventListener("click", openScores);
  btnCloseScores.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnScoresOk.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnResetScores.addEventListener("click", () => {
    scores = { best: 0, totalGifts: 0, top: [] };
    saveScores(scores);
    updateHud();
    openScores();
  });

  window.addEventListener("resize", resize);

  // Update
  function update(dt) {
    animTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);

    const speed = state === "PLAYING" ? 195 + Math.min(75, score * 2.2) : state === "READY" ? 75 : 0;
    scrollX += speed * dt;

    // Snowflakes
    for (const f of snowflakes) {
      f.x += (f.vx - speed * 0.22) * dt;
      f.y += f.vy * dt;
      if (f.y > height) {
        f.y = -4;
        f.x = Math.random() * width;
      }
      if (f.x < -6) f.x = width + 6;
    }

    // Particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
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

    const gY = groundY();

    if (state === "READY") {
      sleigh.y = gY * 0.46 + Math.sin(animTime * 4) * 10;
      sleigh.rot = Math.sin(animTime * 4) * 0.06;
      return;
    }

    if (state === "DEAD") {
      // Let sleigh settle softly to snow if mid-air
      if (sleigh.y < gY - 18) {
        sleigh.vy = Math.min(MAX_FALL_VY, sleigh.vy + GRAVITY * dt);
        sleigh.y = Math.min(gY - 18, sleigh.y + sleigh.vy * dt);
        sleigh.rot = Math.min(1.1, sleigh.rot + dt * 4);
      }
      return;
    }

    // PLAYING
    sleigh.vy = Math.min(MAX_FALL_VY, sleigh.vy + GRAVITY * dt);
    sleigh.y += sleigh.vy * dt;

    const targetRot = sleigh.vy < 0 ? -0.34 : Math.min(0.85, (sleigh.vy / MAX_FALL_VY) * 0.95);
    sleigh.rot += (targetRot - sleigh.rot) * Math.min(1, dt * 10);

    // Subtle magic dust trail
    if (Math.random() < 0.45) {
      particles.push({
        x: sleigh.x - 24,
        y: sleigh.y + 8 + (Math.random() - 0.5) * 8,
        vx: -speed * 0.5,
        vy: (Math.random() - 0.5) * 20,
        r: 1.5 + Math.random() * 1.8,
        life: 0.3,
        maxLife: 0.3,
        color: "#fde047",
      });
    }

    // Ceiling & snow ground checks
    if (sleigh.y < 20) {
      sleigh.y = 20;
      sleigh.vy = Math.max(0, sleigh.vy);
    }
    if (sleigh.y + 16 >= gY) {
      sleigh.y = gY - 16;
      die("❄️ SNOWBANK LANDING!");
      return;
    }

    // Obstacles & gifts
    const spacing = Math.max(235, 275 - Math.min(40, score * 1.1));
    let rightmostX = 0;

    // Fair inset hitbox for sleigh
    const hitLeft = sleigh.x - 18;
    const hitRight = sleigh.x + 19;
    const hitTop = sleigh.y - 12;
    const hitBot = sleigh.y + 13;

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const ob = obstacles[i];
      ob.x -= speed * dt;
      if (ob.x > rightmostX) rightmostX = ob.x;

      // Score point when clearing center of obstacle
      if (!ob.passed && ob.x + ob.w * 0.5 < sleigh.x) {
        ob.passed = true;
        score += 1;
        sfxScore();
        updateHud();
      }

      // Gift pickup
      if (ob.gift && !ob.gift.collected) {
        const gx = ob.x + ob.w * 0.5;
        const gy = ob.gift.y + Math.sin(animTime * 4 + ob.x * 0.02) * 5;
        if (Math.hypot(sleigh.x - gx, sleigh.y - gy) < 30) {
          ob.gift.collected = true;
          runGifts += 1;
          sfxGift();
          spawnSparkles(gx, gy, 12, ["#fbbf24", ob.gift.color, "#ffffff"]);
          popups.push({ x: gx, y: gy - 12, vy: -48, text: "+1 🎁", life: 0.75, maxLife: 0.75 });
          updateHud();
        }
      }

      // Collision with top or bottom obstacle
      if (hitRight > ob.x + 4 && hitLeft < ob.x + ob.w - 4) {
        if (hitTop < ob.gapTop || hitBot > ob.gapBot) {
          die(ob.style === "chimney" ? "🧱 CLIPPED A CHIMNEY!" : "🍬 HIT A CANDY TOWER!");
          return;
        }
      }

      if (ob.x + ob.w < -80) {
        obstacles.splice(i, 1);
      }
    }

    if (rightmostX < width + 120) {
      spawnObstacle(Math.max(width + 80, rightmostX + spacing));
    }
  }

  // Drawing
  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#050d1e");
    grad.addColorStop(0.55, "#10284c");
    grad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Twinkling stars
    for (const st of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.8 + st.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wavy Northern Lights
    ctx.save();
    const baseY = height * 0.2;
    const aGrad = ctx.createLinearGradient(0, baseY - 35, 0, baseY + 60);
    aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
    aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
    aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 60);
    for (let x = 0; x <= width; x += 30) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.008 + animTime * 0.9) * 18);
    }
    ctx.lineTo(width, baseY + 60);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Glowing moon
    ctx.save();
    ctx.fillStyle = "#fef3c7";
    ctx.shadowColor = "rgba(254, 243, 199, 0.5)";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(width * 0.82, height * 0.17, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Parallax snow-capped mountains
    const gY = groundY();
    const step = 220;
    const mOffset = (scrollX * 0.12) % step;
    ctx.fillStyle = "#162d4d";
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let x = -step; x <= width + step; x += step) {
      ctx.lineTo(x - mOffset + step * 0.5, gY - 145);
      ctx.lineTo(x - mOffset + step, gY);
    }
    ctx.closePath();
    ctx.fill();

    // Distant village silhouettes with warm lit windows
    const villageSpan = 14 * 110;
    const vOffset = (scrollX * 0.3) % villageSpan;
    for (const h of houses) {
      let hx = h.x - vOffset;
      if (hx < -100) hx += villageSpan;
      if (hx > width + 100) continue;
      ctx.fillStyle = "#0f1e36";
      ctx.fillRect(hx, gY - h.h, h.w, h.h);
      ctx.beginPath();
      ctx.moveTo(hx - 4, gY - h.h);
      ctx.lineTo(hx + h.w * 0.5, gY - h.h - 18);
      ctx.lineTo(hx + h.w + 4, gY - h.h);
      ctx.closePath();
      ctx.fill();
      if (h.lit) {
        ctx.fillStyle = "rgba(253, 224, 71, 0.7)";
        ctx.fillRect(hx + 10, gY - h.h + 10, 8, 9);
        ctx.fillRect(hx + h.w - 18, gY - h.h + 10, 8, 9);
      }
    }
  }

  function drawObstacle(ob) {
    const gY = groundY();
    const x = ob.x;
    const w = ob.w;

    // TOP PILLAR: Giant Candy-Cane Tower hanging from top
    ctx.save();
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(x, 0, w, ob.gapTop);

    // Diagonal crimson candy-cane stripes clipped to pillar
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, 0, w, ob.gapTop);
    ctx.clip();
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 14;
    for (let sy = -w; sy < ob.gapTop + w; sy += 32) {
      ctx.beginPath();
      ctx.moveTo(x - 10, sy);
      ctx.lineTo(x + w + 10, sy + w * 0.65);
      ctx.stroke();
    }
    ctx.restore();

    // Shading & gold festive cap at bottom of top pillar
    const topShade = ctx.createLinearGradient(x, 0, x + w, 0);
    topShade.addColorStop(0, "rgba(0,0,0,0.25)");
    topShade.addColorStop(0.3, "rgba(255,255,255,0.16)");
    topShade.addColorStop(1, "rgba(0,0,0,0.3)");
    ctx.fillStyle = topShade;
    ctx.fillRect(x, 0, w, ob.gapTop);

    ctx.fillStyle = "#166534";
    ctx.beginPath();
    ctx.roundRect(x - 5, ob.gapTop - 16, w + 10, 16, 5);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(x - 5, ob.gapTop - 6, w + 10, 3);
    ctx.restore();

    // BOTTOM PILLAR: Brick Chimney or Decorated Tree Tower
    const botH = gY - ob.gapBot;
    if (ob.style === "chimney") {
      ctx.fillStyle = "#991b1b";
      ctx.fillRect(x, ob.gapBot, w, botH);

      // Brick mortar lines
      ctx.strokeStyle = "rgba(254, 226, 226, 0.25)";
      ctx.lineWidth = 1.5;
      for (let by = ob.gapBot + 18; by < gY; by += 16) {
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x + w, by);
        ctx.stroke();
      }

      // Chimney rim + snow cap
      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath();
      ctx.roundRect(x - 6, ob.gapBot, w + 12, 16, 4);
      ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.roundRect(x - 6, ob.gapBot - 2, w + 12, 7, 4);
      ctx.fill();
    } else {
      // Stacked festive evergreen pillar
      ctx.fillStyle = "#14532d";
      ctx.fillRect(x + 4, ob.gapBot + 10, w - 8, botH - 10);
      ctx.fillStyle = "#15803d";
      for (let ty = ob.gapBot; ty < gY - 12; ty += 26) {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, ty - 6);
        ctx.lineTo(x - 6, ty + 22);
        ctx.lineTo(x + w + 6, ty + 22);
        ctx.closePath();
        ctx.fill();
      }
      // Glowing star at peak
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(x + w * 0.5, ob.gapBot - 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating Bonus Gift inside gap
    if (ob.gift && !ob.gift.collected) {
      const gx = x + w * 0.5;
      const gy = ob.gift.y + Math.sin(animTime * 4 + x * 0.02) * 5;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 10;
      ctx.fillStyle = ob.gift.color;
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 22, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Gold ribbon
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-2.5, -11, 5, 22);
      ctx.fillRect(-11, -2.5, 22, 5);
      // Bow
      ctx.beginPath();
      ctx.arc(-4, -12, 3, 0, Math.PI * 2);
      ctx.arc(4, -12, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSleigh() {
    ctx.save();
    ctx.translate(sleigh.x, sleigh.y);
    ctx.rotate(sleigh.rot);

    // Curved gold runner
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-22, 14);
    ctx.lineTo(20, 14);
    ctx.quadraticCurveTo(28, 14, 28, 6);
    ctx.stroke();

    // Runner struts
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-12, 14);
    ctx.moveTo(12, 8);
    ctx.lineTo(12, 14);
    ctx.stroke();

    // Gift sack in back
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(-13, -4, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-15, -12, 4, 12);

    // Santa sitting in sleigh
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-4, -12, 14, 16, 5);
    ctx.fill();
    // Santa head & beard
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(4, -16, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(6, -13, 5.5, 0, Math.PI);
    ctx.fill();
    // Santa hat
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-2, -20);
    ctx.lineTo(-8, -28);
    ctx.lineTo(10, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-8, -28, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Crimson sleigh hull
    const hullGrad = ctx.createLinearGradient(0, -4, 0, 11);
    hullGrad.addColorStop(0, "#ef4444");
    hullGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(14, -4);
    ctx.quadraticCurveTo(24, -4, 24, 6);
    ctx.quadraticCurveTo(22, 11, 12, 11);
    ctx.lineTo(-18, 11);
    ctx.quadraticCurveTo(-24, 11, -22, -4);
    ctx.closePath();
    ctx.fill();

    // Gold trim & nose lantern
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-20, 1);
    ctx.lineTo(20, 1);
    ctx.stroke();

    ctx.fillStyle = "#fef08a";
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(24, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawGround() {
    const gY = groundY();
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, gY, width, GROUND_HEIGHT);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, gY, width, 14);

    // Scrolling snow-drift stripes for crisp motion feel
    const driftStep = 48;
    const offset = scrollX % driftStep;
    ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
    for (let x = -driftStep; x < width + driftStep; x += driftStep) {
      ctx.beginPath();
      ctx.roundRect(x - offset, gY + 18, 22, 5, 3);
      ctx.fill();
    }
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
    ctx.translate(sx, sy);

    drawSky();
    for (const ob of obstacles) drawObstacle(ob);
    drawGround();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawSleigh();

    ctx.font = "900 16px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = "#fde047";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    for (const f of snowflakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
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
