// Ember Breaker — the world: state, rules and the fixed-step simulation.
// Pure logic: no DOM, no canvas, no clock. Given the same seed and the same
// inputs, stepWorld produces the same state every time.

import {
  BALL,
  BRICKS,
  BRICK_TYPES,
  COMBO_MAX,
  DEATH_REASON,
  FIELD_BOTTOM,
  FIELD_TOP,
  GAME_WIDTH,
  MAX_BALLS,
  MAX_LIVES,
  PADDLE,
  POWERUP,
  POWERUP_KINDS,
  START_LIVES,
  STEP,
  WAVE_CLEAR_BONUS,
  WORLD_SEED,
} from './config.js';
import { makeRng } from './random.js';

export const STATUS = {
  TITLE: 'title',
  SERVING: 'serving',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAMEOVER: 'gameover',
};

// ---- world construction -------------------------------------------------

export function createWorld(seed = WORLD_SEED) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: rng.next() * GAME_WIDTH,
      y: rng.next() * 640,
      r: 0.5 + rng.next() * 1.4,
      phase: rng.next() * 6.283,
      speed: 0.5 + rng.next() * 1.5,
    });
  }
  const world = {
    seed,
    rng,
    status: STATUS.TITLE,
    score: 0,
    best: 0,
    lives: START_LIVES,
    wave: 1,
    combo: 0,
    bestCombo: 0,
    paddle: { x: GAME_WIDTH / 2, width: PADDLE.width, wideTimer: 0 },
    balls: [],
    bricks: [],
    powerups: [],
    particles: [],
    stars,
    deathReason: '',
    message: '',
    messageTimer: 0,
    slowTimer: 0,
    frames: 0,
    bricksLeft: 0,
  };
  buildWave(world, 1);
  resetServe(world);
  world.status = STATUS.TITLE;
  return world;
}

// Lay out one wave's brick wall. The stream keeps flowing from wave to wave,
// so the same seed always builds the same walls in the same order.
export function buildWave(world, wave) {
  const { rng } = world;
  world.bricks = [];
  world.bricksLeft = 0;
  for (let row = 0; row < BRICKS.rows; row += 1) {
    for (let col = 0; col < BRICKS.cols; col += 1) {
      let kind = 'ember';
      const roll = rng.next();
      if (wave >= 2 && roll < 0.07) {
        kind = 'steel';
      } else if (roll < 0.15) {
        kind = 'gold';
      } else if (row === 0) {
        kind = roll < 0.7 ? 'crystal' : 'sturdy';
      } else if (row === 1) {
        kind = roll < 0.45 ? 'crystal' : 'sturdy';
      } else if (row <= 3) {
        kind = roll < 0.55 ? 'sturdy' : 'ember';
      } else {
        kind = roll < 0.85 ? 'ember' : 'sturdy';
      }
      const type = BRICK_TYPES[kind];
      const brick = {
        col,
        row,
        kind,
        hp: type.hp,
        maxHp: type.hp,
        alive: true,
        x: BRICKS.left + col * (BRICKS.width + BRICKS.gap),
        y: BRICKS.top + row * (BRICKS.height + BRICKS.gap),
      };
      world.bricks.push(brick);
      if (kind !== 'steel') world.bricksLeft += 1;
    }
  }
}

// Put a fresh ember on the paddle, waiting for the launch.
export function resetServe(world) {
  world.balls = [
    {
      x: world.paddle.x,
      y: PADDLE.y - BALL.radius - 1,
      vx: 0,
      vy: 0,
      stuck: true,
    },
  ];
  world.powerups = [];
  world.status = STATUS.SERVING;
}

function ballSpeed(world) {
  const base = Math.min(
    BALL.speedBase + (world.wave - 1) * BALL.speedPerWave,
    BALL.speedMax,
  );
  return world.slowTimer > 0 ? base * 0.65 : base;
}

function launchBall(world) {
  const ball = world.balls[0];
  if (!ball || !ball.stuck) return;
  const speed = ballSpeed(world);
  const angle = world.rng.range(-0.35, 0.35);
  ball.vx = Math.sin(angle) * speed;
  ball.vy = -Math.cos(angle) * speed;
  ball.stuck = false;
  world.status = STATUS.PLAYING;
}

// The combo multiplier: it climbs with every brick broken since the last
// paddle touch and resets the moment a ball touches the paddle.
function multiplier(world) {
  return Math.min(world.combo + 1, COMBO_MAX);
}

function breakBrick(world, brick) {
  brick.alive = false;
  if (brick.kind !== 'steel') world.bricksLeft -= 1;
  const points = BRICK_TYPES[brick.kind].points * multiplier(world);
  world.score += points;
  world.combo += 1;
  if (world.combo > world.bestCombo) world.bestCombo = world.combo;
  spawnParticles(world, brick);
  maybeDropPowerup(world, brick);
}

