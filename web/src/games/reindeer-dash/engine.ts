import type { ReindeerDashScores } from "../../shared/storage";
import type {
  DeathInfo,
  Direction,
  Floe,
  Lane,
  ReindeerEvent,
  ReindeerWorld,
  Snowflake,
  Vehicle,
  VehicleStyle,
} from "./types";

export const COLS = 11;
export const CENTER_COL = 5;

export type Rng = () => number;

export function computeTileSize(width: number, height: number): number {
  return Math.max(34, Math.min(58, Math.floor(Math.min(width / COLS, height / 13))));
}

export function worldToScreen(
  world: Pick<ReindeerWorld, "width" | "height" | "tileSize" | "cameraRow">,
  col: number,
  row: number
): { x: number; y: number } {
  const boardW = COLS * world.tileSize;
  const offsetX = (world.width - boardW) / 2;
  const x = offsetX + (col + 0.5) * world.tileSize;
  const baseScreenY = world.height * 0.72;
  const y = baseScreenY - (row - world.cameraRow) * world.tileSize;
  return { x, y };
}

function generateLane(lanes: Map<number, Lane>, row: number, rng: Rng): void {
  if (lanes.has(row)) return;

  if (row <= 1) {
    const obstacles = new Set<number>();
    if (row < 0) {
      for (let c = 0; c < COLS; c++) {
        if (c !== CENTER_COL && rng() < 0.5) obstacles.add(c);
      }
    }
    lanes.set(row, { row, type: "snow", obstacles, bellCol: null });
    return;
  }

  const difficulty = Math.min(1, row / 65);
  const prev = lanes.get(row - 1);
  const r = rng();

  let type: Lane["type"] = "snow";
  if (r < 0.36) type = "road";
  else if (r < 0.64) type = "river";
  else if (r < 0.76 && (!prev || prev.type !== "rail")) type = "rail";

  if (type === "river" && prev && prev.type === "river" && lanes.get(row - 2)?.type === "river") {
    type = "snow";
  }

  const bellCol = rng() < 0.18 ? 1 + Math.floor(rng() * (COLS - 2)) : null;

  if (type === "snow") {
    const obstacles = new Set<number>();
    for (let c = 0; c < COLS; c++) {
      if (rng() < 0.22 && c !== bellCol) obstacles.add(c);
    }
    obstacles.delete(Math.floor(rng() * COLS));
    obstacles.delete(CENTER_COL);
    lanes.set(row, { row, type: "snow", obstacles, bellCol });
  } else if (type === "road") {
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const speed = (1.6 + rng() * 1.9 + difficulty * 1.4) * dir;
    const spacing = 4.2 + rng() * 2.4;
    const count = Math.ceil((COLS + 6) / spacing);
    const vehicles: Vehicle[] = [];
    const styles: readonly VehicleStyle[] = ["sleigh", "truck", "plow"];
    const vStyle = styles[Math.floor(rng() * styles.length)];
    const len = vStyle === "truck" ? 2.0 : 1.35;
    for (let i = 0; i < count; i++) {
      vehicles.push({
        x: i * spacing + rng() * 0.9 - 2,
        len,
        style: vStyle,
      });
    }
    lanes.set(row, { row, type: "road", dir, speed, vehicles, bellCol });
  } else if (type === "river") {
    const dir: 1 | -1 = prev && prev.type === "river" ? (-prev.dir as 1 | -1) : rng() < 0.5 ? 1 : -1;
    const speed = (1.1 + rng() * 1.15 + difficulty * 0.7) * dir;
    const len = rng() < 0.5 ? 2.4 : 3.0;
    const spacing = len + 1.9 + rng() * 1.4;
    const count = Math.ceil((COLS + 6) / spacing);
    const floes: Floe[] = [];
    for (let i = 0; i < count; i++) {
      floes.push({ x: i * spacing - 2, len });
    }
    lanes.set(row, { row, type: "river", dir, speed, floes, bellCol: null });
  } else {
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    const interval = Math.max(3.4, 6.2 - difficulty * 1.6) + rng() * 2.5;
    lanes.set(row, {
      row,
      type: "rail",
      dir,
      interval,
      timer: rng() * interval,
      warning: false,
      trainX: dir === 1 ? -14 : COLS + 14,
      trainActive: false,
      bellCol,
    });
  }
}

export function ensureLanesAround(
  world: ReindeerWorld,
  centerRow: number,
  rng: Rng = Math.random
): void {
  const target = centerRow + 22;
  while (world.maxRowGenerated < target) {
    world.maxRowGenerated += 1;
    generateLane(world.lanes, world.maxRowGenerated, rng);
  }
  for (const k of world.lanes.keys()) {
    if (k < centerRow - 10) world.lanes.delete(k);
  }
}

