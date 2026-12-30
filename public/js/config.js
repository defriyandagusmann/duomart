export const WORLD_W = 1280;
export const WORLD_H = 720;

export const DAY_DURATION = 95; // seconds — cozy start, rush hour in final 32s!
export const RUSH_START_REMAINING = 32;

export const COLORS = {
  outline: '#3b261d',
  outlineSoft: '#6a4a3a',
  wallTop: '#f5d9b5',
  wallBack: '#faebd0',
  wallTrim: '#d98a5b',
  floorLight: '#fff4de',
  floorDark: '#f4dfbe',
  warehouseLight: '#dce6e1',
  warehouseDark: '#cddad4',
  counterCoral: '#ff7a45',
  counterCoralDark: '#d9572b',
  woodLight: '#d9a066',
  woodDark: '#a96e3b',
  mint: '#3ec7a7',
  mintDark: '#23947a',
  coral: '#ff6b4a',
  coralDark: '#d14328',
  sun: '#ffc94d',
  cream: '#fff9ed',
  sky: '#76c7f0',
  shadow: 'rgba(59, 38, 29, 0.18)',
  shadowStrong: 'rgba(59, 38, 29, 0.28)'
};

export const ITEMS = {
  bread: {
    id: 'bread',
    name: 'Roti',
    cost: 3,
    price: 9,
    color: '#e69b3a',
    accent: '#fff0c4',
    shelfColor: '#e8b67d',
    tagColor: '#d97b29',
    crateColor: '#c98e53'
  },
  milk: {
    id: 'milk',
    name: 'Susu',
    cost: 4,
    price: 12,
    color: '#6ec4f2',
    accent: '#ffffff',
    shelfColor: '#b7e3f7',
    tagColor: '#2f8ec4',
    crateColor: '#8ebcd6'
  },
  apple: {
    id: 'apple',
    name: 'Buah',
    cost: 5,
    price: 14,
    color: '#eb5244',
    accent: '#63b84d',
    shelfColor: '#98cf84',
    tagColor: '#c93a2e',
    crateColor: '#b88356'
  },
  soda: {
    id: 'soda',
    name: 'Minum',
    cost: 6,
    price: 18,
    color: '#48c7a9',
    accent: '#ffd85c',
    shelfColor: '#9ee0cf',
    tagColor: '#1f8f76',
    crateColor: '#66a897'
  }
};

export const ITEM_ORDER = ['bread', 'milk', 'apple', 'soda'];

export const WALL_BOUNDS = {
  left: 56,
  right: 1224,
  top: 104,
  bottom: 668
};

export const ENTRANCE = {
  x: 1005,
  y: 678,
  w: 140
};

export const STATIONS = [
  // Warehouse pallets (instant wholesale restock crates)
  { id: 'pallet_bread', kind: 'pallet', item: 'bread', x: 112, y: 182, w: 92, h: 72 },
  { id: 'pallet_milk', kind: 'pallet', item: 'milk', x: 112, y: 278, w: 92, h: 72 },
  { id: 'pallet_apple', kind: 'pallet', item: 'apple', x: 112, y: 374, w: 92, h: 72 },
  { id: 'pallet_soda', kind: 'pallet', item: 'soda', x: 112, y: 470, w: 92, h: 72, lockedBy: 'sodaUnlocked' },

  // Mop stand & trash
  { id: 'mop_stand', kind: 'mop', x: 256, y: 586, w: 58, h: 52 },
  { id: 'trash_bin', kind: 'trash', x: 110, y: 586, w: 62, h: 54 },

  // Store shelves (center 2x2 cozy layout)
  { id: 'shelf_bread', kind: 'shelf', item: 'bread', x: 475, y: 215, w: 158, h: 78 },
  { id: 'shelf_milk', kind: 'shelf', item: 'milk', x: 725, y: 215, w: 158, h: 78 },
  { id: 'shelf_apple', kind: 'shelf', item: 'apple', x: 475, y: 438, w: 158, h: 78 },
  { id: 'shelf_soda', kind: 'shelf', item: 'soda', x: 725, y: 438, w: 158, h: 78, lockedBy: 'sodaUnlocked' },

  // Checkout registers (right side)
  { id: 'reg_1', kind: 'register', regIndex: 0, x: 985, y: 280, w: 120, h: 68 },
  { id: 'reg_2', kind: 'register', regIndex: 1, x: 1135, y: 280, w: 120, h: 68, lockedBy: 'secondRegUnlocked' }
];