function spawnParticles(world, brick) {
  // A fixed burst pattern, no random draw: the same break always looks the same.
  const cx = brick.x + BRICKS.width / 2;
  const cy = brick.y + BRICKS.height / 2;
  const color = BRICK_TYPES[brick.kind].glow;
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * 6.283;
    const speed = 60 + (i % 3) * 55;
    world.particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + (i % 4) * 0.08,
      maxLife: 0.7,
      color,
    });
  }
}

function maybeDropPowerup(world, brick) {
  if (world.rng.next() >= POWERUP.chance) return;
  // Life is rarer than the rest: roll again and keep it only half the time.
  let kind = world.rng.pick(POWERUP_KINDS);
  if (kind === 'life' && world.rng.next() < 0.5) kind = 'wide';
  world.powerups.push({
    x: brick.x + BRICKS.width / 2,
    y: brick.y + BRICKS.height / 2,
    vy: POWERUP.fallSpeed,
    kind,
  });
}

function applyPowerup(world, kind) {
  if (kind === 'wide') {
    world.paddle.width = PADDLE.wideWidth;
    world.paddle.wideTimer = PADDLE.wideSeconds;
  } else if (kind === 'multi') {
    const copies = [];
    for (const ball of world.balls) {
      if (world.balls.length + copies.length >= MAX_BALLS) break;
      if (ball.stuck) continue;
      const speed = Math.hypot(ball.vx, ball.vy) || ballSpeed(world);
      const angle = world.rng.range(-0.6, 0.6);
      copies.push({
        x: ball.x,
        y: ball.y,
        vx: Math.sin(angle) * speed,
        vy: -Math.abs(Math.cos(angle)) * speed,
        stuck: false,
      });
    }
    world.balls.push(...copies);
  } else if (kind === 'slow') {
    world.slowTimer = POWERUP.slowSeconds;
  } else if (kind === 'life') {
    if (world.lives < MAX_LIVES) world.lives += 1;
  }
}

function loseBall(world, ball) {
  const index = world.balls.indexOf(ball);
  if (index >= 0) world.balls.splice(index, 1);
  if (world.balls.length > 0) return;
  world.lives -= 1;
  world.combo = 0;
  if (world.lives <= 0) {
    world.lives = 0;
    world.status = STATUS.GAMEOVER;
    world.deathReason = DEATH_REASON;
    if (world.score > world.best) world.best = world.score;
  } else {
    resetServe(world);
  }
}

function clearWave(world) {
  world.score += WAVE_CLEAR_BONUS;
  world.wave += 1;
  world.message = `WAVE ${world.wave - 1} CLEAR  +${WAVE_CLEAR_BONUS}`;
  world.messageTimer = 2;
  buildWave(world, world.wave);
  resetServe(world);
}

// ---- one fixed step ------------------------------------------------------

export function stepWorld(world, input, dt = STEP) {
  world.frames += 1;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.slowTimer > 0) world.slowTimer -= dt;
  if (world.paddle.wideTimer > 0) {
    world.paddle.wideTimer -= dt;
    if (world.paddle.wideTimer <= 0) world.paddle.width = PADDLE.width;
  }

  if (world.status === STATUS.PAUSED || world.status === STATUS.TITLE
    || world.status === STATUS.GAMEOVER) {
    return;
  }

  movePaddle(world, input, dt);

  if (world.status === STATUS.SERVING) {
    const ball = world.balls[0];
    if (ball) {
      ball.x = world.paddle.x;
      ball.y = PADDLE.y - BALL.radius - 1;
    }
    if (input.launchQueued) launchBall(world);
    input.launchQueued = false;
    return;
  }

  // PLAYING: move every ball, then power-ups, then particles.
  const speed = ballSpeed(world);
  for (const ball of [...world.balls]) {
    moveBall(world, ball, speed, dt);
  }
  updatePowerups(world, dt);
  updateParticles(world, dt);

  if (world.status === STATUS.PLAYING && world.bricksLeft <= 0) {
    clearWave(world);
  }
  input.launchQueued = false;
}

