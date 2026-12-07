import { MELEE_WEAPONS, MeleeWeaponRow } from '../data/gameBalanceConfig';

export type MeleePhase = 'idle' | 'anticipation' | 'active' | 'recovery';

export interface CombatModifiers {
  comboBufferMs: number;
  perfectParryWindowMs: number;
  dodgeIFramesMs: number;
  staminaCostMult: number;
  postureDamageMult: number;
  heavyHitstopMs: number;
  allowRecoveryCancel: boolean;
  hasRiposteFury: boolean;
  hasExecutionSurge: boolean;
  hasUnleashedFury: boolean;
  hasGunFuSwap: boolean;
  hasTacticalDeadeye: boolean;
  hasUnbreakableWill: boolean;
  headshotMult: number;
  noiseMult: number;
  recoilMult: number;
  craftCostMult: number;
  fortressBlockHpMult: number;
  lootLuckBonus: number;
}

export function computeSkillModifiers(unlockedSkills: Set<string>): CombatModifiers {
  return {
    comboBufferMs: unlockedSkills.has('flow_buffer') ? 260 : 180,
    perfectParryWindowMs: unlockedSkills.has('keen_timing') ? 210 : 150,
    dodgeIFramesMs: unlockedSkills.has('phantom_dodge') ? 280 : 200,
    staminaCostMult: unlockedSkills.has('flow_buffer') ? 0.85 : 1.0,
    postureDamageMult: unlockedSkills.has('posture_breaker') ? 1.35 : 1.0,
    heavyHitstopMs: unlockedSkills.has('posture_breaker') ? 65 : 45,
    allowRecoveryCancel: unlockedSkills.has('cancel_mastery'),
    hasRiposteFury: unlockedSkills.has('riposte_fury'),
    hasExecutionSurge: unlockedSkills.has('execution_surge'),
    hasUnleashedFury: unlockedSkills.has('unleashed_fury'),
    hasGunFuSwap: unlockedSkills.has('gun_fu_swap'),
    hasTacticalDeadeye: unlockedSkills.has('tactical_deadeye'),
    hasUnbreakableWill: unlockedSkills.has('unbreakable_will'),
    headshotMult: unlockedSkills.has('critical_ballistics') ? 2.6 : 2.0,
    noiseMult: unlockedSkills.has('acoustic_discipline') ? 0.7 : 1.0,
    recoilMult: unlockedSkills.has('steady_grip') ? 0.8 : 1.0,
    craftCostMult: unlockedSkills.has('efficient_crafter') ? 0.75 : 1.0,
    fortressBlockHpMult: unlockedSkills.has('fortress_builder') ? 1.45 : 1.0,
    lootLuckBonus: unlockedSkills.has('master_scavenger') ? 0.18 : 0.0,
  };
}

export interface CombatFuryState {
  phase: MeleePhase;
  phaseTimerMs: number;
  comboStep: number; // 0, 1, 2
  comboBuffered: boolean;
  comboBufferTimerMs: number;
  activeHitConsumed: boolean;
  parryActiveMs: number;
  parryCooldownMs: number;
  riposteReadyTimerMs: number;
  dodgeIFramesRemainingMs: number;
  dodgeCooldownMs: number;
  hitstopRemainingMs: number;
  furyMeter: number; // 0..100
  unleashedFuryRemainingMs: number;
  deadeyeRemainingMs: number;
  deadeyeCooldownMs: number;
  unbreakableWillCooldownMs: number;
  gunFuBonusReady: boolean;
  lastWeaponId: string;
}

export function createCombatFuryState(): CombatFuryState {
  return {
    phase: 'idle',
    phaseTimerMs: 0,
    comboStep: 0,
    comboBuffered: false,
    comboBufferTimerMs: 0,
    activeHitConsumed: false,
    parryActiveMs: 0,
    parryCooldownMs: 0,
    riposteReadyTimerMs: 0,
    dodgeIFramesRemainingMs: 0,
    dodgeCooldownMs: 0,
    hitstopRemainingMs: 0,
    furyMeter: 35,
    unleashedFuryRemainingMs: 0,
    deadeyeRemainingMs: 0,
    deadeyeCooldownMs: 0,
    unbreakableWillCooldownMs: 0,
    gunFuBonusReady: false,
    lastWeaponId: 'katana',
  };
}

export function getMeleeWeapon(weaponId: string): MeleeWeaponRow {
  return MELEE_WEAPONS[weaponId] ?? MELEE_WEAPONS.katana;
}

export interface CombatTickResult {
  enteredActiveFrame: boolean;
  simTimeScale: number;
  attackSpeedMult: number;
}

