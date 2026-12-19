import {
  ELF_PALETTE,
  groundY,
  isReleaseSweetSpot,
  PIVOT_X,
  pivotY,
  PIXELS_PER_METER,
  ROPE_LEN,
} from "./engine";
import type { ElfPalette, ElfPlayer, ElfSlingWorld } from "./types";

function drawSky(ctx: CanvasRenderingContext2D, world: ElfSlingWorld): void {
  const { width, height, stars, animTime, cameraX } = world;
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#050d1e");
  grad.addColorStop(0.55, "#11294f");
  grad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (const st of stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(animTime * 1.8 + st.phase));
    ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  for (let band = 0; band < 2; band++) {
    const baseY = height * (0.14 + band * 0.1);
    const aGrad = ctx.createLinearGradient(0, baseY - 35, 0, baseY + 55);
    if (band === 0) {
      aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
      aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.2)");
      aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    } else {
      aGrad.addColorStop(0, "rgba(56, 189, 248, 0)");
      aGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.16)");
      aGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
    }
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 55);
    for (let x = 0; x <= width; x += 28) {
      const y = baseY + Math.sin(x * 0.008 + animTime * (0.9 + band * 0.4) + band) * 20;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, baseY + 55);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const gY = groundY(height);
  const step = 230;
  const offset = (cameraX * 0.15) % step;
  ctx.fillStyle = "#162d4d";
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let x = -step; x <= width + step; x += step) {
    ctx.lineTo(x - offset + step * 0.5, gY - 155);
    ctx.lineTo(x - offset + step, gY);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
  for (let x = -step; x <= width + step; x += step) {
    const peakX = x - offset + step * 0.5;
    const peakY = gY - 155;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX - 32, peakY + 42);
    ctx.lineTo(peakX - 8, peakY + 34);
    ctx.lineTo(peakX + 10, peakY + 44);
    ctx.lineTo(peakX + 32, peakY + 42);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGround(ctx: CanvasRenderingContext2D, world: ElfSlingWorld, gY: number): void {
  const { cameraX, width, cameraZoom, bgTrees, flags, animTime } = world;
  const startX = cameraX - 400;
  const span = width / cameraZoom + 900;
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(startX, gY, span, 320);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(startX, gY, span, 14);

  const firstM = Math.max(25, Math.floor((cameraX - PIVOT_X) / PIXELS_PER_METER / 25) * 25);
  const lastM = firstM + Math.ceil(span / PIXELS_PER_METER) + 60;

  ctx.font = "bold 12px -apple-system, sans-serif";
  ctx.textAlign = "center";
  for (let m = firstM; m <= lastM; m += 25) {
    const mx = PIVOT_X + m * PIXELS_PER_METER;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(mx - 2, gY - 26, 4, 26);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(mx - 22, gY - 42, 44, 18);
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(mx - 22, gY - 42, 44, 18);
    ctx.fillStyle = "#f8fafc";
    ctx.fillText(`${m}m`, mx, gY - 29);
  }

  for (const t of bgTrees) {
    if (t.x < startX - 60 || t.x > startX + span + 60) continue;
    const s = t.scale;
    ctx.fillStyle = "#78350f";
    ctx.fillRect(t.x - 4 * s, gY - 14 * s, 8 * s, 14 * s);
    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 44 * s);
    ctx.lineTo(t.x - 22 * s, gY - 14 * s);
    ctx.lineTo(t.x + 22 * s, gY - 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 62 * s);
    ctx.lineTo(t.x - 16 * s, gY - 30 * s);
    ctx.lineTo(t.x + 16 * s, gY - 30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.beginPath();
    ctx.moveTo(t.x, gY - 62 * s);
    ctx.lineTo(t.x - 7 * s, gY - 48 * s);
    ctx.lineTo(t.x + 7 * s, gY - 48 * s);
    ctx.closePath();
    ctx.fill();
  }

  const treeX = PIVOT_X + 150 * PIXELS_PER_METER;
  if (treeX > startX - 120 && treeX < startX + span + 120) {
    ctx.fillStyle = "#78350f";
    ctx.fillRect(treeX - 10, gY - 28, 20, 28);
    ctx.fillStyle = "#166534";
    ctx.beginPath();
    ctx.moveTo(treeX, gY - 175);
    ctx.lineTo(treeX - 52, gY - 28);
    ctx.lineTo(treeX + 52, gY - 28);
    ctx.closePath();
    ctx.fill();

    const lights = [
      { dx: -16, dy: -60, c: "#ef4444" },
      { dx: 18, dy: -72, c: "#38bdf8" },
      { dx: -8, dy: -105, c: "#fbbf24" },
      { dx: 12, dy: -125, c: "#ef4444" },
      { dx: -24, dy: -42, c: "#fbbf24" },
      { dx: 26, dy: -45, c: "#4ade80" },
    ];
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i];
      const glow = 0.6 + 0.4 * Math.sin(animTime * 5 + i * 1.4);
      ctx.fillStyle = l.c;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.arc(treeX + l.dx, gY + l.dy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#fbbf24";
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(treeX, gY - 180, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("150m TREE", treeX, gY - 196);
  }

  for (const f of flags) {
    ctx.fillStyle = f.color;
    ctx.fillRect(f.x - 2, gY - 54, 4, 54);
    ctx.beginPath();
    ctx.moveTo(f.x + 2, gY - 54);
    ctx.lineTo(f.x + 48, gY - 43);
    ctx.lineTo(f.x + 2, gY - 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${f.name} (${f.dist.toFixed(1)}m)`, f.x, gY - 60);
  }
}

function drawRopeStructure(
  ctx: CanvasRenderingContext2D,
  world: ElfSlingWorld,
  py: number,
  isHumanSwinging: boolean
): void {
  const { animTime, phase, elf } = world;
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.roundRect(PIVOT_X - 48, py - 20, 96, 20, 5);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.roundRect(PIVOT_X - 48, py - 20, 96, 6, 4);
  ctx.fill();

  const bulbColors = ["#fbbf24", "#4ade80", "#38bdf8", "#f43f5e"];
  for (let i = 0; i < 5; i++) {
    const bx = PIVOT_X - 36 + i * 18;
    const pulse = 0.55 + 0.45 * Math.sin(animTime * 6 + i * 1.1);
    ctx.fillStyle = bulbColors[i % bulbColors.length];
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(bx, py - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const isLoose = phase === "FLYING" || phase === "LANDED";
  const endX = isLoose ? PIVOT_X + Math.sin(world.looseTheta) * ROPE_LEN : elf.x;
  const endY = isLoose ? py + Math.cos(world.looseTheta) * ROPE_LEN : elf.y;

  const dx = endX - PIVOT_X;
  const dy = endY - py;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dy / len;
  const ny = -dx / len;
  const ctrlX = (PIVOT_X + endX) / 2 + nx * world.ropeBend;
  const ctrlY = (py + endY) / 2 + ny * world.ropeBend + world.ropeSag;

  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(PIVOT_X, py);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();

  ctx.strokeStyle = "#ef4444";
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(PIVOT_X, py);
  ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (isLoose) {
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (phase === "SWINGING" && isHumanSwinging) {
    ctx.save();
    ctx.strokeStyle = isReleaseSweetSpot(world)
      ? "rgba(74, 222, 128, 0.85)"
      : "rgba(251, 191, 36, 0.32)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(PIVOT_X, py, ROPE_LEN, Math.PI / 2 - 0.98, Math.PI / 2 - 0.45);
    ctx.stroke();
    ctx.restore();
  }
}

function drawElf(
  ctx: CanvasRenderingContext2D,
  world: ElfSlingWorld,
  palette: Pick<ElfPalette, "color" | "hat">
): void {
  const { elf, animTime, phase } = world;
  ctx.save();
  ctx.translate(elf.x, elf.y);
  ctx.rotate(elf.rot);

  const flutter = Math.sin(animTime * 14) * 4;
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.quadraticCurveTo(-18, -2 + flutter, -26, 4 + flutter * 1.2);
  ctx.stroke();

  const legSwing = phase === "SWINGING" ? Math.sin(animTime * 9) * 3 : 0;
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.roundRect(-8, 15 + legSwing, 6, 9, 3);
  ctx.roundRect(2, 15 - legSwing, 6, 9, 3);
  ctx.fill();

  ctx.fillStyle = palette.color;
  ctx.beginPath();
  ctx.roundRect(-11, -6, 22, 23, 8);
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.fillRect(-11, 5, 22, 5);
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-3, 4, 6, 7);

  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.moveTo(-10, -16);
  ctx.lineTo(-16, -18);
  ctx.lineTo(-9, -12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fed7aa";
  ctx.beginPath();
  ctx.arc(0, -15, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
  ctx.beginPath();
  ctx.arc(4, -12, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.hat;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(2, -38);
  ctx.lineTo(10, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-11, -24, 22, 4);
  ctx.beginPath();
  ctx.arc(2, -39, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(3.5, -16, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderElfSlingWorld(
  ctx: CanvasRenderingContext2D,
  world: ElfSlingWorld,
  dpr: number,
  activePlayer?: ElfPlayer
): void {
  ctx.save();
  ctx.scale(dpr, dpr);

  drawSky(ctx, world);

  const sx = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
  const sy = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
  const gY = groundY(world.height);
  const py = pivotY(world.height);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.translate(0, gY);
  ctx.scale(world.cameraZoom, world.cameraZoom);
  ctx.translate(-world.cameraX, -gY);

  drawGround(ctx, world, gY);
  drawRopeStructure(ctx, world, py, Boolean(activePlayer && !activePlayer.isCpu));
  drawElf(ctx, world, activePlayer ?? ELF_PALETTE[0]);

  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
