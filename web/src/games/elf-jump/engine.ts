import { readJsonStorage, STORAGE_KEYS, writeJsonStorage } from "../../shared/storage";
import type {
  ElfJumpScores,
  EngineEvent,
  InputState,
  Platform,
  PlatformType,
  Snowflake,
  Star,
  WorldState,
} from "./types";

export const WORLD_W = 420;
export const GRAVITY = 1380;
export const JUMP_VY = -645;
export const BOOST_VY = -1020;
export const MOVE_SPEED = 360;
export const PIXELS_PER_METER = 18;

export const MOVING_UNLOCK_M = 80;
export const BREAKABLE_UNLOCK_M = 180;

export type Rng = () => number;

export const EMPTY_ELF_JUMP_SCORES: ElfJumpScores = {
  best: 0,
  totalJumps: 0,
  top: [],
};

export function loadElfJumpScores(): ElfJumpScores {
  const parsed = readJsonStorage<Partial<ElfJumpScores>>(
    STORAGE_KEYS.elfJump,
    EMPTY_ELF_JUMP_SCORES
  );
  return {
    best: Number(parsed.best) || 0,
    totalJumps: Number(parsed.totalJumps) || 0,
    top: Array.isArray(parsed.top)
      ? parsed.top
          .map((item) => ({
            score: Number(item?.score) || 0,
            date: String(item?.date ?? ""),
          }))
          .filter((item) => Number.isFinite(item.score) && item.score > 0)
      : [],
  };
}

export function saveElfJumpScores(scores: ElfJumpScores): void {
  writeJsonStorage(STORAGE_KEYS.elfJump, scores);
}

export function resetElfJumpScores(): ElfJumpScores {
  const empty: ElfJumpScores = { best: 0, totalJumps: 0, top: [] };
  saveElfJumpScores(empty);
  return empty;
}

export function recordRunScore(
  current: ElfJumpScores,
  score: number,
  runJumps: number,
  dateStr?: string
): ElfJumpScores {
  const nextTop = [...current.top];
  if (score > 0) {
    const date =
      dateStr ??
      new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" });
    nextTop.push({ score, date });
    nextTop.sort((a, b) => b.score - a.score);
  }

  return {
    best: Math.max(current.best, score),
    totalJumps: current.totalJumps + runJumps,
    top: nextTop.slice(0, 5),
  };
}

export function computeViewport(width: number, height: number): {
  width: number;
  height: number;
  colScale: number;
  colOffX: number;
  viewH: number;
} {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const targetDisplayW = Math.min(safeW, Math.max(360, safeH * 0.66));
  const colScale = targetDisplayW / WORLD_W;
  const colOffX = (safeW - WORLD_W * colScale) / 2;
  const viewH = safeH / colScale;
  return { width: safeW, height: safeH, colScale, colOffX, viewH };
}

function createScenery(rng: Rng): { stars: Star[]; snowflakes: Snowflake[] } {
  const stars: Star[] = Array.from({ length: 55 }, () => ({
    x: rng() * WORLD_W,
    y: rng(),
    r: 0.8 + rng() * 1.6,
    phase: rng() * Math.PI * 2,
  }));

  const snowflakes: Snowflake[] = Array.from({ length: 48 }, () => ({
    x: rng() * WORLD_W,
    y: rng() * 700,
    r: 1.2 + rng() * 2,
    vy: 25 + rng() * 40,
    vx: -8 - rng() * 14,
  }));

  return { stars, snowflakes };
}

export function createPlatform(
  y: number,
  startY: number,
  forceType: PlatformType | null = null,
  prevType: PlatformType = "static",
  rng: Rng = Math.random
): Platform {
  const heightM = Math.max(0, Math.floor((startY - y) / PIXELS_PER_METER));
  const w = Math.max(60, 76 - Math.min(14, heightM * 0.02));
  const x = 14 + rng() * (WORLD_W - w - 28);

  let type: PlatformType = forceType || "static";
  if (!forceType) {
    const r = rng();
    // Never spawn two breakable canes in a row so every climb path stays reachable
    const breakChance =
      prevType !== "breakable" && heightM >= BREAKABLE_UNLOCK_M
        ? Math.min(0.28, 0.14 + (heightM - BREAKABLE_UNLOCK_M) * 0.0006)
        : 0;
    const moveChance =
      heightM >= MOVING_UNLOCK_M
        ? Math.min(0.36, 0.16 + (heightM - MOVING_UNLOCK_M) * 0.0007)
        : 0;
    if (r < breakChance) type = "breakable";
    else if (r < breakChance + moveChance) type = "moving";
  }

  const dir = rng() < 0.5 ? 1 : -1;
  const speed =
    type === "moving"
      ? (65 + rng() * 50 + Math.min(55, heightM * 0.1)) * dir
      : 0;
  const hasSpring = type === "static" && heightM > 20 && rng() < 0.11;

  return {
    x,
    y,
    w,
    h: 14,
    type,
    vx: speed,
    hasSpring,
    broken: false,
    springPop: 0,
  };
}

