# curling-clash

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/leegos94/curling-clash/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/leegos94/curling-clash/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Curling Clash — a complete, original top-down curling game that plays offline in a desktop browser from its own static files (no library, no network). You are Red, against a Yellow AI that draws, guards and takes out. Aim with the arrow keys, hold Space to charge an oscillating power meter and release to deliver; hold Space while your stone slides to sweep it farther. Stones curl, collide and bounce off the boards; a stone that fails the hog line is removed. Six ends, four stones a side, the hammer passes to the side that concedes, and an end scores by closest-to-the-button. Title, play, end-summary and game-over screens, brush trail, score panels and a saved best margin.

## Run it

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Or just open `game/index.html` in a desktop browser — it runs entirely from the static files.

## Build the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # copies game/ + screenshots/, writes out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
