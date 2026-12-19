import type { ElfSlingScores } from "../../shared/storage";
import type {
  BgTree,
  ElfPalette,
  ElfPlayer,
  ElfSlingEvent,
  ElfSlingWorld,
  LandingFlag,
  Snowflake,
  Star,
  TurnResult,
} from "./types";

export const MAX_TIME = 7.0;
export const PIXELS_PER_METER = 13;
export const GRAVITY = 900;
export const ROPE_LEN = 195;
export const MAX_OMEGA = 3.95;
export const GROUND_OFFSET = 148;
export const PIVOT_X = 190;

export const ELF_PALETTE: readonly ElfPalette[] = [
  { color: "#ef4444", hat: "#dc2626", defaultName: "Jingle" },
  { color: "#22c55e", hat: "#16a34a", defaultName: "Tinsel" },
  { color: "#38bdf8", hat: "#0284c7", defaultName: "Frosty" },
  { color: "#fbbf24", hat: "#d97706", defaultName: "Sparkle" },
];

export type Rng = () => number;

export function groundY(height: number): number {
  return height - GROUND_OFFSET;
}

export function pivotY(height: number): number {
  return groundY(height) - ROPE_LEN - 90;
}

function createScenery(
  width: number,
  height: number,
  rng: Rng
): { snowflakes: Snowflake[]; stars: Star[]; bgTrees: BgTree[] } {
  const snowflakes: Snowflake[] = Array.from({ length: 70 }, () => ({
    x: rng() * width,
    y: rng() * height,
    r: 1.2 + rng() * 2.4,
    vy: 22 + rng() * 40,
    vx: -8 - rng() * 18,
  }));

  const stars: Star[] = Array.from({ length: 55 }, () => ({
    x: rng(),
    y: rng() * 0.55,
    r: 0.8 + rng() * 1.6,
    phase: rng() * Math.PI * 2,
  }));

  const bgTrees: BgTree[] = [];
  for (let m = 20; m <= 600; m += 16 + Math.floor(rng() * 14)) {
    if (Math.abs(m - 150) < 12) continue;
    bgTrees.push({
      x: PIVOT_X + m * PIXELS_PER_METER,
      scale: 0.65 + rng() * 0.6,
    });
  }

  return { snowflakes, stars, bgTrees };
}

export function createElfSlingWorld(
  width: number,
  height: number,
  rng: Rng = Math.random
): ElfSlingWorld {
  const { snowflakes, stars, bgTrees } = createScenery(width, height, rng);
  const py = pivotY(height);
  const theta = -0.62;
  return {
    width,
    height,
    phase: "SETUP",
    timeLeft: MAX_TIME,
    theta,
    omega: 0.95,
    lastSign: -1,
    releaseAngleDeg: 0,
    ropeBend: 0,
    ropeSag: 0,
    looseTheta: theta,
    looseOmega: 0,
    elf: {
      x: PIVOT_X + Math.sin(theta) * ROPE_LEN,
      y: py + Math.cos(theta) * ROPE_LEN,
      vx: 0,
      vy: 0,
      rot: -theta,
      spin: 0,
      bounces: 0,
      peakMeters: 0,
    },
    cpuTargetTime: 2.0,
    cpuTargetAngle: 0.72,
    cameraX: 0,
    cameraZoom: 1,
    shakeTime: 0,
    particles: [],
    snowflakes,
    stars,
    bgTrees,
    flags: [],
    animTime: 0,
  };
}

export function resizeElfSlingWorld(
  world: ElfSlingWorld,
  width: number,
  height: number,
  rng: Rng = Math.random
): void {
  world.width = width;
  world.height = height;
  if (world.snowflakes.length === 0) {
    const scenery = createScenery(width, height, rng);
    world.snowflakes = scenery.snowflakes;
    world.stars = scenery.stars;
    world.bgTrees = scenery.bgTrees;
  }
}

