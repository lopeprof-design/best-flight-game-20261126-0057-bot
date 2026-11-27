// The instrument panel: an artificial horizon, airspeed and altitude tapes,
// a compass strip, fuel and throttle, and the warnings that keep a pilot alive.
// Instruments are drawn lit — warm glass at night, crisp daylight by day.

import { WORLD } from './config.js';
import { clamp, wrapAngle } from './random.js';

function panel(ctx, x, y, w, h, night) {
  ctx.save();
  ctx.fillStyle = night ? 'rgba(8, 14, 26, 0.82)' : 'rgba(10, 18, 32, 0.72)';
  ctx.strokeStyle = night ? 'rgba(255, 214, 140, 0.5)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function tape(ctx, x, y, w, h, value, step, unit, night, fmt) {
  panel(ctx, x, y, w, h, night);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  const centre = y + h / 2;
  const pxPerUnit = h / (step * 6);
  const base = Math.floor(value / step) * step;
  for (let v = base - step * 3; v <= base + step * 3; v += step) {
    const yy = centre - (v - value) * pxPerUnit;
    if (yy < y + 4 || yy > y + h - 4) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x + 4, yy, v % (step * 2) === 0 ? 12 : 7, 1);
    if (v % (step * 2) === 0) ctx.fillText(String(v), x + 20, yy + 4);
  }
  ctx.restore();
  // Current value, boxed in the middle.
  ctx.save();
  ctx.fillStyle = night ? '#ffb400' : '#ffe9a8';
  ctx.fillRect(x - 2, centre - 11, w + 4, 22);
  ctx.fillStyle = '#101826';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(fmt(value) + unit, x + w / 2, centre + 5);
  ctx.restore();
}

export function drawCompass(ctx, heading, night) {
  const w = 420;
  const h = 30;
  const x = (WORLD.width - w) / 2;
  const y = 14;
  panel(ctx, x, y, w, h, night);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const pxPerRad = w / (Math.PI * 0.9);
  const degs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let d = -180; d <= 540; d += 15) {
    const rel = wrapAngle(((d * Math.PI) / 180) - heading);
    const sx = WORLD.width / 2 + rel * pxPerRad;
    if (sx < x - 10 || sx > x + w + 10) continue;
    const major = d % 45 === 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(sx, y + h - (major ? 12 : 7));
    ctx.lineTo(sx, y + h);
    ctx.stroke();
    if (major) {
      const label = degs[((Math.round(d / 45) % 8) + 8) % 8];
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx, y + 13);
    }
  }
  ctx.restore();
  // Heading bug in the middle.
  ctx.fillStyle = night ? '#ffb400' : '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(WORLD.width / 2 - 7, y + h);
  ctx.lineTo(WORLD.width / 2 + 7, y + h);
  ctx.lineTo(WORLD.width / 2, y + h - 8);
  ctx.closePath();
  ctx.fill();
  const deg = Math.round(((heading * 180) / Math.PI % 360) + 360) % 360;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(deg).padStart(3, '0')}°`, WORLD.width / 2, y + h + 18);
}

export function drawHorizon(ctx, pitch, roll, night) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height - 92;
  const r = 62;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-roll);
  const pitchPx = clamp(pitch, -0.6, 0.6) * 130;
  ctx.translate(0, pitchPx);
  // Sky half and ground half of the attitude ball.
  ctx.fillStyle = night ? '#16233d' : '#5ea3d8';
  ctx.fillRect(-r - 4, -r - 4, (r + 4) * 2, r + 4);
  ctx.fillStyle = night ? '#3a2a18' : '#8a6a42';
  ctx.fillRect(-r - 4, 0, (r + 4) * 2, r + 4);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.lineTo(r, 0);
  ctx.stroke();
  // Pitch ladder.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  ctx.font = '9px monospace';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  for (const deg of [-20, -10, 10, 20]) {
    const yy = -deg * 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, yy);
    ctx.lineTo(18, yy);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed wings and the bezel.
  ctx.save();
  ctx.strokeStyle = night ? '#ffb400' : '#ffe9a8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.moveTo(cx + 12, cy);
  ctx.lineTo(cx + 34, cy);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + r + 14);
  ctx.restore();
}

export function drawHud(ctx, s, night) {
  // Airspeed (left) and altitude (right) tapes.
  tape(ctx, 18, 120, 92, 220, s.speed * 1.94, 10, ' kt', night, (v) => String(Math.round(v)));
  tape(ctx, WORLD.width - 110, 120, 92, 220, s.altitude * 3.28, 100, ' ft', night, (v) => String(Math.round(v)));
  drawCompass(ctx, s.heading, night);
  drawHorizon(ctx, s.pitch, s.roll, night);

  // Fuel and throttle, bottom left.
  panel(ctx, 18, WORLD.height - 96, 190, 78, night);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 30, WORLD.height - 74);
  const fuelW = 150;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(30, WORLD.height - 66, fuelW, 12);
  ctx.fillStyle = s.fuel < 20 ? '#ff4d4d' : s.fuel < 45 ? '#ffb400' : '#37d67a';
  ctx.fillRect(30, WORLD.height - 66, fuelW * clamp(s.fuel / 100, 0, 1), 12);
  ctx.fillStyle = '#fff';
  ctx.fillText(`THR ${Math.round(s.throttle * 100)}%`, 30, WORLD.height - 36);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(30, WORLD.height - 30, fuelW, 8);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillRect(30, WORLD.height - 30, fuelW * s.throttle, 8);
  ctx.restore();

  // Score and mission progress, top left.
  panel(ctx, 18, 14, 220, 66, night);
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SKOR  ${s.score}`, 30, 38);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`Cincin  ${s.ringsPassed}/${s.ringsTotal}`, 30, 58);
  ctx.fillText(s.missionName, 30, 74 - 0 + 0);
  ctx.restore();

  // Next-ring distance, top right.
  if (s.nextRingDist != null) {
    panel(ctx, WORLD.width - 238, 14, 220, 44, night);
    ctx.save();
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`CINCIN BERIKUTNYA  ${s.nextRingDist} m`, WORLD.width - 128, 42);
    ctx.restore();
  }

  // Warnings, centre-top under the compass.
  if (s.warning) {
    ctx.save();
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    const blink = 0.6 + 0.4 * Math.sin(s.timeSec * 8);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff4d4d';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 5;
    ctx.strokeText(s.warning, WORLD.width / 2, 96);
    ctx.fillText(s.warning, WORLD.width / 2, 96);
    ctx.restore();
  }

  // Flight-path marker: a small circle where the nose is actually going.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(WORLD.width / 2, WORLD.height * 0.62 - s.pitch * 26, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(WORLD.width / 2 - 16, WORLD.height * 0.62 - s.pitch * 26);
  ctx.lineTo(WORLD.width / 2 - 8, WORLD.height * 0.62 - s.pitch * 26);
  ctx.moveTo(WORLD.width / 2 + 8, WORLD.height * 0.62 - s.pitch * 26);
  ctx.lineTo(WORLD.width / 2 + 16, WORLD.height * 0.62 - s.pitch * 26);
  ctx.moveTo(WORLD.width / 2, WORLD.height * 0.62 - s.pitch * 26 - 16);
  ctx.lineTo(WORLD.width / 2, WORLD.height * 0.62 - s.pitch * 26 - 8);
  ctx.stroke();
  ctx.restore();
}
