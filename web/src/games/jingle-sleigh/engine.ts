import { readJsonStorage, STORAGE_KEYS, writeJsonStorage } from "../../shared/storage";
import type {
  DeathInfo,
  House,
  JingleSleighEvent,
  JingleSleighScores,
  JingleSleighWorld,
  Snowflake,
  Star,
} from "./types";

export const GRAVITY = 1280;
export const FLAP_VY = -405;
export const MAX_FALL_VY = 560;
export const GROUND_HEIGHT = 64;
export const DEAD_LOCK_SECONDS = 0.45;

export type Rng = () => number;

export const EMPTY_JINGLE_SLEIGH_SCORES: JingleSleighScores = {
  best: 0,
  totalGifts: 0,
  top: [],
};

const GIFT_COLORS = ["#ef4444", "#22c55e", "#3b82f6", "#a855f7"] as const;

export function groundY(height: number): number {
  return height - GROUND_HEIGHT;
}

function createScenery(
  width: number,
  height: number,
  rng: Rng
): { snowflakes: Snowflake[]; stars: Star[]; houses: House[] } {
  const snowflakes: Snowflake[] = Array.from({ length: 65 }, () => ({
    x: rng() * width,
    y: rng() * height,
    r: 1.2 + rng() * 2.2,
    vy: 24 + rng() * 38,
    vx: -35 - rng() * 45,
  }));

  const stars: Star[] = Array.from({ length: 55 }, () => ({
    x: rng(),
    y: rng() * 0.55,
    r: 0.8 + rng() * 1.6,
    phase: rng() * Math.PI * 2,
  }));

  const houses: House[] = [];
  for (let i = 0; i < 14; i++) {
    houses.push({
      x: i * 110 + rng() * 30,
      w: 52 + rng() * 34,
      h: 34 + rng() * 32,
      lit: rng() > 0.25,
    });
  }

  return { snowflakes, stars, houses };
}

export function createJingleSleighWorld(
  width: number,
  height: number,
  rng: Rng = Math.random
): JingleSleighWorld {
  const scenery = createScenery(width, height, rng);
  return {
    width,
    height,
    phase: "READY",
    score: 0,
    runGifts: 0,
    scrollX: 0,
    animTime: 0,
    shakeTime: 0,
    flashAlpha: 0,
    deadLockTimer: 0,
    sleigh: {
      x: Math.min(165, Math.max(82, width * 0.26)),
      y: groundY(height) * 0.46,
      vy: 0,
      rot: 0,
    },
    obstacles: [],
    particles: [],
    popups: [],
    ...scenery,
  };
}

export function resizeJingleSleighWorld(
  world: JingleSleighWorld,
  width: number,
  height: number,
  rng: Rng = Math.random
): void {
  world.width = width;
  world.height = height;
  world.sleigh.x = Math.min(165, Math.max(82, width * 0.24));
  if (world.phase === "READY") {
    world.sleigh.y = groundY(height) * 0.46;
  }
  if (world.snowflakes.length === 0) {
    const scenery = createScenery(width, height, rng);
    world.snowflakes = scenery.snowflakes;
    world.stars = scenery.stars;
    world.houses = scenery.houses;
  }
}

export function resetJingleSleighWorld(world: JingleSleighWorld): void {
  world.phase = "READY";
  world.score = 0;
  world.runGifts = 0;
  world.obstacles = [];
  world.particles = [];
  world.popups = [];
  world.shakeTime = 0;
  world.flashAlpha = 0;
  world.deadLockTimer = 0;
  world.sleigh.x = Math.min(165, Math.max(82, world.width * 0.26));
  world.sleigh.y = groundY(world.height) * 0.46;
  world.sleigh.vy = 0;
  world.sleigh.rot = 0;
}

export function spawnSparkles(
  world: JingleSleighWorld,
  x: number,
  y: number,
  count: number,
  colors: readonly string[] = ["#fde047", "#ffffff", "#f87171"],
  rng: Rng = Math.random
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 45 + rng() * 150;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s - 45,
      vy: Math.sin(a) * s,
      r: 2 + rng() * 3,
      life: 0.35 + rng() * 0.3,
      maxLife: 0.65,
      color: colors[i % colors.length],
    });
  }
}

