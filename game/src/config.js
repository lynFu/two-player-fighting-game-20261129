// Arena, timing and balance numbers for Cinder & Gale.
// One file holds every tuned number so balance changes live here and nowhere else.

const VIEW = { width: 960, height: 540 };
const FLOOR_Y = 452;
const ARENA = { left: 70, right: 890 };

const STEP = 1 / 60;
const ROUND_TIME = 60;
const ROUNDS_TO_WIN = 2;

const FIGHTER = {
  width: 64,
  height: 118,
  walkSpeed: 230,
  jumpSpeed: 560,
  gravity: 1500,
  maxHealth: 100,
  maxMeter: 100,
};

// Attack frames are seconds: startup (before the hit lands), active (the hit is live),
// recovery (the fighter cannot act). Reach is how far the hitbox extends from the chest.
const MOVES = {
  jab:    { startup: 0.07, active: 0.06, recovery: 0.13, reach: 62, damage: 5,  knockback: 60,  hitstun: 0.22, blockstun: 0.14, meter: 7,  height: 34, y: -88 },
  heavy:  { startup: 0.20, active: 0.08, recovery: 0.30, reach: 78, damage: 12, knockback: 260, hitstun: 0.38, blockstun: 0.22, meter: 12, height: 40, y: -92 },
  sweep:  { startup: 0.16, active: 0.08, recovery: 0.32, reach: 84, damage: 8,  knockback: 180, hitstun: 0.45, blockstun: 0.20, meter: 10, height: 26, y: -26, low: true },
  airjab: { startup: 0.05, active: 0.10, recovery: 0.10, reach: 58, damage: 6,  knockback: 90,  hitstun: 0.24, blockstun: 0.14, meter: 7,  height: 34, y: -70 },
  special:{ startup: 0.26, active: 0.05, recovery: 0.45, reach: 60, damage: 16, knockback: 320, hitstun: 0.5,  blockstun: 0.3,  meter: -100, height: 44, y: -80, projectile: true },
};

const PROJECTILE = { speed: 520, radius: 16, damage: 16, life: 1.6 };

const HITSTOP = { light: 0.05, heavy: 0.09, special: 0.12 };

const COLORS = {
  skyTop: '#1b2340',
  skyMid: '#3a2a52',
  skyLow: '#7a3b4f',
  sun: '#ffb347',
  mountainFar: '#2c2a4a',
  mountainNear: '#221f38',
  floor: '#3d2b26',
  floorLine: '#5a4034',
  pillar: '#4a3430',
  cinder: { main: '#e8542f', dark: '#8f2d16', light: '#ffb347', skin: '#f2c094', accent: '#ffd23f' },
  gale: { main: '#2fb8a6', dark: '#14655c', light: '#9be8d8', skin: '#e8c39a', accent: '#7fe7ff' },
  health: '#58d68d',
  healthLow: '#e74c3c',
  healthBack: '#2a1a1a',
  meter: '#f5c542',
  spark: '#ffe066',
  blockSpark: '#9be8ff',
};
