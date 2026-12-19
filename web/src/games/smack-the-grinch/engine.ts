import type { SmackScores } from "../../shared/storage";
import type {
  Bauble,
  BaublePalette,
  EngineEvent,
  Snowflake,
  Star,
  SwingOutcome,
  Tree,
  TryResult,
  WorldState,
} from "./types";

export const MAX_TRIES = 5;
export const PIXELS_PER_METER = 14;
export const GRAVITY = 980;
export const GROUND_OFFSET = 96;
export const LAUNCH_X = 180;
export const CLIFF_TOP_Y_OFFSET = 270;

export const BAUBLE_COLORS: readonly BaublePalette[] = [
  { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" },
  { main: "#f59e0b", hi: "#fde68a", dark: "#b45309" },
  { main: "#3b82f6", hi: "#93c5fd", dark: "#1d4ed8" },
  { main: "#a855f7", hi: "#d8b4fe", dark: "#6b21a8" },
];

export type Rng = () => number;

export function groundY(height: number): number {
  return height - GROUND_OFFSET;
}

export function generateBaubles(rng: Rng = Math.random): Bauble[] {
  const baubles: Bauble[] = [];
  let m = 55 + rng() * 40;
  while (m <= 1800) {
    const pal = BAUBLE_COLORS[Math.floor(rng() * BAUBLE_COLORS.length)];
    baubles.push({
      x: LAUNCH_X + m * PIXELS_PER_METER,
      r: 13,
      palette: pal,
      exploded: false,
    });
    m += 70 + rng() * 80;
  }
  return baubles;
}

function createScenery(
  width: number,
  height: number,
  rng: Rng
): { snowflakes: Snowflake[]; stars: Star[]; trees: Tree[] } {
  const snowflakes: Snowflake[] = Array.from({ length: 75 }, () => ({
    x: rng() * width,
    y: rng() * height,
    r: 1.2 + rng() * 2.5,
    vy: 25 + rng() * 45,
    vx: -10 - rng() * 20,
  }));

  const stars: Star[] = Array.from({ length: 55 }, () => ({
    x: rng(),
    y: rng() * 0.52,
    r: 0.8 + rng() * 1.6,
    phase: rng() * Math.PI * 2,
  }));

  const trees: Tree[] = [];
  for (let m = 20; m <= 900; m += 18 + Math.floor(rng() * 18)) {
    trees.push({
      x: LAUNCH_X + m * PIXELS_PER_METER,
      scale: 0.7 + rng() * 0.75,
    });
  }

  return { snowflakes, stars, trees };
}

export function createWorld(width: number, height: number, rng: Rng = Math.random): WorldState {
  const { snowflakes, stars, trees } = createScenery(width, height, rng);
  return {
    width,
    height,
    phase: "READY",
    grinch: {
      x: LAUNCH_X - 62,
      y: groundY(height) - CLIFF_TOP_Y_OFFSET,
      vx: 0,
      vy: 0,
      angle: 0,
      spin: 0,
      stuck: false,
      bounces: 0,
      baublesHit: 0,
      peakMeters: 0,
    },
    batter: {
      x: LAUNCH_X - 18,
      swingProgress: 0,
      swinging: false,
      swungThisTry: false,
    },
    cameraX: 0,
    cameraZoom: 1,
    shakeTime: 0,
    hitFlash: 0,
    animTime: 0,
    particles: [],
    candyCanes: [],
    baubles: generateBaubles(rng),
    popups: [],
    snowflakes,
    stars,
    trees,
  };
}

export function resetTry(world: WorldState, rng: Rng = Math.random): void {
  world.phase = "READY";
  world.grinch.x = LAUNCH_X - 62;
  world.grinch.y = groundY(world.height) - CLIFF_TOP_Y_OFFSET;
  world.grinch.vx = 0;
  world.grinch.vy = 0;
  world.grinch.angle = 0;
  world.grinch.spin = 0;
  world.grinch.stuck = false;
  world.grinch.bounces = 0;
  world.grinch.baublesHit = 0;
  world.grinch.peakMeters = 0;

  world.batter.swingProgress = 0;
  world.batter.swinging = false;
  world.batter.swungThisTry = false;

  world.cameraX = 0;
  world.cameraZoom = 1;
  world.particles = [];
  world.candyCanes = [];
  world.popups = [];
  world.baubles = generateBaubles(rng);
}

export function resizeWorld(
  world: WorldState,
  width: number,
  height: number,
  rng: Rng = Math.random
): void {
  world.width = width;
  world.height = height;
  if (world.phase === "READY") {
    world.grinch.x = LAUNCH_X - 62;
    world.grinch.y = groundY(height) - CLIFF_TOP_Y_OFFSET;
  }
  if (world.snowflakes.length === 0) {
    const scenery = createScenery(width, height, rng);
    world.snowflakes = scenery.snowflakes;
    world.stars = scenery.stars;
    world.trees = scenery.trees;
  }
}

export function getDistanceMeters(world: WorldState): number {
  return Math.max(0, (world.grinch.x - LAUNCH_X) / PIXELS_PER_METER);
}

function spawnSnowBurst(
  world: WorldState,
  x: number,
  y: number,
  count: number,
  speed: number,
  rng: Rng
): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * rng();
    const s = 40 + rng() * speed;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s + world.grinch.vx * 0.25,
      vy: Math.sin(a) * s - 40,
      r: 2 + rng() * 4,
      life: 0.45 + rng() * 0.4,
      maxLife: 0.85,
      color: "#ffffff",
    });
  }
}

