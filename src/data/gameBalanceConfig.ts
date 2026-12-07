export type BiomeId =
  | 'pinewood'
  | 'ruined_urban'
  | 'scorched_badlands'
  | 'blighted_mire'
  | 'frostpeak_tundra';

export type PoiId =
  | 'gas_station'
  | 'police_outpost'
  | 'quarry_mine'
  | 'quarantine_clinic'
  | 'subterranean_bunker'
  | 'supply_drop';

export type BlockType =
  | 0 // Air
  | 1 // Grass / Surface
  | 2 // Dirt
  | 3 // Stone
  | 4 // Pine Wood
  | 5 // Reinforced Concrete
  | 6 // Asphalt
  | 7 // Sand
  | 8 // Sandstone
  | 9 // Mud
  | 10 // Snow
  | 11 // Ice
  | 12 // Pine Leaves
  | 13 // Rusted Metal
  | 14 // Glass
  | 15 // Sulphur Ore
  | 16 // Rare Crystal
  | 17; // Water

export type WeaponRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';

export type EnemyArchetypeId =
  | 'walker'
  | 'sprinter'
  | 'spitter'
  | 'breaker'
  | 'stalker'
  | 'apex_colossus';

export type DirectorState = 'BuildUp' | 'Peak' | 'PeakFade' | 'Relax';

export type QualityPreset = 'LOW' | 'MEDIUM' | 'HIGH' | 'AUTO';

export interface BlockDefinition {
  id: BlockType;
  name: string;
  nameAr: string;
  maxHp: number;
  roughness: number;
  metalness: number;
  color: string;
  dropItemId?: string;
  transparent?: boolean;
  solid: boolean;
}

export interface BiomeConfigRow {
  id: BiomeId;
  name: string;
  nameAr: string;
  tempRange: [number, number];
  humidityRange: [number, number];
  fogColor: string;
  skyColor: string;
  fogDensity: number;
  noiseMultiplier: number;
  staminaDrainMultiplier: number;
  speedMultiplier: number;
  nightMenaceBonus: number;
  lootLuckBonus: number;
  surfaceBlock: BlockType;
  subBlock: BlockType;
  deepBlock: BlockType;
  dominantEnemies: EnemyArchetypeId[];
  resources: string[];
  mechanicNote: string;
}

export interface PoiConfigRow {
  id: PoiId;
  name: string;
  nameAr: string;
  tier: number;
  size: [number, number, number];
  noiseSpike: number;
  menaceSpike: number;
  lootSource: LootSourceId;
  description: string;
}

export interface MeleeWeaponRow {
  id: string;
  name: string;
  nameAr: string;
  damage: number;
  postureDamage: number;
  anticipationMs: number;
  activeMs: number;
  recoveryMs: number;
  hitstopMs: number;
  staminaCost: number;
  range: number;
  woodDamageMult?: number;
  stoneDamageMult?: number;
  backstabMult?: number;
  bleedDps?: number;
  bleedDuration?: number;
  blockAbsorption?: number;
  parryBonusMs?: number;
  special: string;
}

export interface FirearmWeaponRow {
  id: string;
  name: string;
  nameAr: string;
  ammoType: string;
  bodyDamage: number;
  headDamage: number;
  pellets: number;
  rpm: number;
  magSize: number;
  reloadSec: number;
  adsMs: number;
  adsFov: number;
  range: number;
  noiseRadius: number;
  recoilPitch: number;
  spread: number;
  automatic: boolean;
}

export interface EnemyArchetypeRow {
  id: EnemyArchetypeId;
  name: string;
  nameAr: string;
  hp: number;
  postureMax: number;
  speed: number;
  damage: number;
  blockDps: number;
  cost: number;
  unlockWave: number;
  attackRange: number;
  windupSec: number;
  cooldownSec: number;
  behavior: 'swarmer' | 'sprinter' | 'ranged' | 'breacher' | 'ambusher' | 'boss';
  colorPrimary: string;
  colorAccent: string;
  scale: number;
  special: string;
}

export type SkillBranch = 'fury_melee' | 'fps_tactical' | 'parkour_voxel';

export interface SkillNode {
  id: string;
  branch: SkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  description: string;
  cost: number;
  prereq?: string;
}

export type LootSourceId =
  | 'surface_building'
  | 'police_outpost'
  | 'bunker'
  | 'supply_drop'
  | 'blood_moon_boss';

export interface RaritySpec {
  id: WeaponRarity;
  color: string;
  damageMult: number;
  modSlots: number;
}