function createSnowflakes(width: number, height: number, rng: Rng): Snowflake[] {
  return Array.from({ length: 55 }, () => ({
    x: rng() * width,
    y: rng() * height,
    r: 1.2 + rng() * 2,
    vy: 20 + rng() * 35,
    vx: -6 - rng() * 14,
  }));
}

export function createReindeerWorld(
  width: number,
  height: number,
  rng: Rng = Math.random
): ReindeerWorld {
  const world: ReindeerWorld = {
    width,
    height,
    tileSize: computeTileSize(width, height),
    phase: "READY",
    score: 0,
    runBells: 0,
    cameraRow: 0,
    maxRowGenerated: -5,
    lanes: new Map(),
    player: {
      col: CENTER_COL,
      row: 0,
      fromCol: CENTER_COL,
      fromRow: 0,
      toCol: CENTER_COL,
      toRow: 0,
      hopT: 1,
      facing: "up",
    },
    particles: [],
    snowflakes: createSnowflakes(width, height, rng),
    animTime: 0,
  };
  ensureLanesAround(world, 0, rng);
  return world;
}

export function resizeReindeerWorld(
  world: ReindeerWorld,
  width: number,
  height: number,
  rng: Rng = Math.random
): void {
  world.width = width;
  world.height = height;
  world.tileSize = computeTileSize(width, height);
  if (world.snowflakes.length === 0) {
    world.snowflakes = createSnowflakes(width, height, rng);
  }
}

export function resetReindeerWorld(world: ReindeerWorld, rng: Rng = Math.random): void {
  world.lanes.clear();
  world.maxRowGenerated = -5;
  world.score = 0;
  world.runBells = 0;
  world.cameraRow = 0;
  world.particles = [];
  world.phase = "READY";
  world.player = {
    col: CENTER_COL,
    row: 0,
    fromCol: CENTER_COL,
    fromRow: 0,
    toCol: CENTER_COL,
    toRow: 0,
    hopT: 1,
    facing: "up",
  };
  ensureLanesAround(world, 0, rng);
}

function spawnBurst(
  world: ReindeerWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  rng: Rng
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 40 + rng() * 140;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      r: 2.5 + rng() * 3,
      life: 0.45 + rng() * 0.25,
      maxLife: 0.7,
      color,
    });
  }
}

export function tryMovePlayer(
  world: ReindeerWorld,
  dir: Direction,
  rng: Rng = Math.random
): boolean {
  if (world.phase === "DEAD") return false;
  if (world.player.hopT < 0.82) return false;

  if (world.phase === "READY") {
    world.phase = "PLAYING";
  }

  let dCol = 0;
  let dRow = 0;
  if (dir === "up") dRow = 1;
  else if (dir === "down") dRow = -1;
  else if (dir === "left") dCol = -1;
  else if (dir === "right") dCol = 1;

  const targetRow = world.player.row + dRow;
  if (targetRow < Math.floor(world.cameraRow) - 4) return false;

  ensureLanesAround(world, targetRow, rng);
  const lane = world.lanes.get(targetRow);

  const targetCol =
    lane && lane.type === "river"
      ? Math.max(0, Math.min(COLS - 1, world.player.col + dCol))
      : Math.round(world.player.col) + dCol;

  if (targetCol < 0 || targetCol >= COLS) return false;
  if (lane && lane.type === "snow" && lane.obstacles.has(targetCol)) {
    return false;
  }

  world.player.facing = dir;
  world.player.fromCol = world.player.col;
  world.player.fromRow = world.player.row;
  world.player.toCol = targetCol;
  world.player.toRow = targetRow;
  world.player.hopT = 0;
  return true;
}

function triggerDeath(
  world: ReindeerWorld,
  reason: string,
  isWater: boolean,
  events: ReindeerEvent[],
  rng: Rng
): { events: ReindeerEvent[]; death: DeathInfo } {
  world.phase = "DEAD";
  const pos = worldToScreen(world, world.player.col, world.player.row);
  spawnBurst(world, pos.x, pos.y, 22, isWater ? "#38bdf8" : "#ffffff", rng);
  events.push(isWater ? "splash" : "crash");
  return { events, death: { reason, isWater } };
}

