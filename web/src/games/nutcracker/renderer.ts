import {
  AMMO_PER_LEVEL,
  BAUBLE_R,
  BAUBLE_STYLES,
  GRAVITY,
  GROUND_Y,
  LAUNCH_POWER,
  SLING_X,
  SLING_Y,
  WORLD_H,
  WORLD_W,
} from "./engine";
import type { BaubleStyle, Block, Nutcracker, WorldState } from "./types";

export interface ViewportTransform {
  width: number;
  height: number;
  viewScale: number;
  viewOffX: number;
  viewOffY: number;
}

export function computeViewport(width: number, height: number): ViewportTransform {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const viewScale = Math.min(safeW / WORLD_W, safeH / WORLD_H);
  const viewOffX = (safeW - WORLD_W * viewScale) / 2;
  const viewOffY = safeH - WORLD_H * viewScale;
  return {
    width: safeW,
    height: safeH,
    viewScale,
    viewOffX,
    viewOffY,
  };
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  vp: ViewportTransform
): { x: number; y: number } {
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    x: (sx - vp.viewOffX) / vp.viewScale,
    y: (sy - vp.viewOffY) / vp.viewScale,
  };
}

function drawSky(ctx: CanvasRenderingContext2D, world: WorldState): void {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, "#050d1e");
  grad.addColorStop(0.55, "#10284c");
  grad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = grad;
  ctx.fillRect(-300, -300, WORLD_W + 600, WORLD_H + 600);

  for (const st of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.animTime * 1.8 + st.phase));
    ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  const baseY = 92;
  const aGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 50);
  aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
  aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
  aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(-100, baseY + 50);
  for (let x = -100; x <= WORLD_W + 100; x += 35) {
    ctx.lineTo(x, baseY + Math.sin(x * 0.008 + world.animTime * 0.85) * 16);
  }
  ctx.lineTo(WORLD_W + 100, baseY + 50);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#fef3c7";
  ctx.shadowColor = "rgba(254, 243, 199, 0.5)";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(855, 86, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#162d4d";
  ctx.beginPath();
  ctx.moveTo(-200, GROUND_Y);
  for (let x = -200; x <= WORLD_W + 200; x += 220) {
    ctx.lineTo(x + 110, GROUND_Y - 140);
    ctx.lineTo(x + 220, GROUND_Y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBauble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  style: BaubleStyle,
  rot = 0
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  grad.addColorStop(0, style.hi);
  grad.addColorStop(0.55, style.main);
  grad.addColorStop(1, style.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(254, 240, 138, 0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r + 2, 0);
  ctx.lineTo(r - 2, 0);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.32, r * 0.25, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-4, -r - 3, 8, 4.5);
  ctx.restore();
}

function drawSlingshotBack(ctx: CanvasRenderingContext2D, world: WorldState): void {
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(SLING_X, GROUND_Y);
  ctx.lineTo(SLING_X, SLING_Y + 28);
  ctx.lineTo(SLING_X + 14, SLING_Y - 6);
  ctx.stroke();

  for (let i = 1; i < world.ammoLeft; i++) {
    const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - world.ammoLeft + i) % BAUBLE_STYLES.length];
    drawBauble(ctx, SLING_X - 42 - i * 32, GROUND_Y - 12, 12, style, 0);
  }

  if (world.phase === "AIM" && world.ammoLeft > 0) {
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(SLING_X + 14, SLING_Y - 4);
    ctx.lineTo(world.pullX, world.pullY);
    ctx.stroke();
  }
}

