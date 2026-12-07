import {
  BlockType,
  CRAFTING_RECIPES,
  CraftingRecipe,
  LOOT_DROP_TABLES,
  LootSourceId,
  RARITY_SPECS,
  WeaponRarity,
} from '../data/gameBalanceConfig';
import { TrapId } from '../data/worldTrapsConfig';

export type ItemCategory = 'melee' | 'firearm' | 'block' | 'trap' | 'consumable' | 'material' | 'ammo';

export interface ItemCatalogEntry {
  id: string;
  name: string;
  shortName: string;
  category: ItemCategory;
  maxStack: number;
  weaponId?: string;
  blockType?: BlockType;
  trapId?: TrapId;
  healAmount?: number;
  role: string;
  accentColor: string;
}

export interface InventorySlot {
  itemId: string;
  qty: number;
  rarity?: WeaponRarity;
  ammoInMag?: number;
}

export interface InventoryState {
  hotbar: Array<InventorySlot | null>; // 8 slots
  grid: Array<InventorySlot | null>; // 24 slots (32 with Master Scavenger)
  activeHotbarIndex: number;
}

export const ITEM_CATALOG: Record<string, ItemCatalogEntry> = {
  // Melee Weapons
  katana: {
    id: 'katana',
    name: 'Voxel Katana',
    shortName: 'KATANA',
    category: 'melee',
    maxStack: 1,
    weaponId: 'katana',
    role: 'Wide Combo + Bleed',
    accentColor: '#38bdf8',
  },
  combat_knife: {
    id: 'combat_knife',
    name: 'Combat Knife',
    shortName: 'KNIFE',
    category: 'melee',
    maxStack: 1,
    weaponId: 'combat_knife',
    role: 'Fast · 3x Backstab',
    accentColor: '#94a3b8',
  },
  hatchet: {
    id: 'hatchet',
    name: 'Tactical Hatchet',
    shortName: 'HATCHET',
    category: 'melee',
    maxStack: 1,
    weaponId: 'hatchet',
    role: '2.5x Wood · Armor Pierce',
    accentColor: '#d97706',
  },
  sledgehammer: {
    id: 'sledgehammer',
    name: 'Demolition Sledge',
    shortName: 'SLEDGE',
    category: 'melee',
    maxStack: 1,
    weaponId: 'sledgehammer',
    role: 'Heavy Posture · Breaks Stone',
    accentColor: '#ef4444',
  },
  riot_baton: {
    id: 'riot_baton',
    name: 'Riot Shield & Baton',
    shortName: 'BATON',
    category: 'melee',
    maxStack: 1,
    weaponId: 'riot_baton',
    role: '80% Guard · Wide Parry',
    accentColor: '#60a5fa',
  },

  // Firearms
  carbine: {
    id: 'carbine',
    name: '5.56mm Carbine',
    shortName: 'CARBINE',
    category: 'firearm',
    maxStack: 1,
    weaponId: 'carbine',
    role: 'Full Auto · 650 RPM',
    accentColor: '#f59e0b',
  },
  pistol_9mm: {
    id: 'pistol_9mm',
    name: '9mm Tactical Pistol',
    shortName: '9MM',
    category: 'firearm',
    maxStack: 1,
    weaponId: 'pistol_9mm',
    role: 'Fast ADS · Sidearm',
    accentColor: '#cbd5e1',
  },
  compound_bow: {
    id: 'compound_bow',
    name: 'Compound Bow',
    shortName: 'BOW',
    category: 'firearm',
    maxStack: 1,
    weaponId: 'compound_bow',
    role: 'Silent 6m · High Crit',
    accentColor: '#22c55e',
  },
  pump_shotgun: {
    id: 'pump_shotgun',
    name: '12G Pump Shotgun',
    shortName: 'SHOTGUN',
    category: 'firearm',
    maxStack: 1,
    weaponId: 'pump_shotgun',
    role: '8 Pellets · Close Burst',
    accentColor: '#f97316',
  },
  dmr_sniper: {
    id: 'dmr_sniper',
    name: '7.62mm DMR Sniper',
    shortName: 'DMR',
    category: 'firearm',
    maxStack: 1,
    weaponId: 'dmr_sniper',
    role: '220 Headshot · 120m',
    accentColor: '#a855f7',
  },

  // Building Voxels
  dirt_block: {
    id: 'dirt_block',
    name: 'Dirt Block',
    shortName: 'DIRT',
    category: 'block',
    maxStack: 99,
    blockType: 2,
    role: '40 HP · Quick Barricade',
    accentColor: '#85583a',
  },
  wood_block: {
    id: 'wood_block',
    name: 'Pine Wood Block',
    shortName: 'WOOD',
    category: 'block',
    maxStack: 99,
    blockType: 4,
    role: '90 HP · Light Fortification',
    accentColor: '#a67346',
  },
  stone_block: {
    id: 'stone_block',
    name: 'Limestone Block',
    shortName: 'STONE',
    category: 'block',
    maxStack: 99,
    blockType: 3,
    role: '160 HP · Solid Wall',
    accentColor: '#94a3b8',
  },
  concrete_block: {
    id: 'concrete_block',
    name: 'Reinforced Concrete',
    shortName: 'CONCRETE',
    category: 'block',
    maxStack: 99,
    blockType: 5,
    role: '400 HP · Killbox Wall',
    accentColor: '#64748b',
  },

  // Defensive Traps (all 8)
  trap_reinforced_spikes: {
    id: 'trap_reinforced_spikes',
    name: 'Reinforced Spikes',
    shortName: 'SPIKES',
    category: 'trap',
    maxStack: 16,
    trapId: 'reinforced_spikes',
    role: '0W · 18 DPS + 45% Slow',
    accentColor: '#94a3b8',
  },
  trap_shock_wire: {
    id: 'trap_shock_wire',
    name: 'Shock Wire',
    shortName: 'SHOCK',
    category: 'trap',
    maxStack: 16,
    trapId: 'shock_wire',
    role: '10W · 65% Slow + Posture',
    accentColor: '#38bdf8',
  },
  trap_blade_spinner: {
    id: 'trap_blade_spinner',
    name: 'Blade Spinner',
    shortName: 'BLADES',
    category: 'trap',
    maxStack: 8,
    trapId: 'blade_spinner',
    role: '20W · 48 Cleave / 0.6s',
    accentColor: '#f59e0b',
  },
  trap_proximity_mine: {
    id: 'trap_proximity_mine',
    name: 'Proximity Mine',
    shortName: 'MINE',
    category: 'trap',
    maxStack: 12,
    trapId: 'proximity_mine',
    role: '0W · 190 Blast Anti-Breaker',
    accentColor: '#ef4444',
  },
  trap_piston_launcher: {
    id: 'trap_piston_launcher',
    name: 'Piston Launcher',
    shortName: 'PISTON',
    category: 'trap',
    maxStack: 8,
    trapId: 'piston_launcher',
    role: '15W · 6m Air Launch',
    accentColor: '#eab308',
  },
  trap_flame_jet: {
    id: 'trap_flame_jet',
    name: 'Flame Jet',
    shortName: 'FLAME',
    category: 'trap',
    maxStack: 8,
    trapId: 'flame_jet',
    role: '15W · 35 DPS + Anti-Stalker',
    accentColor: '#fb923c',
  },
  trap_acoustic_decoy: {
    id: 'trap_acoustic_decoy',
    name: 'Acoustic Decoy',
    shortName: 'DECOY',
    category: 'trap',
    maxStack: 8,
    trapId: 'acoustic_decoy',
    role: '0W · 35m Lure · -12 Menace',
    accentColor: '#22d3ee',
  },
  trap_auto_turret_9mm: {
    id: 'trap_auto_turret_9mm',
    name: 'Auto Turret 9mm',
    shortName: 'TURRET',
    category: 'trap',
    maxStack: 4,
    trapId: 'auto_turret_9mm',
    role: '30W · 22m Auto Defense',
    accentColor: '#f43f5e',
  },

  // Consumables, Ammo & Materials
  med_stim: {
    id: 'med_stim',
    name: 'Med-Stim Injector',
    shortName: 'STIM',
    category: 'consumable',
    maxStack: 10,
    healAmount: 45,
    role: 'Heal +45 HP · Cure Acid',
    accentColor: '#10b981',
  },
  ammo_pack: {
    id: 'ammo_pack',
    name: 'Tactical Ammo Rounds',
    shortName: 'AMMO',
    category: 'ammo',
    maxStack: 240,
    role: 'Universal Reserve Rounds',
    accentColor: '#facc15',
  },
  iron_scrap: {
    id: 'iron_scrap',
    name: 'Iron Scrap',
    shortName: 'IRON',
    category: 'material',
    maxStack: 99,
    role: 'Crafting Metal',
    accentColor: '#9ca3af',
  },
  gunpowder: {
    id: 'gunpowder',
    name: 'Sulphur Gunpowder',
    shortName: 'SULPHUR',
    category: 'material',
    maxStack: 99,
    role: 'Ammo & Mines',
    accentColor: '#eab308',
  },
  copper: {
    id: 'copper',
    name: 'Copper Wire',
    shortName: 'COPPER',
    category: 'material',
    maxStack: 99,
    role: 'Electronics & Traps',
    accentColor: '#ea580c',
  },
  herb: {
    id: 'herb',
    name: 'Medicinal Herb',
    shortName: 'HERB',
    category: 'material',
    maxStack: 99,
    role: 'Med-Stim Base',
    accentColor: '#22c55e',
  },
  glass_shard: {
    id: 'glass_shard',
    name: 'Glass Vial',
    shortName: 'GLASS',
    category: 'material',
    maxStack: 99,
    role: 'Stims & Optics',
    accentColor: '#7dd3fc',
  },
  chemical: {
    id: 'chemical',
    name: 'Mire Chemical',
    shortName: 'CHEM',
    category: 'material',
    maxStack: 99,
    role: 'Fuel & Stims',
    accentColor: '#a3e635',
  },
  crystal: {
    id: 'crystal',
    name: 'Tundra Crystal',
    shortName: 'CRYSTAL',
    category: 'material',
    maxStack: 50,
    role: 'High-Tier Upgrade',
    accentColor: '#2dd4bf',
  },
};

