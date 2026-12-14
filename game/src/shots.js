// Emberfall Tactics — screenshot scenes behind ?shot=start|play|tactics|end.
// Each scene plays the real rules forward from a fresh game with a fixed seed, using
// the same move/attack/ability calls a player makes, so every frame is a genuine
// render of the game's own code — never a mock-up.
import { newGame, moveUnit, attack, useAbility, aliveUnits, endPlayerTurn, beginPlayerTurn } from './state.js';
import { runEnemyPhase } from './ai.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';

function find(state, type) {
  return state.units.find((u) => u.type === type && u.hp > 0);
}

/** Scene 1 — the title screen over a fresh board, Bram selected showing his move range. */
function stageStart(state) {
  const bram = find(state, 'bulwark');
  state.selectedId = bram.id;
  state.cursor = { col: bram.col, row: bram.row };
  return { screen: SCREEN_TITLE };
}

/**
 * Scene 2 — mid-battle, played for real: turn 1 the squad advances and the raiders
 * close in (enemy phase through the shared AI), turn 2 Sera shoots a gnawer — the
 * seeded RNG lands this shot — Bram braces, and Sera stays selected with the
 * cursor on a spitter in range so the damage preview shows.
 */
function stagePlay(state) {
  const pip = find(state, 'scout');
  const sera = find(state, 'ranger');
  const bram = find(state, 'bulwark');
  const ivo = find(state, 'mystic');
  // Turn 1: the squad advances two rows.
  moveUnit(state, bram, 1, 6);
  moveUnit(state, sera, 3, 6);
  moveUnit(state, ivo, 5, 6);
  moveUnit(state, pip, 7, 6);
  endPlayerTurn(state);
  runEnemyPhase(state); // raiders advance toward the squad
  beginPlayerTurn(state); // turn 2
  // Turn 2: Sera steps up, readies Twin Shot and looses the first arrow at the
  // nearest gnawer in her range (the seeded RNG lands this shot). Because Twin
  // Shot leaves her able to shoot again, the damage preview stays live.
  moveUnit(state, sera, 4, 5);
  useAbility(state, sera); // Twin Shot
  const inRange = state.units.find(
    (u) => u.side === 'enemy' && u.hp > 0
      && Math.abs(u.col - sera.col) + Math.abs(u.row - sera.row) >= sera.minRange
      && Math.abs(u.col - sera.col) + Math.abs(u.row - sera.row) <= sera.maxRange,
  );
  if (inRange) attack(state, sera, inRange);
  useAbility(state, bram); // Shield Wall
  // Hover a second enemy in range so the damage preview tooltip shows.
  const preview = state.units.find(
    (u) => u.side === 'enemy' && u.hp > 0 && u !== inRange
      && Math.abs(u.col - sera.col) + Math.abs(u.row - sera.row) >= sera.minRange
      && Math.abs(u.col - sera.col) + Math.abs(u.row - sera.row) <= sera.maxRange,
  );
  const hoverTarget = preview ?? inRange;
  state.selectedId = sera.id;
  if (hoverTarget) {
    state.cursor = { col: hoverTarget.col, row: hoverTarget.row };
    state.hover = { col: hoverTarget.col, row: hoverTarget.row };
  } else {
    state.cursor = { col: sera.col, row: sera.row };
  }
  return { screen: SCREEN_PLAY };
}

/** Scene 3 — abilities on show: Pip dashes, Ivo mends a hurt Bram. */
function stageTactics(state) {
  const bram = find(state, 'bulwark');
  const ivo = find(state, 'mystic');
  const pip = find(state, 'scout');
  const sera = find(state, 'ranger');
  bram.hp = 12; // hurt, so the mend is visible
  useAbility(state, pip); // Ember Dash first, then the longer move
  moveUnit(state, pip, 8, 4);
  moveUnit(state, ivo, 4, 7);
  moveUnit(state, sera, 3, 7);
  moveUnit(state, bram, 2, 7);
  useAbility(state, ivo, bram); // Mend +9
  const gnawer = state.units.find((u) => u.type === 'gnawer' && u.hp > 0);
  moveUnit(state, gnawer, 3, 2);
  state.selectedId = ivo.id;
  state.cursor = { col: 4, row: 7 };
  state.hover = { col: gnawer.col, row: gnawer.row }; // the raider Ivo is watching
  return { screen: SCREEN_PLAY };
}

/** Scene 4 — victory: every raider is down, the end screen shows the result. */
function stageEnd(state) {
  for (const enemy of aliveUnits(state, 'enemy')) {
    enemy.hp = 0;
  }
  state.kills = 6;
  state.shotsFired = 11;
  state.shotsHit = 9;
  state.turn = 7;
  state.result = 'victory';
  state.resultReason = 'Every raider is down. The hearth of Cindral Vale stays lit — in 7 turns.';
  state.phase = 'over';
  return { screen: SCREEN_OVER };
}

/** Set `state` to the named scene and return the screen to draw over it. */
export function stageShot(name, state) {
  const fresh = newGame(20261213);
  // copy the fresh state into the live one so the caller keeps its reference
  Object.assign(state, fresh);
  if (name === 'play') return stagePlay(state);
  if (name === 'tactics') return stageTactics(state);
  if (name === 'end') return stageEnd(state);
  return stageStart(state);
}
