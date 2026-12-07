import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VoxelWorld,
  buildGreedyChunkMesh,
  sampleBiomeAt,
} from './voxelEngine';
import {
  activateUnleashedFury,
  computeMeleeHitDamage,
  computeSkillModifiers,
  createCombatFuryState,
  getMeleeWeapon,
  requestDodge,
  requestMeleeAttack,
  requestParry,
  resolveIncomingAttack,
  tickCombatFury,
} from './combatSystem';
import {
  applyNoiseToDirector,
  calculateBaseHeat,
  calculateConcurrentCap,
  calculateVoxelTileCost,
  calculateWaveBudget,
  createAIDirectorState,
  requestAttackToken,
  releaseAttackToken,
  stepMenaceGauge,
  tickAIDirector,
} from './aiDirector';
import {
  addItemToInventory,
  countItem,
  craftRecipe,
  createStarterInventory,
  rollLootRarity,
  swapOrMergeSlots,
} from './inventorySystem';

test('Greedy Meshing merges coplanar faces and reduces quad count drastically', () => {
  const world = new VoxelWorld(1337);
  const chunk = world.generateChunk(0, 0);
  const mesh = buildGreedyChunkMesh(world, chunk);

  assert.ok(mesh.quadCount > 0, 'chunk should produce visible quads');
  assert.ok(
    mesh.quadCount < mesh.naiveFaceCount * 0.45,
    `Greedy meshing should merge coplanar faces (quads=${mesh.quadCount}, naive=${mesh.naiveFaceCount})`,
  );
  assert.equal(mesh.indices.length, mesh.quadCount * 6);
});

test('Voxel block damage, mining, placement, and delta serialization round-trip', () => {
  const world = new VoxelWorld(1337);
  world.generateChunk(0, 0);

  // Place reinforced concrete (400 HP)
  assert.equal(world.setBlock(3, 12, 3, 5), true);
  assert.equal(world.getBlock(3, 12, 3), 5);

  const hit1 = world.damageBlock(3, 12, 3, 150, 1.0);
  assert.equal(hit1.destroyed, false);
  assert.equal(hit1.remainingHp, 250);

  const hit2 = world.damageBlock(3, 12, 3, 260, 1.0);
  assert.equal(hit2.destroyed, true);
  assert.equal(world.getBlock(3, 12, 3), 0);
  assert.equal(hit2.droppedItem, 'concrete_block');

  const deltas = world.serializeDeltas();
  assert.ok(deltas.some((d) => d.x === 3 && d.y === 12 && d.z === 3 && d.block === 0));

  const world2 = new VoxelWorld(1337);
  world2.generateChunk(0, 0);
  world2.setBlock(3, 12, 3, 5, false);
  world2.applyDeltas(deltas);
  assert.equal(world2.getBlock(3, 12, 3), 0);
});

test('Biome generator keeps spawn in Pinewood and produces multiple distinct biomes across the world', () => {
  assert.equal(sampleBiomeAt(0, 0, 1337).biome, 'pinewood');
  const found = new Set<string>();
  for (let x = -120; x <= 120; x += 24) {
    for (let z = -120; z <= 120; z += 24) {
      found.add(sampleBiomeAt(x, z, 1337).biome);
    }
  }
  assert.ok(found.size >= 4, `Expected >=4 biomes across world, got ${[...found].join(',')}`);
});

test('Combat Fury Hit Timing transitions Anticipation -> Active -> Recovery -> Buffered Combo', () => {
  const state = createCombatFuryState();
  const mods = computeSkillModifiers(new Set(['flow_buffer', 'keen_timing', 'riposte_fury']));
  assert.equal(mods.comboBufferMs, 260);
  assert.equal(mods.perfectParryWindowMs, 210);

  const req = requestMeleeAttack(state, 'katana', 100, mods);
  assert.equal(req.started, true);
  assert.equal(state.phase, 'anticipation');

  // Advance past katana 167ms anticipation
  const t1 = tickCombatFury(state, 0.17, 100, mods);
  assert.equal(t1.enteredActiveFrame, true);
  assert.equal(state.phase, 'active');

  // Buffer combo 2 during active window
  const buf = requestMeleeAttack(state, 'katana', 100, mods);
  assert.equal(buf.buffered, true);

  // Advance through active (83ms) and recovery (217ms)
  tickCombatFury(state, 0.09, 100, mods);
  assert.equal(state.phase, 'recovery');
  const t3 = tickCombatFury(state, 0.23, 100, mods);
  assert.equal(state.phase, 'anticipation');
  assert.equal(state.comboStep, 2);
  assert.ok(t3.bufferedStaminaSpent > 0);
});

