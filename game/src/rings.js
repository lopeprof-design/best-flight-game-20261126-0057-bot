// The ring course: glowing hoops hung over the valley, one after another,
// each placed a few hundred metres ahead of the last and offset sideways
// so the pilot must bank, climb and descend to thread them all.

import { mulberry32, clamp } from './random.js';
import { project, terrainHeight, riverX } from './terrain.js';
import { PLANE } from './config.js';

export function buildCourse(mission) {
  const rand = mulberry32(mission.seed);
  const rings = [];
  let x = 0;
  let z = 900;
  let alt = 150;
  for (let i = 0; i < mission.rings; i++) {
    z += 480 + rand() * 420;
    x = clamp(x + (rand() - 0.5) * 760, -620, 620);
    const ground = terrainHeight(x, z);
    alt = clamp(ground + 90 + rand() * 130, 110, 340);
    rings.push({
      index: i,
      x,
      y: alt,
      z,
      radius: PLANE.ringRadius,
      passed: false,
      pulse: rand() * Math.PI * 2,
    });
  }
  return rings;
}

// The next ring the pilot must fly through, or null when the course is done.
export function nextRing(rings) {
  for (const r of rings) if (!r.passed) return r;
  return null;
}

// True when the aircraft's nose is inside the ring's disc.
export function ringHit(ring, plane) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.z - ring.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist > 46) return false;
  // Passing through the plane of the ring, close to its centre.
  const along = Math.abs(dz);
  const radial = Math.sqrt(dx * dx + dy * dy);
  return along < 26 && radial < ring.radius + 6;
}

export function drawRings(ctx, cam, rings, timeSec, night) {
  const p = { x: 0, y: 0, d: 0 };
  // Far rings first so near ones paint over them.
  const ordered = [...rings].sort((a, b) => b.z - a.z);
  for (const ring of ordered) {
    if (ring.passed) continue;
    const rel = ring.z - cam.z;
    if (rel < 10 || rel > 2400) continue;
    const centre = project(cam, ring.x, ring.y, ring.z, p);
    if (!centre) continue;
    const rPx = (ring.radius / centre.d) * 620;
    if (rPx < 2) continue;
    const pulse = 0.75 + 0.25 * Math.sin(timeSec * 3 + ring.pulse);
    const isNext = ring === nextRing(rings);
    // The hoop itself: 28 projected points, so it reads as a 3D circle.
    ctx.save();
    ctx.globalAlpha = isNext ? 0.95 * pulse : 0.55;
    ctx.lineWidth = Math.max(2, rPx * 0.09);
    ctx.strokeStyle = isNext ? '#ffb400' : '#7fd4ff';
    ctx.shadowColor = isNext ? '#ff9a00' : '#4fb8ff';
    ctx.shadowBlur = night ? 22 : 10;
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const wx = ring.x + Math.cos(a) * ring.radius;
      const wy = ring.y + Math.sin(a) * ring.radius;
      const s = project(cam, wx, wy, ring.z, { x: 0, y: 0, d: 0 });
      if (!s) continue;
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
    ctx.stroke();
    ctx.restore();
    // A floating number above the next ring, so the pilot knows the order.
    if (isNext) {
      const label = project(cam, ring.x, ring.y + ring.radius + 14, ring.z, { x: 0, y: 0, d: 0 });
      if (label) {
        ctx.save();
        ctx.font = `bold ${Math.max(13, Math.min(30, rPx * 0.5))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 180, 0, 0.95)';
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 4;
        ctx.strokeText(String(ring.index + 1), label.x, label.y);
        ctx.fillText(String(ring.index + 1), label.x, label.y);
        ctx.restore();
      }
      // A thin guide line from the aircraft toward the next ring.
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 180, 0, 0.35)';
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(640, 446);
      ctx.lineTo(centre.x, centre.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// Distance readout for the HUD's "next ring" line.
export function ringDistance(ring, plane) {
  if (!ring) return 0;
  return Math.round(
    Math.sqrt(
      (ring.x - plane.x) ** 2 + (ring.y - plane.y) ** 2 + (ring.z - plane.z) ** 2,
    ),
  );
}
