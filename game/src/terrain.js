// Terrain: a heightfield valley with a winding river, a runway strip,
// and the 3D projection that turns world points into screen points.
// The camera sits at the aircraft and looks along its heading and pitch.

import { WORLD, SKIES } from './config.js';
import { clamp, lerp, smoothNoise, hash2 } from './random.js';

// The river meanders east-west as it runs north: a sine bend, fixed forever.
export function riverX(z) {
  return 260 * Math.sin(z * 0.0011) + 120 * Math.sin(z * 0.0029 + 1.7);
}

// Runway 09: a flat asphalt strip at the valley floor, heading north.
export const RUNWAY = { x: 0, z0: 60, z1: 560, halfWidth: 16, heading: 0 };

export function terrainHeight(x, z) {
  // Rolling hills from layered noise, rising into mountains far from the valley.
  const hills =
    smoothNoise(x * 0.0016, z * 0.0016) * 46 +
    smoothNoise(x * 0.004 + 9, z * 0.004 + 4) * 18 +
    smoothNoise(x * 0.011 + 31, z * 0.011 + 17) * 5;
  const distFromValley = Math.abs(x - riverX(z));
  const mountain = Math.pow(clamp((Math.abs(x) - 700) / 900, 0, 1), 2) * 260;
  const valleyFloor = lerp(hills, 2, clamp(1 - distFromValley / 420, 0, 1));
  let h = valleyFloor + mountain;
  // The runway strip is graded flat.
  const onStrip =
    clamp(1 - Math.abs(x - RUNWAY.x) / 60, 0, 1) *
    clamp(1 - Math.abs(z - (RUNWAY.z0 + RUNWAY.z1) / 2) / 380, 0, 1);
  h = lerp(h, 0, onStrip);
  return h;
}

// Project a world point into screen space from the camera.
// cam: {x, y, z, heading, pitch, roll}. Returns null when behind the camera.
export function project(cam, wx, wy, wz, out) {
  const dx = wx - cam.x;
  const dy = wy - cam.y;
  const dz = wz - cam.z;
  const ch = Math.cos(cam.heading);
  const sh = Math.sin(cam.heading);
  // Rotate into camera space: forward is +z in this frame.
  const fx = dx * ch - dz * sh;
  const fz = dx * sh + dz * ch;
  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const py = dy * cp - fz * sp;
  const pz = dy * sp + fz * cp;
  if (pz < WORLD.near) return null;
  const f = WORLD.focal;
  let sx = (fx / pz) * f;
  let sy = -(py / pz) * f;
  // Roll the screen around its centre.
  const cr = Math.cos(cam.roll);
  const sr = Math.sin(cam.roll);
  const rx = sx * cr - sy * sr;
  const ry = sx * sr + sy * cr;
  out.x = WORLD.width / 2 + rx;
  out.y = WORLD.height / 2 + ry;
  out.d = pz;
  return out;
}

function shade(base, tint, night) {
  // base: [r,g,b]; tint darkens the ground at dusk and night.
  const t = night ? 0.42 : tint;
  return `rgb(${Math.round(base[0] * t)},${Math.round(base[1] * t)},${Math.round(base[2] * t)})`;
}

function groundColor(h, nearRiver, night, tint) {
  if (nearRiver) return shade([74, 116, 168], tint, night); // river water
  if (h > 150) return shade([232, 236, 240], tint, night); // snow caps
  if (h > 95) return shade([122, 116, 104], tint, night); // bare rock
  if (h > 55) return shade([96, 128, 74], tint, night); // high scrub
  if (h > 22) return shade([74, 138, 66], tint, night); // meadow
  if (h > 8) return shade([104, 148, 72], tint, night); // low fields
  return shade([126, 158, 82], tint, night); // valley floor
}