export function createStarterInventory(): InventoryState {
  const grid: Array<InventorySlot | null> = new Array(24).fill(null);
  grid[0] = { itemId: 'ammo_pack', qty: 90 };
  grid[1] = { itemId: 'iron_scrap', qty: 18 };
  grid[2] = { itemId: 'gunpowder', qty: 12 };
  grid[3] = { itemId: 'copper', qty: 8 };
  grid[4] = { itemId: 'herb', qty: 6 };
  grid[5] = { itemId: 'glass_shard', qty: 5 };
  grid[6] = { itemId: 'chemical', qty: 5 };
  grid[7] = { itemId: 'stone_block', qty: 24 };
  grid[8] = { itemId: 'wood_block', qty: 24 };
  grid[9] = { itemId: 'sledgehammer', qty: 1, rarity: 'Uncommon' };
  grid[10] = { itemId: 'compound_bow', qty: 1, rarity: 'Rare', ammoInMag: 1 };
  grid[11] = { itemId: 'trap_proximity_mine', qty: 2 };
  grid[12] = { itemId: 'trap_auto_turret_9mm', qty: 1 };
  grid[13] = { itemId: 'dmr_sniper', qty: 1, rarity: 'Epic', ammoInMag: 10 };

  return {
    hotbar: [
      { itemId: 'carbine', qty: 1, rarity: 'Rare', ammoInMag: 30 },
      { itemId: 'pistol_9mm', qty: 1, rarity: 'Uncommon', ammoInMag: 15 },
      { itemId: 'katana', qty: 1, rarity: 'Rare' },
      { itemId: 'pump_shotgun', qty: 1, rarity: 'Rare', ammoInMag: 6 },
      { itemId: 'hatchet', qty: 1, rarity: 'Common' },
      { itemId: 'concrete_block', qty: 16 },
      { itemId: 'trap_reinforced_spikes', qty: 3 },
      { itemId: 'med_stim', qty: 3 },
    ],
    grid,
    activeHotbarIndex: 0,
  };
}

