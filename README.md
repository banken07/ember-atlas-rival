# EMBER ATLAS II — Rival of the Ashen Maze

![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/banken07/ember-atlas-rival/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/banken07/ember-atlas-rival/reward.svg)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

A fog-of-war maze race: you and **Sable, a rival AI cartographer**, chart the
same ashen maze at the same time. She pathfinds to the keys, opens her own
seals, snatches embers you leave behind, and races you to the Dawn Gate.
Beat her for +400.

## What's inside (honest numbers)

- **12 named districts**, 15×10 up to 33×22, seeded and tuned so the solver
  optimum climbs 53 → 407 moves
- **3 maze algorithms** you can pick — Backtracker, Prim's, Wilson's — each
  really generates a different perfect maze
- **3 difficulties** — Calm / Standard / Tempest (fog radius, oil drain,
  warden speed, rival speed, hearts)
- **Rival AI race** with a live progress panel (you vs Sable %), her teal
  trail on the board and the chart, race bonus / first-finish callout
- **36 district quests** (3 per district: chart 90%, no-damage, ember sweep,
  beat Sable, par star, no-thread, swift, beat your ghost) paying ember bank
- **Weather events** — ash storm shrinks your lantern, ember rain drops bonus
  embers, warden frenzy speeds the hunt; banner + countdown, real effects
- **Ghost replay** — your best run per district is recorded and races beside
  you as a translucent ghost (toggleable)
- **Level editor** — click walls to toggle, place start/exit/key/gate, solver
  validates solvability and the sealed-exit rule before you play, shareable
  seed strings
- **4 warden types** — patrol, chaser (line-of-sight), sentry (rotating cone),
  stalker (teleports near you) — plus the **Gatekeeper boss** in District XII
  (3 HP, strike with Space)
- **156 embers**, portals, lava-pool traps, oil flasks, checkpoint flags,
  hint thread (−8 oil)
- **8 upgrades** in the Cartographer's Outfitter, bought with ember bank,
  every one with a real gameplay effect
- **24 feats** with panel + toast, **36 par stars** (12 districts × 3)
- Daily seed and Endless modes, progress in localStorage, synth audio, fully
  offline, keyboard + mouse

## How it plays

Step cell by cell with WASD/arrows or by clicking a neighbouring cell — there
is deliberately **no click-to-destination auto-pathfind** for the player
(Sable pathfinds; that is her mechanic). Fog hides the maze beyond your
lantern; charted cells stay as memory and ink into the atlas chart minimap.
Ember keys open sealed gates in sequence; the Dawn Gate stays sealed until
every gate is open, and its beacon glows through the fog. Lantern oil drains
as you move and breathe; hearts run out when wardens catch you. Either
reaching zero is a clear game over with restart. Par is calibrated from the
state-space solver optimum × 1.3 moves, par time = par moves × 0.8 s
(Swift Boots stretches both).

Scoring: keys +150, gates +200, embers +100 (more with Ember Magnet),
checkpoints +50, oil flask +40, Gatekeeper +150 per strike (+350 for the
kill), clear bonus +500, par bonus, race bonus +400 for beating Sable.
The panel shows the live breakdown and it always sums to the HUD score.

## Audit (simulated, not claimed)

The shipped maze module is audited headlessly: 200 seeds × 12 tiers,
state-space BFS over position × gates-opened × key-in-hand.

- Exit reachable **without any key: 0.00%** in every tier
- Solvable with keys: **100%** in every tier
- Par = solver optimum × 1.3 in every district

Full numbers are in the build log of the submission; the audit script imports
the exact `game/js/maze.js` the browser runs.

## Run it

```sh
node serve.ts        # http://localhost:8377
node main.ts         # builds the make.fun dossier
```

No dependencies, no network, Node 22+. The game itself is static files under
`game/` — open `game/index.html` in any browser.

## Screenshots

1. `screenshots/1-rival-race.jpg` — District VII, racing Sable, hint thread, race panel
2. `screenshots/2-outfitter-quests.jpg` — Outfitter: 8 upgrades + 24 feats, quest panel
3. `screenshots/3-gatekeeper-storm.jpg` — District XII boss under an ash storm
4. `screenshots/4-dawn-gate.jpg` — cleared: stars, quests, feats, race result
