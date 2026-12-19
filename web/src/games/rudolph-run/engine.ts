import { readJsonStorage, STORAGE_KEYS, writeJsonStorage } from "../../shared/storage";
import {
  EMPTY_RUDOLPH_RUN_SCORES,
  type AerialObstacleKind,
  type DeathInfo,
  type Obstacle,
  type RudolphEvent,
  type RudolphRunScores,
  type RudolphState,
  type RudolphWorld,
  type Snowflake,
  type Star,
} from "./types";

export const GRAVITY = 2150;
export const JUMP_VY = -720;
export const FAST_FALL_VY = 760;
export const GROUND_HEIGHT = 86;
export const INITIAL_SPEED = 340;
export const MAX_SPEED = 720;

export type Rng = () => number;

export function groundY(height: number): number {
  return height - GROUND_HEIGHT;
}

export function isDucking(rudolph: RudolphState): boolean {
  return rudolph.onGround && (rudolph.duckHeld || rudolph.duckTimer > 0);
}

function computeRudolphX(width: number): number {
  return Math.min(160, Math.max(76, width * 0.18));
}

function createSnowflakes(width: number, height: number, rng: Rng): Snowflake[] {
  return Array.from({ length: 60 }, () => ({
    x: rng() * width,
    y: rng() * height,
    r: 1.2 + rng() * 2.1,
    vy: 22 + rng() * 38,
    vx: -40 - rng() * 55,
  }));
}

function createStars(rng: Rng): Star[] {
  return Array.from({ length: 50 }, () => ({
    x: rng(),
    y: rng() * 0.55,
    r: 0.8 + rng() * 1.5,
    phase: rng() * Math.PI * 2,
  }));
}

export function createRudolphWorld(
  width: number,
  height: number,
  rng: Rng = Math.random
): RudolphWorld {
  return {
    width,
    height,
    phase: "READY",
    distance: 0,
    lastMilestone: 0,
    runTreats: 0,
    speed: INITIAL_SPEED,
    scrollX: 0,
    animTime: 0,
    shakeTime: 0,
    nextSpawnIn: 0.85,
    deadLockTimer: 0,
    rudolph: {
      x: computeRudolphX(width),
      y: groundY(height),
      vy: 0,
      onGround: true,
      duckHeld: false,
      duckTimer: 0,
      runPhase: 0,
    },
    obstacles: [],
    treats: [],
    particles: [],
    popups: [],
    snowflakes: createSnowflakes(width, height, rng),
    stars: createStars(rng),
  };
}

export function resizeRudolphWorld(
  world: RudolphWorld,
  width: number,
  height: number,
  rng: Rng = Math.random
): void {
  world.width = width;
  world.height = height;
  world.rudolph.x = computeRudolphX(width);
  if (world.rudolph.onGround) {
    world.rudolph.y = groundY(height);
  }
  if (world.snowflakes.length === 0) {
    world.snowflakes = createSnowflakes(width, height, rng);
  }
  if (world.stars.length === 0) {
    world.stars = createStars(rng);
  }
}

export function resetRudolphWorld(world: RudolphWorld): void {
  world.phase = "READY";
  world.distance = 0;
  world.lastMilestone = 0;
  world.runTreats = 0;
  world.speed = INITIAL_SPEED;
  world.obstacles = [];
  world.treats = [];
  world.particles = [];
  world.popups = [];
  world.shakeTime = 0;
  world.nextSpawnIn = 0.85;
  world.deadLockTimer = 0;

  world.rudolph.x = computeRudolphX(world.width);
  world.rudolph.y = groundY(world.height);
  world.rudolph.vy = 0;
  world.rudolph.onGround = true;
  world.rudolph.duckHeld = false;
  world.rudolph.duckTimer = 0;
}

function spawnBurst(
  world: RudolphWorld,
  x: number,
  y: number,
  count: number,
  colors: readonly string[],
  rng: Rng
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 45 + rng() * 165;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s - 40,
      vy: Math.sin(a) * s - 40,
      r: 2 + rng() * 3,
      life: 0.35 + rng() * 0.3,
      maxLife: 0.65,
      color: colors[i % colors.length],
    });
  }
}

export function jumpRudolph(world: RudolphWorld, rng: Rng = Math.random): boolean {
  if (world.phase === "DEAD") return false;
  if (world.phase === "READY") {
    world.phase = "PLAYING";
  }
  if (world.rudolph.onGround) {
    world.rudolph.vy = JUMP_VY;
    world.rudolph.onGround = false;
    world.rudolph.duckTimer = 0;
    spawnBurst(world, world.rudolph.x, groundY(world.height), 6, ["#ffffff", "#bae6fd"], rng);
    return true;
  }
  return false;
}