// Decorative plants (small collision circles)
export const PLANTS = [
  { x: 342, y: 124, r: 22 },
  { x: 1200, y: 126, r: 22 },
  { x: 342, y: 632, r: 20 },
  { x: 1188, y: 628, r: 22 }
];

export const REGISTER_OPERATOR_SPOTS = [
  { x: 985, y: 216 },
  { x: 1135, y: 216 }
];

export const REGISTER_QUEUE_SPOTS = [
  [
    { x: 985, y: 355 },
    { x: 985, y: 416 },
    { x: 985, y: 477 },
    { x: 985, y: 538 }
  ],
  [
    { x: 1135, y: 355 },
    { x: 1135, y: 416 },
    { x: 1135, y: 477 },
    { x: 1135, y: 538 }
  ]
];

export const PLAYER_SKINS = [
  {
    name: 'Kira',
    apron: '#3ec7a7',
    apronDark: '#208c72',
    hat: '#3ec7a7',
    hatStripe: '#fff4de',
    shirt: '#fff9ed',
    hair: '#69402e',
    skin: '#ffe0c4',
    cheek: '#ff9d8f',
    badge: 'P1'
  },
  {
    name: 'Bima',
    apron: '#ff7a45',
    apronDark: '#cc4d21',
    hat: '#ff7a45',
    hatStripe: '#ffe9a8',
    shirt: '#fff4c4',
    hair: '#4d2f24',
    skin: '#f9d3b0',
    cheek: '#ff9685',
    badge: 'P2'
  }
];

export const CUSTOMER_PALETTES = [
  { shirt: '#6ba4f0', hair: '#4a3126', skin: '#ffe0c4' },
  { shirt: '#f082a0', hair: '#2e2228', skin: '#f5cfa9' },
  { shirt: '#f2b84b', hair: '#734427', skin: '#ffe4cc' },
  { shirt: '#82c987', hair: '#543528', skin: '#ebc096' },
  { shirt: '#9d87e8', hair: '#3b2420', skin: '#ffdec2' },
  { shirt: '#f09a65', hair: '#29201d', skin: '#f2c79d' }
];

export const UPGRADES = [
  {
    id: 'sodaUnlocked',
    name: 'Rak Minuman',
    desc: 'Buka produk ke-4 (untung besar!)',
    icon: '🥤',
    type: 'bool',
    baseCost: 75
  },
  {
    id: 'secondRegUnlocked',
    name: 'Kasir Kedua',
    desc: 'Tambah jalur antrean pelanggan',
    icon: '🧾',
    type: 'bool',
    baseCost: 110
  },
  {
    id: 'speedLvl',
    name: 'Sepatu Kilat',
    desc: 'Lari & dash makin gesit',
    icon: '👟',
    type: 'level',
    max: 4,
    baseCost: 45,
    stepCost: 40
  },
  {
    id: 'scanLvl',
    name: 'Scanner Turbo',
    desc: 'Scan kasir jauh lebih cepat',
    icon: '⚡',
    type: 'level',
    max: 4,
    baseCost: 50,
    stepCost: 45
  },
  {
    id: 'shelfCapLvl',
    name: 'Rak Jumbo',
    desc: '+2 kapasitas tiap rak & kardus',
    icon: '📦',
    type: 'level',
    max: 3,
    baseCost: 55,
    stepCost: 50
  },
  {
    id: 'botUnlocked',
    name: 'Bot Pembantu',
    desc: 'Robot mini bantu restock & pel',
    icon: '🤖',
    type: 'bool',
    baseCost: 140
  }
];

export function getUpgradeCost(upgrade, stateUpgrades) {
  if (upgrade.type === 'bool') return upgrade.baseCost;
  const lvl = stateUpgrades[upgrade.id] || 0;
  return upgrade.baseCost + lvl * upgrade.stepCost;
}
