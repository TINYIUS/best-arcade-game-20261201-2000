// PETALSTORM — tuning, palette and layout in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 15,
  speed: 340,
  accel: 2600,
  friction: 6.5,
  fireInterval: 0.13,
  bulletSpeed: 780,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnerable: 2.0,
  trailEvery: 0.016,
};

export const LIVES = 3;

/** Points are multiplied by the combo multiplier when they are scored. */
export const ENEMIES = {
  thorn: { radius: 15, hp: 1, speed: 74, score: 50, spores: 2, color: '#ff5d8f' },
  dart: { radius: 11, hp: 1, speed: 165, score: 80, spores: 2, color: '#ff9f43' },
  weaver: { radius: 17, hp: 2, speed: 96, score: 120, spores: 3, color: '#b388ff' },
  brute: { radius: 27, hp: 5, speed: 46, score: 250, spores: 5, color: '#ff5252' },
  brambleheart: { radius: 46, hp: 34, speed: 34, score: 1000, spores: 12, color: '#ff2e63' },
};

/** Wave n fields this many enemies (before the boss, on every 5th wave). */
export const WAVE = {
  baseCount: 10,
  perWave: 4,
  spawnInterval: 0.5,
  intervalScale: 0.95,
  minInterval: 0.18,
  speedScale: 1.06,
  clearBonus: 200,
  bannerSeconds: 1.6,
  betweenSeconds: 2.2,
};

export const SPORE = {
  radius: 7,
  life: 7,
  magnetRadius: 110,
  magnetSpeed: 420,
  drag: 2.2,
};

/** Combo: each spore adds one link; the multiplier grows every 5 links, to x8. */
export const COMBO = { linksPerStep: 5, maxMultiplier: 8, windowSeconds: 3.5 };

export const BULLET = { radius: 5, life: 0.85 };

export const PARTICLES = { max: 420 };

export const PALETTE = {
  backdrop: '#0a0618',
  deep: '#120a2e',
  arena: '#171038',
  arenaLine: '#3d2b7a',
  player: '#5df2d6',
  playerCore: '#eafffb',
  bullet: '#8ef7ff',
  spore: '#ffd166',
  text: '#f4f1ff',
  muted: '#9d94c7',
  danger: '#ff5d8f',
  panel: 'rgba(16, 10, 44, 0.72)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'petalstorm.best';