export interface CraftingRecipe {
  id: string;
  name: string;
  category: 'ammo' | 'medical' | 'building' | 'trap';
  outputItemId: string;
  outputQty: number;
  ingredients: Array<{ itemId: string; qty: number }>;
  requiresSkill?: string;
  description: string;
}

export const BLOCK_DEFINITIONS: Record<BlockType, BlockDefinition> = {
  0: { id: 0, name: 'Air', nameAr: 'هواء', maxHp: 0, roughness: 1, metalness: 0, color: '#000000', solid: false },
  1: { id: 1, name: 'Pine Grass', nameAr: 'عشب صنوبري', maxHp: 40, roughness: 0.85, metalness: 0.0, color: '#4c703b', dropItemId: 'dirt_block', solid: true },
  2: { id: 2, name: 'Dirt', nameAr: 'تراب', maxHp: 40, roughness: 0.92, metalness: 0.0, color: '#6b4f35', dropItemId: 'dirt_block', solid: true },
  3: { id: 3, name: 'Limestone', nameAr: 'حجر', maxHp: 160, roughness: 0.84, metalness: 0.05, color: '#787c82', dropItemId: 'stone_block', solid: true },
  4: { id: 4, name: 'Pine Wood', nameAr: 'خشب صنوبر', maxHp: 90, roughness: 0.78, metalness: 0.0, color: '#7d5634', dropItemId: 'wood_block', solid: true },
  5: { id: 5, name: 'Reinforced Concrete', nameAr: 'خرسانة مسلّحة', maxHp: 400, roughness: 0.72, metalness: 0.2, color: '#5c646d', dropItemId: 'concrete_block', solid: true },
  6: { id: 6, name: 'Wet Asphalt', nameAr: 'إسفلت رطب', maxHp: 180, roughness: 0.45, metalness: 0.08, color: '#343840', dropItemId: 'stone_block', solid: true },
  7: { id: 7, name: 'Scorched Sand', nameAr: 'رمل خشن', maxHp: 40, roughness: 0.95, metalness: 0.0, color: '#c49b66', dropItemId: 'dirt_block', solid: true },
  8: { id: 8, name: 'Sandstone', nameAr: 'حجر رملي', maxHp: 150, roughness: 0.88, metalness: 0.02, color: '#a87d4f', dropItemId: 'stone_block', solid: true },
  9: { id: 9, name: 'Mire Mud', nameAr: 'طين لامع', maxHp: 45, roughness: 0.28, metalness: 0.06, color: '#3f4232', dropItemId: 'chemical', solid: true },
  10: { id: 10, name: 'Tundra Snow', nameAr: 'ثلج', maxHp: 35, roughness: 0.65, metalness: 0.05, color: '#dce6f2', dropItemId: 'dirt_block', solid: true },
  11: { id: 11, name: 'Glacial Ice', nameAr: 'جليد', maxHp: 120, roughness: 0.16, metalness: 0.1, color: '#8ac2de', dropItemId: 'crystal', transparent: true, solid: true },
  12: { id: 12, name: 'Pine Canopy', nameAr: 'أوراق صنوبر', maxHp: 30, roughness: 0.88, metalness: 0.0, color: '#2b4d2e', dropItemId: 'herb', solid: true },
  13: { id: 13, name: 'Rusted Steel', nameAr: 'معدن صدئ', maxHp: 260, roughness: 0.58, metalness: 0.75, color: '#784836', dropItemId: 'iron_scrap', solid: true },
  14: { id: 14, name: 'Hazard Glass', nameAr: 'زجاج عاكس', maxHp: 25, roughness: 0.1, metalness: 0.15, color: '#9ec5d6', dropItemId: 'glass_shard', transparent: true, solid: true },
  15: { id: 15, name: 'Sulphur Vein', nameAr: 'عرق كبريت', maxHp: 140, roughness: 0.75, metalness: 0.12, color: '#b5a23a', dropItemId: 'gunpowder', solid: true },
  16: { id: 16, name: 'Rare Crystal', nameAr: 'بلورة نادرة', maxHp: 220, roughness: 0.18, metalness: 0.35, color: '#4ecdc4', dropItemId: 'crystal', solid: true },
  17: { id: 17, name: 'Murky Water', nameAr: 'مياه عكرة', maxHp: 9999, roughness: 0.12, metalness: 0.1, color: '#2b555f', transparent: true, solid: false },
};

