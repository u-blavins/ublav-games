import { COLS, worldToScreen } from "./engine";
import type { ReindeerWorld, VehicleStyle } from "./types";

function drawDecoratedTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  animTime: number
): void {
  const s = size / 48;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
  ctx.beginPath();
  ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#78350f";
  ctx.fillRect(-4, 4, 8, 10);

  const tiers = [
    { top: -10, bot: 8, w: 18, col: "#14532d" },
    { top: -18, bot: 0, w: 15, col: "#15803d" },
    { top: -25, bot: -9, w: 11, col: "#16a34a" },
  ];
  for (const t of tiers) {
    ctx.fillStyle = t.col;
    ctx.beginPath();
    ctx.moveTo(0, t.top);
    ctx.lineTo(-t.w, t.bot);
    ctx.lineTo(t.w, t.bot);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(241, 245, 249, 0.85)";
    ctx.beginPath();
    ctx.moveTo(0, t.top);
    ctx.lineTo(-t.w * 0.45, t.top + (t.bot - t.top) * 0.42);
    ctx.lineTo(t.w * 0.45, t.top + (t.bot - t.top) * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  const twinkle = Math.sin(animTime * 4 + x * 0.1) > 0;
  ctx.fillStyle = twinkle ? "#ef4444" : "#fb7185";
  ctx.beginPath();
  ctx.arc(-6, 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = twinkle ? "#38bdf8" : "#fbbf24";
  ctx.beginPath();
  ctx.arc(6, -3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(0, -12, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fbbf24";
  ctx.shadowColor = "#fbbf24";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(0, -26, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  vx: number,
  vy: number,
  vw: number,
  vh: number,
  style: VehicleStyle,
  dir: 1 | -1,
  tileSize: number,
  animTime: number
): void {
  ctx.save();

  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.roundRect(vx + 2, vy + 4, vw, vh, 8);
  ctx.fill();

  const frontX = dir === 1 ? vx + vw : vx;
  const beamLen = tileSize * 0.95;
  const beamGrad = ctx.createLinearGradient(frontX, 0, frontX + dir * beamLen, 0);
  beamGrad.addColorStop(0, "rgba(254, 240, 138, 0.45)");
  beamGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(frontX, vy + 4);
  ctx.lineTo(frontX + dir * beamLen, vy - 6);
  ctx.lineTo(frontX + dir * beamLen, vy + vh + 6);
  ctx.lineTo(frontX, vy + vh - 4);
  ctx.closePath();
  ctx.fill();

  if (style === "sleigh") {
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vx + 3, vy + vh + 1);
    ctx.lineTo(vx + vw - 3, vy + vh + 1);
    ctx.moveTo(vx + 3, vy - 1);
    ctx.lineTo(vx + vw - 3, vy - 1);
    ctx.stroke();

    const grad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
    grad.addColorStop(0, "#ef4444");
    grad.addColorStop(1, "#991b1b");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, 9);
    ctx.fill();

    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2;
    ctx.strokeRect(vx + 4, vy + 4, vw - 8, vh - 8);

    const sackX = dir === 1 ? vx + vw * 0.28 : vx + vw * 0.72;
    ctx.fillStyle = "#16a34a";
    ctx.beginPath();
    ctx.arc(sackX, vy + vh * 0.5, vh * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(sackX - 3, vy + vh * 0.32, 6, vh * 0.36);
  } else if (style === "truck") {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(vx + 8, vy - 2, 10, vh + 4);
    ctx.fillRect(vx + vw - 18, vy - 2, 10, vh + 4);

    const cabW = vw * 0.3;
    const boxX = dir === 1 ? vx : vx + cabW;
    const cabX = dir === 1 ? vx + vw - cabW : vx;
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.roundRect(boxX, vy, vw - cabW, vh, 6);
    ctx.fill();
    ctx.fillStyle = "#93c5fd";
    ctx.fillRect(boxX + 4, vy + vh * 0.42, vw - cabW - 8, 4);

    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.roundRect(cabX, vy + 2, cabW, vh - 4, 6);
    ctx.fill();
    ctx.fillStyle = "#bae6fd";
    const windX = dir === 1 ? cabX + cabW * 0.45 : cabX + 3;
    ctx.fillRect(windX, vy + 5, cabW * 0.4, vh - 10);
  } else {
    const grad = ctx.createLinearGradient(vx, vy, vx, vy + vh);
    grad.addColorStop(0, "#fbbf24");
    grad.addColorStop(1, "#d97706");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(vx, vy, vw, vh, 6);
    ctx.fill();

    ctx.fillStyle = "#cbd5e1";
    const bladeX = dir === 1 ? vx + vw - 3 : vx - 4;
    ctx.fillRect(bladeX, vy - 3, 7, vh + 6);

    const pulse = 0.5 + 0.5 * Math.sin(animTime * 14);
    ctx.fillStyle = `rgba(254, 240, 138, ${0.5 + pulse * 0.5})`;
    ctx.shadowColor = "#f59e0b";
    ctx.shadowBlur = 10 * pulse;
    ctx.beginPath();
    ctx.arc(vx + vw * 0.5, vy + vh * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = "#fef9c3";
  const lx = dir === 1 ? vx + vw - 4 : vx + 1;
  ctx.fillRect(lx, vy + 4, 3, 5);
  ctx.fillRect(lx, vy + vh - 9, 3, 5);

  ctx.restore();
}

function drawReindeer(
  ctx: CanvasRenderingContext2D,
  world: ReindeerWorld,
  x: number,
  y: number,
  hopArc: number
): void {
  const { player, animTime, tileSize } = world;
  ctx.save();

  const hopFactor = Math.sin(player.hopT * Math.PI);
  const breathe = player.hopT >= 1 ? Math.sin(animTime * 5) * 0.035 : 0;
  const scaleX = (1 - hopFactor * 0.14) * (1 + breathe);
  const scaleY = (1 + hopFactor * 0.18) * (1 - breathe);
  const tilt = player.facing === "left" ? -0.14 : player.facing === "right" ? 0.14 : 0;

  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(
    x,
    y + tileSize * 0.24,
    tileSize * (0.28 - hopFactor * 0.06),
    tileSize * (0.14 - hopFactor * 0.03),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  ctx.translate(x, y - hopArc);
  ctx.rotate(tilt);

  const s = tileSize / 48;
  ctx.scale(s * scaleX, s * scaleY);

  const kick = hopFactor * 4.5;
  ctx.fillStyle = "#451a03";
  ctx.fillRect(-8, 10 - kick * 0.5, 4.5, 6);
  ctx.fillRect(3.5, 10 + kick * 0.4, 4.5, 6);

  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.arc(0, 14, 3.2, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(0, -4, 0, 14);
  bodyGrad.addColorStop(0, "#b45309");
  bodyGrad.addColorStop(1, "#78350f");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-11, -4, 22, 18, 7);
  ctx.fill();

  ctx.fillStyle = "#16a34a";
  ctx.fillRect(-11, -3, 22, 4.5);
  const scarfWag = Math.sin(animTime * 10) * 2;
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(5, -1, 4, 7 + scarfWag * 0.4);

  ctx.fillStyle = "#92400e";
  ctx.beginPath();
  ctx.ellipse(-9, -12, 4, 2.5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(9, -12, 4, 2.5, 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#b45309";
  ctx.beginPath();
  ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2.3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5, -17);
  ctx.lineTo(-9, -23);
  ctx.moveTo(-7, -20);
  ctx.lineTo(-4, -22);
  ctx.moveTo(5, -17);
  ctx.lineTo(9, -23);
  ctx.moveTo(7, -20);
  ctx.lineTo(4, -22);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.arc(-3.2, -12.5, 1.4, 0, Math.PI * 2);
  ctx.arc(3.2, -12.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  const nosePulse = 0.75 + 0.25 * Math.sin(animTime * 8);
  const noseHalo = ctx.createRadialGradient(0, -8.5, 1, 0, -8.5, 12 * nosePulse);
  noseHalo.addColorStop(0, "rgba(239, 68, 68, 0.75)");
  noseHalo.addColorStop(1, "rgba(239, 68, 68, 0)");
  ctx.fillStyle = noseHalo;
  ctx.beginPath();
  ctx.arc(0, -8.5, 12 * nosePulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(0, -8.5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fecaca";
  ctx.beginPath();
  ctx.arc(-1, -9.5, 1.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderReindeerWorld(
  ctx: CanvasRenderingContext2D,
  world: ReindeerWorld,
  dpr: number
): void {
  const { width, height, tileSize, cameraRow, lanes, player, particles, snowflakes, animTime } =
    world;

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = "#081326";
  ctx.fillRect(0, 0, width, height);

  const boardW = COLS * tileSize;
  const offsetX = (width - boardW) / 2;

  const minVisibleRow = Math.floor(cameraRow) - 6;
  const maxVisibleRow = Math.floor(cameraRow) + 16;

  for (let r = maxVisibleRow; r >= minVisibleRow; r--) {
    const lane = lanes.get(r);
    if (!lane) continue;
    const topY = worldToScreen(world, 0, r).y - tileSize * 0.5;

    if (lane.type === "snow") {
      const snowGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
      if (r % 2 === 0) {
        snowGrad.addColorStop(0, "#eff6ff");
        snowGrad.addColorStop(1, "#dbeafe");
      } else {
        snowGrad.addColorStop(0, "#f1f5f9");
        snowGrad.addColorStop(1, "#e2e8f0");
      }
      ctx.fillStyle = snowGrad;
      ctx.fillRect(0, topY, width, tileSize + 1);

      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      for (let c = 0; c < COLS; c++) {
        const sx = offsetX + (c + 0.25 + ((r * 7 + c * 13) % 5) * 0.1) * tileSize;
        const sy = topY + ((r * 11 + c * 5) % 4 + 1) * (tileSize * 0.18);
        ctx.fillRect(sx, sy, 3, 2);
      }

      ctx.fillStyle = "rgba(15, 23, 42, 0.28)";
      ctx.fillRect(0, topY, offsetX, tileSize + 1);
      ctx.fillRect(offsetX + boardW, topY, width - (offsetX + boardW), tileSize + 1);

      for (const c of lane.obstacles) {
        const p = worldToScreen(world, c, r);
        drawDecoratedTree(ctx, p.x, p.y, tileSize, animTime);
      }
    } else if (lane.type === "road") {
      const roadGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
      roadGrad.addColorStop(0, "#0f172a");
      roadGrad.addColorStop(0.5, "#1e293b");
      roadGrad.addColorStop(1, "#0f172a");
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, topY, width, tileSize + 1);

      ctx.fillStyle = "rgba(226, 232, 240, 0.25)";
      ctx.fillRect(0, topY, width, 2);
      ctx.fillRect(0, topY + tileSize - 2, width, 2);

      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.moveTo(0, topY + tileSize * 0.5);
      ctx.lineTo(width, topY + tileSize * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      for (const v of lane.vehicles) {
        const vx = offsetX + v.x * tileSize;
        const vw = v.len * tileSize;
        const vy = topY + tileSize * 0.16;
        const vh = tileSize * 0.68;
        drawVehicle(ctx, vx, vy, vw, vh, v.style, lane.dir, tileSize, animTime);
      }
    } else if (lane.type === "river") {
      const waterGrad = ctx.createLinearGradient(0, topY, 0, topY + tileSize);
      waterGrad.addColorStop(0, "#0c4a6e");
      waterGrad.addColorStop(0.5, "#0284c7");
      waterGrad.addColorStop(1, "#075985");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, topY, width, tileSize + 1);

      const spacing = 96;
      const flowShift = (((animTime * lane.speed * tileSize * 0.55) % spacing) + spacing) % spacing;
      ctx.strokeStyle = "rgba(186, 230, 253, 0.24)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      const bandY = [topY + tileSize * 0.28, topY + tileSize * 0.72];
      for (let b = 0; b < 2; b++) {
        const wy = bandY[b];
        const phaseOffset = b * (spacing * 0.5);
        ctx.beginPath();
        for (let wx = -spacing + ((flowShift + phaseOffset) % spacing); wx < width + spacing; wx += spacing) {
          ctx.moveTo(wx, wy);
          ctx.lineTo(wx + 28, wy);
        }
        ctx.stroke();
      }

      const glintSpacing = 140;
      const glintShift =
        (((animTime * lane.speed * tileSize * 0.7) % glintSpacing) + glintSpacing) % glintSpacing;
      ctx.fillStyle = "rgba(224, 242, 254, 0.35)";
      const glintY = topY + tileSize * 0.5;
      for (let gx = -glintSpacing + glintShift; gx < width + glintSpacing; gx += glintSpacing) {
        ctx.fillRect(gx, glintY, 12, 2);
      }

      ctx.fillStyle = "rgba(224, 242, 254, 0.38)";
      ctx.fillRect(0, topY, width, 3);
      ctx.fillRect(0, topY + tileSize - 3, width, 3);

      for (const f of lane.floes) {
        const fx = offsetX + f.x * tileSize;
        const fw = f.len * tileSize;
        const fy = topY + 6;
        const fh = tileSize - 12;
        const rCap = Math.min(9, fh * 0.35);

        ctx.fillStyle = "rgba(7, 89, 133, 0.65)";
        ctx.beginPath();
        ctx.roundRect(fx + 2, fy + 4, fw - 4, fh, rCap);
        ctx.fill();

        const logGrad = ctx.createLinearGradient(fx, fy, fx, fy + fh);
        logGrad.addColorStop(0, "#92400e");
        logGrad.addColorStop(0.42, "#78350f");
        logGrad.addColorStop(1, "#451a03");
        ctx.fillStyle = logGrad;
        ctx.beginPath();
        ctx.roundRect(fx + 2, fy, fw - 4, fh - 1, rCap);
        ctx.fill();

        ctx.strokeStyle = "rgba(69, 26, 3, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fx + 14, fy + fh * 0.36);
        ctx.lineTo(fx + fw * 0.45, fy + fh * 0.36);
        ctx.moveTo(fx + fw * 0.35, fy + fh * 0.66);
        ctx.lineTo(fx + fw - 16, fy + fh * 0.66);
        ctx.stroke();

        const endX = lane.dir === 1 ? fx + fw - 8 : fx + 8;
        ctx.fillStyle = "#d97706";
        ctx.beginPath();
        ctx.ellipse(endX, fy + fh * 0.5, 4.5, fh * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#92400e";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(endX, fy + fh * 0.5, 2.2, fh * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "rgba(248, 250, 252, 0.72)";
        ctx.beginPath();
        ctx.roundRect(fx + 10, fy + 1, fw - 20, 4, 2);
        ctx.fill();

        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(fx + 2, fy, fw - 4, fh - 1, rCap);
        ctx.stroke();
      }
    } else if (lane.type === "rail") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(0, topY, width, tileSize + 1);
      ctx.fillStyle = "#78350f";
      for (let tx = 0; tx < width; tx += 18) {
        ctx.fillRect(tx, topY + 6, 6, tileSize - 12);
      }
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(0, topY + 10, width, 3.5);
      ctx.fillRect(0, topY + tileSize - 13.5, width, 3.5);

      if (lane.warning) {
        const flash = Math.floor(animTime * 8) % 2 === 0;
        ctx.fillStyle = flash ? "#ef4444" : "#7f1d1d";
        ctx.shadowColor = "#ef4444";
        ctx.shadowBlur = flash ? 14 : 0;
        ctx.beginPath();
        ctx.arc(offsetX + 14, topY + tileSize * 0.5, 7, 0, Math.PI * 2);
        ctx.arc(offsetX + boardW - 14, topY + tileSize * 0.5, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      if (lane.trainActive) {
        const tx = offsetX + lane.trainX * tileSize;
        const tw = 10 * tileSize;
        const ty = topY + 4;
        const th = tileSize - 8;

        const headX = lane.dir === 1 ? tx + tw : tx;
        const beamLen = tileSize * 2.4;
        const beam = ctx.createLinearGradient(headX, 0, headX + lane.dir * beamLen, 0);
        beam.addColorStop(0, "rgba(254, 240, 138, 0.55)");
        beam.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(headX, ty + 4);
        ctx.lineTo(headX + lane.dir * beamLen, ty - 14);
        ctx.lineTo(headX + lane.dir * beamLen, ty + th + 14);
        ctx.lineTo(headX, ty + th - 4);
        ctx.closePath();
        ctx.fill();

        const trainGrad = ctx.createLinearGradient(tx, ty, tx, ty + th);
        trainGrad.addColorStop(0, "#1d4ed8");
        trainGrad.addColorStop(0.5, "#1e3a8a");
        trainGrad.addColorStop(1, "#0f172a");
        ctx.fillStyle = trainGrad;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, th, 7);
        ctx.fill();

        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(tx + 6, ty + 2, tw - 12, 3);

        ctx.fillStyle = "#fef08a";
        for (let wx = tx + 16; wx < tx + tw - 24; wx += 32) {
          ctx.beginPath();
          ctx.roundRect(wx, ty + 9, 17, th - 18, 3);
          ctx.fill();
        }

        const stackX = lane.dir === 1 ? tx + tw - 22 : tx + 22;
        ctx.fillStyle = "rgba(241, 245, 249, 0.55)";
        for (let i = 0; i < 4; i++) {
          const puffOffset = (animTime * 90 + i * 28) % 110;
          ctx.beginPath();
          ctx.arc(
            stackX - lane.dir * puffOffset,
            ty + th * 0.5 - Math.sin(puffOffset * 0.08) * 5,
            4 + i * 2,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    }

    if (lane.bellCol !== null) {
      const bp = worldToScreen(world, lane.bellCol, r);
      const bob = Math.sin(animTime * 5 + r) * 3;
      const spinW = 0.72 + 0.28 * Math.abs(Math.cos(animTime * 4 + r));
      ctx.save();
      ctx.translate(bp.x, bp.y + bob);
      ctx.scale(spinW, 1);

      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(0, 0, tileSize * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, tileSize * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (Math.round(player.row) === r && world.phase !== "DEAD") {
      const pScreen = worldToScreen(world, player.col, player.row);
      const hopArc = Math.sin(player.hopT * Math.PI) * (tileSize * 0.35);
      drawReindeer(ctx, world, pScreen.x, pScreen.y, hopArc);
    }
  }

  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  for (const f of snowflakes) {
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
