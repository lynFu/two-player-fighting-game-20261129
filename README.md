# Cinder & Gale — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/lynFu/two-player-fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/lynFu/two-player-fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Entered in the make.fun bounty [best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200). New to make.fun? Join with my referral link: https://make.fun/r/mpd17n5r

A complete original two-player fighting game in one browser page. Two fighters,
Cinder the Ember Brawler and Gale the Storm Dancer, duel on a cliffside at dusk:
health bars, a 60-second round timer, best-of-three rounds, and a winner at the end
of every round.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server —
`node serve.ts` serves it at http://localhost:8080). No network, no build step.

| | Player 1 (Cinder) | Player 2 (Gale) |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (fast, short) | F | , |
| Heavy (slow, hard, knockback) | G | . |
| Sweep (low, knocks down) | H | / |
| Special (needs a full meter) | T | ' |

Enter starts, Esc pauses, M toggles the music, D on the title screen runs a demo
match where the game plays itself. Clicking also works on the menus.

## The fight

- **Moves with distinct reach and recovery:** the jab comes out in 0.07 s and
  recovers fast but barely reaches; the heavy takes 0.2 s to wind up, hits harder
  and throws the opponent back; the sweep is low, long and knocks down.
- **Blocking** holds the hit to 1 chip damage but leaves you in blockstun; a low
  sweep still has to be respected.
- **Meter** builds as you deal and take damage. At 100, the special fires a
  fireball / storm bolt across the arena.
- **Hitstop, sparks and knockback** sell every landed hit; a round ends on K.O.
  or on the timer (higher health wins), and the first to two rounds takes the match.

## Screens

Title → character select → fight → round banner → winner screen → rematch.
`?demo=1` plays an autopilot match. `?shot=select|fight|special|ko&seed=N` stages
a deterministic scene for screenshots. `?test=1` runs a headless self-test.

## Source layout

- `game/index.html` — the page shell, nothing else.
- `game/src/config.js` — arena, timing and balance numbers.
- `game/src/random.js` — seeded random for deterministic demos and shots.
- `game/src/audio.js` — WebAudio-synthesised hits, blocks, bells and music.
- `game/src/fighters.js` — the two original fighters and how they differ.
- `game/src/combat.js` — fighter states, hit resolution, rounds and the timer.
- `game/src/ai.js` — the autopilot that plays a fighter on its own.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/render.js` — the PixiJS stage, fighters, particles, HUD and screens.
- `game/src/shots.js` — the deterministic screenshot scenes.
- `game/src/main.js` — boot, the fixed-step loop and screen flow.
- `game/vendor/pixi.min.js` — PixiJS 7.4.2 (MIT), vendored; the only library.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library.

All art is original and drawn by the game's own code (the stage layers are baked
to textures at load; the fighters are drawn every frame), and all sound is
synthesised with WebAudio — nothing is copied from a commercial game, and the
game loads no file outside `game/`.

## License

MIT — see `LICENSE`.