export const BIOMES: Record<BiomeId, BiomeConfigRow> = {
  pinewood: {
    id: 'pinewood',
    name: 'Pinewood Forest',
    nameAr: 'الغابات الصنوبرية',
    tempRange: [0.35, 0.65],
    humidityRange: [0.4, 0.7],
    fogColor: '#6f8594',
    skyColor: '#7ea2ba',
    fogDensity: 0.015,
    noiseMultiplier: 1.0,
    staminaDrainMultiplier: 1.0,
    speedMultiplier: 1.0,
    nightMenaceBonus: 0,
    lootLuckBonus: 0,
    surfaceBlock: 1,
    subBlock: 2,
    deepBlock: 3,
    dominantEnemies: ['walker', 'sprinter'],
    resources: ['Pine Wood', 'Medicinal Herbs', 'Limestone'],
    mechanicNote: 'Balanced starting biome with moderate night visibility.',
  },
  ruined_urban: {
    id: 'ruined_urban',
    name: 'Ruined Urban Suburbs',
    nameAr: 'الضواحي المنهارة',
    tempRange: [0.4, 0.75],
    humidityRange: [0.2, 0.55],
    fogColor: '#69727a',
    skyColor: '#7a8792',
    fogDensity: 0.018,
    noiseMultiplier: 1.25,
    staminaDrainMultiplier: 1.0,
    speedMultiplier: 1.0,
    nightMenaceBonus: 0.3,
    lootLuckBonus: 0.1,
    surfaceBlock: 6,
    subBlock: 3,
    deepBlock: 3,
    dominantEnemies: ['walker', 'sprinter'],
    resources: ['Iron Scrap', 'Electronics', 'Glass', 'Ammo'],
    mechanicNote: 'Acoustic echo (NoiseRadius x1.25) spikes Menace faster; high vertical parkour.',
  },
  scorched_badlands: {
    id: 'scorched_badlands',
    name: 'Scorched Badlands',
    nameAr: 'الصحراء المحروقة',
    tempRange: [0.75, 1.0],
    humidityRange: [0.0, 0.25],
    fogColor: '#c49b72',
    skyColor: '#d4a97d',
    fogDensity: 0.012,
    noiseMultiplier: 1.0,
    staminaDrainMultiplier: 1.2,
    speedMultiplier: 1.0,
    nightMenaceBonus: 0,
    lootLuckBonus: 0.15,
    surfaceBlock: 7,
    subBlock: 8,
    deepBlock: 15,
    dominantEnemies: ['breaker', 'spitter'],
    resources: ['Gunpowder (Sulphur)', 'Copper', 'Fuel', 'Iron'],
    mechanicNote: 'Heat exhaustion (+20% stamina drain by day); wide sightlines for Spitters.',
  },
  blighted_mire: {
    id: 'blighted_mire',
    name: 'Blighted Mire',
    nameAr: 'المستنقعات الضبابية',
    tempRange: [0.45, 0.75],
    humidityRange: [0.75, 1.0],
    fogColor: '#48594f',
    skyColor: '#56685e',
    fogDensity: 0.042,
    noiseMultiplier: 0.9,
    staminaDrainMultiplier: 1.05,
    speedMultiplier: 0.8,
    nightMenaceBonus: 1.5,
    lootLuckBonus: 0.2,
    surfaceBlock: 9,
    subBlock: 2,
    deepBlock: 3,
    dominantEnemies: ['stalker', 'spitter'],
    resources: ['Chemicals', 'Anti-Venom Herbs', 'Gas'],
    mechanicNote: 'Thick volumetric fog & mud (-20% speed); +1.5/s Menace at night.',
  },
  frostpeak_tundra: {
    id: 'frostpeak_tundra',
    name: 'Frostpeak Tundra',
    nameAr: 'القمم الجليدية',
    tempRange: [0.0, 0.3],
    humidityRange: [0.3, 0.8],
    fogColor: '#9fb4c7',
    skyColor: '#adc4d8',
    fogDensity: 0.02,
    noiseMultiplier: 1.05,
    staminaDrainMultiplier: 1.15,
    speedMultiplier: 0.95,
    nightMenaceBonus: 0.5,
    lootLuckBonus: 0.3,
    surfaceBlock: 10,
    subBlock: 11,
    deepBlock: 16,
    dominantEnemies: ['breaker', 'stalker', 'apex_colossus'],
    resources: ['Rare Crystals', 'Titanium', 'Legendary Blueprints'],
    mechanicNote: 'Hypothermia cold risk; +30% Legendary loot luck bonus.',
  },
};

