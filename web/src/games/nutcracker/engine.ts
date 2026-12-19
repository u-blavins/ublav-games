import type {
  BaubleStyle,
  Block,
  BlockMaterial,
  Nutcracker,
  NutcrackerEvent,
  NutcrackerScores,
  Snowflake,
  Star,
  WorldState,
} from "./types";

export const WORLD_W = 1000;
export const WORLD_H = 540;
export const GROUND_Y = 472;
export const SLING_X = 165;
export const SLING_Y = 365;
export const MAX_PULL = 112;
export const LAUNCH_POWER = 8.4;
export const GRAVITY = 880;
export const BAUBLE_R = 15;
export const AMMO_PER_LEVEL = 3;

export const BAUBLE_STYLES: BaubleStyle[] = [
  { main: "#ef4444", hi: "#fca5a5", dark: "#991b1b" }, // Crimson
  { main: "#f59e0b", hi: "#fde68a", dark: "#b45309" }, // Gold
  { main: "#38bdf8", hi: "#bae6fd", dark: "#0369a1" }, // Frost Blue
];

const COAT_PALETTE = ["#dc2626", "#1d4ed8", "#15803d", "#7c3aed"];

export const EMPTY_NUTCRACKER_SCORES: NutcrackerScores = {
  bestLevel: 1,
  totalToppled: 0,
  top: [],
};

export function targetCountForLevel(lv: number): number {
  if (lv === 1) return 3;
  if (lv === 2) return 5;
  return Math.min(12, 5 + (lv - 2));
}

function createStars(rng: () => number): Star[] {
  return Array.from({ length: 55 }, () => ({
    x: rng() * WORLD_W,
    y: rng() * (GROUND_Y * 0.65),
    r: 0.9 + rng() * 1.6,
    phase: rng() * Math.PI * 2,
  }));
}

function createSnowflakes(rng: () => number): Snowflake[] {
  return Array.from({ length: 55 }, () => ({
    x: rng() * WORLD_W,
    y: rng() * WORLD_H,
    r: 1.3 + rng() * 2.2,
    vy: 20 + rng() * 35,
    vx: -10 - rng() * 18,
  }));
}

function makeBlock(x: number, y: number, w: number, h: number, material: BlockMaterial = "wood"): Block {
  return {
    x,
    y,
    w,
    h,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    material,
    static: material === "stone",
    hp: material === "stone" ? Infinity : material === "ice" ? 45 : 75,
    broken: false,
  };
}

function makeNutcracker(x: number, y: number, index: number, coatColor?: string): Nutcracker {
  return {
    x,
    y,
    w: 28,
    h: 52,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    coat: coatColor || COAT_PALETTE[index % COAT_PALETTE.length],
    knocked: false,
    fade: 1,
  };
}

