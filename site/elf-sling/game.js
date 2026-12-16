(() => {
  "use strict";

  const STORAGE_KEY = "elf_sling_scores_v1";
  const MAX_TIME = 7.0; // seconds before auto-release
  const PIXELS_PER_METER = 13;
  const GRAVITY = 900;
  const ROPE_LEN = 195;
  const MAX_OMEGA = 3.95; // tuned so max-momentum ~42deg release approaches ~181m

  const ELF_PALETTE = [
    { color: "#ef4444", hat: "#dc2626", defaultName: "Jingle" },
    { color: "#22c55e", hat: "#16a34a", defaultName: "Tinsel" },
    { color: "#38bdf8", hat: "#0284c7", defaultName: "Frosty" },
    { color: "#fbbf24", hat: "#d97706", defaultName: "Sparkle" },
  ];

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const turnDot = document.getElementById("turn-dot");
  const turnNameEl = document.getElementById("turn-name");
  const hudDist = document.getElementById("hud-dist");
  const hudTimer = document.getElementById("hud-timer");
  const hudBest = document.getElementById("hud-best");
  const controlsEl = document.getElementById("controls");
  const powerFill = document.getElementById("power-fill");
  const rhythmHint = document.getElementById("rhythm-hint");
  const btnRelease = document.getElementById("btn-release");
  const turnBanner = document.getElementById("turn-banner");
  const turnBannerTag = document.getElementById("turn-banner-tag");
  const turnBannerTitle = document.getElementById("turn-banner-title");
  const turnBannerSub = document.getElementById("turn-banner-sub");
  const btnStartTurn = document.getElementById("btn-start-turn");
  const resultBanner = document.getElementById("result-banner");
  const resultTag = document.getElementById("result-tag");
  const resultDist = document.getElementById("result-dist");
  const resultMeta = document.getElementById("result-meta");
  const btnNextTurn = document.getElementById("btn-next-turn");
  const setupOverlay = document.getElementById("setup-overlay");
  const humanCountRow = document.getElementById("human-count-row");
  const playerInputsEl = document.getElementById("player-inputs");
  const btnStartMatch = document.getElementById("btn-start-match");
  const podiumOverlay = document.getElementById("podium-overlay");
  const podiumList = document.getElementById("podium-list");
  const btnRematch = document.getElementById("btn-rematch");
  const btnChangePlayers = document.getElementById("btn-change-players");
  const scoresOverlay = document.getElementById("scores-overlay");
  const statBest = document.getElementById("stat-best");
  const topList = document.getElementById("top-list");
  const btnScores = document.getElementById("btn-scores");
  const btnCloseScores = document.getElementById("btn-close-scores");
  const btnScoresOk = document.getElementById("btn-scores-ok");
  const btnResetScores = document.getElementById("btn-reset-scores");
  const btnSound = document.getElementById("btn-sound");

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

  function playTone(f1, f2, dur, type = "sine", vol = 0.14) {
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

  const sfxWhoosh = () => playTone(260, 420, 0.1, "triangle", 0.06);
  const sfxRelease = () => playTone(420, 880, 0.2, "triangle", 0.16);
  const sfxBounce = () => playTone(210, 100, 0.1, "triangle", 0.13);
  const sfxPlop = () => playTone(140, 55, 0.18, "sine", 0.16);
  const sfxFanfare = () => {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => playTone(f, f * 1.02, 0.16, "triangle", 0.14), i * 85);
    });
  };

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { best: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        best: Number(p.best) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { best: 0, top: [] };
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

  // Match & Players (default 4 human players)
  let humanCount = 4;
  let players = [];
  let activeIndex = 0;
  let flags = [];

  // Viewport
  let width = 0;
  let height = 0;
  let dpr = 1;
  const GROUND_OFFSET = 148;
  const PIVOT_X = 190;

  function groundY() {
    return height - GROUND_OFFSET;
  }

  function pivotY() {
    return groundY() - ROPE_LEN - 90;
  }

  // Physics state
  let phase = "SETUP"; // SETUP | TURN_WAIT | SWINGING | FLYING | LANDED | PODIUM
  let timeLeft = MAX_TIME;
  let theta = -0.62;
  let omega = 0.95;
  let lastSign = -1;
  let releaseAngleDeg = 0;

  const elf = {
    x: PIVOT_X,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    spin: 0,
    bounces: 0,
    peakMeters: 0,
  };

  // CPU AI state
  let cpuTargetTime = 2.0;
  let cpuTargetAngle = 0.72;

  let cameraX = 0;
  let cameraZoom = 1;
  let shakeTime = 0;
  let particles = [];
  let snowflakes = [];
  let stars = [];
  let bgTrees = [];
  let animTime = 0;
  let lastTs = 0;

  function initScenery() {
    snowflakes = Array.from({ length: 70 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.4,
      vy: 22 + Math.random() * 40,
      vx: -8 - Math.random() * 18,
    }));

    stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.55,
      r: 0.8 + Math.random() * 1.6,
      phase: Math.random() * Math.PI * 2,
    }));

    bgTrees = [];
    for (let m = 20; m <= 600; m += 16 + Math.floor(Math.random() * 14)) {
      if (Math.abs(m - 150) < 12) continue;
      bgTrees.push({
        x: PIVOT_X + m * PIXELS_PER_METER,
        scale: 0.65 + Math.random() * 0.6,
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (snowflakes.length === 0) initScenery();
  }

  function renderSetupInputs() {
    playerInputsEl.innerHTML = ELF_PALETTE.map((p, i) => {
      const isCpu = i >= humanCount;
      const val = isCpu ? `${p.defaultName} (CPU)` : p.defaultName;
      return `
        <div class="player-row">
          <span class="turn-dot" style="background:${p.color}"></span>
          <input type="text" maxlength="12" data-idx="${i}" value="${val}" ${isCpu ? "disabled" : ""} />
        </div>
      `;
    }).join("");
  }

  humanCountRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".count-btn");
    if (!btn) return;
    humanCount = Number(btn.dataset.count) || 4;
    humanCountRow.querySelectorAll(".count-btn").forEach((b) => b.classList.toggle("active", b === btn));
    renderSetupInputs();
  });

  function startMatch() {
    const inputs = playerInputsEl.querySelectorAll("input");
    players = ELF_PALETTE.map((p, i) => {
      const isCpu = i >= humanCount;
      const raw = (inputs[i] && inputs[i].value.trim()) || p.defaultName;
      return {
        name: raw,
        isCpu,
        color: p.color,
        hat: p.hat,
        dist: 0,
      };
    });
    flags = [];
    activeIndex = 0;
    setupOverlay.classList.add("hidden");
    podiumOverlay.classList.add("hidden");
    prepareTurn();
  }

  function prepareTurn() {
    const p = players[activeIndex];
    phase = "TURN_WAIT";
    theta = -0.62;
    omega = 0.95;
    lastSign = -1;
    timeLeft = MAX_TIME;
    elf.bounces = 0;
    elf.peakMeters = 0;
    cameraX = 0;
    cameraZoom = 1;
    particles = [];

    turnDot.style.background = p.color;
    turnNameEl.textContent = p.name;
    hudDist.textContent = "0.0m";
    hudTimer.textContent = `${MAX_TIME.toFixed(1)}s`;
    hudBest.textContent = `${scores.best.toFixed(1)}m`;

    controlsEl.classList.add("hidden");
    resultBanner.classList.add("hidden");

    if (p.isCpu) {
      cpuTargetTime = 1.2 + Math.random() * 1.8;
      cpuTargetAngle = 0.56 + Math.random() * 0.34;
      turnBannerTag.textContent = `TURN ${activeIndex + 1} OF 4 • CPU`;
      turnBannerTitle.textContent = p.name;
      turnBannerSub.textContent = "CPU Elf is stepping up to the rope...";
      btnStartTurn.classList.add("hidden");
      turnBanner.classList.remove("hidden");
      setTimeout(() => {
        if (phase === "TURN_WAIT") beginSwing();
      }, 900);
    } else {
      turnBannerTag.textContent = `TURN ${activeIndex + 1} OF 4`;
      turnBannerTitle.textContent = p.name;
      turnBannerSub.textContent = humanCount > 1 ? "Pass the phone & tap when ready!" : "Wait for max swing power, then release on the upswing!";
      btnStartTurn.classList.remove("hidden");
      turnBanner.classList.remove("hidden");
    }
  }

  function beginSwing() {
    turnBanner.classList.add("hidden");
    phase = "SWINGING";
    const p = players[activeIndex];
    if (!p.isCpu) {
      controlsEl.classList.remove("hidden");
    }
    ensureAudio();
  }

  function isReleaseSweetSpot() {
    return theta >= 0.45 && theta <= 0.98 && omega > 0.8;
  }

  function doRelease() {
    if (phase !== "SWINGING") return;
    phase = "FLYING";
    controlsEl.classList.add("hidden");

    const px = PIVOT_X;
    const py = pivotY();
    elf.x = px + Math.sin(theta) * ROPE_LEN;
    elf.y = py + Math.cos(theta) * ROPE_LEN;

    const speedScale = 1.62;
    elf.vx = ROPE_LEN * omega * Math.cos(theta) * speedScale;
    elf.vy = -ROPE_LEN * omega * Math.sin(theta) * speedScale;
    elf.rot = -theta;
    elf.spin = omega * 2.2;

    releaseAngleDeg = Math.round((theta * 180) / Math.PI);
    sfxRelease();
    spawnParticles(elf.x, elf.y, 16, "#fbbf24");
  }

  function spawnParticles(x, y, count, color = "#ffffff") {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 45 + Math.random() * 170;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 40,
        r: 2 + Math.random() * 3.5,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        color,
      });
    }
  }

  function finishTurn() {
    phase = "LANDED";
    const p = players[activeIndex];
    const rawMeters = Math.max(0, (elf.x - PIVOT_X) / PIXELS_PER_METER);
    const dist = Math.round(rawMeters * 10) / 10;
    p.dist = dist;

    flags.push({ x: elf.x, name: p.name, dist, color: p.color });

    let isRecord = false;
    if (!p.isCpu && dist > 0) {
      if (dist > scores.best) {
        scores.best = dist;
        isRecord = true;
      }
      scores.top.push({ name: p.name, dist });
      scores.top.sort((a, b) => b.dist - a.dist);
      scores.top = scores.top.slice(0, 5);
      saveScores(scores);
    }

    hudDist.textContent = `${dist.toFixed(1)}m`;
    hudBest.textContent = `${scores.best.toFixed(1)}m`;

    if (isRecord) {
      sfxFanfare();
      resultTag.textContent = "🔥 NEW PERSONAL RECORD!";
    } else if (dist >= 150) {
      sfxFanfare();
      resultTag.textContent = "🎄 CLEARED THE GREAT TREE!";
    } else if (dist >= 100) {
      resultTag.textContent = "⭐ HUGE SLING!";
    } else if (dist <= 5) {
      resultTag.textContent = "❄️ SNOW PLOP!";
    } else {
      resultTag.textContent = `${p.name} LANDED!`;
    }

    resultDist.textContent = `${dist.toFixed(1)}m`;
    resultMeta.textContent = `Release: ${releaseAngleDeg}° • Peak: ${elf.peakMeters.toFixed(0)}m`;
    btnNextTurn.textContent = activeIndex >= players.length - 1 ? "See Final Podium 🏆" : `Next: ${players[activeIndex + 1].name}`;
    resultBanner.classList.remove("hidden");
  }

  function advanceTurn() {
    resultBanner.classList.add("hidden");
    if (activeIndex >= players.length - 1) {
      showPodium();
      return;
    }
    activeIndex += 1;
    prepareTurn();
  }

  function showPodium() {
    phase = "PODIUM";
    const ranked = [...players].sort((a, b) => b.dist - a.dist);
    const medals = ["🥇", "🥈", "🥉", "4th"];
    podiumList.innerHTML = ranked
      .map(
        (p, idx) => `
        <li class="podium-item ${idx === 0 ? "winner" : ""}">
          <span class="podium-left">
            <span>${medals[idx]}</span>
            <span class="turn-dot" style="background:${p.color}"></span>
            <span>${p.name}</span>
          </span>
          <strong>${p.dist.toFixed(1)}m</strong>
        </li>
      `
      )
      .join("");
    sfxFanfare();
    podiumOverlay.classList.remove("hidden");
  }

  function openScores() {
    statBest.textContent = `${scores.best.toFixed(1)}m`;
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No flights yet — grab the rope!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((item, i) => `<li><span>#${i + 1} ${item.name}</span><strong>${item.dist.toFixed(1)}m</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  // Controls (tap canvas or Release button or Space/Enter/Up to release)
  btnRelease.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    doRelease();
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (phase === "SWINGING" && !players[activeIndex].isCpu) {
      e.preventDefault();
      doRelease();
    }
  });

  btnStartTurn.addEventListener("click", beginSwing);
  btnNextTurn.addEventListener("click", advanceTurn);
  btnStartMatch.addEventListener("click", startMatch);
  btnRematch.addEventListener("click", () => {
    podiumOverlay.classList.add("hidden");
    flags = [];
    activeIndex = 0;
    players.forEach((p) => (p.dist = 0));
    prepareTurn();
  });
  btnChangePlayers.addEventListener("click", () => {
    podiumOverlay.classList.add("hidden");
    setupOverlay.classList.remove("hidden");
    phase = "SETUP";
  });

  btnScores.addEventListener("click", openScores);
  btnCloseScores.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnScoresOk.addEventListener("click", () => scoresOverlay.classList.add("hidden"));
  btnResetScores.addEventListener("click", () => {
    scores = { best: 0, top: [] };
    saveScores(scores);
    hudBest.textContent = "0.0m";
    openScores();
  });
  btnSound.addEventListener("click", () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? "🔊" : "🔇";
  });

  window.addEventListener("keydown", (e) => {
    if (phase === "SWINGING" && !players[activeIndex].isCpu) {
      if (e.code === "Space" || e.code === "Enter" || e.code === "ArrowUp") {
        e.preventDefault();
        doRelease();
      }
    } else if (phase === "TURN_WAIT" && !players[activeIndex].isCpu && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      beginSwing();
    } else if (phase === "LANDED" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      advanceTurn();
    }
  });

  window.addEventListener("resize", resize);

  // Update loop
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

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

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

    const gY = groundY();
    const py = pivotY();

    if (phase === "SWINGING") {
      timeLeft = Math.max(0, timeLeft - dt);
      hudTimer.textContent = `${timeLeft.toFixed(1)}s`;

      // Natural pendulum physics + automatic rhythmic pump at the bottom of each swing
      const angularAcc = -(GRAVITY / ROPE_LEN) * Math.sin(theta);
      omega += angularAcc * dt;
      theta += omega * dt;

      const curSign = theta >= 0 ? 1 : -1;
      if (curSign !== lastSign) {
        lastSign = curSign;
        const dir = omega >= 0 ? 1 : -1;
        omega += dir * 0.62;
        omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, omega));
        sfxWhoosh();
        spawnParticles(elf.x, elf.y, 5, "#bae6fd");
      }

      if (theta > 1.42) {
        theta = 1.42;
        omega = -Math.abs(omega) * 0.75;
      } else if (theta < -1.42) {
        theta = -1.42;
        omega = Math.abs(omega) * 0.75;
      }

      elf.x = PIVOT_X + Math.sin(theta) * ROPE_LEN;
      elf.y = py + Math.cos(theta) * ROPE_LEN;
      elf.rot = -theta;

      const energy = Math.min(1, Math.hypot(omega, Math.sin(theta) * 2.15) / MAX_OMEGA);
      powerFill.style.width = `${Math.round(energy * 100)}%`;
      const sweet = isReleaseSweetSpot();
      btnRelease.classList.toggle("sweet", sweet);
      rhythmHint.textContent = sweet ? "RELEASE NOW!" : energy > 0.85 ? "Max power — wait for upswing!" : "Building speed...";

      if (players[activeIndex].isCpu) {
        if (timeLeft <= cpuTargetTime && theta >= cpuTargetAngle && omega > 0.5) {
          doRelease();
        }
      }

      if (timeLeft <= 0) {
        doRelease();
      }
    } else if (phase === "FLYING") {
      elf.vy += GRAVITY * dt;
      elf.vx *= 1 - 0.03 * dt;
      elf.x += elf.vx * dt;
      elf.y += elf.vy * dt;
      elf.rot += elf.spin * dt;

      const alt = Math.max(0, (gY - elf.y) / PIXELS_PER_METER);
      if (alt > elf.peakMeters) elf.peakMeters = alt;

      if (elf.y >= gY - 14) {
        elf.y = gY - 14;
        if (elf.vy > 130 && elf.bounces < 3) {
          elf.bounces += 1;
          elf.vy = -elf.vy * 0.45;
          elf.vx *= 0.74;
          elf.spin *= 0.65;
          sfxBounce();
          spawnParticles(elf.x, gY, 14, "#ffffff");
        } else {
          elf.vy = 0;
          elf.spin = elf.vx * 0.015;
          elf.vx -= 280 * dt;
          if (Math.random() < 0.45) spawnParticles(elf.x - 6, gY, 1, "#ffffff");
          if (Math.abs(elf.vx) <= 15) {
            elf.vx = 0;
            elf.spin = 0;
            shakeTime = 0.1;
            sfxPlop();
            finishTurn();
          }
        }
      }

      const dist = Math.max(0, (elf.x - PIVOT_X) / PIXELS_PER_METER);
      hudDist.textContent = `${dist.toFixed(1)}m`;

      // Festive flight sparkle trail
      if (Math.hypot(elf.vx, elf.vy) > 220 && Math.random() < 0.55) {
        particles.push({
          x: elf.x,
          y: elf.y,
          vx: -elf.vx * 0.08 + (Math.random() - 0.5) * 30,
          vy: -elf.vy * 0.08 + (Math.random() - 0.5) * 30,
          r: 2 + Math.random() * 2,
          life: 0.25 + Math.random() * 0.15,
          maxLife: 0.4,
          color: Math.random() < 0.5 ? "#fde047" : "#bae6fd",
        });
      }
    } else {
      elf.x = PIVOT_X + Math.sin(theta) * ROPE_LEN;
      elf.y = py + Math.cos(theta) * ROPE_LEN;
      elf.rot = -theta;
    }

    const targetCamX = Math.max(0, elf.x - width * 0.34);
    cameraX += (targetCamX - cameraX) * Math.min(1, dt * 7);

    const altPx = Math.max(0, gY - elf.y);
    const targetZoom = phase === "FLYING" && altPx > height * 0.5 ? Math.max(0.58, (height * 0.62) / (altPx + 110)) : 1;
    cameraZoom += (targetZoom - cameraZoom) * Math.min(1, dt * 4);
  }

  // Rendering
  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#050d1e");
    grad.addColorStop(0.55, "#11294f");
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

    // Animated wavy Northern Lights ribbons
    ctx.save();
    for (let band = 0; band < 2; band++) {
      const baseY = height * (0.14 + band * 0.1);
      const aGrad = ctx.createLinearGradient(0, baseY - 35, 0, baseY + 55);
      if (band === 0) {
        aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
        aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.2)");
        aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      } else {
        aGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
        aGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.16)");
        aGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
      }
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 55);
      for (let x = 0; x <= width; x += 28) {
        const y = baseY + Math.sin(x * 0.008 + animTime * (0.9 + band * 0.4) + band) * 20;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, baseY + 55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Parallax mountain range with snow caps
    const gY = groundY();
    const step = 230;
    const offset = (cameraX * 0.15) % step;
    ctx.fillStyle = "#162d4d";
    ctx.beginPath();
    ctx.moveTo(0, gY);
    for (let x = -step; x <= width + step; x += step) {
      ctx.lineTo(x - offset + step * 0.5, gY - 155);
      ctx.lineTo(x - offset + step, gY);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
    for (let x = -step; x <= width + step; x += step) {
      const peakX = x - offset + step * 0.5;
      const peakY = gY - 155;
      ctx.beginPath();
      ctx.moveTo(peakX, peakY);
      ctx.lineTo(peakX - 32, peakY + 42);
      ctx.lineTo(peakX - 8, peakY + 34);
      ctx.lineTo(peakX + 10, peakY + 44);
      ctx.lineTo(peakX + 32, peakY + 42);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGround(gY) {
    const startX = cameraX - 400;
    const span = width / cameraZoom + 900;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(startX, gY, span, 320);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(startX, gY, span, 14);

    const firstM = Math.max(25, Math.floor((cameraX - PIVOT_X) / PIXELS_PER_METER / 25) * 25);
    const lastM = firstM + Math.ceil(span / PIXELS_PER_METER) + 60;

    ctx.font = "bold 12px -apple-system, sans-serif";
    ctx.textAlign = "center";
    for (let m = firstM; m <= lastM; m += 25) {
      const mx = PIVOT_X + m * PIXELS_PER_METER;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(mx - 2, gY - 26, 4, 26);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(mx - 22, gY - 42, 44, 18);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(mx - 22, gY - 42, 44, 18);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(`${m}m`, mx, gY - 29);
    }

    for (const t of bgTrees) {
      if (t.x < startX - 60 || t.x > startX + span + 60) continue;
      const s = t.scale;
      ctx.fillStyle = "#78350f";
      ctx.fillRect(t.x - 4 * s, gY - 14 * s, 8 * s, 14 * s);
      // 2-tier pine with snow cap
      ctx.fillStyle = "#14532d";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 44 * s);
      ctx.lineTo(t.x - 22 * s, gY - 14 * s);
      ctx.lineTo(t.x + 22 * s, gY - 14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#15803d";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 62 * s);
      ctx.lineTo(t.x - 16 * s, gY - 30 * s);
      ctx.lineTo(t.x + 16 * s, gY - 30 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
      ctx.beginPath();
      ctx.moveTo(t.x, gY - 62 * s);
      ctx.lineTo(t.x - 7 * s, gY - 48 * s);
      ctx.lineTo(t.x + 7 * s, gY - 48 * s);
      ctx.closePath();
      ctx.fill();
    }

    const treeX = PIVOT_X + 150 * PIXELS_PER_METER;
    if (treeX > startX - 120 && treeX < startX + span + 120) {
      ctx.fillStyle = "#78350f";
      ctx.fillRect(treeX - 10, gY - 28, 20, 28);
      ctx.fillStyle = "#166534";
      ctx.beginPath();
      ctx.moveTo(treeX, gY - 175);
      ctx.lineTo(treeX - 52, gY - 28);
      ctx.lineTo(treeX + 52, gY - 28);
      ctx.closePath();
      ctx.fill();

      // Festive ornaments on the Great 150m Tree
      const lights = [
        { dx: -16, dy: -60, c: "#ef4444" },
        { dx: 18, dy: -72, c: "#38bdf8" },
        { dx: -8, dy: -105, c: "#fbbf24" },
        { dx: 12, dy: -125, c: "#ef4444" },
        { dx: -24, dy: -42, c: "#fbbf24" },
        { dx: 26, dy: -45, c: "#4ade80" },
      ];
      for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        const glow = 0.6 + 0.4 * Math.sin(animTime * 5 + i * 1.4);
        ctx.fillStyle = l.c;
        ctx.globalAlpha = glow;
        ctx.beginPath();
        ctx.arc(treeX + l.dx, gY + l.dy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#fbbf24";
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(treeX, gY - 180, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fbbf24";
      ctx.fillText("150m TREE", treeX, gY - 196);
    }

    for (const f of flags) {
      ctx.fillStyle = f.color;
      ctx.fillRect(f.x - 2, gY - 54, 4, 54);
      ctx.beginPath();
      ctx.moveTo(f.x + 2, gY - 54);
      ctx.lineTo(f.x + 48, gY - 43);
      ctx.lineTo(f.x + 2, gY - 32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(`${f.name} (${f.dist.toFixed(1)}m)`, f.x, gY - 60);
    }
  }

  function drawRopeStructure(py) {
    // Festive North Pole gantry beam with snow cap & fairy lights
    ctx.fillStyle = "#991b1b";
    ctx.beginPath();
    ctx.roundRect(PIVOT_X - 48, py - 20, 96, 20, 5);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(PIVOT_X - 48, py - 20, 96, 6, 4);
    ctx.fill();

    // Twinkling fairy lights along the gantry
    const bulbColors = ["#fbbf24", "#4ade80", "#38bdf8", "#f43f5e"];
    for (let i = 0; i < 5; i++) {
      const bx = PIVOT_X - 36 + i * 18;
      const pulse = 0.55 + 0.45 * Math.sin(animTime * 6 + i * 1.1);
      ctx.fillStyle = bulbColors[i % bulbColors.length];
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(bx, py - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const endX = phase === "FLYING" || phase === "LANDED" ? PIVOT_X : elf.x;
    const endY = phase === "FLYING" || phase === "LANDED" ? py + ROPE_LEN : elf.y;

    // Candy-cane striped rope
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(PIVOT_X, py);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(PIVOT_X, py);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (phase === "SWINGING" && !players[activeIndex].isCpu) {
      ctx.save();
      ctx.strokeStyle = isReleaseSweetSpot() ? "rgba(74, 222, 128, 0.85)" : "rgba(251, 191, 36, 0.32)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(PIVOT_X, py, ROPE_LEN, Math.PI / 2 - 0.98, Math.PI / 2 - 0.45);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawElf(x, y, rot, palette) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Fluttering scarf tail
    const flutter = Math.sin(animTime * 14) * 4;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.quadraticCurveTo(-18, -2 + flutter, -26, 4 + flutter * 1.2);
    ctx.stroke();

    // Swinging boots/legs
    const legSwing = phase === "SWINGING" ? Math.sin(animTime * 9) * 3 : 0;
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.roundRect(-8, 15 + legSwing, 6, 9, 3);
    ctx.roundRect(2, 15 - legSwing, 6, 9, 3);
    ctx.fill();

    // Coat
    ctx.fillStyle = palette.color;
    ctx.beginPath();
    ctx.roundRect(-11, -6, 22, 23, 8);
    ctx.fill();

    // Belt + gold buckle
    ctx.fillStyle = "#111827";
    ctx.fillRect(-11, 5, 22, 5);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-3, 4, 6, 7);

    // Pointy elf ears
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(-16, -18);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.beginPath();
    ctx.arc(0, -15, 10, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheek
    ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
    ctx.beginPath();
    ctx.arc(4, -12, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Elf hat + white trim + pom-pom
    ctx.fillStyle = palette.hat;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.lineTo(2, -38);
    ctx.lineTo(10, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-11, -24, 22, 4);
    ctx.beginPath();
    ctx.arc(2, -39, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(3.5, -16, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    drawSky();

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
    const gY = groundY();
    const py = pivotY();

    ctx.save();
    ctx.translate(sx, sy);
    ctx.translate(0, gY);
    ctx.scale(cameraZoom, cameraZoom);
    ctx.translate(-cameraX, -gY);

    drawGround(gY);
    drawRopeStructure(py);

    const activePalette = players[activeIndex] || ELF_PALETTE[0];
    drawElf(elf.x, elf.y, elf.rot, activePalette);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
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
  renderSetupInputs();
  hudBest.textContent = `${scores.best.toFixed(1)}m`;
  requestAnimationFrame(loop);
})();
