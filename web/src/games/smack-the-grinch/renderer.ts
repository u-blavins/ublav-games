import { CLIFF_TOP_Y_OFFSET, groundY, LAUNCH_X, PIXELS_PER_METER } from "./engine";
import type { CandyCane, WorldState } from "./types";

function drawSky(ctx: CanvasRenderingContext2D, world: WorldState): void {
  const { width, height, stars, animTime, cameraX } = world;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#050d1e");
  grad.addColorStop(0.55, "#122b52");
  grad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (const st of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.9 + st.phase));
    ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  const baseY = height * 0.18;
  const aGrad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 55);
  aGrad.addColorStop(0, "rgba(74, 222, 128, 0)");
  aGrad.addColorStop(0.5, "rgba(74, 222, 128, 0.16)");
  aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 55);
  for (let x = 0; x <= width; x += 28) {
    const y = baseY + Math.sin(x * 0.008 + animTime * 0.85) * 18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, baseY + 55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#fef3c7";
  ctx.shadowColor = "rgba(254, 243, 199, 0.55)";
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(width * 0.82, height * 0.18, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const gY = groundY(height);
  const step = 220;
  const offset = (cameraX * 0.15) % step;
  ctx.fillStyle = "#162d4d";
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let x = -step; x <= width + step; x += step) {
    ctx.lineTo(x - offset + step * 0.5, gY - 150);
    ctx.lineTo(x - offset + step, gY);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
  for (let x = -step; x <= width + step; x += step) {
    const peakX = x - offset + step * 0.5;
    const peakY = gY - 150;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - 30, peakY + 40);
    ctx.lineTo(peakX - 6, peakY + 32);
    ctx.lineTo(peakX + 10, peakY + 42);
    ctx.lineTo(peakX + 30, peakY + 40);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCliff(ctx: CanvasRenderingContext2D, gY: number): void {
  const cliffTop = gY - CLIFF_TOP_Y_OFFSET;
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.moveTo(-200, gY);
  ctx.lineTo(-200, cliffTop);
  ctx.lineTo(LAUNCH_X - 42, cliffTop);
  ctx.lineTo(LAUNCH_X - 30, cliffTop + 45);
  ctx.lineTo(LAUNCH_X - 55, gY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(-200, cliffTop);
  ctx.lineTo(LAUNCH_X - 42, cliffTop);
  ctx.lineTo(LAUNCH_X - 46, cliffTop + 16);
  ctx.lineTo(-200, cliffTop + 16);
  ctx.closePath();
  ctx.fill();
}

function drawGround(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  gY: number,
  bestHit: number
): void {
  const { cameraX, width, cameraZoom, trees, baubles, animTime } = world;
  const startX = cameraX - 400;
  const span = width / cameraZoom + 900;
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(startX, gY, span, 300);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(startX, gY, span, 14);

  const firstMeter = Math.max(50, Math.floor((cameraX - LAUNCH_X) / PIXELS_PER_METER / 50) * 50);
  const lastMeter = firstMeter + Math.ceil(span / PIXELS_PER_METER) + 100;

  ctx.font = "bold 12px -apple-system, sans-serif";
  ctx.textAlign = "center";

  for (let m = firstMeter; m <= lastMeter; m += 50) {
    const mx = LAUNCH_X + m * PIXELS_PER_METER;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(mx - 2, gY - 30, 4, 30);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(mx - 24, gY - 46, 48, 20);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx - 24, gY - 46, 48, 20);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(`${m}m`, mx, gY - 32);
  }

  if (bestHit > 5) {
    const bx = LAUNCH_X + bestHit * PIXELS_PER_METER;
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(bx - 2, gY - 56, 4, 56);
    ctx.beginPath();
    ctx.moveTo(bx + 2, gY - 56);
    ctx.lineTo(bx + 42, gY - 44);
    ctx.lineTo(bx + 2, gY - 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`BEST ${bestHit.toFixed(1)}m`, bx, gY - 62);
  }

  for (const t of trees) {
    if (t.x < startX - 60 || t.x > startX + span + 60) continue;
    const s = t.scale;
    ctx.fillStyle = "#78350f";
    ctx.fillRect(t.x - 4 * s, gY - 14 * s, 8 * s, 14 * s);
    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 46 * s);
    ctx.lineTo(t.x - 24 * s, gY - 14 * s);
    ctx.lineTo(t.x + 24 * s, gY - 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 66 * s);
    ctx.lineTo(t.x - 17 * s, gY - 32 * s);
    ctx.lineTo(t.x + 17 * s, gY - 32 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 66 * s);
    ctx.lineTo(t.x - 7 * s, gY - 50 * s);
    ctx.lineTo(t.x + 7 * s, gY - 50 * s);
    ctx.closePath();
    ctx.fill();
  }

  for (const b of baubles) {
    if (b.exploded) continue;
    if (b.x < startX - 40 || b.x > startX + span + 40) continue;
    const by = gY - b.r;

    ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
    ctx.beginPath();
    ctx.ellipse(b.x, gY + 1, b.r * 0.95, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const pulse = 0.65 + 0.35 * Math.sin(animTime * 5 + b.x * 0.05);
    ctx.save();
    ctx.shadowColor = b.palette.main;
    ctx.shadowBlur = 10 * pulse;

    const bGrad = ctx.createRadialGradient(b.x - 4, by - 4, 2, b.x, by, b.r);
    bGrad.addColorStop(0, b.palette.hi);
    bGrad.addColorStop(0.5, b.palette.main);
    bGrad.addColorStop(1, b.palette.dark);
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(b.x, by, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(254, 240, 138, 0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, by, b.r - 1.5, -0.25, Math.PI + 0.25);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.beginPath();
    ctx.ellipse(b.x - 4, by - 4.5, 3.5, 2.2, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(b.x - 4, by - b.r - 3, 8, 4.5);
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, by - b.r - 5, 2.8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawCandyCane(ctx: CanvasRenderingContext2D, c: CandyCane): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, c.life / (c.maxLife * 0.4)));
  ctx.translate(c.x, c.y);
  ctx.rotate(c.rot);
  ctx.scale(c.scale, c.scale);

  ctx.lineCap = "round";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -6);
  ctx.arc(5, -6, 5, Math.PI, 0, false);
  ctx.stroke();

  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.lineTo(0, -6);
  ctx.arc(5, -6, 5, Math.PI, 0, false);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function drawBatter(ctx: CanvasRenderingContext2D, world: WorldState, gY: number): void {
  const { batter } = world;
  ctx.save();
  ctx.translate(batter.x, gY);

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.roundRect(-18, -58, 36, 46, 12);
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.fillRect(-18, -32, 36, 7);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-5, -33, 10, 9);

  ctx.fillStyle = "#111827";
  ctx.fillRect(-14, -14, 11, 14);
  ctx.fillRect(4, -14, 11, 14);

  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0, -70, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(2, -64, 12, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-14, -78);
  ctx.lineTo(0, -98);
  ctx.lineTo(14, -78);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-15, -80, 30, 5);
  ctx.beginPath();
  ctx.arc(0, -99, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const swingAngle = batter.swungThisTry ? -2.3 + batter.swingProgress * 3.2 : -2.3;
  ctx.save();
  ctx.translate(8, -46);

  if (batter.swinging && batter.swingProgress > 0.05 && batter.swingProgress < 0.95) {
    ctx.save();
    ctx.strokeStyle = "rgba(254, 240, 138, 0.55)";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 48, Math.max(-2.3, swingAngle - 1.15), swingAngle);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(swingAngle);

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(0, -5, 56, 10, 5);
  ctx.fill();

  ctx.fillStyle = "#ef4444";
  for (let sx = 8; sx < 52; sx += 12) {
    ctx.fillRect(sx, -5, 6, 10);
  }
  ctx.restore();

  ctx.restore();
}

function drawGrinch(ctx: CanvasRenderingContext2D, world: WorldState): void {
  const { grinch, animTime } = world;
  ctx.save();
  ctx.translate(grinch.x, grinch.y);
  ctx.rotate(grinch.angle);

  const scarfFlap = Math.sin(animTime * 16) * 4;
  ctx.strokeStyle = "#dc2626";
  ctx.lineWidth = 4.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-10, -6);
  ctx.quadraticCurveTo(-20, -4 + scarfFlap, -28, 3 + scarfFlap * 1.2);
  ctx.stroke();

  ctx.fillStyle = "#65a30d";
  ctx.beginPath();
  ctx.ellipse(0, 4, 14, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#dc2626";
  ctx.fillRect(-12, -8, 24, 5);

  ctx.fillStyle = "#84cc16";
  ctx.beginPath();
  ctx.arc(0, -16, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.arc(-4, -18, 3, 0, Math.PI * 2);
  ctx.arc(4, -18, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(-4, -18, 1.3, 0, Math.PI * 2);
  ctx.arc(4, -18, 1.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#14532d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -14, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-10, -25);
  ctx.lineTo(2, -39);
  ctx.lineTo(10, -25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(2, -40, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  dpr: number,
  bestHit: number
): void {
  ctx.save();
  ctx.scale(dpr, dpr);

  drawSky(ctx, world);

  const sx = world.shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;
  const sy = world.shakeTime > 0 ? (Math.random() - 0.5) * 10 : 0;

  const gY = groundY(world.height);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.translate(0, gY);
  ctx.scale(world.cameraZoom, world.cameraZoom);
  ctx.translate(-world.cameraX, -gY);

  drawCliff(ctx, gY);
  drawGround(ctx, world, gY, bestHit);
  drawBatter(ctx, world, gY);
  drawGrinch(ctx, world);

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const c of world.candyCanes) {
    drawCandyCane(ctx, c);
  }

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

  ctx.restore();

  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (world.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${world.hitFlash * 0.7})`;
    ctx.fillRect(0, 0, world.width, world.height);
  }

  ctx.restore();
}
