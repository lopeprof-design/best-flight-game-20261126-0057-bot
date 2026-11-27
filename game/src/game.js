// Kantor Pos Langit: state machine, flight physics and the render pass.
// States: title -> brief -> fly -> (landed | crashed | done) -> fly again.
// The aircraft is a point with heading, pitch, roll, speed and fuel;
// the world (terrain, river, runway, rings) never moves, the camera does.

import { WORLD, PLANE, MISSIONS, SKIES } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { keys, mouse, consumeClick, hitButton } from './input.js';
import { terrainHeight, drawSky, drawGroundBase, drawGround, drawRiver, drawRunway, drawHaze, drawRunwayLights, RUNWAY } from './terrain.js';
import { drawPlane, planeScreenPos } from './plane.js';
import { buildCourse, nextRing, ringHit, drawRings, ringDistance } from './rings.js';
import { drawHud } from './hud.js';
import {
  unlockAudio,
  updateEngine,
  playRing,
  playClick,
  playWarning,
  playCrash,
  playLand,
} from './audio.js';

const START = { x: 0, y: 4, z: 120, heading: 0 };

export function newGame() {
  return {
    state: 'title', // title | brief | fly | paused | landed | crashed | done
    missionIndex: 0,
    mission: MISSIONS[0],
    rings: [],
    score: 0,
    best: 0,
    timeSec: 0,
    flightTime: 0,
    x: START.x,
    y: START.y,
    z: START.z,
    heading: START.heading,
    pitch: 0,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    airborne: false, // true once the wheels have left the ground
    ringsPassed: 0,
    message: '',
    messageUntil: 0,
    warnedLowFuel: false,
    warnedTerrain: false,
    crashReason: '',
    shot: null, // when set, a frozen screenshot pose
  };
}

function loadBest(g) {
  try {
    g.best = Number(window.localStorage.getItem('kpl-best') || 0) || 0;
  } catch {
    g.best = 0;
  }
}

function saveBest(g) {
  try {
    if (g.score > g.best) window.localStorage.setItem('kpl-best', String(g.score));
  } catch {
    // Storage may be unavailable on a hosted page; the score still counts.
  }
}

export function startMission(g, index) {
  g.missionIndex = index;
  g.mission = MISSIONS[index];
  g.rings = buildCourse(g.mission);
  g.score = 0;
  g.flightTime = 0;
  g.x = START.x;
  g.y = START.y;
  g.z = START.z;
  g.heading = START.heading;
  g.pitch = 0;
  g.roll = 0;
  g.speed = 0;
  g.throttle = 0.55;
  g.fuel = 100;
  g.airborne = false;
  g.ringsPassed = 0;
  g.warnedLowFuel = false;
  g.warnedTerrain = false;
  g.state = 'fly';
  g.message = `Misi: ${g.mission.name} — terbang melewati ${g.mission.rings} cincin!`;
  g.messageUntil = g.timeSec + 5;
  unlockAudio();
}

function windGust(g, t) {
  // Dusk storm gusts: a slow sine that pushes the roll around.
  if (g.mission.wind <= 0) return 0;
  return (
    Math.sin(t * 0.9) * 0.35 * g.mission.wind +
    Math.sin(t * 2.3 + 1.4) * 0.18 * g.mission.wind
  );
}