export const POIS: PoiConfigRow[] = [
  {
    id: 'gas_station',
    name: 'Highway Gas Station',
    nameAr: 'محطة وقود',
    tier: 1,
    size: [14, 7, 12],
    noiseSpike: 55,
    menaceSpike: 25,
    lootSource: 'surface_building',
    description: 'Parkour roof access & explosive fuel pump (NoiseRadius 55m).',
  },
  {
    id: 'police_outpost',
    name: 'Police Outpost & Watchtower',
    nameAr: 'مركز شرطة وبرج مراقبة',
    tier: 2,
    size: [16, 12, 14],
    noiseSpike: 45,
    menaceSpike: 75,
    lootSource: 'police_outpost',
    description: 'Mantle entry route & 15s armory generator (Menace Spike 75).',
  },
  {
    id: 'quarry_mine',
    name: 'Sulphur Quarry Mine',
    nameAr: 'منجم ومصفاة',
    tier: 2,
    size: [14, 8, 14],
    noiseSpike: 40,
    menaceSpike: 35,
    lootSource: 'surface_building',
    description: 'Ignitable gas pockets reward silent Bow & Combat Fury melee.',
  },
  {
    id: 'quarantine_clinic',
    name: 'Quarantine Clinic',
    nameAr: 'مستشفى الحجر الصحي',
    tier: 3,
    size: [16, 8, 14],
    noiseSpike: 18,
    menaceSpike: 45,
    lootSource: 'police_outpost',
    description: 'Broken glass floors trigger 18m noise unless crouched; Stalker ambushes.',
  },
  {
    id: 'subterranean_bunker',
    name: 'Subterranean Military Bunker',
    nameAr: 'ملجأ عسكري تحت الأرض',
    tier: 4,
    size: [18, 9, 18],
    noiseSpike: 50,
    menaceSpike: 85,
    lootSource: 'bunker',
    description: 'Reinforced concrete vault with 30s trap-defense holdout waves.',
  },
  {
    id: 'supply_drop',
    name: 'Airdrop Supply Crate',
    nameAr: 'إسقاط جوي ديناميكي',
    tier: 4,
    size: [4, 4, 4],
    noiseSpike: 60,
    menaceSpike: 100,
    lootSource: 'supply_drop',
    description: 'Smoke column visible from 200m; triggers instant PEAK horde.',
  },
];

export const MELEE_WEAPONS: Record<string, MeleeWeaponRow> = {
  combat_knife: {
    id: 'combat_knife',
    name: 'Combat Knife',
    nameAr: 'سكين تكتيكي',
    damage: 22,
    postureDamage: 10,
    anticipationMs: 100,
    activeMs: 67,
    recoveryMs: 150,
    hitstopMs: 30,
    staminaCost: 8,
    range: 2.3,
    backstabMult: 3.0,
    special: '3.0x Backstab multiplier vs unaware enemies.',
  },
  katana: {
    id: 'katana',
    name: 'Voxel Katana',
    nameAr: 'سيف فوكسل',
    damage: 42,
    postureDamage: 24,
    anticipationMs: 167,
    activeMs: 83,
    recoveryMs: 217,
    hitstopMs: 45,
    staminaCost: 14,
    range: 3.2,
    bleedDps: 5,
    bleedDuration: 4,
    special: 'Widest combo arc + Bleed (5 DPS for 4s).',
  },
  hatchet: {
    id: 'hatchet',
    name: 'Tactical Hatchet',
    nameAr: 'فأس تكتيكي',
    damage: 55,
    postureDamage: 38,
    anticipationMs: 233,
    activeMs: 100,
    recoveryMs: 283,
    hitstopMs: 55,
    staminaCost: 18,
    range: 2.8,
    woodDamageMult: 2.5,
    special: '2.5x Wood chop speed + pierces light armor.',
  },
  sledgehammer: {
    id: 'sledgehammer',
    name: 'Demolition Sledge',
    nameAr: 'مطرقة هدم',
    damage: 95,
    postureDamage: 75,
    anticipationMs: 367,
    activeMs: 117,
    recoveryMs: 450,
    hitstopMs: 75,
    staminaCost: 28,
    range: 3.1,
    stoneDamageMult: 2.2,
    special: 'Breaks Stone in 2 hits & staggers Breakers.',
  },
  riot_baton: {
    id: 'riot_baton',
    name: 'Riot Shield & Baton',
    nameAr: 'درع وهراوة',
    damage: 30,
    postureDamage: 45,
    anticipationMs: 150,
    activeMs: 83,
    recoveryMs: 200,
    hitstopMs: 40,
    staminaCost: 12,
    range: 2.6,
    blockAbsorption: 0.8,
    parryBonusMs: 50,
    special: '80% block absorption + widened Perfect Parry.',
  },
};