function buildInitialPlatforms(
  startY: number,
  viewH: number,
  rng: Rng
): { platforms: Platform[]; highestPlatY: number } {
  const platforms: Platform[] = [
    {
      x: WORLD_W / 2 - 48,
      y: startY,
      w: 96,
      h: 14,
      type: "static",
      vx: 0,
      hasSpring: false,
      broken: false,
      springPop: 0,
    },
  ];

  let curY = startY - 62;
  let prevType: PlatformType = "static";
  while (curY > -viewH) {
    const plat = createPlatform(
      curY,
      startY,
      curY > startY - 240 ? "static" : null,
      prevType,
      rng
    );
    platforms.push(plat);
    prevType = plat.type;
    curY -= 56 + rng() * 28;
  }

  return { platforms, highestPlatY: curY };
}

export function createWorld(
  width: number,
  height: number,
  rng: Rng = Math.random
): WorldState {
  const vp = computeViewport(width, height);
  const startY = vp.viewH - 90;
  const { stars, snowflakes } = createScenery(rng);
  const { platforms, highestPlatY } = buildInitialPlatforms(startY, vp.viewH, rng);

  return {
    ...vp,
    state: "PLAYING",
    hasMoved: false,
    score: 0,
    runJumps: 0,
    cameraY: 0,
    startY,
    highestPlatY,
    animTime: 0,
    elf: {
      x: WORLD_W / 2,
      y: startY - 36,
      vx: 0,
      vy: JUMP_VY,
      facing: 1,
      squash: 0,
    },
    platforms,
    brokenHalves: [],
    particles: [],
    popups: [],
    stars,
    snowflakes,
  };
}

export function resetWorld(world: WorldState, rng: Rng = Math.random): void {
  const startY = world.viewH - 90;
  const { platforms, highestPlatY } = buildInitialPlatforms(startY, world.viewH, rng);

  world.state = "PLAYING";
  world.hasMoved = false;
  world.score = 0;
  world.runJumps = 0;
  world.cameraY = 0;
  world.startY = startY;
  world.highestPlatY = highestPlatY;
  world.elf.x = WORLD_W / 2;
  world.elf.y = startY - 36;
  world.elf.vx = 0;
  world.elf.vy = JUMP_VY;
  world.elf.facing = 1;
  world.elf.squash = 0;
  world.platforms = platforms;
  world.brokenHalves = [];
  world.particles = [];
  world.popups = [];
}

export function resizeWorld(world: WorldState, width: number, height: number): void {
  const vp = computeViewport(width, height);
  world.width = vp.width;
  world.height = vp.height;
  world.colScale = vp.colScale;
  world.colOffX = vp.colOffX;
  world.viewH = vp.viewH;
}

function spawnSparkles(
  world: WorldState,
  x: number,
  y: number,
  count: number,
  colors: string[],
  rng: Rng
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 40 + rng() * 140;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 30,
      r: 2 + rng() * 2.8,
      life: 0.35 + rng() * 0.3,
      maxLife: 0.65,
      color: colors[i % colors.length],
    });
  }
}

