import { WORLD_W } from "./engine";
import type { ElfState, Platform, WorldState } from "./types";

function drawCandyCanePlatform(ctx: CanvasRenderingContext2D, p: Platform): void {
  if (p.broken) return;
  const { x, y, w, h } = p;

  ctx.save();

  let baseCol = "#f8fafc";
  let stripeCol = "#dc2626";
  let borderCol = "#991b1b";

  if (p.type === "moving") {
    baseCol = "#f0fdf4";
    stripeCol = "#16a34a";
    borderCol = "#166534";
  } else if (p.type === "breakable") {
    baseCol = "#e0f2fe";
    stripeCol = "#f472b6";
    borderCol = "#0284c7";
  }

  // Drop shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 3, w, h, h / 2);
  ctx.fill();

  // Rounded candy-cane bar
  ctx.fillStyle = baseCol;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();

  // Diagonal peppermint stripes clipped inside cane
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.clip();
  ctx.strokeStyle = stripeCol;
  ctx.lineWidth = 6;
  for (let sx = x - 14; sx < x + w + 14; sx += 16) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h + 2);
    ctx.lineTo(sx + 10, y - 2);
    ctx.stroke();
  }
  ctx.restore();

  // Gloss highlight along top
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 2, w - 12, 3.5, 2);
  ctx.fill();

  // Crisp outline
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.stroke();

  // Subtle zigzag crack in the middle for breakable canes
  if (p.type === "breakable") {
    const mx = x + w * 0.5;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx - 3, y);
    ctx.lineTo(mx + 2, y + h * 0.5);
    ctx.lineTo(mx - 2, y + h);
    ctx.stroke();
  }

  // Optional Golden Star Spring Booster on top of static cane
  if (p.hasSpring) {
    const sx = x + w * 0.5;
    const bounceH = 10 + p.springPop * 8;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 7, y);
    ctx.lineTo(sx + 7, y - bounceH * 0.5);
    ctx.lineTo(sx - 7, y - bounceH);
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(sx, y - bounceH - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

function drawElf(ctx: CanvasRenderingContext2D, elf: ElfState): void {
  ctx.save();
  ctx.translate(elf.x, elf.y);

  const stretchX = 1 + elf.squash * 0.22;
  const stretchY = 1 - elf.squash * 0.22;
  ctx.scale(elf.facing * stretchX, stretchY);

  // Boots
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.roundRect(-9, 10, 7, 9, 3);
  ctx.roundRect(2, 10, 7, 9, 3);
  ctx.fill();

  // Festive green elf tunic
  ctx.fillStyle = "#16a34a";
  ctx.beginPath();
  ctx.roundRect(-11, -7, 22, 20, 7);
  ctx.fill();

  // Belt + gold buckle
  ctx.fillStyle = "#111827";
  ctx.fillRect(-11, 4, 22, 4.5);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-3, 3.5, 6, 5.5);

  // Red scarf tail
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(-11, -7, 22, 4);

  // Pointy elf ear
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.lineTo(-15, -17);
  ctx.lineTo(-8, -11);
  ctx.closePath();
  ctx.fill();

  // Head
  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0, -15, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek & bright eye
  ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
  ctx.beginPath();
  ctx.arc(4, -12, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(3.5, -16, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Festive elf hat + white trim + pom-pom
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-10, -21);
  ctx.lineTo(-3, -36);
  ctx.lineTo(10, -21);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-11, -23, 22, 4);
  ctx.beginPath();
  ctx.arc(-3, -37, 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  world: WorldState,
  dpr: number
): void {
  const { width, height, colOffX, colScale, viewH, animTime, cameraY, startY } = world;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Outer dark sky fill
  ctx.fillStyle = "#050d1e";
  ctx.fillRect(0, 0, width, height);

  // Play column transform
  ctx.save();
  ctx.translate(colOffX, 0);
  ctx.scale(colScale, colScale);

  // Clip to play column
  ctx.beginPath();
  ctx.rect(0, 0, WORLD_W, viewH);
  ctx.clip();

  // Night sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, "#050d1e");
  skyGrad.addColorStop(0.55, "#10284c");
  skyGrad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, WORLD_W, viewH);

  // Twinkling stars
  for (const st of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.8 + st.phase));
    ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x, st.y * viewH, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle Northern Lights ribbon
  const auroraY = viewH * 0.24;
  const aGrad = ctx.createLinearGradient(0, auroraY - 30, 0, auroraY + 60);
  aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
  aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
  aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(0, auroraY + 60);
  for (let x = 0; x <= WORLD_W; x += 24) {
    ctx.lineTo(x, auroraY + Math.sin(x * 0.015 + animTime * 0.9) * 16);
  }
  ctx.lineTo(WORLD_W, auroraY + 60);
  ctx.closePath();
  ctx.fill();

  // World space (scrolled by cameraY)
  ctx.save();
  ctx.translate(0, -cameraY);

  // Starting snowy floor
  const floorY = startY + 26;
  if (floorY < cameraY + viewH + 80) {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, floorY, WORLD_W, 180);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, floorY, WORLD_W, 12);
  }

  // Candy-cane platforms
  for (const p of world.platforms) {
    drawCandyCanePlatform(ctx, p);
  }

  // Snapped candy-cane halves
  for (const h of world.brokenHalves) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, h.life);
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);
    ctx.fillStyle = "#e0f2fe";
    ctx.strokeStyle = "#f472b6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-h.w / 2, -h.h / 2, h.w, h.h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Elf
  drawElf(ctx, world.elf);

  // Particles & popups
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = "900 16px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  for (const pop of world.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = "#fde047";
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Screen-space snow
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle mobile left/right touch hints at bottom corners
  const hintAlpha = world.hasMoved ? 0.16 : 0.45;
  ctx.fillStyle = `rgba(248, 250, 252, ${hintAlpha})`;
  ctx.font = "bold 22px -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("◀", 16, viewH - 22);
  ctx.textAlign = "right";
  ctx.fillText("▶", WORLD_W - 16, viewH - 22);

  // Subtle column side borders on desktop
  ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, WORLD_W, viewH);

  ctx.restore();
  ctx.restore();
}
