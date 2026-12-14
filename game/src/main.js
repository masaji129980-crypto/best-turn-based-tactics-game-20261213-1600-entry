// Emberfall Tactics — bootstrap: creates the game, runs the frame loop, steps the
// enemy phase one raider at a time so the player can watch it, and stages screenshot
// scenes from ?shot= (see shots.json). Desktop Chrome, mouse + keyboard, no network.
import { newGame, endPlayerTurn, beginPlayerTurn, checkEnd } from './state.js';
import { takeEnemyTurn } from './ai.js';
import { draw, pixelToTile, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { handleClick, handleKey } from './input.js';
import { stageShot } from './shots.js';
import { playSound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') ?? 20261213);
const shotName = params.get('shot');

let state = newGame(Number.isFinite(seedParam) ? seedParam : 20261213);
let screen = SCREEN_TITLE;
const ui = { hover: null, endTurnButton: null, abilityButton: null };

if (shotName) {
  screen = stageShot(shotName, state).screen;
  // A staged scene may carry a hover tile (for the damage preview): hand it to the UI.
  if (state.hover) ui.hover = { ...state.hover };
}

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

let enemyTimer = null;

function announce() {
  const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
  const last = state.log[state.log.length - 1];
  statusEl.textContent = [
    `Turn ${state.turn}. ${state.phase === 'player' ? 'Your turn.' : state.phase === 'enemy' ? 'Enemy turn.' : state.result}`,
    selected ? `Selected ${selected.name}, ${selected.hp} of ${selected.maxHp} health.` : '',
    last ? last.text : '',
  ].filter(Boolean).join(' ');
}

function finishOver() {
  if (enemyTimer) { clearTimeout(enemyTimer); enemyTimer = null; }
  screen = SCREEN_OVER;
  playSound(state.result === 'victory' ? 'win' : 'lose');
  announce();
}

/** After the player ends their turn, walk the raiders one by one, then start turn +1. */
function runEnemyPhaseAnimated() {
  const queue = state.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const tick = () => {
    if (state.result) { finishOver(); return; }
    const enemy = queue.shift();
    if (enemy) {
      if (enemy.hp > 0) takeEnemyTurn(state, enemy);
      if (state.result) { finishOver(); return; }
      enemyTimer = setTimeout(tick, 450);
    } else {
      beginPlayerTurn(state);
      if (state.result) finishOver();
      announce();
    }
  };
  tick();
}

function afterAction(action) {
  if (action === 'start') screen = SCREEN_PLAY;
  else if (action === 'restart') {
    state = newGame(seedParam);
    screen = SCREEN_TITLE;
  } else if (action === 'endturn') runEnemyPhaseAnimated();
  checkEnd(state);
  if (state.result && screen !== SCREEN_OVER) finishOver();
  announce();
}

function frame() {
  for (const f of state.floats) f.life -= 0.008;
  state.floats = state.floats.filter((f) => f.life > 0);
  draw(ctx, state, screen, ui);
  requestAnimationFrame(frame);
}

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 1280;
  const y = ((event.clientY - rect.top) / rect.height) * 720;
  ui.hover = pixelToTile(x, y);
  if (ui.hover) state.cursor = { ...ui.hover };
});

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 1280;
  const y = ((event.clientY - rect.top) / rect.height) * 720;
  afterAction(handleClick(state, screen, ui, x, y));
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') event.preventDefault();
  afterAction(handleKey(state, screen, ui, event.key));
});

announce();
requestAnimationFrame(frame);
