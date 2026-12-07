import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIOMES,
  BLOCK_DEFINITIONS,
  BiomeId,
  BlockType,
  DirectorState,
  ENEMY_ARCHETYPES,
  EnemyArchetypeId,
  FIREARM_WEAPONS,
  MELEE_WEAPONS,
  POIS,
  QualityPreset,
} from '../data/gameBalanceConfig';
import { TrapId, WORLD_TRAPS_CONFIG } from '../data/worldTrapsConfig';
import {
  AIDirectorState,
  applyDamageToMenace,
  applyMenaceDelta,
  applyNoiseToDirector,
  calculateBaseHeat,
  calculateConcurrentCap,
  createAIDirectorState,
  pickArchetypeForWave,
  releaseAttackToken,
  requestAttackToken,
  tickAIDirector,
} from './aiDirector';
import {
  CombatFuryState,
  CombatModifiers,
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
  ITEM_CATALOG,
  InventoryState,
  addItemToInventory,
  consumeItem,
  countItem,
  createStarterInventory,
  expandGridTo32,
  generateLootFromSource,
  getRarityDamageMult,
} from './inventorySystem';
import {
  MannyViewmodelRig,
  TrapRig,
  ZombieRig,
  buildMannyViewmodelRig,
  buildTrapRig,
  buildZombieRig,
} from './meshBuilders';
import {
  CAMPAIGN_CHAPTERS,
  CampaignChapter,
  CampaignState,
  CharacterDialogue,
  HORROR_LORE_NOTES,
  HorrorLoreNote,
  createCampaignState,
  evaluateCampaignProgress,
  getCurrentChapter,
} from './campaignSystem';
import { createVoxelPbrMaterials } from './pbrMaterials';
import { VoxelSkyAndClouds } from './skyAndClouds';
import { soundEngine } from './soundEngine';
import {
  CHUNK_SIZE,
  VoxelDelta,
  VoxelWorld,
  buildGreedyChunkMesh,
  sampleBiomeAt,
} from './voxelEngine';
import { CinematicDirector, CinematicState, Lang } from './cinematics';
import { DialogueManager, InteractiveDialogueState, SubtitleCue } from './dialogue';
import { QuestManager, QuestProgressState } from './quests';
import { GamepadController, HorrorState, HorrorSurvivalSystem } from './horror_systems';
import { evaluateColossusPhase, resolveAnatomyHit } from './zombie_anatomy';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  furyMeter: number;
  unleashedFurySec: number;
  deadeyeSec: number;
  parryActive: boolean;
  riposteReady: boolean;
  comboStep: number;
  meleePhase: string;
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  isReloading: boolean;
  isAds: boolean;
  isCrouching: boolean;
  menace: number;
  directorState: DirectorState;
  wave: number;
  isBloodMoon: boolean;
  activeEnemies: number;
  kills: number;
  score: number;
  bestScore: number;
  xp: number;
  level: number;
  skillPoints: number;
  biome: BiomeId;
  biomeName: string;
  timeOfDayHours: number;
  baseHeat: number;
  powerUsedW: number;
  powerCapacityW: number;
  fps: number;
  activeHotbarIndex: number;
  hotbar: InventoryState['hotbar'];
  grid: InventoryState['grid'];
  unlockedSkills: string[];
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  enemyBlips: Array<{ dx: number; dz: number; archetype: EnemyArchetypeId }>;
  poiBlips: Array<{ id: string; dx: number; dz: number }>;
  toast: string | null;
  damageFlash: number;
  parryFlash: number;
  hitMarker: 'none' | 'hit' | 'crit' | 'kill';
  targetBlockInfo: string | null;
  quality: QualityPreset;
  isPointerLocked: boolean;
  flashlightOn: boolean;
  mouseSensitivity: number;
  campaignChapter: CampaignChapter;
  campaignChapterIndex: number;
  campaignTotalChapters: number;
  campaignVictory: boolean;
  campaignTarget: { x: number; z: number; dist: number; label: string } | null;
  radioTransmission: { speaker: string; textAr: string; textEn: string } | null;
  activeLoreNote: HorrorLoreNote | null;
  // Next-Gen AAA Systems
  lang: Lang;
  cinematic: CinematicState;
  subtitle: SubtitleCue | null;
  interactiveDialogue: InteractiveDialogueState | null;
  horror: HorrorState;
  questActId: string;
  questActTitle: string;
  questActSummary: string;
  questObjectives: Array<{
    id: string;
    label: string;
    current: number;
    required: number;
    done: boolean;
  }>;
  completedActs: string[];
  activeSideContracts: string[];
  completedSideContracts: string[];
  discoveredNotes: string[];
  discoveredBestiary: string[];
  endingReached: string | null;
}

interface ZombieEntity {
  id: string;
  archetype: EnemyArchetypeId;
  rig: ZombieRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  staggerTimer: number;
  windupTimer: number;
  cooldownTimer: number;
  bleedTimer: number;
  bleedDps: number;
  burnTimer: number;
  hitFlashTimer: number;
  koTimer: number; // > 0 means dying topple animation
  animPhase: number;
  flankSign: number;
  isCrawler: boolean;
  bossPhase: 1 | 2 | 3;
}

interface PlacedTrap {
  id: string;
  trapId: TrapId;
  x: number;
  y: number;
  z: number;
  hp: number;
  charges: number;
  cooldown: number;
  lureRemaining: number;
  rig: TrapRig;
}

interface AcidProjectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const SAVE_STORAGE_KEY = 'voxel_fury_save_v1';
const BEST_SCORE_KEY = 'voxel_fury_best_score_v1';

// Module-scope reusable scratch objects (zero per-frame GC allocation)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();