test('Perfect Parry negates damage, staggers attacker, lowers Menace by -6, and primes Riposte Fury', () => {
  const state = createCombatFuryState();
  const mods = computeSkillModifiers(new Set(['riposte_fury']));
  assert.equal(requestParry(state, 'katana', mods), true);

  const res = resolveIncomingAttack(state, 35, 'katana', mods);
  assert.equal(res.outcome, 'perfect_parry');
  assert.equal(res.damageTaken, 0);
  assert.equal(res.attackerStaggered, true);
  assert.equal(res.menaceDelta, -6);
  assert.ok(state.riposteReadyTimerMs > 0);

  // Next melee strike deals guaranteed 2.0x Riposte crit and applies Hitstop
  const hit = computeMeleeHitDamage(state, getMeleeWeapon('katana'), mods, false, false, false);
  assert.equal(hit.isCrit, true);
  assert.equal(hit.hpDamage, 84);
  assert.ok(state.hitstopRemainingMs >= 45);
});

test('Dodge grants i-frames and Unleashed Fury activates at 100 meter', () => {
  const state = createCombatFuryState();
  const mods = computeSkillModifiers(new Set(['phantom_dodge']));
  const dodge = requestDodge(state, 100, mods);
  assert.equal(dodge.dodged, true);
  assert.equal(state.dodgeIFramesRemainingMs, 280);

  const res = resolveIncomingAttack(state, 40, 'katana', mods);
  assert.equal(res.outcome, 'perfect_dodge');
  assert.equal(res.damageTaken, 0);

  state.furyMeter = 100;
  assert.equal(activateUnleashedFury(state), true);
  assert.equal(state.unleashedFuryRemainingMs, 10_000);
});

test('Menace Gauge, AI Director 4-phase loop, Blood Moon wave budget, Base Heat, and Token Slots', () => {
  const dir = createAIDirectorState();
  assert.equal(dir.state, 'BuildUp');

  // Wave 1 vs Wave 5 Blood Moon budget
  const b1 = calculateWaveBudget(1, 1, false);
  const b5Normal = calculateWaveBudget(5, 1, false);
  const b5Blood = calculateWaveBudget(5, 1, true);
  assert.ok(b1 > 130);
  assert.equal(b5Blood, Math.round(b5Normal * 1.45));
  assert.equal(calculateConcurrentCap(10, 'LOW'), 14);
  assert.equal(calculateConcurrentCap(10, 'HIGH'), 26);

  // Base Heat formula
  const heat = calculateBaseHeat({
    generators: 2,
    activeForges: 1,
    firingTurrets: 2,
    explosionsPerMin: 1,
  });
  assert.equal(heat, 2 * 12 + 1 * 8 + 2 * 15 + 1 * 10);

  // 3D Voxel A* TileCost: Stalker strongly avoids visible traps & light zones; Breaker chews reinforced concrete much cheaper than Walker
  const walkerWall = calculateVoxelTileCost({
    walkCost: 1,
    blockHp: 400,
    archetype: 'walker',
    hasVisibleTrap: false,
    inLightZone: false,
  });
  const breakerWall = calculateVoxelTileCost({
    walkCost: 1,
    blockHp: 400,
    archetype: 'breaker',
    hasVisibleTrap: false,
    inLightZone: false,
  });
  assert.ok(breakerWall < walkerWall / 4, 'Breaker must path through reinforced blocks far more cheaply than Walker');

  const stalkerTrap = calculateVoxelTileCost({
    walkCost: 1,
    blockHp: 0,
    archetype: 'stalker',
    hasVisibleTrap: true,
    inLightZone: true,
  });
  assert.ok(stalkerTrap >= 75, 'Stalker should incur high trap + light penalty');

  // Menace increases with proximity + LOS and triggers Peak at >= 80
  const mUp = stepMenaceGauge(75, {
    dt: 1.0,
    enemies: [{ id: 'e1', archetype: 'stalker', distance: 6, hasLineOfSight: true }],
    playerHpRatio: 0.3, // triggers 1.35x vulnerability
    playerAmmoRatio: 0.5,
    timeSinceCombatSec: 0,
    isStealthInShelter: false,
    biomeNightMenaceBonus: 1.5,
    baseHeat: 60,
  });
  assert.ok(mUp > 80);

  applyNoiseToDirector(dir, 60, 1.25);
  dir.menace = 82;
  const tick1 = tickAIDirector(
    dir,
    {
      dt: 0.25,
      enemies: [],
      playerHpRatio: 0.9,
      playerAmmoRatio: 0.9,
      timeSinceCombatSec: 0,
      isStealthInShelter: false,
      biomeNightMenaceBonus: 0,
      baseHeat: 0,
    },
    3,
  );
  assert.equal(dir.state, 'Peak');
  assert.equal(tick1.phaseChanged, true);

  // Token slot limits: max 2 direct attackers outside Blood Moon
  assert.equal(requestAttackToken(dir, 'z1', 'direct'), true);
  assert.equal(requestAttackToken(dir, 'z2', 'direct'), true);
  assert.equal(requestAttackToken(dir, 'z3', 'direct'), false);
  releaseAttackToken(dir, 'z1');
  assert.equal(requestAttackToken(dir, 'z3', 'direct'), true);
});