export function spawnObstacle(
  world: JingleSleighWorld,
  xPos: number,
  rng: Rng = Math.random
): void {
  const gY = groundY(world.height);
  const diff = Math.min(1, world.score / 35);
  const minGap = Math.max(134, Math.min(166, gY * 0.28));
  const gap = Math.max(minGap - diff * 18, 128);
  const marginTop = 74;
  const marginBot = 78;
  const usable = Math.max(60, gY - marginTop - marginBot - gap);
  const gapTop = marginTop + rng() * usable;

  const hasGift = rng() < 0.42;

  world.obstacles.push({
    x: xPos,
    w: 62,
    gapTop,
    gapBot: gapTop + gap,
    passed: false,
    style: rng() < 0.5 ? "chimney" : "tree",
    gift: hasGift
      ? {
          y: gapTop + gap * (0.3 + rng() * 0.4),
          collected: false,
          color: GIFT_COLORS[Math.floor(rng() * GIFT_COLORS.length)],
        }
      : null,
  });
}

export interface FlapResult {
  started: boolean;
  flapped: boolean;
  reset: boolean;
  events: JingleSleighEvent[];
}

export function flapJingleSleigh(
  world: JingleSleighWorld,
  rng: Rng = Math.random
): FlapResult {
  if (world.phase === "DEAD") {
    if (world.deadLockTimer <= 0) {
      resetJingleSleighWorld(world);
      return { started: false, flapped: false, reset: true, events: [] };
    }
    return { started: false, flapped: false, reset: false, events: [] };
  }

  let started = false;
  if (world.phase === "READY") {
    world.phase = "PLAYING";
    started = true;
    let nextX = world.sleigh.x + Math.min(440, Math.max(290, world.width * 0.42));
    const fillUntil = Math.max(world.width + 200, nextX + 600);
    while (nextX < fillUntil) {
      spawnObstacle(world, nextX, rng);
      nextX += 275;
    }
  }

  world.sleigh.vy = FLAP_VY;
  spawnSparkles(
    world,
    world.sleigh.x - 24,
    world.sleigh.y + 8,
    7,
    ["#fde047", "#fef9c3", "#38bdf8"],
    rng
  );

  return { started, flapped: true, reset: false, events: ["flap"] };
}

function triggerDeath(
  world: JingleSleighWorld,
  reason: string,
  events: JingleSleighEvent[],
  rng: Rng
): { events: JingleSleighEvent[]; death: DeathInfo } {
  world.phase = "DEAD";
  world.deadLockTimer = DEAD_LOCK_SECONDS;
  world.shakeTime = 0.26;
  world.flashAlpha = 0.55;
  events.push("crash");
  spawnSparkles(
    world,
    world.sleigh.x,
    world.sleigh.y,
    26,
    ["#ffffff", "#fbbf24", "#ef4444", "#4ade80"],
    rng
  );
  return { events, death: { reason } };
}

export interface StepResult {
  events: JingleSleighEvent[];
  death?: DeathInfo;
}

