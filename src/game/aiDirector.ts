import {
  DirectorState,
  ENEMY_ARCHETYPES,
  EnemyArchetypeId,
  MENACE_CONFIG,
  QualityPreset,
} from '../data/gameBalanceConfig';

export interface EnemyDirectorSnapshot {
  id: string;
  archetype: EnemyArchetypeId;
  distance: number;
  hasLineOfSight: boolean;
}

export interface BaseHeatInputs {
  generators: number;
  activeForges: number;
  firingTurrets: number;
  explosionsPerMin: number;
}

export interface MenaceStepInput {
  dt: number;
  enemies: EnemyDirectorSnapshot[];
  playerHpRatio: number;
  playerAmmoRatio: number;
  timeSinceCombatSec: number;
  isStealthInShelter: boolean;
  biomeNightMenaceBonus: number;
  baseHeat: number;
}

export interface TokenPool {
  direct: Set<string>;
  flank: Set<string>;
  ranged: Set<string>;
}

export interface AIDirectorState {
  menace: number; // 0..100
  state: DirectorState;
  stateTimerSec: number;
  wave: number;
  isBloodMoon: boolean;
  waveBudgetRemaining: number;
  waveTotalBudget: number;
  waveSpawnedCount: number;
  waveKilledCount: number;
  baseHeat: number;
  tokens: TokenPool;
  lastNoiseSpike: number;
  spawnCooldownSec: number;
}

export function createAIDirectorState(): AIDirectorState {
  const wave = 1;
  const budget = calculateWaveBudget(wave, 1, false);
  return {
    menace: 12,
    state: 'BuildUp',
    stateTimerSec: 0,
    wave,
    isBloodMoon: false,
    waveBudgetRemaining: budget,
    waveTotalBudget: budget,
    waveSpawnedCount: 0,
    waveKilledCount: 0,
    baseHeat: 0,
    tokens: {
      direct: new Set(),
      flank: new Set(),
      ranged: new Set(),
    },
    lastNoiseSpike: 0,
    spawnCooldownSec: 2.5,
  };
}

/**
 * Exact Wave Budget formula:
 * B(W) = (90 + 45*W + 8*(W^1.55)) * (1 + 0.6*(Players - 1))
 * Blood Moon (W % 5 == 0): B(W) * 1.45
 */
export function calculateWaveBudget(
  wave: number,
  players = 1,
  isBloodMoon = wave % 5 === 0,
): number {
  const base = (90 + 45 * wave + 8 * Math.pow(wave, 1.55)) * (1 + 0.6 * (players - 1));
  return Math.round(isBloodMoon ? base * 1.45 : base);
}

/**
 * Concurrent enemy cap for performance:
 * C_max(W) = min(28, 8 + floor(1.8 * W)), lowered to 14 in LOW quality.
 */
export function calculateConcurrentCap(wave: number, quality: QualityPreset = 'HIGH'): number {
  const cap = Math.min(28, 8 + Math.floor(1.8 * wave));
  if (quality === 'LOW') return Math.min(14, cap);
  if (quality === 'MEDIUM') return Math.min(20, cap);
  return cap;
}

/**
 * Base Heat formula:
 * H_base = (Generators*12) + (ActiveForges*8) + (FiringTurrets*15) + (ExplosionsPerMin*10)
 */
export function calculateBaseHeat(inputs: BaseHeatInputs): number {
  return (
    inputs.generators * 12 +
    inputs.activeForges * 8 +
    inputs.firingTurrets * 15 +
    inputs.explosionsPerMin * 10
  );
}

/**
 * 3D Voxel A* TileCost formula:
 * TileCost = WalkCost + ((BlockHP / EnemyBlockDPS) * 2.5) + TrapAwarenessPenalty
 */
export function calculateVoxelTileCost(params: {
  walkCost: number;
  blockHp: number;
  archetype: EnemyArchetypeId;
  hasVisibleTrap: boolean;
  inLightZone: boolean;
}): number {
  const row = ENEMY_ARCHETYPES[params.archetype];
  const breachCost =
    params.blockHp > 0 ? (params.blockHp / Math.max(1, row.blockDps)) * 2.5 : 0;

  let trapPenalty = 0;
  if (params.archetype === 'stalker') {
    if (params.hasVisibleTrap) trapPenalty += 40;
    if (params.inLightZone) trapPenalty += 35;
  } else if (params.hasVisibleTrap && params.archetype !== 'breaker') {
    trapPenalty += 4;
  }

  return params.walkCost + breachCost + trapPenalty;
}