export function expandGridTo32(inv: InventoryState): void {
  while (inv.grid.length < 32) {
    inv.grid.push(null);
  }
}

export function countItem(inv: InventoryState, itemId: string): number {
  let total = 0;
  for (const s of inv.hotbar) if (s?.itemId === itemId) total += s.qty;
  for (const s of inv.grid) if (s?.itemId === itemId) total += s.qty;
  return total;
}

export function addItemToInventory(
  inv: InventoryState,
  itemId: string,
  qty: number,
  rarity?: WeaponRarity,
): boolean {
  const def = ITEM_CATALOG[itemId];
  if (!def || qty <= 0) return false;
  let remaining = qty;

  // 1. Merge into existing stacks (hotbar then grid)
  if (def.maxStack > 1) {
    for (const arr of [inv.hotbar, inv.grid]) {
      for (const slot of arr) {
        if (slot && slot.itemId === itemId && slot.qty < def.maxStack) {
          const space = def.maxStack - slot.qty;
          const add = Math.min(space, remaining);
          slot.qty += add;
          remaining -= add;
          if (remaining === 0) return true;
        }
      }
    }
  }

  // 2. Fill empty slots
  for (const arr of [inv.hotbar, inv.grid]) {
    for (let i = 0; i < arr.length; i++) {
      if (!arr[i]) {
        const add = Math.min(def.maxStack, remaining);
        arr[i] = { itemId, qty: add, rarity };
        remaining -= add;
        if (remaining === 0) return true;
      }
    }
  }

  return remaining < qty;
}

export function consumeItem(inv: InventoryState, itemId: string, qty: number): boolean {
  if (countItem(inv, itemId) < qty) return false;
  let remaining = qty;
  for (const arr of [inv.grid, inv.hotbar]) {
    for (let i = 0; i < arr.length; i++) {
      const slot = arr[i];
      if (slot && slot.itemId === itemId) {
        const take = Math.min(slot.qty, remaining);
        slot.qty -= take;
        remaining -= take;
        if (slot.qty <= 0) arr[i] = null;
        if (remaining === 0) return true;
      }
    }
  }
  return true;
}