test('Inventory swap/merge, crafting with Efficient Crafter discount, and loot rarity scaling', () => {
  const inv = createStarterInventory();
  const startIron = countItem(inv, 'iron_scrap');
  assert.ok(startIron >= 10);

  // Craft Reinforced Concrete (4 stone + 2 iron -> 4 concrete)
  const res = craftRecipe(inv, 'craft_reinforced_voxel', 1.0);
  assert.equal(res.crafted, true);
  assert.equal(countItem(inv, 'iron_scrap'), startIron - 2);

  // Merge stack test
  inv.grid[20] = { itemId: 'iron_scrap', qty: 5 };
  inv.grid[21] = { itemId: 'iron_scrap', qty: 7 };
  swapOrMergeSlots(inv, { area: 'grid', index: 20 }, { area: 'grid', index: 21 });
  assert.equal(inv.grid[20], null);
  assert.equal(inv.grid[21]?.qty, 12);

  // Add item stacks cleanly
  addItemToInventory(inv, 'ammo_pack', 20);
  assert.equal(countItem(inv, 'ammo_pack'), 110);

  // Blood moon boss never drops Common or Uncommon
  for (let i = 0; i < 20; i++) {
    const r = rollLootRarity('blood_moon_boss', 0.18, 0.3, () => i / 20);
    assert.ok(r === 'Rare' || r === 'Epic' || r === 'Legendary');
  }

  // Starter loadout begins with 5.56mm Carbine in slot 1 (index 0) and 9mm Pistol in slot 2 (index 1)
  assert.equal(inv.hotbar[0]?.itemId, 'carbine');
  assert.equal(inv.hotbar[1]?.itemId, 'pistol_9mm');
});

test('5-Chapter Campaign (Operation Red Dawn) progresses through all 5 chapters to Campaign Victory', async () => {
  const {
    CAMPAIGN_CHAPTERS,
    createCampaignState,
    evaluateCampaignProgress,
    getCurrentChapter,
  } = await import('./campaignSystem');

  const camp = createCampaignState();
  assert.equal(CAMPAIGN_CHAPTERS.length, 5);
  assert.equal(getCurrentChapter(camp).code, 'CH 01');

  // Complete Chapter 1 (2 kills + Gas Station inspection)
  const r1 = evaluateCampaignProgress(camp, 2, 'gas_station', false);
  assert.equal(r1.advanced, true);
  assert.equal(getCurrentChapter(camp).code, 'CH 02');
  assert.equal(r1.unlockedNote?.id, 'note_gas_station');

  // Complete Chapter 2 (5 kills + Police Outpost inspection)
  const r2 = evaluateCampaignProgress(camp, 5, 'police_outpost', false);
  assert.equal(r2.advanced, true);
  assert.equal(camp.hasKeycard, true);
  assert.equal(getCurrentChapter(camp).code, 'CH 03');

  // Complete Chapter 3 (8 kills + Quarantine Clinic inspection -> triggers Blood Moon Boss)
  const r3 = evaluateCampaignProgress(camp, 8, 'quarantine_clinic', false);
  assert.equal(r3.advanced, true);
  assert.equal(camp.hasSerum, true);
  assert.equal(r3.triggerBloodMoonBoss, true);
  assert.equal(getCurrentChapter(camp).code, 'CH 04');

  // Complete Chapter 4 (10 kills + Defeat Apex Colossus boss)
  const r4 = evaluateCampaignProgress(camp, 10, undefined, true);
  assert.equal(r4.advanced, true);
  assert.equal(getCurrentChapter(camp).code, 'CH 05');

  // Complete Chapter 5 (Supply Drop extraction) -> Campaign Victory!
  const r5 = evaluateCampaignProgress(camp, 12, 'supply_drop', false);
  assert.equal(r5.campaignVictory, true);
  assert.equal(camp.completed, true);
});

