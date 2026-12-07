// Anatomical Hitzones, Directional Hit-React, Limb Crippling (Crawler State), Mini-Bosses & 3-Phase Apex Colossus
export type HitZone = 'head' | 'torso' | 'arm' | 'leg' | 'dorsal_tank' | 'shield';

export interface AnatomyResult {
  zone: HitZone;
  damageMult: number;
  postureMult: number;
  triggersCrawler: boolean;
  cancelsAttack: boolean;
  triggersTankExplosion: boolean;
  hitReactDir: 'front' | 'back' | 'left' | 'right';
}

export interface BossPhaseConfig {
  phase: 1 | 2 | 3;
  speedMult: number;
  damageMult: number;
  summonsSprinters: boolean;
  coreExposed: boolean;
}

/** Resolve exact body zone from impact Y relative to enemy feet and enemy height */
export function resolveAnatomyHit(
  enemyType: string,
  relHeight01: number, // 0 = feet, 1 = top of head
  fromFront: boolean,
  isRightSide: boolean,
  damage: number,
  enemyMaxHp: number
): AnatomyResult {
  const hitReactDir = fromFront ? 'front' : isRightSide ? 'right' : 'back';

  // Story Mini-Boss: The Warden's frontal riot shield
  if (enemyType === 'the_warden' && fromFront && relHeight01 > 0.3 && relHeight01 < 0.82) {
    return {
      zone: 'shield',
      damageMult: 0.15,
      postureMult: 1.4,
      triggersCrawler: false,
      cancelsAttack: false,
      triggersTankExplosion: false,
      hitReactDir,
    };
  }

  // Story Mini-Boss: The Hazmat Foreman's volatile back tank
  if (enemyType === 'the_hazmat_foreman' && !fromFront && relHeight01 > 0.45 && relHeight01 < 0.85) {
    return {
      zone: 'dorsal_tank',
      damageMult: 2.5,
      postureMult: 3.0,
      triggersCrawler: false,
      cancelsAttack: true,
      triggersTankExplosion: true,
      hitReactDir,
    };
  }

  // Headshot
  if (relHeight01 >= 0.80) {
    return {
      zone: 'head',
      damageMult: 2.2,
      postureMult: 1.8,
      triggersCrawler: false,
      cancelsAttack: true,
      triggersTankExplosion: false,
      hitReactDir,
    };
  }

  // Leg shot -> cripple into Crawler State on Walker/Sprinter/Stalker
  if (relHeight01 <= 0.34) {
    const canCrawl = enemyType === 'walker' || enemyType === 'sprinter' || enemyType === 'stalker';
    return {
      zone: 'leg',
      damageMult: 0.85,
      postureMult: 1.35,
      triggersCrawler: canCrawl && damage >= enemyMaxHp * 0.25,
      cancelsAttack: false,
      triggersTankExplosion: false,
      hitReactDir,
    };
  }

  // Arm shot (side hit on upper torso)
  if (relHeight01 >= 0.55 && isRightSide) {
    return {
      zone: 'arm',
      damageMult: 0.9,
      postureMult: 1.25,
      triggersCrawler: false,
      cancelsAttack: true,
      triggersTankExplosion: false,
      hitReactDir,
    };
  }

  return {
    zone: 'torso',
    damageMult: 1.0,
    postureMult: 1.0,
    triggersCrawler: false,
    cancelsAttack: false,
    triggersTankExplosion: false,
    hitReactDir,
  };
}

/** 3-Phase Boss State Machine for Apex Colossus (Subject-00) */
export function evaluateColossusPhase(hpRatio: number): BossPhaseConfig {
  if (hpRatio <= 0.30) {
    return { phase: 3, speedMult: 1.35, damageMult: 1.3, summonsSprinters: true, coreExposed: true };
  }
  if (hpRatio <= 0.65) {
    return { phase: 2, speedMult: 1.18, damageMult: 1.15, summonsSprinters: true, coreExposed: false };
  }
  return { phase: 1, speedMult: 1.0, damageMult: 1.0, summonsSprinters: false, coreExposed: false };
}