export interface SlotRef {
  area: 'hotbar' | 'grid';
  index: number;
}

export function swapOrMergeSlots(inv: InventoryState, a: SlotRef, b: SlotRef): void {
  if (a.area === b.area && a.index === b.index) return;
  const arrA = a.area === 'hotbar' ? inv.hotbar : inv.grid;
  const arrB = b.area === 'hotbar' ? inv.hotbar : inv.grid;
  const slotA = arrA[a.index];
  const slotB = arrB[b.index];

  if (!slotA && !slotB) return;

  if (slotA && slotB && slotA.itemId === slotB.itemId) {
    const def = ITEM_CATALOG[slotA.itemId];
    if (def && def.maxStack > 1 && slotB.qty < def.maxStack) {
      const transfer = Math.min(slotA.qty, def.maxStack - slotB.qty);
      slotB.qty += transfer;
      slotA.qty -= transfer;
      if (slotA.qty <= 0) arrA[a.index] = null;
      return;
    }
  }

  arrA[a.index] = slotB;
  arrB[b.index] = slotA;
}

export function canCraftRecipe(
  inv: InventoryState,
  recipe: CraftingRecipe,
  craftCostMult = 1.0,
): boolean {
  return recipe.ingredients.every((ing) => {
    const needed = Math.max(1, Math.round(ing.qty * craftCostMult));
    return countItem(inv, ing.itemId) >= needed;
  });
}

export function craftRecipe(
  inv: InventoryState,
  recipeId: string,
  craftCostMult = 1.0,
): { crafted: boolean; recipe?: CraftingRecipe } {
  const recipe = CRAFTING_RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canCraftRecipe(inv, recipe, craftCostMult)) {
    return { crafted: false };
  }
  for (const ing of recipe.ingredients) {
    const needed = Math.max(1, Math.round(ing.qty * craftCostMult));
    consumeItem(inv, ing.itemId, needed);
  }
  addItemToInventory(inv, recipe.outputItemId, recipe.outputQty);
  return { crafted: true, recipe };
}

/**
 * Exact Loot Luck formula:
 * W_final = W_base * (1 + PlayerLootLuckBonus + BiomeLuckBonus) for Rare+
 */
export function rollLootRarity(
  source: LootSourceId,
  playerLootLuckBonus = 0,
  biomeLuckBonus = 0,
  rng = Math.random,
): WeaponRarity {
  const base = LOOT_DROP_TABLES[source];
  const luckMult = 1 + playerLootLuckBonus + biomeLuckBonus;

  const weights: Array<[WeaponRarity, number]> = [
    ['Common', base.Common],
    ['Uncommon', base.Uncommon],
    ['Rare', base.Rare * luckMult],
    ['Epic', base.Epic * luckMult],
    ['Legendary', base.Legendary * luckMult],
  ];

  const total = weights.reduce((acc, [, w]) => acc + w, 0);
  let roll = rng() * total;
  for (const [rarity, w] of weights) {
    if (w <= 0) continue;
    roll -= w;
    if (roll <= 0) return rarity;
  }
  return weights.find(([, w]) => w > 0)?.[0] ?? 'Common';
}

export function generateLootFromSource(
  source: LootSourceId,
  playerLootLuckBonus = 0,
  biomeLuckBonus = 0,
  rng = Math.random,
): InventorySlot[] {
  const rarity = rollLootRarity(source, playerLootLuckBonus, biomeLuckBonus, rng);
  const weaponPool = [
    'katana',
    'combat_knife',
    'hatchet',
    'sledgehammer',
    'riot_baton',
    'carbine',
    'pistol_9mm',
    'compound_bow',
    'pump_shotgun',
    'dmr_sniper',
  ];
  const pickedWeapon = weaponPool[Math.floor(rng() * weaponPool.length)];
  const loot: InventorySlot[] = [
    { itemId: pickedWeapon, qty: 1, rarity },
    { itemId: 'ammo_pack', qty: 15 + Math.floor(rng() * 20) },
    { itemId: 'iron_scrap', qty: 4 + Math.floor(rng() * 5) },
  ];
  if (rarity === 'Epic' || rarity === 'Legendary') {
    loot.push({ itemId: 'med_stim', qty: 2 });
    loot.push({ itemId: 'crystal', qty: 2 });
  } else {
    loot.push({ itemId: 'gunpowder', qty: 3 + Math.floor(rng() * 4) });
  }
  return loot;
}

export function getRarityColor(rarity?: WeaponRarity): string {
  return rarity ? RARITY_SPECS[rarity].color : '#9CA3AF';
}

export function getRarityDamageMult(rarity?: WeaponRarity): number {
  return rarity ? RARITY_SPECS[rarity].damageMult : 1.0;
}
