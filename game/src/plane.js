// The aircraft, drawn from behind in chase view: a small high-wing
// mail plane with a spinning propeller, navigation lights and a
// landing-light cone. It banks with the roll and bobs gently with speed.

import { WORLD } from './config.js';

// Draw the plane sprite centred at (cx, cy), scaled to `scale`,
// banked by `roll` radians. `timeSec` spins the propeller.
export function drawPlane(ctx, cx, cy, scale, roll, pitch, timeSec, night) {
  ctx.save();
  ctx.translate(cx, cy + pitch * 26);
  ctx.rotate(roll);
  ctx.scale(scale, scale);

  // Propeller wash: a translucent disc ahead of the nose.
  const propAngle = timeSec * 34;
  ctx.save();
  ctx.translate(0, -2);
  ctx.fillStyle = 'rgba(200, 210, 225, 0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40, 46, 58, 0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i++) {
    const a = propAngle + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
    ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c3340';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tailplane and fin, behind the wings.
  ctx.fillStyle = '#b8433a';
  ctx.beginPath();
  ctx.moveTo(-46, 34);
  ctx.lineTo(46, 34);
  ctx.lineTo(38, 44);
  ctx.lineTo(-38, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f2f28';
  ctx.beginPath();
  ctx.moveTo(-4, 30);
  ctx.lineTo(4, 30);
  ctx.lineTo(10, 52);
  ctx.lineTo(-10, 52);
  ctx.closePath();
  ctx.fill();

  // Fuselage: a tapered mail-plane body, cream with a red cheatline.
  ctx.fillStyle = '#f2e8d5';
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(16, -30, 15, 6);
  ctx.quadraticCurveTo(14, 34, 8, 52);
  ctx.lineTo(-8, 52);
  ctx.quadraticCurveTo(-14, 34, -15, 6);
  ctx.quadraticCurveTo(-16, -30, 0, -46);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b8433a';
  ctx.fillRect(-15, 8, 30, 7);
  // Cabin windows, lit warm at night.
  ctx.fillStyle = night ? '#ffd98a' : '#7fb2d9';
  ctx.beginPath();
  ctx.moveTo(-8, -26);
  ctx.lineTo(8, -26);
  ctx.lineTo(11, -8);
  ctx.lineTo(-11, -8);
  ctx.closePath();
  ctx.fill();
  // Mail pouch emblem on the tail.
  ctx.fillStyle = '#f2e8d5';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 46);

  // Main wing, spanning the frame.
  ctx.fillStyle = '#d8433a';
  ctx.beginPath();
  ctx.moveTo(-118, -6);
  ctx.quadraticCurveTo(-70, -18, -16, -12);
  ctx.lineTo(16, -12);
  ctx.quadraticCurveTo(70, -18, 118, -6);
  ctx.lineTo(112, 6);
  ctx.quadraticCurveTo(60, -2, 14, 2);
  ctx.lineTo(-14, 2);
  ctx.quadraticCurveTo(-60, -2, -112, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2e8d5';
  ctx.fillRect(-118, -3, 10, 4);
  ctx.fillRect(108, -3, 10, 4);

  // Navigation lights: red port, green starboard, white strobe.
  const strobe = 0.5 + 0.5 * Math.sin(timeSec * 6);
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(-116, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2eff5e';
  ctx.beginPath();
  ctx.arc(116, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.75 * strobe})`;
  ctx.beginPath();
  ctx.arc(0, 54, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Landing-light cone at night, spilling ahead of the nose.
  if (night) {
    const cone = ctx.createLinearGradient(0, -40, 0, -190);
    cone.addColorStop(0, 'rgba(255, 240, 190, 0.20)');
    cone.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(-8, -40);
    ctx.lineTo(8, -40);
    ctx.lineTo(46, -190);
    ctx.lineTo(-46, -190);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Where the plane sits on screen: just below centre so the sky and the
// runway ahead stay in frame.
export function planeScreenPos() {
  return { x: WORLD.width / 2, y: WORLD.height * 0.62 };
}