function drawSlingshotFront(ctx: CanvasRenderingContext2D, world: WorldState): void {
  if (world.dragging) {
    const dx = SLING_X - world.pullX;
    const dy = SLING_Y - world.pullY;
    if (Math.hypot(dx, dy) >= 16) {
      const vx = dx * LAUNCH_POWER;
      const vy = dy * LAUNCH_POWER;
      ctx.fillStyle = "rgba(254, 240, 138, 0.78)";
      for (let t = 0.07; t <= 0.72; t += 0.065) {
        const px = world.pullX + vx * t;
        const py = world.pullY + vy * t + 0.5 * GRAVITY * t * t;
        if (py > GROUND_Y) break;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(2, 4.5 - t * 3.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (world.phase === "AIM" && world.ammoLeft > 0) {
    const style = BAUBLE_STYLES[(AMMO_PER_LEVEL - world.ammoLeft) % BAUBLE_STYLES.length];
    drawBauble(ctx, world.pullX, world.pullY, BAUBLE_R, style, 0);

    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(SLING_X - 13, SLING_Y - 4);
    ctx.lineTo(world.pullX, world.pullY);
    ctx.stroke();
  }

  ctx.strokeStyle = "#92400e";
  ctx.lineWidth = 11;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(SLING_X, SLING_Y + 28);
  ctx.lineTo(SLING_X - 13, SLING_Y - 6);
  ctx.stroke();
}

function drawBlock(ctx: CanvasRenderingContext2D, blk: Block): void {
  if (blk.broken) return;
  ctx.save();
  ctx.translate(blk.x, blk.y);
  ctx.rotate(blk.rot);
  if (blk.material === "stone") {
    const sGrad = ctx.createLinearGradient(0, -blk.h / 2, 0, blk.h / 2);
    sGrad.addColorStop(0, "#64748b");
    sGrad.addColorStop(0.5, "#475569");
    sGrad.addColorStop(1, "#334155");
    ctx.fillStyle = sGrad;
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-blk.w / 2, -blk.h / 2, blk.w, blk.h, 3);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
    ctx.lineWidth = 1.2;
    if (blk.w >= blk.h) {
      for (let sx = -blk.w / 2 + 26; sx < blk.w / 2 - 10; sx += 28) {
        ctx.beginPath();
        ctx.moveTo(sx, -blk.h / 2);
        ctx.lineTo(sx, blk.h / 2);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
      ctx.beginPath();
      ctx.roundRect(-blk.w / 2 + 1, -blk.h / 2, blk.w - 2, 4.5, 2);
      ctx.fill();
    } else {
      for (let sy = -blk.h / 2 + 20; sy < blk.h / 2 - 8; sy += 22) {
        ctx.beginPath();
        ctx.moveTo(-blk.w / 2, sy);
        ctx.lineTo(blk.w / 2, sy);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  if (blk.material === "ice") {
    ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
    ctx.strokeStyle = "#38bdf8";
  } else {
    ctx.fillStyle = "#b45309";
    ctx.strokeStyle = "#78350f";
  }
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-blk.w / 2, -blk.h / 2, blk.w, blk.h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle =
    blk.material === "ice" ? "rgba(255,255,255,0.65)" : "rgba(254,243,199,0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-blk.w * 0.35, -blk.h * 0.15);
  ctx.lineTo(blk.w * 0.35, -blk.h * 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawNutcracker(ctx: CanvasRenderingContext2D, n: Nutcracker): void {
  if (n.fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = n.fade;
  ctx.translate(n.x, n.y);
  ctx.rotate(n.rot);

  ctx.fillStyle = "#111827";
  ctx.fillRect(-10, 14, 8, 12);
  ctx.fillRect(2, 14, 8, 12);

  ctx.fillStyle = n.coat;
  ctx.beginPath();
  ctx.roundRect(-12, -8, 24, 24, 4);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-10, -4, 20, 2.5);
  ctx.fillRect(-10, 2, 20, 2.5);
  ctx.fillStyle = "#111827";
  ctx.fillRect(-12, 8, 24, 4);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-3, 7.5, 6, 5);

  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.roundRect(-9, -22, 18, 15, 4);
  ctx.fill();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(-3.5, -17, 1.5, 0, Math.PI * 2);
  ctx.arc(3.5, -17, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-7, -13, 14, 4);
  ctx.fillRect(-5, -10, 10, 5);

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-10, -35, 20, 14, 3);
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-10, -24, 20, 3);
  ctx.beginPath();
  ctx.arc(0, -30, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  vp: ViewportTransform,
  dpr: number
): void {
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = "#081326";
  ctx.fillRect(0, 0, vp.width, vp.height);

  const sx = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
  const sy = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;

  ctx.translate(vp.viewOffX + sx, vp.viewOffY + sy);
  ctx.scale(vp.viewScale, vp.viewScale);

  drawSky(ctx, world);

  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(-300, GROUND_Y, WORLD_W + 600, 240);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-300, GROUND_Y, WORLD_W + 600, 14);

  drawSlingshotBack(ctx, world);

  for (const blk of world.blocks) drawBlock(ctx, blk);
  for (const n of world.nutcrackers) drawNutcracker(ctx, n);

  if (world.activeBauble) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    for (let i = 0; i < world.activeBauble.trail.length; i++) {
      const pt = world.activeBauble.trail[i];
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2 + (i / world.activeBauble.trail.length) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBauble(
      ctx,
      world.activeBauble.x,
      world.activeBauble.y,
      BAUBLE_R,
      world.activeBauble.style,
      world.activeBauble.rot
    );
  }

  drawSlingshotFront(ctx, world);

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = "900 18px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  for (const pop of world.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = "#0f172a";
    ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
    ctx.fillStyle = "#fde047";
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