export function createPlayers(humanCount: number, customNames?: string[]): ElfPlayer[] {
  return ELF_PALETTE.map((p, i) => {
    const isCpu = i >= humanCount;
    const raw = customNames?.[i]?.trim();
    const name = raw ? raw : isCpu ? `${p.defaultName} (CPU)` : p.defaultName;
    return {
      name,
      isCpu,
      color: p.color,
      hat: p.hat,
      dist: 0,
    };
  });
}

export function prepareTurnState(
  world: ElfSlingWorld,
  isCpu: boolean,
  rng: Rng = Math.random
): void {
  world.phase = "TURN_WAIT";
  world.theta = -0.62;
  world.omega = 0.95;
  world.lastSign = -1;
  world.timeLeft = MAX_TIME;
  world.ropeBend = 0;
  world.ropeSag = 0;
  world.looseTheta = world.theta;
  world.looseOmega = 0;
  world.elf.bounces = 0;
  world.elf.peakMeters = 0;
  world.cameraX = 0;
  world.cameraZoom = 1;
  world.particles = [];

  const py = pivotY(world.height);
  world.elf.x = PIVOT_X + Math.sin(world.theta) * ROPE_LEN;
  world.elf.y = py + Math.cos(world.theta) * ROPE_LEN;
  world.elf.rot = -world.theta;

  if (isCpu) {
    world.cpuTargetTime = 1.2 + rng() * 1.8;
    world.cpuTargetAngle = 0.56 + rng() * 0.34;
  }
}

export function isReleaseSweetSpot(world: ElfSlingWorld): boolean {
  return world.theta >= 0.45 && world.theta <= 0.98 && world.omega > 0.8;
}

export function getSwingEnergy(world: ElfSlingWorld): number {
  return Math.min(1, Math.hypot(world.omega, Math.sin(world.theta) * 2.15) / MAX_OMEGA);
}

function spawnParticles(
  world: ElfSlingWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  rng: Rng
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 45 + rng() * 170;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      r: 2 + rng() * 3.5,
      life: 0.4 + rng() * 0.35,
      maxLife: 0.75,
      color,
    });
  }
}

export function releaseElf(world: ElfSlingWorld, rng: Rng = Math.random): ElfSlingEvent[] {
  if (world.phase !== "SWINGING") return [];
  world.phase = "FLYING";

  const py = pivotY(world.height);
  world.elf.x = PIVOT_X + Math.sin(world.theta) * ROPE_LEN;
  world.elf.y = py + Math.cos(world.theta) * ROPE_LEN;

  const speedScale = 1.62;
  world.elf.vx = ROPE_LEN * world.omega * Math.cos(world.theta) * speedScale;
  world.elf.vy = -ROPE_LEN * world.omega * Math.sin(world.theta) * speedScale;
  world.elf.rot = -world.theta;
  world.elf.spin = world.omega * 2.2;

  world.releaseAngleDeg = Math.round((world.theta * 180) / Math.PI);
  world.looseTheta = world.theta;
  world.looseOmega = world.omega * 0.85;
  spawnParticles(world, world.elf.x, world.elf.y, 16, "#fbbf24", rng);
  return ["release"];
}

