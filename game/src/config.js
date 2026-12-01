// Ember Breaker — configuration.
// Every tunable number of the game lives here, so balancing is one file.

// Canvas and playfield.
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 640;
export const HUD_HEIGHT = 56;
export const FIELD_TOP = 84;
export const FIELD_BOTTOM = 632;

// Paddle (the ember catcher).
export const PADDLE = {
  y: 596,
  width: 112,
  wideWidth: 172,
  height: 14,
  speed: 660,
  wideSeconds: 12,
};

// Ball (the ember itself).
export const BALL = {
  radius: 7,
  speedBase: 360,
  speedPerWave: 18,
  speedMax: 640,
  // Steepest bounce off the paddle, in radians from straight up (~60 degrees).
  maxBounceAngle: 1.05,
};

// Brick wall.
export const BRICKS = {
  cols: 10,
  rows: 6,
  width: 84,
  height: 26,
  gap: 8,
  top: 104,
  left: 24,
};

// Brick kinds: one rule to learn, five bricks to master.
export const BRICK_TYPES = {
  ember: { hp: 1, points: 50, color: '#ff7a1a', glow: '#ff9e4d', label: 'Ember' },
  sturdy: { hp: 2, points: 100, color: '#ff3b47', glow: '#ff6b76', label: 'Sturdy' },
  crystal: { hp: 3, points: 150, color: '#2dd4ee', glow: '#7fe7f7', label: 'Crystal' },
  gold: { hp: 1, points: 250, color: '#ffd60a', glow: '#ffe45e', label: 'Gold' },
  steel: { hp: 0, points: 0, color: '#8d939c', glow: '#c3c9d1', label: 'Steel' },
};

// Falling power-ups caught with the paddle.
export const POWERUP_KINDS = ['wide', 'multi', 'slow', 'life'];
export const POWERUP = {
  fallSpeed: 150,
  chance: 0.16,
  radius: 11,
  slowSeconds: 8,
};

// Scoring and risk/reward.
export const START_LIVES = 3;
export const MAX_LIVES = 5;
export const WAVE_CLEAR_BONUS = 500;
export const COMBO_MAX = 8;
export const MAX_BALLS = 3;

// Fixed simulation step (seconds) and the world's seed.
export const STEP = 1 / 60;
export const WORLD_SEED = 20261201;

// Shown on the game-over screen: every death has a clear reason.
export const DEATH_REASON = 'The last ember slipped past the paddle.';
