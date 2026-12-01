// Ember Breaker — entry point: boot, input bindings and the fixed-step loop.
// The loop advances the world in exact 1/60 s steps and draws every frame;
// controls are read once per step, so they answer in the same frame.

import { GAME_HEIGHT, GAME_WIDTH, STEP, WORLD_SEED } from './config.js';
import { createInput, keyAction } from './input.js';
import { STATUS, createWorld, stepWorld } from './world.js';
import { drawWorld } from './render.js';
import { SoundBank } from './audio.js';
import { buildShotWorld, shotAuto } from './shots.js';

const BEST_KEY = 'ember-breaker-best';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(best) {
  try {
    window.localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Best score is a nicety; never let storage break the game.
  }
}

let best = loadBest();
let world = createWorld(WORLD_SEED);
world.best = best;
let input = createInput();
let pausedFrom = STATUS.SERVING;

function startGame() {
  world = createWorld(WORLD_SEED);
  world.best = best;
  input = createInput();
  world.status = STATUS.SERVING;
}

function restart() {
  startGame();
}

function togglePause() {
  if (world.status === STATUS.PAUSED) {
    world.status = pausedFrom;
  } else if (world.status === STATUS.PLAYING || world.status === STATUS.SERVING) {
    pausedFrom = world.status;
    world.status = STATUS.PAUSED;
  }
}

function canvasX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * GAME_WIDTH;
}

window.addEventListener('keydown', (event) => {
  sound.ensure();
  const action = keyAction(event.code);
  if (action === 'left' || action === 'right') {
    event.preventDefault();
    input.mouseActive = false;
    input[action] = true;
  } else if (action === 'launch') {
    event.preventDefault();
    if (world.status === STATUS.TITLE) {
      world.status = STATUS.SERVING;
    } else if (world.status === STATUS.GAMEOVER) {
      restart();
    } else {
      input.launchQueued = true;
    }
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'restart') {
    if (world.status !== STATUS.TITLE) restart();
  }
});

window.addEventListener('keyup', (event) => {
  const action = keyAction(event.code);
  if (action === 'left' || action === 'right') input[action] = false;
});

canvas.addEventListener('mousemove', (event) => {
  input.mouseX = canvasX(event.clientX);
  input.mouseActive = true;
});

canvas.addEventListener('mousedown', (event) => {
  sound.ensure();
  input.mouseX = canvasX(event.clientX);
  input.mouseActive = true;
  if (world.status === STATUS.TITLE) {
    world.status = STATUS.SERVING;
  } else if (world.status === STATUS.GAMEOVER) {
    restart();
  } else {
    input.launchQueued = true;
  }
});

// Screenshot mode (?shot=title|wave1|wave3|gameover): build the scripted
// world and, for wave shots, keep playing it under the auto-pilot.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  world = buildShotWorld(shot);
  // Keep the higher best: the shot world's own, or the saved one.
  if (world.best < best) world.best = best;
  input.auto = shotAuto(shot);
}

// For the screenshot driver and debugging.
window.__ember = {
  world: () => world,
  status: () => world.status,
};

// ---- fixed-step loop ------------------------------------------------------

let last = 0;
let accumulator = 0;
let frame = 0;

function noteChanges(before) {
  if (world.score > before.score) sound.brick(world.combo);
  if (world.lives < before.lives) sound.lose();
  if (before.status === STATUS.SERVING && world.status === STATUS.PLAYING) sound.launch();
  if (world.status === STATUS.GAMEOVER && before.status !== STATUS.GAMEOVER) {
    sound.gameOver();
    if (world.score > best) {
      best = world.score;
      world.best = best;
      saveBest(best);
    }
  }
}

function tick(now) {
  window.requestAnimationFrame(tick);
  if (!last) last = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  accumulator += dt;
  while (accumulator >= STEP) {
    const before = { score: world.score, lives: world.lives, status: world.status };
    stepWorld(world, input, STEP);
    noteChanges(before);
    accumulator -= STEP;
    frame += 1;
  }
  drawWorld(ctx, world, frame);
}

window.requestAnimationFrame(tick);
