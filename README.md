# Ember Breaker

[![Best Arcade Game](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/wantorieta15/arcade-game-akun2-v2/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/wantorieta15/arcade-game-akun2-v2/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

A neon breakout arcade game, built for the [Best Arcade Game](https://make.fun/c/best-arcade-game-20261201-2000) bounty on make.fun.

## The game

Bounce the ember. Smash every brick. Do not let it fall.

- **One rule, mastered over a hundred rounds:** keep the ember on the paddle.
- **Five bricks:** Ember (50), Sturdy (2 hits, 100), Crystal (3 hits, 150), Gold (+250 bonus), Steel (unbreakable).
- **Combo multiplier up to x8** — it climbs with every brick broken and resets the moment a ball touches the paddle, so risk pays.
- **Power-ups** drop from broken bricks: WIDE paddle, MULTI ball, SLOW ember, +1 LIFE.
- **Waves escalate:** faster ember, tougher walls, +500 clear bonus each wave.
- **Feel:** keyboard and mouse in the same frame, bounce angle follows where the ember lands on the paddle, instant restart with R or a click, particle burst on every break, synth sound effects (WebAudio, no files), and a clear reason for every death.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts
```

- Move: mouse or arrow keys / A D
- Launch: SPACE or click
- Pause: P — Restart: R

## Layout

```
main.ts            the hand-in program (copies game/ + screenshots/, writes dossier.json)
vendor/            the kit's makefun-game.ts, unchanged
game/index.html    the page
game/src/config.js   all tunable numbers
game/src/random.js   seeded RNG (mulberry32)
game/src/input.js    keyboard + mouse state
game/src/world.js    rules and the fixed-step simulation
game/src/render.js   canvas drawing, HUD and screens
game/src/shots.js    scripted play for screenshots and the determinism proof
game/src/audio.js    WebAudio synth effects
game/src/main.js     boot and the 1/60 s loop
screenshots/        4 real renders of the game in a browser
```

## Determinism

The simulation runs on a seeded RNG with a fixed 1/60 s timestep and no
`Math.random()`, `Date.now()` or `performance.now()` in the simulation path.
Two scripted runs produce byte-identical world states (see `game/src/shots.js`).

## License

MIT — see [LICENSE](LICENSE).
