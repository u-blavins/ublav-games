import { GROUND_HEIGHT, groundY } from "./engine";
import type { JingleSleighWorld, Obstacle } from "./types";

function drawSky(ctx: CanvasRenderingContext2D, world: JingleSleighWorld): void {
  const { width, height, animTime, scrollX, stars, houses } = world;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#050d1e");
  grad.addColorStop(0.55, "#10284c");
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

  // Wavy Northern Lights
  ctx.save();
  const baseY = height * 0.2;
  const aGrad = ctx.createLinearGradient(0, baseY - 35, 0, baseY + 60);
  aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
  aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
  aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 60);
  for (let x = 0; x <= width; x += 30) {
    ctx.lineTo(x, baseY + Math.sin(x * 0.008 + animTime * 0.9) * 18);
  }
  ctx.lineTo(width, baseY + 60);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Glowing moon
  ctx.save();
  ctx.fillStyle = "#fef3c7";
  ctx.shadowColor = "rgba(254, 243, 199, 0.5)";
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(width * 0.82, height * 0.17, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Parallax snow-capped mountains
  const gY = groundY(height);
  const step = 220;
  const mOffset = (scrollX * 0.12) % step;
  ctx.fillStyle = "#162d4d";
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let x = -step; x <= width + step; x += step) {
    ctx.lineTo(x - mOffset + step * 0.5, gY - 145);
    ctx.lineTo(x - mOffset + step, gY);
  }
  ctx.closePath();
  ctx.fill();

  // Distant village silhouettes with warm lit windows
  const villageSpan = 14 * 110;
  const vOffset = (scrollX * 0.3) % villageSpan;
  for (const h of houses) {
    let hx = h.x - vOffset;
    if (hx < -100) hx += villageSpan;
    if (hx > width + 100) continue;
    ctx.fillStyle = "#0f1e36";
    ctx.fillRect(hx, gY - h.h, h.w, h.h);
    ctx.beginPath();
    ctx.moveTo(hx - 4, gY - h.h);
    ctx.lineTo(hx + h.w * 0.5, gY - h.h - 18);
    ctx.lineTo(hx + h.w + 4, gY - h.h);
    ctx.closePath();
    ctx.fill();
    if (h.lit) {
      ctx.fillStyle = "rgba(253, 224, 71, 0.7)";
      ctx.fillRect(hx + 10, gY - h.h + 10, 8, 9);
      ctx.fillRect(hx + h.w - 18, gY - h.h + 10, 8, 9);
    }
  }
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  world: JingleSleighWorld,
  ob: Obstacle
): void {
  const gY = groundY(world.height);
  const { x, w } = ob;

  // TOP PILLAR: Giant Candy-Cane Tower hanging from top
  ctx.save();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(x, 0, w, ob.gapTop);

  // Diagonal crimson candy-cane stripes clipped to pillar
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, 0, w, ob.gapTop);
  ctx.clip();
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 14;
  for (let sy = -w; sy < ob.gapTop + w; sy += 32) {
    ctx.beginPath();
    ctx.moveTo(x - 10, sy);
    ctx.lineTo(x + w + 10, sy + w * 0.65);
    ctx.stroke();
  }
  ctx.restore();

  // Shading & gold festive cap at bottom of top pillar
  const topShade = ctx.createLinearGradient(x, 0, x + w, 0);
  topShade.addColorStop(0, "rgba(0,0,0,0.25)");
  topShade.addColorStop(0.3, "rgba(255,255,255,0.16)");
  topShade.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = topShade;
  ctx.fillRect(x, 0, w, ob.gapTop);

  ctx.fillStyle = "#166534";
  ctx.beginPath();
  ctx.roundRect(x - 5, ob.gapTop - 16, w + 10, 16, 5);
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(x - 5, ob.gapTop - 6, w + 10, 3);
  ctx.restore();

  // BOTTOM PILLAR: Brick Chimney or Decorated Tree Tower
  const botH = gY - ob.gapBot;
  if (ob.style === "chimney") {
    ctx.fillStyle = "#991b1b";
    ctx.fillRect(x, ob.gapBot, w, botH);

    // Brick mortar lines
    ctx.strokeStyle = "rgba(254, 226, 226, 0.25)";
    ctx.lineWidth = 1.5;
    for (let by = ob.gapBot + 18; by < gY; by += 16) {
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + w, by);
      ctx.stroke();
    }

    // Chimney rim + snow cap
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.roundRect(x - 6, ob.gapBot, w + 12, 16, 4);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(x - 6, ob.gapBot - 2, w + 12, 7, 4);
    ctx.fill();
  } else {
    // Stacked festive evergreen pillar
    ctx.fillStyle = "#14532d";
    ctx.fillRect(x + 4, ob.gapBot + 10, w - 8, botH - 10);
    ctx.fillStyle = "#15803d";
    for (let ty = ob.gapBot; ty < gY - 12; ty += 26) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, ty - 6);
      ctx.lineTo(x - 6, ty + 22);
      ctx.lineTo(x + w + 6, ty + 22);
      ctx.closePath();
      ctx.fill();
    }
    // Glowing star at peak
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(x + w * 0.5, ob.gapBot - 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating Bonus Gift inside gap
  if (ob.gift && !ob.gift.collected) {
    const gx = x + w * 0.5;
    const gy = ob.gift.y + Math.sin(world.animTime * 4 + x * 0.02) * 5;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 10;
    ctx.fillStyle = ob.gift.color;
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 4);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Gold ribbon
    ctx.fillStyle = "#fde047";
    ctx.fillRect(-2.5, -11, 5, 22);
    ctx.fillRect(-11, -2.5, 22, 5);
    // Bow
    ctx.beginPath();
    ctx.arc(-4, -12, 3, 0, Math.PI * 2);
    ctx.arc(4, -12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawSleigh(ctx: CanvasRenderingContext2D, world: JingleSleighWorld): void {
  const { sleigh } = world;
  ctx.save();
  ctx.translate(sleigh.x, sleigh.y);
  ctx.rotate(sleigh.rot);

  // Curved gold runner
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-22, 14);
  ctx.lineTo(20, 14);
  ctx.quadraticCurveTo(28, 14, 28, 6);
  ctx.stroke();

  // Runner struts
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(-12, 14);
  ctx.moveTo(12, 8);
  ctx.lineTo(12, 14);
  ctx.stroke();

  // Gift sack in back
  ctx.fillStyle = "#16a34a";
  ctx.beginPath();
  ctx.arc(-13, -4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-15, -12, 4, 12);

  // Santa sitting in sleigh
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(-4, -12, 14, 16, 5);
  ctx.fill();
  // Santa head & beard
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(4, -16, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(6, -13, 5.5, 0, Math.PI);
  ctx.fill();
  // Santa hat
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-2, -20);
  ctx.lineTo(-8, -28);
  ctx.lineTo(10, -20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(-8, -28, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Crimson sleigh hull
  const hullGrad = ctx.createLinearGradient(0, -4, 0, 11);
  hullGrad.addColorStop(0, "#ef4444");
  hullGrad.addColorStop(1, "#991b1b");
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -4);
  ctx.lineTo(14, -4);
  ctx.quadraticCurveTo(24, -4, 24, 6);
  ctx.quadraticCurveTo(22, 11, 12, 11);
  ctx.lineTo(-18, 11);
  ctx.quadraticCurveTo(-24, 11, -22, -4);
  ctx.closePath();
  ctx.fill();

  // Gold trim & nose lantern
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-20, 1);
  ctx.lineTo(20, 1);
  ctx.stroke();

  ctx.fillStyle = "#fef08a";
  ctx.shadowColor = "#fbbf24";
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(24, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawGround(ctx: CanvasRenderingContext2D, world: JingleSleighWorld): void {
  const gY = groundY(world.height);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, gY, world.width, GROUND_HEIGHT);
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, gY, world.width, 14);

  const driftStep = 48;
  const offset = world.scrollX % driftStep;
  ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
  for (let x = -driftStep; x < world.width + driftStep; x += driftStep) {
    ctx.beginPath();
    ctx.roundRect(x - offset, gY + 18, 22, 5, 3);
    ctx.fill();
  }
}

export function renderJingleSleighWorld(
  ctx: CanvasRenderingContext2D,
  world: JingleSleighWorld,
  dpr: number
): void {
  ctx.save();
  ctx.scale(dpr, dpr);

  const sx = world.shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
  const sy = world.shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
  ctx.translate(sx, sy);

  drawSky(ctx, world);
  for (const ob of world.obstacles) {
    drawObstacle(ctx, world, ob);
  }
  drawGround(ctx, world);

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawSleigh(ctx, world);

  ctx.font = "900 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  for (const pop of world.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = "#fde047";
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (world.flashAlpha > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${world.flashAlpha})`;
    ctx.fillRect(0, 0, world.width, world.height);
  }

  ctx.restore();
}