export const FIREARM_WEAPONS: Record<string, FirearmWeaponRow> = {
  compound_bow: {
    id: 'compound_bow',
    name: 'Compound Bow',
    nameAr: 'قوس مركّب',
    ammoType: 'ammo_arrow',
    bodyDamage: 65,
    headDamage: 150,
    pellets: 1,
    rpm: 45,
    magSize: 1,
    reloadSec: 0.8,
    adsMs: 220,
    adsFov: 52,
    range: 45,
    noiseRadius: 6,
    recoilPitch: 0.015,
    spread: 0.005,
    automatic: false,
  },
  pistol_9mm: {
    id: 'pistol_9mm',
    name: '9mm Tactical Pistol',
    nameAr: 'مسدس 9mm',
    ammoType: 'ammo_9mm',
    bodyDamage: 28,
    headDamage: 56,
    pellets: 1,
    rpm: 360,
    magSize: 15,
    reloadSec: 1.5,
    adsMs: 140,
    adsFov: 58,
    range: 30,
    noiseRadius: 28,
    recoilPitch: 0.022,
    spread: 0.014,
    automatic: false,
  },
  pump_shotgun: {
    id: 'pump_shotgun',
    name: '12G Pump Shotgun',
    nameAr: 'شوتجن',
    ammoType: 'ammo_12g',
    bodyDamage: 18,
    headDamage: 28,
    pellets: 8,
    rpm: 75,
    magSize: 6,
    reloadSec: 2.2,
    adsMs: 240,
    adsFov: 60,
    range: 14,
    noiseRadius: 48,
    recoilPitch: 0.06,
    spread: 0.065,
    automatic: false,
  },
  carbine: {
    id: 'carbine',
    name: '5.56mm Carbine',
    nameAr: 'بندقية هجومية',
    ammoType: 'ammo_556',
    bodyDamage: 34,
    headDamage: 68,
    pellets: 1,
    rpm: 650,
    magSize: 30,
    reloadSec: 2.1,
    adsMs: 200,
    adsFov: 50,
    range: 65,
    noiseRadius: 42,
    recoilPitch: 0.018,
    spread: 0.018,
    automatic: true,
  },
  dmr_sniper: {
    id: 'dmr_sniper',
    name: '7.62mm DMR Sniper',
    nameAr: 'بندقية قنص',
    ammoType: 'ammo_762',
    bodyDamage: 95,
    headDamage: 220,
    pellets: 1,
    rpm: 110,
    magSize: 10,
    reloadSec: 2.6,
    adsMs: 310,
    adsFov: 28,
    range: 120,
    noiseRadius: 60,
    recoilPitch: 0.052,
    spread: 0.002,
    automatic: false,
  },
};

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetypeRow> = {
  walker: {
    id: 'walker',
    name: 'Walker',
    nameAr: 'زاحف الحشد',
    hp: 80,
    postureMax: 50,
    speed: 2.6,
    damage: 14,
    blockDps: 12,
    cost: 10,
    unlockWave: 1,
    attackRange: 2.1,
    windupSec: 0.45,
    cooldownSec: 1.2,
    behavior: 'swarmer',
    colorPrimary: '#5e7057',
    colorAccent: '#8c3b32',
    scale: 1.0,
    special: 'Swarm encirclement; clean parry timing.',
  },
  sprinter: {
    id: 'sprinter',
    name: 'Sprinter',
    nameAr: 'عدّاء سريع',
    hp: 65,
    postureMax: 35,
    speed: 5.8,
    damage: 18,
    blockDps: 8,
    cost: 18,
    unlockWave: 1,
    attackRange: 2.2,
    windupSec: 0.32,
    cooldownSec: 0.85,
    behavior: 'sprinter',
    colorPrimary: '#7d4a3a',
    colorAccent: '#e85d38',
    scale: 0.94,
    special: 'Vaults 2-block ledges & flanks; instant stagger on Parry.',
  },
  spitter: {
    id: 'spitter',
    name: 'Acid Spitter',
    nameAr: 'باصق الحمض',
    hp: 70,
    postureMax: 40,
    speed: 3.1,
    damage: 22,
    blockDps: 5,
    cost: 25,
    unlockWave: 2,
    attackRange: 18,
    windupSec: 0.65,
    cooldownSec: 2.4,
    behavior: 'ranged',
    colorPrimary: '#4d6b38',
    colorAccent: '#a3e635',
    scale: 1.02,
    special: 'Kites at 14-22m & lobs acid pools denying camp spots.',
  },
  breaker: {
    id: 'breaker',
    name: 'Wall Breaker',
    nameAr: 'محطّم الجدران',
    hp: 280,
    postureMax: 120,
    speed: 2.2,
    damage: 38,
    blockDps: 65,
    cost: 40,
    unlockWave: 3,
    attackRange: 2.6,
    windupSec: 0.72,
    cooldownSec: 1.9,
    behavior: 'breacher',
    colorPrimary: '#4b4540',
    colorAccent: '#f97316',
    scale: 1.38,
    special: 'Demolishes fortified blocks (65 DPS); counter with Dodge & Mines.',
  },
  stalker: {
    id: 'stalker',
    name: 'Shadow Stalker',
    nameAr: 'متربّص الظل',
    hp: 95,
    postureMax: 55,
    speed: 4.8,
    damage: 28,
    blockDps: 10,
    cost: 30,
    unlockWave: 4,
    attackRange: 2.4,
    windupSec: 0.35,
    cooldownSec: 1.1,
    behavior: 'ambusher',
    colorPrimary: '#242936',
    colorAccent: '#38bdf8',
    scale: 0.98,
    special: 'Avoids light & visible traps; silent rear flank ambushes.',
  },
  apex_colossus: {
    id: 'apex_colossus',
    name: 'Apex Colossus',
    nameAr: 'عملاق القمر الدموي',
    hp: 1200,
    postureMax: 300,
    speed: 3.2,
    damage: 55,
    blockDps: 120,
    cost: 180,
    unlockWave: 5,
    attackRange: 3.4,
    windupSec: 0.85,
    cooldownSec: 2.1,
    behavior: 'boss',
    colorPrimary: '#361c22',
    colorAccent: '#ef4444',
    scale: 1.95,
    special: '300 Posture armor & shockwave slam; Finisher drains 25% HP.',
  },
};