export function requestMeleeAttack(
  state: CombatFuryState,
  weaponId: string,
  stamina: number,
  mods: CombatModifiers,
): { started: boolean; buffered: boolean; staminaSpent: number } {
  const weapon = getMeleeWeapon(weaponId);
  const cost = Math.round(weapon.staminaCost * mods.staminaCostMult);

  if (state.phase === 'idle') {
    if (stamina < cost) return { started: false, buffered: false, staminaSpent: 0 };
    state.phase = 'anticipation';
    state.phaseTimerMs = weapon.anticipationMs;
    state.comboStep = 1;
    state.activeHitConsumed = false;
    state.lastWeaponId = weapon.id;
    return { started: true, buffered: false, staminaSpent: cost };
  }

  // Buffer next combo hit within ComboBuffer window
  if (state.phase === 'active' || state.phase === 'recovery') {
    state.comboBuffered = true;
    state.comboBufferTimerMs = mods.comboBufferMs;
    return { started: false, buffered: true, staminaSpent: 0 };
  }
  return { started: false, buffered: false, staminaSpent: 0 };
}

export function requestParry(
  state: CombatFuryState,
  weaponId: string,
  mods: CombatModifiers,
): boolean {
  if (state.parryCooldownMs > 0) return false;
  if (state.phase === 'anticipation' || state.phase === 'active') return false;
  if (state.phase === 'recovery' && !mods.allowRecoveryCancel) return false;

  const weapon = getMeleeWeapon(weaponId);
  state.phase = 'idle';
  state.phaseTimerMs = 0;
  state.parryActiveMs = mods.perfectParryWindowMs + (weapon.parryBonusMs ?? 0);
  state.parryCooldownMs = 420;
  return true;
}

export function requestDodge(
  state: CombatFuryState,
  stamina: number,
  mods: CombatModifiers,
): { dodged: boolean; staminaSpent: number } {
  const cost = Math.round(16 * mods.staminaCostMult);
  if (state.dodgeCooldownMs > 0 || stamina < cost) {
    return { dodged: false, staminaSpent: 0 };
  }
  if (state.phase === 'recovery' && mods.allowRecoveryCancel) {
    state.phase = 'idle';
    state.phaseTimerMs = 0;
  }
  state.dodgeIFramesRemainingMs = mods.dodgeIFramesMs;
  state.dodgeCooldownMs = 650;
  return { dodged: true, staminaSpent: cost };
}

export function activateUnleashedFury(state: CombatFuryState): boolean {
  if (state.furyMeter < 100 || state.unleashedFuryRemainingMs > 0) return false;
  state.furyMeter = 0;
  state.unleashedFuryRemainingMs = 10_000;
  return true;
}

export function resolveIncomingAttack(
  state: CombatFuryState,
  incomingDamage: number,
  weaponId: string,
  mods: CombatModifiers,
): {
  outcome: 'perfect_parry' | 'perfect_dodge' | 'hit';
  damageTaken: number;
  staminaRecovered: number;
  menaceDelta: number;
  attackerStaggered: boolean;
  hitstopMs: number;
} {
  // 1. Perfect Parry Window (150ms base, 210ms with Keen Timing)
  if (state.parryActiveMs > 0) {
    state.parryActiveMs = 0;
    state.furyMeter = Math.min(100, state.furyMeter + 24);
    state.hitstopRemainingMs = Math.max(state.hitstopRemainingMs, 60);
    let staminaRecovered = 12;
    if (mods.hasRiposteFury) {
      state.riposteReadyTimerMs = 2500;
      staminaRecovered += 25;
    }
    return {
      outcome: 'perfect_parry',
      damageTaken: 0,
      staminaRecovered,
      menaceDelta: -6,
      attackerStaggered: true,
      hitstopMs: 60,
    };
  }

  // 2. Dodge i-frames (200ms base, 280ms with Phantom Dodge)
  if (state.dodgeIFramesRemainingMs > 0) {
    state.furyMeter = Math.min(100, state.furyMeter + 12);
    if (mods.hasTacticalDeadeye && state.deadeyeCooldownMs <= 0) {
      state.deadeyeRemainingMs = 2500;
      state.deadeyeCooldownMs = 30_000;
    }
    return {
      outcome: 'perfect_dodge',
      damageTaken: 0,
      staminaRecovered: 6,
      menaceDelta: -2,
      attackerStaggered: false,
      hitstopMs: 30,
    };
  }

  // 3. Direct hit (Riot Baton partial guard mitigation if recovering/blocking)
  const weapon = getMeleeWeapon(weaponId);
  const blockFactor = weapon.blockAbsorption && state.parryCooldownMs > 180 ? 1 - weapon.blockAbsorption : 1;
  return {
    outcome: 'hit',
    damageTaken: Math.max(1, Math.round(incomingDamage * blockFactor)),
    staminaRecovered: 0,
    menaceDelta: 0,
    attackerStaggered: false,
    hitstopMs: 40,
  };
}