export function stepElfSlingWorld(
  world: ElfSlingWorld,
  dt: number,
  isCpu: boolean,
  rng: Rng = Math.random
): ElfSlingEvent[] {
  const events: ElfSlingEvent[] = [];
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

  if (world.shakeTime > 0) world.shakeTime = Math.max(0, world.shakeTime - dt);

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.vy += GRAVITY * 0.45 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  const gY = groundY(world.height);
  const py = pivotY(world.height);

  if (world.phase === "SWINGING") {
    world.timeLeft = Math.max(0, world.timeLeft - dt);

    const angularAcc = -(GRAVITY / ROPE_LEN) * Math.sin(world.theta);
    world.omega += angularAcc * dt;
    world.theta += world.omega * dt;

    const curSign = world.theta >= 0 ? 1 : -1;
    if (curSign !== world.lastSign) {
      world.lastSign = curSign;
      const dir = world.omega >= 0 ? 1 : -1;
      world.omega += dir * 0.62;
      world.omega = Math.max(-MAX_OMEGA, Math.min(MAX_OMEGA, world.omega));
      events.push("whoosh");
      spawnParticles(world, world.elf.x, world.elf.y, 5, "#bae6fd", rng);
    }

    if (world.theta > 1.42) {
      world.theta = 1.42;
      world.omega = -Math.abs(world.omega) * 0.75;
    } else if (world.theta < -1.42) {
      world.theta = -1.42;
      world.omega = Math.abs(world.omega) * 0.75;
    }

    world.elf.x = PIVOT_X + Math.sin(world.theta) * ROPE_LEN;
    world.elf.y = py + Math.cos(world.theta) * ROPE_LEN;

    const targetBend = Math.max(-46, Math.min(46, -world.omega * 14));
    world.ropeBend += (targetBend - world.ropeBend) * Math.min(1, dt * 12);
    const targetSag =
      Math.max(0, 1 - Math.abs(world.omega) / 2.2) * Math.abs(Math.sin(world.theta)) * 22;
    world.ropeSag += (targetSag - world.ropeSag) * Math.min(1, dt * 10);
    world.looseTheta = world.theta;
    world.looseOmega = world.omega;
    world.elf.rot = -world.theta + world.ropeBend * 0.004;

    if (
      isCpu &&
      world.timeLeft <= world.cpuTargetTime &&
      world.theta >= world.cpuTargetAngle &&
      world.omega > 0.5
    ) {
      events.push(...releaseElf(world, rng));
    } else if (world.timeLeft <= 0) {
      events.push(...releaseElf(world, rng));
    }
  } else if (world.phase === "FLYING" || world.phase === "LANDED") {
    const looseAcc =
      -(GRAVITY / ROPE_LEN) * Math.sin(world.looseTheta) - world.looseOmega * 1.8;
    world.looseOmega += looseAcc * dt;
    world.looseTheta += world.looseOmega * dt;
    const targetLooseBend = Math.max(-46, Math.min(46, -world.looseOmega * 16));
    world.ropeBend += (targetLooseBend - world.ropeBend) * Math.min(1, dt * 12);
    world.ropeSag += (0 - world.ropeSag) * Math.min(1, dt * 10);
  }

  if (world.phase === "FLYING") {
    world.elf.vy += GRAVITY * dt;
    world.elf.vx *= 1 - 0.03 * dt;
    world.elf.x += world.elf.vx * dt;
    world.elf.y += world.elf.vy * dt;
    world.elf.rot += world.elf.spin * dt;

    const alt = Math.max(0, (gY - world.elf.y) / PIXELS_PER_METER);
    if (alt > world.elf.peakMeters) world.elf.peakMeters = alt;

    if (world.elf.y >= gY - 14) {
      world.elf.y = gY - 14;
      if (world.elf.vy > 130 && world.elf.bounces < 3) {
        world.elf.bounces += 1;
        world.elf.vy = -world.elf.vy * 0.45;
        world.elf.vx *= 0.74;
        world.elf.spin *= 0.65;
        events.push("bounce");
        spawnParticles(world, world.elf.x, gY, 14, "#ffffff", rng);
      } else {
        world.elf.vy = 0;
        world.elf.spin = world.elf.vx * 0.015;
        const friction = 280 * dt;
        if (Math.abs(world.elf.vx) <= friction) {
          world.elf.vx = 0;
        } else {
          world.elf.vx -= Math.sign(world.elf.vx) * friction;
        }
        if (rng() < 0.45) spawnParticles(world, world.elf.x - 6, gY, 1, "#ffffff", rng);
        if (Math.abs(world.elf.vx) <= 15) {
          world.elf.vx = 0;
          world.elf.spin = 0;
          world.shakeTime = 0.1;
          world.phase = "LANDED";
          events.push("plop", "landed");
        }
      }
    }

    if (
      world.phase === "FLYING" &&
      Math.hypot(world.elf.vx, world.elf.vy) > 220 &&
      rng() < 0.55
    ) {
      world.particles.push({
        x: world.elf.x,
        y: world.elf.y,
        vx: -world.elf.vx * 0.08 + (rng() - 0.5) * 30,
        vy: -world.elf.vy * 0.08 + (rng() - 0.5) * 30,
        r: 2 + rng() * 2,
        life: 0.25 + rng() * 0.15,
        maxLife: 0.4,
        color: rng() < 0.5 ? "#fde047" : "#bae6fd",
      });
    }
  } else if (world.phase !== "LANDED") {
    world.elf.x = PIVOT_X + Math.sin(world.theta) * ROPE_LEN;
    world.elf.y = py + Math.cos(world.theta) * ROPE_LEN;
    world.elf.rot = -world.theta;
    world.ropeBend += (0 - world.ropeBend) * Math.min(1, dt * 8);
    world.ropeSag += (6 - world.ropeSag) * Math.min(1, dt * 8);
  }

  const targetCamX =
    (world.phase === "FLYING" || world.phase === "LANDED") && world.elf.x < PIVOT_X
      ? Math.min(0, world.elf.x - world.width * 0.5)
      : Math.max(0, world.elf.x - world.width * 0.34);
  world.cameraX += (targetCamX - world.cameraX) * Math.min(1, dt * 7);

  const altPx = Math.max(0, gY - world.elf.y);
  const targetZoom =
    world.phase === "FLYING" && altPx > world.height * 0.5
      ? Math.max(0.58, (world.height * 0.62) / (altPx + 110))
      : 1;
  world.cameraZoom += (targetZoom - world.cameraZoom) * Math.min(1, dt * 4);

  return events;
}

