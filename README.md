# SLIPHEAT KARTS — drafting charges your boost but cooks your tires until grip dies: 3 tracks × 8 karts × 6 items × 3 laps, 60 item boxes + 80 coins a lap

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/didinska21/kart-0012b/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/didinska21/kart-0012b/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

A complete offline kart racer in plain HTML5 canvas — no build step, no network.
Open `game/index.html` in desktop Chrome and race.

## The one mechanic that runs the whole race

Sit in another kart's slipstream and two meters climb together:

- **💨 DRAFT CHARGE** — fills fast in the tow; at 100% it bursts into a boost.
- **🔥 TIRE HEAT** — the same dirty air cooks your tires. Past the white tick
  your tires are *cooked*: grip dies, the kart wanders and slides, speed scrubs.

So every overtake is a decision: stay in the tow and charge, or peel out into
clean air — or dive for a blue **❄ COOL** strip — before your grip is gone.
The AI racers live under the same rule: they hunt slipstreams, then peel out
to cool off, and you can watch their tires glow when they stay too long.

## Content

- **3 tracks** — Ember Foundry (lava works), Coral Reef Run (sunken causeway),
  Neon Rooftops (midnight skyline); each with a dirt **shortcut** chord,
  6 cooling strips, kerbs, a finish gantry and themed dressing.
- **8 karts** on a two-column grid, you start **8th**; live position tags,
  standings, minimap with shortcut, lap counter, race timer, speedometer.
- **6 items**, position-weighted so leaders get defence and trailers get
  comebacks: Seeker Rocket, Peel Trap, Bubble Shield, Star Surge, Grid Bolt,
  Triple Boost. Hits spin you exactly once; a shield eats one hit.
- **3 laps**, drift-boost (hold SHIFT in a turn, release for boost),
  **60 item boxes + 80 coins a lap** on a weaving coin line.
- Podium finish with confetti, full standings and next-track flow.

## Controls

| Input | Action |
|---|---|
| ↑ / W | drive |
| ↓ / S | brake / reverse |
| ← → / A D | steer (mouse hold also steers) |
| SHIFT / SPACE | drift — release for drift-boost |
| E / X / click | use item |
| R | respawn on track |
| 1 / 2 / 3, ENTER | pick track, start |

## Layout

- `game/index.html` + `game/src/` — `config.js` (racers/items/tuning),
  `tracks.js` (spline geometry, pickups), `items.js` (weighted rolls, effects),
  `render.js` (close camera, karts, HUD, podium), `main.js` (simulation).
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to the output
  and writes `dossier.json` with the vendored kit library.
- `screenshots/` — cover grid launch, cooked tires, item action, podium.

## Race notes

Drafting is a bargain with a price: the slipstream fills CHARGE fast, but
the dirty air behind a rival pushes HEAT up until the tires cook and grip
dies mid-corner. Break into clean air or cross a blue cooling strip to shed
heat, spend the charge on the straight, and the same physics punishes every
rival who camps in your wake.
