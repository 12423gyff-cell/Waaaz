export type TrapId =
  | 'reinforced_spikes'
  | 'shock_wire'
  | 'blade_spinner'
  | 'proximity_mine'
  | 'piston_launcher'
  | 'flame_jet'
  | 'acoustic_decoy'
  | 'auto_turret_9mm';

export type PowerSourceId = 'fuel_generator' | 'solar_panel';

export interface VoxelTrapRow {
  id: TrapId;
  itemId: string;
  name: string;
  nameAr: string;
  wattage: number;
  maxHp: number;
  dps: number;
  burstDamage: number;
  postureDps: number;
  burstPosture: number;
  slowRatio: number; // 0..0.9
  radius: number;
  cooldownSec: number;
  noiseRadius: number;
  menaceSpike: number;
  singleUse: boolean;
  charges: number; // -1 = unlimited
  launchVelocity: number;
  emitsLight: boolean;
  lureDurationSec: number;
  menaceRelief: number;
  priorityTargets?: string[];
  color: string;
  accent: string;
  role: string;
}

export const WORLD_TRAPS_CONFIG: Record<TrapId, VoxelTrapRow> = {
  reinforced_spikes: {
    id: 'reinforced_spikes',
    itemId: 'trap_reinforced_spikes',
    name: 'Reinforced Spikes',
    nameAr: 'أشواك مسلّحة',
    wattage: 0,
    maxHp: 180,
    dps: 18,
    burstDamage: 0,
    postureDps: 4,
    burstPosture: 0,
    slowRatio: 0.45,
    radius: 1.4,
    cooldownSec: 0,
    noiseRadius: 0,
    menaceSpike: 0,
    singleUse: false,
    charges: -1,
    launchVelocity: 0,
    emitsLight: false,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#6b4f35',
    accent: '#94a3b8',
    role: 'Passive 45% slow + 18 DPS (neutralizes Sprinters)',
  },
  shock_wire: {
    id: 'shock_wire',
    itemId: 'trap_shock_wire',
    name: 'Shock Wire',
    nameAr: 'أسلاك صاعقة',
    wattage: 10,
    maxHp: 120,
    dps: 12,
    burstDamage: 0,
    postureDps: 20,
    burstPosture: 0,
    slowRatio: 0.65,
    radius: 1.8,
    cooldownSec: 0,
    noiseRadius: 8,
    menaceSpike: 0,
    singleUse: false,
    charges: -1,
    launchVelocity: 0,
    emitsLight: true,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#334155',
    accent: '#38bdf8',
    role: '65% slow + 20 Posture DPS (primes Finisher chains)',
  },
  blade_spinner: {
    id: 'blade_spinner',
    itemId: 'trap_blade_spinner',
    name: 'Blade Spinner',
    nameAr: 'شفرات دوّارة',
    wattage: 20,
    maxHp: 300,
    dps: 0,
    burstDamage: 48,
    postureDps: 0,
    burstPosture: 16,
    slowRatio: 0.15,
    radius: 2.2,
    cooldownSec: 0.6,
    noiseRadius: 16,
    menaceSpike: 0,
    singleUse: false,
    charges: -1,
    launchVelocity: 0,
    emitsLight: false,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#475569',
    accent: '#f59e0b',
    role: '48 AoE cleave every 0.6s (shreds Walker swarms)',
  },
  proximity_mine: {
    id: 'proximity_mine',
    itemId: 'trap_proximity_mine',
    name: 'Proximity Mine',
    nameAr: 'لغم تقاربي',
    wattage: 0,
    maxHp: 60,
    dps: 0,
    burstDamage: 190,
    postureDps: 0,
    burstPosture: 150,
    slowRatio: 0,
    radius: 4.0,
    cooldownSec: 0,
    noiseRadius: 46,
    menaceSpike: 5,
    singleUse: true,
    charges: 1,
    launchVelocity: 5,
    emitsLight: false,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#3f4739',
    accent: '#ef4444',
    role: '190 dmg + 150 Posture 4m blast (anti-Breaker)',
  },
  piston_launcher: {
    id: 'piston_launcher',
    itemId: 'trap_piston_launcher',
    name: 'Piston Launcher',
    nameAr: 'مكبس قاذف',
    wattage: 15,
    maxHp: 250,
    dps: 0,
    burstDamage: 24,
    postureDps: 0,
    burstPosture: 45,
    slowRatio: 0,
    radius: 1.6,
    cooldownSec: 4.0,
    noiseRadius: 14,
    menaceSpike: 0,
    singleUse: false,
    charges: -1,
    launchVelocity: 11.5,
    emitsLight: false,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#52525b',
    accent: '#eab308',
    role: 'Launches foes 6m upward every 4s (Air Slam / Snipe)',
  },
  flame_jet: {
    id: 'flame_jet',
    itemId: 'trap_flame_jet',
    name: 'Flame Jet',
    nameAr: 'قاذف لهب',
    wattage: 15,
    maxHp: 220,
    dps: 35,
    burstDamage: 18,
    postureDps: 8,
    burstPosture: 0,
    slowRatio: 0.1,
    radius: 3.4,
    cooldownSec: 4.0,
    noiseRadius: 20,
    menaceSpike: 2,
    singleUse: false,
    charges: 8,
    launchVelocity: 0,
    emitsLight: true,
    lureDurationSec: 0,
    menaceRelief: 0,
    color: '#7c2d12',
    accent: '#fb923c',
    role: '35 DPS burn (8 charges) + light repels Stalkers',
  },
  acoustic_decoy: {
    id: 'acoustic_decoy',
    itemId: 'trap_acoustic_decoy',
    name: 'Acoustic Decoy',
    nameAr: 'مُضلّل صوتي',
    wattage: 0,
    maxHp: 90,
    dps: 0,
    burstDamage: 0,
    postureDps: 0,
    burstPosture: 0,
    slowRatio: 0,
    radius: 35,
    cooldownSec: 0,
    noiseRadius: 35,
    menaceSpike: 0,
    singleUse: true,
    charges: 1,
    launchVelocity: 0,
    emitsLight: true,
    lureDurationSec: 10,
    menaceRelief: 12,
    color: '#1e293b',
    accent: '#22d3ee',
    role: 'Lures zombies within 35m for 10s & -12 Menace',
  },
  auto_turret_9mm: {
    id: 'auto_turret_9mm',
    itemId: 'trap_auto_turret_9mm',
    name: 'Auto Turret 9mm',
    nameAr: 'مدفع آلي 9mm',
    wattage: 30,
    maxHp: 260,
    dps: 0,
    burstDamage: 22,
    postureDps: 0,
    burstPosture: 6,
    slowRatio: 0,
    radius: 22,
    cooldownSec: 0.2,
    noiseRadius: 35,
    menaceSpike: 0.5,
    singleUse: false,
    charges: -1,
    launchVelocity: 0,
    emitsLight: true,
    lureDurationSec: 0,
    menaceRelief: 0,
    priorityTargets: ['spitter', 'sprinter'],
    color: '#27272a',
    accent: '#ef4444',
    role: '22m range, 300 RPM (prioritizes Spitters & Sprinters)',
  },
};

export const POWER_SOURCES = {
  fuel_generator: {
    id: 'fuel_generator' as PowerSourceId,
    name: 'Fuel Generator',
    watts: 100,
    noiseRadius: 20,
    baseHeat: 12,
  },
  solar_panel: {
    id: 'solar_panel' as PowerSourceId,
    name: 'Silent Solar Array',
    watts: 60,
    noiseRadius: 0,
    baseHeat: 0,
  },
};

export function getTrapByItemId(itemId: string): VoxelTrapRow | undefined {
  return Object.values(WORLD_TRAPS_CONFIG).find((t) => t.itemId === itemId);
}