function updateFlight(g, dt) {
  g.flightTime += dt;
  const gust = windGust(g, g.timeSec);
  // Controls.
  const rollInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const pitchInput = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
  const targetRoll = rollInput * 0.9 + gust * 0.4;
  g.roll += (targetRoll - g.roll) * Math.min(1, dt * 3.2);
  const targetPitch = pitchInput * 0.42;
  g.pitch += (targetPitch - g.pitch) * Math.min(1, dt * 2.4);
  // Throttle.
  if (keys.throttleUp) g.throttle = clamp(g.throttle + dt * 0.7, 0, 1);
  if (keys.throttleDown) g.throttle = clamp(g.throttle - dt * 0.9, 0, 1);
  if (keys.brake) g.throttle = clamp(g.throttle - dt * 1.4, 0, 1);
  // Speed chases the throttle, helped by a dive, hurt by a climb.
  const targetSpeed =
    PLANE.maxSpeed * g.throttle - Math.sin(g.pitch) * 26 - (keys.brake ? 22 : 0);
  g.speed += (clamp(targetSpeed, 0, PLANE.maxSpeed) - g.speed) * Math.min(1, dt * 0.9);
  if (g.speed < PLANE.minSpeed && g.y > terrainHeight(g.x, g.z) + 2) {
    // Stall: the nose drops and the wing stops answering.
    g.pitch -= dt * 0.25;
    g.speed = Math.max(g.speed, 6);
  }
  // Heading follows the bank.
  g.heading = wrapAngle(g.heading + Math.sin(g.roll) * PLANE.turnRate * (g.speed / PLANE.cruiseSpeed) * dt);
  // Position.
  const ch = Math.cos(g.heading);
  const sh = Math.sin(g.heading);
  const cp = Math.cos(g.pitch);
  g.z += ch * cp * g.speed * dt;
  g.x += sh * cp * g.speed * dt;
  g.y += Math.sin(g.pitch) * g.speed * dt;
  // Level flight still sinks a little without throttle.
  if (g.throttle < 0.25) g.y -= PLANE.sinkRate * (0.25 - g.throttle) * dt * 0.4;
  // Fuel.
  const burn = PLANE.fuelBurnIdle + (PLANE.fuelBurn - PLANE.fuelBurnIdle) * g.throttle;
  g.fuel = Math.max(0, g.fuel - burn * dt);
  if (g.fuel <= 0 && g.throttle > 0) {
    g.throttle = 0;
    g.message = 'BAHAN BAKAR HABIS — meluncur ke landasan!';
    g.messageUntil = g.timeSec + 4;
  }
  if (g.fuel < 20 && !g.warnedLowFuel) {
    g.warnedLowFuel = true;
    playWarning();
  }
  // Terrain.
  const ground = terrainHeight(g.x, g.z);
  const agl = g.y - ground;
  if (agl > 25) g.airborne = true;
  if (agl < 26 && g.speed > 8 && !g.warnedTerrain) {
    g.warnedTerrain = true;
    playWarning();
  }
  if (agl < 40) g.warnedTerrain = false;
  // Rings.
  const ring = nextRing(g.rings);
  if (ring && ringHit(ring, g)) {
    ring.passed = true;
    g.ringsPassed++;
    const bonus = PLANE.ringScore + Math.round(g.speed);
    g.score += bonus;
    playRing();
    g.message = `Cincin ${ring.index + 1} dilewati! +${bonus}`;
    g.messageUntil = g.timeSec + 2.5;
    if (g.ringsPassed >= g.rings.length) {
      g.state = 'done';
      g.score += Math.round(g.fuel) * 2;
      saveBest(g);
      playLand();
    }
  }
  // Ground contact: a takeoff roll, a landing, a taxi — or a crash.
  if (agl <= PLANE.groundClearance) {
    const onRunway =
      Math.abs(g.x - RUNWAY.x) < RUNWAY.halfWidth &&
      g.z > RUNWAY.z0 &&
      g.z < RUNWAY.z1;
    if (onRunway && !g.airborne) {
      // Still on the strip and never left it: a takeoff roll or a taxi.
      // Hold the wheels on the ground; the pull on the stick lifts off.
      g.y = ground + PLANE.groundClearance;
      updateEngine(g.throttle, g.speed, g.mission.wind);
      return;
    }
    const gentle =
      onRunway && Math.abs(g.pitch) < 0.12 && g.speed < 42 && Math.abs(g.roll) < 0.25;
    if (gentle || (onRunway && g.speed <= 6)) {
      land(g);
    } else {
      crash(g, onRunway ? 'Mendarat terlalu keras di landasan.' : 'Menabrak daratan.');
    }
    return;
  }
  updateEngine(g.throttle, g.speed, g.mission.wind);
}

