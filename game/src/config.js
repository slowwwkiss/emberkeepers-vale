// Tunables for Emberkeeper's Vale. Every number the game balances on lives here,
// so a balance change is one edit and never a hunt through the logic.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;

// A full day is 150 seconds: long enough to gather, short enough that night
// always feels close. t in [0,1): 0 dawn, 0.25 midday, 0.5 dusk, 0.75 midnight.
export const DAY_LENGTH = 150;

export const PLAYER = {
  radius: 16,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  axeDamage: 14,
  axeRange: 62,
  axeArc: 1.15,
  swingCooldown: 0.38,
  gatherRange: 74,
  hungerDrainPerSec: 1 / 8, // 1 hunger per 8 s
  starveDps: 1.5, // HP lost per second while hunger is 0
};

export const WOLF = {
  radius: 15,
  speed: 168,
  hp: 30,
  damage: 9,
  attackCooldown: 0.9,
  // A lit campfire keeps wolves this far off; they pace at the edge of the light.
  fireKeepOff: 150,
  // Wolves give up and lope off after this long in firelight.
  giveUpSeconds: 16,
};

// How many wolves the night brings: 2 + night number (night 1 = 3 wolves).
export const wolvesForNight = (night) => 2 + night;

export const COST = {
  campfire: { wood: 5, stone: 2 },
  palisade: { wood: 4 },
  torch: { wood: 2 },
  cook: { meat: 1 }, // cooked at a campfire
};

export const RECIPES = [
  { key: '1', name: 'Campfire', cost: COST.campfire, kind: 'campfire' },
  { key: '2', name: 'Palisade', cost: COST.palisade, kind: 'palisade' },
  { key: '3', name: 'Torch', cost: COST.torch, kind: 'torch' },
  { key: '4', name: 'Cook meat', cost: COST.cook, kind: 'cook' },
  { key: '5', name: 'Eat berry', cost: { berry: 1 }, kind: 'eat' },
];

// Loot table: what each thing in the vale gives.
export const LOOT = {
  tree: { wood: 1, chops: 3, saplingChance: 0.15 },
  stone: { stone: 1, chops: 3, coalChance: 0.1 },
  bush: { berry: 2 },
  wolf: { meat: 1, peltChance: 0.5 },
};

export const FOOD = {
  berry: { hunger: 9, health: 0 },
  cooked: { hunger: 32, health: 6 },
};

export const QUESTS = [
  { id: 'chop', text: 'Chop 3 trees', done: (s) => s.stats.treesFelled >= 3 },
  { id: 'fire', text: 'Build a campfire (press 1)', done: (s) => s.structures.some((b) => b.kind === 'campfire') },
  { id: 'wall', text: 'Build a palisade (press 2)', done: (s) => s.structures.some((b) => b.kind === 'palisade') },
  { id: 'night', text: 'Survive Night 1', done: (s) => s.day > 1 },
  { id: 'cook', text: 'Cook meat at the fire (press 4)', done: (s) => s.stats.cooked >= 1 },
];

export const MAX_PARTICLES = 220;
export const FLOATER_LIFE = 1.1;