export function buildLevel(world: WorldState, lv: number): void {
  const blocks: Block[] = [];
  const nutcrackers: Nutcracker[] = [];

  const addBlock = (x: number, y: number, w: number, h: number, material: BlockMaterial = "wood") => {
    blocks.push(makeBlock(x, y, w, h, material));
  };

  const addNutcracker = (x: number, y: number, coatColor?: string) => {
    nutcrackers.push(makeNutcracker(x, y, nutcrackers.length, coatColor));
  };

  world.level = lv;
  world.blocks = blocks;
  world.nutcrackers = nutcrackers;
  world.particles = [];
  world.popups = [];
  world.activeBauble = null;
  world.ammoLeft = AMMO_PER_LEVEL;
  world.phase = "AIM";
  world.settleTimer = 0;
  world.dragging = false;
  world.pullX = SLING_X;
  world.pullY = SLING_Y;

  const baseX = 635;
  const gY = GROUND_Y;
  const targetN = targetCountForLevel(lv);

  if (lv === 1) {
    addBlock(baseX - 68, gY - 36, 18, 72, "wood");
    addBlock(baseX + 68, gY - 36, 18, 72, "wood");
    addBlock(baseX, gY - 80, 176, 16, "wood");
    addNutcracker(baseX - 28, gY - 26, "#dc2626");
    addNutcracker(baseX + 28, gY - 26, "#1d4ed8");
    addNutcracker(baseX, gY - 114, "#15803d");
  } else if (lv === 2) {
    addBlock(515, gY - 36, 18, 72, "wood");
    addBlock(625, gY - 36, 18, 72, "wood");
    addBlock(570, gY - 80, 142, 16, "wood");
    addNutcracker(548, gY - 26, "#dc2626");
    addNutcracker(592, gY - 26, "#1d4ed8");
    addNutcracker(570, gY - 114, "#15803d");

    addBlock(795, gY - 110, 150, 22, "stone");
    addBlock(795, gY - 50, 32, 100, "stone");
    addNutcracker(760, gY - 147, "#7c3aed");
    addNutcracker(830, gY - 147, "#dc2626");
  } else if (lv === 3) {
    addBlock(485, gY - 58, 22, 116, "stone");
    addBlock(595, gY - 36, 16, 72, "ice");
    addBlock(685, gY - 36, 16, 72, "wood");
    addBlock(640, gY - 80, 128, 16, "wood");
    addNutcracker(545, gY - 26, "#dc2626");
    addNutcracker(640, gY - 26, "#1d4ed8");
    addNutcracker(640, gY - 114, "#15803d");

    addBlock(830, gY - 185, 168, 22, "stone");
    addBlock(830, gY - 92, 28, 165, "stone");
    addNutcracker(785, gY - 222, "#7c3aed");
    addNutcracker(830, gY - 222, "#dc2626");
    addNutcracker(875, gY - 222, "#1d4ed8");
  } else if (lv === 4) {
    addBlock(590, gY - 102, 156, 22, "stone");
    addBlock(658, gY - 46, 22, 92, "stone");
    addNutcracker(555, gY - 26, "#dc2626");
    addNutcracker(610, gY - 26, "#1d4ed8");

    addBlock(545, gY - 148, 16, 68, "ice");
    addBlock(635, gY - 148, 16, 68, "ice");
    addBlock(590, gY - 190, 122, 16, "wood");
    addNutcracker(590, gY - 139, "#15803d");
    addNutcracker(590, gY - 224, "#7c3aed");

    addBlock(825, gY - 140, 150, 22, "stone");
    addBlock(825, gY - 64, 28, 128, "stone");
    addNutcracker(780, gY - 177, "#dc2626");
    addNutcracker(825, gY - 177, "#1d4ed8");
    addNutcracker(870, gY - 177, "#15803d");
  } else {
    let placed = 0;
    const shift = ((lv - 5) % 3) * 18;

    const shieldH = lv % 2 === 1 ? 128 : 96;
    addBlock(455 + shift, gY - shieldH / 2, 22, shieldH, "stone");

    const midX = 605 + shift * 0.5;
    const midY = gY - (lv % 2 === 0 ? 112 : 96);
    addBlock(midX, midY, 154, 22, "stone");
    addBlock(midX + 64, gY - (gY - midY) / 2, 22, gY - midY - 11, "stone");

    if (placed < targetN) {
      addNutcracker(midX - 24, gY - 26);
      placed++;
    }
    if (placed < targetN) {
      addNutcracker(midX + 18, gY - 26);
      placed++;
    }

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

    const rearX = 830;
    const rearY = gY - (165 + ((lv - 5) % 3) * 24);
    addBlock(rearX, rearY, 178, 22, "stone");
    addBlock(rearX, gY - (gY - rearY) / 2, 28, gY - rearY - 11, "stone");

    if (placed < targetN) {
      addNutcracker(rearX - 54, gY - 26);
      placed++;
    }

    const rearLeft = targetN - placed;
    const onLedge = Math.min(4, rearLeft);
    for (let i = 0; i < onLedge; i++) {
      const nx = rearX - ((onLedge - 1) * 42) / 2 + i * 42;
      addNutcracker(nx, rearY - 37);
      placed++;
    }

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

  world.totalLevelNutcrackers = nutcrackers.length;
}

export function createWorld(initialLevel = 1, rng: () => number = Math.random): WorldState {
  const world: WorldState = {
    level: Math.max(1, initialLevel),
    ammoLeft: AMMO_PER_LEVEL,
    runToppled: 0,
    totalLevelNutcrackers: 3,
    phase: "AIM",
    settleTimer: 0,
    dragging: false,
    pullX: SLING_X,
    pullY: SLING_Y,
    animTime: 0,
    shakeTime: 0,
    activeBauble: null,
    blocks: [],
    nutcrackers: [],
    particles: [],
    popups: [],
    stars: createStars(rng),
    snowflakes: createSnowflakes(rng),
  };
  buildLevel(world, world.level);
  return world;
}

export function standingCount(world: WorldState): number {
  return world.nutcrackers.filter((n) => !n.knocked).length;
}

export function updatePull(world: WorldState, wx: number, wy: number): void {
  let dx = wx - SLING_X;
  let dy = wy - SLING_Y;
  const d = Math.hypot(dx, dy);
  if (d > MAX_PULL) {
    dx = (dx / d) * MAX_PULL;
    dy = (dy / d) * MAX_PULL;
  }
  world.pullX = SLING_X + dx;
  world.pullY = Math.min(GROUND_Y - 22, SLING_Y + dy);
}

export function releaseSlingshot(world: WorldState): NutcrackerEvent[] {
  if (!world.dragging) return [];
  world.dragging = false;

  const dx = SLING_X - world.pullX;
  const dy = SLING_Y - world.pullY;
  const dist = Math.hypot(dx, dy);
  if (dist < 16 || world.phase !== "AIM" || world.ammoLeft <= 0) {
    world.pullX = SLING_X;
    world.pullY = SLING_Y;
    return [];
  }

  const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - world.ammoLeft) % BAUBLE_STYLES.length];
  world.ammoLeft -= 1;
  world.activeBauble = {
    x: world.pullX,
    y: world.pullY,
    vx: dx * LAUNCH_POWER,
    vy: dy * LAUNCH_POWER,
    rot: 0,
    spin: 5,
    style,
    trail: [],
    hitCount: 0,
  };
  world.pullX = SLING_X;
  world.pullY = SLING_Y;
  world.phase = "FLYING";
  world.settleTimer = 0;
  return ["launch"];
}

