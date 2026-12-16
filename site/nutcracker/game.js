(() => {
  "use strict";

  const STORAGE_KEY = "nutcracker_scores_v1";
  const WORLD_W = 1000;
  const WORLD_H = 540;
  const GROUND_Y = 472;
  const SLING_X = 165;
  const SLING_Y = 365;
  const MAX_PULL = 112;
  const LAUNCH_POWER = 8.4;
  const GRAVITY = 880;
  const BAUBLE_R = 15;
  const AMMO_PER_LEVEL = 3;

  const BAUBLE_STYLES = [
    { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" }, // Crimson
    { main: "#f59e0b", hi: "#fde68a", dark: "#b45309" }, // Gold
    { main: "#38bdf8", hi: "#bae6fd", dark: "#0369a1" }, // Frost Blue
  ];

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudLevel = document.getElementById("hud-level");
  const hudLeft = document.getElementById("hud-left");
  const hudAmmo = document.getElementById("hud-ammo");
  const hudBest = document.getElementById("hud-best");
  const aimHint = document.getElementById("aim-hint");
  const rotateBanner = document.getElementById("rotate-banner");
  const levelCard = document.getElementById("level-card");
  const lcTitle = document.getElementById("lc-title");
  const lcMeta = document.getElementById("lc-meta");
  const btnNextLevel = document.getElementById("btn-next-level");
  const gameoverCard = document.getElementById("gameover-card");
  const goLevel = document.getElementById("go-level");
  const goMeta = document.getElementById("go-meta");
  const btnRetry = document.getElementById("btn-retry");
  const btnGoLevels = document.getElementById("btn-go-levels");
  const btnLevels = document.getElementById("btn-levels");
  const levelsOverlay = document.getElementById("levels-overlay");
  const levelsGrid = document.getElementById("levels-grid");
  const btnCloseLevels = document.getElementById("btn-close-levels");
  const btnLevelsOk = document.getElementById("btn-levels-ok");
  const btnRestartLv1 = document.getElementById("btn-restart-lv1");
  const btnSound = document.getElementById("btn-sound");
  const btnScores = document.getElementById("btn-scores");
  const scoresOverlay = document.getElementById("scores-overlay");
  const btnCloseScores = document.getElementById("btn-close-scores");
  const btnScoresOk = document.getElementById("btn-scores-ok");
  const btnResetScores = document.getElementById("btn-reset-scores");
  const statBest = document.getElementById("stat-best");
  const statToppled = document.getElementById("stat-toppled");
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

  const sfxLaunch = () => playTone(220, 540, 0.16, "triangle", 0.14);
  const sfxHitWood = () => playTone(190, 95, 0.09, "square", 0.09);
  const sfxHitStone = () => playTone(520, 310, 0.08, "triangle", 0.11);
  const sfxCrack = () => {
    playTone(520, 260, 0.12, "triangle", 0.14);
    setTimeout(() => playTone(780, 1180, 0.1, "sine", 0.1), 40);
  };
  const sfxWin = () => {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => playTone(f, f * 1.02, 0.16, "triangle", 0.13), i * 85);
    });
  };
  const sfxFail = () => {
    playTone(300, 140, 0.24, "sawtooth", 0.13);
    setTimeout(() => playTone(160, 85, 0.28, "sine", 0.14), 140);
  };

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestLevel: 1, totalToppled: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        bestLevel: Number(p.bestLevel) || 1,
        totalToppled: Number(p.totalToppled) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { bestLevel: 1, totalToppled: 0, top: [] };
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

  // Viewport transform (letterboxed / responsive fit for 1000x540 world)
  let width = 0;
  let height = 0;
  let dpr = 1;
  let viewScale = 1;
  let viewOffX = 0;
  let viewOffY = 0;

  let isPortraitLocked = false;

  function checkOrientation() {
    if (!rotateBanner) return;
    isPortraitLocked = window.innerWidth < window.innerHeight && window.innerWidth < 768;
    if (isPortraitLocked) dragging = false;
    rotateBanner.classList.toggle("hidden", !isPortraitLocked);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    viewScale = Math.min(width / WORLD_W, height / WORLD_H);
    viewOffX = (width - WORLD_W * viewScale) / 2;
    viewOffY = height - WORLD_H * viewScale; // anchor ground near bottom
    checkOrientation();
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - viewOffX) / viewScale,
      y: (sy - viewOffY) / viewScale,
    };
  }

  // Game state
  let level = 1;
  let ammoLeft = AMMO_PER_LEVEL;
  let runToppled = 0;
  let totalLevelNutcrackers = 3;
  let phase = "AIM"; // AIM | FLYING | SETTLING | LEVEL_CLEAR | GAME_OVER
  let settleTimer = 0;
  let dragging = false;
  let pullX = SLING_X;
  let pullY = SLING_Y;
  let animTime = 0;
  let shakeTime = 0;
  let lastTs = 0;

  let activeBauble = null; // { x, y, vx, vy, rot, spin, style, trail, hitCount }
  let blocks = []; // wooden / ice structural blocks
  let nutcrackers = []; // target figures
  let particles = [];
  let popups = [];
  let stars = [];
  let snowflakes = [];

  function initScenery() {
    stars = Array.from({ length: 55 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * (GROUND_Y * 0.65),
      r: 0.9 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));
    snowflakes = Array.from({ length: 55 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      r: 1.3 + Math.random() * 2.2,
      vy: 20 + Math.random() * 35,
      vx: -10 - Math.random() * 18,
    }));
  }

  function targetCountForLevel(lv) {
    if (lv === 1) return 3;
    if (lv === 2) return 5;
    return Math.min(12, 5 + (lv - 2));
  }

  function addBlock(x, y, w, h, material = "wood") {
    blocks.push({
      x,
      y,
      w,
      h,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      material, // "wood" | "ice" | "stone"
      static: material === "stone",
      hp: material === "stone" ? Infinity : material === "ice" ? 45 : 75,
      broken: false,
    });
  }

  function addNutcracker(x, y, coatColor) {
    const palette = ["#dc2626", "#1d4ed8", "#15803d", "#7c3aed"];
    nutcrackers.push({
      x,
      y,
      w: 28,
      h: 52,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      coat: coatColor || palette[nutcrackers.length % palette.length],
      knocked: false,
      fade: 1,
    });
  }

  function buildLevel(lv) {
    blocks = [];
    nutcrackers = [];
    particles = [];
    popups = [];
    activeBauble = null;
    ammoLeft = AMMO_PER_LEVEL;
    phase = "AIM";
    dragging = false;
    pullX = SLING_X;
    pullY = SLING_Y;

    const baseX = 635;
    const gY = GROUND_Y;
    const targetN = targetCountForLevel(lv);

    if (lv === 1) {
      // Level 1: 3 Nutcrackers in a classic cozy 2-tier wooden chalet
      addBlock(baseX - 68, gY - 36, 18, 72, "wood");
      addBlock(baseX + 68, gY - 36, 18, 72, "wood");
      addBlock(baseX, gY - 80, 176, 16, "wood");
      addNutcracker(baseX - 28, gY - 26, "#dc2626");
      addNutcracker(baseX + 28, gY - 26, "#1d4ed8");
      addNutcracker(baseX, gY - 114, "#15803d");
    } else if (lv === 2) {
      // Level 2: 5 Nutcrackers — front wooden chalet + rear stone ledge that can't be broken from underneath
      // Front wooden bay (2 ground + 1 roof)
      addBlock(515, gY - 36, 18, 72, "wood");
      addBlock(625, gY - 36, 18, 72, "wood");
      addBlock(570, gY - 80, 142, 16, "wood");
      addNutcracker(548, gY - 26, "#dc2626");
      addNutcracker(592, gY - 26, "#1d4ed8");
      addNutcracker(570, gY - 114, "#15803d");

      // Rear indestructible stone shelf (2 Nutcrackers protected from below)
      addBlock(795, gY - 110, 150, 22, "stone");
      addBlock(795, gY - 50, 32, 100, "stone");
      addNutcracker(760, gY - 147, "#7c3aed");
      addNutcracker(830, gY - 147, "#dc2626");
    } else if (lv === 3) {
      // Level 3: 6 Nutcrackers — low stone-shielded bunker + high floating stone balcony
      // Stone shield wall in front forcing a high lob or bank shot
      addBlock(485, gY - 58, 22, 116, "stone");
      // Ground wood structure behind shield
      addBlock(595, gY - 36, 16, 72, "ice");
      addBlock(685, gY - 36, 16, 72, "wood");
      addBlock(640, gY - 80, 128, 16, "wood");
      addNutcracker(545, gY - 26, "#dc2626");
      addNutcracker(640, gY - 26, "#1d4ed8");
      addNutcracker(640, gY - 114, "#15803d");

      // High indestructible stone balcony at rear-top
      addBlock(830, gY - 185, 168, 22, "stone");
      addBlock(830, gY - 92, 28, 165, "stone");
      addNutcracker(785, gY - 222, "#7c3aed");
      addNutcracker(830, gY - 222, "#dc2626");
      addNutcracker(875, gY - 222, "#1d4ed8");
    } else if (lv === 4) {
      // Level 4: 7 Nutcrackers — stone-roofed bunker (must shoot low) + twin upper stone perches
      // Low stone-roofed bunker
      addBlock(590, gY - 102, 156, 22, "stone");
      addBlock(658, gY - 46, 22, 92, "stone");
      addNutcracker(555, gY - 26, "#dc2626");
      addNutcracker(610, gY - 26, "#1d4ed8");

      // Wood tower on top of bunker roof
      addBlock(545, gY - 148, 16, 68, "ice");
      addBlock(635, gY - 148, 16, 68, "ice");
      addBlock(590, gY - 190, 122, 16, "wood");
      addNutcracker(590, gY - 139, "#15803d");
      addNutcracker(590, gY - 224, "#7c3aed");

      // Separate rear stone pillar + high ledge
      addBlock(825, gY - 140, 150, 22, "stone");
      addBlock(825, gY - 64, 28, 128, "stone");
      addNutcracker(780, gY - 177, "#dc2626");
      addNutcracker(825, gY - 177, "#1d4ed8");
      addNutcracker(870, gY - 177, "#15803d");
    } else {
      // Level 5+: Escalating multi-structure fortresses with indestructible stone shelves, shield walls & split tiers
      let placed = 0;
      const shift = ((lv - 5) % 3) * 18;

      // 1. Front stone shield wall (taller on odd levels)
      const shieldH = lv % 2 === 1 ? 128 : 96;
      addBlock(455 + shift, gY - shieldH / 2, 22, shieldH, "stone");

      // 2. Mid-field indestructible stone shelf with wood/ice sub-tower
      const midX = 605 + shift * 0.5;
      const midY = gY - (lv % 2 === 0 ? 112 : 96);
      addBlock(midX, midY, 154, 22, "stone");
      addBlock(midX + 64, gY - (gY - midY) / 2, 22, gY - midY - 11, "stone");

      // Guarded underneath the stone shelf (must thread a low shot!)
      if (placed < targetN) {
        addNutcracker(midX - 24, gY - 26);
        placed++;
      }
      if (placed < targetN) {
        addNutcracker(midX + 18, gY - 26);
        placed++;
      }

      // Perched on top of mid stone shelf inside ice/wood frame
      addBlock(midX - 52, midY - 46, 16, 68, "ice");
      addBlock(midX + 52, midY - 46, 16, 68, "wood");
      addBlock(midX, midY - 88, 134, 16, "wood");
      if (placed < targetN) {
        addNutcracker(midX - 20, midY - 37);
        placed++;
      }
      if (placed < targetN) {
        addNutcracker(midX + 20, midY - 37);
        placed++;
      }
      if (placed < targetN) {
        addNutcracker(midX, midY - 122);
        placed++;
      }

      // 3. Rear high indestructible stone citadel (cannot be broken from beneath!)
      const rearX = 830;
      const rearY = gY - (165 + ((lv - 5) % 3) * 24);
      addBlock(rearX, rearY, 178, 22, "stone");
      addBlock(rearX, gY - (gY - rearY) / 2, 28, gY - rearY - 11, "stone");

      // Ground guard behind rear pillar
      if (placed < targetN) {
        addNutcracker(rearX - 54, gY - 26);
        placed++;
      }

      // Fill remaining Nutcrackers on the rear high stone ledge (with optional upper wood beam)
      const rearLeft = targetN - placed;
      const onLedge = Math.min(4, rearLeft);
      for (let i = 0; i < onLedge; i++) {
        const nx = rearX - ((onLedge - 1) * 42) / 2 + i * 42;
        addNutcracker(nx, rearY - 37);
        placed++;
      }

      // Extra upper wood shelf on rear citadel for very high levels (9–12 Nutcrackers)
      if (placed < targetN) {
        addBlock(rearX - 66, rearY - 46, 16, 68, "wood");
        addBlock(rearX + 66, rearY - 46, 16, 68, "wood");
        addBlock(rearX, rearY - 88, 158, 16, "wood");
        const topLeft = targetN - placed;
        for (let i = 0; i < topLeft; i++) {
          const nx = rearX - ((topLeft - 1) * 44) / 2 + i * 44;
          addNutcracker(nx, rearY - 122);
          placed++;
        }
      }
    }

    totalLevelNutcrackers = nutcrackers.length;
    levelCard.classList.add("hidden");
    gameoverCard.classList.add("hidden");
    if (lv === 1) aimHint.classList.remove("hidden");
    else aimHint.classList.add("hidden");
    updateHud();
  }

  function standingCount() {
    return nutcrackers.filter((n) => !n.knocked).length;
  }

  function updateHud() {
    hudLevel.textContent = String(level);
    hudLeft.textContent = `${standingCount()} / ${totalLevelNutcrackers}`;
    hudAmmo.textContent = ammoLeft > 0 ? "🔴".repeat(ammoLeft) : "—";
    hudBest.textContent = `Lv ${scores.bestLevel}`;
  }

  function spawnBurst(x, y, count, colors = ["#fbbf24", "#ffffff", "#ef4444"]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 55 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 45,
        r: 2 + Math.random() * 3.5,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        color: colors[i % colors.length],
      });
    }
  }

  function knockNutcracker(n) {
    if (n.knocked) return;
    n.knocked = true;
    runToppled += 1;
    sfxCrack();
    spawnBurst(n.x, n.y, 16, ["#fbbf24", n.coat, "#ffffff", "#4ade80"]);
    popups.push({ x: n.x, y: n.y - 26, vy: -50, text: "CRACK! ✨", life: 0.85, maxLife: 0.85 });
    updateHud();
  }

  function recordRunEnd() {
    if (level > scores.bestLevel) scores.bestLevel = level;
    scores.totalToppled += runToppled;
    scores.top.push({
      level,
      toppled: runToppled,
      date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    });
    scores.top.sort((a, b) => b.level - a.level || b.toppled - a.toppled);
    scores.top = scores.top.slice(0, 5);
    saveScores(scores);
    updateHud();
  }

  function openScores() {
    statBest.textContent = `Lv ${scores.bestLevel}`;
    statToppled.textContent = String(scores.totalToppled);
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No runs yet — pull back the slingshot!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((r, i) => `<li><span>#${i + 1} — ${r.date}</span><strong>Level ${r.level} (${r.toppled} 🪖)</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  function openLevels() {
    const maxUnlocked = Math.max(1, scores.bestLevel, level);
    levelsGrid.innerHTML = Array.from({ length: maxUnlocked }, (_, idx) => {
      const lv = idx + 1;
      const count = targetCountForLevel(lv);
      const isCur = lv === level;
      return `<button type="button" class="level-tile ${isCur ? "current" : ""}" data-lv="${lv}">Lv ${lv}<small>${count} 🪖</small></button>`;
    }).join("");
    levelsOverlay.classList.remove("hidden");
  }

  // Slingshot Pointer Controls
  canvas.addEventListener("pointerdown", (e) => {
    if (isPortraitLocked) return;
    if (!scoresOverlay.classList.contains("hidden") || !levelsOverlay.classList.contains("hidden")) return;
    e.preventDefault();
    ensureAudio();

    if (phase === "FLYING" || phase === "SETTLING") {
      // Allow quick tap to skip waiting once bauble slows down
      if (settleTimer > 0.7) settleTimer = 99;
      return;
    }

    if (phase !== "AIM" || ammoLeft <= 0) return;

    const pt = screenToWorld(e.clientX, e.clientY);
    if (Math.hypot(pt.x - SLING_X, pt.y - SLING_Y) < 95) {
      dragging = true;
      aimHint.classList.add("hidden");
      updatePull(pt.x, pt.y);
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    updatePull(pt.x, pt.y);
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;

    const dx = SLING_X - pullX;
    const dy = SLING_Y - pullY;
    const dist = Math.hypot(dx, dy);
    if (dist < 16) {
      pullX = SLING_X;
      pullY = SLING_Y;
      return;
    }

    const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - ammoLeft) % BAUBLE_STYLES.length];
    ammoLeft -= 1;
    activeBauble = {
      x: pullX,
      y: pullY,
      vx: dx * LAUNCH_POWER,
      vy: dy * LAUNCH_POWER,
      rot: 0,
      spin: 5,
      style,
      trail: [],
      hitCount: 0,
    };
    pullX = SLING_X;
    pullY = SLING_Y;
    phase = "FLYING";
    settleTimer = 0;
    sfxLaunch();
    updateHud();
  });

  function updatePull(wx, wy) {
    let dx = wx - SLING_X;
    let dy = wy - SLING_Y;
    const d = Math.hypot(dx, dy);
    if (d > MAX_PULL) {
      dx = (dx / d) * MAX_PULL;
      dy = (dy / d) * MAX_PULL;
    }
    pullX = SLING_X + dx;
    pullY = Math.min(GROUND_Y - 22, SLING_Y + dy);
  }

  btnNextLevel.addEventListener("click", () => {
    level += 1;
    if (level > scores.bestLevel) {
      scores.bestLevel = level;
      saveScores(scores);
    }
    buildLevel(level);
  });

  // Retry current level instead of resetting back to Level 1!
  btnRetry.addEventListener("click", () => {
    buildLevel(level);
  });

  btnGoLevels.addEventListener("click", () => {
    gameoverCard.classList.add("hidden");
    openLevels();
  });

  btnLevels.addEventListener("click", openLevels);
  btnCloseLevels.addEventListener("click", () => levelsOverlay.classList.add("hidden"));
  btnLevelsOk.addEventListener("click", () => levelsOverlay.classList.add("hidden"));
  btnRestartLv1.addEventListener("click", () => {
    levelsOverlay.classList.add("hidden");
    level = 1;
    buildLevel(1);
  });
  levelsGrid.addEventListener("click", (e) => {
    const tile = e.target.closest(".level-tile");
    if (!tile) return;
    const chosen = Number(tile.dataset.lv) || 1;
    levelsOverlay.classList.add("hidden");
    level = chosen;
    buildLevel(level);
  });

  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });
  btnScores.addEventListener("click", openScores);
  btnCloseScores.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnScoresOk.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnResetScores.addEventListener("click", () => {
    scores = { bestLevel: 1, totalToppled: 0, top: [] };
    saveScores(scores);
    updateHud();
    openScores();
  });

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", checkOrientation);

  // Physics helpers
  function circleRectHit(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = Math.max(rx - rw / 2, Math.min(cx, rx + rw / 2));
    const closestY = Math.max(ry - rh / 2, Math.min(cy, ry + rh / 2));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= cr * cr;
  }

  function update(dt) {
    if (isPortraitLocked) return;
    animTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Snowflakes
    for (const f of snowflakes) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > WORLD_H) {
        f.y = -5;
        f.x = Math.random() * WORLD_W;
      }
      if (f.x < -5) f.x = WORLD_W + 5;
    }

    // Particles & popups
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * 0.45 * dt;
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

    // Active Bauble physics
    if (activeBauble) {
      const b = activeBauble;
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;

      if (b.trail.length === 0 || Math.hypot(b.x - b.trail[b.trail.length - 1].x, b.y - b.trail[b.trail.length - 1].y) > 10) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 26) b.trail.shift();
      }

      // Ground bounce
      if (b.y + BAUBLE_R > GROUND_Y) {
        b.y = GROUND_Y - BAUBLE_R;
        if (Math.abs(b.vy) > 95) {
          b.vy = -b.vy * 0.46;
          b.vx *= 0.76;
          b.spin = b.vx * 0.03;
          spawnBurst(b.x, GROUND_Y, 6, ["#ffffff"]);
        } else {
          b.vy = 0;
          b.vx *= 1 - 2.8 * dt;
          b.spin = b.vx * 0.025;
        }
      }

      // Collisions with blocks
      for (const blk of blocks) {
        if (blk.broken) continue;
        if (circleRectHit(b.x, b.y, BAUBLE_R, blk.x, blk.y, blk.w, blk.h)) {
          if (blk.static) {
            // Indestructible stone: clean ricochet off the nearest face
            const penX = blk.w * 0.5 + BAUBLE_R - Math.abs(b.x - blk.x);
            const penY = blk.h * 0.5 + BAUBLE_R - Math.abs(b.y - blk.y);
            if (penX < penY) {
              b.x += b.x < blk.x ? -penX : penX;
              b.vx = -b.vx * 0.55;
              b.vy *= 0.85;
            } else {
              b.y += b.y < blk.y ? -penY : penY;
              b.vy = -b.vy * 0.55;
              b.vx *= 0.82;
            }
            b.spin = b.vx * 0.03;
            shakeTime = 0.08;
            sfxHitStone();
            spawnBurst(b.x, b.y, 7, ["#cbd5e1", "#ffffff", "#fbbf24"]);
            continue;
          }

          const speed = Math.hypot(b.vx, b.vy);
          const dmg = speed * 0.16;
          blk.hp -= dmg;
          blk.vx += b.vx * 0.55;
          blk.vy += b.vy * 0.35 - 45;
          blk.vrot += (b.vx > 0 ? 1 : -1) * Math.min(6, speed * 0.008);

          // Bauble loses some momentum on impact (plows through ice more easily)
          const damp = blk.material === "ice" ? 0.78 : 0.62;
          b.vx *= damp;
          b.vy *= damp;
          b.hitCount += 1;
          shakeTime = 0.12;
          sfxHitWood();
          spawnBurst(b.x, b.y, 9, blk.material === "ice" ? ["#bae6fd", "#ffffff"] : ["#d97706", "#fde68a"]);

          if (blk.hp <= 0) {
            blk.broken = true;
            spawnBurst(blk.x, blk.y, 14, blk.material === "ice" ? ["#7dd3fc", "#ffffff"] : ["#b45309", "#fcd34d"]);
          }
        }
      }

      // Collisions with Nutcrackers
      for (const n of nutcrackers) {
        if (n.knocked) continue;
        if (circleRectHit(b.x, b.y, BAUBLE_R + 3, n.x, n.y, n.w, n.h)) {
          n.vx += b.vx * 0.7 + 90;
          n.vy += b.vy * 0.45 - 120;
          n.vrot += (b.vx >= 0 ? 1 : -1) * 7.5;
          b.vx *= 0.76;
          b.vy *= 0.76;
          shakeTime = 0.14;
          knockNutcracker(n);
        }
      }
    }

    // Update blocks (gravity + support + tumbling)
    for (const blk of blocks) {
      if (blk.broken || blk.static) continue;
      blk.vy += GRAVITY * dt;
      blk.x += blk.vx * dt;
      blk.y += blk.vy * dt;
      blk.rot += blk.vrot * dt;

      // Ground floor
      const halfH = blk.h * 0.5;
      if (blk.y + halfH >= GROUND_Y) {
        if (blk.vy > 210) {
          blk.hp -= blk.vy * 0.14;
          if (blk.hp <= 0) {
            blk.broken = true;
            spawnBurst(blk.x, blk.y, 12, ["#b45309", "#fde68a"]);
            continue;
          }
        }
        blk.y = GROUND_Y - halfH;
        blk.vy = 0;
        blk.vx *= 1 - 6 * dt;
        blk.vrot *= 1 - 6 * dt;
      }

      // Rest on intact blocks below
      for (const other of blocks) {
        if (other === blk || other.broken) continue;
        const overlapX = Math.abs(blk.x - other.x) < (blk.w + other.w) * 0.48;
        if (overlapX && blk.y < other.y && blk.y + halfH >= other.y - other.h * 0.5 && blk.vy >= 0) {
          blk.y = other.y - other.h * 0.5 - halfH;
          blk.vy = 0;
          blk.vx *= 1 - 4 * dt;
        }
      }

      // Falling / flying block knocks over Nutcrackers!
      const blkSpeed = Math.hypot(blk.vx, blk.vy);
      if (blkSpeed > 95 || Math.abs(blk.rot) > 0.35) {
        for (const n of nutcrackers) {
          if (n.knocked) continue;
          if (
            Math.abs(blk.x - n.x) < (blk.w + n.w) * 0.52 &&
            Math.abs(blk.y - n.y) < (blk.h + n.h) * 0.52
          ) {
            n.vx += blk.vx * 0.65 + (blk.x < n.x ? 70 : -70);
            n.vy -= 95;
            n.vrot += (blk.x < n.x ? 1 : -1) * 6;
            knockNutcracker(n);
          }
        }
      }
    }

    // Update Nutcrackers (gravity, landing on beams, domino knockdowns)
    for (const n of nutcrackers) {
      if (n.knocked) {
        n.vy += GRAVITY * dt;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.rot += n.vrot * dt;
        n.fade = Math.max(0, n.fade - dt * 1.15);
        continue;
      }

      n.vy += GRAVITY * dt;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.rot += n.vrot * dt;

      const halfH = n.h * 0.5;
      // Ground landing
      if (n.y + halfH >= GROUND_Y) {
        if (n.vy > 195) {
          knockNutcracker(n);
          continue;
        }
        n.y = GROUND_Y - halfH;
        n.vy = 0;
        n.vx *= 1 - 7 * dt;
      }

      // Support on intact blocks below
      for (const blk of blocks) {
        if (blk.broken) continue;
        const overlapX = Math.abs(n.x - blk.x) < (n.w + blk.w) * 0.46;
        if (overlapX && n.y < blk.y && n.y + halfH >= blk.y - blk.h * 0.5 && n.vy >= 0) {
          if (n.vy > 210) {
            knockNutcracker(n);
            break;
          }
          n.y = blk.y - blk.h * 0.5 - halfH;
          n.vy = 0;
          n.vx += blk.vx * 0.12;
          n.vx *= 1 - 5 * dt;
          if (Math.abs(blk.rot) > 0.35) {
            n.vrot += blk.rot * 5 * dt;
          }
        }
      }

      // Domino check: tipped over, fast horizontal knock, or fell off screen
      if (Math.abs(n.rot) > 0.55 || Math.abs(n.vx) > 140 || n.x > WORLD_W + 40 || n.x < -40) {
        knockNutcracker(n);
      }
    }

    // Phase transitions after shot
    if (phase === "FLYING" || phase === "SETTLING") {
      settleTimer += dt;

      // Instant level clear celebration once all Nutcrackers are knocked down!
      if (standingCount() === 0 && settleTimer > 0.45) {
        phase = "LEVEL_CLEAR";
        sfxWin();
        const nextCount = targetCountForLevel(level + 1);
        lcTitle.textContent = `Level ${level} Clear!`;
        lcMeta.textContent = `Next: Level ${level + 1} (${nextCount} Nutcrackers)`;
        levelCard.classList.remove("hidden");
        return;
      }

      const b = activeBauble;
      const baubleDone =
        !b ||
        b.x > WORLD_W + 60 ||
        b.x < -60 ||
        (Math.hypot(b.vx, b.vy) < 28 && b.y >= GROUND_Y - BAUBLE_R - 4);

      if (baubleDone) phase = "SETTLING";

      // Check if everything has settled or max shot time elapsed
      let anythingMoving = false;
      for (const blk of blocks) {
        if (!blk.broken && Math.hypot(blk.vx, blk.vy) > 25) anythingMoving = true;
      }
      for (const n of nutcrackers) {
        if (!n.knocked && Math.hypot(n.vx, n.vy) > 20) anythingMoving = true;
      }

      if ((phase === "SETTLING" && !anythingMoving && settleTimer > 0.8) || settleTimer > 3.8) {
        activeBauble = null;
        if (standingCount() === 0) {
          phase = "LEVEL_CLEAR";
          sfxWin();
          const nextCount = targetCountForLevel(level + 1);
          lcTitle.textContent = `Level ${level} Clear!`;
          lcMeta.textContent = `Next: Level ${level + 1} (${nextCount} Nutcrackers)`;
          levelCard.classList.remove("hidden");
        } else if (ammoLeft > 0) {
          phase = "AIM";
        } else {
          phase = "GAME_OVER";
          sfxFail();
          recordRunEnd();
          goLevel.textContent = `Level ${level}`;
          goMeta.textContent = `Best: Level ${scores.bestLevel} • Toppled: ${runToppled} 🪖`;
          btnRetry.textContent = `Retry Level ${level}`;
          gameoverCard.classList.remove("hidden");
        }
      }
    }
  }

  // Drawing
  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, "#050d1e");
    grad.addColorStop(0.55, "#10284c");
    grad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = grad;
    ctx.fillRect(-300, -300, WORLD_W + 600, WORLD_H + 600);

    // Stars
    for (const st of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.8 + st.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Northern Lights ribbon
    ctx.save();
    const baseY = 92;
    const aGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 50);
    aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
    aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
    aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(-100, baseY + 50);
    for (let x = -100; x <= WORLD_W + 100; x += 35) {
      ctx.lineTo(x, baseY + Math.sin(x * 0.008 + animTime * 0.85) * 16);
    }
    ctx.lineTo(WORLD_W + 100, baseY + 50);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Moon
    ctx.save();
    ctx.fillStyle = "#fef3c7";
    ctx.shadowColor = "rgba(254, 243, 199, 0.5)";
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(855, 86, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Distant snowy mountains
    ctx.fillStyle = "#162d4d";
    ctx.beginPath();
    ctx.moveTo(-200, GROUND_Y);
    for (let x = -200; x <= WORLD_W + 200; x += 220) {
      ctx.lineTo(x + 110, GROUND_Y - 140);
      ctx.lineTo(x + 220, GROUND_Y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawBauble(x, y, r, style, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    grad.addColorStop(0, style.hi);
    grad.addColorStop(0.55, style.main);
    grad.addColorStop(1, style.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Gold decorative band
    ctx.strokeStyle = "rgba(254, 240, 138, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r + 2, 0);
    ctx.lineTo(r - 2, 0);
    ctx.stroke();

    // Specular shine
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.beginPath();
    ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.25, r * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Gold ornament cap
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-4, -r - 3, 8, 4.5);
    ctx.restore();
  }

  function drawSlingshotBack() {
    // Festive wooden Y-fork (back prong + base)
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(SLING_X, GROUND_Y);
    ctx.lineTo(SLING_X, SLING_Y + 28);
    ctx.lineTo(SLING_X + 14, SLING_Y - 6);
    ctx.stroke();

    // Waiting ammo baubles lined up on the snow behind slingshot
    for (let i = 1; i < ammoLeft; i++) {
      const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - ammoLeft + i) % BAUBLE_STYLES.length];
      drawBauble(SLING_X - 42 - i * 32, GROUND_Y - 12, 12, style, 0);
    }

    // Back elastic band when aiming
    if (phase === "AIM" && ammoLeft > 0) {
      ctx.strokeStyle = "#b91c1c";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(SLING_X + 14, SLING_Y - 4);
      ctx.lineTo(pullX, pullY);
      ctx.stroke();
    }
  }

  function drawSlingshotFront() {
    // Trajectory dots when pulling back
    if (dragging) {
      const dx = SLING_X - pullX;
      const dy = SLING_Y - pullY;
      if (Math.hypot(dx, dy) >= 16) {
        const vx = dx * LAUNCH_POWER;
        const vy = dy * LAUNCH_POWER;
        ctx.fillStyle = "rgba(254, 240, 138, 0.78)";
        for (let t = 0.07; t <= 0.72; t += 0.065) {
          const px = pullX + vx * t;
          const py = pullY + vy * t + 0.5 * GRAVITY * t * t;
          if (py > GROUND_Y) break;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 4.5 - t * 3.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Bauble sitting in sling
    if (phase === "AIM" && ammoLeft > 0) {
      const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - ammoLeft) % BAUBLE_STYLES.length];
      drawBauble(pullX, pullY, BAUBLE_R, style, 0);

      // Front elastic band
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(SLING_X - 13, SLING_Y - 4);
      ctx.lineTo(pullX, pullY);
      ctx.stroke();
    }

    // Front wooden prong
    ctx.strokeStyle = "#92400e";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(SLING_X, SLING_Y + 28);
    ctx.lineTo(SLING_X - 13, SLING_Y - 6);
    ctx.stroke();
  }

  function drawBlock(blk) {
    if (blk.broken) return;
    ctx.save();
    ctx.translate(blk.x, blk.y);
    ctx.rotate(blk.rot);
    if (blk.material === "stone") {
      // Indestructible frosted castle stone
      const sGrad = ctx.createLinearGradient(0, -blk.h / 2, 0, blk.h / 2);
      sGrad.addColorStop(0, "#64748b");
      sGrad.addColorStop(0.5, "#475569");
      sGrad.addColorStop(1, "#334155");
      ctx.fillStyle = sGrad;
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-blk.w / 2, -blk.h / 2, blk.w, blk.h, 3);
      ctx.fill();
      ctx.stroke();

      // Subtle stone brick seams
      ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
      ctx.lineWidth = 1.2;
      if (blk.w >= blk.h) {
        for (let sx = -blk.w / 2 + 26; sx < blk.w / 2 - 10; sx += 28) {
          ctx.beginPath();
          ctx.moveTo(sx, -blk.h / 2);
          ctx.lineTo(sx, blk.h / 2);
          ctx.stroke();
        }
        // Snow cap along top of stone ledge
        ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
        ctx.beginPath();
        ctx.roundRect(-blk.w / 2 + 1, -blk.h / 2, blk.w - 2, 4.5, 2);
        ctx.fill();
      } else {
        for (let sy = -blk.h / 2 + 20; sy < blk.h / 2 - 8; sy += 22) {
          ctx.beginPath();
          ctx.moveTo(-blk.w / 2, sy);
          ctx.lineTo(blk.w / 2, sy);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (blk.material === "ice") {
      ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
      ctx.strokeStyle = "#38bdf8";
    } else {
      ctx.fillStyle = "#b45309";
      ctx.strokeStyle = "#78350f";
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-blk.w / 2, -blk.h / 2, blk.w, blk.h, 4);
    ctx.fill();
    ctx.stroke();

    // Wood grain / ice highlight
    ctx.strokeStyle = blk.material === "ice" ? "rgba(255,255,255,0.65)" : "rgba(254,243,199,0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-blk.w * 0.35, -blk.h * 0.15);
    ctx.lineTo(blk.w * 0.35, -blk.h * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  function drawNutcracker(n) {
    if (n.fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = n.fade;
    ctx.translate(n.x, n.y);
    ctx.rotate(n.rot);

    // Boots & pedestal base
    ctx.fillStyle = "#111827";
    ctx.fillRect(-10, 14, 8, 12);
    ctx.fillRect(2, 14, 8, 12);

    // Soldier jacket
    ctx.fillStyle = n.coat;
    ctx.beginPath();
    ctx.roundRect(-12, -8, 24, 24, 4);
    ctx.fill();

    // Gold uniform frogs & belt
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-10, -4, 20, 2.5);
    ctx.fillRect(-10, 2, 20, 2.5);
    ctx.fillStyle = "#111827";
    ctx.fillRect(-12, 8, 24, 4);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-3, 7.5, 6, 5);

    // Face
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.roundRect(-9, -22, 18, 15, 4);
    ctx.fill();

    // Eyes + rosy cheeks
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-3.5, -17, 1.5, 0, Math.PI * 2);
    ctx.arc(3.5, -17, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // White mustache & Nutcracker teeth/beard
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-7, -13, 14, 4);
    ctx.fillRect(-5, -10, 10, 5);

    // Tall royal shako hat with gold trim & crown star
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.roundRect(-10, -35, 20, 14, 3);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-10, -24, 20, 3);
    ctx.beginPath();
    ctx.arc(0, -30, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#081326";
    ctx.fillRect(0, 0, width, height);

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;

    ctx.translate(viewOffX + sx, viewOffY + sy);
    ctx.scale(viewScale, viewScale);

    drawSky();

    // Snowy ground
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(-300, GROUND_Y, WORLD_W + 600, 240);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-300, GROUND_Y, WORLD_W + 600, 14);

    drawSlingshotBack();

    // Structure & Nutcrackers
    for (const blk of blocks) drawBlock(blk);
    for (const n of nutcrackers) drawNutcracker(n);

    // Active bauble trail & bauble
    if (activeBauble) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      for (let i = 0; i < activeBauble.trail.length; i++) {
        const pt = activeBauble.trail[i];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2 + (i / activeBauble.trail.length) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      drawBauble(activeBauble.x, activeBauble.y, BAUBLE_R, activeBauble.style, activeBauble.rot);
    }

    drawSlingshotFront();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    ctx.font = "900 18px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.textAlign = "center";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = "#0f172a";
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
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

  initScenery();
  resize();
  // Resume from highest unlocked level so players can continue where they left off
  level = Math.max(1, scores.bestLevel);
  buildLevel(level);
  requestAnimationFrame(loop);
})();
