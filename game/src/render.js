// Emberfall Tactics — rendering: everything the player sees, drawn on one canvas.
// Board on the left, squad and log panels on the right, title and end screens on top.
import { COLS, ROWS, TILE, MAP, TERRAIN, MAX_TURNS } from './config.js';
import {
  terrainAt, unitAt, aliveUnits, moveRange, attackTiles, canAttack,
  hitChance, turnOrder, effectiveDefense,
} from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const BOARD_X = 24;
const BOARD_Y = 72;
const PANEL_X = 720;
const PANEL_W = 536;

function tileX(col) { return BOARD_X + col * TILE; }
function tileY(row) { return BOARD_Y + row * TILE; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const t = TERRAIN[MAP[row][col]];
      const x = tileX(col), y = tileY(row);
      ctx.fillStyle = t.color;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = t.edge;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      // Terrain dressing so the board reads at a glance.
      if (MAP[row][col] === 'F') {
        ctx.fillStyle = '#2c4d2a';
        ctx.beginPath();
        ctx.moveTo(x + 28, y + 10); ctx.lineTo(x + 44, y + 40); ctx.lineTo(x + 12, y + 40);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5d8a4a';
        ctx.beginPath();
        ctx.moveTo(x + 28, y + 16); ctx.lineTo(x + 40, y + 38); ctx.lineTo(x + 16, y + 38);
        ctx.closePath(); ctx.fill();
      } else if (MAP[row][col] === 'R') {
        ctx.fillStyle = '#33343a';
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 44); ctx.lineTo(x + 22, y + 16); ctx.lineTo(x + 38, y + 12);
        ctx.lineTo(x + 46, y + 44); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#6d6e78';
        ctx.beginPath();
        ctx.moveTo(x + 22, y + 16); ctx.lineTo(x + 38, y + 12); ctx.lineTo(x + 34, y + 30);
        ctx.lineTo(x + 24, y + 30); ctx.closePath(); ctx.fill();
      } else if (MAP[row][col] === 'E') {
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(x + 18, y + 30, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(x + 36, y + 22, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(x + 38, y + 40, 3, 0, Math.PI * 2); ctx.fill();
      } else if (MAP[row][col] === 'H') {
        ctx.fillStyle = '#ffd34d';
        ctx.beginPath();
        ctx.arc(x + 28, y + 28, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7a3c';
        ctx.beginPath();
        ctx.arc(x + 28, y + 28, 7, 0, Math.PI * 2); ctx.fill();
      }
      // faint grid coordinates on the first row/column
      if (row === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = '10px sans-serif';
        ctx.fillText(String(col + 1), x + 4, y + 12);
      }
    }
  }
}

function drawOverlays(ctx, state, ui) {
  const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
  if (selected && state.phase === 'player' && !selected.acted) {
    const range = selected.moved ? new Map() : moveRange(state, selected);
    ctx.fillStyle = 'rgba(80,160,255,0.30)';
    for (const key of range.keys()) {
      const [col, row] = key.split(',').map(Number);
      ctx.fillRect(tileX(col) + 2, tileY(row) + 2, TILE - 4, TILE - 4);
    }
    ctx.fillStyle = 'rgba(255,80,60,0.38)';
    for (const t of attackTiles(state, selected)) {
      const enemy = unitAt(state, t.col, t.row);
      if (enemy && enemy.side === 'enemy') {
        ctx.fillRect(tileX(t.col) + 2, tileY(t.row) + 2, TILE - 4, TILE - 4);
      }
    }
  }
  // hover tile outline
  if (ui.hover) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(tileX(ui.hover.col) + 1, tileY(ui.hover.row) + 1, TILE - 2, TILE - 2);
  }
  // keyboard cursor
  if (state.cursor) {
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(tileX(state.cursor.col) + 3, tileY(state.cursor.row) + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
  }
}

