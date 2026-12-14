// Emberfall Tactics — game configuration: the board, the terrain and every unit type.
// Original design: a squad of four ember-wardens defends the last lit hearth of
// Cindral Vale against ash raiders. Nothing here copies another game.

export const TILE = 56;
export const COLS = 12;
export const ROWS = 9;

// Terrain codes used in the map strings below.
export const TERRAIN = {
  '.': { name: 'Ashfield', moveCost: 1, defense: 0, blocks: false, color: '#6b5a44', edge: '#574831' },
  'F': { name: 'Emberwood', moveCost: 2, defense: 20, blocks: false, color: '#3f6b3a', edge: '#2c4d2a' },
  'R': { name: 'Cragstone', moveCost: Infinity, defense: 0, blocks: true, color: '#55565e', edge: '#3a3b42' },
  'E': { name: 'Emberflow', moveCost: 1, defense: 0, blocks: false, color: '#7a3b1e', edge: '#5c2c16', hazard: 2 },
  'H': { name: 'Hearthstone', moveCost: 1, defense: 10, blocks: false, color: '#8a6d3b', edge: '#6b532c' },
};

// One map, 12 wide by 9 tall. The hearth (H) sits at the squad's back line.
export const MAP = [
  '............',
  '..F....F....',
  '...R....R...',
  '..F..E..F...',
  '....EEEE....',
  '..F..E..F...',
  '...R....R...',
  '..F....F....',
  'HH..........',
];

// Player unit types: name, silhouette glyph, colour, stats and their signature ability.
export const PLAYER_TYPES = {
  bulwark: {
    name: 'Bram Bulwark', short: 'Bulwark', glyph: 'B', color: '#4f8fd0', dark: '#2c5a8a',
    hp: 28, move: 3, minRange: 1, maxRange: 1, damage: 8, defense: 10,
    ability: { id: 'wall', name: 'Shield Wall', text: '+15 defence until next turn' },
    blurb: 'A walking wall. Holds the line so the others can work.',
  },
  ranger: {
    name: 'Sera Swiftbow', short: 'Ranger', glyph: 'R', color: '#58b368', dark: '#357a42',
    hp: 18, move: 4, minRange: 2, maxRange: 4, damage: 7, defense: 0,
    ability: { id: 'twin', name: 'Twin Shot', text: 'Attack twice this turn, -2 damage each' },
    blurb: 'Long shots from the treeline. Never misses twice.',
  },
  mystic: {
    name: 'Ivo Embercall', short: 'Mystic', glyph: 'M', color: '#b06fd6', dark: '#7a45a3',
    hp: 16, move: 3, minRange: 1, maxRange: 3, damage: 5, defense: 0,
    ability: { id: 'mend', name: 'Mend', text: 'Heal an ally within 3 for 9 HP' },
    blurb: 'Keeps the hearth lit and the squad standing.',
  },
  scout: {
    name: 'Pip Quickfoot', short: 'Scout', glyph: 'S', color: '#e0a83c', dark: '#a87c22',
    hp: 16, move: 5, minRange: 1, maxRange: 1, damage: 6, defense: 5,
    ability: { id: 'dash', name: 'Ember Dash', text: '+3 move this turn' },
    blurb: 'Fast feet, sharp knife. First in, first out.',
  },
};

// Enemy unit types.
export const ENEMY_TYPES = {
  gnawer: {
    name: 'Ash Gnawer', short: 'Gnawer', glyph: 'G', color: '#c65a4a', dark: '#8a3527',
    hp: 10, move: 3, minRange: 1, maxRange: 1, damage: 4, defense: 0,
    blurb: 'Scuttles in packs and bites whatever glows.',
  },
  spitter: {
    name: 'Cinder Spitter', short: 'Spitter', glyph: 'C', color: '#d97b2f', dark: '#96541c',
    hp: 9, move: 2, minRange: 2, maxRange: 3, damage: 5, defense: 0,
    blurb: 'Spits burning cinders from a safe distance.',
  },
  brute: {
    name: 'Gloom Brute', short: 'Brute', glyph: 'X', color: '#8a4a6b', dark: '#5e2f49',
    hp: 24, move: 2, minRange: 1, maxRange: 1, damage: 8, defense: 5,
    blurb: 'The raiders’ chief. Hits like a falling chimney.',
  },
};

// Where each unit starts: [type, col, row].
export const PLAYER_STARTS = [
  ['bulwark', 1, 8],
  ['ranger', 3, 8],
  ['mystic', 5, 8],
  ['scout', 7, 8],
];
export const ENEMY_STARTS = [
  ['gnawer', 2, 0],
  ['gnawer', 5, 0],
  ['gnawer', 9, 0],
  ['spitter', 4, 1],
  ['spitter', 8, 1],
  ['brute', 6, 0],
];

export const BASE_HIT = 90; // base hit chance, percent
export const MAX_TURNS = 30; // the map ends: run out of turns and the hearth goes dark