function land(g) {
  g.state = 'landed';
  g.score += PLANE.landingScore;
  g.fuel = 100;
  g.speed = 0;
  g.airborne = false;
  g.message = '';
  saveBest(g);
  playLand();
}

function crash(g, reason) {
  g.state = 'crashed';
  g.crashReason = reason;
  g.speed = 0;
  saveBest(g);
  playCrash();
}

function drawWorld(ctx, g) {
  const sky = SKIES[g.mission.timeOfDay];
  const cam = {
    x: g.x,
    y: g.y + 2.2,
    z: g.z,
    heading: g.heading,
    pitch: g.pitch,
    roll: g.roll,
  };
  const horizonY = drawSky(ctx, sky, cam, g.timeSec);
  drawGroundBase(ctx, sky, horizonY);
  drawGround(ctx, sky, cam, g.mission.visibility);
  drawRiver(ctx, sky, cam);
  drawRunway(ctx, sky, cam);
  drawHaze(ctx, horizonY, sky, g.mission.visibility);
  if (sky.night || g.mission.timeOfDay === 'dusk') drawRunwayLights(ctx, cam, g.timeSec);
  drawRings(ctx, cam, g.rings, g.timeSec, sky.night);
  const pos = planeScreenPos();
  const scale = clamp(0.72 + g.speed / 260, 0.72, 1.05);
  drawPlane(ctx, pos.x, pos.y, scale, g.roll, g.pitch, g.timeSec, sky.night);
}

function hudState(g) {
  const ring = nextRing(g.rings);
  const ground = terrainHeight(g.x, g.z);
  let warning = '';
  if (g.state === 'fly') {
    if (g.y - ground < 30 && g.speed > 10) warning = '▲ TARIK KE ATAS — DARATAN ▲';
    else if (g.fuel < 20) warning = '⚠ BAHAN BAKAR RENDAH ⚠';
    else if (g.speed < PLANE.minSpeed && g.y - ground > 25) warning = '⚠ STALL — TAMBAH THROTTLE ⚠';
    else if (g.messageUntil > g.timeSec && g.message) warning = '';
  }
  return {
    speed: g.speed,
    altitude: Math.max(0, g.y),
    heading: g.heading,
    pitch: g.pitch,
    roll: g.roll,
    throttle: g.throttle,
    fuel: g.fuel,
    score: g.score,
    ringsPassed: g.ringsPassed,
    ringsTotal: g.rings.length,
    missionName: g.mission.name,
    nextRingDist: ring ? ringDistance(ring, g) : null,
    warning,
    timeSec: g.timeSec,
  };
}

