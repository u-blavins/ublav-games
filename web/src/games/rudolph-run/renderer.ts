import { GROUND_HEIGHT, groundY, isDucking } from "./engine";
import type { Obstacle, RudolphWorld } from "./types";

function drawSky(ctx: CanvasRenderingContext2D, world: RudolphWorld): void {
  const { width, height, distance, animTime, scrollX, stars } = world;

  // Subtle day/night winter cycle every 400m
  const nightPhase = 0.5 + 0.5 * Math.cos((distance / 400) * Math.PI);
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, nightPhase > 0.35 ? "#050d1e" : "#1e3a5f");
  grad.addColorStop(0.55, nightPhase > 0.35 ? "#10284c" : "#2563eb");
  grad.addColorStop(1, "#1e3a5f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Stars
  for (const st of stars) {
    const a =
      (0.25 + 0.75 * Math.abs(Math.sin(animTime * 1.8 + st.phase))) * Math.max(0.25, nightPhase);
    ctx.fillStyle = `rgba(248, 250, 252, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Northern lights ribbon
  const baseY = height * 0.22;
  const aGrad = ctx.createLinearGradient(0, baseY - 25, 0, baseY + 55);
  aGrad.addColorStop(0, "rgba(34, 197, 94, 0)");
  aGrad.addColorStop(0.5, "rgba(34, 197, 94, 0.16)");
  aGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aGrad;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 55);
  for (let x = 0; x <= width; x += 30) {
    ctx.lineTo(x, baseY + Math.sin(x * 0.008 + animTime * 0.9) * 16);
  }
  ctx.lineTo(width, baseY + 55);
  ctx.closePath();
  ctx.fill();

  // Parallax snowy mountains
  const gY = groundY(height);
  const step = 220;
  const off = (scrollX * 0.14) % step;
  ctx.fillStyle = "#162d4d";
  ctx.beginPath();
  ctx.moveTo(0, gY);
  for (let x = -step; x <= width + step; x += step) {
    ctx.lineTo(x - off + step * 0.5, gY - 135);
    ctx.lineTo(x - off + step, gY);
  }
  ctx.closePath();
  ctx.fill();
}

function drawRudolph(ctx: CanvasRenderingContext2D, world: RudolphWorld): void {
  const { rudolph, height } = world;
  const ducking = isDucking(rudolph);
  ctx.save();
  ctx.translate(rudolph.x, rudolph.y);

  // Shadow on snow
  const alt = Math.max(0, groundY(height) - rudolph.y);
  ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
  ctx.beginPath();
  ctx.ellipse(0, alt + 2, Math.max(10, 22 - alt * 0.08), 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ducking) {
    // Aerodynamic low slide
    ctx.fillStyle = "#78350f";
    ctx.fillRect(-18, -6, 10, 6);
    ctx.fillRect(8, -6, 10, 6);

    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.roundRect(-22, -20, 40, 16, 8);
    ctx.fill();

    // Scarf trailing
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(6, -19, 8, 14);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-28, -16, 10, 5);

    // Head tucked forward + flat antlers
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.arc(20, -14, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(15, -21);
    ctx.lineTo(4, -26);
    ctx.moveTo(10, -24);
    ctx.lineTo(13, -27);
    ctx.stroke();

    // Glowing red nose
    ctx.fillStyle = "#ef4444";
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(29, -14, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    // Galloping upright Rudolph
    const stride = rudolph.onGround ? Math.sin(rudolph.runPhase) * 9 : 7;
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-10, -16);
    ctx.lineTo(-10 - stride, -2);
    ctx.moveTo(-4, -16);
    ctx.lineTo(-4 + stride, -2);
    ctx.moveTo(8, -16);
    ctx.lineTo(8 + stride, -2);
    ctx.moveTo(14, -16);
    ctx.lineTo(14 - stride, -2);
    ctx.stroke();

    // Little white tail
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(-18, -26, 4, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.roundRect(-16, -34, 32, 20, 9);
    ctx.fill();

    // Neck & green festive scarf
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.roundRect(6, -46, 12, 20, 5);
    ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(5, -34, 14, 5);
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-2, -33, 8, 4);

    // Head
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.arc(16, -46, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Antlers
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(12, -54);
    ctx.lineTo(8, -64);
    ctx.moveTo(10, -59);
    ctx.lineTo(15, -62);
    ctx.moveTo(17, -54);
    ctx.lineTo(20, -64);
    ctx.stroke();

    // Eye
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(19, -48, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Glowing red Rudolph nose
    ctx.fillStyle = "#ef4444";
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 11;
    ctx.beginPath();
    ctx.arc(26, -45, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

function drawObstacle(ctx: CanvasRenderingContext2D, ob: Obstacle, animTime: number): void {
  ctx.save();
  if (ob.kind === "snowman") {
    const drawOne = (cx: number, baseY: number) => {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(cx, baseY - 14, 14, 0, Math.PI * 2);
      ctx.arc(cx, baseY - 33, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(cx - 10, baseY - 25, 20, 4);
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.moveTo(cx - 4, baseY - 34);
      ctx.lineTo(cx - 14, baseY - 32);
      ctx.lineTo(cx - 4, baseY - 30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#111827";
      ctx.fillRect(cx - 8, baseY - 51, 16, 10);
      ctx.fillRect(cx - 11, baseY - 43, 22, 3);
    };
    drawOne(ob.x + 16, ob.y + ob.h);
    if (ob.double) drawOne(ob.x + 44, ob.y + ob.h);
  } else if (ob.kind === "gifts") {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(ob.x, ob.y + 12, 28, 28, 4);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(ob.x + 11, ob.y + 12, 5, 28);
    ctx.fillRect(ob.x, ob.y + 23, 28, 5);

    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.roundRect(ob.x + 22, ob.y + 18, 24, 22, 4);
    ctx.fill();
    ctx.fillStyle = "#4ade80";
    ctx.fillRect(ob.x + 31, ob.y + 18, 5, 22);

    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.roundRect(ob.x + 10, ob.y, 20, 14, 3);
    ctx.fill();
  } else if (ob.kind === "ice") {
    const g = ctx.createLinearGradient(ob.x, ob.y, ob.x, ob.y + ob.h);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#7dd3fc");
    g.addColorStop(1, "#0284c7");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(ob.x, ob.y + ob.h);
    ctx.lineTo(ob.x + 10, ob.y + 6);
    ctx.lineTo(ob.x + 20, ob.y + ob.h);
    ctx.lineTo(ob.x + 26, ob.y);
    ctx.lineTo(ob.x + 36, ob.y + ob.h);
    ctx.lineTo(ob.x + 41, ob.y + 14);
    ctx.lineTo(ob.x + 46, ob.y + ob.h);
    ctx.closePath();
    ctx.fill();
  } else if (ob.kind === "robin") {
    const wingPhase = ob.wingPhase ?? 0;
    const cx = ob.x + ob.w * 0.5;
    const cy = ob.y + ob.h * 0.5 + Math.sin(animTime * 10 + wingPhase) * 3;
    const flap = Math.sin(animTime * 16 + wingPhase) * 10;

    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy);
    ctx.lineTo(cx + 22, cy - 5);
    ctx.lineTo(cx + 21, cy + 4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 14, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(cx - 5, cy + 2, 7.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 2);
    ctx.quadraticCurveTo(cx + 8, cy - 10 + flap, cx + 15, cy - 2 + flap);
    ctx.stroke();

    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 2);
    ctx.lineTo(cx - 21, cy);
    ctx.lineTo(cx - 13, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 8);
    ctx.lineTo(cx - 2, cy - 17);
    ctx.lineTo(cx + 1, cy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 17, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (ob.kind === "biplane") {
    const wingPhase = ob.wingPhase ?? 0;
    const cx = ob.x + ob.w * 0.5;
    const cy = ob.y + ob.h * 0.5 + Math.sin(animTime * 8 + wingPhase) * 2.5;

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(cx + 16, cy);
    ctx.lineTo(cx + 25, cy - 11);
    ctx.lineTo(cx + 25, cy + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(cx - 20, cy - 6, 40, 12, 6);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(cx - 14, cy - 1, 28, 3);

    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.roundRect(cx - 10, cy - 14, 22, 4, 2);
    ctx.roundRect(cx - 8, cy + 7, 18, 4, 2);
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 10);
    ctx.lineTo(cx - 4, cy + 7);
    ctx.moveTo(cx + 5, cy - 10);
    ctx.lineTo(cx + 5, cy + 7);
    ctx.stroke();

    const propH = 5 + Math.abs(Math.sin(animTime * 42)) * 9;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - propH);
    ctx.lineTo(cx - 22, cy + propH);
    ctx.stroke();
  } else if (ob.kind === "comet") {
    const cx = ob.x + 15;
    const cy = ob.y + ob.h * 0.5;

    const tailGrad = ctx.createLinearGradient(cx, cy, cx + 44, cy);
    tailGrad.addColorStop(0, "rgba(251, 191, 36, 0.85)");
    tailGrad.addColorStop(0.5, "rgba(239, 68, 68, 0.45)");
    tailGrad.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx + 46, cy);
    ctx.lineTo(cx, cy + 10);
    ctx.closePath();
    ctx.fill();

    const bGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 13);
    bGrad.addColorStop(0, "#fde68a");
    bGrad.addColorStop(0.5, "#ef4444");
    bGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = bGrad;
    ctx.shadowColor = "#fbbf24";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderRudolphWorld(
  ctx: CanvasRenderingContext2D,
  world: RudolphWorld,
  dpr: number
): void {
  ctx.save();
  ctx.scale(dpr, dpr);

  const sx = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
  const sy = world.shakeTime > 0 ? (Math.random() - 0.5) * 9 : 0;
  ctx.translate(sx, sy);

  drawSky(ctx, world);

  // Snowy ground track
  const gY = groundY(world.height);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillRect(0, gY, world.width, GROUND_HEIGHT);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, gY, world.width, 14);

  // Scrolling snow tracks
  const trackStep = 52;
  const tOff = world.scrollX % trackStep;
  ctx.fillStyle = "rgba(148, 163, 184, 0.38)";
  for (let x = -trackStep; x < world.width + trackStep; x += trackStep) {
    ctx.beginPath();
    ctx.roundRect(x - tOff, gY + 20, 22, 4, 2);
    ctx.fill();
  }

  // Bonus Carrots
  for (const t of world.treats) {
    if (t.collected) continue;
    const bob = Math.sin(world.animTime * 6 + t.x * 0.03) * 4;
    ctx.save();
    ctx.translate(t.x, t.y + bob);
    ctx.fillStyle = "#fb923c";
    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(10, -4);
    ctx.lineTo(10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(9, -5, 5, 8);
    ctx.restore();
  }

  // Obstacles & Rudolph
  for (const ob of world.obstacles) {
    drawObstacle(ctx, ob, world.animTime);
  }
  drawRudolph(ctx, world);

  // Particles & Popups
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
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

  // Snowflakes
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const f of world.snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
