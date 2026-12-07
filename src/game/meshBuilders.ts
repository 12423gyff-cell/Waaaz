import * as THREE from 'three';
import { ENEMY_ARCHETYPES, EnemyArchetypeId } from '../data/gameBalanceConfig';
import { TrapId, WORLD_TRAPS_CONFIG } from '../data/worldTrapsConfig';

export interface ZombieRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphRing: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
}

export interface TrapRig {
  root: THREE.Group;
  animatedPart?: THREE.Object3D;
  beaconLight?: THREE.Mesh;
}

export interface MannyViewmodelRig {
  root: THREE.Group;
  weaponPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  weapons: Record<string, THREE.Group>;
}

/**
 * Composite 10-part articulated Zombie 3D model pivoted at bottom-center (y = 0).
 * Distinct silhouettes, armor/spines, glowing eyes, attack windup telegraph ring, and contact shadow.
 */
export function buildZombieRig(
  archetype: EnemyArchetypeId,
  contactShadowMat: THREE.MeshBasicMaterial,
): ZombieRig {
  const spec = ENEMY_ARCHETYPES[archetype];
  const s = spec.scale;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: spec.colorPrimary,
    roughness: 0.78,
    metalness: 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: archetype === 'breaker' || archetype === 'apex_colossus' ? '#2c2f36' : '#3a3f47',
    roughness: 0.42,
    metalness: 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.colorAccent,
    emissive: new THREE.Color(spec.colorAccent),
    emissiveIntensity: archetype === 'spitter' || archetype === 'apex_colossus' ? 0.65 : 0.25,
    roughness: 0.35,
    metalness: 0.2,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#1b1f26',
    roughness: 0.85,
    metalness: 0.1,
  });

  // Ground contact shadow disc (flush at y = 0.015)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.65 * s, 20),
    contactShadowMat,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Attack Windup Telegraph Ring (visible during windup telegraph!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.colorAccent,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65 * s, 0.92 * s, 24),
    ringMat,
  );
  telegraphRing.rotation.x = -Math.PI / 2;
  telegraphRing.position.y = 0.03;
  root.add(telegraphRing);

  // Legs (articulated hip pivots)
  const legGeo = new THREE.BoxGeometry(0.22 * s, 0.72 * s, 0.24 * s);
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.17 * s, 0.72 * s, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, darkMat);
  leftLegMesh.position.y = -0.36 * s;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.17 * s, 0.72 * s, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, darkMat);
  rightLegMesh.position.y = -0.36 * s;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);
  body.add(rightLeg);

  // Torso (Primary silhouette + chest armor plate / acid sac)
  const torsoWidth = archetype === 'breaker' || archetype === 'apex_colossus' ? 0.76 * s : 0.54 * s;
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth, 0.74 * s, 0.34 * s),
    skinMat,
  );
  torsoMesh.position.y = 1.09 * s;
  torsoMesh.castShadow = true;
  body.add(torsoMesh);

  // Secondary shoulder/chest tactical armor or bio-sac
  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth * 0.88, 0.34 * s, 0.4 * s),
    archetype === 'spitter' ? accentMat : armorMat,
  );
  chestPlate.position.set(0, 1.2 * s, 0.02 * s);
  body.add(chestPlate);

  if (archetype === 'breaker' || archetype === 'apex_colossus') {
    // Reinforced shoulder pauldrons & jagged dorsal spikes
    const pauldronGeo = new THREE.BoxGeometry(0.28 * s, 0.24 * s, 0.38 * s);
    const lPauld = new THREE.Mesh(pauldronGeo, armorMat);
    lPauld.position.set(-torsoWidth * 0.56, 1.4 * s, 0);
    body.add(lPauld);
    const rPauld = new THREE.Mesh(pauldronGeo, armorMat);
    rPauld.position.set(torsoWidth * 0.56, 1.4 * s, 0);
    body.add(rPauld);

    const hornGeo = new THREE.ConeGeometry(0.08 * s, 0.28 * s, 6);
    const horn1 = new THREE.Mesh(hornGeo, accentMat);
    horn1.position.set(-0.18 * s, 1.56 * s, -0.1 * s);
    body.add(horn1);
    const horn2 = new THREE.Mesh(hornGeo, accentMat);
    horn2.position.set(0.18 * s, 1.56 * s, -0.1 * s);
    body.add(horn2);
  }

  // Head + glowing eyes + horror open jaw
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.38 * s, 0.38 * s, 0.38 * s),
    skinMat,
  );
  head.position.set(0, 1.66 * s, 0.04 * s);
  head.castShadow = true;
  body.add(head);

  const eyeGeo = new THREE.BoxGeometry(0.09 * s, 0.055 * s, 0.04 * s);
  const leftEye = new THREE.Mesh(eyeGeo, accentMat);
  leftEye.position.set(-0.09 * s, 0.05 * s, 0.19 * s);
  head.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, accentMat);
  rightEye.position.set(0.09 * s, 0.05 * s, 0.19 * s);
  head.add(rightEye);

  // Horror gaping jaw
  const jawMat = new THREE.MeshStandardMaterial({
    color: '#450a0a',
    emissive: new THREE.Color('#7f1d1d'),
    emissiveIntensity: 0.35,
    roughness: 0.6,
  });
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.09 * s, 0.06 * s), jawMat);
  jaw.position.set(0, -0.1 * s, 0.18 * s);
  head.add(jaw);

  // Arms (articulated shoulder pivots reaching forward with bloodied claws)
  const armGeo = new THREE.BoxGeometry(0.18 * s, 0.68 * s, 0.2 * s);
  const clawGeo = new THREE.BoxGeometry(0.16 * s, 0.16 * s, 0.24 * s);
  const leftArm = new THREE.Group();
  leftArm.position.set(-torsoWidth * 0.62, 1.38 * s, 0);
  const lArmMesh = new THREE.Mesh(armGeo, skinMat);
  lArmMesh.position.y = -0.28 * s;
  lArmMesh.castShadow = true;
  leftArm.add(lArmMesh);
  const lClaw = new THREE.Mesh(clawGeo, jawMat);
  lClaw.position.set(0, -0.62 * s, 0.04 * s);
  leftArm.add(lClaw);
  leftArm.rotation.x = -Math.PI * 0.34;
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(torsoWidth * 0.62, 1.38 * s, 0);
  const rArmMesh = new THREE.Mesh(armGeo, skinMat);
  rArmMesh.position.y = -0.28 * s;
  rArmMesh.castShadow = true;
  rightArm.add(rArmMesh);
  const rClaw = new THREE.Mesh(clawGeo, jawMat);
  rClaw.position.set(0, -0.62 * s, 0.04 * s);
  rightArm.add(rClaw);
  rightArm.rotation.x = -Math.PI * 0.34;
  body.add(rightArm);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    telegraphRing,
    materials: [skinMat, armorMat, accentMat, jawMat],
  };
}