function spawnSparkBurst(world: WorldState, x: number, y: number, count: number, rng: Rng): void {
  const colors = ["#fbbf24", "#4ade80", "#f87171", "#ffffff"];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 80 + rng() * 280;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      r: 2.5 + rng() * 3.5,
      life: 0.4 + rng() * 0.35,
      maxLife: 0.75,
      color: colors[i % colors.length],
    });
  }
}

function spawnCandyCaneExplosion(
  world: WorldState,
  x: number,
  y: number,
  baubleColor: string,
  rng: Rng
): void {
  const sparkColors = [baubleColor, "#ffffff", "#fbbf24", "#ef4444", "#4ade80"];
  for (let i = 0; i < 24; i++) {
    const a = -Math.PI * (0.05 + rng() * 0.9);
    const s = 120 + rng() * 320;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      r: 2.5 + rng() * 4,
      life: 0.5 + rng() * 0.4,
      maxLife: 0.9,
      color: sparkColors[i % sparkColors.length],
    });
  }

  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * (0.1 + rng() * 0.8);
    const s = 180 + rng() * 340;
    world.candyCanes.push({
      x,
      y: y - 6,
      vx: Math.cos(a) * s + world.grinch.vx * 0.18,
      vy: Math.sin(a) * s - 80,
      rot: rng() * Math.PI * 2,
      spin: (rng() < 0.5 ? -1 : 1) * (7 + rng() * 10),
      scale: 0.85 + rng() * 0.5,
      life: 1.0 + rng() * 0.5,
      maxLife: 1.5,
    });
  }

  world.popups.push({
    x,
    y: y - 34,
    vy: -55,
    text: "🍬 CANDY BLAST!",
    life: 0.95,
    maxLife: 0.95,
  });
}

export function startJump(world: WorldState): EngineEvent[] {
  if (world.phase !== "READY") return [];
  world.phase = "FALLING";
  world.grinch.vx = 105;
  world.grinch.vy = -120;
  world.grinch.spin = 4.5;
  return ["jump"];
}

export function swingBat(world: WorldState, rng: Rng = Math.random): SwingOutcome {
  if (world.phase !== "FALLING" || world.batter.swungThisTry) {
    return { hit: false, quality: 0 };
  }

  world.batter.swungThisTry = true;
  world.batter.swinging = true;
  world.batter.swingProgress = 0;

  const strikeY = groundY(world.height) - 62;
  const dy = world.grinch.y - strikeY;
  const dx = Math.abs(world.grinch.x - (LAUNCH_X + 12));

  if (Math.abs(dy) <= 78 && dx <= 95) {
    const quality = Math.max(0.2, 1 - Math.abs(dy) / 86);
    const norm = Math.max(-1, Math.min(1, dy / 78));
    const angleDeg = 37 - norm * 21;
    const angleRad = (angleDeg * Math.PI) / 180;

    const speed = 780 + quality * 740;
    world.grinch.vx = Math.cos(angleRad) * speed;
    world.grinch.vy = -Math.sin(angleRad) * speed;
    world.grinch.spin = 8 + quality * 12;

    world.phase = "FLYING";
    world.hitFlash = 0.25;
    world.shakeTime = 0.18 * quality;
    spawnSparkBurst(world, world.grinch.x, world.grinch.y, Math.floor(14 + quality * 20), rng);
    return { hit: true, quality };
  }

  return { hit: false, quality: 0 };
}

