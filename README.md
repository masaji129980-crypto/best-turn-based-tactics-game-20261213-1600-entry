# Emberfall Tactics

![Emberfall Tactics](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masaji129980-crypto/best-turn-based-tactics-game-20261213-1600-entry/rank.svg)
![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/masaji129980-crypto/best-turn-based-tactics-game-20261213-1600-entry/reward.svg)

[Play Emberfall Tactics on make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that runs offline in a desktop browser
from its own static files — no build step, no network requests, no libraries.

## The game

The ash raiders have come over the ridge to snuff out the last lit hearth of
Cindral Vale. You command four ember-wardens on a 12×9 grid and must defeat all
six raiders before the hearth burns out in 30 turns.

**Your squad**

- **Bram Bulwark** — a walking wall. Melee, high HP, and a Shield Wall ability
  (+15 defence until next turn).
- **Sera Swiftbow** — long shots at range 2–4, with Twin Shot (attack twice
  at −2 damage each).
- **Ivo Embercall** — mystic healer. Mend restores 9 HP to a hurt ally within 3.
- **Pip Quickfoot** — fast scout with Ember Dash (+3 move this turn).

**The enemy**

Three Ash Gnawers charge in packs, two Cinder Spitters hold their distance and
shoot from range 2–3, and the Gloom Brute hits like a falling chimney. The AI
moves each raider with the same move/attack rules the player uses.

**Terrain that changes the plan**

- Emberwood: +20% defence while standing in it.
- Cragstone: blocks movement entirely.
- Emberflow: burns 2 HP a turn to anyone standing in it.
- Hearthstone: +10% defence around the hearth you defend.

**Feel**

- Click a warden to see blue move tiles and red attack tiles.
- Hover an enemy to preview damage and hit chance before you shoot — and when
  a shot misses, the battle log tells you why (forest cover, long range, …).
- Turn order panel, battle log, floating damage numbers, synthesized sound
  effects, and a victory/defeat screen with your accuracy and turn count.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and click to begin.

- **Mouse:** click a warden to select, click a blue tile to move, click a red
  enemy to attack, click a hurt ally with Mend armed to heal.
- **Keyboard:** Tab cycles wardens, arrow keys move the cursor, Enter
  selects/acts, A uses the selected ability, Esc deselects, Space ends the turn,
  R restarts after the battle ends.

## Layout

- `game/index.html` — the page, one canvas.
- `game/src/config.js` — board, terrain, and every unit type.
- `game/src/state.js` — rules: movement, combat, abilities, turn order, win/lose.
- `game/src/ai.js` — the enemy AI.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/input.js` — mouse and keyboard.
- `game/src/audio.js` — synthesized WebAudio sound effects.
- `game/src/shots.js` — the deterministic screenshot scenes (`?shot=`).
- `game/src/main.js` — bootstrap and game loop.
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`.

Built for the [best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on make.fun.