export const SKILL_TREE: SkillNode[] = [
  // Branch 1: Fury & Melee
  { id: 'flow_buffer', branch: 'fury_melee', tier: 1, name: 'Flow Buffer', description: 'ComboBuffer 260ms, -15% melee stamina cost.', cost: 1 },
  { id: 'keen_timing', branch: 'fury_melee', tier: 1, name: 'Keen Timing', description: 'Widens PerfectParryWindow to 210ms.', cost: 1 },
  { id: 'posture_breaker', branch: 'fury_melee', tier: 2, name: 'Posture Breaker', description: '+35% posture damage & 65ms heavy hitstop.', cost: 1, prereq: 'flow_buffer' },
  { id: 'riposte_fury', branch: 'fury_melee', tier: 2, name: 'Riposte Fury', description: 'Guaranteed 2.0x crit after Perfect Parry + 25 stamina.', cost: 1, prereq: 'keen_timing' },
  { id: 'cancel_mastery', branch: 'fury_melee', tier: 3, name: 'Cancel Mastery', description: 'Cancel recovery frames directly into Dodge or Parry.', cost: 2, prereq: 'posture_breaker' },
  { id: 'execution_surge', branch: 'fury_melee', tier: 3, name: 'Execution Surge', description: 'Finishers restore 20% HP and knock back nearby foes 3m.', cost: 2, prereq: 'riposte_fury' },
  { id: 'unleashed_fury', branch: 'fury_melee', tier: 4, name: 'UNLEASHED FURY', description: 'Capstone [F]: 10s Fury (+25% speed/attack, uninterruptible, ignores 40% boss armor).', cost: 3, prereq: 'execution_surge' },

  // Branch 2: FPS Tactical
  { id: 'steady_grip', branch: 'fps_tactical', tier: 1, name: 'Steady Grip', description: '-20% firearm recoil & -30% weapon sway.', cost: 1 },
  { id: 'quick_ads', branch: 'fps_tactical', tier: 1, name: 'Quick ADS', description: '+25% ADS transition speed & +15% ADS strafe speed.', cost: 1 },
  { id: 'slide_reload', branch: 'fps_tactical', tier: 2, name: 'Slide Reload', description: '+40% reload speed while sliding or crouching.', cost: 1, prereq: 'steady_grip' },
  { id: 'gun_fu_swap', branch: 'fps_tactical', tier: 2, name: 'Gun-Fu Swap', description: '120ms weapon swap; first shot after melee deals +30% damage.', cost: 1, prereq: 'quick_ads' },
  { id: 'critical_ballistics', branch: 'fps_tactical', tier: 3, name: 'Critical Ballistics', description: 'Headshots deal 2.6x damage with micro-stagger.', cost: 2, prereq: 'slide_reload' },
  { id: 'acoustic_discipline', branch: 'fps_tactical', tier: 3, name: 'Acoustic Discipline', description: '-30% firearm NoiseRadius toward Menace Gauge.', cost: 2, prereq: 'gun_fu_swap' },
  { id: 'tactical_deadeye', branch: 'fps_tactical', tier: 4, name: 'Tactical Deadeye', description: 'Capstone: 25% slow-motion for 2.5s on Perfect Dodge or HP < 30% (30s CD).', cost: 3, prereq: 'critical_ballistics' },

  // Branch 3: Parkour & Voxel Eng.
  { id: 'fluid_vaulting', branch: 'parkour_voxel', tier: 1, name: 'Fluid Vaulting', description: '+30% mantle speed, -20% sprint & slide stamina.', cost: 1 },
  { id: 'phantom_dodge', branch: 'parkour_voxel', tier: 1, name: 'Phantom Dodge', description: 'Extends Dodge i-frames to 280ms.', cost: 1 },
  { id: 'master_scavenger', branch: 'parkour_voxel', tier: 2, name: 'Master Scavenger', description: '+8 inventory grid slots (32 total) & +18% loot luck.', cost: 1, prereq: 'fluid_vaulting' },
  { id: 'fortress_builder', branch: 'parkour_voxel', tier: 2, name: 'Fortress Builder', description: '+45% player block HP & +30% faster mining/building.', cost: 1, prereq: 'phantom_dodge' },
  { id: 'field_medic', branch: 'parkour_voxel', tier: 3, name: 'Field Medic', description: '+35% Med-Stim heal & 8s acid immunity.', cost: 2, prereq: 'master_scavenger' },
  { id: 'efficient_crafter', branch: 'parkour_voxel', tier: 3, name: 'Efficient Crafter', description: 'CraftCostMult 0.75 & unlocks Proximity Mine + Shock Wire.', cost: 2, prereq: 'fortress_builder' },
  { id: 'unbreakable_will', branch: 'parkour_voxel', tier: 4, name: 'Unbreakable Will', description: 'Capstone: Survive lethal blow at 1 HP + 5m shockwave + -20 Menace (5m CD).', cost: 3, prereq: 'efficient_crafter' },
];