export function stepJingleSleighWorld(
  world: JingleSleighWorld,
  dt: number,
  rng: Rng = Math.random
): StepResult {
  const events: JingleSleighEvent[] = [];
  world.animTime += dt;
  if (world.shakeTime > 0) world.shakeTime = Math.max(0, world.shakeTime - dt);
  if (world.flashAlpha > 0) world.flashAlpha = Math.max(0, world.flashAlpha - dt * 1.8);
  if (world.deadLockTimer > 0) world.deadLockTimer = Math.max(0, world.deadLockTimer - dt);

  const speed =
    world.phase === "PLAYING"
      ? 195 + Math.min(75, world.score * 2.2)
      : world.phase === "READY"
        ? 75
        : 0;
  world.scrollX += speed * dt;

  // Snowflakes
  for (const f of world.snowflakes) {
    f.x += (f.vx - speed * 0.22) * dt;
    f.y += f.vy * dt;
    if (f.y > world.height) {
      f.y = -4;
      f.x = rng() * world.width;
    }
    if (f.x < -6) f.x = world.width + 6;
  }

  // Particles
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
  }

  // Popups
  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      world.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
  }

  const gY = groundY(world.height);

  if (world.phase === "READY") {
    world.sleigh.y = gY * 0.46 + Math.sin(world.animTime * 4) * 10;
    world.sleigh.rot = Math.sin(world.animTime * 4) * 0.06;
    return { events };
  }

  if (world.phase === "DEAD") {
    if (world.sleigh.y < gY - 18) {
      world.sleigh.vy = Math.min(MAX_FALL_VY, world.sleigh.vy + GRAVITY * dt);
      world.sleigh.y = Math.min(gY - 18, world.sleigh.y + world.sleigh.vy * dt);
      world.sleigh.rot = Math.min(1.1, world.sleigh.rot + dt * 4);
    }
    return { events };
  }

  // PLAYING
  world.sleigh.vy = Math.min(MAX_FALL_VY, world.sleigh.vy + GRAVITY * dt);
  world.sleigh.y += world.sleigh.vy * dt;

  const targetRot =
    world.sleigh.vy < 0 ? -0.34 : Math.min(0.85, (world.sleigh.vy / MAX_FALL_VY) * 0.95);
  world.sleigh.rot += (targetRot - world.sleigh.rot) * Math.min(1, dt * 10);

  if (rng() < 0.45) {
    world.particles.push({
      x: world.sleigh.x - 24,
      y: world.sleigh.y + 8 + (rng() - 0.5) * 8,
      vx: -speed * 0.5,
      vy: (rng() - 0.5) * 20,
      r: 1.5 + rng() * 1.8,
      life: 0.3,
      maxLife: 0.3,
      color: "#fde047",
    });
  }

  if (world.sleigh.y < 20) {
    world.sleigh.y = 20;
    world.sleigh.vy = Math.max(0, world.sleigh.vy);
  }
  if (world.sleigh.y + 16 >= gY) {
    world.sleigh.y = gY - 16;
    return triggerDeath(world, "❄️ SNOWBANK LANDING!", events, rng);
  }

  const spacing = Math.max(235, 275 - Math.min(40, world.score * 1.1));
  let rightmostX = 0;

  const hitLeft = world.sleigh.x - 18;
  const hitRight = world.sleigh.x + 19;
  const hitTop = world.sleigh.y - 12;
  const hitBot = world.sleigh.y + 13;

  for (let i = world.obstacles.length - 1; i >= 0; i--) {
    const ob = world.obstacles[i];
    ob.x -= speed * dt;
    if (ob.x > rightmostX) rightmostX = ob.x;

    if (!ob.passed && ob.x + ob.w * 0.5 < world.sleigh.x) {
      ob.passed = true;
      world.score += 1;
      events.push("score");
    }

    if (ob.gift && !ob.gift.collected) {
      const gx = ob.x + ob.w * 0.5;
      const gy = ob.gift.y + Math.sin(world.animTime * 4 + ob.x * 0.02) * 5;
      if (Math.hypot(world.sleigh.x - gx, world.sleigh.y - gy) < 30) {
        ob.gift.collected = true;
        world.runGifts += 1;
        events.push("gift");
        spawnSparkles(world, gx, gy, 12, ["#fbbf24", ob.gift.color, "#ffffff"], rng);
        world.popups.push({
          x: gx,
          y: gy - 12,
          vy: -48,
          text: "+1 🎁",
          life: 0.75,
          maxLife: 0.75,
        });
      }
    }

    if (hitRight > ob.x + 4 && hitLeft < ob.x + ob.w - 4) {
      if (hitTop < ob.gapTop || hitBot > ob.gapBot) {
        return triggerDeath(
          world,
          ob.style === "chimney" ? "🧱 CLIPPED A CHIMNEY!" : "🍬 HIT A CANDY TOWER!",
          events,
          rng
        );
      }
    }

    if (ob.x + ob.w < -80) {
      world.obstacles.splice(i, 1);
    }
  }

  if (rightmostX < world.width + 120) {
    spawnObstacle(world, Math.max(world.width + 80, rightmostX + spacing), rng);
  }

  return { events };
}

export function getMedalForScore(score: number): string {
  if (score >= 50) return "🌟";
  if (score >= 30) return "🥇";
  if (score >= 15) return "🥈";
  if (score >= 5) return "🥉";
  return "";
}

export function recordJingleSleighRun(
  currentScores: JingleSleighScores,
  score: number,
  runGifts: number,
  dateLabel = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })
): JingleSleighScores {
  const next: JingleSleighScores = {
    best: Math.max(currentScores.best, score),
    totalGifts: currentScores.totalGifts + runGifts,
    top: [...currentScores.top],
  };
  if (score > 0) {
    next.top.push({ score, gifts: runGifts, date: dateLabel });
    next.top.sort((a, b) => b.score - a.score);
    next.top = next.top.slice(0, 5);
  }
  return next;
}

export function loadJingleSleighScores(): JingleSleighScores {
  const parsed = readJsonStorage<Partial<JingleSleighScores>>(
    STORAGE_KEYS.jingleSleigh,
    EMPTY_JINGLE_SLEIGH_SCORES
  );
  return {
    best: Number(parsed.best) || 0,
    totalGifts: Number(parsed.totalGifts) || 0,
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            score: Number(item?.score) || 0,
            gifts: Number(item?.gifts) || 0,
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.score) && item.score > 0)
      : [],
  };
}

export function saveJingleSleighScores(scores: JingleSleighScores): void {
  writeJsonStorage(STORAGE_KEYS.jingleSleigh, scores);
}

export function resetJingleSleighScores(): JingleSleighScores {
  const empty: JingleSleighScores = { best: 0, totalGifts: 0, top: [] };
  saveJingleSleighScores(empty);
  return empty;
}