function movePaddle(world, input, dt) {
  const paddle = world.paddle;
  const half = paddle.width / 2;
  if (input.auto) {
    // Scripted play: chase the lowest live ball.
    let target = null;
    for (const ball of world.balls) {
      if (ball.stuck) continue;
      if (target === null || ball.y > target.y) target = ball;
    }
    if (target) {
      const dx = target.x - paddle.x;
      const step = PADDLE.speed * 1.4 * dt;
      paddle.x += Math.max(-step, Math.min(step, dx));
    }
  } else if (input.mouseActive && input.mouseX !== null) {
    paddle.x = input.mouseX;
  } else {
    if (input.left) paddle.x -= PADDLE.speed * dt;
    if (input.right) paddle.x += PADDLE.speed * dt;
  }
  paddle.x = Math.max(half, Math.min(GAME_WIDTH - half, paddle.x));
}

function moveBall(world, ball, speed, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Walls.
  if (ball.x < BALL.radius) {
    ball.x = BALL.radius;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x > GAME_WIDTH - BALL.radius) {
    ball.x = GAME_WIDTH - BALL.radius;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y < FIELD_TOP + BALL.radius) {
    ball.y = FIELD_TOP + BALL.radius;
    ball.vy = Math.abs(ball.vy);
  }

  // Paddle: the bounce angle follows where the ball lands on the paddle,
  // so aiming is a skill. Touching the paddle resets the combo.
  const paddle = world.paddle;
  if (ball.vy > 0
    && ball.y + BALL.radius >= PADDLE.y
    && ball.y - BALL.radius <= PADDLE.y + PADDLE.height
    && Math.abs(ball.x - paddle.x) <= paddle.width / 2 + BALL.radius) {
    const offset = Math.max(-1, Math.min(1, (ball.x - paddle.x) / (paddle.width / 2)));
    const angle = offset * BALL.maxBounceAngle;
    const v = Math.hypot(ball.vx, ball.vy) || speed;
    ball.vx = Math.sin(angle) * v;
    ball.vy = -Math.cos(angle) * v;
    ball.y = PADDLE.y - BALL.radius - 0.5;
    world.combo = 0;
  }

  // Bricks: circle versus box, reflected on the shallow axis.
  for (const brick of world.bricks) {
    if (!brick.alive) continue;
    const left = brick.x - BALL.radius;
    const right = brick.x + BRICKS.width + BALL.radius;
    const top = brick.y - BALL.radius;
    const bottom = brick.y + BRICKS.height + BALL.radius;
    if (ball.x < left || ball.x > right || ball.y < top || ball.y > bottom) continue;
    const overlapX = Math.min(ball.x - left, right - ball.x);
    const overlapY = Math.min(ball.y - top, bottom - ball.y);
    if (overlapX < overlapY) {
      ball.vx = ball.x < brick.x + BRICKS.width / 2 ? -Math.abs(ball.vx) : Math.abs(ball.vx);
    } else {
      ball.vy = ball.y < brick.y + BRICKS.height / 2 ? -Math.abs(ball.vy) : Math.abs(ball.vy);
    }
    if (brick.kind === 'steel') {
      spawnParticles(world, brick);
    } else {
      brick.hp -= 1;
      if (brick.hp <= 0) breakBrick(world, brick);
    }
    break;
  }

  // Fell past the paddle.
  if (ball.y - BALL.radius > FIELD_BOTTOM) {
    loseBall(world, ball);
  }
}

function updatePowerups(world, dt) {
  const paddle = world.paddle;
  for (const drop of [...world.powerups]) {
    drop.y += drop.vy * dt;
    const caught = drop.y >= PADDLE.y
      && drop.y <= PADDLE.y + PADDLE.height + 6
      && Math.abs(drop.x - paddle.x) <= paddle.width / 2 + POWERUP.radius;
    if (caught) {
      applyPowerup(world, drop.kind);
      world.powerups.splice(world.powerups.indexOf(drop), 1);
    } else if (drop.y > FIELD_BOTTOM + 20) {
      world.powerups.splice(world.powerups.indexOf(drop), 1);
    }
  }
}

function updateParticles(world, dt) {
  for (const p of [...world.particles]) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(world.particles.indexOf(p), 1);
  }
}

// ---- serialisation (determinism proof) -----------------------------------

export function serializeWorld(world) {
  const view = {
    status: world.status,
    score: world.score,
    lives: world.lives,
    wave: world.wave,
    combo: world.combo,
    bestCombo: world.bestCombo,
    frames: world.frames,
    paddle: { x: world.paddle.x, width: world.paddle.width },
    balls: world.balls.map((b) => ({
      x: b.x, y: b.y, vx: b.vx, vy: b.vy, stuck: b.stuck,
    })),
    bricks: world.bricks
      .filter((b) => b.alive)
      .map((b) => ({ c: b.col, r: b.row, k: b.kind, hp: b.hp })),
    powerups: world.powerups.map((p) => ({ x: p.x, y: p.y, k: p.kind })),
    particles: world.particles.length,
  };
  return JSON.stringify(view);
}
