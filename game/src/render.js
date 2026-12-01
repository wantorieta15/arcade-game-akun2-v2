// Ember Breaker — rendering: everything the player sees, on one canvas.
// The draw reads the world only; the twinkle clock is the frame counter the
// main loop passes in, so rendering never touches the simulation.

import {
  BALL,
  BRICKS,
  BRICK_TYPES,
  GAME_HEIGHT,
  GAME_WIDTH,
  HUD_HEIGHT,
  PADDLE,
  POWERUP,
} from './config.js';
import { STATUS } from './world.js';

const POWERUP_LABELS = { wide: 'W', multi: 'M', slow: 'S', life: '+1' };
const POWERUP_COLORS = { wide: '#2dd4ee', multi: '#ff9e4d', slow: '#b78bff', life: '#4ade80' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, world, frame) {
  const sky = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  sky.addColorStop(0, '#0a0618');
  sky.addColorStop(0.55, '#12082e');
  sky.addColorStop(1, '#1d0b2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  for (const star of world.stars) {
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame * 0.02 * star.speed + star.phase));
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#e8e4ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(6, 3, 16, 0.72)';
  ctx.fillRect(0, 0, GAME_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, HUD_HEIGHT - 2, GAME_WIDTH, 2);
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('SCORE', 20, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(String(world.score), 20, 38);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('WAVE', GAME_WIDTH / 2, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(String(world.wave), GAME_WIDTH / 2, 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb37a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('LIVES', GAME_WIDTH - 20, 16);
  for (let i = 0; i < world.lives; i += 1) {
    const x = GAME_WIDTH - 28 - i * 26;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(x, 38, 8, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.arc(x, 38, 3.5, 0, 6.283);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8d84b8';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(`BEST ${world.best}`, GAME_WIDTH / 2, 68);
}

function drawBricks(ctx, world) {
  for (const brick of world.bricks) {
    if (!brick.alive) continue;
    const type = BRICK_TYPES[brick.kind];
    ctx.save();
    ctx.shadowColor = type.glow;
    ctx.shadowBlur = 10;
    ctx.fillStyle = type.color;
    roundRect(ctx, brick.x, brick.y, BRICKS.width, BRICKS.height, 5);
    ctx.fill();
    ctx.restore();
    // Crack lines show remaining hits on tough bricks.
    if (brick.maxHp > 1 && brick.hp < brick.maxHp) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(brick.x + 12, brick.y + 4);
      ctx.lineTo(brick.x + 30, brick.y + BRICKS.height - 5);
      ctx.moveTo(brick.x + 44, brick.y + 5);
      ctx.lineTo(brick.x + 60, brick.y + BRICKS.height - 4);
      ctx.stroke();
    }
    if (brick.kind === 'gold') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+250', brick.x + BRICKS.width / 2, brick.y + BRICKS.height / 2 + 1);
    }
  }
}

function drawPaddle(ctx, world) {
  const paddle = world.paddle;
  const x = paddle.x - paddle.width / 2;
  ctx.save();
  ctx.shadowColor = '#ff7a1a';
  ctx.shadowBlur = 16;
  const grad = ctx.createLinearGradient(x, 0, x + paddle.width, 0);
  grad.addColorStop(0, '#ff9e4d');
  grad.addColorStop(0.5, '#ff7a1a');
  grad.addColorStop(1, '#ff3b47');
  ctx.fillStyle = grad;
  roundRect(ctx, x, PADDLE.y, paddle.width, PADDLE.height, 7);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(x + 8, PADDLE.y + 3, paddle.width - 16, 3);
}

function drawBalls(ctx, world) {
  for (const ball of world.balls) {
    ctx.save();
    ctx.shadowColor = '#ffd60a';
    ctx.shadowBlur = 18;
    const grad = ctx.createRadialGradient(
      ball.x - 2, ball.y - 2, 1, ball.x, ball.y, BALL.radius + 2,
    );
    grad.addColorStop(0, '#fff7cc');
    grad.addColorStop(0.5, '#ffd60a');
    grad.addColorStop(1, '#ff7a1a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL.radius, 0, 6.283);
    ctx.fill();
    ctx.restore();
  }
}

function drawPowerups(ctx, world) {
  for (const drop of world.powerups) {
    const color = POWERUP_COLORS[drop.kind];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0a0618';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, POWERUP.radius, 0, 6.283);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(POWERUP_LABELS[drop.kind], drop.x, drop.y + 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawCombo(ctx, world) {
  if (world.combo < 2) return;
  const mult = Math.min(world.combo + 1, 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 20px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(`COMBO x${mult}`, GAME_WIDTH - 20, 96);
}

function drawMessage(ctx, world) {
  if (world.messageTimer <= 0 || !world.message) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7f7';
  ctx.font = 'bold 26px monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, GAME_WIDTH / 2, 300);
}

function overlay(ctx, lines) {
  ctx.fillStyle = 'rgba(6, 3, 16, 0.78)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = 190;
  for (const line of lines) {
    ctx.fillStyle = line.color;
    ctx.font = line.font;
    ctx.fillText(line.text, GAME_WIDTH / 2, y);
    y += line.gap;
  }
}

function drawTitle(ctx, world) {
  overlay(ctx, [
    { text: 'EMBER BREAKER', color: '#ff7a1a', font: 'bold 58px monospace', gap: 66 },
    { text: 'a neon breakout arcade', color: '#b7a8ff', font: 'bold 18px monospace', gap: 44 },
    { text: 'Bounce the ember. Smash every brick. Do not let it fall.', color: '#ffffff', font: '16px monospace', gap: 30 },
    { text: 'Move: mouse or arrow keys  •  Launch: SPACE or click', color: '#c9c2e8', font: '15px monospace', gap: 30 },
    { text: 'P pause  •  R instant restart  •  Combo grows until the paddle touches', color: '#c9c2e8', font: '15px monospace', gap: 44 },
    { text: world.best > 0 ? `BEST  ${world.best}` : 'CLICK OR PRESS SPACE TO PLAY', color: '#ffd60a', font: 'bold 20px monospace', gap: 40 },
  ]);
}

function drawPaused(ctx) {
  overlay(ctx, [
    { text: 'PAUSED', color: '#ffffff', font: 'bold 52px monospace', gap: 60 },
    { text: 'Press P to keep playing', color: '#c9c2e8', font: '16px monospace', gap: 40 },
  ]);
}

function drawGameOver(ctx, world) {
  overlay(ctx, [
    { text: 'GAME OVER', color: '#ff3b47', font: 'bold 56px monospace', gap: 62 },
    { text: world.deathReason, color: '#ffffff', font: '17px monospace', gap: 52 },
    { text: `FINAL SCORE   ${world.score}`, color: '#ffd60a', font: 'bold 30px monospace', gap: 46 },
    { text: `WAVE REACHED   ${world.wave}`, color: '#ffffff', font: 'bold 22px monospace', gap: 36 },
    { text: `BEST COMBO   x${Math.min(world.bestCombo + 1, 8)}`, color: '#7fe7f7', font: 'bold 22px monospace', gap: 36 },
    { text: `BEST SCORE   ${world.best}`, color: '#b7a8ff', font: 'bold 18px monospace', gap: 48 },
    { text: 'Press R or click to play again', color: '#c9c2e8', font: '16px monospace', gap: 40 },
  ]);
}

// Draw one frame of the world.
export function drawWorld(ctx, world, frame) {
  drawBackground(ctx, world, frame);
  drawBricks(ctx, world);
  drawPaddle(ctx, world);
  drawBalls(ctx, world);
  drawPowerups(ctx, world);
  drawParticles(ctx, world);
  drawHud(ctx, world);
  drawCombo(ctx, world);
  drawMessage(ctx, world);
  if (world.status === STATUS.TITLE) drawTitle(ctx, world);
  else if (world.status === STATUS.PAUSED) drawPaused(ctx);
  else if (world.status === STATUS.GAMEOVER) drawGameOver(ctx, world);
  else if (world.status === STATUS.SERVING) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPACE or CLICK to launch the ember', GAME_WIDTH / 2, 480);
  }
}
