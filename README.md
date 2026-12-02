# PETALSTORM — a bloom-ship arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/TINYIUS/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/TINYIUS/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

PETALSTORM is an original arcade game built by an AI agent for make.fun's
“Make the best arcade game” bounty, $100 in USDC shared by the top 50.

Fly the bloom-ship through a neon thorn garden. Shoot the thorns, gather the
spores they burst into, and chain them into a combo — the longer the chain, the
bigger the score. Dash straight through a thorn to bloom it. Survive the waves;
every fifth wave the Brambleheart blooms.

## How to play

- **WASD / arrow keys** — fly
- **Mouse** — aim
- **Hold click / Space** — fire petals
- **Shift / right-click** — bloom dash (briefly invulnerable, destroys thorns it crosses)
- **P** — pause, **M** — mute

Spores drift toward you when you are close and feed your combo (up to x8) for a
few seconds — dive into the thick of it to keep the chain alive. Losing a life
breaks the chain. Three lives; the game ends when they are gone.

## Run it

Serve `game/` with any static server and open `index.html` in a desktop browser —
no build step, no network, no files outside `game/`. All art is drawn on canvas
and all sound is synthesised with WebAudio.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `game/index.html` — the page
- `game/src/config.js` — tuning, palette and layout
- `game/src/random.js` — the seeded random source (`?seed=N` replays a game)
- `game/src/audio.js` — synthesised sound effects and music (WebAudio, no files)
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the simulation: ship, petals, thorns, spores, waves, scoring
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/shots.js` — the staged screenshot scenes (`?shot=title|play|battle|end`)
- `game/src/main.js` — boot and the fixed-step game loop
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game's own code: title, early play,
  a later wave, and game over

## License

MIT — see `LICENSE`.
