// Screenshot poses: ?shot=<name>&seed=<n> freezes the game in a hand-posed
// frame so the screenshots are real renders of the game's own code.
// Each pose sets the mission, the aircraft and a fixed clock, then the
// main loop renders exactly one frame and stops.

import { MISSIONS } from './config.js';
import { buildCourse } from './rings.js';
import { terrainHeight } from './terrain.js';

// start: dawn title-adjacent frame — the plane on the runway at first light.
export const SHOTS = {
  start: {
    mission: 0,
    ringsPassed: 0,
    x: 0,
    y: 6,
    z: 300,
    heading: 0,
    pitch: 0.02,
    roll: 0,
    speed: 0,
    throttle: 0,
    fuel: 100,
    score: 0,
    timeSec: 8,
  },
  // play: mid-flight through the valley, chasing the next ring, HUD lit.
  play: {
    mission: 0,
    ringsPassed: 2,
    x: -40,
    y: 190,
    z: 2100,
    heading: 0.12,
    pitch: -0.04,
    roll: -0.18,
    speed: 62,
    throttle: 0.72,
    fuel: 81,
    score: 340,
    timeSec: 42,
  },
  // storm: banking hard through a ring in the dusk storm.
  storm: {
    mission: 1,
    ringsPassed: 4,
    x: 180,
    y: 230,
    z: 3300,
    heading: -0.22,
    pitch: 0.06,
    roll: 0.38,
    speed: 71,
    throttle: 0.85,
    fuel: 58,
    score: 720,
    timeSec: 95,
  },
  // night: final approach to the lit runway, instruments glowing.
  // nearRing: the pose is placed 480 m behind the next ring, so the
  // glowing hoop and the runway lights share the frame.
  night: {
    mission: 2,
    ringsPassed: 6,
    nearRing: true,
    x: 0,
    y: 96,
    z: 150,
    heading: 0.03,
    pitch: -0.1,
    roll: 0.05,
    speed: 38,
    throttle: 0.3,
    fuel: 34,
    score: 980,
    timeSec: 130,
  },
};

export function applyShot(g, name) {
  const pose = SHOTS[name];
  if (!pose) return false;
  g.shot = name;
  g.missionIndex = pose.mission;
  g.mission = MISSIONS[pose.mission];
  g.rings = buildCourse(g.mission);
  for (let i = 0; i < pose.ringsPassed && i < g.rings.length; i++) {
    g.rings[i].passed = true;
  }
  g.ringsPassed = pose.ringsPassed;
  if (pose.nearRing) {
    // Place the aircraft behind the next ring, looking straight at it.
    const ring = g.rings[pose.ringsPassed];
    if (ring) {
      g.x = ring.x - 70;
      g.z = ring.z - 480;
      g.y = ring.y - 18;
      g.heading = Math.atan2(ring.x - g.x, ring.z - g.z);
    }
  } else {
    g.x = pose.x;
    g.y = pose.y;
    g.z = pose.z;
    g.heading = pose.heading;
  }
  g.pitch = pose.pitch;
  g.roll = pose.roll;
  g.speed = pose.speed;
  g.throttle = pose.throttle;
  g.fuel = pose.fuel;
  g.score = pose.score;
  g.timeSec = pose.timeSec;
  g.state = 'fly';
  // Keep the aircraft above the terrain in the pose.
  const ground = terrainHeight(g.x, g.z);
  if (g.y < ground + 12) g.y = ground + 12;
  return true;
}