test('Zombie Anatomy resolves Headshot, Crawler leg crippling, Arm attack-cancel, Mini-Boss zones, and 3-Phase Apex Colossus', async () => {
  const { resolveAnatomyHit, evaluateColossusPhase } = await import('./zombie_anatomy');

  // Headshot 2.2x + cancels attack
  const head = resolveAnatomyHit('walker', 0.9, true, false, 30, 80);
  assert.equal(head.zone, 'head');
  assert.equal(head.damageMult, 2.2);
  assert.equal(head.cancelsAttack, true);

  // Leg shot >= 25% maxHp triggers Crawler on Walker/Sprinter/Stalker, but not Breaker
  const legCrawl = resolveAnatomyHit('sprinter', 0.2, true, false, 25, 65);
  assert.equal(legCrawl.zone, 'leg');
  assert.equal(legCrawl.triggersCrawler, true);
  const legBreaker = resolveAnatomyHit('breaker', 0.2, true, false, 100, 280);
  assert.equal(legBreaker.triggersCrawler, false);

  // Arm shot cancels attack
  const arm = resolveAnatomyHit('walker', 0.65, true, true, 15, 80);
  assert.equal(arm.zone, 'arm');
  assert.equal(arm.cancelsAttack, true);

  // Story Mini-Bosses: The Warden shield & The Hazmat Foreman dorsal tank
  const shield = resolveAnatomyHit('the_warden', 0.6, true, false, 40, 260);
  assert.equal(shield.zone, 'shield');
  assert.equal(shield.damageMult, 0.15);

  const tank = resolveAnatomyHit('the_hazmat_foreman', 0.65, false, false, 40, 240);
  assert.equal(tank.zone, 'dorsal_tank');
  assert.equal(tank.triggersTankExplosion, true);
  assert.equal(tank.damageMult, 2.5);

  // 3-Phase Apex Colossus
  assert.equal(evaluateColossusPhase(0.9).phase, 1);
  const p2 = evaluateColossusPhase(0.55);
  assert.equal(p2.phase, 2);
  assert.equal(p2.summonsSprinters, true);
  assert.equal(p2.coreExposed, false);
  const p3 = evaluateColossusPhase(0.25);
  assert.equal(p3.phase, 3);
  assert.equal(p3.coreExposed, true);
});

test('HorrorSurvivalSystem drains/flickers/dead-locks battery, recharges when off, scales sanity & tracks keycards', async () => {
  const { HorrorSurvivalSystem } = await import('./horror_systems');
  const h = new HorrorSurvivalSystem();
  assert.equal(h.state.flashlightOn, true);
  assert.equal(h.state.battery, 100);

  // Drain below 25% -> flickers
  h.state.battery = 20;
  h.update(0.1, 20, 1.0, false, 50);
  assert.ok(h.state.flickerIntensity < 1);

  // Drain to 0 -> dead-lock prevents turning back on until >= 15%
  h.state.battery = 0.05;
  h.update(0.5, 20, 1.0, true, 50);
  assert.equal(h.state.battery, 0);
  assert.equal(h.state.batteryDeadLock, true);
  assert.equal(h.toggleFlashlight(), false);

  // Passive recharge when off unlocks dead-lock at 15%
  for (let i = 0; i < 20; i++) h.update(1.0, 20, 1.0, false, 50);
  assert.equal(h.state.batteryDeadLock, false);
  assert.equal(h.toggleFlashlight(), true);

  // Stalker proximity + darkness drains sanity and raises dread vignette
  h.state.flashlightOn = false;
  const startSanity = h.state.sanity;
  h.update(2.0, 80, 0.5, true, 6);
  assert.ok(h.state.sanity < startSanity);
  assert.ok(h.state.vignetteAlpha > 0.2);

  // Keycards
  h.addKey('clinic_keycard');
  assert.equal(h.hasKey('clinic_keycard'), true);
});