export function skipSettleWait(world: WorldState): void {
  if ((world.phase === "FLYING" || world.phase === "SETTLING") && world.settleTimer > 0.7) {
    world.settleTimer = 99;
  }
}

function spawnBurst(
  world: WorldState,
  x: number,
  y: number,
  count: number,
  colors: string[] = ["#fbbf24", "#ffffff", "#ef4444"],
  rng: () => number = Math.random
): void {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = 55 + rng() * 190;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 45,
      r: 2 + rng() * 3.5,
      life: 0.4 + rng() * 0.35,
      maxLife: 0.75,
      color: colors[i % colors.length],
    });
  }
}

function knockNutcracker(
  world: WorldState,
  n: Nutcracker,
  events: NutcrackerEvent[],
  rng: () => number
): void {
  if (n.knocked) return;
  n.knocked = true;
  world.runToppled += 1;
  events.push("crack");
  spawnBurst(world, n.x, n.y, 16, ["#fbbf24", n.coat, "#ffffff", "#4ade80"], rng);
  world.popups.push({
    x: n.x,
    y: n.y - 26,
    vy: -50,
    text: "CRACK! ✨",
    life: 0.85,
    maxLife: 0.85,
  });
}

export function circleRectHit(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  rot = 0
): boolean {
  const dx = cx - rx;
  const dy = cy - ry;
  const cos = Math.cos(-rot);
  const sin = Math.sin(-rot);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;
  const closestX = Math.max(-rw / 2, Math.min(localX, rw / 2));
  const closestY = Math.max(-rh / 2, Math.min(localY, rh / 2));
  const distX = localX - closestX;
  const distY = localY - closestY;
  return distX * distX + distY * distY <= cr * cr;
}

