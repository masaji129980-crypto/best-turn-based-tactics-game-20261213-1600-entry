// Emberfall Tactics — input: mouse clicks and keyboard, wired to the same rules the
// AI uses. Click a warden to select, click a blue tile to move, click a red enemy to
// attack, click a green ally to mend. Tab cycles, Esc deselects, Space ends the turn.
import {
  unitAt, moveUnit, attack, useAbility, endPlayerTurn, canAttack,
} from './state.js';
import { pixelToTile } from './render.js';
import { playSound } from './audio.js';

function inside(box, x, y) {
  return box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

/** Handle a click at canvas pixel (x, y). Returns 'start' | 'restart' | null for screen changes. */
export function handleClick(state, screen, ui, x, y) {
  if (screen === 'title') {
    playSound('start');
    return 'start';
  }
  if (screen === 'over') {
    playSound('start');
    return 'restart';
  }
  if (state.phase !== 'player') return null;
  if (inside(ui.endTurnButton, x, y)) {
    playSound('endturn');
    endPlayerTurn(state);
    return 'endturn';
  }
  if (inside(ui.abilityButton, x, y)) {
    const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
    if (selected) useAbilityButton(state, selected);
    return null;
  }
  const tile = pixelToTile(x, y);
  if (!tile) return null;
  const clicked = unitAt(state, tile.col, tile.row);
  const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);

  // Clicking an enemy while a unit is selected: attack if it is in range.
  if (clicked && clicked.side === 'enemy' && selected && canAttack(state, selected, clicked)) {
    const result = attack(state, selected, clicked);
    playSound(result.hit ? (result.killed ? 'kill' : 'hit') : 'miss');
    return null;
  }
  // Clicking an ally with Mend armed: heal them.
  if (clicked && clicked.side === 'player' && selected && selected.ability?.id === 'mend'
      && !selected.abilityUsed && !selected.acted && clicked.id !== selected.id) {
    const msg = useAbility(state, selected, clicked);
    if (msg) playSound('heal');
    return null;
  }
  // Clicking a friendly unit: select it.
  if (clicked && clicked.side === 'player') {
    state.selectedId = clicked.id;
    state.cursor = { col: clicked.col, row: clicked.row };
    playSound('select');
    return null;
  }
  // Clicking a tile with a unit selected: move there if it is in range.
  if (selected && !selected.moved) {
    if (moveUnit(state, selected, tile.col, tile.row)) playSound('move');
    return null;
  }
  state.selectedId = null;
  return null;
}

/** The ability button / A key: use the selected unit's ability (Mend needs a target click). */
export function useAbilityButton(state, selected) {
  if (selected.ability?.id === 'mend') {
    // Mend is targeted: the next click on a hurt ally heals them. Show a hint in the log.
    state.log.push({ text: 'Mend armed — click a hurt ally within 3 tiles to heal them.', kind: 'info' });
    if (state.log.length > 9) state.log.splice(0, state.log.length - 9);
    playSound('select');
    return;
  }
  const msg = useAbility(state, selected);
  if (msg) playSound(selected.ability.id === 'wall' ? 'wall' : 'ability');
}

/** Keyboard: arrows move the cursor, Enter selects/acts, Tab cycles, A ability, Space ends turn. */
export function handleKey(state, screen, ui, key) {
  if (screen === 'title' && (key === 'Enter' || key === ' ')) return 'start';
  if (screen === 'over' && (key === 'r' || key === 'R' || key === 'Enter')) return 'restart';
  if (state.phase !== 'player') return null;
  const players = state.units.filter((u) => u.side === 'player' && u.hp > 0);
  if (key === 'Tab') {
    const idx = players.findIndex((u) => u.id === state.selectedId);
    const next = players[(idx + 1) % players.length];
    state.selectedId = next.id;
    state.cursor = { col: next.col, row: next.row };
    playSound('select');
    return null;
  }
  if (key === 'Escape') {
    state.selectedId = null;
    return null;
  }
  if (key === ' ' || key === 'Spacebar') {
    playSound('endturn');
    endPlayerTurn(state);
    return 'endturn';
  }
  if (key === 'a' || key === 'A') {
    const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
    if (selected) useAbilityButton(state, selected);
    return null;
  }
  if (key.startsWith('Arrow')) {
    const c = { ...state.cursor };
    if (key === 'ArrowLeft') c.col = Math.max(0, c.col - 1);
    if (key === 'ArrowRight') c.col = Math.min(11, c.col + 1);
    if (key === 'ArrowUp') c.row = Math.max(0, c.row - 1);
    if (key === 'ArrowDown') c.row = Math.min(8, c.row + 1);
    state.cursor = c;
    ui.hover = { ...c };
    return null;
  }
  if (key === 'Enter') {
    return handleClick(state, screen, ui, 24 + state.cursor.col * 56 + 28, 72 + state.cursor.row * 56 + 28);
  }
  return null;
}