export function getElfDistanceMeters(world: ElfSlingWorld): number {
  return Math.max(0, (world.elf.x - PIVOT_X) / PIXELS_PER_METER);
}

export function recordElfSlingTurn(
  currentScores: ElfSlingScores,
  player: ElfPlayer,
  world: ElfSlingWorld
): { scores: ElfSlingScores; dist: number; flag: LandingFlag; result: TurnResult } {
  const dist = Math.round(getElfDistanceMeters(world) * 10) / 10;
  const flag: LandingFlag = {
    x: world.elf.x,
    name: player.name,
    dist,
    color: player.color,
  };

  const nextScores: ElfSlingScores = {
    best: currentScores.best,
    top: [...currentScores.top],
  };

  let isRecord = false;
  if (!player.isCpu && dist > 0) {
    if (dist > nextScores.best) {
      nextScores.best = dist;
      isRecord = true;
    }
    nextScores.top.push({ name: player.name, dist });
    nextScores.top.sort((a, b) => b.dist - a.dist);
    nextScores.top = nextScores.top.slice(0, 5);
  }

  const clearedTree = dist >= 150;
  let tag = `${player.name} LANDED!`;
  if (isRecord) {
    tag = "🔥 NEW PERSONAL RECORD!";
  } else if (clearedTree) {
    tag = "🎄 CLEARED THE GREAT TREE!";
  } else if (dist >= 100) {
    tag = "⭐ HUGE SLING!";
  } else if (world.elf.x < PIVOT_X - 20) {
    tag = "🙃 WRONG WAY!";
  } else if (dist <= 5) {
    tag = "❄️ SNOW PLOP!";
  }

  return {
    scores: nextScores,
    dist,
    flag,
    result: {
      tag,
      dist,
      meta: `Release: ${world.releaseAngleDeg}° • Peak: ${world.elf.peakMeters.toFixed(0)}m`,
      isRecord,
      clearedTree,
    },
  };
}

export function rankPlayers(players: ElfPlayer[]): ElfPlayer[] {
  return [...players].sort((a, b) => b.dist - a.dist);
}