test('QuestManager tracks 5-Act objectives, advances Act 1 -> Act 2, unlocks Notes/Bestiary, and serializes', async () => {
  const { QuestManager } = await import('./quests');
  const qm = new QuestManager();
  let completedActId: string | null = null;
  let startedActId: string | null = null;
  qm.onActCompleted = (act) => { completedActId = act.id; };
  qm.onActStarted = (act) => { startedActId = act.id; };

  assert.equal(qm.state.currentActId, 'act_1');
  qm.recordEvent('pickup_or_equip', 'flashlight_and_melee', 1, 'en');
  qm.recordEvent('read_note', 'note_watchtower_01', 1, 'en');
  qm.recordEvent('place_blocks', 'any_solid', 12, 'en');
  qm.recordEvent('reach_poi_and_activate', 'gas_station', 1, 'en');

  assert.equal(completedActId, 'act_1');
  assert.equal(startedActId, 'act_2');
  assert.equal(qm.state.currentActId, 'act_2');

  qm.unlockNote('note_police_02');
  qm.unlockBestiary('stalker');
  const snap = qm.serialize();
  const qm2 = new QuestManager();
  qm2.hydrate(snap);
  assert.equal(qm2.state.currentActId, 'act_2');
  assert.ok(qm2.state.discoveredNotes.includes('note_police_02'));
  assert.ok(qm2.state.discoveredBestiary.includes('stalker'));
});

test('DialogueManager pauses/resumes live radio around combat, throttles barks, and runs branching trees with effects', async () => {
  const { DialogueManager } = await import('./dialogue');
  const dm = new DialogueManager();
  dm.setLanguage('en');

  // Radio pauses during heavy combat and injects resumeLine when calm
  dm.playRadio('radio_act1_wakeup');
  assert.ok(dm.subtitle !== null);
  dm.update(0.5, true); // combat starts -> radioPaused
  dm.update(5.0, true); // current subtitle expires while still in combat
  assert.equal(dm.subtitle, null);
  dm.update(0.2, false); // calm returns -> resumeLine fires!
  const resumedSub = dm.subtitle as { text: string } | null;
  assert.ok(resumedSub !== null);
  assert.ok(resumedSub.text.includes('saying'));

  // Bark anti-spam cooldown
  dm.subtitle = null;
  dm.triggerBark('perfect_parry', 14);
  const firstBark = (dm.subtitle as { text: string } | null)?.text;
  assert.ok(firstBark);
  dm.subtitle = null;
  dm.triggerBark('perfect_parry', 14);
  assert.equal(dm.subtitle, null, 'Second bark within cooldown should be throttled');

  // Interactive branching tree + effect callback
  let grantedQuest: string | null = null;
  dm.onEffect = (eff) => {
    if (typeof eff.grantQuest === 'string') grantedQuest = eff.grantQuest;
  };
  dm.startDialogueTree('tariq_camp_talk');
  assert.ok(dm.interactive !== null);
  dm.chooseOption(1); // Side contract option
  assert.equal(grantedQuest, 'side_killbox_engineer');
  dm.chooseOption(0); // Close node
  assert.equal(dm.interactive, null);
});

test('CinematicDirector plays real-time sequence, blends smoothly, respects Hold-to-Skip, and triggers Finisher Cam', async () => {
  const THREE = await import('three');
  const { CinematicDirector } = await import('./cinematics');

  const dir = new CinematicDirector();
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 200);
  const eye = new THREE.Vector3(0, 12, 4);

  let completed = false;
  assert.equal(dir.play('cold_open_intro', 'en', undefined, () => { completed = true; }), true);
  assert.equal(dir.state.active, true);
  assert.equal(dir.state.playerInvulnerable, true);

  // Tick midway
  const stillPlaying = dir.update(1.5, cam, eye, 0, 0, 75, false);
  assert.equal(stillPlaying, true);
  assert.ok(dir.state.letterboxPct > 0);

  // Hold Space for 0.9s -> skips sequence cleanly and fires onComplete
  const afterSkip = dir.update(0.9, cam, eye, 0, 0, 75, true);
  assert.equal(afterSkip, false);
  assert.equal(dir.state.active, false);
  assert.equal(completed, true);
  assert.equal(cam.fov, 75);

  // Dynamic Finisher micro-cam pulse
  dir.triggerFinisherCam(new THREE.Vector3(0, 12, 0), 0.75);
  dir.update(0.25, cam, eye, 0, 0, 75, false);
  assert.ok(cam.fov < 75, 'Finisher cam should narrow FOV dynamically');
});