/**
 * Composite 4–9 part procedural 3D models for all 8 Killbox Traps pivoted at bottom-center (y = 0).
 */
export function buildTrapRig(trapId: TrapId): TrapRig {
  const spec = WORLD_TRAPS_CONFIG[trapId];
  const root = new THREE.Group();

  const baseMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: 0.72,
    metalness: 0.35,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.28,
    metalness: 0.85,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accent,
    emissive: new THREE.Color(spec.accent),
    emissiveIntensity: spec.emitsLight ? 0.9 : 0.35,
    roughness: 0.3,
    metalness: 0.4,
  });

  // Heavy anchor baseplate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), baseMat);
  plate.position.y = 0.05;
  plate.receiveShadow = true;
  root.add(plate);

  let animatedPart: THREE.Object3D | undefined;
  let beaconLight: THREE.Mesh | undefined;

  if (trapId === 'reinforced_spikes') {
    const spikeGeo = new THREE.ConeGeometry(0.08, 0.56, 5);
    const offsets = [
      [-0.26, -0.26],
      [0.26, -0.26],
      [-0.26, 0.26],
      [0.26, 0.26],
      [0, 0],
    ];
    for (const [ox, oz] of offsets) {
      const spike = new THREE.Mesh(spikeGeo, metalMat);
      spike.position.set(ox, 0.36, oz);
      spike.castShadow = true;
      root.add(spike);
    }
  } else if (trapId === 'shock_wire') {
    for (const ox of [-0.38, 0.38]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8), metalMat);
      post.position.set(ox, 0.48, 0);
      root.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), accentMat);
      cap.position.set(ox, 0.92, 0);
      root.add(cap);
    }
    for (const wy of [0.35, 0.6, 0.82]) {
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.78, 6), accentMat);
      wire.rotation.z = Math.PI / 2;
      wire.position.y = wy;
      root.add(wire);
    }
    beaconLight = root.children[root.children.length - 1] as THREE.Mesh;
  } else if (trapId === 'blade_spinner') {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12), baseMat);
    hub.position.y = 0.28;
    root.add(hub);
    const rotor = new THREE.Group();
    rotor.position.y = 0.42;
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.14), metalMat);
      blade.rotation.y = (i * Math.PI) / 3;
      rotor.add(blade);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 10), accentMat);
    rotor.add(core);
    root.add(rotor);
    animatedPart = rotor;
  } else if (trapId === 'proximity_mine') {
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 14), baseMat);
    casing.position.y = 0.14;
    root.add(casing);
    const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), accentMat);
    sensor.position.y = 0.23;
    root.add(sensor);
    beaconLight = sensor;
  } else if (trapId === 'piston_launcher') {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), baseMat);
    housing.position.y = 0.2;
    root.add(housing);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.1, 0.84), accentMat);
    pad.position.y = 0.36;
    root.add(pad);
    animatedPart = pad;
  } else if (trapId === 'flame_jet') {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.56, 12), baseMat);
    tank.position.set(0, 0.36, -0.15);
    root.add(tank);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.52, 10), metalMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.55, 0.18);
    root.add(nozzle);
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), accentMat);
    pilot.position.set(0, 0.55, 0.45);
    root.add(pilot);
    beaconLight = pilot;
  } else if (trapId === 'acoustic_decoy') {
    const speaker = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.5, 12), baseMat);
    speaker.position.y = 0.34;
    root.add(speaker);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 20), accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.52;
    root.add(ring);
    animatedPart = ring;
  } else if (trapId === 'auto_turret_9mm') {
    const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, 0.65, 8), baseMat);
    tripod.position.y = 0.38;
    root.add(tripod);

    const head = new THREE.Group();
    head.position.y = 0.78;
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.52), metalMat);
    head.add(receiver);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.55, 8), baseMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.42);
    head.add(barrel);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.12), accentMat);
    optic.position.set(0, 0.16, 0.1);
    head.add(optic);
    root.add(head);
    animatedPart = head;
    beaconLight = optic;
  }

  return { root, animatedPart, beaconLight };
}