// Draw the sky, sun/moon, stars and distant ridge silhouettes.
export function drawSky(ctx, sky, cam, timeSec) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.55, sky.mid);
  g.addColorStop(0.78, sky.low);
  g.addColorStop(1, sky.haze);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  const horizonY = WORLD.height / 2 - Math.tan(cam.pitch) * WORLD.focal;
  const roll = cam.roll;
  // Sun or moon, placed by heading so turning the aircraft moves it.
  const sunHeading = Math.atan2(
    sky.sunX - 0.5,
    0.5,
  );
  const rel = sunHeading - cam.heading;
  const sunScreenX = WORLD.width / 2 + Math.tan(rel) * WORLD.focal;
  const sunScreenY = horizonY - (0.5 - sky.sunY) * WORLD.height * 0.9;
  ctx.save();
  ctx.translate(sunScreenX, sunScreenY);
  ctx.rotate(roll * 0.2);
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-90, -90, 180, 180);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(0, 0, sky.night ? 22 : 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (sky.night) {
    // Stars: fixed points on the dome, dimmed near the horizon glow.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 130; i++) {
      const sx = hash2(i, 7) * WORLD.width;
      const sy = hash2(i, 13) * WORLD.height * 0.55;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 0.7 + i));
      ctx.globalAlpha = tw * (0.25 + hash2(i, 21) * 0.6);
      ctx.fillRect(sx, sy, hash2(i, 29) > 0.85 ? 2 : 1, hash2(i, 29) > 0.85 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  // Three ridge silhouettes, parallaxed by heading and rolled with the aircraft.
  const ridges = [
    { depth: 0.12, color: sky.night ? '#0e1a30' : '#6d7f9e', amp: 46, base: 0.46 },
    { depth: 0.22, color: sky.night ? '#0a1424' : '#55688a', amp: 70, base: 0.52 },
    { depth: 0.38, color: sky.night ? '#060d1a' : '#3d4f73', amp: 96, base: 0.58 },
  ];
  for (const ridge of ridges) {
    ctx.save();
    ctx.translate(WORLD.width / 2, horizonY);
    ctx.rotate(roll * ridge.depth * 2);
    ctx.translate(-WORLD.width / 2, -horizonY);
    ctx.fillStyle = ridge.color;
    ctx.beginPath();
    ctx.moveTo(-20, horizonY + 2);
    const offset = cam.heading * WORLD.focal * ridge.depth;
    for (let sx = -20; sx <= WORLD.width + 20; sx += 16) {
      const n = smoothNoise((sx + offset) * 0.004 * (1 + ridge.depth), ridge.depth * 91);
      const y = horizonY - ridge.base * 40 - n * ridge.amp + ridge.amp * 0.4;
      ctx.lineTo(sx, y);
    }
    // Close along the horizon, never down to the bottom of the frame:
    // the ground, not the ridge, owns everything below the horizon.
    ctx.lineTo(WORLD.width + 20, horizonY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return horizonY;
}

// A flat valley floor under the horizon, so the ground mesh's far edge
// and any gap near the camera read as ground, never as sky or ridge.
export function drawGroundBase(ctx, sky, horizonY) {
  const tint = sky.night ? 0.42 : sky.groundTint;
  ctx.fillStyle = `rgb(${Math.round(126 * tint)},${Math.round(158 * tint)},${Math.round(82 * tint)})`;
  ctx.fillRect(0, Math.max(0, horizonY), WORLD.width, WORLD.height - Math.max(0, horizonY));
}

// Draw the ground mesh: rows ahead of the camera, far to near.
export function drawGround(ctx, sky, cam, hazeAlpha) {
  const step = WORLD.gridStep;
  const rows = WORLD.gridRows;
  const cols = WORLD.gridCols;
  const p = { x: 0, y: 0, d: 0 };
  const q = { x: 0, y: 0, d: 0 };
  const ch = Math.cos(cam.heading);
  const sh = Math.sin(cam.heading);
  // The mesh is anchored to the aircraft's cell so it never slides.
  const ahead0 = Math.floor((cam.z + 40) / step) * step;
  const side0 = Math.floor(cam.x / step) * step;
  for (let r = rows - 1; r >= 0; r--) {
    const z = ahead0 + r * step;
    const dz = z - cam.z;
    if (dz < 6) continue;
    const fade = clamp(1 - dz / WORLD.far, 0, 1);
    for (let c = -cols; c < cols; c++) {
      const x = side0 + c * step;
      const x2 = x + step;
      const h00 = terrainHeight(x, z);
      const h10 = terrainHeight(x2, z);
      const h01 = terrainHeight(x, z + step);
      const h11 = terrainHeight(x2, z + step);
      const a = project(cam, x, h00, z, p);
      if (!a) continue;
      const b = project(cam, x2, h10, z, q);
      if (!b) continue;
      const p2 = { x: p.x, y: p.y, d: p.d };
      const q2 = { x: q.x, y: q.y, d: q.d };
      project(cam, x, h01, z + step, p);
      project(cam, x2, h11, z + step, q);
      const riverHere = false;
      const onRunway = false;
      let fill;
      if (onRunway) {
        fill = shade([52, 54, 60], sky.groundTint, sky.night);
      } else {
        const hAvg = (h00 + h10 + h01 + h11) / 4;
        fill = groundColor(hAvg, riverHere, sky.night, sky.groundTint);
      }
      ctx.fillStyle = fill;
      // Inflate the quad a hair around its centre so neighbouring
      // quads never leave a hairline seam between them.
      const cxq = (p2.x + q2.x + q.x + p.x) / 4;
      const cyq = (p2.y + q2.y + q.y + p.y) / 4;
      const inflate = (px, py) => [
        px + (px - cxq) * 0.004 + Math.sign(px - cxq) * 0.6,
        py + (py - cyq) * 0.004 + Math.sign(py - cyq) * 0.6,
      ];
      const [ax, ay] = inflate(p2.x, p2.y);
      const [bx, by] = inflate(q2.x, q2.y);
      const [ccx, ccy] = inflate(q.x, q.y);
      const [dx, dy] = inflate(p.x, p.y);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(ccx, ccy);
      ctx.lineTo(dx, dy);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// The river as a smooth ribbon, drawn after the ground mesh so it winds
// through the valley instead of painting whole grid cells blue.
export function drawRiver(ctx, sky, cam) {
  const step = WORLD.gridStep;
  const ahead0 = Math.floor((cam.z + 40) / step) * step;
  const water = sky.night ? 'rgb(28, 52, 92)' : 'rgb(74, 116, 168)';
  const glint = sky.night ? 'rgba(232, 238, 252, 0.35)' : 'rgba(255,255,255,0.25)';
  for (let r = WORLD.gridRows - 1; r >= 0; r--) {
    const z = ahead0 + r * step;
    if (z - cam.z < 6) continue;
    const cx0 = riverX(z);
    const cx1 = riverX(z + step);
    const a = project(cam, cx0 - 15, terrainHeight(cx0 - 15, z) + 0.6, z, { x: 0, y: 0, d: 0 });
    const b = project(cam, cx0 + 15, terrainHeight(cx0 + 15, z) + 0.6, z, { x: 0, y: 0, d: 0 });
    const c = project(cam, cx1 + 15, terrainHeight(cx1 + 15, z + step) + 0.6, z + step, { x: 0, y: 0, d: 0 });
    const d = project(cam, cx1 - 15, terrainHeight(cx1 - 15, z + step) + 0.6, z + step, { x: 0, y: 0, d: 0 });
    if (!a || !b || !c || !d) continue;
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    // A glint line down the middle of the water.
    const g1 = project(cam, cx0, terrainHeight(cx0, z) + 0.8, z, { x: 0, y: 0, d: 0 });
    const g2 = project(cam, cx1, terrainHeight(cx1, z + step) + 0.8, z + step, { x: 0, y: 0, d: 0 });
    if (g1 && g2) {
      ctx.strokeStyle = glint;
      ctx.lineWidth = Math.max(1, 500 / g1.d);
      ctx.beginPath();
      ctx.moveTo(g1.x, g1.y);
      ctx.lineTo(g2.x, g2.y);
      ctx.stroke();
    }
  }
}

// Runway 09 as its own strip: asphalt, centre dashes and threshold bars,
// projected exactly 32 m wide instead of painted onto grid cells.
export function drawRunway(ctx, sky, cam) {
  const step = WORLD.gridStep;
  const ahead0 = Math.floor((cam.z + 40) / step) * step;
  const asphalt = shade([52, 54, 60], sky.groundTint, sky.night);
  for (let r = WORLD.gridRows - 1; r >= 0; r--) {
    const z = ahead0 + r * step;
    if (z + step < RUNWAY.z0 || z > RUNWAY.z1) continue;
    const za = Math.max(z, RUNWAY.z0);
    const zb = Math.min(z + step, RUNWAY.z1);
    const a = project(cam, RUNWAY.x - RUNWAY.halfWidth, 0.4, za, { x: 0, y: 0, d: 0 });
    const b = project(cam, RUNWAY.x + RUNWAY.halfWidth, 0.4, za, { x: 0, y: 0, d: 0 });
    const c = project(cam, RUNWAY.x + RUNWAY.halfWidth, 0.4, zb, { x: 0, y: 0, d: 0 });
    const d = project(cam, RUNWAY.x - RUNWAY.halfWidth, 0.4, zb, { x: 0, y: 0, d: 0 });
    if (!a || !b || !c || !d) continue;
    ctx.fillStyle = asphalt;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    // Centre dashes, one per 40 m of runway.
    const seg = Math.floor(za / 40);
    if (seg % 2 === 0) {
      const m1 = project(cam, RUNWAY.x, 0.5, za + 4, { x: 0, y: 0, d: 0 });
      const m2 = project(cam, RUNWAY.x, 0.5, Math.min(zb - 4, za + 36), { x: 0, y: 0, d: 0 });
      if (m1 && m2) {
        ctx.strokeStyle = sky.night ? '#ffe9a8' : '#f5f0dc';
        ctx.lineWidth = Math.max(1.5, 1100 / m1.d);
        ctx.beginPath();
        ctx.moveTo(m1.x, m1.y);
        ctx.lineTo(m2.x, m2.y);
        ctx.stroke();
      }
    }
  }
  // Threshold bars at both ends of the strip.
  for (const zt of [RUNWAY.z0 + 8, RUNWAY.z1 - 8]) {
    const a = project(cam, RUNWAY.x - 11, 0.5, zt, { x: 0, y: 0, d: 0 });
    const b = project(cam, RUNWAY.x + 11, 0.5, zt, { x: 0, y: 0, d: 0 });
    if (!a || !b) continue;
    ctx.strokeStyle = sky.night ? '#ffe9a8' : '#ffffff';
    ctx.lineWidth = Math.max(2, 1400 / a.d);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

// Aerial perspective: one gradient wash below the horizon, soft at its top
// edge so it never draws a line across the frame, strongest near the
// horizon and fading to nothing further down — never over the sky.
export function drawHaze(ctx, horizonY, sky, visibility) {
  if (horizonY < -40) return;
  const top = Math.max(0, horizonY - 26);
  const g = ctx.createLinearGradient(0, top, 0, WORLD.height);
  g.addColorStop(0, hexA(sky.haze, 0));
  g.addColorStop(0.18, hexA(sky.haze, 0.34 * visibility));
  g.addColorStop(0.55, hexA(sky.haze, 0.12 * visibility));
  g.addColorStop(1, hexA(sky.haze, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, top, WORLD.width, WORLD.height - top);
}

function hexA(hex, a) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}

// Runway edge lights, only visible at night or dusk.
export function drawRunwayLights(ctx, cam, timeSec) {
  const p = { x: 0, y: 0, d: 0 };
  const blink = 0.55 + 0.45 * Math.sin(timeSec * 4);
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 40) {
    for (const side of [-1, 1]) {
      const s = project(cam, RUNWAY.x + side * RUNWAY.halfWidth, 1.2, z, p);
      if (!s) continue;
      const r = clamp(260 / s.d, 1, 7);
      ctx.fillStyle = `rgba(255, 214, 120, ${0.5 + 0.5 * blink})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Threshold bar at the runway start.
  const t = project(cam, RUNWAY.x, 1.2, RUNWAY.z0, p);
  if (t) {
    ctx.fillStyle = `rgba(140, 255, 140, ${0.6 + 0.4 * blink})`;
    ctx.fillRect(t.x - 26, t.y - 3, 52, 6);
  }
}