export function duckRudolph(world: RudolphWorld, isSwipe = false): boolean {
  if (world.phase === "READY") {
    world.phase = "PLAYING";
  }
  if (world.phase !== "PLAYING") return false;

  if (!world.rudolph.onGround) {
    world.rudolph.vy = Math.max(world.rudolph.vy, FAST_FALL_VY);
  }
  if (isSwipe) {
    world.rudolph.duckTimer = 0.65;
    return true;
  }
  if (!world.rudolph.duckHeld) {
    world.rudolph.duckHeld = true;
    return true;
  }
  return false;
}

export function releaseDuck(world: RudolphWorld): void {
  world.rudolph.duckHeld = false;
}

export function spawnObstacle(world: RudolphWorld, rng: Rng = Math.random): Obstacle {
  const gY = groundY(world.height);
  const spawnX = world.width + 60;
  const allowAerial = world.distance >= 45;
  const r = rng();

  let ob: Obstacle;
  if (allowAerial && r < 0.36) {
    const kinds: readonly AerialObstacleKind[] = ["robin", "biplane", "comet"];
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const clearDuckH = 38;
    ob = {
      kind,
      x: spawnX,
      y: gY - clearDuckH - 26,
      w: kind === "biplane" ? 54 : kind === "robin" ? 44 : 38,
      h: 28,
      aerial: true,
      wingPhase: rng() * Math.PI * 2,
    };
  } else if (r < 0.6) {
    const dbl = world.distance > 120 && rng() < 0.38;
    ob = {
      kind: "snowman",
      x: spawnX,
      y: gY - 52,
      w: dbl ? 60 : 32,
      h: 52,
      double: dbl,
      aerial: false,
    };
  } else if (r < 0.82) {
    ob = {
      kind: "gifts",
      x: spawnX,
      y: gY - 40,
      w: 46,
      h: 40,
      aerial: false,
    };
  } else {
    ob = {
      kind: "ice",
      x: spawnX,
      y: gY - 44,
      w: 44,
      h: 44,
      aerial: false,
    };
  }

  world.obstacles.push(ob);

  if (rng() < 0.35) {
    const ty = ob.aerial ? gY - 20 : gY - 105;
    world.treats.push({ x: spawnX + ob.w * 0.5, y: ty, collected: false });
  }

  return ob;
}

function crashMessage(ob: Obstacle): string {
  switch (ob.kind) {
    case "robin":
      return "🐦 DUCK UNDER THE CHRISTMAS ROBIN!";
    case "biplane":
      return "✈️ DUCK UNDER THE TOY BIPLANE!";
    case "comet":
      return "☄️ DODGE THE BAUBLE COMET!";
    case "snowman":
      return "⛄ BUMPED A SNOWMAN!";
    case "gifts":
      return "🎁 TRIPPED ON PRESENTS!";
    case "ice":
      return "🧊 HIT AN ICE SPIKE!";
  }
}

