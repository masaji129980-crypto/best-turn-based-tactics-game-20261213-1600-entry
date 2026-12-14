// Emberfall Tactics — game state: creating the battle, moving, attacking, abilities,
// turn order and win/lose. Pure rules, no drawing and no input here.
import {
  COLS, ROWS, MAP, TERRAIN, PLAYER_TYPES, ENEMY_TYPES,
  PLAYER_STARTS, ENEMY_STARTS, BASE_HIT, MAX_TURNS,
} from './config.js';

export const PHASE_PLAYER = 'player';
export const PHASE_ENEMY = 'enemy';
export const PHASE_OVER = 'over';

/** Tiny seeded RNG so scripted scenes (and screenshots) always play out the same way. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let nextId = 1;

export function makeUnit(side, typeKey, col, row) {
  const def = side === 'player' ? PLAYER_TYPES[typeKey] : ENEMY_TYPES[typeKey];
  return {
    id: nextId++, side, type: typeKey, name: def.name, short: def.short, glyph: def.glyph,
    color: def.color, dark: def.dark,
    hp: def.hp, maxHp: def.hp, move: def.move,
    minRange: def.minRange, maxRange: def.maxRange, damage: def.damage, defense: def.defense,
    ability: def.ability ?? null, blurb: def.blurb,
    col, row, moved: false, acted: false, abilityUsed: false,
    wallUp: false, twinUp: false, twinSecond: false, dashUp: false,
  };
}

export function newGame(seed = 20261213) {
  nextId = 1;
  const units = [];
  for (const [type, col, row] of PLAYER_STARTS) units.push(makeUnit('player', type, col, row));
  for (const [type, col, row] of ENEMY_STARTS) units.push(makeUnit('enemy', type, col, row));
  return {
    seed,
    rng: mulberry32(seed),
    units,
    turn: 1,
    phase: PHASE_PLAYER,
    selectedId: null,
    hover: null, // {col,row} tile under the cursor
    cursor: { col: 1, row: 8 },
    log: [
      { text: 'The ash raiders pour over the ridge. Defend the hearth!', kind: 'info' },
      { text: 'Turn 1 — your move. Click a warden, then a blue tile to move.', kind: 'info' },
    ],
    floats: [], // floating combat text: {col,row,text,color,life}
    result: null, // 'victory' | 'defeat' | null
    resultReason: '',
    kills: 0,
    shotsFired: 0,
    shotsHit: 0,
  };
}

export function terrainAt(col, row) {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return null;
  return TERRAIN[MAP[row][col]];
}

export function unitAt(state, col, row) {
  return state.units.find((u) => u.col === col && u.row === row && u.hp > 0) ?? null;
}

export function aliveUnits(state, side) {
  return state.units.filter((u) => u.side === side && u.hp > 0);
}

export function effectiveDefense(state, unit) {
  let def = unit.defense;
  const terrain = terrainAt(unit.col, unit.row);
  if (terrain) def += terrain.defense;
  if (unit.wallUp) def += 15;
  return def;
}

export function hitChance(state, attacker, target) {
  const dist = Math.abs(attacker.col - target.col) + Math.abs(attacker.row - target.row);
  let chance = BASE_HIT - effectiveDefense(state, target);
  if (dist > attacker.maxRange - 1) chance -= 5; // long shots are harder
  return Math.max(35, Math.min(98, chance));
}

/** Breadth-first move range: returns a Map "col,row" -> cost, honouring terrain costs and blockers. */
export function moveRange(state, unit) {
  const budget = unit.move + (unit.dashUp ? 3 : 0);
  const costs = new Map();
  const start = `${unit.col},${unit.row}`;
  costs.set(start, 0);
  const queue = [{ col: unit.col, row: unit.row, cost: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const col = cur.col + dc, row = cur.row + dr;
      const terrain = terrainAt(col, row);
      if (!terrain || terrain.blocks) continue;
      const other = unitAt(state, col, row);
      if (other && other !== unit) continue; // cannot pass through a unit
      const cost = cur.cost + terrain.moveCost;
      if (cost > budget) continue;
      const key = `${col},${row}`;
      if (!costs.has(key) || costs.get(key) > cost) {
        costs.set(key, cost);
        queue.push({ col, row, cost });
      }
    }
  }
  costs.delete(start);
  return costs;
}