/**
 * True First-Person Manny Arms + Composite Procedural Weapons Viewmodel
 * Mounted to camera with procedural sway, walk bob, ADS alignment, melee arc, and recoil.
 */
export function buildMannyViewmodelRig(): MannyViewmodelRig {
  const root = new THREE.Group();
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.28, -0.26, -0.48);
  root.add(weaponPivot);

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: '#242c38',
    roughness: 0.78,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#d4a373',
    roughness: 0.65,
    metalness: 0.05,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: '#171b22',
    roughness: 0.55,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.2,
    metalness: 0.92,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#1e242d',
    roughness: 0.36,
    metalness: 0.82,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: '#7c4e2d',
    roughness: 0.75,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: new THREE.Color('#f59e0b'),
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.45,
  });
  const reticleMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
  });

  // 1. Manny Right Forearm + Armored Tactical Glove (Trigger Hand)
  const rightArm = new THREE.Group();
  const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.46), sleeveMat);
  rForearm.position.set(0.06, -0.09, 0.26);
  rForearm.rotation.set(0.15, -0.1, 0);
  rightArm.add(rForearm);

  const rArmorPad = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.035, 0.24), darkMetalMat);
  rArmorPad.position.set(0.06, -0.032, 0.24);
  rArmorPad.rotation.set(0.15, -0.1, 0);
  rightArm.add(rArmorPad);

  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.105, 0.13), gloveMat);
  rGlove.position.set(0.01, -0.04, 0.02);
  rightArm.add(rGlove);

  const rFingers = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.055), skinMat);
  rFingers.position.set(0.005, -0.04, -0.055);
  rightArm.add(rFingers);
  weaponPivot.add(rightArm);

  // 2. Manny Left Support Forearm + Glove + Tactical Wrist Watch (grips handguard / supports pistol)
  const leftArm = new THREE.Group();
  const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.48), sleeveMat);
  lForearm.position.set(-0.26, -0.13, 0.06);
  lForearm.rotation.set(0.22, 0.44, -0.12);
  leftArm.add(lForearm);

  // Glowing Tactical Wrist Watch on left wrist
  const watchBand = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.114, 0.035), gloveMat);
  watchBand.position.set(-0.15, -0.075, -0.14);
  watchBand.rotation.set(0.22, 0.44, -0.12);
  leftArm.add(watchBand);
  const watchFace = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.02, 0.04), accentMat);
  watchFace.position.set(-0.14, -0.018, -0.14);
  watchFace.rotation.set(0.22, 0.44, -0.12);
  leftArm.add(watchFace);

  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.1, 0.13), gloveMat);
  lGlove.position.set(-0.04, -0.025, -0.25);
  lGlove.rotation.set(0.1, 0.25, 0);
  leftArm.add(lGlove);

  const lThumb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.07), skinMat);
  lThumb.position.set(-0.025, 0.025, -0.27);
  leftArm.add(lThumb);
  weaponPivot.add(leftArm);

  const weapons: Record<string, THREE.Group> = {};

  // 1. Katana (hilt, golden tsuba guard, and fuller blade aligned in Manny's grip)
  const katana = new THREE.Group();
  katana.rotation.x = -Math.PI / 4.2;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.24, 8), gloveMat);
  hilt.position.set(0, 0.02, 0);
  katana.add(hilt);
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.018, 14), accentMat);
  guard.position.set(0, 0.145, 0);
  katana.add(guard);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.74, 0.044), steelMat);
  blade.position.set(0, 0.52, 0);
  katana.add(blade);
  weapons.katana = katana;

  // 2. Combat Knife
  const knife = new THREE.Group();
  knife.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.14, 8), gloveMat));
  const kBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.28, 0.038), steelMat);
  kBlade.position.set(0, 0.16, -0.1);
  kBlade.rotation.x = -0.6;
  knife.add(kBlade);
  weapons.combat_knife = knife;

  // 3. Tactical Hatchet
  const hatchet = new THREE.Group();
  const hShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 8), woodMat);
  hShaft.position.set(0, 0.12, -0.08);
  hShaft.rotation.x = -0.35;
  hatchet.add(hShaft);
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.19), darkMetalMat);
  axeHead.position.set(0, 0.28, -0.18);
  hatchet.add(axeHead);
  const axeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.15, 0.042), steelMat);
  axeEdge.position.set(0, 0.28, -0.28);
  hatchet.add(axeEdge);
  weapons.hatchet = hatchet;

  // 4. Demolition Sledgehammer
  const sledge = new THREE.Group();
  const sShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.62, 8), woodMat);
  sShaft.position.set(0, 0.18, -0.14);
  sShaft.rotation.x = -0.45;
  sledge.add(sShaft);
  const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.28), darkMetalMat);
  sHead.position.set(0, 0.42, -0.28);
  sledge.add(sHead);
  weapons.sledgehammer = sledge;

  // 5. Riot Baton
  const baton = new THREE.Group();
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.52, 10), darkMetalMat);
  bShaft.position.set(0, 0.2, -0.14);
  bShaft.rotation.x = -0.5;
  baton.add(bShaft);
  const bTip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 10), accentMat);
  bTip.position.set(0, 0.38, -0.26);
  bTip.rotation.x = -0.5;
  baton.add(bTip);
  weapons.riot_baton = baton;

  // 6. Carbine 5.56mm (Detailed tactical rifle: receiver, quad-rail handguard, barrel + flash hider, holo optic + red dot, curved mag, stock, laser PEQ box)
  const carbine = new THREE.Group();
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.105, 0.32), darkMetalMat);
  receiver.position.set(0, 0.05, -0.08);
  carbine.add(receiver);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.28), gloveMat);
  handguard.position.set(0, 0.055, -0.34);
  carbine.add(handguard);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.54), steelMat);
  topRail.position.set(0, 0.108, -0.2);
  carbine.add(topRail);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.38, 10), steelMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.062, -0.48);
  carbine.add(barrel);
  const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 10), darkMetalMat);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.062, -0.66);
  carbine.add(suppressor);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.11, 0.22), gloveMat);
  stock.position.set(0, 0.035, 0.16);
  carbine.add(stock);
  const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.12, 0.065), gloveMat);
  pistolGrip.position.set(0, -0.03, 0.01);
  pistolGrip.rotation.x = 0.26;
  carbine.add(pistolGrip);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.18, 0.075), darkMetalMat);
  mag.position.set(0, -0.06, -0.16);
  mag.rotation.x = 0.22;
  carbine.add(mag);
  // Holographic sight housing + glowing red reticle dot
  const opticFrame = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.058, 0.095), darkMetalMat);
  opticFrame.position.set(0, 0.142, -0.1);
  carbine.add(opticFrame);
  const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), reticleMat);
  redDot.position.set(0, 0.145, -0.1);
  carbine.add(redDot);
  // Side tactical laser module
  const peqBox = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.09), accentMat);
  peqBox.position.set(0.045, 0.06, -0.38);
  carbine.add(peqBox);
  weapons.carbine = carbine;

  // 7. Pistol 9mm (Two-tone machined steel slide, polymer frame, under-barrel flashlight, glowing tritium sights)
  const pistol = new THREE.Group();
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.25), darkMetalMat);
  pFrame.position.set(0, 0.035, -0.11);
  pistol.add(pFrame);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.26), steelMat);
  slide.position.set(0, 0.075, -0.11);
  pistol.add(slide);
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.08, 10), darkMetalMat);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.075, -0.26);
  pistol.add(pBarrel);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.075), gloveMat);
  grip.position.set(0, -0.02, -0.01);
  grip.rotation.x = 0.22;
  pistol.add(grip);
  const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.08, 10), accentMat);
  tacLight.rotation.x = Math.PI / 2;
  tacLight.position.set(0, 0.015, -0.2);
  pistol.add(tacLight);
  const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.014), reticleMat);
  frontSight.position.set(0, 0.108, -0.22);
  pistol.add(frontSight);
  weapons.pistol_9mm = pistol;

  // 8. Pump Shotgun 12G (Heavy receiver, dual barrels/tube, ribbed wood pump forend, side shell rack)
  const shotgun = new THREE.Group();
  const sgBody = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.098, 0.34), darkMetalMat);
  sgBody.position.set(0, 0.045, -0.1);
  shotgun.add(sgBody);
  const sgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.48, 10), steelMat);
  sgBarrel.rotation.x = Math.PI / 2;
  sgBarrel.position.set(0, 0.075, -0.46);
  shotgun.add(sgBarrel);
  const sgTube = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.42, 10), darkMetalMat);
  sgTube.rotation.x = Math.PI / 2;
  sgTube.position.set(0, 0.032, -0.43);
  shotgun.add(sgTube);
  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.068, 0.19), woodMat);
  pump.position.set(0, 0.032, -0.36);
  shotgun.add(pump);
  const sgStock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.11, 0.22), woodMat);
  sgStock.position.set(0, 0.02, 0.14);
  shotgun.add(sgStock);
  weapons.pump_shotgun = shotgun;

  // 9. Compound Bow
  const bow = new THREE.Group();
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.06), darkMetalMat);
  riser.position.set(-0.08, 0.08, -0.24);
  bow.add(riser);
  const topLimb = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.04), accentMat);
  topLimb.position.set(-0.08, 0.34, -0.18);
  topLimb.rotation.x = 0.4;
  bow.add(topLimb);
  const botLimb = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.04), accentMat);
  botLimb.position.set(-0.08, -0.18, -0.18);
  botLimb.rotation.x = -0.4;
  bow.add(botLimb);
  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6), steelMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(-0.04, 0.08, -0.26);
  bow.add(arrow);
  weapons.compound_bow = bow;

  // 10. DMR Sniper (Long marksman rifle + illuminated telescopic scope)
  const dmr = carbine.clone();
  dmr.scale.set(0.96, 1.02, 1.28);
  const sniperScope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.24, 12), darkMetalMat);
  sniperScope.rotation.x = Math.PI / 2;
  sniperScope.position.set(0, 0.165, -0.12);
  dmr.add(sniperScope);
  weapons.dmr_sniper = dmr;

  // 11. Block / Trap / Stim hand tool
  const blockTool = new THREE.Group();
  const heldBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: '#787c82', roughness: 0.72, metalness: 0.2 }),
  );
  heldBlock.position.set(0, 0.04, -0.16);
  blockTool.add(heldBlock);
  weapons.block_tool = blockTool;

  for (const [key, grp] of Object.entries(weapons)) {
    grp.visible = key === 'carbine';
    weaponPivot.add(grp);
  }

  // Muzzle flash star + dynamic point light
  const muzzleFlash = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.94 }),
  );
  muzzleFlash.position.set(0, 0.065, -0.74);
  muzzleFlash.visible = false;
  weaponPivot.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight('#fb923c', 0, 11, 1.8);
  muzzleLight.position.set(0, 0.08, -0.76);
  weaponPivot.add(muzzleLight);

  return { root, weaponPivot, leftArm, rightArm, muzzleFlash, muzzleLight, weapons };
}
