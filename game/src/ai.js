// Emberfall Tactics — enemy AI: each raider takes its turn in order. Gnawers and the
// brute charge the nearest warden; spitters hold their distance and shoot from range.
// The AI only calls the same move/attack rules the player uses, so it can never cheat.
import { attack, moveRange, moveUnit, unitAt, aliveUnits, terrainAt } from './state.js';
import { COLS, ROWS } from './config.js';

function manhattan(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function nearestPlayer(state, unit) {
  const players = aliveUnits(state, 'player');
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = manhattan(unit, p);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

/** Pick the in-range target the AI likes best: lowest HP first, then nearest. */
function pickTarget(state, unit) {
  const players = aliveUnits(state, 'player').filter(
    (p) => manhattan(unit, p) >= unit.minRange && manhattan(unit, p) <= unit.maxRange,
  );
  if (players.length === 0) return null;
  players.sort((a, b) => a.hp - b.hp || manhattan(unit, a) - manhattan(unit, b));
  return players[0];
}

/**
 * Where the unit should stand to attack its prey: the reachable tile that gets it in
 * range with the fewest steps, preferring one that is not on burning emberflow.
 * Spitters prefer to stay at range 2–3 instead of walking into melee. When no
 * reachable tile is in range yet, close the distance instead of standing still.
 */
function approachTile(state, unit, prey) {
  const range = moveRange(state, unit);
  let best = null;
  let bestScore = Infinity;
  const wantClose = unit.type === 'spitter' ? 0 : 1;
  for (const key of range.keys()) {
    const [col, row] = key.split(',').map(Number);
    const d = Math.abs(col - prey.col) + Math.abs(row - prey.row);
    const inRange = d >= unit.minRange && d <= unit.maxRange;
    const onEmber = terrainAt(col, row)?.hazard > 0;
    // In range: prefer fewest steps, then the right distance. Out of range: get closer.
    let score = inRange
      ? range.get(key) * 2 + (wantClose ? d : -d)
      : 100 + d * 10 + range.get(key);
    if (onEmber) score += 3; // raiders dislike standing in the burn too
    if (score < bestScore) { bestScore = score; best = { col, row }; }
  }
  return best;
}

/** Run one enemy's whole turn: move into range, then attack if it can. */
export function takeEnemyTurn(state, unit) {
  if (unit.hp <= 0) return;
  const prey = nearestPlayer(state, unit);
  if (!prey) return;
  let target = pickTarget(state, unit);
  if (!target && !unit.moved) {
    const tile = approachTile(state, unit, prey);
    if (tile) moveUnit(state, unit, tile.col, tile.row);
    target = pickTarget(state, unit);
  }
  if (target) attack(state, unit, target);
}

/** Run the whole enemy phase, one raider at a time, then hand back the player turn. */
export function runEnemyPhase(state, onStep) {
  const enemies = aliveUnits(state, 'enemy');
  for (const enemy of enemies) {
    if (state.result) break;
    takeEnemyTurn(state, enemy);
    if (onStep) onStep(enemy);
  }
  return state.result;
}

export { COLS, ROWS, unitAt };