export function stepRudolphWorld(
  world: RudolphWorld,
  dt: number,
  rng: Rng = Math.random
): { events: RudolphEvent[]; death?: DeathInfo } {
  const events: RudolphEvent[] = [];
  world.animTime += dt;
  if (world.shakeTime > 0) world.shakeTime = Math.max(0, world.shakeTime - dt);
  if (world.deadLockTimer > 0) world.deadLockTimer = Math.max(0, world.deadLockTimer - dt);

  const activeSpeed = world.phase === "PLAYING" ? world.speed : world.phase === "READY" ? 90 : 0;
  world.scrollX += activeSpeed * dt;

  for (const f of world.snowflakes) {
    f.x += (f.vx - activeSpeed * 0.25) * dt;
    f.y += f.vy * dt;
    if (f.y > world.height) {
      f.y = -4;
      f.x = rng() * world.width;
    }
    if (f.x < -6) f.x = world.width + 6;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      world.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
  }

  if (world.phase !== "PLAYING") {
    if (world.phase === "READY") {
      world.rudolph.runPhase += dt * 7;
    }
    return { events };
  }

  // Distance & speed ramp
  world.distance += (world.speed * dt) / 22;
  world.speed = Math.min(MAX_SPEED, INITIAL_SPEED + world.distance * 0.55);
  world.rudolph.runPhase += dt * (11 + (world.speed - INITIAL_SPEED) * 0.02);

  const curMilestone = Math.floor(world.distance / 100);
  if (curMilestone > world.lastMilestone) {
    world.lastMilestone = curMilestone;
    events.push("milestone");
    world.popups.push({
      x: world.rudolph.x + 30,
      y: world.rudolph.y - 70,
      vy: -45,
      text: `✨ ${curMilestone * 100}m!`,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  // Rudolph jump & duck physics
  if (world.rudolph.duckTimer > 0) {
    world.rudolph.duckTimer = Math.max(0, world.rudolph.duckTimer - dt);
  }

  const gY = groundY(world.height);
  if (!world.rudolph.onGround) {
    world.rudolph.vy += GRAVITY * dt;
    world.rudolph.y += world.rudolph.vy * dt;
    if (world.rudolph.y >= gY) {
      world.rudolph.y = gY;
      world.rudolph.vy = 0;
      world.rudolph.onGround = true;
      spawnBurst(world, world.rudolph.x, gY, 5, ["#ffffff"], rng);
    }
  } else if (isDucking(world.rudolph) && rng() < 0.35) {
    world.particles.push({
      x: world.rudolph.x - 16,
      y: gY - 2,
      vx: -world.speed * 0.3,
      vy: -20 - rng() * 35,
      r: 2,
      life: 0.25,
      maxLife: 0.25,
      color: "#ffffff",
    });
  }

  // Spawn obstacles
  world.nextSpawnIn -= dt;
  if (world.nextSpawnIn <= 0) {
    spawnObstacle(world, rng);
    const minGap = Math.max(0.68, 1.32 - (world.speed - INITIAL_SPEED) * 0.0014);
    world.nextSpawnIn = minGap + rng() * 0.65;
  }

  // Rudolph hitbox (shrinks cleanly when ducking)
  const ducking = isDucking(world.rudolph);
  const rW = ducking ? 40 : 32;
  const rH = ducking ? 26 : 50;
  const rLeft = world.rudolph.x - rW * 0.45;
  const rRight = world.rudolph.x + rW * 0.48;
  const rTop = world.rudolph.y - rH + 4;
  const rBot = world.rudolph.y - 2;

  // Update obstacles & check collisions
  for (let i = world.obstacles.length - 1; i >= 0; i--) {
    const ob = world.obstacles[i];
    ob.x -= (ob.aerial ? world.speed * 1.12 : world.speed) * dt;
    if (ob.x + ob.w < -80) {
      world.obstacles.splice(i, 1);
      continue;
    }

    if (
      rRight > ob.x + 6 &&
      rLeft < ob.x + ob.w - 6 &&
      rBot > ob.y + 5 &&
      rTop < ob.y + ob.h - 4
    ) {
      world.phase = "DEAD";
      world.deadLockTimer = 0.42;
      world.shakeTime = 0.25;
      events.push("crash");
      spawnBurst(world, world.rudolph.x, world.rudolph.y - 25, 22, [
        "#ffffff",
        "#ef4444",
        "#fbbf24",
      ], rng);
      return {
        events,
        death: {
          reason: crashMessage(ob),
          finalDistance: Math.floor(world.distance),
        },
      };
    }
  }

  // Update treats
  for (let i = world.treats.length - 1; i >= 0; i--) {
    const t = world.treats[i];
    t.x -= world.speed * dt;
    if (t.x < -40) {
      world.treats.splice(i, 1);
      continue;
    }
    if (!t.collected && Math.hypot(world.rudolph.x - t.x, (rTop + rBot) * 0.5 - t.y) < 30) {
      t.collected = true;
      world.runTreats += 1;
      world.distance += 10;
      events.push("treat");
      spawnBurst(world, t.x, t.y, 10, ["#fb923c", "#4ade80", "#fde047"], rng);
      world.popups.push({
        x: t.x,
        y: t.y - 12,
        vy: -48,
        text: "+10m 🥕",
        life: 0.75,
        maxLife: 0.75,
      });
    }
  }

  return { events };
}

export function recordRudolphRun(
  currentScores: RudolphRunScores,
  finalDist: number,
  runTreats: number,
  dateLabel = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })
): RudolphRunScores {
  const next: RudolphRunScores = {
    best: Math.max(currentScores.best, finalDist),
    totalTreats: currentScores.totalTreats + runTreats,
    top: [...currentScores.top],
  };
  if (finalDist > 0) {
    next.top.push({
      score: finalDist,
      treats: runTreats,
      date: dateLabel,
    });
    next.top.sort((a, b) => b.score - a.score);
    next.top = next.top.slice(0, 5);
  }
  return next;
}

export function loadRudolphRunScores(): RudolphRunScores {
  const parsed = readJsonStorage<Partial<RudolphRunScores>>(
    STORAGE_KEYS.rudolphRun,
    EMPTY_RUDOLPH_RUN_SCORES
  );
  return {
    best: Number(parsed.best) || 0,
    totalTreats: Number(parsed.totalTreats) || 0,
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            score: Number(item?.score) || 0,
            treats: Number(item?.treats) || 0,
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.score) && item.score > 0)
      : [],
  };
}

export function saveRudolphRunScores(scores: RudolphRunScores): void {
  writeJsonStorage(STORAGE_KEYS.rudolphRun, scores);
}

export function resetRudolphRunScores(): RudolphRunScores {
  const empty: RudolphRunScores = { best: 0, totalTreats: 0, top: [] };
  saveRudolphRunScores(empty);
  return empty;
}