export function stepWorld(world: WorldState, dt: number, rng: Rng = Math.random): EngineEvent[] {
  const events: EngineEvent[] = [];
  world.animTime += dt;

  for (const f of world.snowflakes) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y > world.height) {
      f.y = -5;
      f.x = rng() * world.width;
    }
    if (f.x < -5) f.x = world.width + 5;
  }

  if (world.batter.swinging) {
    world.batter.swingProgress += dt * 5.5;
    if (world.batter.swingProgress >= 1) {
      world.batter.swingProgress = 1;
      world.batter.swinging = false;
    }
  }

  if (world.shakeTime > 0) world.shakeTime = Math.max(0, world.shakeTime - dt);
  if (world.hitFlash > 0) world.hitFlash = Math.max(0, world.hitFlash - dt);

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.vy += GRAVITY * 0.55 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = world.candyCanes.length - 1; i >= 0; i--) {
    const c = world.candyCanes[i];
    c.life -= dt;
    if (c.life <= 0) {
      world.candyCanes.splice(i, 1);
      continue;
    }
    c.vy += GRAVITY * 0.72 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.spin * dt;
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

  const gY = groundY(world.height);

  if (world.phase === "FALLING" || world.phase === "FLYING") {
    world.grinch.vy += GRAVITY * dt;
    world.grinch.vx *= 1 - 0.045 * dt;
    world.grinch.x += world.grinch.vx * dt;
    world.grinch.y += world.grinch.vy * dt;
    world.grinch.angle += world.grinch.spin * dt;

    const altMeters = Math.max(0, (gY - world.grinch.y) / PIXELS_PER_METER);
    if (altMeters > world.grinch.peakMeters) world.grinch.peakMeters = altMeters;

    if (world.phase === "FLYING" && world.grinch.y >= gY - 46) {
      for (const b of world.baubles) {
        if (b.exploded) continue;
        const by = gY - b.r;
        const dist = Math.hypot(world.grinch.x - b.x, world.grinch.y - by);
        if (dist <= b.r + 22) {
          b.exploded = true;
          world.grinch.baublesHit += 1;
          world.grinch.vx = Math.max(world.grinch.vx * 1.12, 440) + 190;
          world.grinch.vy = -(340 + rng() * 110);
          world.grinch.spin = 11 + rng() * 8;
          world.grinch.y = Math.min(world.grinch.y, gY - 22);
          world.shakeTime = 0.22;
          world.hitFlash = 0.2;
          events.push("baubleBoom");
          spawnCandyCaneExplosion(world, b.x, gY - b.r, b.palette.main, rng);
          break;
        }
      }
    }

    if (world.grinch.y >= gY - 14) {
      world.grinch.y = gY - 14;

      if (world.phase === "FALLING") {
        world.grinch.vx = 0;
        world.grinch.vy = 0;
        world.grinch.spin = 0;
        world.grinch.stuck = true;
        world.phase = "LANDED";
        events.push("plop", "landed");
        spawnSnowBurst(world, world.grinch.x, gY, 18, 120, rng);
      } else {
        const impactSpeed = Math.hypot(world.grinch.vx, world.grinch.vy);
        const impactAngle = Math.atan2(world.grinch.vy, world.grinch.vx);

        if (impactAngle > 0.92 && world.grinch.bounces === 0 && world.grinch.vy > 480) {
          world.grinch.vx = 0;
          world.grinch.vy = 0;
          world.grinch.spin = 0;
          world.grinch.stuck = true;
          world.shakeTime = 0.14;
          world.phase = "LANDED";
          events.push("plop", "landed");
          spawnSnowBurst(world, world.grinch.x, gY, 26, 190, rng);
        } else if (world.grinch.vy > 140) {
          world.grinch.bounces += 1;
          world.grinch.vy = -world.grinch.vy * 0.56;
          world.grinch.vx *= 0.82;
          world.grinch.spin *= 0.72;
          events.push("bounce");
          spawnSnowBurst(world, world.grinch.x, gY, Math.min(20, Math.floor(impactSpeed / 55)), 160, rng);
        } else {
          world.grinch.vy = 0;
          world.grinch.spin = world.grinch.vx * 0.015;
          world.grinch.vx -= 240 * dt;
          if (rng() < 0.5) spawnSnowBurst(world, world.grinch.x - 8, gY, 1, 50, rng);
          if (world.grinch.vx <= 14) {
            world.grinch.vx = 0;
            world.grinch.spin = 0;
            world.phase = "LANDED";
            events.push("plop", "landed");
          }
        }
      }
    }

    if (world.phase === "FLYING" && Math.hypot(world.grinch.vx, world.grinch.vy) > 220 && rng() < 0.55) {
      world.particles.push({
        x: world.grinch.x,
        y: world.grinch.y,
        vx: -world.grinch.vx * 0.06 + (rng() - 0.5) * 30,
        vy: -world.grinch.vy * 0.06 + (rng() - 0.5) * 30,
        r: 2 + rng() * 2,
        life: 0.25 + rng() * 0.15,
        maxLife: 0.4,
        color: rng() < 0.5 ? "#84cc16" : "#fbbf24",
      });
    }
  }

  const targetCamX = Math.max(0, world.grinch.x - world.width * 0.34);
  world.cameraX += (targetCamX - world.cameraX) * Math.min(1, dt * 8);

  const altitude = Math.max(0, gY - world.grinch.y);
  const targetZoom =
    altitude > world.height * 0.55
      ? Math.max(0.55, (world.height * 0.65) / (altitude + 110))
      : 1;
  world.cameraZoom += (targetZoom - world.cameraZoom) * Math.min(1, dt * 4);

  return events;
}