/** Tiles the unit could attack from its current tile (Manhattan distance in range). */
export function attackTiles(state, unit) {
  const tiles = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const dist = Math.abs(unit.col - col) + Math.abs(unit.row - row);
      if (dist >= unit.minRange && dist <= unit.maxRange) tiles.push({ col, row });
    }
  }
  return tiles;
}

export function canAttack(state, attacker, target) {
  if (!attacker || !target || attacker.side === target.side) return false;
  if (attacker.acted) return false;
  const dist = Math.abs(attacker.col - target.col) + Math.abs(attacker.row - target.row);
  return dist >= attacker.minRange && dist <= attacker.maxRange;
}

export function addFloat(state, col, row, text, color) {
  state.floats.push({ col, row, text, color, life: 1 });
}

export function addLog(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 9) state.log.splice(0, state.log.length - 9);
}

/** Resolve one attack. Returns {hit, damage, killed}. Hit rolls use the seeded RNG. */
export function attack(state, attacker, target) {
  const chance = hitChance(state, attacker, target);
  const roll = Math.floor(state.rng() * 100) + 1;
  state.shotsFired += 1;
  const secondArrow = attacker.twinSecond;
  const dmg = Math.max(1, attacker.damage - ((attacker.twinUp || secondArrow) ? 2 : 0));
  // After a Twin Shot arrow, the second arrow is still a Twin Shot arrow (-2 damage);
  // after the second arrow the unit has acted.
  const afterShot = () => {
    if (attacker.twinUp) {
      attacker.twinUp = false;
      attacker.twinSecond = true;
      attacker.acted = false; // second arrow still to come
      addLog(state, 'Twin Shot: Sera looses a second arrow.', 'info');
    } else if (secondArrow) {
      attacker.twinSecond = false;
      attacker.acted = true;
    } else {
      attacker.acted = true;
    }
  };
  if (roll > chance) {
    addFloat(state, target.col, target.row, 'MISS', '#e8e8e8');
    const terrain = terrainAt(target.col, target.row);
    const why = terrain && terrain.defense > 0
      ? `${target.name} ducks into the ${terrain.name.toLowerCase()} (−${terrain.defense}% to hit).`
      : `${target.name} slips the blow.`;
    addLog(state, `${attacker.name} attacks ${target.name} — MISS (${chance}% hit). ${why}`, 'miss');
    afterShot();
    return { hit: false, damage: 0, killed: false, chance };
  }
  state.shotsHit += 1;
  target.hp = Math.max(0, target.hp - dmg);
  addFloat(state, target.col, target.row, `-${dmg}`, '#ffd34d');
  const killed = target.hp === 0;
  addLog(
    state,
    `${attacker.name} hits ${target.name} for ${dmg} (${chance}% hit, rolled ${roll}).${killed ? ` ${target.name} falls!` : ''}`,
    killed ? 'kill' : 'hit',
  );
  if (killed && target.side === 'enemy') state.kills += 1;
  afterShot();
  checkEnd(state);
  return { hit: true, damage: dmg, killed, chance };
}

export function moveUnit(state, unit, col, row) {
  const range = moveRange(state, unit);
  if (!range.has(`${col},${row}`)) return false;
  unit.col = col;
  unit.row = row;
  unit.moved = true;
  const terrain = terrainAt(col, row);
  if (terrain && terrain.hazard) {
    unit.hp = Math.max(0, unit.hp - terrain.hazard);
    addFloat(state, col, row, `-${terrain.hazard} ember`, '#ff7a3c');
    addLog(state, `${unit.name} stands in the emberflow and takes ${terrain.hazard} burn damage.`, 'hurt');
    if (unit.hp === 0) {
      addLog(state, `${unit.name} is consumed by the embers!`, 'kill');
      checkEnd(state);
    }
  }
  return true;
}