export const RARITY_SPECS: Record<WeaponRarity, RaritySpec> = {
  Common: { id: 'Common', color: '#9CA3AF', damageMult: 1.0, modSlots: 0 },
  Uncommon: { id: 'Uncommon', color: '#22C55E', damageMult: 1.12, modSlots: 1 },
  Rare: { id: 'Rare', color: '#3B82F6', damageMult: 1.25, modSlots: 2 },
  Epic: { id: 'Epic', color: '#A855F7', damageMult: 1.42, modSlots: 3 },
  Legendary: { id: 'Legendary', color: '#F59E0B', damageMult: 1.65, modSlots: 4 },
};

export const LOOT_DROP_TABLES: Record<LootSourceId, Record<WeaponRarity, number>> = {
  surface_building: { Common: 55, Uncommon: 30, Rare: 12, Epic: 2.8, Legendary: 0.2 },
  police_outpost: { Common: 30, Uncommon: 38, Rare: 22, Epic: 8.5, Legendary: 1.5 },
  bunker: { Common: 15, Uncommon: 30, Rare: 33, Epic: 17, Legendary: 5 },
  supply_drop: { Common: 0, Uncommon: 15, Rare: 40, Epic: 32, Legendary: 13 },
  blood_moon_boss: { Common: 0, Uncommon: 0, Rare: 25, Epic: 50, Legendary: 25 },
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_ammo_9mm',
    name: '9mm & 5.56mm Ammo Pack x20',
    category: 'ammo',
    outputItemId: 'ammo_pack',
    outputQty: 20,
    ingredients: [
      { itemId: 'iron_scrap', qty: 4 },
      { itemId: 'gunpowder', qty: 3 },
      { itemId: 'copper', qty: 1 },
    ],
    description: 'Press 20 tactical rounds from scrap iron, sulphur powder, and copper.',
  },
  {
    id: 'craft_med_stim',
    name: 'Med-Stim Injector',
    category: 'medical',
    outputItemId: 'med_stim',
    outputQty: 1,
    ingredients: [
      { itemId: 'herb', qty: 2 },
      { itemId: 'glass_shard', qty: 1 },
      { itemId: 'chemical', qty: 1 },
    ],
    description: 'Restores 45 HP immediately and clears acid burn.',
  },
  {
    id: 'craft_reinforced_voxel',
    name: 'Reinforced Concrete (400 HP) x4',
    category: 'building',
    outputItemId: 'concrete_block',
    outputQty: 4,
    ingredients: [
      { itemId: 'stone_block', qty: 4 },
      { itemId: 'iron_scrap', qty: 2 },
    ],
    description: 'High-durability fortification block for Killbox funnels.',
  },
  {
    id: 'craft_spikes',
    name: 'Reinforced Spikes Trap',
    category: 'trap',
    outputItemId: 'trap_reinforced_spikes',
    outputQty: 1,
    ingredients: [
      { itemId: 'wood_block', qty: 3 },
      { itemId: 'iron_scrap', qty: 2 },
    ],
    description: '0W · 180 HP · 18 DPS + 45% Slow (counters Sprinters).',
  },
  {
    id: 'craft_shock_wire',
    name: 'Shock Wire Barrier',
    category: 'trap',
    outputItemId: 'trap_shock_wire',
    outputQty: 1,
    ingredients: [
      { itemId: 'iron_scrap', qty: 3 },
      { itemId: 'copper', qty: 2 },
    ],
    description: '10W · 120 HP · 12 DPS + 65% Slow + 20 Posture DPS.',
  },
  {
    id: 'craft_blade_spinner',
    name: 'Blade Spinner',
    category: 'trap',
    outputItemId: 'trap_blade_spinner',
    outputQty: 1,
    ingredients: [
      { itemId: 'iron_scrap', qty: 5 },
      { itemId: 'copper', qty: 2 },
    ],
    description: '20W · 300 HP · 48 dmg every 0.6s (shreds Walker swarms).',
  },
  {
    id: 'craft_proximity_mine',
    name: 'Proximity Mine',
    category: 'trap',
    outputItemId: 'trap_proximity_mine',
    outputQty: 1,
    ingredients: [
      { itemId: 'iron_scrap', qty: 2 },
      { itemId: 'gunpowder', qty: 4 },
    ],
    description: '0W · Single use · 190 dmg + 150 Posture (4m blast, anti-Breaker).',
  },
  {
    id: 'craft_piston_launcher',
    name: 'Piston Launcher',
    category: 'trap',
    outputItemId: 'trap_piston_launcher',
    outputQty: 1,
    ingredients: [
      { itemId: 'stone_block', qty: 4 },
      { itemId: 'iron_scrap', qty: 3 },
    ],
    description: '15W · 250 HP · Launches zombies 6m upward every 4s.',
  },
  {
    id: 'craft_flame_jet',
    name: 'Flame Jet Emitter',
    category: 'trap',
    outputItemId: 'trap_flame_jet',
    outputQty: 1,
    ingredients: [
      { itemId: 'iron_scrap', qty: 4 },
      { itemId: 'chemical', qty: 3 },
    ],
    description: '15W · 8 charges · 35 DPS burn + light zone repels Stalkers.',
  },
  {
    id: 'craft_acoustic_decoy',
    name: 'Acoustic Decoy',
    category: 'trap',
    outputItemId: 'trap_acoustic_decoy',
    outputQty: 1,
    ingredients: [
      { itemId: 'copper', qty: 2 },
      { itemId: 'glass_shard', qty: 1 },
    ],
    description: '0W · Lures zombies in 35m for 10s & reduces Menace by -12.',
  },
  {
    id: 'craft_auto_turret',
    name: 'Auto Turret 9mm',
    category: 'trap',
    outputItemId: 'trap_auto_turret_9mm',
    outputQty: 1,
    ingredients: [
      { itemId: 'iron_scrap', qty: 8 },
      { itemId: 'copper', qty: 4 },
      { itemId: 'gunpowder', qty: 4 },
    ],
    description: '30W · 260 HP · 22m range, 22 dmg @ 300 RPM (prioritizes Spitters/Sprinters).',
  },
];

export const MENACE_CONFIG = {
  updateIntervalSec: 0.25,
  proxRadius: 24,
  proxCoeff: 4.5,
  proxCap: 10.0,
  losRate: 3.5,
  losEliteBonus: 1.5,
  noiseDivisor: 12.0,
  damageCoeff: 0.6,
  parryFinisherRelief: 6.0,
  vulnHpThreshold: 0.35,
  vulnAmmoThreshold: 0.2,
  vulnMultiplier: 1.35,
  decayNoCombat: 3.0,
  decayShelterStealth: 5.5,
  noCombatDelaySec: 4.0,
  peakThreshold: 80,
  peakFadeThreshold: 25,
  peakMinSec: 12,
  peakMaxSec: 18,
  relaxMinSec: 30,
  relaxMaxSec: 40,
  relaxLowHpSec: 45,
  relaxNoisePenaltySec: 5,
  relaxNoiseThreshold: 30,
};