export class VoxelFuryEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private flashlight!: THREE.SpotLight;
  private flashlightOn = true;
  private fog!: THREE.FogExp2;
  private pbr!: ReturnType<typeof createVoxelPbrMaterials>;
  private skyAndClouds!: VoxelSkyAndClouds;
  private viewmodel!: MannyViewmodelRig;
  private blockHighlight!: THREE.LineSegments;

  // Pooled particle InstancedMesh
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  // Voxel world & chunk mesh map
  private world = new VoxelWorld(1337);
  private chunkMeshes = new Map<string, THREE.Mesh>();
  private poiBeacons: THREE.Mesh[] = [];

  // Simulation state
  private phase: GamePhase = 'title';
  private quality: QualityPreset = 'AUTO';
  private frameId = 0;
  private disposed = false;
  private lastNow = 0;
  private hudEmitAccum = 0;
  private fpsSamples: number[] = [];
  private currentFps = 60;
  private titleAngle = 0.68;
  private timeOfDaySec = 460; // Starts crisp morning daylight (09:12)
  private mouseSensitivity = 1.0;
  private growlCooldown = 0;

  // 5-Chapter Story Campaign & Radio / Lore Dossier State
  private campaign: CampaignState = createCampaignState();
  private activeRadio: { speaker: string; textAr: string; textEn: string; timer: number } | null = null;
  private activeLoreNote: HorrorLoreNote | null = null;

  // Next-Gen PS5-Grade Systems (Cinematics, Dialogue, 5-Act Quests, Horror Survival, Gamepad)
  private cinematics = new CinematicDirector();
  private dialogue = new DialogueManager();
  private quests = new QuestManager();
  private horror = new HorrorSurvivalSystem();
  private gamepad = new GamepadController();
  private hasPlayedColdOpen = false;
  private seenBossReveals = new Set<string>();
  private stalkerCaptionCooldown = 0;
  private gpPrevJump = false;
  private gpPrevParry = false;
  private gpPrevInteract = false;
  private gpPrevFlashlight = false;

  // Player state
  private px = 0;
  private py = 11.1;
  private pz = 4;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private yaw = 0; // 0 looks along -Z toward Gas Station POI!
  private pitch = -0.04;
  private onGround = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private walkDist = 0;
  private footstepDist = 0;
  private slideTimer = 0;
  private isCrouching = false;
  private hp = 100;
  private maxHp = 100;
  private stamina = 100;
  private maxStamina = 100;
  private acidImmunityTimer = 0;

  // Progression & Inventory
  private inventory: InventoryState = createStarterInventory();
  private unlockedSkills = new Set<string>();
  private mods: CombatModifiers = computeSkillModifiers(this.unlockedSkills);
  private combat: CombatFuryState = createCombatFuryState();
  private director: AIDirectorState = createAIDirectorState();
  private kills = 0;
  private score = 0;
  private bestScore = 0;
  private xp = 0;
  private level = 1;
  private skillPoints = 2; // Start with 2 SP so player can immediately test Skill Tree
  private timeSinceCombat = 10;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private isAds = false;
  private recoilOffset = 0;
  private cameraTrauma = 0;
  private muzzleFlashTimer = 0;
  private damageFlash = 0;
  private parryFlash = 0;
  private hitMarker: 'none' | 'hit' | 'crit' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private toastMsg: string | null = null;
  private toastTimer = 0;
  private explosionsInMinute = 0;
  private explosionDecayTimer = 0;
  private powerCapacityW = 120; // Starting portable solar + generator rig

  // Dynamic entities
  private enemies: ZombieEntity[] = [];
  private enemySeq = 1;
  private traps: PlacedTrap[] = [];
  private trapSeq = 1;
  private acidProjectiles: AcidProjectile[] = [];
  private acidGeo = new THREE.SphereGeometry(0.2, 8, 8);
  private acidMat = new THREE.MeshStandardMaterial({
    color: '#a3e635',
    emissive: '#65a30d',
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });

  // Input state
  private keys = new Set<string>();
  private mouseLeft = false;
  private mouseRight = false;
  private isPointerLocked = false;
  private touchMoveX = 0;
  private touchMoveZ = 0;

  // Target voxel raycast info
  private targetHit: {
    bx: number;
    by: number;
    bz: number;
    nx: number;
    ny: number;
    nz: number;
    block: BlockType;
  } | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    try {
      this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0) || 0;
    } catch {
      this.bestScore = 0;
    }

    this.initThree();
    this.setupNextGenCallbacks();
    this.buildInitialChunks();
    this.spawnPoiBeacons();
    this.bindEvents();

    document.body.dataset.state = 'title';
    this.lastNow = performance.now();
    this.emitHud();
    this.tick();
  }

  private setupNextGenCallbacks(): void {
    this.dialogue.onEffect = (effect) => {
      if (typeof effect.grantQuest === 'string') {
        if (!this.quests.state.activeSideContracts.includes(effect.grantQuest)) {
          this.quests.state.activeSideContracts.push(effect.grantQuest);
        }
        this.showToast(
          this.dialogue.lang === 'ar'
            ? 'تم قبول عقد جانبي جديد! راجع السجل [J]'
            : 'Side Contract Accepted! Open Journal [J]',
        );
      }
      if (typeof effect.triggerEnding === 'string') {
        this.quests.state.endingReached = effect.triggerEnding;
        this.quests.recordEvent('dialogue_choice', 'finale_decision', 1, this.dialogue.lang);
        const endingLabel =
          effect.triggerEnding === 'ending_cure'
            ? this.dialogue.lang === 'ar'
              ? 'نهاية الفجر: تم استخراج مصل البقاء'
              : 'DAWN ENDING: Serum of Survival Extracted'
            : this.dialogue.lang === 'ar'
              ? 'نهاية التطهير: تم تدمير الملجأ صفر'
              : 'PURGE ENDING: Bunker Zero Erased';
        this.showToast(endingLabel);
        this.cinematics.play('act_finale_ending', this.dialogue.lang, undefined, () => {
          this.campaign.completed = true;
          this.phase = 'victory';
          document.body.dataset.state = 'victory';
          document.exitPointerLock?.();
          this.emitHud();
        });
      }
      this.emitHud();
    };

    this.quests.onActCompleted = (act) => {
      this.xp += act?.rewards?.xp ?? 350;
      this.skillPoints += 1;
      this.score += 500;
      soundEngine.playAlertCue('heal');
      const title = act?.title?.[this.dialogue.lang] ?? act?.title?.en ?? 'Act Complete';
      this.showToast(`${title} · +1 SP`);
    };

    this.quests.onActStarted = (act) => {
      if (act?.radioOnStart) {
        this.dialogue.playRadio(act.radioOnStart);
      }
      if (act?.introCinematic && !this.cinematics.state.active) {
        this.cinematics.play(act.introCinematic, this.dialogue.lang);
      }
    };
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7ea2ba');
    this.fog = new THREE.FogExp2('#6f8594', 0.013);
    this.scene.fog = this.fog;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(75, w / h, 0.1, 210);
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Mandatory studio PBR environment reflections (RoomEnvironment on every device)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm key directional sun + cool hemisphere fill
    this.hemiLight = new THREE.HemisphereLight('#9bc8eb', '#3b3329', 0.52);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1d0', 1.95);
    this.sunLight.position.set(36, 54, 24);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.left = -42;
    this.sunLight.shadow.camera.right = 42;
    this.sunLight.shadow.camera.top = 42;
    this.sunLight.shadow.camera.bottom = -42;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Camera-mounted Tactical Horror Flashlight (SpotLight aimed down camera -Z)
    this.flashlight = new THREE.SpotLight('#fef3c7', 2.4, 26, Math.PI / 5.2, 0.42, 1.3);
    this.flashlight.position.set(0.18, -0.1, 0.05);
    this.flashlight.target.position.set(0, -0.05, -8);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);

    // Volumetric 3D Minecraft Clouds + Atmospheric Sky Dome + Sun/Blood Moon + Weather
    this.skyAndClouds = new VoxelSkyAndClouds(this.scene);

    this.pbr = createVoxelPbrMaterials(this.renderer);

    // First-person Manny weapon viewmodel attached to camera
    this.viewmodel = buildMannyViewmodelRig();
    this.viewmodel.root.visible = false;
    this.camera.add(this.viewmodel.root);

    // Target voxel wireframe highlight
    const hlEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02));
    this.blockHighlight = new THREE.LineSegments(
      hlEdges,
      new THREE.LineBasicMaterial({ color: '#f59e0b' }),
    );
    this.blockHighlight.visible = false;
    this.scene.add(this.blockHighlight);

    // Pooled InstancedMesh particles (160 max)
    const pGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      metalness: 0.1,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, 160);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 1,
        color: new THREE.Color('#ffffff'),
      });
      _mat4.makeTranslation(0, -100, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.set('#ffffff'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private buildInitialChunks(): void {
    // 5x5 chunks = 80m x 80m rich multi-biome playable world with all 6 POIs
    for (let cx = -2; cx <= 2; cx++) {
      for (let cz = -2; cz <= 2; cz++) {
        this.world.generateChunk(cx, cz);
      }
    }
    this.rebuildDirtyChunks();

    // Place player cleanly on open ground looking at Gas Station POI
    const groundY = this.world.getSurfaceY(0, 4);
    this.py = groundY + 0.05;

    // Seed a starter tactical perimeter spike + 3 ambient zombies out in the distance for title flyover & opening action
    this.spawnEnemyAt('walker', -6, -15);
    this.spawnEnemyAt('walker', 8, -19);
    this.spawnEnemyAt('sprinter', 18, -14);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnPoiBeacons(): void {
    // Tall smoke/flare beacon on Supply Drop + warm streetlamp lanterns at Gas Station & Police Outpost
    for (const poi of this.world.pois) {
      if (poi.id === 'supply_drop') {
        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.55, 22, 10, 1, true),
          new THREE.MeshBasicMaterial({
            color: '#f59e0b',
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        );
        beacon.position.set(poi.cx + 0.5, poi.cy + 12, poi.cz + 0.5);
        this.scene.add(beacon);
        this.poiBeacons.push(beacon);
      } else if (poi.id === 'gas_station' || poi.id === 'police_outpost') {
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.25, 0.6),
          new THREE.MeshBasicMaterial({ color: '#fde68a' }),
        );
        lamp.position.set(poi.cx + 0.5, poi.cy + (poi.id === 'police_outpost' ? 10.6 : 4.6), poi.cz + 0.5);
        this.scene.add(lamp);
        this.poiBeacons.push(lamp);
      }
    }
  }

  private rebuildDirtyChunks(): void {
    for (const [key, chunk] of this.world.chunks.entries()) {
      if (!chunk.dirty) continue;
      chunk.dirty = false;

      const existing = this.chunkMeshes.get(key);
      if (existing) {
        this.scene.remove(existing);
        existing.geometry.dispose();
      }

      const buffers = buildGreedyChunkMesh(this.world, chunk);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(buffers.normals, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(buffers.uvs, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(buffers.colors, 3));
      geo.setAttribute('aTile', new THREE.BufferAttribute(buffers.tiles, 2));
      geo.setIndex(new THREE.BufferAttribute(buffers.indices, 1));
      geo.computeBoundingSphere();

      const mesh = new THREE.Mesh(geo, this.pbr.terrainMaterial);
      mesh.receiveShadow = !this.isSoftwareGl;
      mesh.castShadow = !this.isSoftwareGl;
      this.scene.add(mesh);
      this.chunkMeshes.set(key, mesh);
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: string,
    speed = 4.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      p.vx = Math.cos(a) * spd;
      p.vy = 1.5 + Math.random() * speed * 0.85;
      p.vz = Math.sin(a) * spd;
      p.maxLife = 0.28 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.scale = 0.65 + Math.random() * 0.85;
      p.color.set(colorHex);
    }
  }

  private updateParticles(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeTranslation(0, -100, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      _v1.set(p.x, p.y, p.z);
      _scaleVec.setScalar(p.scale * ratio);
      _mat4.compose(_v1, _quat.identity(), _scaleVec);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyActive) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('wheel', this.handleWheel);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.render(this.scene, this.camera);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.isAds = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.handleBlur();
  };

  private handlePointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.phase !== 'playing') return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const next = (this.inventory.activeHotbarIndex + dir + 8) % 8;
    this.selectHotbarSlot(next);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startGame();
      return;
    }

    if (this.phase !== 'playing') return;
    const firstPress = !this.keys.has(e.code);
    this.keys.add(e.code);

    if (firstPress) {
      if (this.dialogue.interactive) {
        if (e.code === 'Digit1') { this.chooseDialogueOption(0); return; }
        if (e.code === 'Digit2') { this.chooseDialogueOption(1); return; }
        if (e.code === 'Digit3') { this.chooseDialogueOption(2); return; }
      }
      if (e.code === 'Space') {
        this.jumpBufferTimer = 0.14;
      } else if (e.code === 'KeyQ' || e.code === 'AltLeft') {
        this.triggerDodge();
      } else if (e.code === 'KeyF') {
        if (this.combat.furyMeter >= 100) {
          this.triggerUnleashedFury();
        } else {
          this.triggerQuickMelee();
        }
      } else if (e.code === 'KeyG') {
        this.triggerQuickMelee();
      } else if (e.code === 'KeyL') {
        this.toggleFlashlight();
      } else if (e.code === 'KeyR') {
        this.triggerReload();
      } else if (e.code === 'KeyE') {
        if (this.activeLoreNote) {
          this.dismissLoreNote();
        } else {
          this.triggerInteractOrLoot();
        }
      } else if (e.code === 'KeyV') {
        this.triggerParry();
      } else if (e.code === 'KeyC' && e.shiftKey) {
        // Shift+C crouch toggle fallback
        this.isCrouching = !this.isCrouching;
      } else if (e.code === 'ControlLeft') {
        this.isCrouching = true;
        if (Math.hypot(this.vx, this.vz) > 4.2 && this.onGround && this.slideTimer <= 0) {
          this.slideTimer = 0.55;
          this.stamina = Math.max(0, this.stamina - 10);
        }
      } else if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.replace('Digit', '')) - 1;
        if (idx >= 0 && idx < 8) this.selectHotbarSlot(idx);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'ControlLeft') {
      this.isCrouching = false;
    }
    if (e.code === 'Space' && this.vy > 0) {
      this.vy *= 0.5; // Variable jump cut
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.isPointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Headless browsers may decline pointer lock; drag-look still works
      }
    }
    if (e.button === 0) {
      this.mouseLeft = true;
      this.triggerPrimaryAction();
    } else if (e.button === 1) {
      e.preventDefault();
      this.triggerQuickMelee();
    } else if (e.button === 2) {
      this.mouseRight = true;
      this.triggerSecondaryAction();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseLeft = false;
    if (e.button === 2) {
      this.mouseRight = false;
      this.isAds = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.isPointerLocked && !this.mouseLeft && !this.mouseRight) return;
    const baseSens = this.isAds ? 0.0014 : 0.0023;
    const sens = baseSens * this.mouseSensitivity;
    this.yaw -= e.movementX * sens;
    this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch - e.movementY * sens));
  };

  // --- Public Control API for React UI & Mobile Touch ---
  public startGame(skipColdOpen = false): void {
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.viewmodel.root.visible = true;
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.syncActiveWeaponMesh();
    const ch = getCurrentChapter(this.campaign);
    this.quests.recordEvent('pickup_or_equip', 'flashlight_and_melee', 1, this.dialogue.lang);
    if (!this.hasPlayedColdOpen) {
      this.hasPlayedColdOpen = true;
      this.dialogue.playRadio('radio_act1_wakeup');
      if (!skipColdOpen) {
        this.cinematics.play('cold_open_intro', this.dialogue.lang);
      }
    }
    if (!this.activeRadio) {
      this.triggerRadioTransmission(ch.introDialogue);
    }
    this.showToast(`${ch.code}: ${ch.titleAr} · ${ch.objectiveEn}`);
    this.emitHud();
  }

  public setLanguage(lang: Lang): void {
    this.dialogue.setLanguage(lang);
    this.emitHud();
  }

  public chooseDialogueOption(choiceIndex: number): void {
    this.dialogue.chooseOption(choiceIndex);
    this.emitHud();
  }

  public startDialogueTree(treeId: string): void {
    this.dialogue.startDialogueTree(treeId);
    if (this.dialogue.interactive) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public skipActiveCinematic(): void {
    if (this.cinematics.state.active && this.cinematics.state.canSkip) {
      this.cinematics.stop(this.camera, 75);
      this.emitHud();
    }
  }

  public triggerCinematicPreview(seqId: string): void {
    if (this.phase !== 'playing') return;
    this.cinematics.play(seqId, this.dialogue.lang);
    this.emitHud();
  }

  public rechargeFlashlightBattery(amount = 45): void {
    this.horror.addBattery(amount);
    soundEngine.playHorrorSfx('pickup', 0.45, 1.15);
    this.showToast(
      this.dialogue.lang === 'ar'
        ? `تم شحن بطارية الكشاف (${Math.round(this.horror.state.battery)}%)`
        : `Flashlight Battery Recharged (${Math.round(this.horror.state.battery)}%)`,
    );
    this.emitHud();
  }

  public unlockQuestNote(noteId: string): void {
    this.quests.unlockNote(noteId);
    this.quests.recordEvent('read_note', noteId, 1, this.dialogue.lang);
    soundEngine.playHorrorSfx('note_rustle', 0.55, 1.0);
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    document.body.dataset.state = 'paused';
    this.keys.clear();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.isAds = false;
    soundEngine.updateHorrorAmbience(0, false);
    document.exitPointerLock?.();
    this.emitHud();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.emitHud();
  }

  public continueEndlessAfterVictory(): void {
    this.campaign.endlessMode = true;
    this.phase = 'playing';
    document.body.dataset.state = 'playing';
    this.keys.clear();
    this.showToast('ENDLESS SURVIVAL MODE · All 5 Campaign Chapters Completed!');
    this.emitHud();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    document.body.dataset.state = 'title';
    this.viewmodel.root.visible = false;
    this.blockHighlight.visible = false;
    soundEngine.updateHorrorAmbience(0, false);
    document.exitPointerLock?.();
    this.emitHud();
  }

  public restartGame(): void {
    // Clear dynamic enemies, traps, projectiles
    for (const e of this.enemies) this.scene.remove(e.rig.root);
    this.enemies = [];
    for (const t of this.traps) this.scene.remove(t.rig.root);
    this.traps = [];
    for (const p of this.acidProjectiles) this.scene.remove(p.mesh);
    this.acidProjectiles = [];

    this.px = 0;
    this.pz = 4;
    this.py = this.world.getSurfaceY(0, 4) + 0.05;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 0;
    this.pitch = -0.04;
    this.hp = 100;
    this.maxHp = 100;
    this.stamina = 100;
    this.kills = 0;
    this.score = 0;
    this.xp = 0;
    this.level = 1;
    this.skillPoints = 2;
    this.unlockedSkills.clear();
    this.mods = computeSkillModifiers(this.unlockedSkills);
    this.inventory = createStarterInventory();
    this.combat = createCombatFuryState();
    this.director = createAIDirectorState();
    this.campaign = createCampaignState();
    this.quests = new QuestManager();
    this.horror = new HorrorSurvivalSystem();
    this.dialogue = new DialogueManager();
    this.cinematics = new CinematicDirector();
    this.setupNextGenCallbacks();
    this.hasPlayedColdOpen = false;
    this.seenBossReveals.clear();
    this.activeRadio = null;
    this.activeLoreNote = null;
    this.spawnEnemyAt('walker', -6, -15);
    this.spawnEnemyAt('walker', 8, -19);
    this.spawnEnemyAt('sprinter', 18, -14);

    this.startGame();
  }

  public toggleFlashlight(): void {
    const turnedOn = this.horror.toggleFlashlight();
    this.flashlightOn = turnedOn;
    this.flashlight.intensity = turnedOn ? 2.4 * this.horror.state.flickerIntensity : 0;
    soundEngine.playHorrorSfx('flicker', 0.45, 1.0);
    if (this.horror.state.batteryDeadLock) {
      this.dialogue.triggerBark('battery_low', 8);
      this.showToast(
        this.dialogue.lang === 'ar'
          ? 'البطارية فارغة — جارٍ الشحن التلقائي حتى 15%'
          : 'BATTERY DEPLETED · Crank-recharging to 15%',
      );
    } else {
      this.showToast(
        turnedOn
          ? `FLASHLIGHT ON (${Math.round(this.horror.state.battery)}%) · Repels Stalkers [L]`
          : `FLASHLIGHT OFF · Recharging Battery [L]`,
      );
    }
    this.emitHud();
  }

  public setMouseSensitivity(mult: number): void {
    this.mouseSensitivity = Math.max(0.3, Math.min(2.5, mult));
    this.emitHud();
  }

  public dismissLoreNote(): void {
    this.activeLoreNote = null;
    this.emitHud();
  }

  public triggerQuickMelee(): void {
    if (this.phase !== 'playing') return;
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const item = slot ? ITEM_CATALOG[slot.itemId] : null;
    const meleeId = item?.category === 'melee' && item.weaponId ? item.weaponId : 'katana';
    const req = requestMeleeAttack(this.combat, meleeId, this.stamina, this.mods);
    if (req.started) {
      this.stamina = Math.max(0, this.stamina - req.staminaSpent);
      soundEngine.playMeleeSwing(meleeId === 'sledgehammer' || meleeId === 'hatchet');
    }
  }

  private triggerRadioTransmission(dlg: CharacterDialogue): void {
    this.activeRadio = {
      speaker: `${dlg.speakerAr} · ${dlg.speakerEn}`,
      textAr: dlg.textAr,
      textEn: dlg.textEn,
      timer: 9.5,
    };
    soundEngine.speakCharacterLine({
      id: dlg.id,
      textAr: dlg.textAr,
      voiceName: dlg.voiceName,
      style: dlg.style,
    });
  }

  private checkCampaignProgression(interactedPoi?: (typeof this.world.pois)[number]['id'] | null, killedBoss = false): void {
    const res = evaluateCampaignProgress(
      this.campaign,
      this.kills,
      interactedPoi ?? undefined,
      killedBoss,
    );

    if (res.unlockedNote) {
      this.activeLoreNote = res.unlockedNote;
      soundEngine.playHorrorSfx('note_rustle', 0.55, 1.0);
    }

    if (res.advanced && !res.campaignVictory) {
      this.xp += 150;
      this.skillPoints += 1;
      this.score += 500;
      soundEngine.playAlertCue('heal');
      const nextCh = getCurrentChapter(this.campaign);
      if (res.newDialogue) {
        this.triggerRadioTransmission(res.newDialogue);
      }
      this.showToast(
        `${nextCh.code} UNLOCKED: ${nextCh.titleAr} (+1 SP)`,
      );

      // When Chapter 4 (Blood Moon / Apex Colossus) unlocks, immediately trigger Blood Moon & spawn Apex Colossus so the player can fight the boss right away!
      if (res.triggerBloodMoonBoss) {
        this.director.isBloodMoon = true;
        this.director.menace = 90;
        this.director.state = 'Peak';
        const hasBoss = this.enemies.some((e) => e.archetype === 'apex_colossus' && e.koTimer <= 0);
        if (!hasBoss) {
          this.spawnEnemyAt('apex_colossus', this.px + 14, this.pz - 14);
          soundEngine.playJumpscare();
        }
      }
      this.emitHud();
    } else if (res.campaignVictory) {
      this.score += 2500;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
        } catch {
          // Ignore storage errors
        }
      }
      soundEngine.playAlertCue('victory');
      soundEngine.updateHorrorAmbience(0, false);
      if (res.newDialogue) {
        this.triggerRadioTransmission(res.newDialogue);
      }
      this.phase = 'victory';
      document.body.dataset.state = 'victory';
      document.exitPointerLock?.();
      this.emitHud();
    }
  }

  public setQuality(preset: QualityPreset): void {
    this.quality = preset;
    if (!this.isSoftwareGl) {
      const ratio = preset === 'LOW' ? 1 : preset === 'MEDIUM' ? 1.5 : Math.min(window.devicePixelRatio, 2);
      this.renderer.setPixelRatio(ratio);
      this.renderer.shadowMap.enabled = preset !== 'LOW';
    }
    this.showToast(`Quality preset set to ${preset}`);
    this.emitHud();
  }

  public setTouchMove(dx: number, dz: number): void {
    this.touchMoveX = dx;
    this.touchMoveZ = dz;
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing') return;
    const sens = 0.0045 * this.mouseSensitivity;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch - dy * sens));
  }

  public triggerJump(): void {
    if (this.phase !== 'playing') return;
    this.jumpBufferTimer = 0.14;
  }

  public getCraftCostMult(): number {
    return this.mods.craftCostMult;
  }

  public selectHotbarSlot(index: number): void {
    if (index < 0 || index >= 8) return;
    this.inventory.activeHotbarIndex = index;
    this.reloadTimer = 0;
    this.isAds = false;
    this.syncActiveWeaponMesh();
    this.emitHud();
  }

  public getInventoryState(): InventoryState {
    return this.inventory;
  }

  public notifyInventoryMutated(): void {
    this.syncActiveWeaponMesh();
    this.emitHud();
  }

  public unlockSkill(skillId: string, cost: number): boolean {
    if (this.unlockedSkills.has(skillId) || this.skillPoints < cost) return false;
    this.skillPoints -= cost;
    this.unlockedSkills.add(skillId);
    this.mods = computeSkillModifiers(this.unlockedSkills);
    if (skillId === 'master_scavenger') {
      expandGridTo32(this.inventory);
    }
    soundEngine.playAlertCue('heal');
    this.showToast(`Skill Unlocked: ${skillId.replace(/_/g, ' ').toUpperCase()}`);
    this.emitHud();
    return true;
  }

  public saveWorldProgress(): boolean {
    try {
      const payload = {
        deltas: this.world.serializeDeltas(),
        px: this.px,
        py: this.py,
        pz: this.pz,
        hp: this.hp,
        score: this.score,
        kills: this.kills,
        wave: this.director.wave,
        level: this.level,
        skillPoints: this.skillPoints,
        unlockedSkills: [...this.unlockedSkills],
        inventory: this.inventory,
        campaign: this.campaign,
        quests: this.quests.serialize(),
        horror: { ...this.horror.state },
        traps: this.traps.map((t) => ({
          trapId: t.trapId,
          x: t.x,
          y: t.y,
          z: t.z,
          charges: t.charges,
        })),
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
      this.showToast(`World Saved (${payload.deltas.length} voxel edits, Wave ${this.director.wave})`);
      this.emitHud();
      return true;
    } catch {
      this.showToast('Save failed: storage unavailable');
      return false;
    }
  }

  public loadWorldProgress(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) {
        this.showToast('No saved world found yet');
        return false;
      }
      const data = JSON.parse(raw) as {
        deltas?: VoxelDelta[];
        px?: number;
        py?: number;
        pz?: number;
        hp?: number;
        score?: number;
        kills?: number;
        wave?: number;
        level?: number;
        skillPoints?: number;
        unlockedSkills?: string[];
        inventory?: InventoryState;
        campaign?: CampaignState;
        quests?: Partial<QuestProgressState>;
        horror?: Partial<HorrorState>;
        traps?: Array<{ trapId: TrapId; x: number; y: number; z: number; charges: number }>;
      };
      if (data.deltas) {
        this.world.applyDeltas(data.deltas);
        this.rebuildDirtyChunks();
      }
      if (typeof data.px === 'number') this.px = data.px;
      if (typeof data.py === 'number') this.py = data.py;
      if (typeof data.pz === 'number') this.pz = data.pz;
      if (typeof data.hp === 'number') this.hp = Math.max(20, data.hp);
      if (typeof data.score === 'number') this.score = data.score;
      if (typeof data.kills === 'number') this.kills = data.kills;
      if (typeof data.wave === 'number') this.director.wave = data.wave;
      if (typeof data.level === 'number') this.level = data.level;
      if (typeof data.skillPoints === 'number') this.skillPoints = data.skillPoints;
      if (Array.isArray(data.unlockedSkills)) {
        this.unlockedSkills = new Set(data.unlockedSkills);
        this.mods = computeSkillModifiers(this.unlockedSkills);
      }
      if (data.inventory) this.inventory = data.inventory;
      if (data.campaign) this.campaign = data.campaign;
      if (data.quests) this.quests.hydrate(data.quests);
      if (data.horror) {
        this.horror.state = { ...this.horror.state, ...data.horror };
        this.flashlightOn = this.horror.state.flashlightOn;
      }

      for (const t of this.traps) this.scene.remove(t.rig.root);
      this.traps = [];
      for (const t of data.traps ?? []) {
        this.placeTrapInWorld(t.trapId, t.x, t.y, t.z);
      }

      this.syncActiveWeaponMesh();
      this.showToast('Saved World Delta & Loadout Restored');
      this.emitHud();
      return true;
    } catch {
      this.showToast('Failed to restore save');
      return false;
    }
  }

  public triggerPrimaryAction(): void {
    if (this.phase !== 'playing') return;
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    if (!slot) return;
    const item = ITEM_CATALOG[slot.itemId];
    if (!item) return;

    if (item.category === 'melee') {
      const req = requestMeleeAttack(this.combat, item.weaponId || 'katana', this.stamina, this.mods);
      if (req.started) {
        this.stamina = Math.max(0, this.stamina - req.staminaSpent);
        soundEngine.playMeleeSwing(item.weaponId === 'sledgehammer' || item.weaponId === 'hatchet');
      }
    } else if (item.category === 'firearm') {
      this.fireCurrentFirearm(slot);
    } else if (item.category === 'block' || item.category === 'trap') {
      // LMB mines targeted block even when holding a block/trap
      this.mineTargetedBlock(45);
    } else if (item.category === 'consumable' && item.healAmount) {
      this.useMedStim(slot, item.healAmount);
    }
  }

  public triggerSecondaryAction(): void {
    if (this.phase !== 'playing') return;
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    if (!slot) return;
    const item = ITEM_CATALOG[slot.itemId];
    if (!item) return;

    if (item.category === 'melee') {
      this.triggerParry();
    } else if (item.category === 'firearm') {
      this.isAds = true;
    } else if (item.category === 'block' && item.blockType) {
      this.placeBlockAtTarget(slot, item.blockType);
    } else if (item.category === 'trap' && item.trapId) {
      this.placeTrapAtTarget(slot, item.trapId);
    }
  }

  public triggerParry(): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const weaponId = slot ? ITEM_CATALOG[slot.itemId]?.weaponId || 'katana' : 'katana';
    if (requestParry(this.combat, weaponId, this.mods)) {
      soundEngine.playMeleeSwing(false);
    }
  }

  public triggerDodge(): void {
    const res = requestDodge(this.combat, this.stamina, this.mods);
    if (!res.dodged) return;
    this.stamina = Math.max(0, this.stamina - res.staminaSpent);
    // Impulse along movement or backward
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    let dx = 0;
    let dz = 0;
    if (this.keys.has('KeyA')) { dx -= rightX; dz -= rightZ; }
    if (this.keys.has('KeyD')) { dx += rightX; dz += rightZ; }
    if (this.keys.has('KeyS')) { dx -= fwdX; dz -= fwdZ; }
    if (dx === 0 && dz === 0) { dx = fwdX; dz = fwdZ; }
    const len = Math.hypot(dx, dz) || 1;
    this.vx = (dx / len) * 11.5;
    this.vz = (dz / len) * 11.5;
    soundEngine.playMeleeSwing(false);
  }

  public triggerUnleashedFury(): void {
    if (activateUnleashedFury(this.combat)) {
      soundEngine.playAlertCue('fury');
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.showToast('UNLEASHED FURY ACTIVE · +25% Speed & Armor Ignore!');
      this.emitHud();
    }
  }

  public triggerReload(): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    if (!slot) return;
    const item = ITEM_CATALOG[slot.itemId];
    if (!item || item.category !== 'firearm' || !item.weaponId) return;
    const fw = FIREARM_WEAPONS[item.weaponId];
    const current = slot.ammoInMag ?? fw.magSize;
    if (current >= fw.magSize || this.reloadTimer > 0) return;
    if (countItem(this.inventory, 'ammo_pack') <= 0) {
      this.showToast('No reserve ammo! Craft Ammo Pack in Inventory [Tab]');
      return;
    }
    const slideBonus = this.slideTimer > 0 || this.isCrouching ? 0.6 : 1.0;
    this.reloadTimer = fw.reloadSec * slideBonus;
    this.showToast(`Reloading ${fw.name}...`);
  }

  public triggerInteractOrLoot(): void {
    // Check if near a POI loot stash, horror lore dossier, or Supply Drop extraction beacon
    let closestPoi = null as (typeof this.world.pois)[number] | null;
    let closestDist = 9.0;
    for (const poi of this.world.pois) {
      const dist = Math.hypot(this.px - poi.cx, this.pz - poi.cz);
      if (dist < closestDist) {
        closestDist = dist;
        closestPoi = poi;
      }
    }

    if (closestPoi) {
      const poi = closestPoi;
      const biomeCfg = BIOMES[sampleBiomeAt(this.px, this.pz, this.world.seed).biome];
      const source =
        poi.id === 'supply_drop'
          ? 'supply_drop'
          : poi.id === 'subterranean_bunker'
            ? 'bunker'
            : poi.id === 'police_outpost'
              ? 'police_outpost'
              : 'surface_building';
      const items = generateLootFromSource(source, this.mods.lootLuckBonus, biomeCfg.lootLuckBonus);
      for (const it of items) {
        addItemToInventory(this.inventory, it.itemId, it.qty, it.rarity);
      }
      applyNoiseToDirector(this.director, 42, biomeCfg.noiseMultiplier);
      if (poi.id === 'supply_drop') {
        this.director.menace = 100;
      }
      soundEngine.playHorrorSfx('pickup', 0.55, 1.0);
      this.horror.addBattery(35);

      // Update 5-Act Campaign Quests, Keycards & Codex Lore Notes
      this.quests.recordEvent('reach_poi', poi.id, 1, this.dialogue.lang);
      this.quests.recordEvent('reach_poi_and_activate', poi.id, 1, this.dialogue.lang);
      const poiNoteMap: Record<string, string> = {
        gas_station: 'note_watchtower_01',
        police_outpost: 'note_police_02',
        quarantine_clinic: 'note_clinic_03',
        quarry_mine: 'note_project_zero_04',
      };
      if (poiNoteMap[poi.id]) {
        this.quests.unlockNote(poiNoteMap[poi.id]);
        this.quests.recordEvent('read_note', poiNoteMap[poi.id], 1, this.dialogue.lang);
      }
      if (poi.id === 'police_outpost') {
        this.horror.addKey('armory_key');
        this.quests.recordEvent('loot_quest_item', 'quarantine_map', 1, this.dialogue.lang);
      } else if (poi.id === 'quarantine_clinic') {
        this.horror.addKey('clinic_keycard');
        this.quests.recordEvent('loot_quest_item', 'clinic_keycard', 1, this.dialogue.lang);
      } else if (poi.id === 'subterranean_bunker') {
        this.quests.recordEvent('activate_power_nodes', 'bunker_node', 1, this.dialogue.lang);
      }

      // Open Horror Lore Note Dossier for this POI if available
      const note = Object.values(HORROR_LORE_NOTES).find((n) => n.poiId === poi.id);
      if (note) {
        this.activeLoreNote = note;
        soundEngine.playHorrorSfx('note_rustle', 0.55, 1.0);
      }

      const poiDisplayName = POIS.find((p) => p.id === poi.id)?.name ?? poi.id;
      this.showToast(
        `Looted ${poiDisplayName}: ${items.map((i) => `${i.rarity ? `[${i.rarity}] ` : ''}${ITEM_CATALOG[i.itemId]?.shortName ?? i.itemId} x${i.qty}`).join(', ')}`,
      );
      this.checkCampaignProgression(poi.id, false);
      this.emitHud();
      return;
    }
    this.showToast('اقترب من موقع المهمة أو صندوق الإمداد واضغط [E] للتفتيش');
  }

  public spawnSupplyDropWaveNow(): void {
    // Trigger an immediate Peak horde test or supply drop encounter
    this.director.menace = Math.max(this.director.menace, 85);
    this.director.state = 'Peak';
    this.spawnEnemyAt('breaker', this.px + 12, this.pz - 12);
    this.spawnEnemyAt('spitter', this.px - 14, this.pz - 14);
    soundEngine.playAlertCue('blood_moon');
    this.showToast('HORDE ALERT · Peak Wave Engaged!');
    this.emitHud();
  }

  private useMedStim(slot: NonNullable<InventoryState['hotbar'][number]>, baseHeal: number): void {
    if (this.hp >= this.maxHp) {
      this.showToast('HP already full');
      return;
    }
    const mult = this.unlockedSkills.has('field_medic') ? 1.35 : 1.0;
    this.hp = Math.min(this.maxHp, Math.round(this.hp + baseHeal * mult));
    if (this.unlockedSkills.has('field_medic')) this.acidImmunityTimer = 8;
    slot.qty -= 1;
    if (slot.qty <= 0) this.inventory.hotbar[this.inventory.activeHotbarIndex] = null;
    soundEngine.playAlertCue('heal');
    this.showToast(`Med-Stim applied (+${Math.round(baseHeal * mult)} HP)`);
    this.emitHud();
  }

  private syncActiveWeaponMesh(): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const item = slot ? ITEM_CATALOG[slot.itemId] : null;
    const targetKey =
      item?.weaponId && this.viewmodel.weapons[item.weaponId]
        ? item.weaponId
        : 'block_tool';

    for (const [k, grp] of Object.entries(this.viewmodel.weapons)) {
      grp.visible = k === targetKey;
    }

    // Position Manny's left support arm naturally for two-handed firearms vs one-handed sidearms/melee
    const twoHanded =
      targetKey === 'carbine' ||
      targetKey === 'pump_shotgun' ||
      targetKey === 'dmr_sniper' ||
      targetKey === 'compound_bow';
    this.viewmodel.leftArm.position.set(
      twoHanded ? 0 : -0.08,
      twoHanded ? 0 : -0.06,
      twoHanded ? 0 : 0.14,
    );
  }

  private fireCurrentFirearm(slot: NonNullable<InventoryState['hotbar'][number]>): void {
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;
    const item = ITEM_CATALOG[slot.itemId];
    if (!item?.weaponId) return;
    const fw = FIREARM_WEAPONS[item.weaponId];
    if (!fw) return;

    const currentAmmo = slot.ammoInMag ?? fw.magSize;
    if (currentAmmo <= 0) {
      this.triggerReload();
      return;
    }

    slot.ammoInMag = currentAmmo - 1;
    this.fireCooldown = 60 / fw.rpm;
    this.timeSinceCombat = 0;
    this.recoilOffset = Math.min(0.18, this.recoilOffset + fw.recoilPitch * this.mods.recoilMult);
    this.pitch = Math.min(1.42, this.pitch + fw.recoilPitch * 0.45 * this.mods.recoilMult);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (fw.pellets > 1 ? 0.36 : 0.16));
    if (fw.id !== 'compound_bow') {
      this.muzzleFlashTimer = 0.055;
      this.viewmodel.muzzleLight.intensity = 4.2;
    }

    soundEngine.playFirearm(fw.id);
    this.gamepad.rumble(fw.pellets > 1 ? 0.85 : 0.36, 0.22, fw.pellets > 1 ? 150 : 75);
    if (slot.ammoInMag <= Math.max(2, Math.floor(fw.magSize * 0.2))) {
      this.dialogue.triggerBark('low_ammo', 18);
    }

    const biomeCfg = BIOMES[sampleBiomeAt(this.px, this.pz, this.world.seed).biome];
    applyNoiseToDirector(
      this.director,
      fw.noiseRadius * this.mods.noiseMult,
      biomeCfg.noiseMultiplier,
    );

    const rarityMult = getRarityDamageMult(slot.rarity);
    const gunFuMult = this.combat.gunFuBonusReady ? 1.3 : 1.0;
    this.combat.gunFuBonusReady = false;

    const eyeY = this.py + (this.isCrouching ? 1.15 : 1.62);
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

    for (let p = 0; p < fw.pellets; p++) {
      const spread = this.isAds ? fw.spread * 0.35 : fw.spread;
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * spread;
      dir.y += (Math.random() - 0.5) * spread;
      dir.z += (Math.random() - 0.5) * spread;
      dir.normalize();

      // Hitscan against active enemies with anatomical hitzone resolution
      let bestEnemy: ZombieEntity | null = null;
      let bestDist = fw.range;
      let bestHitY = 0;
      let bestHitX = 0;
      let bestHitZ = 0;

      for (const e of this.enemies) {
        if (e.koTimer > 0) continue;
        const spec = ENEMY_ARCHETYPES[e.archetype];
        const centerY = e.y + (e.isCrawler ? 0.45 : 1.05) * spec.scale;
        const toEx = e.x - this.px;
        const toEy = centerY - eyeY;
        const toEz = e.z - this.pz;
        const proj = toEx * dir.x + toEy * dir.y + toEz * dir.z;
        if (proj <= 0.3 || proj >= bestDist) continue;
        const perpSq =
          (toEx - dir.x * proj) ** 2 +
          (toEy - dir.y * proj) ** 2 +
          (toEz - dir.z * proj) ** 2;
        const hitRadius = 0.58 * spec.scale;
        if (perpSq <= hitRadius * hitRadius) {
          bestDist = proj;
          bestEnemy = e;
          bestHitX = this.px + dir.x * proj;
          bestHitY = eyeY + dir.y * proj;
          bestHitZ = this.pz + dir.z * proj;
        }
      }

      if (bestEnemy) {
        const spec = ENEMY_ARCHETYPES[bestEnemy.archetype];
        const relHeight01 = THREE.MathUtils.clamp(
          (bestHitY - bestEnemy.y) / Math.max(0.5, 1.85 * spec.scale),
          0,
          1,
        );
        const enemyFwdX = Math.sin(bestEnemy.yaw);
        const enemyFwdZ = Math.cos(bestEnemy.yaw);
        const fromFront = (-dir.x * enemyFwdX + -dir.z * enemyFwdZ) > 0;
        const crossY = enemyFwdX * (bestHitZ - bestEnemy.z) - enemyFwdZ * (bestHitX - bestEnemy.x);
        const isRightSide = crossY > 0;

        const anatomy = resolveAnatomyHit(
          bestEnemy.archetype,
          relHeight01,
          fromFront,
          isRightSide,
          fw.bodyDamage * rarityMult * gunFuMult,
          bestEnemy.maxHp,
        );
        const isHeadshot = anatomy.zone === 'head';
        const effectiveMult = isHeadshot
          ? Math.max(anatomy.damageMult, this.mods.headshotMult)
          : anatomy.damageMult;
        const finalDmg = Math.round(fw.bodyDamage * effectiveMult * rarityMult * gunFuMult);

        if (anatomy.triggersCrawler && !bestEnemy.isCrawler) {
          bestEnemy.isCrawler = true;
          this.showToast(
            this.dialogue.lang === 'ar'
              ? 'إصابة ساق! تحوّل الزومبي إلى زاحف (Crawler)'
              : 'LIMB CRIPPLED · Crawler State!',
          );
        }
        if (anatomy.cancelsAttack && bestEnemy.windupTimer > 0) {
          bestEnemy.windupTimer = 0;
          releaseAttackToken(this.director, bestEnemy.id);
        }

        this.applyDamageToEnemy(
          bestEnemy,
          finalDmg,
          Math.round((isHeadshot ? 16 : 9) * anatomy.postureMult),
          dir.x,
          dir.z,
          isHeadshot || anatomy.zone === 'dorsal_tank',
          false,
        );
      } else {
        // Bullet impact spark on voxel terrain
        const vHit = this.raycastVoxel(this.px, eyeY, this.pz, dir.x, dir.y, dir.z, Math.min(28, fw.range));
        if (vHit) {
          this.spawnParticles(vHit.bx + 0.5 + vHit.nx * 0.5, vHit.by + 0.5 + vHit.ny * 0.5, vHit.bz + 0.5 + vHit.nz * 0.5, 4, '#fbbf24', 3.5);
        }
      }
    }

    if (slot.ammoInMag === 0 && countItem(this.inventory, 'ammo_pack') > 0) {
      this.triggerReload();
    }
    this.emitHud();
  }

  private performActiveMeleeSweep(): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const item = slot ? ITEM_CATALOG[slot.itemId] : null;
    const weapon = getMeleeWeapon(item?.weaponId || 'katana');
    const rarityMult = getRarityDamageMult(slot?.rarity);

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    let hitAnyEnemy = false;

    for (const e of this.enemies) {
      if (e.koTimer > 0) continue;
      const dx = e.x - this.px;
      const dz = e.z - this.pz;
      const dy = Math.abs(e.y - this.py);
      const dist = Math.hypot(dx, dz);
      if (dist > weapon.range + 0.6 || dy > 2.2) continue;

      const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.001, dist);
      if (dot < 0.35 && dist > 1.2) continue;

      hitAnyEnemy = true;
      const isStaggered = e.staggerTimer > 0;
      const isBoss = e.archetype === 'apex_colossus';
      const isUnaware = dot > 0.7 && Math.cos(e.yaw - this.yaw) > 0.4;

      const hit = computeMeleeHitDamage(
        this.combat,
        weapon,
        this.mods,
        isStaggered,
        isUnaware,
        isBoss,
      );

      let dmg = Math.round(hit.hpDamage * rarityMult);
      if (isBoss && hit.isFinisher) {
        dmg = Math.max(dmg, Math.round(e.maxHp * 0.25)); // Boss Finisher drains 25% HP!
      }

      if (weapon.bleedDps && weapon.bleedDuration) {
        e.bleedDps = weapon.bleedDps;
        e.bleedTimer = weapon.bleedDuration;
      }

      this.applyDamageToEnemy(e, dmg, hit.postureDamage, fwdX, fwdZ, hit.isCrit, hit.isFinisher);

      if (hit.isFinisher) {
        applyMenaceDelta(this.director, -6);
        this.cinematics.triggerFinisherCam(_v2.set(e.x, e.y + 1.1, e.z));
        this.gamepad.rumble(0.95, 0.6, 200);
        if (this.mods.hasExecutionSurge) {
          this.hp = Math.min(this.maxHp, Math.round(this.hp + this.maxHp * 0.2));
          for (const other of this.enemies) {
            if (other.id !== e.id && Math.hypot(other.x - this.px, other.z - this.pz) < 3.5) {
              const ox = other.x - this.px;
              const oz = other.z - this.pz;
              const ol = Math.hypot(ox, oz) || 1;
              other.vx += (ox / ol) * 7;
              other.vz += (oz / ol) * 7;
            }
          }
        }
        this.showToast(isBoss ? 'APEX FINISHER · -25% BOSS HP!' : 'EXECUTION FINISHER · -6 MENACE!');
      }
    }

    // If no enemy was hit, check if mining a voxel block in reach!
    if (!hitAnyEnemy && this.targetHit) {
      let blockDmg = weapon.damage;
      if (this.targetHit.block === 4 && weapon.woodDamageMult) blockDmg *= weapon.woodDamageMult;
      if ((this.targetHit.block === 3 || this.targetHit.block === 5) && weapon.stoneDamageMult) {
        blockDmg *= weapon.stoneDamageMult;
      }
      if (this.unlockedSkills.has('fortress_builder')) blockDmg *= 1.3;
      this.mineTargetedBlock(Math.round(blockDmg));
    }
  }

  private mineTargetedBlock(damage: number): void {
    if (!this.targetHit) return;
    const { bx, by, bz, block } = this.targetHit;
    const res = this.world.damageBlock(bx, by, bz, damage, this.mods.fortressBlockHpMult);
    const color = BLOCK_DEFINITIONS[block].color;
    this.spawnParticles(bx + 0.5, by + 0.5, bz + 0.5, res.destroyed ? 14 : 6, color, 4.2);
    soundEngine.playBlockBreak(false);
    if (res.destroyed) {
      if (res.droppedItem) {
        addItemToInventory(this.inventory, res.droppedItem, 1);
      }
      this.rebuildDirtyChunks();
      this.emitHud();
    }
  }

  private placeBlockAtTarget(
    slot: NonNullable<InventoryState['hotbar'][number]>,
    blockType: BlockType,
  ): void {
    if (!this.targetHit) return;
    const tx = this.targetHit.bx + this.targetHit.nx;
    const ty = this.targetHit.by + this.targetHit.ny;
    const tz = this.targetHit.bz + this.targetHit.nz;

    // Prevent placing inside player AABB
    if (
      Math.abs(tx + 0.5 - this.px) < 0.85 &&
      Math.abs(tz + 0.5 - this.pz) < 0.85 &&
      ty >= Math.floor(this.py) &&
      ty <= Math.floor(this.py + 1.8)
    ) {
      return;
    }

    if (this.world.setBlock(tx, ty, tz, blockType, true)) {
      slot.qty -= 1;
      if (slot.qty <= 0) this.inventory.hotbar[this.inventory.activeHotbarIndex] = null;
      this.rebuildDirtyChunks();
      soundEngine.playBlockBreak(true);
      this.spawnParticles(tx + 0.5, ty + 0.5, tz + 0.5, 6, BLOCK_DEFINITIONS[blockType].color, 2.8);
      this.quests.recordEvent('place_blocks', 'any_solid', 1, this.dialogue.lang);
      this.emitHud();
    }
  }

  private placeTrapAtTarget(
    slot: NonNullable<InventoryState['hotbar'][number]>,
    trapId: TrapId,
  ): void {
    if (!this.targetHit) return;
    const tx = this.targetHit.bx + this.targetHit.nx + 0.5;
    const ty = this.targetHit.by + this.targetHit.ny;
    const tz = this.targetHit.bz + this.targetHit.nz + 0.5;

    this.placeTrapInWorld(trapId, tx, ty, tz);
    slot.qty -= 1;
    if (slot.qty <= 0) this.inventory.hotbar[this.inventory.activeHotbarIndex] = null;
    soundEngine.playBlockBreak(true);
    const spec = WORLD_TRAPS_CONFIG[trapId];
    if (spec.menaceRelief > 0) {
      applyMenaceDelta(this.director, -spec.menaceRelief);
    }
    this.quests.recordEvent('place_traps', 'any_trap', 1, this.dialogue.lang);
    this.showToast(`Deployed ${spec.name} (${spec.wattage}W)`);
    this.emitHud();
  }

  private placeTrapInWorld(trapId: TrapId, x: number, y: number, z: number): void {
    const spec = WORLD_TRAPS_CONFIG[trapId];
    const rig = buildTrapRig(trapId);
    rig.root.position.set(x, y, z);
    this.scene.add(rig.root);

    this.traps.push({
      id: `trap_${this.trapSeq++}`,
      trapId,
      x,
      y,
      z,
      hp: spec.maxHp,
      charges: spec.charges,
      cooldown: 0,
      lureRemaining: spec.lureDurationSec,
      rig,
    });
  }

  private applyDamageToEnemy(
    e: ZombieEntity,
    hpDamage: number,
    postureDamage: number,
    knockX: number,
    knockZ: number,
    isCrit: boolean,
    isFinisher: boolean,
  ): void {
    this.timeSinceCombat = 0;
    e.hp -= hpDamage;
    e.posture -= postureDamage;
    e.hitFlashTimer = 0.08;
    e.vx += knockX * (isFinisher ? 7.5 : 4.2);
    e.vz += knockZ * (isFinisher ? 7.5 : 4.2);

    if (e.posture <= 0 && e.staggerTimer <= 0 && e.hp > 0) {
      e.staggerTimer = 3.2;
      e.posture = e.maxPosture;
      e.windupTimer = 0;
      this.showToast(`${ENEMY_ARCHETYPES[e.archetype].name} STAGGERED · Press LMB for Finisher!`);
    }

    // 3-Phase Boss State Machine for Apex Colossus (Subject-00)
    if (e.archetype === 'apex_colossus' && e.hp > 0) {
      const phaseCfg = evaluateColossusPhase(e.hp / e.maxHp);
      if (phaseCfg.phase > e.bossPhase) {
        e.bossPhase = phaseCfg.phase;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        this.gamepad.rumble(0.95, 0.7, 250);
        soundEngine.playJumpscare();
        if (phaseCfg.summonsSprinters) {
          this.spawnEnemyAt('sprinter', e.x + 3.5, e.z - 2.5);
          this.spawnEnemyAt('sprinter', e.x - 3.5, e.z + 2.5);
        }
        this.showToast(
          phaseCfg.coreExposed
            ? 'APEX COLOSSUS PHASE 3 · CORE EXPOSED — EXECUTE FINISHER!'
            : 'APEX COLOSSUS PHASE 2 · ARMOR SHATTERED — SPRINTERS INBOUND!',
        );
      }
    }

    const spec = ENEMY_ARCHETYPES[e.archetype];
    this.spawnParticles(e.x, e.y + 1.1 * spec.scale, e.z, isCrit || isFinisher ? 18 : 10, spec.colorAccent, 5.2);

    if (e.hp <= 0) {
      e.hp = 0;
      e.koTimer = 0.45; // Smooth KO topple animation
      releaseAttackToken(this.director, e.id);
      this.director.waveKilledCount += 1;
      this.kills += 1;
      this.quests.unlockBestiary(e.archetype);
      this.quests.recordEvent('kill_archetype', e.archetype, 1, this.dialogue.lang);
      const pts = spec.cost * 10;
      this.score += pts;
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
        } catch {
          // Ignore storage quota errors
        }
      }
      this.xp += spec.cost;
      const xpForNext = this.level * 120;
      if (this.xp >= xpForNext && this.level < 30) {
        this.xp -= xpForNext;
        this.level += 1;
        this.skillPoints += 1;
        soundEngine.playAlertCue('heal');
        this.showToast(`LEVEL ${this.level}! +1 Skill Point [K]`);
      }

      // Drop crafting scrap/loot
      addItemToInventory(this.inventory, 'iron_scrap', 2);
      if (e.archetype === 'spitter') addItemToInventory(this.inventory, 'chemical', 2);
      if (e.archetype === 'breaker') addItemToInventory(this.inventory, 'gunpowder', 3);
      if (e.archetype === 'apex_colossus') {
        const bossLoot = generateLootFromSource('blood_moon_boss', this.mods.lootLuckBonus, 0.25);
        for (const it of bossLoot) addItemToInventory(this.inventory, it.itemId, it.qty, it.rarity);
        this.quests.recordEvent('defeat_boss', 'apex_colossus', 1, this.dialogue.lang);
        this.showToast('APEX COLOSSUS DEFEATED · Legendary Loot Claimed!');
        if (!this.campaign.endlessMode && !this.quests.state.endingReached) {
          this.startDialogueTree('finale_decision');
        }
      }

      this.hitMarker = 'kill';
      this.hitMarkerTimer = 0.28;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
      soundEngine.playMeleeHit(true, true);
      this.checkCampaignProgression(null, e.archetype === 'apex_colossus');
    } else {
      this.hitMarker = isCrit ? 'crit' : 'hit';
      this.hitMarkerTimer = 0.18;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + (isCrit ? 0.24 : 0.12));
      soundEngine.playMeleeHit(isCrit, isFinisher);
    }
  }

  private spawnEnemyAt(archetype: EnemyArchetypeId, wx: number, wz: number): void {
    const spec = ENEMY_ARCHETYPES[archetype];
    const gy = this.world.getSurfaceY(wx, wz);
    const rig = buildZombieRig(archetype, this.pbr.contactShadowMaterial);
    rig.root.position.set(wx, gy, wz);
    this.scene.add(rig.root);
    this.quests.unlockBestiary(archetype);

    const lowQualityHpBoost = this.quality === 'LOW' ? 1.2 : 1.0;
    const maxHp = Math.round(spec.hp * lowQualityHpBoost);

    this.enemies.push({
      id: `z_${this.enemySeq++}`,
      archetype,
      rig,
      x: wx,
      y: gy,
      z: wz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      hp: maxHp,
      maxHp,
      posture: spec.postureMax,
      maxPosture: spec.postureMax,
      staggerTimer: 0,
      windupTimer: 0,
      cooldownTimer: 0.5,
      bleedTimer: 0,
      bleedDps: 0,
      burnTimer: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      animPhase: Math.random() * Math.PI * 2,
      flankSign: Math.random() < 0.5 ? -1 : 1,
      isCrawler: false,
      bossPhase: 1,
    });

    // Real-time Boss & Elite Reveal Cutscene on first encounter
    if (
      this.phase === 'playing' &&
      !this.cinematics.state.active &&
      !this.seenBossReveals.has(archetype)
    ) {
      const revealMap: Partial<Record<EnemyArchetypeId, string>> = {
        breaker: 'boss_reveal_breaker',
        stalker: 'boss_reveal_stalker',
        apex_colossus: 'boss_reveal_colossus',
      };
      const seqId = revealMap[archetype];
      if (seqId) {
        this.seenBossReveals.add(archetype);
        this.cinematics.play(seqId, this.dialogue.lang, new THREE.Vector3(wx, gy, wz));
      }
    }
  }

  private raycastVoxel(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): { bx: number; by: number; bz: number; nx: number; ny: number; nz: number; block: BlockType } | null {
    const step = 0.12;
    let prevX = Math.floor(ox);
    let prevY = Math.floor(oy);
    let prevZ = Math.floor(oz);

    for (let d = 0.2; d <= maxDist; d += step) {
      const rx = ox + dx * d;
      const ry = oy + dy * d;
      const rz = oz + dz * d;
      const bx = Math.floor(rx);
      const by = Math.floor(ry);
      const bz = Math.floor(rz);

      if (bx !== prevX || by !== prevY || bz !== prevZ) {
        const block = this.world.getBlock(bx, by, bz);
        if (block !== 0 && BLOCK_DEFINITIONS[block].solid) {
          return {
            bx,
            by,
            bz,
            nx: Math.sign(prevX - bx),
            ny: Math.sign(prevY - by),
            nz: Math.sign(prevZ - bz),
            block,
          };
        }
        prevX = bx;
        prevY = by;
        prevZ = bz;
      }
    }
    return null;
  }

  private updatePlayer(simDt: number, realDt: number, inCutscene = false): void {
    const biomeInfo = sampleBiomeAt(this.px, this.pz, this.world.seed);
    const biomeCfg = BIOMES[biomeInfo.biome];

    // PS5-Grade Gamepad Polling (Dual-Zone Aim Curve + Edge Triggers)
    const gp = !inCutscene && !this.dialogue.interactive ? this.gamepad.poll(realDt) : null;
    if (gp) {
      this.yaw -= gp.lookX;
      this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch - gp.lookY));
      if (gp.jump && !this.gpPrevJump) this.jumpBufferTimer = 0.14;
      if (gp.parry && !this.gpPrevParry) this.triggerParry();
      if (gp.interact && !this.gpPrevInteract) this.triggerInteractOrLoot();
      if (gp.flashlight && !this.gpPrevFlashlight) this.toggleFlashlight();
      if (gp.fire && this.fireCooldown <= 0) this.triggerPrimaryAction();
      this.isAds = this.mouseRight || gp.ads;
      this.gpPrevJump = gp.jump;
      this.gpPrevParry = gp.parry;
      this.gpPrevInteract = gp.interact;
      this.gpPrevFlashlight = gp.flashlight;
    }

    // Stamina regen & drain
    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || !!gp?.sprint) &&
      !this.isCrouching &&
      !this.isAds &&
      this.stamina > 5;
    const isMoving =
      this.keys.has('KeyW') ||
      this.keys.has('KeyS') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyD') ||
      Math.abs(this.touchMoveX) > 0.1 ||
      Math.abs(this.touchMoveZ) > 0.1 ||
      Math.abs(gp?.moveX ?? 0) > 0.1 ||
      Math.abs(gp?.moveY ?? 0) > 0.1;

    if (wantsSprint && isMoving) {
      const vaultDiscount = this.unlockedSkills.has('fluid_vaulting') ? 0.8 : 1.0;
      this.stamina = Math.max(
        0,
        this.stamina - 16 * biomeCfg.staminaDrainMultiplier * vaultDiscount * simDt,
      );
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + 20 * simDt);
    }

    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - simDt);
    if (this.acidImmunityTimer > 0) this.acidImmunityTimer = Math.max(0, this.acidImmunityTimer - realDt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - realDt);

    // Reload timer completion
    if (this.reloadTimer > 0) {
      this.reloadTimer -= realDt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
        const item = slot ? ITEM_CATALOG[slot.itemId] : null;
        if (slot && item?.weaponId) {
          const fw = FIREARM_WEAPONS[item.weaponId];
          const needed = fw.magSize - (slot.ammoInMag ?? 0);
          const avail = countItem(this.inventory, 'ammo_pack');
          const load = Math.min(needed, avail);
          if (load > 0) {
            consumeItem(this.inventory, 'ammo_pack', load);
            slot.ammoInMag = (slot.ammoInMag ?? 0) + load;
          }
        }
      }
    }

    // Automatic firearm sustained fire
    if (this.mouseLeft && !inCutscene && this.fireCooldown <= 0) {
      const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
      const item = slot ? ITEM_CATALOG[slot.itemId] : null;
      if (slot && item?.category === 'firearm' && item.weaponId && FIREARM_WEAPONS[item.weaponId].automatic) {
        this.fireCurrentFirearm(slot);
      }
    }

    // Desired horizontal velocity
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    let inputX = inCutscene ? 0 : this.touchMoveX + (gp?.moveX ?? 0);
    let inputZ = inCutscene ? 0 : this.touchMoveZ - (gp?.moveY ?? 0);
    if (!inCutscene) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    }

    const inLen = Math.hypot(inputX, inputZ);
    if (inLen > 1) {
      inputX /= inLen;
      inputZ /= inLen;
    }

    const furyBoost = this.combat.unleashedFuryRemainingMs > 0 ? 1.25 : 1.0;
    let moveSpeed = 5.4 * biomeCfg.speedMultiplier * furyBoost;
    if (wantsSprint) moveSpeed *= 1.48;
    else if (this.slideTimer > 0) moveSpeed *= 1.55;
    else if (this.isCrouching) moveSpeed *= 0.58;
    else if (this.isAds) moveSpeed *= this.unlockedSkills.has('quick_ads') ? 0.78 : 0.62;

    const targetVx = (fwdX * inputZ + rightX * inputX) * moveSpeed;
    const targetVz = (fwdZ * inputZ + rightZ * inputX) * moveSpeed;
    const accel = this.onGround ? 14 : 4.5;
    const dampAlpha = 1 - Math.exp(-accel * simDt);
    this.vx += (targetVx - this.vx) * dampAlpha;
    this.vz += (targetVz - this.vz) * dampAlpha;

    // Coyote time & Jump buffer + Auto 2-block Vault/Mantle
    if (this.onGround) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - simDt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - simDt);

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = 8.4;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      soundEngine.playFootstep('dirt');
    }

    // Gravity
    this.vy -= 22 * simDt;

    // Move & resolve voxel AABB collision + automatic 1-2 block Mantle!
    const nextX = this.px + this.vx * simDt;
    if (!this.collidesVoxel(nextX, this.py, this.pz)) {
      this.px = nextX;
    } else if (this.tryMantle(nextX, this.pz)) {
      this.px = nextX;
    } else {
      this.vx = 0;
    }

    const nextZ = this.pz + this.vz * simDt;
    if (!this.collidesVoxel(this.px, this.py, nextZ)) {
      this.pz = nextZ;
    } else if (this.tryMantle(this.px, nextZ)) {
      this.pz = nextZ;
    } else {
      this.vz = 0;
    }

    const nextY = this.py + this.vy * simDt;
    if (!this.collidesVoxel(this.px, nextY, this.pz)) {
      this.py = nextY;
      this.onGround = false;
    } else {
      if (this.vy < 0) {
        this.py = Math.floor(this.py);
        this.onGround = true;
      }
      this.vy = 0;
    }

    // Keep within playable generated chunks (-31..46)
    this.px = Math.max(-30, Math.min(45, this.px));
    this.pz = Math.max(-30, Math.min(45, this.pz));

    // Footsteps synced to actual distance traveled
    const hSpeed = Math.hypot(this.vx, this.vz);
    if (this.onGround && hSpeed > 0.6) {
      this.walkDist += hSpeed * simDt;
      this.footstepDist += hSpeed * simDt;
      if (this.footstepDist >= 2.2) {
        this.footstepDist = 0;
        const surface =
          biomeInfo.biome === 'blighted_mire'
            ? 'mud'
            : biomeInfo.biome === 'frostpeak_tundra'
              ? 'snow'
              : biomeInfo.biome === 'ruined_urban'
                ? 'stone'
                : 'dirt';
        soundEngine.playFootstep(surface);
        // Hazard glass noise in Quarantine Clinic if not crouching
        const under = this.world.getBlock(this.px, this.py - 0.3, this.pz);
        if (under === 14 && !this.isCrouching) {
          applyNoiseToDirector(this.director, 18, biomeCfg.noiseMultiplier);
        }
      }
    }

    // Update camera rig (True First-Person height + bob + trauma shake + ADS FOV damping)
    const eyeHeight = this.isCrouching || this.slideTimer > 0 ? 1.15 : 1.62;
    const bobY = this.onGround && hSpeed > 0.5 ? Math.sin(this.walkDist * 2.4) * 0.045 : 0;
    const bobX = this.onGround && hSpeed > 0.5 ? Math.cos(this.walkDist * 1.2) * 0.025 : 0;

    this.cameraTrauma = Math.max(0, this.cameraTrauma - realDt * 2.2);
    const shake = this.cameraTrauma * this.cameraTrauma;
    const shakePitch = (Math.random() - 0.5) * shake * 0.08;
    const shakeYaw = (Math.random() - 0.5) * shake * 0.08;

    if (!inCutscene) {
      this.camera.position.set(this.px + bobX, this.py + eyeHeight + bobY, this.pz);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw + shakeYaw;
      this.camera.rotation.x = this.pitch + shakePitch;
      this.camera.rotation.z =
        (this.keys.has('KeyA') ? 0.018 : this.keys.has('KeyD') ? -0.018 : 0) +
        (this.slideTimer > 0 ? -0.08 : 0);

      // Smooth ADS FOV damping
      const activeSlot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
      const activeItem = activeSlot ? ITEM_CATALOG[activeSlot.itemId] : null;
      const adsTargetFov =
        this.isAds && activeItem?.weaponId && FIREARM_WEAPONS[activeItem.weaponId]
          ? FIREARM_WEAPONS[activeItem.weaponId].adsFov
          : wantsSprint
            ? 81
            : 75;
      if (Math.abs(this.camera.fov - adsTargetFov) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, adsTargetFov, 12, realDt);
        this.camera.updateProjectionMatrix();
      }
    }

    // Animate Manny First-Person Weapon Viewmodel (sway, recoil, parry guard, melee hit timing swing!)
    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, realDt);
    const wp = this.viewmodel.weaponPivot;
    const basePosX = this.isAds ? 0.02 : 0.32;
    const basePosY = this.isAds ? -0.17 : -0.28;
    const basePosZ = this.isAds ? -0.36 : -0.52;

    let swingRotX = 0;
    let swingRotY = 0;
    let swingOffZ = 0;

    if (this.combat.parryActiveMs > 0) {
      swingRotY = 0.95;
      swingRotX = 0.25;
      swingOffZ = 0.08;
    } else if (this.combat.phase === 'anticipation') {
      swingRotX = 0.55;
      swingRotY = -0.35;
      swingOffZ = 0.08;
    } else if (this.combat.phase === 'active') {
      swingRotX = -1.15;
      swingRotY = this.combat.comboStep === 2 ? -0.65 : 0.65;
      swingOffZ = -0.18;
    } else if (this.combat.phase === 'recovery') {
      swingRotX = -0.35;
      swingRotY = 0.2;
    }

    wp.position.set(
      THREE.MathUtils.damp(wp.position.x, basePosX + bobX * 0.5, 16, realDt),
      THREE.MathUtils.damp(wp.position.y, basePosY + bobY * 0.6, 16, realDt),
      THREE.MathUtils.damp(wp.position.z, basePosZ + this.recoilOffset + swingOffZ, 18, realDt),
    );
    wp.rotation.x = THREE.MathUtils.damp(wp.rotation.x, swingRotX + this.recoilOffset * 1.4, 20, realDt);
    wp.rotation.y = THREE.MathUtils.damp(wp.rotation.y, swingRotY, 20, realDt);

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= realDt;
      const activeFlash = this.muzzleFlashTimer > 0;
      this.viewmodel.muzzleFlash.visible = activeFlash;
      this.viewmodel.muzzleLight.intensity = activeFlash ? 4.2 : 0;
      this.viewmodel.muzzleFlash.rotation.z += 0.7;
    } else {
      this.viewmodel.muzzleLight.intensity = 0;
    }

    // Raycast targeted voxel for mining/placing highlight
    const lookDir = _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this.targetHit = inCutscene
      ? null
      : this.raycastVoxel(this.px, this.py + eyeHeight, this.pz, lookDir.x, lookDir.y, lookDir.z, 5.4);
    if (this.targetHit) {
      this.blockHighlight.visible = true;
      this.blockHighlight.position.set(
        this.targetHit.bx + 0.5,
        this.targetHit.by + 0.5,
        this.targetHit.bz + 0.5,
      );
    } else {
      this.blockHighlight.visible = false;
    }
  }

  private collidesVoxel(x: number, y: number, z: number): boolean {
    const r = 0.32;
    const h = this.isCrouching ? 1.25 : 1.75;
    for (const ox of [-r, r]) {
      for (const oz of [-r, r]) {
        for (const oy of [0.05, 0.9, h]) {
          if (this.world.isSolid(x + ox, y + oy, z + oz)) return true;
        }
      }
    }
    return false;
  }

  private tryMantle(targetX: number, targetZ: number): boolean {
    // Automatic Vault / Mantle up to 2 voxel blocks high when moving forward
    for (const stepH of [1.05, 2.05]) {
      if (!this.collidesVoxel(targetX, this.py + stepH, targetZ)) {
        if (stepH > 1.5 && this.vy < 1.5 && !this.keys.has('Space')) return false;
        this.py = Math.floor(this.py + stepH);
        this.vy = 1.6;
        return true;
      }
    }
    return false;
  }

  private updateTraps(simDt: number): { powerUsedW: number; firingTurrets: number } {
    let powerUsedW = 0;
    let firingTurrets = 0;

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      const spec = WORLD_TRAPS_CONFIG[trap.trapId];
      powerUsedW += spec.wattage;
      const isPowered = powerUsedW <= this.powerCapacityW || spec.wattage === 0;

      if (trap.cooldown > 0) trap.cooldown = Math.max(0, trap.cooldown - simDt);
      if (trap.lureRemaining > 0) trap.lureRemaining = Math.max(0, trap.lureRemaining - simDt);

      // Animate trap meshes
      if (trap.trapId === 'blade_spinner' && trap.rig.animatedPart && isPowered) {
        trap.rig.animatedPart.rotation.y += 10 * simDt;
      } else if (trap.trapId === 'acoustic_decoy' && trap.rig.animatedPart) {
        const s = 1 + Math.sin(performance.now() * 0.015) * 0.25;
        trap.rig.animatedPart.scale.set(s, s, 1);
      }

      if (!isPowered) continue;

      // Auto Turret 9mm targeting (prioritizes Spitters & Sprinters)
      if (trap.trapId === 'auto_turret_9mm') {
        let bestTarget: ZombieEntity | null = null;
        let bestScore = -1;
        for (const e of this.enemies) {
          if (e.koTimer > 0) continue;
          const dist = Math.hypot(e.x - trap.x, e.z - trap.z);
          if (dist > spec.radius) continue;
          const prio = spec.priorityTargets?.includes(e.archetype) ? 100 : 10;
          const s = prio - dist;
          if (s > bestScore) {
            bestScore = s;
            bestTarget = e;
          }
        }
        if (bestTarget) {
          firingTurrets++;
          if (trap.rig.animatedPart) {
            trap.rig.animatedPart.rotation.y = Math.atan2(
              bestTarget.x - trap.x,
              bestTarget.z - trap.z,
            );
          }
          if (trap.cooldown <= 0) {
            trap.cooldown = spec.cooldownSec;
            this.applyDamageToEnemy(bestTarget, spec.burstDamage, spec.burstPosture, 0, 0, false, false);
            this.spawnParticles(trap.x, trap.y + 0.85, trap.z, 3, '#fde047', 3);
            soundEngine.playFirearm('pistol_9mm');
            applyNoiseToDirector(this.director, spec.noiseRadius, 1.0);
          }
        }
        continue;
      }

      // Area / contact traps
      let exploded = false;
      for (const e of this.enemies) {
        if (e.koTimer > 0) continue;
        const dist = Math.hypot(e.x - trap.x, e.z - trap.z);
        if (dist > spec.radius) continue;

        if (spec.dps > 0) {
          e.hp -= spec.dps * simDt;
          e.posture -= spec.postureDps * simDt;
          if (e.hp <= 0) {
            this.applyDamageToEnemy(e, 1, 0, 0, 0, false, false);
          }
        }

        if (trap.cooldown <= 0 && (spec.burstDamage > 0 || spec.launchVelocity > 0)) {
          if (trap.trapId === 'proximity_mine') {
            exploded = true;
            this.explosionsInMinute += 1;
            soundEngine.playExplosion();
            applyNoiseToDirector(this.director, spec.noiseRadius, 1.0);
            applyMenaceDelta(this.director, spec.menaceSpike);
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
            this.spawnParticles(trap.x, trap.y + 0.4, trap.z, 26, '#f97316', 9.5);
            // AoE blast all nearby enemies
            for (const other of this.enemies) {
              if (other.koTimer > 0) continue;
              if (Math.hypot(other.x - trap.x, other.z - trap.z) <= spec.radius) {
                this.applyDamageToEnemy(other, spec.burstDamage, spec.burstPosture, 0, 0, true, false);
                other.vy = 6.5;
              }
            }
            break;
          } else {
            trap.cooldown = spec.cooldownSec;
            if (spec.launchVelocity > 0) {
              e.vy = spec.launchVelocity;
            }
            if (spec.burstDamage > 0) {
              this.applyDamageToEnemy(e, spec.burstDamage, spec.burstPosture, 0, 0, false, false);
            }
            if (trap.trapId === 'flame_jet') {
              e.burnTimer = 4.0;
              this.spawnParticles(trap.x, trap.y + 0.6, trap.z, 10, '#fb923c', 6);
              if (trap.charges > 0) trap.charges -= 1;
            }
          }
        }
      }

      if (exploded || (spec.singleUse && trap.trapId === 'acoustic_decoy' && trap.lureRemaining <= 0) || trap.charges === 0) {
        this.scene.remove(trap.rig.root);
        this.traps.splice(i, 1);
      }
    }

    return { powerUsedW, firingTurrets };
  }

  private updateEnemies(simDt: number): void {
    // Check if an Acoustic Decoy is actively luring zombies
    const activeDecoy = this.traps.find((t) => t.trapId === 'acoustic_decoy' && t.lureRemaining > 0);
    let minZombieDist = 999;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const spec = ENEMY_ARCHETYPES[e.archetype];

      // KO topple transition
      if (e.koTimer > 0) {
        e.koTimer -= simDt;
        e.rig.body.rotation.x = THREE.MathUtils.damp(e.rig.body.rotation.x, Math.PI / 2, 10, simDt);
        e.rig.root.position.y = Math.max(0, e.y - (0.45 - e.koTimer) * 0.4);
        if (e.koTimer <= 0) {
          this.scene.remove(e.rig.root);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Hit flash visual feedback
      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= simDt;
        const flashOn = e.hitFlashTimer > 0;
        for (const m of e.rig.materials) {
          m.emissiveIntensity = flashOn ? 1.8 : 0.25;
        }
      }

      // Bleed / Burn DoT
      if (e.bleedTimer > 0) {
        e.bleedTimer -= simDt;
        e.hp -= e.bleedDps * simDt;
        if (e.hp <= 0) {
          this.applyDamageToEnemy(e, 1, 0, 0, 0, false, false);
          continue;
        }
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= simDt;
        e.hp -= 14 * simDt;
        if (e.hp <= 0) {
          this.applyDamageToEnemy(e, 1, 0, 0, 0, false, false);
          continue;
        }
      }

      if (e.cooldownTimer > 0) e.cooldownTimer = Math.max(0, e.cooldownTimer - simDt);

      // 1. Staggered priority
      if (e.staggerTimer > 0) {
        e.staggerTimer -= simDt;
        e.rig.body.rotation.z = Math.sin(performance.now() * 0.025) * 0.24;
        (e.rig.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.0;
        continue;
      } else {
        e.rig.body.rotation.z = THREE.MathUtils.damp(e.rig.body.rotation.z, 0, 10, simDt);
      }

      // Target: Acoustic Decoy (within 35m) or Player
      const targetX = activeDecoy && Math.hypot(e.x - activeDecoy.x, e.z - activeDecoy.z) <= 35 ? activeDecoy.x : this.px;
      const targetZ = activeDecoy && Math.hypot(e.x - activeDecoy.x, e.z - activeDecoy.z) <= 35 ? activeDecoy.z : this.pz;

      const dx = targetX - e.x;
      const dz = targetZ - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      if (dist < minZombieDist) minZombieDist = dist;
      let moveX = dx / dist;
      let moveZ = dz / dist;

      // Archetype-distinct movement policies (NOT generic seek!)
      let slowFactor = 1.0;
      for (const trap of this.traps) {
        const tSpec = WORLD_TRAPS_CONFIG[trap.trapId];
        const td = Math.hypot(e.x - trap.x, e.z - trap.z);
        if (td <= tSpec.radius && tSpec.slowRatio > 0) {
          slowFactor = Math.min(slowFactor, 1 - tSpec.slowRatio);
        }
        // Stalkers actively steer around light zones & visible traps!
        if (e.archetype === 'stalker' && td < 4.5 && (tSpec.emitsLight || trap.trapId === 'proximity_mine')) {
          moveX += ((e.x - trap.x) / Math.max(0.5, td)) * 1.6;
          moveZ += ((e.z - trap.z) / Math.max(0.5, td)) * 1.6;
        }
      }

      // Stalkers recoil & flinch from direct tactical flashlight beam within 16m
      if (e.archetype === 'stalker' && dist < 16) {
        const camForward = _v1.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        const targetPos = _v2.set(e.x, e.y + 1.0, e.z);
        if (this.horror.isBeamHittingTarget(this.camera.position, camForward, targetPos, 16)) {
          moveX = -dx / dist;
          moveZ = -dz / dist;
          slowFactor *= 0.55;
        }
      }

      const ringMat = e.rig.telegraphRing.material as THREE.MeshBasicMaterial;

      // Windup attack telegraph in progress
      if (e.windupTimer > 0) {
        e.windupTimer -= simDt;
        ringMat.opacity = 0.85;
        e.rig.leftArm.rotation.x = -Math.PI * 0.85;
        e.rig.rightArm.rotation.x = -Math.PI * 0.85;

        if (e.windupTimer <= 0) {
          ringMat.opacity = 0;
          e.cooldownTimer = spec.cooldownSec;
          releaseAttackToken(this.director, e.id);

          if (e.archetype === 'spitter') {
            this.launchAcidProjectile(e);
          } else if (dist <= spec.attackRange + 0.9 && !activeDecoy) {
            const phaseDamageMult =
              e.archetype === 'apex_colossus'
                ? evaluateColossusPhase(e.hp / e.maxHp).damageMult
                : 1.0;
            this.handleEnemyStrikeOnPlayer(e, Math.round(spec.damage * phaseDamageMult));
          }
        }
        continue;
      } else {
        ringMat.opacity = 0;
      }

      // Policy branching by archetype (+ Crawler & 3-Phase Colossus speed scaling)
      let speed = spec.speed * slowFactor * (e.isCrawler ? 0.45 : 1.0);
      if (e.archetype === 'apex_colossus') {
        speed *= evaluateColossusPhase(e.hp / e.maxHp).speedMult;
      }
      if (e.archetype === 'spitter') {
        // Kiter/Ranged policy: hold 14–20m band, strafe, lob acid with ranged token
        if (dist < 11) {
          moveX = -moveX;
          moveZ = -moveZ;
        } else if (dist <= 20) {
          const perpX = -moveZ * e.flankSign;
          const perpZ = moveX * e.flankSign;
          moveX = perpX;
          moveZ = perpZ;
          speed *= 0.65;
          if (e.cooldownTimer <= 0 && requestAttackToken(this.director, e.id, 'ranged')) {
            e.windupTimer = spec.windupSec;
            soundEngine.playAlertCue('telegraph');
            continue;
          }
        }
      } else if (e.archetype === 'stalker' || e.archetype === 'sprinter') {
        // Orbiter/Flanker: curves wide until within strike zone
        if (dist > 4.5 && dist < 16) {
          const perpX = -moveZ * e.flankSign;
          const perpZ = moveX * e.flankSign;
          moveX = moveX * 0.72 + perpX * 0.68;
          moveZ = moveZ * 0.72 + perpZ * 0.68;
        }
      }

      // Initiate melee windup telegraph when in range & holding a Direct Attack Token
      if (
        e.archetype !== 'spitter' &&
        dist <= spec.attackRange &&
        e.cooldownTimer <= 0 &&
        !activeDecoy
      ) {
        if (requestAttackToken(this.director, e.id, 'direct')) {
          e.windupTimer = spec.windupSec;
          soundEngine.playAlertCue('telegraph');
          continue;
        } else {
          // Circle cleanly while waiting for token slot
          const perpX = -moveZ * e.flankSign;
          const perpZ = moveX * e.flankSign;
          moveX = perpX;
          moveZ = perpZ;
          speed *= 0.6;
        }
      }

      const mLen = Math.hypot(moveX, moveZ) || 1;
      moveX /= mLen;
      moveZ /= mLen;

      // Apply knockback decay + movement
      e.vx = THREE.MathUtils.damp(e.vx, moveX * speed, 8, simDt);
      e.vz = THREE.MathUtils.damp(e.vz, moveZ * speed, 8, simDt);
      e.vy -= 22 * simDt;

      const nx = e.x + e.vx * simDt;
      const nz = e.z + e.vz * simDt;
      const blockedAhead = this.world.isSolid(nx, e.y + 0.5, nz);

      if (!blockedAhead) {
        e.x = nx;
        e.z = nz;
      } else {
        // Sprinter can vault 2 blocks; others climb 1 block; Breaker/Boss demolish voxel walls directly!
        const maxClimb = e.archetype === 'sprinter' ? 2 : 1;
        let climbed = false;
        for (let h = 1; h <= maxClimb; h++) {
          if (!this.world.isSolid(nx, e.y + h + 0.5, nz)) {
            e.y += h;
            e.x = nx;
            e.z = nz;
            climbed = true;
            break;
          }
        }
        if (!climbed) {
          // Breach voxel obstacle using EnemyBlockDPS!
          const bx = Math.floor(nx);
          const by = Math.floor(e.y + 0.6);
          const bz = Math.floor(nz);
          const res = this.world.damageBlock(bx, by, bz, spec.blockDps * simDt, this.mods.fortressBlockHpMult);
          if (res.destroyed) {
            this.rebuildDirtyChunks();
            this.spawnParticles(bx + 0.5, by + 0.5, bz + 0.5, 10, '#787c82', 5);
            soundEngine.playBlockBreak(false);
          }
        }
      }

      const groundY = this.world.getSurfaceY(e.x, e.z);
      e.y += e.vy * simDt;
      if (e.y <= groundY) {
        e.y = groundY;
        e.vy = 0;
      }

      e.yaw = Math.atan2(dx, dz);
      e.rig.root.position.set(e.x, e.y, e.z);
      e.rig.root.rotation.y = e.yaw;

      // Distance-synced limb walk or Crawler posture animation
      e.animPhase += Math.hypot(e.vx, e.vz) * simDt * 2.6;
      const swing = Math.sin(e.animPhase) * 0.55;
      if (e.isCrawler) {
        e.rig.body.rotation.x = THREE.MathUtils.damp(e.rig.body.rotation.x, 1.15, 8, simDt);
        e.rig.body.position.y = THREE.MathUtils.damp(e.rig.body.position.y, -0.45, 8, simDt);
        e.rig.leftLeg.rotation.x = 0.2;
        e.rig.rightLeg.rotation.x = -0.2;
        e.rig.leftArm.rotation.x = -Math.PI * 0.6 - swing * 0.6;
        e.rig.rightArm.rotation.x = -Math.PI * 0.6 + swing * 0.6;
      } else {
        e.rig.leftLeg.rotation.x = swing;
        e.rig.rightLeg.rotation.x = -swing;
        e.rig.leftArm.rotation.x = -Math.PI * 0.32 - swing * 0.35;
        e.rig.rightArm.rotation.x = -Math.PI * 0.32 + swing * 0.35;
      }
    }

    // Dynamic horror heartbeat/drone + proximity zombie growls
    if (this.growlCooldown > 0) this.growlCooldown -= simDt;
    if (minZombieDist < 16 && this.growlCooldown <= 0) {
      soundEngine.playZombieGrowl();
      this.growlCooldown = 5.5 + Math.random() * 4.5;
    }
    const proximityDanger = minZombieDist < 22 ? 1 - minZombieDist / 22 : 0;
    const hpDanger = this.hp < 45 ? (45 - this.hp) / 45 : 0;
    const menaceDanger = this.director.menace / 100;
    const dangerLevel = Math.max(proximityDanger, hpDanger, menaceDanger * 0.85);
    soundEngine.updateHorrorAmbience(dangerLevel, this.phase === 'playing');
  }

  private launchAcidProjectile(e: ZombieEntity): void {
    const mesh = new THREE.Mesh(this.acidGeo, this.acidMat);
    const startY = e.y + 1.4;
    mesh.position.set(e.x, startY, e.z);
    this.scene.add(mesh);

    const dx = this.px - e.x;
    const dy = this.py + 1.1 - startY;
    const dz = this.pz - e.z;
    const dist = Math.hypot(dx, dz) || 1;
    const speed = 15;
    this.acidProjectiles.push({
      mesh,
      x: e.x,
      y: startY,
      z: e.z,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed + 2.4,
      vz: (dz / dist) * speed,
      life: 2.6,
      damage: ENEMY_ARCHETYPES.spitter.damage,
    });
  }

  private updateAcidProjectiles(simDt: number): void {
    for (let i = this.acidProjectiles.length - 1; i >= 0; i--) {
      const p = this.acidProjectiles[i];
      p.life -= simDt;
      p.vy -= 9.5 * simDt;
      p.x += p.vx * simDt;
      p.y += p.vy * simDt;
      p.z += p.vz * simDt;
      p.mesh.position.set(p.x, p.y, p.z);

      const hitPlayer =
        Math.hypot(p.x - this.px, p.z - this.pz) < 0.85 &&
        p.y >= this.py &&
        p.y <= this.py + 1.8;

      if (hitPlayer) {
        if (this.acidImmunityTimer <= 0) {
          this.applyPlayerDamage(p.damage);
        }
        this.spawnParticles(p.x, p.y, p.z, 12, '#a3e635', 4.5);
        this.scene.remove(p.mesh);
        this.acidProjectiles.splice(i, 1);
      } else if (p.life <= 0 || this.world.isSolid(p.x, p.y, p.z)) {
        this.spawnParticles(p.x, p.y, p.z, 8, '#a3e635', 3.5);
        this.scene.remove(p.mesh);
        this.acidProjectiles.splice(i, 1);
      }
    }
  }

  private handleEnemyStrikeOnPlayer(e: ZombieEntity, incomingDamage: number): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const weaponId = slot ? ITEM_CATALOG[slot.itemId]?.weaponId || 'katana' : 'katana';
    const res = resolveIncomingAttack(this.combat, incomingDamage, weaponId, this.mods);

    if (res.outcome === 'perfect_parry') {
      this.stamina = Math.min(this.maxStamina, this.stamina + res.staminaRecovered);
      applyMenaceDelta(this.director, res.menaceDelta);
      e.staggerTimer = 3.5;
      this.parryFlash = 0.65;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      soundEngine.playPerfectParry();
      this.gamepad.rumble(0.85, 0.55, 170);
      this.dialogue.triggerBark('perfect_parry', 10);
      this.spawnParticles(e.x, e.y + 1.2, e.z, 20, '#38bdf8', 6.5);
      this.showToast('PERFECT PARRY! Attacker Staggered · -6 Menace');
      return;
    }

    if (res.outcome === 'perfect_dodge') {
      this.stamina = Math.min(this.maxStamina, this.stamina + res.staminaRecovered);
      applyMenaceDelta(this.director, res.menaceDelta);
      this.parryFlash = 0.35;
      this.showToast(
        this.combat.deadeyeRemainingMs > 0
          ? 'TACTICAL DEADEYE · Slow-Mo Active!'
          : 'PHANTOM DODGE!',
      );
      return;
    }

    this.applyPlayerDamage(res.damageTaken);
  }

  private applyPlayerDamage(amount: number): void {
    if (this.cinematics.state.playerInvulnerable) return;
    this.timeSinceCombat = 0;
    this.hp -= amount;
    this.damageFlash = 0.75;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
    this.gamepad.rumble(0.78, 0.45, 140);
    applyDamageToMenace(this.director, amount, this.maxHp);
    soundEngine.playAlertCue('hurt');

    // Tactical Deadeye triggers below 30% HP
    if (
      this.hp > 0 &&
      this.hp / this.maxHp < 0.3 &&
      this.mods.hasTacticalDeadeye &&
      this.combat.deadeyeCooldownMs <= 0
    ) {
      this.combat.deadeyeRemainingMs = 2500;
      this.combat.deadeyeCooldownMs = 30_000;
      this.showToast('TACTICAL DEADEYE TRIGGERED!');
    }

    // Unbreakable Will Capstone: survive lethal blow at 1 HP once per 5m
    if (
      this.hp <= 0 &&
      this.mods.hasUnbreakableWill &&
      this.combat.unbreakableWillCooldownMs <= 0
    ) {
      this.hp = 1;
      this.combat.unbreakableWillCooldownMs = 300_000;
      applyMenaceDelta(this.director, -20);
      for (const e of this.enemies) {
        if (Math.hypot(e.x - this.px, e.z - this.pz) < 5.5) {
          e.staggerTimer = 3.0;
        }
      }
      soundEngine.playAlertCue('fury');
      this.showToast('UNBREAKABLE WILL · Survived at 1 HP (-20 Menace)!');
      return;
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.phase = 'gameover';
      document.body.dataset.state = 'gameover';
      document.exitPointerLock?.();
      this.emitHud();
    }
  }

  private updateAtmosphereAndDirector(realDt: number, firingTurrets: number): void {
    // 20-minute day/night cycle (1200 seconds = 24 hours)
    this.timeOfDaySec = (this.timeOfDaySec + realDt) % 1200;
    const hours = (this.timeOfDaySec / 1200) * 24;
    const sunAngle = ((hours - 6) / 24) * Math.PI * 2;
    const sunY = Math.sin(sunAngle);
    const dayFactor = THREE.MathUtils.clamp((sunY + 0.15) / 0.85, 0.12, 1.0);

    this.sunLight.position.set(
      this.px + Math.cos(sunAngle) * 55,
      Math.max(12, Math.sin(sunAngle) * 55),
      this.pz + 24,
    );
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.intensity = this.director.isBloodMoon ? 1.35 : 0.45 + dayFactor * 1.5;
    this.sunLight.color.set(this.director.isBloodMoon ? '#ff6b57' : '#fff2d6');
    this.hemiLight.intensity = 0.3 + dayFactor * 0.5;

    // Smooth biome atmosphere & fog color blend + 3D volumetric Minecraft clouds
    const biomeId = sampleBiomeAt(this.px, this.pz, this.world.seed).biome;
    const biomeCfg = BIOMES[biomeId];
    _color.set(this.director.isBloodMoon ? '#4a1b1f' : biomeCfg.fogColor);
    _color.multiplyScalar(0.35 + dayFactor * 0.65);
    this.fog.color.lerp(_color, 1 - Math.exp(-2 * realDt));
    this.fog.density = THREE.MathUtils.damp(this.fog.density, biomeCfg.fogDensity, 2, realDt);
    (this.scene.background as THREE.Color).copy(this.fog.color);
    this.skyAndClouds.update(
      realDt,
      this.camera.position,
      sunAngle,
      dayFactor,
      this.director.isBloodMoon,
      biomeId === 'blighted_mire',
      biomeCfg.fogColor,
      biomeCfg.skyColor,
    );

    // Decay explosions-per-minute counter
    this.explosionDecayTimer += realDt;
    if (this.explosionDecayTimer >= 60) {
      this.explosionDecayTimer = 0;
      this.explosionsInMinute = 0;
    }

    if (this.phase !== 'playing') return;

    this.timeSinceCombat += realDt;
    const isNight = hours < 5.5 || hours > 19.5;
    const baseHeat = calculateBaseHeat({
      generators: 1,
      activeForges: 0,
      firingTurrets,
      explosionsPerMin: this.explosionsInMinute,
    });

    const snapshots = this.enemies
      .filter((e) => e.koTimer <= 0)
      .map((e) => {
        const d = Math.hypot(e.x - this.px, e.z - this.pz);
        return {
          id: e.id,
          archetype: e.archetype,
          distance: d,
          hasLineOfSight: d < 22,
        };
      });

    const reserveAmmo = countItem(this.inventory, 'ammo_pack');
    const dirRes = tickAIDirector(
      this.director,
      {
        dt: realDt,
        enemies: snapshots,
        playerHpRatio: this.hp / this.maxHp,
        playerAmmoRatio: Math.min(1, reserveAmmo / 60),
        timeSinceCombatSec: this.timeSinceCombat,
        isStealthInShelter: this.isCrouching && this.timeSinceCombat > 6,
        biomeNightMenaceBonus: isNight ? biomeCfg.nightMenaceBonus : 0,
        baseHeat,
      },
      snapshots.length,
    );

    if (dirRes.bloodMoonTriggered) {
      soundEngine.playAlertCue('blood_moon');
      this.dialogue.triggerBark('blood_moon', 15);
      this.showToast(`BLOOD MOON · WAVE ${this.director.wave}! Apex Colossus Inbound!`);
    } else if (dirRes.phaseChanged) {
      if (this.director.state === 'Peak') {
        this.showToast(`AI DIRECTOR: PEAK HORDE (Wave ${this.director.wave})`);
      } else if (this.director.state === 'Relax') {
        this.showToast('AI DIRECTOR: RELAX WINDOW · Repair, Craft & Heal');
      }
    }

    const cap = calculateConcurrentCap(this.director.wave, this.quality);
    if (dirRes.shouldSpawn && snapshots.length < cap) {
      const arch = pickArchetypeForWave(
        this.director.wave,
        this.director.waveBudgetRemaining,
        this.director.isBloodMoon,
        biomeCfg.dominantEnemies,
      );
      if (arch) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 20 + Math.random() * 14;
        const sx = Math.max(-28, Math.min(42, this.px + Math.cos(angle) * dist));
        const sz = Math.max(-28, Math.min(42, this.pz + Math.sin(angle) * dist));
        this.spawnEnemyAt(arch, sx, sz);
        this.director.waveBudgetRemaining -= ENEMY_ARCHETYPES[arch].cost;
        this.director.waveSpawnedCount += 1;
        this.director.spawnCooldownSec = this.director.state === 'Peak' ? 2.0 : 5.2;
      }
    }
  }

  private showToast(msg: string): void {
    this.toastMsg = msg;
    this.toastTimer = 3.2;
  }

  private emitHud(): void {
    const slot = this.inventory.hotbar[this.inventory.activeHotbarIndex];
    const item = slot ? ITEM_CATALOG[slot.itemId] : null;
    const fw = item?.weaponId ? FIREARM_WEAPONS[item.weaponId] : undefined;
    const biomeId = sampleBiomeAt(this.px, this.pz, this.world.seed).biome;
    const powerUsedW = this.traps.reduce((s, t) => s + WORLD_TRAPS_CONFIG[t.trapId].wattage, 0);
    const activeChapter = getCurrentChapter(this.campaign);
    const targetPoi = this.world.pois.find((p) => p.id === activeChapter.targetPoi) ?? null;
    const targetPoiDef = POIS.find((p) => p.id === activeChapter.targetPoi) ?? null;

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      furyMeter: Math.round(this.combat.furyMeter),
      unleashedFurySec: Number((this.combat.unleashedFuryRemainingMs / 1000).toFixed(1)),
      deadeyeSec: Number((this.combat.deadeyeRemainingMs / 1000).toFixed(1)),
      parryActive: this.combat.parryActiveMs > 0,
      riposteReady: this.combat.riposteReadyTimerMs > 0,
      comboStep: this.combat.comboStep,
      meleePhase: this.combat.phase,
      ammoInMag: fw ? (slot?.ammoInMag ?? fw.magSize) : 0,
      magSize: fw ? fw.magSize : 0,
      reserveAmmo: countItem(this.inventory, 'ammo_pack'),
      isReloading: this.reloadTimer > 0,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      flashlightOn: this.flashlightOn,
      mouseSensitivity: this.mouseSensitivity,
      menace: Math.round(this.director.menace),
      directorState: this.director.state,
      wave: this.director.wave,
      isBloodMoon: this.director.isBloodMoon,
      activeEnemies: this.enemies.filter((e) => e.koTimer <= 0).length,
      kills: this.kills,
      score: this.score,
      bestScore: this.bestScore,
      xp: this.xp,
      level: this.level,
      skillPoints: this.skillPoints,
      biome: biomeId,
      biomeName: BIOMES[biomeId].name,
      timeOfDayHours: (this.timeOfDaySec / 1200) * 24,
      baseHeat: Math.round(this.director.baseHeat),
      powerUsedW,
      powerCapacityW: this.powerCapacityW,
      fps: this.currentFps,
      activeHotbarIndex: this.inventory.activeHotbarIndex,
      hotbar: this.inventory.hotbar.map((s) => (s ? { ...s } : null)),
      grid: this.inventory.grid.map((s) => (s ? { ...s } : null)),
      unlockedSkills: [...this.unlockedSkills],
      playerX: Math.round(this.px),
      playerY: Math.round(this.py),
      playerZ: Math.round(this.pz),
      playerYaw: this.yaw,
      enemyBlips: this.enemies
        .filter((e) => e.koTimer <= 0)
        .map((e) => ({ dx: e.x - this.px, dz: e.z - this.pz, archetype: e.archetype })),
      poiBlips: this.world.pois.map((p) => ({ id: p.id, dx: p.cx - this.px, dz: p.cz - this.pz })),
      toast: this.toastTimer > 0 ? this.toastMsg : null,
      damageFlash: this.damageFlash,
      parryFlash: this.parryFlash,
      hitMarker: this.hitMarkerTimer > 0 ? this.hitMarker : 'none',
      targetBlockInfo: this.targetHit
        ? `${BLOCK_DEFINITIONS[this.targetHit.block].name} (${BLOCK_DEFINITIONS[this.targetHit.block].maxHp} HP)`
        : null,
      quality: this.quality,
      isPointerLocked: this.isPointerLocked,
      campaignChapter: activeChapter,
      campaignChapterIndex: this.campaign.chapterIndex,
      campaignTotalChapters: CAMPAIGN_CHAPTERS.length,
      campaignVictory: this.campaign.completed,
      campaignTarget:
        targetPoi && targetPoiDef
          ? {
              x: targetPoi.cx,
              z: targetPoi.cz,
              dist: Math.round(Math.hypot(targetPoi.cx - this.px, targetPoi.cz - this.pz)),
              label: targetPoiDef.name,
            }
          : null,
      radioTransmission:
        this.activeRadio && this.activeRadio.timer > 0
          ? {
              speaker: this.activeRadio.speaker,
              textAr: this.activeRadio.textAr,
              textEn: this.activeRadio.textEn,
            }
          : null,
      activeLoreNote: this.activeLoreNote,
      // Next-Gen AAA Systems Snapshot
      lang: this.dialogue.lang,
      cinematic: { ...this.cinematics.state },
      subtitle: this.dialogue.subtitle ? { ...this.dialogue.subtitle } : null,
      interactiveDialogue: this.dialogue.interactive
        ? {
            ...this.dialogue.interactive,
            choices: this.dialogue.interactive.choices.map((c) => ({ ...c })),
          }
        : null,
      horror: { ...this.horror.state, keysHeld: [...this.horror.state.keysHeld] },
      questActId: this.quests.state.currentActId,
      questActTitle:
        this.quests.getCurrentAct()?.title?.[this.dialogue.lang] ??
        this.quests.getCurrentAct()?.title?.en ??
        'Act I',
      questActSummary:
        this.quests.getCurrentAct()?.summary?.[this.dialogue.lang] ??
        this.quests.getCurrentAct()?.summary?.en ??
        '',
      questObjectives: this.quests.getActiveObjectives(this.dialogue.lang),
      completedActs: [...this.quests.state.completedActs],
      activeSideContracts: [...this.quests.state.activeSideContracts],
      completedSideContracts: [...this.quests.state.completedSideContracts],
      discoveredNotes: [...this.quests.state.discoveredNotes],
      discoveredBestiary: [...this.quests.state.discoveredBestiary],
      endingReached: this.quests.state.endingReached,
    });
  }

  // Software-WebGL paced frame scheduler (prevents SwiftShader from starving Playwright/CPU)
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const realDt = Math.min(Math.max(rawDt, 0.001), 0.05);

    // Real measured FPS rolling average
    if (rawDt > 0.001) {
      this.fpsSamples.push(1 / rawDt);
      if (this.fpsSamples.length > 24) this.fpsSamples.shift();
      this.currentFps = Math.round(
        this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length,
      );
    }

    if (this.phase === 'title') {
      // Unobstructed elevated aerial vista framing Gas Station, Pinewood Forest, and open horizon
      this.titleAngle += realDt * 0.12;
      const radius = 21;
      this.camera.position.set(
        2 + Math.cos(this.titleAngle) * radius,
        27 + Math.sin(this.titleAngle * 1.4) * 1.6,
        -16 + Math.sin(this.titleAngle) * radius,
      );
      this.camera.lookAt(0, 12, -16);
      this.updateAtmosphereAndDirector(realDt, 0);
    } else if (this.phase === 'playing') {
      const combatRes = tickCombatFury(this.combat, realDt, this.stamina, this.mods);
      if (combatRes.bufferedStaminaSpent > 0) {
        this.stamina = Math.max(0, this.stamina - combatRes.bufferedStaminaSpent);
        soundEngine.playMeleeSwing(false);
      }
      if (combatRes.enteredActiveFrame) {
        this.performActiveMeleeSweep();
      }

      // Horror Survival System (Flashlight battery drain/recharge/flicker + Sanity/Dread)
      let nearestStalkerDist = 999;
      for (const e of this.enemies) {
        if (e.koTimer <= 0 && e.archetype === 'stalker') {
          const d = Math.hypot(e.x - this.px, e.z - this.pz);
          if (d < nearestStalkerDist) nearestStalkerDist = d;
        }
      }
      const hours = (this.timeOfDaySec / 1200) * 24;
      const isDark = hours < 6 || hours > 19.5;
      this.horror.update(realDt, this.director.menace, this.hp / this.maxHp, isDark, nearestStalkerDist);
      this.flashlightOn = this.horror.state.flashlightOn;
      this.flashlight.intensity = this.horror.state.flashlightOn
        ? 2.4 * this.horror.state.flickerIntensity
        : 0;
      if (this.horror.state.battery < 22 && this.horror.state.flashlightOn) {
        this.dialogue.triggerBark('battery_low', 22);
      }
      if (this.stalkerCaptionCooldown > 0) this.stalkerCaptionCooldown -= realDt;
      if (nearestStalkerDist < 14 && this.stalkerCaptionCooldown <= 0) {
        this.dialogue.triggerBark('stalker_near', 20);
        this.dialogue.showSoundCaption('همس وحركة سريعة في الظلام', 'Whispers skittering in the dark', 2.4);
        this.stalkerCaptionCooldown = 14;
      }

      // Live Walk-and-Talk Radio Comms (pauses during Peak combat, resumes naturally)
      this.dialogue.update(realDt, this.director.state === 'Peak');

      // Real-Time Seamless Cutscene & Dynamic Finisher Camera Director
      const eyeHeight = this.isCrouching || this.slideTimer > 0 ? 1.15 : 1.62;
      _v3.set(this.px, this.py + eyeHeight, this.pz);
      const inCutscene = this.cinematics.update(
        realDt,
        this.camera,
        _v3,
        this.yaw,
        this.pitch,
        75,
        this.keys.has('Space'),
      );

      const simDt = realDt * combatRes.simTimeScale * this.cinematics.state.timeScale;
      this.updatePlayer(simDt, realDt, inCutscene);
      const { firingTurrets } = this.updateTraps(simDt);
      this.updateEnemies(simDt);
      this.updateAcidProjectiles(simDt);
      this.updateParticles(realDt);
      this.updateAtmosphereAndDirector(realDt, firingTurrets);

      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - realDt * 2.2);
      if (this.parryFlash > 0) this.parryFlash = Math.max(0, this.parryFlash - realDt * 2.6);
      if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - realDt);
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - realDt);
      if (this.activeRadio && this.activeRadio.timer > 0) {
        this.activeRadio.timer = Math.max(0, this.activeRadio.timer - realDt);
        if (this.activeRadio.timer <= 0) this.activeRadio = null;
      }

      this.hudEmitAccum += realDt;
      if (this.hudEmitAccum >= 0.1) {
        // Throttled <= 10Hz HUD updates so React reconciliation never interferes with 60fps rendering
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    soundEngine.updateHorrorAmbience(0, false);
    document.exitPointerLock?.();

    for (const m of this.chunkMeshes.values()) {
      m.geometry.dispose();
    }
    this.chunkMeshes.clear();
    this.skyAndClouds.dispose();
    this.pbr.dispose();
    this.acidGeo.dispose();
    this.acidMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