/**
 * Update Menace Gauge using exact formula:
 * M(t + dt) = clamp(M(t) + (R_prox + R_los + R_noise + R_combat + R_vuln - D_decay) * dt, 0, 100)
 */
export function stepMenaceGauge(
  currentMenace: number,
  input: MenaceStepInput,
): number {
  let rProx = 0;
  let rLos = 0;

  for (const e of input.enemies) {
    if (e.distance <= MENACE_CONFIG.proxRadius) {
      const ratio = 1 - e.distance / MENACE_CONFIG.proxRadius;
      rProx += MENACE_CONFIG.proxCoeff * ratio * ratio;
    }
    if (e.hasLineOfSight) {
      rLos += MENACE_CONFIG.losRate;
      if (e.archetype === 'stalker' || e.archetype === 'apex_colossus') {
        rLos += MENACE_CONFIG.losEliteBonus;
      }
    }
  }
  rProx = Math.min(MENACE_CONFIG.proxCap, rProx);
  // Cap LOS so swarms don't jump from 0 to 100 in a single tick
  rLos = Math.min(12, rLos);

  const rHeat = input.baseHeat > 50 ? 1.2 : 0;
  let rPositive = rProx + rLos + rHeat + input.biomeNightMenaceBonus;

  if (
    input.playerHpRatio < MENACE_CONFIG.vulnHpThreshold ||
    input.playerAmmoRatio < MENACE_CONFIG.vulnAmmoThreshold
  ) {
    rPositive *= MENACE_CONFIG.vulnMultiplier;
  }

  let dDecay = 0;
  if (input.timeSinceCombatSec >= MENACE_CONFIG.noCombatDelaySec) {
    dDecay = input.isStealthInShelter
      ? MENACE_CONFIG.decayShelterStealth
      : MENACE_CONFIG.decayNoCombat;
  }

  const next = currentMenace + (rPositive - dDecay) * input.dt;
  return Math.max(0, Math.min(100, next));
}

export function applyNoiseToDirector(
  director: AIDirectorState,
  noiseRadius: number,
  biomeNoiseMult = 1.0,
): void {
  const effective = noiseRadius * biomeNoiseMult;
  const impulse = effective / MENACE_CONFIG.noiseDivisor;
  director.menace = Math.min(100, director.menace + impulse);
  director.lastNoiseSpike = effective;

  // Large noise during Relax trims rest window by 5s
  if (director.state === 'Relax' && effective >= MENACE_CONFIG.relaxNoiseThreshold) {
    director.stateTimerSec += MENACE_CONFIG.relaxNoisePenaltySec;
  }
}

export function applyDamageToMenace(
  director: AIDirectorState,
  damage: number,
  maxHp: number,
): void {
  const spike = MENACE_CONFIG.damageCoeff * (damage / Math.max(1, maxHp)) * 100;
  director.menace = Math.min(100, director.menace + spike);
}

export function applyMenaceDelta(director: AIDirectorState, delta: number): void {
  director.menace = Math.max(0, Math.min(100, director.menace + delta));
}

/**
 * Advance AI Director 4-Phase State Machine:
 * BuildUp -> Peak -> PeakFade -> Relax -> BuildUp (Next Wave)
 */
