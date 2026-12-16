(() => {
  "use strict";

  const STORAGE_KEY = "reindeer_dash_scores_v1";
  const COLS = 11; // playable grid columns (0..10)
  const CENTER_COL = 5;

  // DOM
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const hudScore = document.getElementById("hud-score");
  const hudBest = document.getElementById("hud-best");
  const hudBells = document.getElementById("hud-bells");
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
  const statBells = document.getElementById("stat-bells");
  const topList = document.getElementById("top-list");

  // Audio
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

  const sfxHop = () => playTone(340, 520, 0.08, "triangle", 0.11);
  const sfxBell = () => {
    playTone(880, 1320, 0.12, "sine", 0.14);
    setTimeout(() => playTone(1320, 1760, 0.12, "sine", 0.1), 55);
  };
  const sfxSplash = () => playTone(260, 70, 0.25, "sawtooth", 0.15);
  const sfxCrash = () => playTone(180, 45, 0.24, "square", 0.18);
  const sfxTrainBell = () => playTone(1046, 988, 0.14, "triangle", 0.1);

  // Storage
  function loadScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { best: 0, totalBells: 0, top: [] };
      const p = JSON.parse(raw);
      return {
        best: Number(p.best) || 0,
        totalBells: Number(p.totalBells) || 0,
        top: Array.isArray(p.top) ? p.top : [],
      };
    } catch {
      return { best: 0, totalBells: 0, top: [] };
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
  let tileSize = 48;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    tileSize = Math.max(34, Math.min(58, Math.floor(Math.min(width / COLS, height / 13))));
  }

  // World & Lane generation
  let lanes = new Map(); // rowIndex -> lane object
  let maxRowGenerated = -5;
  let state = "READY"; // READY | PLAYING | DEAD
  let score = 0;
  let runBells = 0;
  let cameraRow = 0;
  let particles = [];
  let snowflakes = [];
  let animTime = 0;
  let lastTs = 0;

  const player = {
    col: CENTER_COL, // float when riding ice floe
    row: 0,
    fromCol: CENTER_COL,
    fromRow: 0,
    toCol: CENTER_COL,
    toRow: 0,
    hopT: 1, // 0..1
    facing: "up",
  };

  function generateLane(row) {
    if (lanes.has(row)) return;

    // Safe starting meadow
    if (row <= 1) {
      const obstacles = new Set();
      if (row < 0) {
        for (let c = 0; c < COLS; c++) {
          if (c !== CENTER_COL && Math.random() < 0.5) obstacles.add(c);
        }
      }
      lanes.set(row, { row, type: "snow", obstacles, bellCol: null });
      return;
    }

    const difficulty = Math.min(1, row / 65);
    const prev = lanes.get(row - 1);
    const r = Math.random();

    let type = "snow";
    if (r < 0.36) type = "road";
    else if (r < 0.64) type = "river";
    else if (r < 0.76 && (!prev || prev.type !== "rail")) type = "rail";
    else type = "snow";

    // Avoid more than 3 rivers in a row
    if (type === "river" && prev && prev.type === "river" && lanes.get(row - 2)?.type === "river") {
      type = "snow";
    }

    const bellCol = Math.random() < 0.18 ? 1 + Math.floor(Math.random() * (COLS - 2)) : null;

    if (type === "snow") {
      const obstacles = new Set();
      for (let c = 0; c < COLS; c++) {
        if (Math.random() < 0.22 && c !== bellCol) obstacles.add(c);
      }
      // Guarantee at least 2 open columns
      obstacles.delete(Math.floor(Math.random() * COLS));
      obstacles.delete(CENTER_COL);
      lanes.set(row, { row, type: "snow", obstacles, bellCol });
    } else if (type === "road") {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = (1.6 + Math.random() * 1.9 + difficulty * 1.4) * dir;
      const spacing = 4.2 + Math.random() * 2.4;
      const count = Math.ceil((COLS + 6) / spacing);
      const vehicles = [];
      const styles = ["sleigh", "truck", "plow"];
      const vStyle = styles[Math.floor(Math.random() * styles.length)];
      const len = vStyle === "truck" ? 2.0 : 1.35;
      for (let i = 0; i < count; i++) {
        vehicles.push({
          x: i * spacing + Math.random() * 0.9 - 2,
          len,
          style: vStyle,
        });
      }
      lanes.set(row, { row, type: "road", dir, speed, vehicles, bellCol });
    } else if (type === "river") {
      // Alternate directions on adjacent river lanes for fair hopping
      const dir = prev && prev.type === "river" ? -prev.dir : Math.random() < 0.5 ? 1 : -1;
      const speed = (1.1 + Math.random() * 1.15 + difficulty * 0.7) * dir;
      const len = Math.random() < 0.5 ? 2.4 : 3.0;
      const spacing = len + 1.9 + Math.random() * 1.4;
      const count = Math.ceil((COLS + 6) / spacing);
      const floes = [];
      for (let i = 0; i < count; i++) {
        floes.push({ x: i * spacing - 2, len });
      }
      lanes.set(row, { row, type: "river", dir, speed, floes, bellCol: null });
    } else if (type === "rail") {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const interval = Math.max(3.4, 6.2 - difficulty * 1.6) + Math.random() * 2.5;
      lanes.set(row, {
        row,
        type: "rail",
        dir,
        interval,
        timer: Math.random() * interval,
        warning: false,
        trainX: dir === 1 ? -14 : COLS + 14,
        trainActive: false,
        bellCol,
      });
    }
  }

  function ensureLanesAround(centerRow) {
    const target = centerRow + 22;
    while (maxRowGenerated < target) {
      maxRowGenerated += 1;
      generateLane(maxRowGenerated);
    }
    // Prune far-behind lanes
    for (const k of lanes.keys()) {
      if (k < centerRow - 10) lanes.delete(k);
    }
  }

  function resetGame() {
    lanes.clear();
    maxRowGenerated = -5;
    score = 0;
    runBells = 0;
    cameraRow = 0;
    particles = [];
    state = "READY";

    player.col = CENTER_COL;
    player.row = 0;
    player.fromCol = CENTER_COL;
    player.fromRow = 0;
    player.toCol = CENTER_COL;
    player.toRow = 0;
    player.hopT = 1;
    player.facing = "up";

    ensureLanesAround(0);
    gameoverCard.classList.add("hidden");
    startPrompt.classList.remove("hidden");
    updateHud();
  }

  function updateHud() {
    hudScore.textContent = String(score);
    hudBest.textContent = String(scores.best);
    hudBells.textContent = String(runBells);
  }

  function spawnBurst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: 2.5 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  function tryMove(dir) {
    if (!scoresOverlay.classList.contains("hidden")) return;
    if (state === "DEAD") return;
    if (player.hopT < 0.82) return;

    if (state === "READY") {
      state = "PLAYING";
      startPrompt.classList.add("hidden");
      ensureAudio();
    }

    let dCol = 0;
    let dRow = 0;
    if (dir === "up") dRow = 1;
    else if (dir === "down") dRow = -1;
    else if (dir === "left") dCol = -1;
    else if (dir === "right") dCol = 1;

    const targetRow = player.row + dRow;
    if (targetRow < Math.floor(cameraRow) - 4) return;

    ensureLanesAround(targetRow);
    const lane = lanes.get(targetRow);

    // Keep horizontal position smooth when hopping onto a river (avoid snapping off an ice floe)
    const targetCol =
      lane && lane.type === "river"
        ? Math.max(0, Math.min(COLS - 1, player.col + dCol))
        : Math.round(player.col) + dCol;

    if (targetCol < 0 || targetCol >= COLS) return;
    if (lane && lane.type === "snow" && lane.obstacles.has(targetCol)) {
      return; // Blocked by Christmas tree / snowman
    }

    player.facing = dir;
    player.fromCol = player.col;
    player.fromRow = player.row;
    player.toCol = targetCol;
    player.toRow = targetRow;
    player.hopT = 0;
    sfxHop();
  }

  function die(reasonText, isWater = false) {
    if (state === "DEAD") return;
    state = "DEAD";

    const pos = worldToScreen(player.col, player.row);
    spawnBurst(pos.x, pos.y, 22, isWater ? "#38bdf8" : "#ffffff");
    if (isWater) sfxSplash();
    else sfxCrash();

    if (score > scores.best) scores.best = score;
    scores.totalBells += runBells;
    if (score > 0) {
      scores.top.push({
        score,
        bells: runBells,
        date: new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      });
      scores.top.sort((a, b) => b.score - a.score);
      scores.top = scores.top.slice(0, 5);
    }
    saveScores(scores);
    updateHud();

    goReason.textContent = reasonText;
    goScore.textContent = String(score);
    goMeta.textContent = `Best: ${scores.best} • Bells collected: ${runBells} 🔔`;
    gameoverCard.classList.remove("hidden");
  }

  function openScores() {
    statBest.textContent = String(scores.best);
    statBells.textContent = String(scores.totalBells);
    if (scores.top.length === 0) {
      topList.innerHTML = `<li><span>No dashes yet — hop in!</span></li>`;
    } else {
      topList.innerHTML = scores.top
        .map((r, i) => `<li><span>#${i + 1} — ${r.date}</span><strong>${r.score} (${r.bells} 🔔)</strong></li>`)
        .join("");
    }
    scoresOverlay.classList.remove("hidden");
  }

  // Input: Touch tap/swipe + D-pad + Keyboard
  let pointerStart = null;

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    pointerStart = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!pointerStart) return;
    const dx = e.clientX - pointerStart.x;
    const dy = e.clientY - pointerStart.y;
    pointerStart = null;

    if (Math.hypot(dx, dy) < 24) {
      tryMove("up");
    } else if (Math.abs(dx) > Math.abs(dy)) {
      tryMove(dx > 0 ? "right" : "left");
    } else {
      tryMove(dy < 0 ? "up" : "down");
    }
  });

  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      tryMove(btn.dataset.dir);
    });
  });

  window.addEventListener("keydown", (e) => {
    if (state === "DEAD" && (e.code === "Space" || e.code === "Enter")) {
      e.preventDefault();
      resetGame();
      return;
    }
    if (e.code === "ArrowUp" || e.code === "KeyW" || e.code === "Space") {
      e.preventDefault();
      tryMove("up");
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      tryMove("down");
    } else if (e.code === "ArrowLeft" || e.code === "KeyA") {
      e.preventDefault();
      tryMove("left");
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      e.preventDefault();
      tryMove("right");
    }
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
    scores = { best: 0, totalBells: 0, top: [] };
    saveScores(scores);
    updateHud();
    openScores();
  });

  window.addEventListener("resize", resize);

  // Coordinate helper
  function worldToScreen(col, row) {
    const boardW = COLS * tileSize;
    const offsetX = (width - boardW) / 2;
    const x = offsetX + (col + 0.5) * tileSize;
    const baseScreenY = height * 0.72;
    const y = baseScreenY - (row - cameraRow) * tileSize;
    return { x, y };
  }

  // Update
  function update(dt) {
    animTime += dt;

    // Snowflakes
    for (const f of snowflakes) {
      f.y += f.vy * dt;
      f.x += f.vx * dt;
      if (f.y > height) {
        f.y = -4;
        f.x = Math.random() * width;
      }
      if (f.x < -4) f.x = width + 4;
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Animate lanes
    for (const lane of lanes.values()) {
      if (lane.type === "road") {
        for (const v of lane.vehicles) {
          v.x += lane.speed * dt;
          if (lane.dir === 1 && v.x > COLS + 3) v.x = -v.len - 2;
          if (lane.dir === -1 && v.x + v.len < -3) v.x = COLS + 2;
        }
      } else if (lane.type === "river") {
        for (const f of lane.floes) {
          f.x += lane.speed * dt;
          if (lane.dir === 1 && f.x > COLS + 3) f.x = -f.len - 2;
          if (lane.dir === -1 && f.x + f.len < -3) f.x = COLS + 2;
        }
      } else if (lane.type === "rail") {
        lane.timer -= dt;
        if (!lane.trainActive && lane.timer <= 1.0 && !lane.warning) {
          lane.warning = true;
          if (Math.abs(lane.row - player.row) <= 7 && state === "PLAYING") sfxTrainBell();
        }
        if (!lane.trainActive && lane.timer <= 0) {
          lane.trainActive = true;
          lane.trainX = lane.dir === 1 ? -12 : COLS + 2;
        }
        if (lane.trainActive) {
          lane.trainX += lane.dir * 22 * dt;
          if ((lane.dir === 1 && lane.trainX > COLS + 4) || (lane.dir === -1 && lane.trainX < -14)) {
            lane.trainActive = false;
            lane.warning = false;
            lane.timer = lane.interval;
          }
        }
      }
    }

    if (state !== "PLAYING") return;

    // Hop interpolation
    if (player.hopT < 1) {
      player.hopT = Math.min(1, player.hopT + dt * 9.5);
      player.col = player.fromCol + (player.toCol - player.fromCol) * player.hopT;
      player.row = player.fromRow + (player.toRow - player.fromRow) * player.hopT;
      if (player.hopT >= 1) {
        player.row = player.toRow;
        player.col = player.toCol;
        if (player.row > score) {
          score = player.row;
          updateHud();
        }
      }
    }

    // Gentle auto-scroll camera + follow player
    const autoSpeed = 0.62 + Math.min(0.9, score * 0.008);
    cameraRow += autoSpeed * dt;
    if (player.row - cameraRow > 2.2) {
      cameraRow += (player.row - cameraRow - 2.2) * Math.min(1, dt * 6);
    }

    // Check snowstorm behind camera
    if (player.row < cameraRow - 4.3) {
      die("🌨️ CAUGHT BY THE BLIZZARD!");
      return;
    }

    // Collisions when landed on a tile
    if (player.hopT >= 1) {
      const lane = lanes.get(player.row);
      if (!lane) return;

      // Bell pickup
      if (lane.bellCol !== null && Math.abs(player.col - lane.bellCol) < 0.55) {
        lane.bellCol = null;
        runBells += 1;
        sfxBell();
        const pos = worldToScreen(player.col, player.row);
        spawnBurst(pos.x, pos.y, 10, "#fbbf24");
        updateHud();
      }

      const playerCenter = player.col + 0.5;

      if (lane.type === "road") {
        for (const v of lane.vehicles) {
          if (playerCenter + 0.24 > v.x + 0.08 && playerCenter - 0.24 < v.x + v.len - 0.08) {
            die("🛷 HIT BY A SLEIGH!");
            return;
          }
        }
      } else if (lane.type === "river") {
        let onFloe = false;
        for (const f of lane.floes) {
          if (playerCenter > f.x - 0.28 && playerCenter < f.x + f.len + 0.28) {
            onFloe = true;
            player.col += lane.speed * dt;
            break;
          }
        }
        if (!onFloe) {
          die("🧊 FELL IN THE ICY RIVER!", true);
          return;
        }
        if (playerCenter < 0.1 || playerCenter > COLS - 0.1) {
          die("🧊 DRIFTED OFF THE MAP!", true);
          return;
        }
      } else if (lane.type === "rail" && lane.trainActive) {
        if (playerCenter + 0.24 > lane.trainX + 0.1 && playerCenter - 0.24 < lane.trainX + 10 - 0.1) {
          die("🚂 HIT BY THE POLAR EXPRESS!");
          return;
        }
      }
    }
  }

  // Drawing helpers
  function drawDecoratedTree(x, y, size) {
    const s = size / 48;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    // Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = "#78350f";
    ctx.fillRect(-4, 4, 8, 10);

    // 3-tier pine boughs
    const tiers = [
      { top: -10, bot: 8, w: 18, col: "#14532d" },
      { top: -18, bot: 0, w: 15, col: "#15803d" },
      { top: -25, bot: -9, w: 11, col: "#16a34a" },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.col;
      ctx.beginPath();
      ctx.moveTo(0, t.top);
      ctx.lineTo(-t.w, t.bot);
      ctx.lineTo(t.w, t.bot);
      ctx.closePath();
      ctx.fill();

      // Snow cap on bough edge
      ctx.fillStyle = "rgba(241, 245, 249, 0.85)";
      ctx.beginPath();
      ctx.moveTo(0, t.top);
      ctx.lineTo(-t.w * 0.45, t.top + (t.bot - t.top) * 0.42);
      ctx.lineTo(t.w * 0.45, t.top + (t.bot - t.top) * 0.42);
      ctx.closePath();
      ctx.fill();
    }

    // Twinkling ornaments
    const twinkle = Math.sin(animTime * 4 + x * 0.1) > 0;
    ctx.fillStyle = twinkle ? "#ef4444" : "#fb7185";
    ctx.beginPath();
    ctx.arc(-6, 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = twinkle ? "#38bdf8" : "#fbbf24";
    ctx.beginPath();
    ctx.arc(6, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(0, -12, 2, 0, Math.PI * 2);
    ctx.fill();

    // Star topper
    ctx.fillStyle = "#fbbf24";
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(0, -26, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawVehicle(vx, vy, vw, vh, style, dir) {
    ctx.save();

    // Soft ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.roundRect(vx + 2, vy + 4, vw, vh, 8);
    ctx.fill();

    // Warm headlight cone
    const frontX = dir === 1 ? vx + vw : vx;
    const beamLen = tileSize * 0.95;
    const beamGrad = ctx.createLinearGradient(frontX, 0, frontX + dir * beamLen, 0);
    beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.45)");
    beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(frontX, vy + 4);
    ctx.lineTo(frontX + dir * beamLen, vy - 6);
    ctx.lineTo(frontX + dir * beamLen, vy + vh + 6);
    ctx.lineTo(frontX, vy + vh - 4);
    ctx.closePath();
    ctx.fill();

    if (style === "sleigh") {
      // Gold runners
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(vx + 3, vy + vh + 1);
      ctx.lineTo(vx + vw - 3, vy + vh + 1);
      ctx.moveTo(vx + 3, vy - 1);
      ctx.lineTo(vx + vw - 3, vy - 1);
      ctx.stroke();

      // Crimson sleigh body
      const grad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
      grad.addColorStop(0, "#ef4444");
      grad.addColorStop(1, "#991b1b");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(vx, vy, vw, vh, 9);
      ctx.fill();

      // Gold trim stripe
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2;
      ctx.strokeRect(vx + 4, vy + 4, vw - 8, vh - 8);

      // Gift sack in the rear
      const sackX = dir === 1 ? vx + vw * 0.28 : vx + vw * 0.72;
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.arc(sackX, vy + vh * 0.5, vh * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(sackX - 3, vy + vh * 0.32, 6, vh * 0.36);
    } else if (style === "truck") {
      // Wheels
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(vx + 8, vy - 2, 10, vh + 4);
      ctx.fillRect(vx + vw - 18, vy - 2, 10, vh + 4);

      // Cargo box
      const cabW = vw * 0.3;
      const boxX = dir === 1 ? vx : vx + cabW;
      const cabX = dir === 1 ? vx + vw - cabW : vx;
      ctx.fillStyle = "#2563eb";
      ctx.beginPath();
      ctx.roundRect(boxX, vy, vw - cabW, vh, 6);
      ctx.fill();
      // Festive stripe on cargo
      ctx.fillStyle = "#93c5fd";
      ctx.fillRect(boxX + 4, vy + vh * 0.42, vw - cabW - 8, 4);

      // Cab + windshield
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.roundRect(cabX, vy + 2, cabW, vh - 4, 6);
      ctx.fill();
      ctx.fillStyle = "#bae6fd";
      const windX = dir === 1 ? cabX + cabW * 0.45 : cabX + 3;
      ctx.fillRect(windX, vy + 5, cabW * 0.4, vh - 10);
    } else {
      // Snowplow
      const grad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
      grad.addColorStop(0, "#fbbf24");
      grad.addColorStop(1, "#d97706");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(vx, vy, vw, vh, 6);
      ctx.fill();

      // Angled metal plow blade at front
      ctx.fillStyle = "#cbd5e1";
      const bladeX = dir === 1 ? vx + vw - 3 : vx - 4;
      ctx.fillRect(bladeX, vy - 3, 7, vh + 6);

      // Flashing amber beacon on roof
      const pulse = 0.5 + 0.5 * Math.sin(animTime * 14);
      ctx.fillStyle = `rgba(254, 240, 138, ${0.5 + pulse * 0.5})`;
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 10 * pulse;
      ctx.beginPath();
      ctx.arc(vx + vw * 0.5, vy + vh * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Headlight lenses
    ctx.fillStyle = "#fef9c3";
    const lx = dir === 1 ? vx + vw - 4 : vx + 1;
    ctx.fillRect(lx, vy + 4, 3, 5);
    ctx.fillRect(lx, vy + vh - 9, 3, 5);

    ctx.restore();
  }

  function drawReindeer(x, y, hopArc) {
    ctx.save();

    // Squash & stretch during hop + gentle idle breathing
    const hopFactor = Math.sin(player.hopT * Math.PI);
    const breathe = player.hopT >= 1 ? Math.sin(animTime * 5) * 0.035 : 0;
    const scaleX = (1 - hopFactor * 0.14) * (1 + breathe);
    const scaleY = (1 + hopFactor * 0.18) * (1 - breathe);
    const tilt = player.facing === "left" ? -0.14 : player.facing === "right" ? 0.14 : 0;

    // Ground shadow (shrinks slightly at hop apex)
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.ellipse(
      x,
      y + tileSize * 0.24,
      tileSize * (0.28 - hopFactor * 0.06),
      tileSize * (0.14 - hopFactor * 0.03),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.translate(x, y - hopArc);
    ctx.rotate(tilt);

    const s = tileSize / 48;
    ctx.scale(s * scaleX, s * scaleY);

    // Trotting hooves (kick while hopping)
    const kick = hopFactor * 4.5;
    ctx.fillStyle = "#451a03";
    ctx.fillRect(-8, 10 - kick * 0.5, 4.5, 6);
    ctx.fillRect(3.5, 10 + kick * 0.4, 4.5, 6);

    // Little fluffy white tail
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(0, 14, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Body (warm chestnut gradient)
    const bodyGrad = ctx.createLinearGradient(0, -4, 0, 14);
    bodyGrad.addColorStop(0, "#b45309");
    bodyGrad.addColorStop(1, "#78350f");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 18, 7);
    ctx.fill();

    // Festive green scarf + fluttering tail
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(-11, -3, 22, 4.5);
    const scarfWag = Math.sin(animTime * 10) * 2;
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(5, -1, 4, 7 + scarfWag * 0.4);

    // Ears
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.ellipse(-9, -12, 4, 2.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(9, -12, 4, 2.5, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // Compact antlers (stay cleanly inside Rudolph's own lane)
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-5, -17);
    ctx.lineTo(-9, -23);
    ctx.moveTo(-7, -20);
    ctx.lineTo(-4, -22);
    ctx.moveTo(5, -17);
    ctx.lineTo(9, -23);
    ctx.moveTo(7, -20);
    ctx.lineTo(4, -22);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-3.2, -12.5, 1.4, 0, Math.PI * 2);
    ctx.arc(3.2, -12.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing glowing red Rudolph nose!
    const nosePulse = 0.75 + 0.25 * Math.sin(animTime * 8);
    const noseHalo = ctx.createRadialGradient(0, -8.5, 1, 0, -8.5, 12 * nosePulse);
    noseHalo.addColorStop(0, "rgba(239, 68, 68, 0.75)");
    noseHalo.addColorStop(1, "rgba(239, 68, 68, 0)");
    ctx.fillStyle = noseHalo;
    ctx.beginPath();
    ctx.arc(0, -8.5, 12 * nosePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -8.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fecaca";
    ctx.beginPath();
    ctx.arc(-1, -9.5, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#081326";
    ctx.fillRect(0, 0, width, height);

    const boardW = COLS * tileSize;
    const offsetX = (width - boardW) / 2;

    const minVisibleRow = Math.floor(cameraRow) - 6;
    const maxVisibleRow = Math.floor(cameraRow) + 16;

    // Draw lanes back-to-front (top of screen down)
    for (let r = maxVisibleRow; r >= minVisibleRow; r--) {
      const lane = lanes.get(r);
      if (!lane) continue;
      const topY = worldToScreen(0, r).y - tileSize * 0.5;

      if (lane.type === "snow") {
        const snowGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
        if (r % 2 === 0) {
          snowGrad.addColorStop(0, "#eff6ff");
          snowGrad.addColorStop(1, "#dbeafe");
        } else {
          snowGrad.addColorStop(0, "#f1f5f9");
          snowGrad.addColorStop(1, "#e2e8f0");
        }
        ctx.fillStyle = snowGrad;
        ctx.fillRect(0, topY, width, tileSize + 1);

        // Subtle snow-drift sparkles
        ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
        for (let c = 0; c < COLS; c++) {
          const sx = offsetX + (c + 0.25 + ((r * 7 + c * 13) % 5) * 0.1) * tileSize;
          const sy = topY + ((r * 11 + c * 5) % 4 + 1) * (tileSize * 0.18);
          ctx.fillRect(sx, sy, 3, 2);
        }

        // Side borders outside playable grid
        ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
        ctx.fillRect(0, topY, offsetX, tileSize + 1);
        ctx.fillRect(offsetX + boardW, topY, width - (offsetX + boardW), tileSize + 1);

        // Decorated Christmas tree obstacles
        for (const c of lane.obstacles) {
          const p = worldToScreen(c, r);
          drawDecoratedTree(p.x, p.y, tileSize);
        }
      } else if (lane.type === "road") {
        const roadGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
        roadGrad.addColorStop(0, "#0f172a");
        roadGrad.addColorStop(0.5, "#1e293b");
        roadGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = roadGrad;
        ctx.fillRect(0, topY, width, tileSize + 1);

        // Snowy curb edges
        ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
        ctx.fillRect(0, topY, width, 2);
        ctx.fillRect(0, topY + tileSize - 2, width, 2);

        // Dashed lane markings
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 14]);
        ctx.beginPath();
        ctx.moveTo(0, topY + tileSize * 0.5);
        ctx.lineTo(width, topY + tileSize * 0.5);
        ctx.stroke();
        ctx.setLineDash([]);

        for (const v of lane.vehicles) {
          const vx = offsetX + v.x * tileSize;
          const vw = v.len * tileSize;
          const vy = topY + tileSize * 0.16;
          const vh = tileSize * 0.68;
          drawVehicle(vx, vy, vw, vh, v.style, lane.dir);
        }
      } else if (lane.type === "river") {
        // Deep arctic flowing water gradient
        const waterGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
        waterGrad.addColorStop(0, "#0c4a6e");
        waterGrad.addColorStop(0.5, "#0284c7");
        waterGrad.addColorStop(1, "#075985");
        ctx.fillStyle = waterGrad;
        ctx.fillRect(0, topY, width, tileSize + 1);

        // Smooth, steady flowing current lines (stable per-band Y — no jitter)
        const spacing = 96;
        const flowShift = ((animTime * lane.speed * tileSize * 0.55) % spacing + spacing) % spacing;
        ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        const bandY = [topY + tileSize * 0.28, topY + tileSize * 0.72];
        for (let b = 0; b < 2; b++) {
          const wy = bandY[b];
          const phaseOffset = b * (spacing * 0.5);
          ctx.beginPath();
          for (let wx = -spacing + ((flowShift + phaseOffset) % spacing); wx < width + spacing; wx += spacing) {
            ctx.moveTo(wx, wy);
            ctx.lineTo(wx + 28, wy);
          }
          ctx.stroke();
        }

        // Gentle fixed-track water glints
        const glintSpacing = 140;
        const glintShift = ((animTime * lane.speed * tileSize * 0.7) % glintSpacing + glintSpacing) % glintSpacing;
        ctx.fillStyle = "rgba(224, 242, 254, 0.35)";
        const glintY = topY + tileSize * 0.5;
        for (let gx = -glintSpacing + glintShift; gx < width + glintSpacing; gx += glintSpacing) {
          ctx.fillRect(gx, glintY, 12, 2);
        }

        // Snowy shoreline banks
        ctx.fillStyle = "rgba(224, 242, 254, 0.38)";
        ctx.fillRect(0, topY, width, 3);
        ctx.fillRect(0, topY + tileSize - 3, width, 3);

        // Floating wooden logs with bark grain, wood-ring ends & snow dusting
        for (const f of lane.floes) {
          const fx = offsetX + f.x * tileSize;
          const fw = f.len * tileSize;
          const fy = topY + 6;
          const fh = tileSize - 12;
          const rCap = Math.min(9, fh * 0.35);

          // Soft water shadow underneath log
          ctx.fillStyle = "rgba(7, 89, 133, 0.65)";
          ctx.beginPath();
          ctx.roundRect(fx + 2, fy + 4, fw - 4, fh, rCap);
          ctx.fill();

          // Cylindrical bark body gradient
          const logGrad = ctx.createLinearGradient(fx, fy, fx, fy + fh);
          logGrad.addColorStop(0, "#92400e");
          logGrad.addColorStop(0.42, "#78350f");
          logGrad.addColorStop(1, "#451a03");
          ctx.fillStyle = logGrad;
          ctx.beginPath();
          ctx.roundRect(fx + 2, fy, fw - 4, fh - 1, rCap);
          ctx.fill();

          // Bark grain lines
          ctx.strokeStyle = "rgba(69, 26, 3, 0.55)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fx + 14, fy + fh * 0.36);
          ctx.lineTo(fx + fw * 0.45, fy + fh * 0.36);
          ctx.moveTo(fx + fw * 0.35, fy + fh * 0.66);
          ctx.lineTo(fx + fw - 16, fy + fh * 0.66);
          ctx.stroke();

          // Cut-wood end caps with inner growth ring
          const endX = lane.dir === 1 ? fx + fw - 8 : fx + 8;
          ctx.fillStyle = "#d97706";
          ctx.beginPath();
          ctx.ellipse(endX, fy + fh * 0.5, 4.5, fh * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#92400e";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(endX, fy + fh * 0.5, 2.2, fh * 0.2, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Subtle winter snow dusting along top of log
          ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
          ctx.beginPath();
          ctx.roundRect(fx + 10, fy + 1, fw - 20, 4, 2);
          ctx.fill();

          // Crisp bark outline
          ctx.strokeStyle = "#451a03";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(fx + 2, fy, fw - 4, fh - 1, rCap);
          ctx.stroke();
        }
      } else if (lane.type === "rail") {
        ctx.fillStyle = "#334155";
        ctx.fillRect(0, topY, width, tileSize + 1);
        // Gravel texture + wooden ties + steel rails
        ctx.fillStyle = "#78350f";
        for (let tx = 0; tx < width; tx += 18) {
          ctx.fillRect(tx, topY + 6, 6, tileSize - 12);
        }
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(0, topY + 10, width, 3.5);
        ctx.fillRect(0, topY + tileSize - 13.5, width, 3.5);

        // Flashing warning signal
        if (lane.warning) {
          const flash = Math.floor(animTime * 8) % 2 === 0;
          ctx.fillStyle = flash ? "#ef4444" : "#7f1d1d";
          ctx.shadowColor = "#ef4444";
          ctx.shadowBlur = flash ? 14 : 0;
          ctx.beginPath();
          ctx.arc(offsetX + 14, topY + tileSize * 0.5, 7, 0, Math.PI * 2);
          ctx.arc(offsetX + boardW - 14, topY + tileSize * 0.5, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        // Polar Express train with headlight beam, steam puffs & lit windows
        if (lane.trainActive) {
          const tx = offsetX + lane.trainX * tileSize;
          const tw = 10 * tileSize;
          const ty = topY + 4;
          const th = tileSize - 8;

          // Headlight cone
          const headX = lane.dir === 1 ? tx + tw : tx;
          const beamLen = tileSize * 2.4;
          const beam = ctx.createLinearGradient(headX, 0, headX + lane.dir * beamLen, 0);
          beam.addColorStop(0, "rgba(254, 240, 138, 0.55)");
          beam.addColorStop(1, "rgba(254, 240, 138, 0)");
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(headX, ty + 4);
          ctx.lineTo(headX + lane.dir * beamLen, ty - 14);
          ctx.lineTo(headX + lane.dir * beamLen, ty + th + 14);
          ctx.lineTo(headX, ty + th - 4);
          ctx.closePath();
          ctx.fill();

          // Train hull gradient
          const trainGrad = ctx.createLinearGradient(tx, ty, tx, ty + th);
          trainGrad.addColorStop(0, "#1d4ed8");
          trainGrad.addColorStop(0.5, "#1e3a8a");
          trainGrad.addColorStop(1, "#0f172a");
          ctx.fillStyle = trainGrad;
          ctx.beginPath();
          ctx.roundRect(tx, ty, tw, th, 7);
          ctx.fill();

          // Gold roof stripe
          ctx.fillStyle = "#fbbf24";
          ctx.fillRect(tx + 6, ty + 2, tw - 12, 3);

          // Glowing passenger windows
          ctx.fillStyle = "#fef08a";
          for (let wx = tx + 16; wx < tx + tw - 24; wx += 32) {
            ctx.beginPath();
            ctx.roundRect(wx, ty + 9, 17, th - 18, 3);
            ctx.fill();
          }

          // Steam puffs trailing from engine
          const stackX = lane.dir === 1 ? tx + tw - 22 : tx + 22;
          ctx.fillStyle = "rgba(241, 245, 249, 0.55)";
          for (let i = 0; i < 4; i++) {
            const puffOffset = ((animTime * 90 + i * 28) % 110);
            ctx.beginPath();
            ctx.arc(stackX - lane.dir * puffOffset, ty + th * 0.5 - Math.sin(puffOffset * 0.08) * 5, 4 + i * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Collectible shimmering golden bell
      if (lane.bellCol !== null) {
        const bp = worldToScreen(lane.bellCol, r);
        const bob = Math.sin(animTime * 5 + r) * 3;
        const spinW = 0.72 + 0.28 * Math.abs(Math.cos(animTime * 4 + r));
        ctx.save();
        ctx.translate(bp.x, bp.y + bob);
        ctx.scale(spinW, 1);

        ctx.shadowColor = "#fbbf24";
        ctx.shadowBlur = 10;
        ctx.fillStyle = "#fbbf24";
        ctx.beginPath();
        ctx.arc(0, 0, tileSize * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.fillStyle = "#fef9c3";
        ctx.beginPath();
        ctx.arc(-2.5, -2.5, tileSize * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Rudolph on his row so foreground trees/trains layer cleanly
      if (Math.round(player.row) === r && state !== "DEAD") {
        const pScreen = worldToScreen(player.col, player.row);
        const hopArc = Math.sin(player.hopT * Math.PI) * (tileSize * 0.35);
        drawReindeer(pScreen.x, pScreen.y, hopArc);
      }
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Gentle snow overlay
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

  // Boot
  resize();
  snowflakes = Array.from({ length: 55 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: 1.2 + Math.random() * 2,
    vy: 20 + Math.random() * 35,
    vx: -6 - Math.random() * 14,
  }));
  resetGame();
  requestAnimationFrame(loop);
})();