export function computeMeleeHitDamage(
  state: CombatFuryState,
  weapon: MeleeWeaponRow,
  mods: CombatModifiers,
  isTargetStaggered: boolean,
  isTargetUnaware: boolean,
  isBoss: boolean,
): {
  hpDamage: number;
  postureDamage: number;
  hitstopMs: number;
  isFinisher: boolean;
  isCrit: boolean;
} {
  let mult = 1.0;
  let isCrit = false;

  if (state.comboStep === 3) {
    mult *= 1.35; // Combo finisher bonus
  }
  if (state.riposteReadyTimerMs > 0) {
    mult *= 2.0;
    isCrit = true;
    state.riposteReadyTimerMs = 0;
  }
  if (isTargetUnaware && weapon.backstabMult) {
    mult *= weapon.backstabMult;
    isCrit = true;
  }
  if (state.unleashedFuryRemainingMs > 0) {
    mult *= isBoss ? 1.45 : 1.25;
  }

  const isFinisher = isTargetStaggered;
  const hpDamage = isFinisher
    ? Math.round(weapon.damage * mult * 2.5)
    : Math.round(weapon.damage * mult);
  const postureDamage = Math.round(weapon.postureDamage * mods.postureDamageMult);
  const hitstopMs = isFinisher
    ? 75
    : Math.max(weapon.hitstopMs, state.comboStep === 3 ? mods.heavyHitstopMs : weapon.hitstopMs);

  state.hitstopRemainingMs = Math.max(state.hitstopRemainingMs, hitstopMs);
  state.furyMeter = Math.min(100, state.furyMeter + (isFinisher ? 28 : 11));
  if (mods.hasGunFuSwap) {
    state.gunFuBonusReady = true;
  }

  return { hpDamage, postureDamage, hitstopMs, isFinisher, isCrit };
}

export function tickCombatFury(
  state: CombatFuryState,
  dtSec: number,
  stamina: number,
  mods: CombatModifiers,
): CombatTickResult & { bufferedStaminaSpent: number } {
  const realDtMs = dtSec * 1000;
  let bufferedStaminaSpent = 0;

  // Hitstop freezes simulation physics (CustomTimeDilation = 0.04) while real timer drains
  let simTimeScale = 1.0;
  if (state.hitstopRemainingMs > 0) {
    state.hitstopRemainingMs = Math.max(0, state.hitstopRemainingMs - realDtMs);
    simTimeScale = 0.04;
  } else if (state.deadeyeRemainingMs > 0) {
    state.deadeyeRemainingMs = Math.max(0, state.deadeyeRemainingMs - realDtMs);
    simTimeScale = 0.75; // 25% slow-motion Tactical Deadeye
  }

  const attackSpeedMult = state.unleashedFuryRemainingMs > 0 ? 1.25 : 1.0;
  if (state.unleashedFuryRemainingMs > 0) {
    state.unleashedFuryRemainingMs = Math.max(0, state.unleashedFuryRemainingMs - realDtMs);
  }
  if (state.parryActiveMs > 0) state.parryActiveMs = Math.max(0, state.parryActiveMs - realDtMs);
  if (state.parryCooldownMs > 0) state.parryCooldownMs = Math.max(0, state.parryCooldownMs - realDtMs);
  if (state.riposteReadyTimerMs > 0) state.riposteReadyTimerMs = Math.max(0, state.riposteReadyTimerMs - realDtMs);
  if (state.dodgeIFramesRemainingMs > 0) {
    state.dodgeIFramesRemainingMs = Math.max(0, state.dodgeIFramesRemainingMs - realDtMs);
  }
  if (state.dodgeCooldownMs > 0) state.dodgeCooldownMs = Math.max(0, state.dodgeCooldownMs - realDtMs);
  if (state.deadeyeCooldownMs > 0) state.deadeyeCooldownMs = Math.max(0, state.deadeyeCooldownMs - realDtMs);
  if (state.unbreakableWillCooldownMs > 0) {
    state.unbreakableWillCooldownMs = Math.max(0, state.unbreakableWillCooldownMs - realDtMs);
  }
  if (state.comboBufferTimerMs > 0 && state.phase !== 'active') {
    state.comboBufferTimerMs = Math.max(0, state.comboBufferTimerMs - realDtMs);
  }

  let enteredActiveFrame = false;
  const weapon = getMeleeWeapon(state.lastWeaponId);
  const simMs = realDtMs * simTimeScale * attackSpeedMult;

  if (state.phase !== 'idle') {
    state.phaseTimerMs -= simMs;
    if (state.phaseTimerMs <= 0) {
      if (state.phase === 'anticipation') {
        state.phase = 'active';
        state.phaseTimerMs = weapon.activeMs;
        state.activeHitConsumed = false;
        enteredActiveFrame = true;
      } else if (state.phase === 'active') {
        state.phase = 'recovery';
        state.phaseTimerMs = weapon.recoveryMs;
      } else if (state.phase === 'recovery') {
        const nextCost = Math.round(weapon.staminaCost * mods.staminaCostMult);
        if (state.comboBuffered && stamina >= nextCost) {
          state.comboBuffered = false;
          state.comboBufferTimerMs = 0;
          state.comboStep = (state.comboStep % 3) + 1;
          state.phase = 'anticipation';
          state.phaseTimerMs = Math.round(weapon.anticipationMs * 0.85);
          state.activeHitConsumed = false;
          bufferedStaminaSpent = nextCost;
        } else {
          state.phase = 'idle';
          state.phaseTimerMs = 0;
          state.comboStep = 0;
        }
      }
    }
  }
  if (state.comboBufferTimerMs <= 0) {
    state.comboBuffered = false;
  }

  return {
    enteredActiveFrame,
    simTimeScale,
    attackSpeedMult,
    bufferedStaminaSpent,
  };
}