export function tickAIDirector(
  director: AIDirectorState,
  input: MenaceStepInput,
  activeEnemyCount: number,
): { shouldSpawn: boolean; phaseChanged: boolean; bloodMoonTriggered: boolean } {
  director.baseHeat = input.baseHeat;
  director.menace = stepMenaceGauge(director.menace, input);
  director.stateTimerSec += input.dt;
  director.spawnCooldownSec = Math.max(0, director.spawnCooldownSec - input.dt);

  const prevState = director.state;
  let bloodMoonTriggered = false;

  if (director.state === 'BuildUp') {
    if (director.menace >= MENACE_CONFIG.peakThreshold) {
      director.state = 'Peak';
      director.stateTimerSec = 0;
    }
  } else if (director.state === 'Peak') {
    const waveClearedRatio =
      director.waveSpawnedCount > 0
        ? director.waveKilledCount / Math.max(1, director.waveSpawnedCount)
        : 0;
    const peakExpired = director.stateTimerSec >= MENACE_CONFIG.peakMaxSec;
    const playerCritical = input.playerHpRatio < 0.25 && director.stateTimerSec >= 8;
    const sixtyPercentCleared =
      director.stateTimerSec >= MENACE_CONFIG.peakMinSec && waveClearedRatio >= 0.6;

    if (peakExpired || playerCritical || sixtyPercentCleared) {
      director.state = 'PeakFade';
      director.stateTimerSec = 0;
    }
  } else if (director.state === 'PeakFade') {
    if (activeEnemyCount <= 1 && director.menace <= MENACE_CONFIG.peakFadeThreshold) {
      director.state = 'Relax';
      director.stateTimerSec = 0;
    } else if (director.stateTimerSec >= 20 && activeEnemyCount === 0) {
      director.state = 'Relax';
      director.stateTimerSec = 0;
    }
  } else if (director.state === 'Relax') {
    const relaxDuration =
      input.playerHpRatio < 0.45 ? MENACE_CONFIG.relaxLowHpSec : MENACE_CONFIG.relaxMinSec;
    if (director.stateTimerSec >= relaxDuration) {
      // Advance to next Wave
      director.wave += 1;
      director.isBloodMoon = director.wave % 5 === 0;
      bloodMoonTriggered = director.isBloodMoon;
      director.waveTotalBudget = calculateWaveBudget(director.wave, 1, director.isBloodMoon);
      director.waveBudgetRemaining = director.waveTotalBudget;
      director.waveSpawnedCount = 0;
      director.waveKilledCount = 0;
      director.state = 'BuildUp';
      director.stateTimerSec = 0;
    }
  }

  const shouldSpawn =
    (director.state === 'BuildUp' || director.state === 'Peak') &&
    director.spawnCooldownSec <= 0 &&
    director.waveBudgetRemaining >= 10;

  return {
    shouldSpawn,
    phaseChanged: director.state !== prevState,
    bloodMoonTriggered,
  };
}

/**
 * Attack Token Coordinator: prevents unfair swarm dogpiling.
 * Direct: 2 (3 during Blood Moon), Flank: 3, Ranged: 2
 */
export function requestAttackToken(
  director: AIDirectorState,
  enemyId: string,
  slot: 'direct' | 'flank' | 'ranged',
): boolean {
  const set = director.tokens[slot];
  if (set.has(enemyId)) return true;

  const cap =
    slot === 'direct'
      ? director.isBloodMoon
        ? 3
        : 2
      : slot === 'flank'
        ? 3
        : 2;

  if (set.size < cap) {
    set.add(enemyId);
    return true;
  }
  return false;
}

export function releaseAttackToken(director: AIDirectorState, enemyId: string): void {
  director.tokens.direct.delete(enemyId);
  director.tokens.flank.delete(enemyId);
  director.tokens.ranged.delete(enemyId);
}

export function pickArchetypeForWave(
  wave: number,
  budgetRemaining: number,
  isBloodMoon: boolean,
  biomeDominant: EnemyArchetypeId[],
  rng = Math.random,
): EnemyArchetypeId | null {
  if (isBloodMoon && budgetRemaining >= 180 && rng() < 0.25) {
    return 'apex_colossus';
  }
  const candidates = (Object.keys(ENEMY_ARCHETYPES) as EnemyArchetypeId[]).filter((id) => {
    const row = ENEMY_ARCHETYPES[id];
    if (id === 'apex_colossus') return isBloodMoon && budgetRemaining >= row.cost;
    return row.unlockWave <= wave && row.cost <= budgetRemaining;
  });
  if (candidates.length === 0) return null;

  const weights = candidates.map((id) => {
    let w = 1.0;
    if (biomeDominant.includes(id)) w *= 1.6;
    if (isBloodMoon && (id === 'breaker' || id === 'stalker')) w *= 1.5;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}