export function stepReindeerWorld(
  world: ReindeerWorld,
  dt: number,
  rng: Rng = Math.random
): { events: ReindeerEvent[]; death?: DeathInfo } {
  const events: ReindeerEvent[] = [];
  world.animTime += dt;

  for (const f of world.snowflakes) {
    f.y += f.vy * dt;
    f.x += f.vx * dt;
    if (f.y > world.height) {
      f.y = -4;
      f.x = rng() * world.width;
    }
    if (f.x < -4) f.x = world.width + 4;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (const lane of world.lanes.values()) {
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
        if (Math.abs(lane.row - world.player.row) <= 7 && world.phase === "PLAYING") {
          events.push("trainBell");
        }
      }
      if (!lane.trainActive && lane.timer <= 0) {
        lane.trainActive = true;
        lane.trainX = lane.dir === 1 ? -12 : COLS + 2;
      }
      if (lane.trainActive) {
        lane.trainX += lane.dir * 22 * dt;
        if (
          (lane.dir === 1 && lane.trainX > COLS + 4) ||
          (lane.dir === -1 && lane.trainX < -14)
        ) {
          lane.trainActive = false;
          lane.warning = false;
          lane.timer = lane.interval;
        }
      }
    }
  }

  if (world.phase !== "PLAYING") return { events };

  if (world.player.hopT < 1) {
    world.player.hopT = Math.min(1, world.player.hopT + dt * 9.5);
    world.player.col =
      world.player.fromCol + (world.player.toCol - world.player.fromCol) * world.player.hopT;
    world.player.row =
      world.player.fromRow + (world.player.toRow - world.player.fromRow) * world.player.hopT;
    if (world.player.hopT >= 1) {
      world.player.row = world.player.toRow;
      world.player.col = world.player.toCol;
      if (world.player.row > world.score) {
        world.score = world.player.row;
      }
    }
  }

  const autoSpeed = 0.62 + Math.min(0.9, world.score * 0.008);
  world.cameraRow += autoSpeed * dt;
  if (world.player.row - world.cameraRow > 2.2) {
    world.cameraRow += (world.player.row - world.cameraRow - 2.2) * Math.min(1, dt * 6);
  }

  if (world.player.row < world.cameraRow - 4.3) {
    return triggerDeath(world, "🌨️ CAUGHT BY THE BLIZZARD!", false, events, rng);
  }

  if (world.player.hopT >= 1) {
    const lane = world.lanes.get(world.player.row);
    if (!lane) return { events };

    if (lane.bellCol !== null && Math.abs(world.player.col - lane.bellCol) < 0.55) {
      lane.bellCol = null;
      world.runBells += 1;
      events.push("bell");
      const pos = worldToScreen(world, world.player.col, world.player.row);
      spawnBurst(world, pos.x, pos.y, 10, "#fbbf24", rng);
    }

    const playerCenter = world.player.col + 0.5;

    if (lane.type === "road") {
      for (const v of lane.vehicles) {
        if (playerCenter + 0.24 > v.x + 0.08 && playerCenter - 0.24 < v.x + v.len - 0.08) {
          return triggerDeath(world, "🛷 HIT BY A SLEIGH!", false, events, rng);
        }
      }
    } else if (lane.type === "river") {
      let onFloe = false;
      for (const f of lane.floes) {
        if (playerCenter > f.x - 0.28 && playerCenter < f.x + f.len + 0.28) {
          onFloe = true;
          world.player.col += lane.speed * dt;
          break;
        }
      }
      if (!onFloe) {
        return triggerDeath(world, "🧊 FELL IN THE ICY RIVER!", true, events, rng);
      }
      const updatedCenter = world.player.col + 0.5;
      if (updatedCenter < 0.1 || updatedCenter > COLS - 0.1) {
        return triggerDeath(world, "🧊 DRIFTED OFF THE MAP!", true, events, rng);
      }
    } else if (lane.type === "rail" && lane.trainActive) {
      if (
        playerCenter + 0.24 > lane.trainX + 0.1 &&
        playerCenter - 0.24 < lane.trainX + 10 - 0.1
      ) {
        return triggerDeath(world, "🚂 HIT BY THE POLAR EXPRESS!", false, events, rng);
      }
    }
  }

  return { events };
}

export function recordReindeerRun(
  currentScores: ReindeerDashScores,
  score: number,
  runBells: number,
  dateLabel = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })
): ReindeerDashScores {
  const next: ReindeerDashScores = {
    best: Math.max(currentScores.best, score),
    totalBells: currentScores.totalBells + runBells,
    top: [...currentScores.top],
  };
  if (score > 0) {
    next.top.push({ score, bells: runBells, date: dateLabel });
    next.top.sort((a, b) => b.score - a.score);
    next.top = next.top.slice(0, 5);
  }
  return next;
}
