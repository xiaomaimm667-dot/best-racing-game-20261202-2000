# best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/xiaomaimm667-dot/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/xiaomaimm667-dot/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Cinder Loop GP

A top-down circuit racer that plays offline in a desktop browser from its
own static files: one wavy loop of asphalt, four cars, three laps, a lap
counter, a live speedometer, a minimap and a finish line that ends the
race and posts the results. Original idea, art and names; sound is
generated live with WebAudio (an engine hum and the countdown beeps), so
the game ships no audio files.

Arrow keys or WASD drive, S brakes and reverses, R restarts, Enter or a
click starts. Off the asphalt the grass eats your speed; the three
rivals (Vex, Mira and Oro) race the same loop with a gentle rubber band
so the pack stays honest.

## Run it

```sh
node serve.ts
```

then open http://localhost:8080.

To hand it in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` there
with the vendored make.fun library (`vendor/makefun-game.ts`, copied from
the competition kit unchanged).

## Screenshots

`screenshots/` holds real renders of this game's own code, staged
deterministically: open `game/index.html?shot=start|play|end&seed=1` (see
`shots.json`) and the game draws exactly that scene — the title over the
grid rolling out, a mid-race frame driven by the autopilot, and the
results board after a full simulated race.

Licence: MIT (see `LICENSE`).

---

Entered on [make.fun](https://make.fun/?ref=eager-puffin-56-5735&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards
