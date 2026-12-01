// Ember Breaker — scripted play: deterministic worlds for screenshots and
// for the determinism proof. Every shot below is produced by the real
// simulation (seeded RNG + fixed steps), never hand-placed pixels.

import { STEP, WORLD_SEED } from './config.js';
import { createInput } from './input.js';
import {
  STATUS,
  buildWave,
  createWorld,
  resetServe,
  serializeWorld,
  stepWorld,
} from './world.js';

// Run a fixed number of steps with the auto-pilot paddle and return the
// serialised world. Two runs with the same seed must return the same string.
export function runScripted(seed, steps) {
  const world = createWorld(seed);
  const input = createInput();
  input.auto = true;
  world.status = STATUS.SERVING;
  input.launchQueued = true;
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, input, STEP);
    if (world.status === STATUS.GAMEOVER) break;
  }
  return serializeWorld(world);
}

// Same idea, but with a fixed keyboard script instead of the auto-pilot:
// left for two seconds, right for two, then left again, launched at once.
export function runScriptedKeys(seed, steps) {
  const world = createWorld(seed);
  const input = createInput();
  world.status = STATUS.SERVING;
  input.launchQueued = true;
  for (let i = 0; i < steps; i += 1) {
    input.left = i < 120 || i >= 240;
    input.right = i >= 120 && i < 240;
    stepWorld(world, input, STEP);
    if (world.status === STATUS.GAMEOVER) break;
  }
  return serializeWorld(world);
}

function playAuto(world, steps) {
  const input = createInput();
  input.auto = true;
  world.status = STATUS.SERVING;
  input.launchQueued = true;
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, input, STEP);
    if (world.status === STATUS.GAMEOVER) return;
  }
}

// Build the world a screenshot shows, by name:
//   title    — the title screen
//   wave1    — wave 1, mid-action
//   wave3    — wave 3, mid-action, after real wave-1 play
//   gameover — a real game over, reached by playing then missing the ember
export function buildShotWorld(name) {
  if (name === 'title') {
    return createWorld(WORLD_SEED);
  }
  if (name === 'wave1') {
    const world = createWorld(WORLD_SEED);
    playAuto(world, 480);
    return world;
  }
  if (name === 'wave3') {
    const world = createWorld(WORLD_SEED);
    playAuto(world, 900);
    // Fresh lives for the wave-3 shot, so the HUD reads 3 pips.
    world.lives = 3;
    world.wave = 3;
    buildWave(world, 3);
    resetServe(world);
    playAuto(world, 480);
    return world;
  }
  if (name === 'gameover') {
    const world = createWorld(WORLD_SEED);
    playAuto(world, 600);
    // One life left, the ember falling far from the paddle: the real death.
    world.lives = 1;
    world.paddle.x = 80;
    const ball = world.balls[0];
    if (ball) {
      ball.stuck = false;
      ball.x = 800;
      ball.y = 600;
      ball.vx = 0;
      ball.vy = 330;
    }
    world.status = STATUS.PLAYING;
    const input = createInput();
    for (let i = 0; i < 600 && world.status !== STATUS.GAMEOVER; i += 1) {
      stepWorld(world, input, STEP);
    }
    // The final score becomes the best score, as the live game does.
    if (world.score > world.best) world.best = world.score;
    return world;
  }
  return createWorld(WORLD_SEED);
}

// Wave shots keep playing under the auto-pilot once the page is open;
// title and game-over shots stay still.
export function shotAuto(name) {
  return name === 'wave1' || name === 'wave3';
}
