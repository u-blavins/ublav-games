(() => {
  "use strict";

  const STORAGE_KEY = "smack_the_grinch_scores_v1";
  const MAX_TRIES = 5;
  const PIXELS_PER_METER = 14;
  const GRAVITY = 980; // px/s^2

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudDist = document.getElementById("hud-dist");
  const hudBest = document.getElementById("hud-best");
  const hudRound = document.getElementById("hud-round");
  const toastEl = document.getElementById("toast");
  const promptEl = document.getElementById("prompt");
  const promptTitle = document.getElementById("prompt-title");
  const promptSub = document.getElementById("prompt-sub");
  const resultBanner = document.getElementById("result-banner");
  const resultTag = document.getElementById("result-tag");
  const resultDist = document.getElementById("result-dist");
  const resultMeta = document.getElementById("result-meta");
  const btnNext = document.getElementById("btn-next");
  const btnSound = document.getElementById("btn-sound");
  const btnScores = document.getElementById("btn-scores");
  const modalBackdrop = document.getElementById("modal-backdrop");
  const btnCloseModal = document.getElementById("btn-close-modal");
  const btnNewSession = document.getElementById("btn-new-session");
  const btnResetScores = document.getElementById("btn-reset-scores");
  const sessionSummary = document.getElementById("session-summary");
  const summaryTotal = document.getElementById("summary-total");
  const summaryBest = document.getElementById("summary-best");
  const summaryTries = document.getElementById("summary-tries");
  const statBestHit = document.getElementById("stat-best-hit");
  const statBestTotal = document.getElementById("stat-best-total");
  const topHitsList = document.getElementById("top-hits-list");

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    setTimeout(() => toastEl.classList.add("hidden"), 4000);
  }

  // Audio (Web Audio synth — zero external files)
  let soundOn = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.14) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function sfxJump() {
    playTone(300, 620, 0.16, "triangle", 0.12);
  }

  function sfxWhack(power) {
    playTone(170 + power * 180, 65, 0.18, "sawtooth", 0.22);
    playTone(420 + power * 240, 220, 0.12, "square", 0.12);
  }

  function sfxBounce() {
    playTone(220, 110, 0.1, "triangle", 0.14);
  }

  function sfxPlop() {
    playTone(130, 50, 0.18, "sine", 0.16);
  }

  function sfxBaubleBoom() {
    // Festive pop + punchy launch boom
    playTone(240, 55, 0.24, "sawtooth", 0.24);
    playTone(620, 1240, 0.14, "triangle", 0.16);
    setTimeout(() => playTone(880, 1560, 0.12, "sine", 0.12), 45);
  }

  function sfxFanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => playTone(f, f * 1.02, 0.16, "triangle", 0.14), i * 80);
    });
  }

  // Storage + cross-subdomain migration merge
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { bestHit: 0, bestTotal: 0, topHits: [] };
      const parsed = JSON.parse(raw);
      return {
        bestHit: Number(parsed.bestHit) || 0,
        bestTotal: Number(parsed.bestTotal) || 0,
        topHits: Array.isArray(parsed.topHits) ? parsed.topHits : [],
      };
    } catch {
      return { bestHit: 0, bestTotal: 0, topHits: [] };
    }
  }

  function saveScores(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function mergeMigratedScores(current) {
    const hash = window.location.hash || "";
    const match = hash.match(/^#migrate=([A-Za-z0-9+/=_-]+)$/);
    if (!match) return current;

    try {
      const b64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
      const jsonStr = decodeURIComponent(escape(atob(b64)));
      const incoming = JSON.parse(jsonStr);

      const merged = {
        bestHit: Math.max(current.bestHit, Number(incoming.bestHit) || 0),
        bestTotal: Math.max(current.bestTotal, Number(incoming.bestTotal) || 0),
        topHits: [...current.topHits],
      };

      if (Array.isArray(incoming.topHits)) {
        for (const item of incoming.topHits) {
          const dist = Number(item && item.dist);
          const date = String((item && item.date) || "");
          if (!Number.isFinite(dist) || dist <= 0) continue;
          const dup = merged.topHits.some((e) => e.dist === dist && e.date === date);
          if (!dup) merged.topHits.push({ dist, date });
        }
        merged.topHits.sort((a, b) => b.dist - a.dist);
        merged.topHits = merged.topHits.slice(0, 5);
      }

      saveScores(merged);
      history.replaceState(null, "", window.location.pathname + window.location.search);
      if (merged.bestHit > 0) {
        showToast(`🏆 Scores imported! Best: ${merged.bestHit.toFixed(1)}m`);
      }
      return merged;
    } catch {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      return current;
    }
  }

  let scores = mergeMigratedScores(loadScores());

  // Game state
  let width = 0;
  let height = 0;
  let dpr = 1;

  const GROUND_OFFSET = 96;
  const LAUNCH_X = 180;
  const CLIFF_TOP_Y_OFFSET = 270;

  let state = "READY"; // READY | FALLING | FLYING | LANDED
  let currentTry = 1;
  let sessionHits = [];

  const grinch = {
    x: LAUNCH_X - 58,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    stuck: false,
    bounces: 0,
    baublesHit: 0,
    peakMeters: 0,
  };

  const batter = {
    x: LAUNCH_X - 18,
    swingProgress: 0,
    swinging: false,
    swungThisTry: false,
  };

  let cameraX = 0;
  let cameraZoom = 1;
  let shakeTime = 0;
  let particles = [];
  let candyCanes = [];
  let baubles = [];
  let popups = [];
  let snowflakes = [];
  let stars = [];
  let trees = [];
  let hitFlash = 0;
  let animTime = 0;
  let lastTimestamp = 0;

  const BAUBLE_COLORS = [
    { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" }, // festive red
    { main: "#f59e0b", hi: "#fde68a", dark: "#b45309" }, // gold
    { main: "#3b82f6", hi: "#93c5fd", dark: "#1d4ed8" }, // frost blue
    { main: "#a855f7", hi: "#d8b4fe", dark: "#6b21a8" }, // plum purple
  ];

  function generateBaubles() {
    baubles = [];
    let m = 55 + Math.random() * 40;
    while (m <= 1800) {
      const pal = BAUBLE_COLORS[Math.floor(Math.random() * BAUBLE_COLORS.length)];
      baubles.push({
        x: LAUNCH_X + m * PIXELS_PER_METER,
        r: 13,
        palette: pal,
        exploded: false,
      });
      m += 70 + Math.random() * 80;
    }
  }

  function groundY() {
    return height - GROUND_OFFSET;
  }

  function initScenery() {
    snowflakes = Array.from({ length: 75 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.5,
      vy: 25 + Math.random() * 45,
      vx: -10 - Math.random() * 20,
    }));

    stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.52,
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    trees = [];
    for (let m = 20; m <= 900; m += 18 + Math.floor(Math.random() * 18)) {
      trees.push({
        x: LAUNCH_X + m * PIXELS_PER_METER,
        scale: 0.7 + Math.random() * 0.75,
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (state === "READY") {
      resetGrinchPosition();
    }
    if (snowflakes.length === 0) initScenery();
  }

  function resetGrinchPosition() {
    grinch.x = LAUNCH_X - 62;
    grinch.y = groundY() - CLIFF_TOP_Y_OFFSET;
    grinch.vx = 0;
    grinch.vy = 0;
    grinch.angle = 0;
    grinch.spin = 0;
    grinch.stuck = false;
    grinch.bounces = 0;
    grinch.baublesHit = 0;
    grinch.peakMeters = 0;

    batter.swingProgress = 0;
    batter.swinging = false;
    batter.swungThisTry = false;

    cameraX = 0;
    cameraZoom = 1;
    particles = [];
    candyCanes = [];
    popups = [];
    generateBaubles();
    updateHud(0);
  }

  function updateHud(distMeters) {
    hudDist.textContent = `${distMeters.toFixed(1)}m`;
    hudBest.textContent = `${scores.bestHit.toFixed(1)}m`;
    hudRound.textContent = `${Math.min(currentTry, MAX_TRIES)} / ${MAX_TRIES}`;
  }

  function setPrompt(title, sub, visible = true) {
    promptTitle.textContent = title;
    promptSub.textContent = sub;
    promptEl.classList.toggle("hidden", !visible);
  }

  function spawnSnowBurst(x, y, count, speed = 180) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * Math.random();
      const s = 40 + Math.random() * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s + grinch.vx * 0.25,
        vy: Math.sin(a) * s - 40,
        r: 2 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        color: "#ffffff",
      });
    }
  }

  function spawnSparkBurst(x, y, count) {
    const colors = ["#fbbf24", "#4ade80", "#f87171", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 80 + Math.random() * 280;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 2.5 + Math.random() * 3.5,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        color: colors[i % colors.length],
      });
    }
  }

  function spawnCandyCaneExplosion(x, y, baubleColor) {
    // Festive glitter burst
    const sparkColors = [baubleColor, "#ffffff", "#fbbf24", "#ef4444", "#4ade80"];
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI * (0.05 + Math.random() * 0.9);
      const s = 120 + Math.random() * 320;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        r: 2.5 + Math.random() * 4,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        color: sparkColors[i % sparkColors.length],
      });
    }

    // Spinning candy canes flying outward!
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const s = 180 + Math.random() * 340;
      candyCanes.push({
        x,
        y: y - 6,
        vx: Math.cos(a) * s + grinch.vx * 0.18,
        vy: Math.sin(a) * s - 80,
        rot: Math.random() * Math.PI * 2,
        spin: (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 10),
        scale: 0.85 + Math.random() * 0.5,
        life: 1.0 + Math.random() * 0.5,
        maxLife: 1.5,
      });
    }

    popups.push({
      x,
      y: y - 34,
      vy: -55,
      text: "🍬 CANDY BLAST!",
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function startJump() {
    state = "FALLING";
    grinch.vx = 105;
    grinch.vy = -120;
    grinch.spin = 4.5;
    sfxJump();
    setPrompt("TAP NOW TO SMACK!", "Time the swing when the Grinch reaches bat height!");
  }

  function swingBat() {
    if (batter.swungThisTry) return;
    batter.swungThisTry = true;
    batter.swinging = true;
    batter.swingProgress = 0;

    const strikeY = groundY() - 62;
    const dy = grinch.y - strikeY;
    const dx = Math.abs(grinch.x - (LAUNCH_X + 12));

    if (Math.abs(dy) <= 78 && dx <= 95) {
      const quality = Math.max(0.2, 1 - Math.abs(dy) / 86);
      const norm = Math.max(-1, Math.min(1, dy / 78));
      const angleDeg = 37 - norm * 21;
      const angleRad = (angleDeg * Math.PI) / 180;

      const speed = 780 + quality * 740;
      grinch.vx = Math.cos(angleRad) * speed;
      grinch.vy = -Math.sin(angleRad) * speed;
      grinch.spin = 8 + quality * 12;

      state = "FLYING";
      hitFlash = 0.25;
      shakeTime = 0.18 * quality;
      sfxWhack(quality);
      spawnSparkBurst(grinch.x, grinch.y, Math.floor(14 + quality * 20));
      setPrompt("", "", false);
    } else {
      playTone(180, 90, 0.14, "sine", 0.08);
      setPrompt("Missed!", "Swing right as the Grinch passes Santa's bat!");
    }
  }

  function finishTry() {
    state = "LANDED";
    const distMeters = Math.max(0, (grinch.x - LAUNCH_X) / PIXELS_PER_METER);
    const rounded = Math.round(distMeters * 10) / 10;
    sessionHits.push(rounded);

    let isNewBest = false;
    if (rounded > 0) {
      if (rounded > scores.bestHit) {
        scores.bestHit = rounded;
        isNewBest = true;
      }
      scores.topHits.push({
        dist: rounded,
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      });
      scores.topHits.sort((a, b) => b.dist - a.dist);
      scores.topHits = scores.topHits.slice(0, 5);
    }

    const roundComplete = currentTry >= MAX_TRIES;
    if (roundComplete) {
      const total = Math.round(sessionHits.reduce((a, b) => a + b, 0) * 10) / 10;
      if (total > scores.bestTotal) {
        scores.bestTotal = total;
      }
    }

    saveScores(scores);
    updateHud(rounded);

    if (isNewBest) {
      sfxFanfare();
      resultTag.textContent = "🔥 NEW PERSONAL BEST!";
    } else if (rounded === 0) {
      resultTag.textContent = "❄️ SNOW FACEPLANT!";
    } else if (rounded >= 260) {
      resultTag.textContent = "🎄 LEGENDARY SMACK!";
    } else if (rounded >= 160) {
      resultTag.textContent = "⭐ GREAT SMACK!";
    } else {
      resultTag.textContent = "🎅 SOLID HIT!";
    }

    resultDist.textContent = `${rounded.toFixed(1)}m`;
    const baubleNote = grinch.baublesHit > 0 ? ` • Baubles: ${grinch.baublesHit} 🎄` : "";
    resultMeta.textContent = `Bounces: ${grinch.bounces}${baubleNote} • Peak: ${grinch.peakMeters.toFixed(0)}m`;
    btnNext.textContent = roundComplete ? "View Round Summary" : `Next Try (${currentTry + 1}/${MAX_TRIES})`;
    resultBanner.classList.remove("hidden");
    setPrompt("", "", false);
  }

  function nextTryOrSummary() {
    resultBanner.classList.add("hidden");
    if (currentTry >= MAX_TRIES) {
      openModal(true);
      return;
    }
    currentTry += 1;
    state = "READY";
    resetGrinchPosition();
    setPrompt("Tap anywhere to jump!", "Then tap again to swing the candy-cane bat!");
  }

  function startNewSession() {
    closeModal();
    currentTry = 1;
    sessionHits = [];
    state = "READY";
    resultBanner.classList.add("hidden");
    resetGrinchPosition();
    setPrompt("Tap anywhere to jump!", "Then tap again to swing the candy-cane bat!");
  }

  function openModal(showSummary = false) {
    statBestHit.textContent = `${scores.bestHit.toFixed(1)}m`;
    statBestTotal.textContent = `${scores.bestTotal.toFixed(1)}m`;

    if (showSummary && sessionHits.length > 0) {
      const total = sessionHits.reduce((a, b) => a + b, 0);
      const best = Math.max(...sessionHits);
      summaryTotal.textContent = `${total.toFixed(1)}m`;
      summaryBest.textContent = `${best.toFixed(1)}m`;
      summaryTries.innerHTML = sessionHits
        .map((h, i) => `<span class="try-chip">#${i + 1}: ${h.toFixed(1)}m</span>`)
        .join("");
      sessionSummary.classList.remove("hidden");
    } else {
      sessionSummary.classList.add("hidden");
    }

    if (scores.topHits.length === 0) {
      topHitsList.innerHTML = `<li><span>No smacks yet — take a swing!</span></li>`;
    } else {
      topHitsList.innerHTML = scores.topHits
        .map(
          (item) =>
            `<li><strong>${item.dist.toFixed(1)}m</strong><span class="score-date">${item.date}</span></li>`
        )
        .join("");
    }

    modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("hidden");
  }

  function handleAction() {
    if (!modalBackdrop.classList.contains("hidden")) return;
    if (state === "READY") {
      startJump();
    } else if (state === "FALLING") {
      swingBat();
    } else if (state === "LANDED") {
      nextTryOrSummary();
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handleAction();
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "Enter") {
      if (!modalBackdrop.classList.contains("hidden")) return;
      e.preventDefault();
      handleAction();
    }
  });

  btnNext.addEventListener("click", (e) => {
    e.stopPropagation();
    nextTryOrSummary();
  });

  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });

  btnScores.addEventListener("click", () => openModal(false));
  btnCloseModal.addEventListener("click", closeModal);
  btnNewSession.addEventListener("click", startNewSession);
  btnResetScores.addEventListener("click", () => {
    scores = { bestHit: 0, bestTotal: 0, topHits: [] };
    saveScores(scores);
    updateHud(Math.max(0, (grinch.x - LAUNCH_X) / PIXELS_PER_METER));
    openModal(false);
  });

  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  window.addEventListener("resize", resize);

  function update(dt) {
    animTime += dt;

    for (const f of snowflakes) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > height) {
        f.y = -5;
        f.x = Math.random() * width;
      }
      if (f.x < -5) f.x = width + 5;
    }

    if (batter.swinging) {
      batter.swingProgress += dt * 5.5;
      if (batter.swingProgress >= 1) {
        batter.swingProgress = 1;
        batter.swinging = false;
      }
    }

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - dt);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += GRAVITY * 0.55 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = candyCanes.length - 1; i >= 0; i--) {
      const c = candyCanes[i];
      c.life -= dt;
      if (c.life <= 0) {
        candyCanes.splice(i, 1);
        continue;
      }
      c.vy += GRAVITY * 0.72 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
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

    if (state === "FALLING" || state === "FLYING") {
      grinch.vy += GRAVITY * dt;
      grinch.vx *= 1 - 0.045 * dt;
      grinch.x += grinch.vx * dt;
      grinch.y += grinch.vy * dt;
      grinch.angle += grinch.spin * dt;

      const altMeters = Math.max(0, (gY - grinch.y) / PIXELS_PER_METER);
      if (altMeters > grinch.peakMeters) grinch.peakMeters = altMeters;

      // Check explosive Christmas baubles on the snow floor
      if (state === "FLYING" && grinch.y >= gY - 46) {
        for (const b of baubles) {
          if (b.exploded) continue;
          const by = gY - b.r;
          const dist = Math.hypot(grinch.x - b.x, grinch.y - by);
          if (dist <= b.r + 22) {
            b.exploded = true;
            grinch.baublesHit += 1;
            // Blast the Grinch forward & up!
            grinch.vx = Math.max(grinch.vx * 1.12, 440) + 190;
            grinch.vy = -(340 + Math.random() * 110);
            grinch.spin = 11 + Math.random() * 8;
            grinch.y = Math.min(grinch.y, gY - 22);
            shakeTime = 0.22;
            hitFlash = 0.2;
            sfxBaubleBoom();
            spawnCandyCaneExplosion(b.x, gY - b.r, b.palette.main);
            break;
          }
        }
      }

      if (grinch.y >= gY - 14) {
        grinch.y = gY - 14;

        if (state === "FALLING") {
          grinch.vx = 0;
          grinch.vy = 0;
          grinch.spin = 0;
          grinch.stuck = true;
          sfxPlop();
          spawnSnowBurst(grinch.x, gY, 18, 120);
          finishTry();
        } else {
          const impactSpeed = Math.hypot(grinch.vx, grinch.vy);
          const impactAngle = Math.atan2(grinch.vy, grinch.vx);

          if (impactAngle > 0.92 && grinch.bounces === 0 && grinch.vy > 480) {
            grinch.vx = 0;
            grinch.vy = 0;
            grinch.spin = 0;
            grinch.stuck = true;
            shakeTime = 0.14;
            sfxPlop();
            spawnSnowBurst(grinch.x, gY, 26, 190);
            finishTry();
          } else if (grinch.vy > 140) {
            grinch.bounces += 1;
            grinch.vy = -grinch.vy * 0.56;
            grinch.vx *= 0.82;
            grinch.spin *= 0.72;
            sfxBounce();
            spawnSnowBurst(grinch.x, gY, Math.min(20, Math.floor(impactSpeed / 55)), 160);
          } else {
            grinch.vy = 0;
            grinch.spin = grinch.vx * 0.015;
            grinch.vx -= 240 * dt;
            if (Math.random() < 0.5) spawnSnowBurst(grinch.x - 8, gY, 1, 50);
            if (grinch.vx <= 14) {
              grinch.vx = 0;
              grinch.spin = 0;
              sfxPlop();
              finishTry();
            }
          }
        }
      }

      const distMeters = Math.max(0, (grinch.x - LAUNCH_X) / PIXELS_PER_METER);
      updateHud(distMeters);

      // Flying sparkle trail
      if (state === "FLYING" && Math.hypot(grinch.vx, grinch.vy) > 220 && Math.random() < 0.55) {
        particles.push({
          x: grinch.x,
          y: grinch.y,
          vx: -grinch.vx * 0.06 + (Math.random() - 0.5) * 30,
          vy: -grinch.vy * 0.06 + (Math.random() - 0.5) * 30,
          r: 2 + Math.random() * 2,
          life: 0.25 + Math.random() * 0.15,
          maxLife: 0.4,
          color: Math.random() < 0.5 ? "#84cc16" : "#fbbf24",
        });
      }
    }

    const targetCamX = Math.max(0, grinch.x - width * 0.34);
    cameraX += (targetCamX - cameraX) * Math.min(1, dt * 8);

    const altitude = Math.max(0, groundY() - grinch.y);
    const targetZoom = altitude > height * 0.55 ? Math.max(0.55, (height * 0.65) / (altitude + 110)) : 1;
    cameraZoom += (targetZoom - cameraZoom) * Math.min(1, dt * 4);
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#050d1e");
    grad.addColorStop(0.55, "#122b52");
    grad.addColorStop(1, "#1e3a5f");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Twinkling stars
    for (const st of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.9 + st.phase));
      ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle glowing aurora ribbon
    ctx.save();
    const baseY = height * 0.18;
    const aGrad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 55);
    aGrad.addColorStop(0, "rgba(74, 222, 128, 0)");
    aGrad.addColorStop(0.5, "rgba(74, 222, 128, 0.16)");
    aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 55);
    for (let x = 0; x <= width; x += 28) {
      const y = baseY + Math.sin(x * 0.008 + animTime * 0.85) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, baseY + 55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "#fef3c7";
    ctx.shadowColor = "rgba(254, 243, 199, 0.55)";
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.arc(width * 0.82, height * 0.18, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const gY = groundY();
    const step = 220;
    const offset = (cameraX * 0.15) % step;
    ctx.fillStyle = "#162d4d";
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let x = -step; x <= width + step; x += step) {
      ctx.lineTo(x - offset + step * 0.5, gY - 150);
      ctx.lineTo(x - offset + step, gY);
    }
    ctx.closePath();
    ctx.fill();

    // Snow-capped mountain peaks
    ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
    for (let x = -step; x <= width + step; x += step) {
      const peakX = x - offset + step * 0.5;
      const peakY = gY - 150;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX - 30, peakY + 40);
      ctx.lineTo(peakX - 6, peakY + 32);
      ctx.lineTo(peakX + 10, peakY + 42);
      ctx.lineTo(peakX + 30, peakY + 40);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCliff(gY) {
    const cliffTop = gY - CLIFF_TOP_Y_OFFSET;
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(-200, gY);
    ctx.lineTo(-200, cliffTop);
    ctx.lineTo(LAUNCH_X - 42, cliffTop);
    ctx.lineTo(LAUNCH_X - 30, cliffTop + 45);
    ctx.lineTo(LAUNCH_X - 55, gY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(-200, cliffTop);
    ctx.lineTo(LAUNCH_X - 42, cliffTop);
    ctx.lineTo(LAUNCH_X - 46, cliffTop + 16);
    ctx.lineTo(-200, cliffTop + 16);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(gY) {
    const startX = cameraX - 400;
    const span = width / cameraZoom + 900;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(startX, gY, span, 300);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(startX, gY, span, 14);

    const firstMeter = Math.max(50, Math.floor((cameraX - LAUNCH_X) / PIXELS_PER_METER / 50) * 50);
    const lastMeter = firstMeter + Math.ceil(span / PIXELS_PER_METER) + 100;

    ctx.font = "bold 12px -apple-system, sans-serif";
    ctx.textAlign = "center";

    for (let m = firstMeter; m <= lastMeter; m += 50) {
      const mx = LAUNCH_X + m * PIXELS_PER_METER;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(mx - 2, gY - 30, 4, 30);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(mx - 24, gY - 46, 48, 20);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - 24, gY - 46, 48, 20);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(`${m}m`, mx, gY - 32);
    }

    if (scores.bestHit > 5) {
      const bx = LAUNCH_X + scores.bestHit * PIXELS_PER_METER;
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(bx - 2, gY - 56, 4, 56);
      ctx.beginPath();
      ctx.moveTo(bx + 2, gY - 56);
      ctx.lineTo(bx + 42, gY - 44);
      ctx.lineTo(bx + 2, gY - 32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.fillText(`BEST ${scores.bestHit.toFixed(1)}m`, bx, gY - 62);
    }

    for (const t of trees) {
      if (t.x < startX - 60 || t.x > startX + span + 60) continue;
      const s = t.scale;
      ctx.fillStyle = "#78350f";
      ctx.fillRect(t.x - 4 * s, gY - 14 * s, 8 * s, 14 * s);
      // 2-tier decorated pine with snow cap
      ctx.fillStyle = "#14532d";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 46 * s);
      ctx.lineTo(t.x - 24 * s, gY - 14 * s);
      ctx.lineTo(t.x + 24 * s, gY - 14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#15803d";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 66 * s);
      ctx.lineTo(t.x - 17 * s, gY - 32 * s);
      ctx.lineTo(t.x + 17 * s, gY - 32 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 66 * s);
      ctx.lineTo(t.x - 7 * s, gY - 50 * s);
      ctx.lineTo(t.x + 7 * s, gY - 50 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Explosive Christmas baubles sitting on the snow floor
    for (const b of baubles) {
      if (b.exploded) continue;
      if (b.x < startX - 40 || b.x > startX + span + 40) continue;
      const by = gY - b.r;

      // Ground shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
      ctx.beginPath();
      ctx.ellipse(b.x, gY + 1, b.r * 0.95, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle festive pulse glow
      const pulse = 0.65 + 0.35 * Math.sin(animTime * 5 + b.x * 0.05);
      ctx.save();
      ctx.shadowColor = b.palette.main;
      ctx.shadowBlur = 10 * pulse;

      // Glossy bauble sphere
      const bGrad = ctx.createRadialGradient(b.x - 4, by - 4, 2, b.x, by, b.r);
      bGrad.addColorStop(0, b.palette.hi);
      bGrad.addColorStop(0.5, b.palette.main);
      bGrad.addColorStop(1, b.palette.dark);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(b.x, by, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Gold decorative stripe around equator
      ctx.strokeStyle = "rgba(254, 240, 138, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, by, b.r - 1.5, -0.25, Math.PI + 0.25);
      ctx.stroke();

      // Specular highlight
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      ctx.beginPath();
      ctx.ellipse(b.x - 4, by - 4.5, 3.5, 2.2, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Metallic gold cap & ring on top
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(b.x - 4, by - b.r - 3, 8, 4.5);
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, by - b.r - 5, 2.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawCandyCane(c) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life / (c.maxLife * 0.4)));
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.scale(c.scale, c.scale);

    // White candy-cane J-shape
    ctx.lineCap = "round";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -6);
    ctx.arc(5, -6, 5, Math.PI, 0, false);
    ctx.stroke();

    // Red candy stripes
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -6);
    ctx.arc(5, -6, 5, Math.PI, 0, false);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.restore();
  }

  function drawBatter(gY) {
    const bx = batter.x;
    const by = gY;

    ctx.save();
    ctx.translate(bx, by);

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(-18, -58, 36, 46, 12);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.fillRect(-18, -32, 36, 7);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-5, -33, 10, 9);

    ctx.fillStyle = "#111827";
    ctx.fillRect(-14, -14, 11, 14);
    ctx.fillRect(4, -14, 11, 14);

    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -70, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2, -64, 12, 0, Math.PI);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-14, -78);
    ctx.lineTo(0, -98);
    ctx.lineTo(14, -78);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-15, -80, 30, 5);
    ctx.beginPath();
    ctx.arc(0, -99, 4.5, 0, Math.PI * 2);
    ctx.fill();

    const swingAngle = batter.swungThisTry
      ? -2.3 + batter.swingProgress * 3.2
      : -2.3;
    ctx.save();
    ctx.translate(8, -46);

    // Candy-cane bat swing arc motion trail
    if (batter.swinging && batter.swingProgress > 0.05 && batter.swingProgress < 0.95) {
      ctx.save();
      ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, 48, Math.max(-2.3, swingAngle - 1.15), swingAngle);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(swingAngle);

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(0, -5, 56, 10, 5);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    for (let sx = 8; sx < 52; sx += 12) {
      ctx.fillRect(sx, -5, 6, 10);
    }
    ctx.restore();

    ctx.restore();
  }

  function drawGrinch() {
    ctx.save();
    ctx.translate(grinch.x, grinch.y);
    ctx.rotate(grinch.angle);

    // Flapping red scarf tail
    const scarfFlap = Math.sin(animTime * 16) * 4;
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.quadraticCurveTo(-20, -4 + scarfFlap, -28, 3 + scarfFlap * 1.2);
    ctx.stroke();

    ctx.fillStyle = "#65a30d";
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-12, -8, 24, 5);

    ctx.fillStyle = "#84cc16";
    ctx.beginPath();
    ctx.arc(0, -16, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(-4, -18, 3, 0, Math.PI * 2);
    ctx.arc(4, -18, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-4, -18, 1.3, 0, Math.PI * 2);
    ctx.arc(4, -18, 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#14532d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -14, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-10, -25);
    ctx.lineTo(2, -39);
    ctx.lineTo(10, -25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2, -40, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    drawSky();

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;

    const gY = groundY();
    ctx.save();
    ctx.translate(sx, sy);
    ctx.translate(0, gY);
    ctx.scale(cameraZoom, cameraZoom);
    ctx.translate(-cameraX, -gY);

    drawCliff(gY);
    drawGround(gY);
    drawBatter(gY);
    drawGrinch();

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Exploding candy canes
    for (const c of candyCanes) {
      drawCandyCane(c);
    }

    // Floating boost callouts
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

    ctx.restore();

    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    for (const f of snowflakes) {
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${hitFlash * 0.7})`;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
  }

  function loop(ts) {
    if (!lastTimestamp) lastTimestamp = ts;
    const dt = Math.min(0.05, (ts - lastTimestamp) / 1000);
    lastTimestamp = ts;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  resize();
  updateHud(0);
  requestAnimationFrame(loop);
})();