function drawTitle(ctx, g) {
  const sky = SKIES.dawn;
  const cam = { x: 0, y: 60, z: 0, heading: 0, pitch: 0.06, roll: 0 };
  const titleHorizon = drawSky(ctx, sky, cam, g.timeSec);
  drawGroundBase(ctx, sky, titleHorizon);
  drawGround(ctx, sky, cam, 1);
  drawRunwayLights(ctx, cam, g.timeSec);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 32, 0.42)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.restore();

  // The mail plane waits on the apron below the cards, clear of the text.
  drawPlane(ctx, WORLD.width / 2, 606, 0.85, 0, 0.02, g.timeSec, false);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('KANTOR POS LANGIT', WORLD.width / 2, 128);
  ctx.fillStyle = '#fff';
  ctx.font = '26px Georgia, serif';
  ctx.fillText('— Canyon Courier —', WORLD.width / 2, 168);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(
    'Terbanglah melewati cincin-cincin pos di atas lembah, lalu mendarat kembali. Tiga rute, tiga langit.',
    WORLD.width / 2,
    204,
  );
  // Mission cards.
  const cardW = 340;
  const cardH = 148;
  const gap = 26;
  const totalW = cardW * 3 + gap * 2;
  let cx = (WORLD.width - totalW) / 2;
  const cy = 252;
  MISSIONS.forEach((m, i) => {
    const hover = hitButton(cx, cy, cardW, cardH);
    ctx.fillStyle = hover ? 'rgba(255, 233, 168, 0.16)' : 'rgba(10, 20, 40, 0.72)';
    ctx.strokeStyle = hover ? '#ffe9a8' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = hover ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(m.name, cx + cardW / 2, cy + 40);
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText(m.sub, cx + cardW / 2, cy + 68);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${m.rings} cincin  ·  angin ${m.wind === 0 ? 'tenang' : m.wind > 0.7 ? 'kencang' : 'sepoi'}`,
      cx + cardW / 2, cy + 94);
    ctx.fillStyle = '#7fd4ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(i === 0 ? 'TEKAN 1' : i === 1 ? 'TEKAN 2' : 'TEKAN 3', cx + cardW / 2, cy + 122);
    if (consumeClick() && hover) {
      playClick();
      startMission(g, i);
    }
    cx += cardW + gap;
  });
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px sans-serif';
  ctx.fillText(
    'W/S throttle  ·  panah atas/bawah pitch  ·  panah kiri/kanan belok  ·  B rem udara  ·  P jeda',
    WORLD.width / 2,
    452,
  );
  ctx.fillText(
    'Mendaratlah pelan di landasan Pacu 09 untuk mengisi bahan bakar dan mendapat bonus.',
    WORLD.width / 2,
    478,
  );
  if (g.best > 0) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`Skor terbaikmu: ${g.best}`, WORLD.width / 2, 522);
  }
  ctx.restore();
}

function drawBrief(ctx, g) {
  drawWorld(ctx, g);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 32, 0.62)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const bw = 760;
  const bh = 300;
  const bx = (WORLD.width - bw) / 2;
  const by = 170;
  ctx.fillStyle = 'rgba(10, 20, 40, 0.88)';
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(g.mission.name, WORLD.width / 2, by + 52);
  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  const words = g.mission.brief.split(' ');
  let line = '';
  let ly = by + 92;
  for (const w of words) {
    if ((line + ' ' + w).length > 78) {
      ctx.fillText(line, WORLD.width / 2, ly);
      line = w;
      ly += 24;
    } else {
      line = line ? line + ' ' + w : w;
    }
  }
  ctx.fillText(line, WORLD.width / 2, ly);
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('Tekan ENTER atau klik untuk lepas landas', WORLD.width / 2, by + bh - 28);
  ctx.restore();
  if (consumeClick()) {
    playClick();
    g.state = 'fly';
  }
}

function drawEndPanel(ctx, g, title, lines, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 16, 32, 0.55)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const bw = 640;
  const bh = 300;
  const bx = (WORLD.width - bw) / 2;
  const by = 180;
  ctx.fillStyle = 'rgba(10, 20, 40, 0.9)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(title, WORLD.width / 2, by + 58);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, WORLD.width / 2, by + 104 + i * 30));
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ENTER — terbang lagi   ·   T — kembali ke menu', WORLD.width / 2, by + bh - 28);
  ctx.restore();
}

export function update(g, dt) {
  g.timeSec += dt;
  if (g.shot) return; // frozen pose: no simulation, no input
  if (g.state === 'fly') updateFlight(g, dt);
}

export function render(ctx, g) {
  ctx.clearRect(0, 0, WORLD.width, WORLD.height);
  if (g.shot) {
    renderShot(ctx, g);
    return;
  }
  switch (g.state) {
    case 'title':
      drawTitle(ctx, g);
      break;
    case 'brief':
      drawBrief(ctx, g);
      break;
    case 'fly':
    case 'paused':
      drawWorld(ctx, g);
      drawHud(ctx, hudState(g), SKIES[g.mission.timeOfDay].night);
      if (g.messageUntil > g.timeSec && g.message) {
        ctx.save();
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe9a8';
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 4;
        ctx.strokeText(g.message, WORLD.width / 2, 128);
        ctx.fillText(g.message, WORLD.width / 2, 128);
        ctx.restore();
      }
      if (g.state === 'paused') {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 16, 32, 0.6)';
        ctx.fillRect(0, 0, WORLD.width, WORLD.height);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 40px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('JEDA', WORLD.width / 2, WORLD.height / 2);
        ctx.font = '16px sans-serif';
        ctx.fillText('Tekan P untuk melanjutkan', WORLD.width / 2, WORLD.height / 2 + 36);
        ctx.restore();
      }
      break;
    case 'landed':
      drawWorld(ctx, g);
      drawHud(ctx, hudState(g), SKIES[g.mission.timeOfDay].night);
      drawEndPanel(ctx, g, 'MENDARAT DENGAN SELAMAT', [
        `Bonus pendaratan +${PLANE.landingScore}  ·  Bahan bakar diisi penuh`,
        `Skor: ${g.score}   ·   Cincin: ${g.ringsPassed}/${g.rings.length}`,
        g.ringsPassed >= g.rings.length
          ? 'Semua paket pos terkirim. Rute selesai!'
          : 'Isi ulang selesai — lanjutkan rutenya!',
      ], '#37d67a');
      break;
    case 'crashed':
      drawWorld(ctx, g);
      drawHud(ctx, hudState(g), SKIES[g.mission.timeOfDay].night);
      drawEndPanel(ctx, g, 'PESAWAT JATUH', [
        g.crashReason,
        `Skor: ${g.score}   ·   Cincin: ${g.ringsPassed}/${g.rings.length}`,
        'Paket pos selamat — kantor pos mengirim pesawat pengganti.',
      ], '#ff4d4d');
      break;
    case 'done':
      drawWorld(ctx, g);
      drawHud(ctx, hudState(g), SKIES[g.mission.timeOfDay].night);
      drawEndPanel(ctx, g, 'RUTE SELESAI!', [
        `Semua ${g.rings.length} cincin dilewati. Bonus bahan bakar sudah dihitung.`,
        `Skor akhir: ${g.score}${g.score >= g.best && g.score > 0 ? '  ·  Skor terbaik!' : ''}`,
        'Kantor pos berterima kasih. Pilih rute lain dari menu.',
      ], '#ffb400');
      break;
    default:
      break;
  }
}

function renderShot(ctx, g) {
  // A frozen, hand-posed frame of the game for the screenshots.
  drawWorld(ctx, g);
  drawHud(ctx, hudState(g), SKIES[g.mission.timeOfDay].night);
}

// Keyboard shortcuts that are not held keys: pause, restart, menu, missions.
export function handleKey(g, code, down) {
  if (!down) return;
  if (code === 'KeyP' && g.state === 'fly') {
    g.state = 'paused';
    playClick();
  } else if (code === 'KeyP' && g.state === 'paused') {
    g.state = 'fly';
    playClick();
  } else if (code === 'KeyR' && (g.state === 'landed' || g.state === 'crashed' || g.state === 'done')) {
    startMission(g, g.missionIndex);
  } else if (code === 'Enter') {
    if (g.state === 'brief') g.state = 'fly';
    else if (g.state === 'landed' || g.state === 'crashed' || g.state === 'done') startMission(g, g.missionIndex);
  } else if (code === 'KeyT' && (g.state === 'landed' || g.state === 'crashed' || g.state === 'done')) {
    g.state = 'title';
    loadBest(g);
  } else if (g.state === 'title') {
    if (code === 'Digit1') startMission(g, 0);
    if (code === 'Digit2') startMission(g, 1);
    if (code === 'Digit3') startMission(g, 2);
  }
}

export { loadBest };