function drawUnit(ctx, unit, state) {
  const x = tileX(unit.col) + TILE / 2;
  const y = tileY(unit.row) + TILE / 2;
  const selected = state.selectedId === unit.id;
  const done = unit.moved && unit.acted;
  ctx.globalAlpha = done ? 0.55 : 1;
  // shadow + token
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 20, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = unit.color;
  ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#eaf6ff' : '#ffd9d0';
  ctx.lineWidth = selected ? 4 : 2.5;
  ctx.stroke();
  // silhouette glyph
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(unit.glyph, x, y + 1);
  // HP bar
  const w = 40;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - w / 2, y - 33, w, 6);
  ctx.fillStyle = unit.hp / unit.maxHp > 0.5 ? '#7be495' : unit.hp / unit.maxHp > 0.25 ? '#ffd34d' : '#ff5a4a';
  ctx.fillRect(x - w / 2 + 1, y - 32, (w - 2) * (unit.hp / unit.maxHp), 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(`${unit.hp}/${unit.maxHp}`, x, y - 40);
  // status pips
  let pipX = x - 14;
  ctx.font = 'bold 11px sans-serif';
  if (unit.wallUp) { ctx.fillStyle = '#9fc4ff'; ctx.fillText('🛡', pipX, y + 30); pipX += 14; }
  if (unit.twinUp || unit.twinSecond) { ctx.fillStyle = '#c9f0c9'; ctx.fillText('×2', pipX, y + 30); pipX += 14; }
  if (unit.dashUp) { ctx.fillStyle = '#ffd34d'; ctx.fillText('»', pipX, y + 30); }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(f.text, tileX(f.col) + TILE / 2, tileY(f.row) + TILE / 2 - (1 - f.life) * 26);
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = '#1c1712';
  ctx.fillRect(0, 0, 1280, 56);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🔥 EMBERFALL TACTICS', 24, 30);
  ctx.fillStyle = '#e8ddc8';
  ctx.font = '16px sans-serif';
  const phaseText = state.phase === 'player' ? 'Your turn' : state.phase === 'enemy' ? 'Enemy turn…' : 'Battle over';
  ctx.fillText(`Turn ${state.turn}/${MAX_TURNS}  •  ${phaseText}  •  Raiders left: ${aliveUnits(state, 'enemy').length}`, 340, 30);
  ctx.fillStyle = '#ffb347';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Objective: defeat every ash raider', 1256, 30);
  ctx.textAlign = 'left';
}