export function stepWorld(
  world: WorldState,
  dt: number,
  input: InputState,
  rng: Rng = Math.random
): EngineEvent[] {
  const events: EngineEvent[] = [];
  world.animTime += dt;

  for (const f of world.snowflakes) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y > world.viewH + 10) {
      f.y = -6;
      f.x = rng() * WORLD_W;
    }
    if (f.x < -6) f.x = WORLD_W + 6;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.vy += GRAVITY * 0.35 * dt;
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

  for (let i = world.brokenHalves.length - 1; i >= 0; i--) {
    const h = world.brokenHalves[i];
    h.vy += GRAVITY * 0.75 * dt;
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.rot += h.vrot * dt;
    h.life -= dt;
    if (h.life <= 0) world.brokenHalves.splice(i, 1);
  }

  for (const p of world.platforms) {
    if (p.type === "moving" && !p.broken) {
      p.x += p.vx * dt;
      if (p.x < 10) {
        p.x = 10;
        p.vx = Math.abs(p.vx);
      } else if (p.x + p.w > WORLD_W - 10) {
        p.x = WORLD_W - 10 - p.w;
        p.vx = -Math.abs(p.vx);
      }
    }
    if (p.springPop > 0) p.springPop = Math.max(0, p.springPop - dt * 4);
  }

  if (world.state !== "PLAYING") return events;

  // Horizontal movement
  let inputDir = 0;
  if (input.left) inputDir -= 1;
  if (input.right) inputDir += 1;
  if (inputDir === 0) inputDir = input.pointerDir;

  const targetVx = inputDir * MOVE_SPEED;
  world.elf.vx += (targetVx - world.elf.vx) * Math.min(1, dt * 14);
  if (Math.abs(inputDir) > 0) {
    world.elf.facing = inputDir;
  }

  const prevBottom = world.elf.y + 18;
  world.elf.vy += GRAVITY * dt;
  world.elf.x += world.elf.vx * dt;
  world.elf.y += world.elf.vy * dt;
  if (world.elf.squash > 0) {
    world.elf.squash = Math.max(0, world.elf.squash - dt * 6);
  }

  // Horizontal screen wrap
  if (world.elf.x < -16) world.elf.x = WORLD_W + 16;
  if (world.elf.x > WORLD_W + 16) world.elf.x = -16;

  // Check landing on candy-cane platforms while falling
  if (world.elf.vy > 0) {
    const newBottom = world.elf.y + 18;
    for (const p of world.platforms) {
      if (p.broken) continue;
      const withinX = world.elf.x + 12 > p.x && world.elf.x - 12 < p.x + p.w;
      if (withinX && prevBottom <= p.y + 8 && newBottom >= p.y) {
        world.elf.y = p.y - 18;
        world.elf.squash = 1;
        world.runJumps += 1;

        if (p.hasSpring) {
          world.elf.vy = BOOST_VY;
          p.springPop = 1;
          events.push("boost");
          spawnSparkles(
            world,
            world.elf.x,
            p.y,
            16,
            ["#fbbf24", "#4ade80", "#ffffff", "#ef4444"],
            rng
          );
          world.popups.push({
            x: world.elf.x,
            y: p.y - 20,
            vy: -55,
            text: "⭐ SUPER BOUNCE!",
            life: 0.85,
            maxLife: 0.85,
          });
        } else {
          world.elf.vy = JUMP_VY;
          if (p.type === "breakable") {
            p.broken = true;
            events.push("snap");
            spawnSparkles(
              world,
              p.x + p.w * 0.5,
              p.y,
              10,
              ["#f472b6", "#ffffff", "#bae6fd"],
              rng
            );
            world.brokenHalves.push(
              {
                x: p.x + p.w * 0.25,
                y: p.y,
                w: p.w * 0.48,
                h: p.h,
                vx: -55,
                vy: 40,
                rot: 0,
                vrot: -4.2,
                life: 0.9,
              },
              {
                x: p.x + p.w * 0.75,
                y: p.y,
                w: p.w * 0.48,
                h: p.h,
                vx: 55,
                vy: 40,
                rot: 0,
                vrot: 4.2,
                life: 0.9,
              }
            );
          } else {
            events.push("bounce");
            spawnSparkles(world, world.elf.x, p.y, 5, ["#ffffff", "#bae6fd"], rng);
          }
        }
        break;
      }
    }
  }

  // Camera follows elf upward only
  const targetCamY = world.elf.y - world.viewH * 0.44;
  if (targetCamY < world.cameraY) {
    world.cameraY = targetCamY;
  }

  // Update height score
  const curHeight = Math.max(0, Math.floor((world.startY - world.elf.y) / PIXELS_PER_METER));
  if (curHeight > world.score) {
    const prevScore = world.score;
    world.score = curHeight;
    if (prevScore < MOVING_UNLOCK_M && world.score >= MOVING_UNLOCK_M) {
      world.popups.push({
        x: WORLD_W / 2,
        y: world.cameraY + 120,
        vy: -30,
        text: "🍬 MOVING CANES!",
        life: 1.4,
        maxLife: 1.4,
      });
    } else if (prevScore < BREAKABLE_UNLOCK_M && world.score >= BREAKABLE_UNLOCK_M) {
      world.popups.push({
        x: WORLD_W / 2,
        y: world.cameraY + 120,
        vy: -30,
        text: "❄️ CRACKED CANES!",
        life: 1.4,
        maxLife: 1.4,
      });
    }
  }

  // Spawn new candy canes ahead of camera (max gap <= 108px)
  const diff = Math.min(1, world.score / 450);
  while (world.highestPlatY > world.cameraY - world.viewH * 0.7) {
    const prevPlat = world.platforms[world.platforms.length - 1];
    const prevType = prevPlat ? prevPlat.type : "static";
    const maxStep = Math.min(108, 82 + diff * 26);
    const minStep = 56 + diff * 14;
    const gap = minStep + rng() * Math.max(12, maxStep - minStep);
    world.highestPlatY -= gap;
    world.platforms.push(
      createPlatform(world.highestPlatY, world.startY, null, prevType, rng)
    );
  }

  // Prune platforms below screen
  const cullY = world.cameraY + world.viewH + 60;
  for (let i = world.platforms.length - 1; i >= 0; i--) {
    if (world.platforms[i].y > cullY) world.platforms.splice(i, 1);
  }

  // Fall below screen -> Game Over
  if (world.elf.y - world.cameraY > world.viewH + 40) {
    world.state = "DEAD";
    events.push("fall");
  }

  return events;
}