export function recordTryScore(
  currentScores: SmackScores,
  world: WorldState,
  sessionHits: number[],
  currentTry: number,
  dateLabel = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })
): { scores: SmackScores; sessionHits: number[]; result: TryResult } {
  const rounded = Math.round(getDistanceMeters(world) * 10) / 10;
  const nextSessionHits = [...sessionHits, rounded];

  const nextScores: SmackScores = {
    bestHit: currentScores.bestHit,
    bestTotal: currentScores.bestTotal,
    topHits: [...currentScores.topHits],
  };

  let isNewBest = false;
  if (rounded > 0) {
    if (rounded > nextScores.bestHit) {
      nextScores.bestHit = rounded;
      isNewBest = true;
    }
    nextScores.topHits.push({ dist: rounded, date: dateLabel });
    nextScores.topHits.sort((a, b) => b.dist - a.dist);
    nextScores.topHits = nextScores.topHits.slice(0, 5);
  }

  const roundComplete = currentTry >= MAX_TRIES;
  if (roundComplete) {
    const total = Math.round(nextSessionHits.reduce((a, b) => a + b, 0) * 10) / 10;
    if (total > nextScores.bestTotal) {
      nextScores.bestTotal = total;
    }
  }

  let tag = "🎅 SOLID HIT!";
  if (isNewBest) {
    tag = "🔥 NEW PERSONAL BEST!";
  } else if (rounded === 0) {
    tag = "❄️ SNOW FACEPLANT!";
  } else if (rounded >= 260) {
    tag = "🎄 LEGENDARY SMACK!";
  } else if (rounded >= 160) {
    tag = "⭐ GREAT SMACK!";
  }

  const baubleNote = world.grinch.baublesHit > 0 ? ` • Baubles: ${world.grinch.baublesHit} 🎄` : "";
  const meta = `Bounces: ${world.grinch.bounces}${baubleNote} • Peak: ${world.grinch.peakMeters.toFixed(0)}m`;

  return {
    scores: nextScores,
    sessionHits: nextSessionHits,
    result: {
      dist: rounded,
      tag,
      meta,
      isNewBest,
      roundComplete,
    },
  };
}