function drawPanel(ctx, state, ui) {
  const x = PANEL_X;
  ctx.fillStyle = '#241d16';
  roundRect(ctx, x, 72, PANEL_W, 504, 10);
  ctx.fill();
  ctx.strokeStyle = '#4a3d2c';
  ctx.lineWidth = 1;
  roundRect(ctx, x, 72, PANEL_W, 504, 10);
  ctx.stroke();

  let y = 96;
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('TURN ORDER', x + 16, y);
  y += 22;
  for (const unit of turnOrder(state)) {
    const dead = unit.hp <= 0;
    ctx.globalAlpha = dead ? 0.4 : 1;
    ctx.fillStyle = unit.color;
    ctx.beginPath(); ctx.arc(x + 28, y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.glyph, x + 28, y + 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = dead ? '#8a7a66' : '#f0e8d8';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${unit.name}  ${unit.hp}/${unit.maxHp} HP`, x + 44, y + 4);
    if (state.selectedId === unit.id) {
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
      roundRect(ctx, x + 8, y - 13, PANEL_W - 16, 23, 6); ctx.stroke();
    }
    y += 22;
  }
  ctx.globalAlpha = 1;

  // Selected unit card
  const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
  y = Math.max(y + 4, 336);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(selected ? selected.name.toUpperCase() : 'NO UNIT SELECTED', x + 16, y);
  y += 20;
  ctx.fillStyle = '#d8cbb2';
  ctx.font = '14px sans-serif';
  if (selected) {
    const def = effectiveDefense(state, selected);
    ctx.fillText(`HP ${selected.hp}/${selected.maxHp}   Move ${selected.move}${selected.dashUp ? '+3' : ''}   Range ${selected.minRange}–${selected.maxRange}`, x + 16, y);
    y += 19;
    ctx.fillText(`Damage ${selected.damage}   Defence ${def}%   ${terrainAt(selected.col, selected.row)?.name ?? ''}`, x + 16, y);
    y += 19;
    ctx.fillStyle = '#b8a888';
    ctx.font = 'italic 13px sans-serif';
    ctx.fillText(selected.blurb, x + 16, y);
    y += 22;
    if (selected.ability) {
      ctx.fillStyle = '#e8ddc8';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(`Ability (A): ${selected.ability.name} — ${selected.ability.text}`, x + 16, y);
      y += 19;
      ctx.fillStyle = selected.abilityUsed ? '#8a7a66' : '#7be495';
      ctx.font = '13px sans-serif';
      ctx.fillText(selected.abilityUsed ? 'Ability used this turn.' : 'Press A or click the button to use it.', x + 16, y);
    }
  } else {
    ctx.fillText('Click one of your wardens on the grid,', x + 16, y);
    y += 19;
    ctx.fillText('or press Tab to cycle through them.', x + 16, y);
  }

  // Combat log
  y = 460;
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('BATTLE LOG', x + 16, y);
  y += 19;
  ctx.font = '13px sans-serif';
  for (const entry of state.log.slice(-3)) {
    ctx.fillStyle = entry.kind === 'kill' ? '#ff9a7a' : entry.kind === 'miss' ? '#c9c2b4' : entry.kind === 'heal' ? '#7be495' : '#d8cbb2';
    const text = entry.text.length > 62 ? entry.text.slice(0, 59) + '…' : entry.text;
    ctx.fillText(text, x + 16, y);
    y += 18;
  }

  // End turn button
  const btnY = 588;
  ctx.fillStyle = state.phase === 'player' ? '#b3541e' : '#5a4a38';
  roundRect(ctx, x, btnY, PANEL_W, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.phase === 'player' ? 'END TURN  (Space)' : 'ENEMY TURN…', x + PANEL_W / 2, btnY + 23);
  ctx.textAlign = 'left';
  ui.endTurnButton = { x, y: btnY, w: PANEL_W, h: 44 };

  // Ability button
  const abY = 642;
  const canUse = selected && selected.ability && !selected.abilityUsed && !selected.acted && state.phase === 'player';
  ctx.fillStyle = canUse ? '#6b4fa3' : '#4a3d2c';
  roundRect(ctx, x, abY, PANEL_W, 36, 8);
  ctx.fill();
  ctx.fillStyle = canUse ? '#ffffff' : '#8a7a66';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(selected?.ability ? `ABILITY: ${selected.ability.name}  (A)` : 'ABILITY  (A)', x + PANEL_W / 2, abY + 19);
  ctx.textAlign = 'left';
  ui.abilityButton = { x, y: abY, w: PANEL_W, h: 36 };
}

function drawHints(ctx, state) {
  ctx.fillStyle = '#8a7a66';
  ctx.font = '13px sans-serif';
  ctx.fillText('Click a warden for blue move / red attack tiles. Hover an enemy to preview damage.', 24, 606);
  ctx.fillText('Emberwood +20% defence. Cragstone blocks. Emberflow burns 2 HP. Tab cycles, Space ends turn.', 24, 626);
  if (state.shotsFired > 0) {
    const acc = Math.round((state.shotsHit / state.shotsFired) * 100);
    ctx.fillStyle = '#b8a888';
    ctx.fillText(`Shots: ${state.shotsHit}/${state.shotsFired} hit (${acc}%)   Raiders down: ${state.kills}`, 24, 646);
  }
}

/** Damage preview tooltip near the hovered enemy, when the selected unit can shoot it. */
function drawPreview(ctx, state, ui) {
  const selected = state.units.find((u) => u.id === state.selectedId && u.hp > 0);
  if (!selected || !ui.hover || state.phase !== 'player') return;
  const target = unitAt(state, ui.hover.col, ui.hover.row);
  if (!target || target.side !== 'enemy') return;
  if (!canAttack(state, selected, target)) return;
  const chance = hitChance(state, selected, target);
  const dmg = Math.max(1, selected.damage - ((selected.twinUp || selected.twinSecond) ? 2 : 0));
  const lines = [
    `${selected.name} → ${target.name}`,
    `Damage ${dmg}   Hit ${chance}%`,
    target.hp - dmg <= 0 ? 'Lethal — this shot ends it!' : `${target.name}: ${target.hp} → ${Math.max(0, target.hp - dmg)} HP`,
  ];
  const w = 250;
  const h = 66;
  let px = tileX(ui.hover.col) + TILE + 8;
  let py = tileY(ui.hover.row) - 10;
  if (px + w > 1280) px = tileX(ui.hover.col) - w - 8;
  if (py + h > 700) py = 700 - h;
  ctx.fillStyle = 'rgba(20,16,12,0.94)';
  roundRect(ctx, px, py, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 1.5;
  roundRect(ctx, px, py, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(lines[0], px + 10, py + 18);
  ctx.fillStyle = '#f0e8d8';
  ctx.font = '13px sans-serif';
  ctx.fillText(lines[1], px + 10, py + 38);
  ctx.fillStyle = target.hp - dmg <= 0 ? '#7be495' : '#d8cbb2';
  ctx.fillText(lines[2], px + 10, py + 56);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(12,9,6,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
  // Centred on the board (its centre is x=360), so the text never collides with the side panel.
  const cx = 360;
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔥 EMBERFALL', cx, 200);
  ctx.fillText('TACTICS', cx, 252);
  ctx.fillStyle = '#f0e8d8';
  ctx.font = '20px sans-serif';
  ctx.fillText('A turn-based tactics battle for the last lit hearth', cx, 300);
  ctx.fillText('of Cindral Vale', cx, 328);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#d8cbb2';
  ctx.fillText('Four wardens. Six ash raiders. One grid, and a map that ends.', cx, 366);
  ctx.fillText('Move on blue tiles, strike on red ones, check the hit chance first.', cx, 392);
  ctx.fillStyle = '#b3541e';
  roundRect(ctx, cx - 150, 420, 300, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CLICK TO BEGIN', cx, 454);
  ctx.fillStyle = '#8a7a66';
  ctx.font = '14px sans-serif';
  ctx.fillText('Mouse + keyboard  •  Tab cycles units  •  Space ends turn  •  A uses abilities', cx, 510);
  ctx.textAlign = 'left';
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(12,9,6,0.80)';
  ctx.fillRect(0, 0, 1280, 720);
  const cx = 360; // centred on the board, clear of the side panel
  const win = state.result === 'victory';
  ctx.fillStyle = win ? '#7be495' : '#ff7a6a';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(win ? '🏆 VICTORY' : '💀 DEFEAT', cx, 230);
  ctx.fillStyle = '#f0e8d8';
  ctx.font = '19px sans-serif';
  ctx.fillText(state.resultReason, cx, 282);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#d8cbb2';
  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 100;
  ctx.fillText(`Raiders down: ${state.kills}   •   Shots ${state.shotsHit}/${state.shotsFired} hit (${acc}%)`, cx, 320);
  ctx.fillText(`Finished in ${state.turn} turn${state.turn === 1 ? '' : 's'}`, cx, 348);
  ctx.fillStyle = '#b3541e';
  roundRect(ctx, cx - 150, 390, 300, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('PLAY AGAIN  (R)', cx, 424);
  ctx.textAlign = 'left';
}

/** Draw one frame. `screen` is title/play/over; `ui` carries hover + button hitboxes. */
export function draw(ctx, state, screen, ui) {
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#171310';
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state);
  drawTerrain(ctx, state);
  drawOverlays(ctx, state, ui);
  for (const unit of state.units) {
    if (unit.hp > 0) drawUnit(ctx, unit, state);
  }
  drawFloats(ctx, state);
  drawPanel(ctx, state, ui);
  drawHints(ctx, state);
  drawPreview(ctx, state, ui);
  if (screen === SCREEN_TITLE) drawTitle(ctx);
  else if (screen === SCREEN_OVER) drawOver(ctx, state);
}

/** Which board tile a pixel sits on, or null when outside the board. */
export function pixelToTile(px, py) {
  const col = Math.floor((px - BOARD_X) / TILE);
  const row = Math.floor((py - BOARD_Y) / TILE);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return { col, row };
}

export { BOARD_X, BOARD_Y, PANEL_X, PANEL_W };