/** Use the selected unit's ability. Returns a message for the UI, or null when it cannot be used. */
export function useAbility(state, unit, target = null) {
  if (!unit.ability || unit.abilityUsed || unit.acted) return null;
  const id = unit.ability.id;
  if (id === 'wall') {
    unit.wallUp = true;
    unit.abilityUsed = true;
    unit.acted = true;
    addLog(state, `${unit.name} raises Shield Wall (+15 defence until next turn).`, 'info');
    return 'Shield Wall up — Bram braces behind his shield.';
  }
  if (id === 'twin') {
    unit.twinUp = true;
    unit.abilityUsed = true;
    addLog(state, `${unit.name} readies Twin Shot — two arrows this turn.`, 'info');
    return 'Twin Shot ready — attack twice at −2 damage each.';
  }
  if (id === 'dash') {
    unit.dashUp = true;
    unit.abilityUsed = true;
    addLog(state, `${unit.name} bursts into an Ember Dash (+3 move).`, 'info');
    return 'Ember Dash — Pip can move 3 tiles further.';
  }
  if (id === 'mend') {
    if (!target || target.side !== 'player' || target.hp <= 0 || target.hp >= target.maxHp) return null;
    const dist = Math.abs(unit.col - target.col) + Math.abs(unit.row - target.row);
    if (dist > 3) return null;
    const healed = Math.min(9, target.maxHp - target.hp);
    target.hp += healed;
    unit.abilityUsed = true;
    unit.acted = true;
    addFloat(state, target.col, target.row, `+${healed}`, '#7be495');
    addLog(state, `${unit.name} mends ${target.name} for ${healed} HP.`, 'heal');
    return `${target.name} mended for ${healed} HP.`;
  }
  return null;
}

export function endPlayerTurn(state) {
  if (state.phase !== PHASE_PLAYER) return;
  state.phase = PHASE_ENEMY;
  state.selectedId = null;
  addLog(state, `— Enemy phase, turn ${state.turn} —`, 'info');
}

export function beginPlayerTurn(state) {
  state.turn += 1;
  if (state.turn > MAX_TURNS) {
    state.result = 'defeat';
    state.resultReason = `The hearth burned out — ${MAX_TURNS} turns passed with raiders still standing.`;
    state.phase = PHASE_OVER;
    addLog(state, state.resultReason, 'kill');
    return;
  }
  state.phase = PHASE_PLAYER;
  for (const unit of state.units) {
    unit.moved = false;
    unit.acted = false;
    unit.abilityUsed = false;
    unit.wallUp = false;
    unit.twinUp = false;
    unit.twinSecond = false;
    unit.dashUp = false;
  }
  addLog(state, `Turn ${state.turn} — your move.`, 'info');
}

export function checkEnd(state) {
  if (state.result) return;
  if (aliveUnits(state, 'enemy').length === 0) {
    state.result = 'victory';
    state.resultReason = `Every raider is down. The hearth of Cindral Vale stays lit — in ${state.turn} turn${state.turn === 1 ? '' : 's'}.`;
    state.phase = PHASE_OVER;
    addLog(state, state.resultReason, 'kill');
  } else if (aliveUnits(state, 'player').length === 0) {
    state.result = 'defeat';
    state.resultReason = 'The last warden has fallen. The raiders take the hearth.';
    state.phase = PHASE_OVER;
    addLog(state, state.resultReason, 'kill');
  }
}

/** Turn order for the side panel: alive units, players first, then enemies. */
export function turnOrder(state) {
  const players = aliveUnits(state, 'player');
  const enemies = aliveUnits(state, 'enemy');
  return [...players, ...enemies];
}