export function stepWorld(
  world: WorldState,
  dt: number,
  rng: () => number = Math.random
): NutcrackerEvent[] {
  const events: NutcrackerEvent[] = [];

  world.animTime += dt;
  if (world.shakeTime > 0) {
    world.shakeTime = Math.max(0, world.shakeTime - dt);
  }

  for (const f of world.snowflakes) {
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (f.y > WORLD_H) {
      f.y = -5;
      f.x = rng() * WORLD_W;
    }
    if (f.x < -5) f.x = WORLD_W + 5;
  }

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

  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      world.popups.splice(i, 1);
      continue;
    }
    pop.y += pop.vy * dt;
  }

  let baubleSupported = false;
  if (world.activeBauble) {
    const b = world.activeBauble;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += b.spin * dt;

    if (
      b.trail.length === 0 ||
      Math.hypot(b.x - b.trail[b.trail.length - 1].x, b.y - b.trail[b.trail.length - 1].y) > 10
    ) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 26) b.trail.shift();
    }

    if (b.y + BAUBLE_R > GROUND_Y) {
      b.y = GROUND_Y - BAUBLE_R;
      if (Math.abs(b.vy) > 95) {
        b.vy = -b.vy * 0.46;
        b.vx *= 0.76;
        b.spin = b.vx * 0.03;
        spawnBurst(world, b.x, GROUND_Y, 6, ["#ffffff"], rng);
      } else {
        b.vy = 0;
        b.vx *= 1 - 2.8 * dt;
        b.spin = b.vx * 0.025;
        baubleSupported = true;
      }
    }

    for (const blk of world.blocks) {
      if (blk.broken) continue;
      if (circleRectHit(b.x, b.y, BAUBLE_R, blk.x, blk.y, blk.w, blk.h, blk.rot)) {
        if (blk.static) {
          const closestX = Math.max(blk.x - blk.w * 0.5, Math.min(b.x, blk.x + blk.w * 0.5));
          const closestY = Math.max(blk.y - blk.h * 0.5, Math.min(b.y, blk.y + blk.h * 0.5));
          const dx = b.x - closestX;
          const dy = b.y - closestY;
          const dist = Math.hypot(dx, dy);
          let nx: number;
          let ny: number;
          let pen: number;
          if (dist > 1e-6) {
            nx = dx / dist;
            ny = dy / dist;
            pen = BAUBLE_R - dist;
          } else {
            const penX = blk.w * 0.5 + BAUBLE_R - Math.abs(b.x - blk.x);
            const penY = blk.h * 0.5 + BAUBLE_R - Math.abs(b.y - blk.y);
            if (penX < penY) {
              nx = b.x < blk.x ? -1 : 1;
              ny = 0;
              pen = penX;
            } else {
              nx = 0;
              ny = b.y < blk.y ? -1 : 1;
              pen = penY;
            }
          }
          b.x += nx * pen;
          b.y += ny * pen;
          const vn = b.vx * nx + b.vy * ny;
          if (ny < -0.7) {
            if (vn < 0 && -vn <= 95) {
              b.vy = 0;
              b.vx *= 1 - 2.8 * dt;
              b.spin = b.vx * 0.025;
              baubleSupported = true;
            } else if (vn < -95) {
              b.vx -= 1.55 * vn * nx;
              b.vy -= 1.55 * vn * ny;
              b.vx *= 0.82;
              b.spin = b.vx * 0.03;
              world.shakeTime = 0.08;
              events.push("hitStone");
              spawnBurst(world, b.x, b.y, 7, ["#cbd5e1", "#ffffff", "#fbbf24"], rng);
            } else if (Math.abs(b.vy) < 10) {
              baubleSupported = true;
            }
          } else if (vn < 0) {
            b.vx -= 1.55 * vn * nx;
            b.vy -= 1.55 * vn * ny;
            b.vx *= 0.85;
            b.vy *= 0.85;
            b.spin = b.vx * 0.03;
            if (-vn > 40) {
              world.shakeTime = 0.08;
              events.push("hitStone");
              spawnBurst(world, b.x, b.y, 7, ["#cbd5e1", "#ffffff", "#fbbf24"], rng);
            }
          }
          continue;
        }

        const speed = Math.hypot(b.vx, b.vy);
        if (speed <= 45) {
          const dx = b.x - blk.x;
          const dy = b.y - blk.y;
          const cos = Math.cos(-blk.rot);
          const sin = Math.sin(-blk.rot);
          const localX = dx * cos - dy * sin;
          const localY = dx * sin + dy * cos;
          const closestX = Math.max(-blk.w * 0.5, Math.min(localX, blk.w * 0.5));
          const closestY = Math.max(-blk.h * 0.5, Math.min(localY, blk.h * 0.5));
          const ldx = localX - closestX;
          const ldy = localY - closestY;
          const dist = Math.hypot(ldx, ldy);
          let lnx: number;
          let lny: number;
          let pen: number;
          if (dist > 1e-6) {
            lnx = ldx / dist;
            lny = ldy / dist;
            pen = BAUBLE_R - dist;
          } else {
            const penX = blk.w * 0.5 + BAUBLE_R - Math.abs(localX);
            const penY = blk.h * 0.5 + BAUBLE_R - Math.abs(localY);
            if (penX < penY) {
              lnx = localX < 0 ? -1 : 1;
              lny = 0;
              pen = penX;
            } else {
              lnx = 0;
              lny = localY < 0 ? -1 : 1;
              pen = penY;
            }
          }
          const rCos = Math.cos(blk.rot);
          const rSin = Math.sin(blk.rot);
          const nx = lnx * rCos - lny * rSin;
          const ny = lnx * rSin + lny * rCos;
          b.x += nx * pen;
          b.y += ny * pen;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= vn * nx;
            b.vy -= vn * ny;
          }
          b.vx *= 1 - 2.8 * dt;
          b.spin = b.vx * 0.025;
          if (ny < -0.7 && Math.abs(b.vy) < 10) {
            baubleSupported = true;
          }
          continue;
        }

        const dmg = speed * 0.16;
        blk.hp -= dmg;
        blk.vx += b.vx * 0.55;
        blk.vy += b.vy * 0.35 - 45;
        blk.vrot += (b.vx > 0 ? 1 : -1) * Math.min(6, speed * 0.008);

        const damp = blk.material === "ice" ? 0.78 : 0.62;
        b.vx *= damp;
        b.vy *= damp;
        b.hitCount += 1;
        world.shakeTime = 0.12;
        events.push("hitWood");
        spawnBurst(
          world,
          b.x,
          b.y,
          9,
          blk.material === "ice" ? ["#bae6fd", "#ffffff"] : ["#d97706", "#fde68a"],
          rng
        );

        if (blk.hp <= 0) {
          blk.broken = true;
          spawnBurst(
            world,
            blk.x,
            blk.y,
            14,
            blk.material === "ice" ? ["#7dd3fc", "#ffffff"] : ["#b45309", "#fcd34d"],
            rng
          );
        }
      }
    }

    for (const n of world.nutcrackers) {
      if (n.knocked) continue;
      if (circleRectHit(b.x, b.y, BAUBLE_R + 3, n.x, n.y, n.w, n.h)) {
        n.vx += b.vx * 0.7 + 90;
        n.vy += b.vy * 0.45 - 120;
        n.vrot += (b.vx >= 0 ? 1 : -1) * 7.5;
        b.vx *= 0.76;
        b.vy *= 0.76;
        world.shakeTime = 0.14;
        knockNutcracker(world, n, events, rng);
      }
    }
  }

  for (const blk of world.blocks) {
    if (blk.broken || blk.static) continue;
    blk.vy += GRAVITY * dt;
    blk.x += blk.vx * dt;
    blk.y += blk.vy * dt;
    blk.rot += blk.vrot * dt;

    const halfW =
      Math.abs(Math.cos(blk.rot)) * blk.w * 0.5 + Math.abs(Math.sin(blk.rot)) * blk.h * 0.5;
    const halfH =
      Math.abs(Math.sin(blk.rot)) * blk.w * 0.5 + Math.abs(Math.cos(blk.rot)) * blk.h * 0.5;
    if (blk.y + halfH >= GROUND_Y) {
      if (blk.vy > 210) {
        blk.hp -= blk.vy * 0.14;
        if (blk.hp <= 0) {
          blk.broken = true;
          spawnBurst(world, blk.x, blk.y, 12, ["#b45309", "#fde68a"], rng);
          continue;
        }
      }
      blk.y = GROUND_Y - halfH;
      blk.vy = 0;
      blk.vx *= 1 - 6 * dt;
      blk.vrot *= 1 - 6 * dt;
    }

    for (const other of world.blocks) {
      if (other === blk || other.broken) continue;
      const otherHalfW =
        Math.abs(Math.cos(other.rot)) * other.w * 0.5 +
        Math.abs(Math.sin(other.rot)) * other.h * 0.5;
      const otherHalfH =
        Math.abs(Math.sin(other.rot)) * other.w * 0.5 +
        Math.abs(Math.cos(other.rot)) * other.h * 0.5;
      const overlapX = Math.abs(blk.x - other.x) < (halfW + otherHalfW) * 0.96;
      if (overlapX && blk.y < other.y && blk.y + halfH >= other.y - otherHalfH && blk.vy >= 0) {
        blk.y = other.y - otherHalfH - halfH;
        blk.vy = 0;
        blk.vx *= 1 - 4 * dt;
      }
    }

    const blkSpeed = Math.hypot(blk.vx, blk.vy);
    if (blkSpeed > 95 || Math.abs(blk.rot) > 0.35) {
      for (const n of world.nutcrackers) {
        if (n.knocked) continue;
        if (
          Math.abs(blk.x - n.x) < (blk.w + n.w) * 0.52 &&
          Math.abs(blk.y - n.y) < (blk.h + n.h) * 0.52
        ) {
          n.vx += blk.vx * 0.65 + (blk.x < n.x ? 70 : -70);
          n.vy -= 95;
          n.vrot += (blk.x < n.x ? 1 : -1) * 6;
          knockNutcracker(world, n, events, rng);
        }
      }
    }
  }

  for (const n of world.nutcrackers) {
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
    if (n.y + halfH >= GROUND_Y) {
      if (n.vy > 195) {
        knockNutcracker(world, n, events, rng);
        continue;
      }
      n.y = GROUND_Y - halfH;
      n.vy = 0;
      n.vx *= 1 - 7 * dt;
    }

    for (const blk of world.blocks) {
      if (blk.broken) continue;
      const overlapX = Math.abs(n.x - blk.x) < (n.w + blk.w) * 0.46;
      if (overlapX && n.y < blk.y && n.y + halfH >= blk.y - blk.h * 0.5 && n.vy >= 0) {
        if (n.vy > 210) {
          knockNutcracker(world, n, events, rng);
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

    if (Math.abs(n.rot) > 0.55 || Math.abs(n.vx) > 140 || n.x > WORLD_W + 40 || n.x < -40) {
      knockNutcracker(world, n, events, rng);
    }
  }

  if (world.phase === "FLYING" || world.phase === "SETTLING") {
    world.settleTimer += dt;

    if (standingCount(world) === 0 && world.settleTimer > 0.45) {
      world.phase = "LEVEL_CLEAR";
      events.push("win");
      return events;
    }

    const b = world.activeBauble;
    const baubleDone =
      !b ||
      b.x > WORLD_W + 60 ||
      b.x < -60 ||
      (Math.hypot(b.vx, b.vy) < 28 && (baubleSupported || b.y >= GROUND_Y - BAUBLE_R - 4));

    if (baubleDone) world.phase = "SETTLING";

    let anythingMoving = false;
    for (const blk of world.blocks) {
      if (!blk.broken && Math.hypot(blk.vx, blk.vy) > 25) anythingMoving = true;
    }
    for (const n of world.nutcrackers) {
      if (!n.knocked && Math.hypot(n.vx, n.vy) > 20) anythingMoving = true;
    }

    if ((world.phase === "SETTLING" && !anythingMoving && world.settleTimer > 0.8) || world.settleTimer > 3.8) {
      world.activeBauble = null;
      if (standingCount(world) === 0) {
        world.phase = "LEVEL_CLEAR";
        events.push("win");
      } else if (world.ammoLeft > 0) {
        world.phase = "AIM";
      } else {
        world.phase = "GAME_OVER";
        events.push("fail");
      }
    }
  }

  return events;
}

export function advanceBestLevel(scores: NutcrackerScores, level: number): NutcrackerScores {
  if (level <= scores.bestLevel) return scores;
  return {
    ...scores,
    bestLevel: level,
  };
}

export function recordRunEnd(
  scores: NutcrackerScores,
  level: number,
  runToppled: number,
  dateStr?: string
): NutcrackerScores {
  const bestLevel = Math.max(scores.bestLevel, level);
  const totalToppled = scores.totalToppled + runToppled;
  const date =
    dateStr ??
    new Date().toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });

  const top = [...scores.top, { level, toppled: runToppled, date }]
    .sort((a, b) => b.level - a.level || b.toppled - a.toppled)
    .slice(0, 5);

  return {
    bestLevel,
    totalToppled,
    top,
  };
}
