// Shared tuning for Kantor Pos Langit (Canyon Courier).
// Every number the game, the terrain and the HUD read lives here,
// so a mission can be retuned without touching the simulation.

export const WORLD = {
  width: 1280,
  height: 720,
  focal: 620, // perspective focal length, in pixels
  near: 4, // metres; closer world points are not drawn
  far: 2600, // metres; beyond this the haze swallows the world
  gridStep: 70, // metres between terrain rows and columns
  gridRows: 26, // rows drawn ahead of the aircraft
  gridCols: 15, // columns drawn to each side
};

export const PLANE = {
  maxSpeed: 92, // m/s at full throttle
  cruiseSpeed: 55,
  minSpeed: 18, // below this the wing stops flying
  climbRate: 16, // m/s at full pull and full throttle
  sinkRate: 9, // m/s at idle and level
  rollRate: 1.9, // rad/s at full aileron
  pitchRate: 0.85, // rad/s at full elevator
  turnRate: 0.55, // rad/s of heading per rad of bank
  fuelCapacity: 100,
  fuelBurn: 0.34, // % per second at full throttle
  fuelBurnIdle: 0.05,
  ringRadius: 20, // metres; the glowing ring's own radius
  ringScore: 100,
  landingScore: 250,
  groundClearance: 6, // metres above terrain before a scrape
};

export const MISSIONS = [
  {
    id: 'fajar',
    name: 'Rute Fajar',
    sub: 'Lembah Kaliandra — 8 cincin pos',
    seed: 11,
    rings: 8,
    timeOfDay: 'dawn',
    wind: 0.0,
    visibility: 1.0,
    brief:
      'Pagi di Lembah Kaliandra. Antar delapan paket pos melewati cincin-cincin penanda ' +
      'di atas sungai, lalu mendarat kembali di landasan Pacu 09. Jaga bahan bakar: ' +
      'throttle penuh menguras tangki lebih cepat.',
  },
  {
    id: 'badai',
    name: 'Badai Sore',
    sub: 'Ngarai Sengguruh — 10 cincin, angin kencang',
    seed: 47,
    rings: 10,
    timeOfDay: 'dusk',
    wind: 1.0,
    visibility: 0.72,
    brief:
      'Angin sore menerpa ngarai. Sepuluh cincin menanti di antara tebing, dan hembusan ' +
      'angin akan mendorong sayapmu. Terbanglah dengan throttle yang disiplin: ' +
      'terlalu cepat di tikungan berarti melewatkan cincin.',
  },
  {
    id: 'malam',
    name: 'Penerbangan Malam',
    sub: 'Teluk Cahaya — 8 cincin, instrumen menyala',
    seed: 83,
    rings: 8,
    timeOfDay: 'night',
    wind: 0.35,
    visibility: 0.55,
    brief:
      'Malam turun di Teluk Cahaya. Cincin-cincin bercahaya menuntun jalan, lampu landasan ' +
      'berkedip di kejauhan, dan instrumen di kokpit menyala penuh. Percayai horizon buatanmu ' +
      'saat daratan menghilang dalam gelap.',
  },
];

export const SKIES = {
  dawn: {
    top: '#2e5f9e', mid: '#7fb2d9', low: '#f6c98a',
    haze: '#e8c9a0', sun: '#ffd98a', sunX: 0.72, sunY: 0.30,
    groundTint: 1.0, cloudAlpha: 0.85, night: false,
  },
  dusk: {
    top: '#3a2f5e', mid: '#8a5570', low: '#e0784f',
    haze: '#d89a7a', sun: '#ff9a52', sunX: 0.18, sunY: 0.34,
    groundTint: 0.82, cloudAlpha: 0.7, night: false,
  },
  night: {
    top: '#050914', mid: '#0d1a33', low: '#1c2f52',
    haze: '#16233d', sun: '#e8eefc', sunX: 0.8, sunY: 0.22,
    groundTint: 0.42, cloudAlpha: 0.35, night: true,
  },
};
