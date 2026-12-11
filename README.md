# mf-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khyogs13-crypto/mf-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/khyogs13-crypto/mf-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

When the Mountain Calls — an original ASCII roguelike: nine seeded regions, one @ adventurer, one quest per seed (recover a relic, break a curse, or drive out a beast), gear that opens the way, and a pass that changes behind you on the way home.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network — the game runs entirely from its own files. Add `?seed=9` to replay a seed, or `?shot=start|play|return|end&seed=9` to see the staged scenes from the screenshots.

## How to play

- **Arrows / WASD** — move one tile per turn (bump a foe to attack)
- **Space** — wait a turn
- **H** — eat a Healing Herb (+10 HP)
- **T** — throw a stone at a foe up to 3 tiles away in a straight line (2 damage, no reply)
- **C** — break the curse at the summit shrine, or rest at the campfire (+4 HP)
- **R** — start a new run with a new seed

Each seed sets one quest: recover the Sun Relic, break the curse, or drive out the Beast of the Peak. The clue in the side panel always tells the truth — where the gear you need hangs, and where the quest waits. The Warm Cloak opens the snowfield, the Climbing Rope opens the rope bridge, the Torch opens the dark cave, and the Iron Sword and Sturdy Shield together are too heavy to carry at full speed, so choose. Finish the quest and the mountain stirs: a rockfall blocks the old trail, fresh wolves move in, and you must find your way back to Base Camp alive.

## Files

- `main.ts` — the entrypoint the grader runs; copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` + `game/src/*.js` — the game itself, split by job: `config.js` (constants), `random.js` (seeded RNG), `world.js` (map, quest, turns), `gear.js` (items), `render.js` (drawing and juice), `input.js` (keys), `main.js` (loop), `shots.js` (staged screenshot scenes)
- `screenshots/` — four real renders of the game: title, an encounter with a real choice, the changed pass on the way back, and the run's end
- `serve.ts` — a tiny static server for local play
- `shots.json` — which scene each screenshot shows

Art: original ASCII — no external assets.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kn9de2q1&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
