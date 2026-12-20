import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  DEFAULT_LOADOUT,
  PICKAXES,
  RARITY_COLORS,
  TUTORIAL_STEPS,
} from './catalog';
import {
  applyFortniteConsumable,
  applyShieldAndHpDamage,
  computeAiShotSolution,
  computeAiSteerPoint,
  computeBattleBusPose,
  computeFighterStats,
  computeNextLaserRadius,
  computeReloadRebootState,
  computeStormPhase,
  createStartingCombatState,
  cycleBuildMaterialOrder,
  cycleBuildShape,
  findAimAssistTarget,
  getBuildMaterialStats,
  getBuildPieceSurfaceY,
  getGunDef,
  getHealConfig,
  getRarityColorHex,
  getRarityMultiplier,
  getTerrainHeightAt,
  hasLineOfSight,
  LASER_MIN_RADIUS,
  LASER_SHRINK_PER_SEC,
  LASER_START_RADIUS,
  MAX_STORM_PHASES,
  performMagReload,
  resolveBuildPieceHorizontal,
  sanitizeMatchParticipants,
  shouldAiPrioritizeCombat,
  snapToBuildGrid,
  traceBulletSegment,
} from './rules';
import { createSafeWebGLRenderer, detectSoftwareGl } from './webglSupport';
import { buildArena3D, BuiltArenaScene } from './threeArena';
import { animateFighterRig, buildFighterRig3D, FighterPose, FighterRig3D } from './threeFighter';
import {
  BuildShape,
  BuiltWallSegment,
  ChestSpawn,
  CombatHeuristics,
  CombatSnapshot,
  EmoteId,
  FighterLoadout,
  FloatingDamageEvent,
  GunId,
  HarvestNode,
  HealItemId,
  HotbarItem,
  HotbarSlot,
  KillFeedEntry,
  LootPickupMode,
  LootSpawn,
  MapBiome,
  MatchMode,
  MatchParticipant,
  MaterialType,
  MovementItemId,
  NametagProjection,
  RarityTier,
  SkyPhase,
} from './types';

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  forward: boolean;
  back: boolean;
  jump: boolean;
  sprint: boolean;
  slide: boolean;
  shoot: boolean;
  reload: boolean;
  light: boolean;
  heavy: boolean;
  pickaxe: boolean;
  slot1: boolean;
  slot2: boolean;
  slot3: boolean;
  slot4: boolean;
  slot5: boolean;
  slot6: boolean;
  swapHeal: boolean;
  build: boolean;
  toggleBuild: boolean;
  cycleBuild: boolean;
  cycleMaterial: boolean;
  setBuildWall: boolean;
  setBuildStairs: boolean;
  setBuildFloor: boolean;
  setBuildCone: boolean;
  pickupLoot: boolean;
  interactChest: boolean;
  parry: boolean;
}

interface ActiveLootState extends LootSpawn {
  active: boolean;
  respawnTimer: number;
  dynamic?: boolean;
}

interface ActiveChestState extends ChestSpawn {
  active: boolean;
  respawnTimer: number;
}

interface BulletProjectile {
  active: boolean;
  ownerId: string;
  weaponName: string;
  rarity: RarityTier;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  life: number;
  color: number;
}

interface WorldDamagePopup {
  id: number;
  wx: number;
  wy: number;
  wz: number;
  amount: number;
  isCrit: boolean;
  isShield: boolean;
  age: number;
}

interface SimFighter {
  id: string;
  callsign: string;
  team: number;
  isLocalPlayer: boolean;
  accountLevel: number;
  loadout: FighterLoadout;
  heuristics: Partial<CombatHeuristics>;
  rig: FighterRig3D;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  stamina: number;
  sprinting: boolean;
  slideTimer: number;
  skyPhase: SkyPhase;
  busDropTime: number;
  pose: FighterPose;
  actionTimer: number;
  actionDuration: number;
  attackIndex: number;
  attackWindup: number;
  attackPending: 'none' | 'light' | 'heavy' | 'pickaxe';
  attackHitDelivered: boolean;
  parryTimer: number;
  stunTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  hitFlash: number;
  muzzleFlashTimer: number;
  combo: number;
  comboTimer: number;
  stridePhase: number;
  grounded: boolean;
  // Fortnite 6-slot loadout + Build Materials
  activeSlot: HotbarSlot;
  gunId: GunId | null;
  gunRarity: RarityTier;
  magAmmo: number;
  reserveAmmo: number;
  secondaryGunId: GunId | null;
  secondaryGunRarity: RarityTier;
  secondaryMagAmmo: number;
  secondaryReserveAmmo: number;
  fireCooldown: number;
  reloading: boolean;
  reloadTimer: number;
  reloadDuration: number;
  movementItem: MovementItemId;
  grapplerCharges: number;
  bunkerCharges: number;
  grappleActive: boolean;
  grappleTimer: number;
  grappleTargetX: number;
  grappleTargetY: number;
  grappleTargetZ: number;
  activeHeal: HealItemId;
  miniShields: number;
  bigShields: number;
  bandages: number;
  medkits: number;
  chugSplashes: number;
  healRocks: number;
  healing: boolean;
  healTimer: number;
  healDuration: number;
  materials: {
    wood: number;
    brick: number;
    metal: number;
  };
  activeMaterial: MaterialType;
  buildMode: boolean;
  buildCooldown: number;
  buildShape: BuildShape;
  // Intelligent AI state
  aiPolicy: 'looter' | 'hunter' | 'tactician';
  aiThinkTimer: number;
  aiJumpCooldown: number;
  aiStrafeDir: number;
  aiBurstTimer: number;
  aiBurstShotsLeft: number;
  aiAggroTimer: number;
  aiLootTargetId: string | null;
  aiChestTargetId: string | null;
  aiPatrolX: number;
  aiPatrolZ: number;
  aiPatrolTimer: number;
  aiStuckTimer: number;
  aiUnstuckTimer: number;
  aiUnstuckAngle: number;
  aiLosTimer: number;
  aiHasLos: boolean;
  aiAnimAccum: number;
  aiLastX: number;
  aiLastZ: number;
  stats: ReturnType<typeof computeFighterStats>;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: number;
}

export interface MatchStartConfig {
  mode: MatchMode;
  islandSeed: number;
  participants: MatchParticipant[];
  initialHpRatio?: number;
  lootPickupMode?: LootPickupMode;
  quickDrop?: boolean;
  isServerAuthoritative?: boolean;
  onSendInput?: (input: {
    moveX: number;
    moveZ: number;
    yaw: number;
    aimPitch: number;
    jump: boolean;
    shoot: boolean;
    reload: boolean;
    attack?: 'light' | 'heavy';
    useSlot2?: boolean;
    useSlot3?: HealItemId;
    build?: boolean;
    buildShape?: BuildShape;
    pickupLoot?: boolean;
    lootPickupMode?: LootPickupMode;
    parry: boolean;
  }) => void;
  onMatchEnd?: (result: {
    won: boolean;
    winnerId: string | null;
    winnerCallsign: string | null;
    rivalId: string;
    rivalCallsign: string;
    rivalLevel: number;
    rivalLoadout: FighterLoadout;
    damageDealt: number;
    parriesLanded: number;
    knockdown: boolean;
    hpRatioRemaining: number;
    xpEarned: number;
    goldEarned: number;
    crownsEarned: number;
    killsEarned: number;
    heuristicsSample: {
      aggression: number;
      jumpRate: number;
      kickRatio: number;
      parryReflex: number;
      dashFrequency: number;
    };
  }) => void;
}

// Pre-allocated scratch math helpers (Zero-GC loop)
const _camGoal = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyColor = new THREE.Color();

function createVirtualInputDefault(): VirtualInputState {
  return {
    left: false,
    right: false,
    forward: false,
    back: false,
    jump: false,
    sprint: false,
    slide: false,
    shoot: false,
    reload: false,
    light: false,
    heavy: false,
    pickaxe: false,
    slot1: false,
    slot2: false,
    slot3: false,
    slot4: false,
    slot5: false,
    slot6: false,
    swapHeal: false,
    build: false,
    toggleBuild: false,
    cycleBuild: false,
    cycleMaterial: false,
    setBuildWall: false,
    setBuildStairs: false,
    setBuildFloor: false,
    setBuildCone: false,
    pickupLoot: false,
    interactChest: false,
    parry: false,
  };
}

export class Arena3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private fallbackCanvas: HTMLCanvasElement | null = null;
  private contextLost = false;
  private envTex: THREE.Texture | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private arena: BuiltArenaScene | null = null;
  private fighters: SimFighter[] = [];
  private lootStates: ActiveLootState[] = [];
  private chestStates: ActiveChestState[] = [];
  private harvestNodes: HarvestNode[] = [];
  private builtWalls: BuiltWallSegment[] = [];
  private wallIdCounter = 0;
  private dynamicLootCounter = 0;

  private sparkMesh: THREE.InstancedMesh;
  private sparks: SparkParticle[] = [];
  private bulletMesh: THREE.InstancedMesh;
  private bullets: BulletProjectile[] = [];
  private grappleLine: THREE.Line;
  private grapplePositions: Float32Array;
  private targetLockRing: THREE.Mesh;
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;
  private raycaster = new THREE.Raycaster();

  private frameId = 0;
  private afterDrawTimer = 0;
  private destroyed = false;
  private paused = false;
  private lastTime = 0;
  private elapsed = 0;
  private camLookInitialized = false;

  private mode: MatchMode = 'exhibition';
  private compact = false;
  private zeroBuildMode = false;
  private lootPickupMode: LootPickupMode = 'manual';
  private islandSeed = 1;
  private phase: 'countdown' | 'active' | 'finished' = 'active';
  private countdownTimer = 0;
  private busProgress = 0;
  private stormPhase = 1;
  private stormCenterX = 0;
  private stormCenterZ = 0;
  private stormPhaseSecondsLeft = 62;
  private laserRadius = LASER_START_RADIUS;
  private laserMinRadius = LASER_MIN_RADIUS;
  private laserShrinkRate = LASER_SHRINK_PER_SEC;
  private stormDamagePerSec = 2;
  private reloadRebootsRemaining = 2;
  private rebootTimer = 0;

  private hitstopTimer = 0;
  private trauma = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  private damagePopups: WorldDamagePopup[] = [];
  private damagePopupCounter = 0;
  private killFeed: KillFeedEntry[] = [];
  private totalKills = 0;
  private xpEarned = 0;
  private goldEarned = 0;
  private crownsHeld = 0;

  private cameraYaw = 0;
  private cameraPitch = 0.05;
  private landscapeRotated = false;
  private resizeObserver: ResizeObserver | null = null;
  private pointerDragging = false;
  private pointerButton = 0;
  private pointerType = 'mouse';
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mouseHoldFire = false;
  private mouseHoldDuration = 0;
  private lastClickAimYaw: number | null = null;
  private lastClickAimPitch: number | null = null;
  private adsHeld = false;
  private rmbDownAt = 0;
  private lobbyEmoteActive = false;
  private lobbyEmoteId: EmoteId = 'em_boogie';
  private lobbyEmoteElapsed = 0;
  private matchEmoteTimer = 0;
  private activeLlamaIds = new Set<string>();
  private activeBarrelIds = new Set<string>();
  private thankedBusDriver = false;
  private chestsOpenedCount = 0;
  private harvestedTotal = 0;
  private activeHarvestHighlightId: string | null = null;

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private queuedShapeCycles = 0;
  private queuedMaterialCycles = 0;
  private virtualInput: VirtualInputState = createVirtualInputDefault();
  private prevVirtualInput: VirtualInputState = createVirtualInputDefault();

  private config: MatchStartConfig | null = null;
  private onSnapshot: (snap: CombatSnapshot) => void;
  private lastSnapEmit = 0;
  private damageDealt = 0;
  private parriesLanded = 0;
  private matchEndDispatched = false;

  // Tutorial progress tracking
  private tutorialStep = 0;
  private tutorialMoveDist = 0;
  private tutorialShotCount = 0;
  private tutorialReloaded = false;
  private tutorialLightHit = false;
  private tutorialHeavyHit = false;
  private tutorialGrappled = false;
  private tutorialBuilt = false;
  private tutorialHealed = false;
  private tutorialDone = false;

  // Heuristic counters
  private lightCount = 0;
  private heavyCount = 0;
  private jumpCount = 0;
  private parryAttempts = 0;
  private dashCount = 0;

  // Active map biome
  private biome: MapBiome = 'emerald';

  // Lights
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  constructor(container: HTMLElement, onSnapshot: (snap: CombatSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7AC9FF');
    this.scene.fog = new THREE.FogExp2('#8BD8FF', 0.00145);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 780);
    this.camera.position.set(0, 6, 14);

    this.renderer = createSafeWebGLRenderer({
      antialias: !this.isSoftwareGl,
      onContextLost: () => {
        this.contextLost = true;
      },
      onContextRestored: () => {
        this.contextLost = false;
      },
    });

    if (this.renderer) {
      // Capped at 1.25 for crisp visuals with much lower VRAM/RAM usage on 8GB machines
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 1.25));
      this.renderer.setSize(width, height);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.22;
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.domElement.style.display = 'block';
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.renderer.domElement.style.touchAction = 'none';
      this.container.appendChild(this.renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = 0.74;
      pmrem.dispose();
    } else {
      const fb = document.createElement('canvas');
      fb.width = width;
      fb.height = height;
      fb.style.display = 'block';
      fb.style.width = '100%';
      fb.style.height = '100%';
      fb.style.touchAction = 'none';
      this.fallbackCanvas = fb;
      this.container.appendChild(fb);
    }

    // Golden-hour Fortnite Battle Royale daylight
    this.hemiLight = new THREE.HemisphereLight('#BAE6FD', '#22A947', 1.38);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF3D6', 2.65);
    this.keyLight.position.set(62, 84, 52);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
      this.keyLight.shadow.camera.near = 5;
      this.keyLight.shadow.camera.far = 230;
      this.keyLight.shadow.camera.left = -85;
      this.keyLight.shadow.camera.right = 85;
      this.keyLight.shadow.camera.top = 85;
      this.keyLight.shadow.camera.bottom = -85;
      this.keyLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#60A5FA', 0.86);
    this.rimLight.position.set(-48, 44, -56);
    this.scene.add(this.rimLight);

    // Pre-allocated Spark Particle InstancedMesh (96 sparks)
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, 96);
    this.sparkMesh.frustumCulled = false;
    for (let i = 0; i < 96; i++) {
      this.sparks.push({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, color: 0xf59e0b });
      _dummyMatrix.makeScale(0, 0, 0);
      this.sparkMesh.setMatrixAt(i, _dummyMatrix);
      this.sparkMesh.setColorAt(i, _dummyColor.setHex(0xf59e0b));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sparkMesh);

    // Pre-allocated Bullet Projectile Tracer InstancedMesh (128 bullets for 50-player firefights)
    const bulletGeo = new THREE.BoxGeometry(0.12, 0.12, 1.05);
    const bulletMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.bulletMesh = new THREE.InstancedMesh(bulletGeo, bulletMat, 128);
    this.bulletMesh.frustumCulled = false;
    for (let i = 0; i < 128; i++) {
      this.bullets.push({
        active: false,
        ownerId: '',
        weaponName: 'Tactical Pistol',
        rarity: 'common',
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        damage: 15,
        life: 0,
        color: 0xf59e0b,
      });
      _dummyMatrix.makeScale(0, 0, 0);
      this.bulletMesh.setMatrixAt(i, _dummyMatrix);
      this.bulletMesh.setColorAt(i, _dummyColor.setHex(0xf59e0b));
    }
    this.bulletMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.bulletMesh);

    // Pre-allocated Grappler Tether Line
    this.grapplePositions = new Float32Array(6);
    const grappleGeo = new THREE.BufferGeometry();
    grappleGeo.setAttribute('position', new THREE.BufferAttribute(this.grapplePositions, 3));
    const grappleMat = new THREE.LineBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.95 });
    this.grappleLine = new THREE.Line(grappleGeo, grappleMat);
    this.grappleLine.visible = false;
    this.grappleLine.frustumCulled = false;
    this.scene.add(this.grappleLine);

    // Target Lock-On Ring under nearest opponent
    this.targetLockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.9, 24),
      new THREE.MeshBasicMaterial({ color: '#EF4444', transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    this.targetLockRing.rotation.x = -Math.PI / 2;
    this.targetLockRing.visible = false;
    this.scene.add(this.targetLockRing);

    // Expanding shockwave ring on impacts/builds
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.0, 28),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
    );
    this.shockwaveRing.rotation.x = -Math.PI / 2;
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    this.bindEvents();
    this.startExhibition(1, DEFAULT_LOADOUT);
    this.startLoop();
  }

  public setLandscapeRotated(rotated: boolean): void {
    this.landscapeRotated = rotated;
    setTimeout(() => this.handleResize(), 20);
  }

  private get activeCanvas(): HTMLElement | null {
    return this.renderer?.domElement ?? this.fallbackCanvas;
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.setSize(w, h);
    } else if (this.fallbackCanvas) {
      this.fallbackCanvas.width = w;
      this.fallbackCanvas.height = h;
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);

    const dom = this.activeCanvas;
    if (dom) {
      dom.addEventListener('pointerdown', this.onPointerDown);
      dom.addEventListener('contextmenu', this.onContextMenu);
    }
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.mode !== 'exhibition') {
      e.preventDefault();
    }
    if (!this.keysHeld.has(e.code)) {
      if (e.code === 'KeyN' && this.mode !== 'exhibition') {
        this.queuedShapeCycles = Math.min(8, this.queuedShapeCycles + 1);
      } else if (e.code === 'KeyV' && this.mode !== 'exhibition') {
        this.queuedMaterialCycles = Math.min(8, this.queuedMaterialCycles + 1);
      } else {
        this.justPressed.add(e.code);
      }
    }
    this.keysHeld.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.queuedShapeCycles = 0;
    this.queuedMaterialCycles = 0;
    this.adsHeld = false;
    this.pointerDragging = false;
    this.mouseHoldFire = false;
    this.virtualInput = createVirtualInputDefault();
    this.prevVirtualInput = createVirtualInputDefault();
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.mode !== 'exhibition') {
      e.preventDefault();
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode === 'exhibition') return;
    this.pointerDragging = true;
    this.pointerButton = e.button;
    this.pointerType = e.pointerType || 'mouse';
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMoved = false;
    if (e.button === 0 && this.pointerType === 'mouse') {
      this.mouseHoldFire = true;
      this.mouseHoldDuration = 0;
    } else if (e.button === 2 && this.pointerType === 'mouse') {
      this.rmbDownAt = performance.now();
      const local = this.getLocalFighter();
      if (local && !local.buildMode && local.skyPhase === 'ground') {
        this.adsHeld = true;
      }
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging || this.mode === 'exhibition') return;
    const rawDx = e.clientX - this.lastPointerX;
    const rawDy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY) > 12) {
      this.pointerMoved = true;
    }
    const dx = this.landscapeRotated ? rawDy : rawDx;
    const dy = this.landscapeRotated ? -rawDx : rawDy;
    const adsScale = this.adsHeld ? 0.65 : 1;
    this.cameraYaw -= dx * 0.0046 * adsScale;
    this.cameraPitch = Math.max(-0.24, Math.min(0.68, this.cameraPitch + dy * 0.0034 * adsScale));
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDragging) return;
    const wasMoved = this.pointerMoved;
    const btn = this.pointerButton;
    const ptrType = this.pointerType;
    this.pointerDragging = false;
    this.mouseHoldFire = false;
    this.mouseHoldDuration = 0;
    if (btn === 2) {
      this.adsHeld = false;
    }
    if (this.mode === 'exhibition' || this.paused || this.phase !== 'active') return;
    if (e.target !== this.activeCanvas) return;
    if (!wasMoved && ptrType === 'mouse') {
      const local = this.getLocalFighter();
      if (btn === 0) {
        if (local?.buildMode && !this.zeroBuildMode) {
          this.justPressed.add('MouseBuild');
        } else {
          this.applyClickScreenRay(e.clientX, e.clientY);
          this.justPressed.add('MouseShoot');
        }
      } else if (btn === 2) {
        if (local?.buildMode && !this.zeroBuildMode) {
          this.justPressed.add('MouseCycleMaterial');
        } else if (local?.activeSlot === 0 && performance.now() - this.rmbDownAt < 180) {
          this.justPressed.add('MouseHeavy');
        }
      }
    }
  };

  private applyClickScreenRay(clientX: number, clientY: number): void {
    const dom = this.activeCanvas;
    if (!dom) return;
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) return;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / rect.height) * 2 - 1);
    _projVec.set(ndcX, ndcY, 0.5).unproject(this.camera);
    _rayDir.copy(_projVec).sub(this.camera.position).normalize();
    const clickYaw = Math.atan2(_rayDir.x, _rayDir.z);
    const clickPitch = Math.atan2(_rayDir.y, Math.max(0.05, Math.hypot(_rayDir.x, _rayDir.z)));
    this.lastClickAimYaw = clickYaw;
    this.lastClickAimPitch = clickPitch;

    const local = this.getLocalFighter();
    if (local && local.gunId) {
      const gun = getGunDef(local.gunId);
      const lock = findAimAssistTarget({
        shooter: local,
        aimYaw: clickYaw,
        aimPitch: clickPitch,
        maxRange: gun.range,
        candidates: this.fighters,
        islandSeed: this.islandSeed,
        compact: this.compact,
        buildings: this.arena?.layout.buildings ?? [],
        builtWalls: this.builtWalls,
        coneRadians: 0.34,
      });
      if (lock) {
        const diff = ((lock.aimYaw - this.cameraYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.cameraYaw += diff * 0.55;
      }
    }
  }

  public setVirtualInput(next: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...next };
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public setLootPickupMode(mode: LootPickupMode): void {
    this.lootPickupMode = mode;
    this.emitSnapshot(true);
  }

  public setAdsHeld(held: boolean): void {
    this.adsHeld = held;
  }

  public triggerLobbyEmote(emoteId?: EmoteId): void {
    if (this.mode === 'exhibition') {
      if (emoteId && emoteId !== this.lobbyEmoteId) {
        this.lobbyEmoteId = emoteId;
        this.lobbyEmoteActive = true;
        this.lobbyEmoteElapsed = 0;
      } else {
        this.lobbyEmoteActive = !this.lobbyEmoteActive;
        if (this.lobbyEmoteActive) this.lobbyEmoteElapsed = 0;
      }
      soundEngine.playClick();
      return;
    }
    const local = this.getLocalFighter();
    if (local && local.skyPhase === 'ground' && local.hp > 0) {
      if (emoteId) local.loadout = { ...local.loadout, emoteId };
      this.matchEmoteTimer = this.matchEmoteTimer > 0 ? 0 : 4.0;
      soundEngine.playClick();
    }
  }

  public setBuildShape(shape: BuildShape): void {
    const local = this.getLocalFighter();
    if (local && !this.zeroBuildMode) {
      local.buildShape = shape;
      local.buildMode = true;
      local.rig.setActiveTool('build', local.gunId, local.gunRarity);
      this.emitSnapshot(true);
    }
  }

  public setActiveSlot(slot: HotbarSlot): void {
    const local = this.getLocalFighter();
    if (!local) return;
    this.selectHotbarSlot(local, slot);
    this.emitSnapshot(true);
  }

  public cycleBuildMaterial(): void {
    const local = this.getLocalFighter();
    if (!local) return;
    local.activeMaterial = cycleBuildMaterialOrder(local.activeMaterial);
    this.showBanner(`MATERIAL: ${local.activeMaterial.toUpperCase()} [V]`);
    this.emitSnapshot(true);
  }

  /**
   * Bright 3D Fortnite Lobby Stage: frames your equipped character cleanly on the sunny Lobby hill
   * overlooking Tilted Towers & Loot Lake.
   */
  public startExhibition(islandSeed: number, playerLoadout: FighterLoadout): void {
    this.startMatch({
      mode: 'exhibition',
      islandSeed,
      quickDrop: true,
      participants: [
        {
          id: 'lobby_hero',
          callsign: 'JONESY',
          team: 1,
          isLocalPlayer: true,
          accountLevel: 1,
          loadout: playerLoadout,
          spawnIndex: 0,
        },
      ],
    });
  }

  public startMatch(config: MatchStartConfig): void {
    this.config = config;
    this.mode = config.mode;
    this.compact =
      config.mode === 'reload' ||
      config.mode === 'tutorial' ||
      config.mode === 'exhibition';
    this.zeroBuildMode = config.mode === 'zero_build';
    if (config.lootPickupMode) {
      this.lootPickupMode = config.lootPickupMode;
    }
    this.islandSeed = config.islandSeed;
    this.paused = false;
    this.matchEndDispatched = false;
    this.damageDealt = 0;
    this.parriesLanded = 0;
    this.totalKills = 0;
    this.xpEarned = 0;
    this.goldEarned = 0;
    this.crownsHeld = 0;
    this.stormPhase = 1;
    this.reloadRebootsRemaining = config.mode === 'reload' ? 2 : 0;
    this.rebootTimer = 0;
    this.damagePopups = [];
    this.killFeed = [];
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.bannerMessage = null;
    this.bannerTimer = 0;
    this.builtWalls = [];
    this.wallIdCounter = 0;
    this.dynamicLootCounter = 0;
    this.lightCount = 0;
    this.heavyCount = 0;
    this.jumpCount = 0;
    this.parryAttempts = 0;
    this.dashCount = 0;
    this.tutorialStep = 0;
    this.tutorialMoveDist = 0;
    this.tutorialShotCount = 0;
    this.tutorialReloaded = false;
    this.tutorialLightHit = false;
    this.tutorialHeavyHit = false;
    this.tutorialGrappled = false;
    this.tutorialBuilt = false;
    this.tutorialHealed = false;
    this.tutorialDone = false;
    this.adsHeld = false;
    this.lobbyEmoteActive = false;
    this.matchEmoteTimer = 0;
    this.thankedBusDriver = false;
    this.chestsOpenedCount = 0;
    this.harvestedTotal = 0;
    this.activeHarvestHighlightId = null;
    this.camLookInitialized = false;

    for (const b of this.bullets) b.active = false;
    for (const s of this.sparks) s.active = false;
    this.grappleLine.visible = false;

    this.clearCurrentMatch();

    this.biome =
      config.mode === 'zero_build'
        ? 'desert'
        : config.mode === 'reload'
        ? 'neon'
        : 'emerald';

    const skyAmbient =
      this.biome === 'desert' ? '#E9A465' : this.biome === 'neon' ? '#24174F' : '#8BD8FF';
    this.scene.background = new THREE.Color(
      this.biome === 'desert' ? '#F6B26B' : this.biome === 'neon' ? '#1A133B' : '#8BD8FF',
    );
    (this.scene.fog as THREE.FogExp2).color.set(skyAmbient);
    if (this.biome === 'desert') {
      this.hemiLight.color.set('#FFE4B5');
      this.hemiLight.groundColor.set('#C27A3E');
      this.hemiLight.intensity = 1.32;
      this.keyLight.color.set('#FFE2A8');
      this.keyLight.intensity = 2.95;
      this.rimLight.color.set('#F97316');
      this.rimLight.intensity = 0.78;
    } else if (this.biome === 'neon') {
      this.hemiLight.color.set('#818CF8');
      this.hemiLight.groundColor.set('#0E7490');
      this.hemiLight.intensity = 1.28;
      this.keyLight.color.set('#E0E7FF');
      this.keyLight.intensity = 2.15;
      this.rimLight.color.set('#E879F9');
      this.rimLight.intensity = 1.15;
    } else {
      this.hemiLight.color.set('#BAE6FD');
      this.hemiLight.groundColor.set('#22A947');
      this.hemiLight.intensity = 1.38;
      this.keyLight.color.set('#FFF3D6');
      this.keyLight.intensity = 2.65;
      this.rimLight.color.set('#60A5FA');
      this.rimLight.intensity = 0.86;
    }

    const maxAniso = this.renderer ? Math.min(4, this.renderer.capabilities.getMaxAnisotropy()) : 1;
    this.arena = buildArena3D(
      config.islandSeed,
      maxAniso,
      this.compact,
      config.mode === 'tutorial',
      this.biome,
    );
    this.scene.add(this.arena.group);

    this.harvestNodes = this.arena.layout.harvestNodes
      .map((n) => ({ ...n }))
      .filter((n) => config.mode !== 'exhibition' || Math.hypot(n.x, n.z + 24) > 20);
    this.chestStates = this.arena.layout.chests
      .filter((c) => config.mode !== 'exhibition' || Math.hypot(c.x, c.z + 24) > 16)
      .map((c) => ({
        ...c,
        active: true,
        respawnTimer: 0,
      }));
    this.lootStates = this.arena.layout.lootSpawns
      .filter((sp) => config.mode !== 'exhibition' || Math.hypot(sp.x, sp.z + 24) > 16)
      .map((sp) => ({
        ...sp,
        active: true,
        respawnTimer: 0,
      }));
    this.activeLlamaIds = new Set(
      this.arena.llamas
        .filter((l) => config.mode !== 'exhibition' || Math.hypot(l.x, l.z + 24) > 20)
        .map((l) => l.id),
    );
    this.activeBarrelIds = new Set(
      this.arena.slurpBarrels
        .filter((b) => config.mode !== 'exhibition' || Math.hypot(b.x, b.z + 24) > 20)
        .map((b) => b.id),
    );

    this.arena.setLobbyMode(config.mode === 'exhibition');
    this.arena.setStormVisible(config.mode !== 'exhibition');
    this.arena.syncHarvestNodes(this.harvestNodes);
    this.arena.syncChestsActive(new Set(this.chestStates.map((c) => c.id)));
    this.arena.syncLootActive(new Set(this.lootStates.map((l) => l.id)), []);
    this.arena.syncLlamas(this.activeLlamaIds);
    this.arena.syncSlurpBarrels(this.activeBarrelIds);

    const isRoyale =
      config.mode === 'battle_royale' ||
      config.mode === 'zero_build' ||
      config.mode === 'reload';
    if (isRoyale) {
      const p1 = computeStormPhase(1, this.arena.layout.radius);
      this.laserRadius = p1.startRadius;
      this.laserMinRadius = p1.minRadius;
      this.laserShrinkRate = p1.shrinkPerSec;
      this.stormCenterX = p1.centerX;
      this.stormCenterZ = p1.centerZ;
      this.stormDamagePerSec = p1.damagePerSec;
      this.stormPhaseSecondsLeft = p1.phaseDurationSec;
    } else {
      this.laserRadius = this.arena.layout.laserStartRadius;
      this.laserMinRadius = this.arena.layout.laserMinRadius;
      this.laserShrinkRate = this.arena.layout.laserShrinkPerSec;
      this.stormCenterX = this.arena.layout.laserCenterX;
      this.stormCenterZ = this.arena.layout.laserCenterZ;
      this.stormDamagePerSec = 5.5;
      this.stormPhaseSecondsLeft = 90;
    }

    const useBattleBus = isRoyale && !config.quickDrop && !config.isServerAuthoritative;
    this.busProgress = 0.08;

    const sanitized = sanitizeMatchParticipants(config.participants);
    const closeArenaSpawns = config.mode === 'exhibition';

    this.fighters = sanitized.map((p, idx) =>
      this.createSimFighter(p, idx, {
        useBattleBus,
        closeArenaSpawns,
        initialHpRatio: config.initialHpRatio,
      }),
    );

    const local = this.getLocalFighter();
    const rival = this.getPrimaryRival();
    if (config.mode === 'exhibition' && local) {
      this.cameraYaw = 0;
      local.yaw = 0;
      local.rig.root.rotation.y = 0;
      this.lobbyEmoteId = local.loadout.emoteId ?? 'em_boogie';
      this.camera.position.set(local.x, local.y + 1.42, local.z + 3.05);
      this.camera.lookAt(local.x, local.y + 1.08, local.z);
    } else if (local && rival) {
      this.cameraYaw = Math.atan2(rival.x - local.x, rival.z - local.z);
      local.yaw = this.cameraYaw;
      local.rig.root.rotation.y = this.cameraYaw;
    } else {
      this.cameraYaw = 0;
    }
    this.cameraPitch = 0.06;
    this.mouseHoldFire = false;
    this.mouseHoldDuration = 0;
    this.lastClickAimYaw = null;
    this.lastClickAimPitch = null;

    if (config.mode === 'exhibition') {
      this.phase = 'active';
      this.countdownTimer = 0;
      this.arena.setBusPose(null);
      this.arena.setBlueprintPreview(null);
    } else if (config.mode === 'tutorial') {
      this.phase = 'active';
      this.countdownTimer = 0;
      this.arena.setBusPose(null);
      this.showBanner('TRAINING ISLAND · LOOT GUNS, HARVEST WOOD & BUILD!');
    } else if (useBattleBus) {
      this.phase = 'active';
      this.countdownTimer = 0;
      soundEngine.playBusHorn();
      this.showBanner('PRESS [SPACE] TO JUMP FROM THE BATTLE BUS!');
    } else if (config.quickDrop || config.isServerAuthoritative) {
      this.phase = 'active';
      this.countdownTimer = 0;
      this.arena.setBusPose(null);
      if (isRoyale) {
        this.showBanner(
          this.mode === 'reload'
            ? 'RELOAD · REBOOT ACTIVE UNTIL ENDGAME!'
            : this.zeroBuildMode
            ? 'ZERO BUILD · LOOT SHIELDS & WEAPONS!'
            : 'BATTLE ROYALE · DROP & LOOT WITH YOUR PICKAXE!',
        );
      }
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 2.5;
      soundEngine.playCountdown(false);
    }

    this.emitSnapshot(true);
  }

  private createSimFighter(
    p: MatchParticipant,
    idx: number,
    opts: {
      useBattleBus: boolean;
      closeArenaSpawns: boolean;
      initialHpRatio?: number;
    },
  ): SimFighter {
    // Keep dynamic shadows on local hero + closest 5 rivals for smooth 8GB RAM performance at 50 players
    const castShadows = p.isLocalPlayer || idx <= 5;
    const rig = buildFighterRig3D(p.loadout, { castShadows });
    // Authentic Fortnite: start unarmed on Lobby pedestal ('heal' hides tools) or Pickaxe-only in match!
    rig.setActiveTool(this.mode === 'exhibition' ? 'heal' : 'pickaxe');
    this.scene.add(rig.root);

    const spawns = this.arena!.layout.spawnPoints;
    const sp = spawns[p.spawnIndex % spawns.length];
    let sx = sp.x;
    let sz = sp.z;
    let yaw = sp.yaw;

    if (this.mode === 'exhibition') {
      sx = 0;
      sz = -26;
      yaw = 0;
    } else if (this.mode === 'tutorial') {
      sx = idx === 0 ? -62 : -28;
      sz = idx === 0 ? -58 : -44;
      yaw = idx === 0 ? Math.PI * 0.25 : -Math.PI * 0.75;
    } else if (opts.closeArenaSpawns) {
      sx = idx === 0 ? -15 : 15;
      sz = -18;
      yaw = idx === 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    } else if (this.config?.quickDrop && this.isRoyaleMode()) {
      const spreadAngle = idx * 2.399963 + this.islandSeed * 0.4;
      const spreadDist = 18 + ((idx * 17) % Math.max(40, (this.arena?.layout.radius ?? 185) * 0.62));
      sx = Math.round(Math.cos(spreadAngle) * spreadDist);
      sz = Math.round(Math.sin(spreadAngle) * spreadDist);
      yaw = Math.atan2(-sx, -sz);
    }

    let sy = getTerrainHeightAt(sx, sz, this.islandSeed, this.compact);
    let skyPhase: SkyPhase = 'ground';

    if (opts.useBattleBus) {
      const busPose = computeBattleBusPose(0.08, this.arena!.layout.radius);
      sx = busPose.x;
      sy = busPose.y;
      sz = busPose.z;
      yaw = busPose.yaw;
      skyPhase = 'bus';
    }

    const stats = computeFighterStats(p.loadout);
    const starter = createStartingCombatState();
    const maxHp = starter.maxHp;
    const initialHp = p.isLocalPlayer && opts.initialHpRatio ? Math.round(maxHp * opts.initialHpRatio) : maxHp;

    rig.root.position.set(sx, sy, sz);
    rig.root.rotation.y = yaw;
    if (skyPhase === 'bus' && p.isLocalPlayer) {
      rig.root.visible = false;
    }

    const policies: Array<SimFighter['aiPolicy']> = ['looter', 'hunter', 'tactician'];

    return {
      id: p.id,
      callsign: p.callsign,
      team: p.team,
      isLocalPlayer: p.isLocalPlayer,
      accountLevel: p.accountLevel,
      loadout: p.loadout,
      heuristics: p.heuristics ?? {},
      rig,
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw,
      hp: initialHp,
      maxHp,
      shield: starter.shield,
      maxShield: starter.maxShield,
      stamina: 100,
      sprinting: false,
      slideTimer: 0,
      skyPhase,
      busDropTime: Math.min(0.84, Math.max(0.11, 0.11 + ((idx * 0.6180339887) % 1) * 0.71)),
      pose: skyPhase === 'bus' ? 'skydive' : 'idle',
      actionTimer: 0,
      actionDuration: 0.3,
      attackIndex: 0,
      attackWindup: 0,
      attackPending: 'none',
      attackHitDelivered: false,
      parryTimer: 0,
      stunTimer: 0,
      coyoteTimer: 0.1,
      jumpBufferTimer: 0,
      hitFlash: 0,
      muzzleFlashTimer: 0,
      combo: 0,
      comboTimer: 0,
      stridePhase: idx * 1.4,
      grounded: skyPhase === 'ground',
      activeSlot: starter.activeSlot,
      gunId: starter.gunId,
      gunRarity: 'common',
      magAmmo: starter.magAmmo,
      reserveAmmo: starter.reserveAmmo,
      secondaryGunId: starter.secondaryGunId,
      secondaryGunRarity: 'common',
      secondaryMagAmmo: 0,
      secondaryReserveAmmo: 0,
      fireCooldown: 0,
      reloading: false,
      reloadTimer: 0,
      reloadDuration: 1.5,
      movementItem: 'grappler',
      grapplerCharges: starter.grapplerCharges,
      bunkerCharges: starter.bunkerCharges,
      grappleActive: false,
      grappleTimer: 0,
      grappleTargetX: sx,
      grappleTargetY: sy,
      grappleTargetZ: sz,
      activeHeal: 'mini_shield',
      miniShields: starter.miniShields,
      bigShields: starter.bigShields,
      bandages: starter.bandages,
      medkits: starter.medkits,
      chugSplashes: starter.chugSplashes,
      healRocks: starter.healRocks,
      healing: false,
      healTimer: 0,
      healDuration: 1.35,
      materials: { ...starter.materials },
      activeMaterial: 'wood',
      buildMode: false,
      buildCooldown: 0,
      buildShape: 'wall',
      aiPolicy: policies[idx % policies.length],
      aiThinkTimer: 0.1,
      aiJumpCooldown: 0.5,
      aiStrafeDir: idx % 2 === 0 ? 1 : -1,
      aiBurstTimer: 0,
      aiBurstShotsLeft: 2,
      aiAggroTimer: 0,
      aiLootTargetId: null,
      aiChestTargetId: null,
      aiPatrolX: Math.cos(idx * 2.399963) * 32,
      aiPatrolZ: Math.sin(idx * 2.399963) * 32,
      aiPatrolTimer: 1.5 + (idx % 5) * 0.8,
      aiStuckTimer: 0,
      aiUnstuckTimer: 0,
      aiUnstuckAngle: 0,
      aiLosTimer: (idx % 6) * 0.05,
      aiHasLos: false,
      aiAnimAccum: 0,
      aiLastX: sx,
      aiLastZ: sz,
      stats,
    };
  }

  private isRoyaleMode(): boolean {
    return (
      this.mode === 'battle_royale' ||
      this.mode === 'zero_build' ||
      this.mode === 'reload'
    );
  }

  public applyServerState(payload: {
    phase: 'countdown' | 'active' | 'finished';
    countdown: number;
    laserRadius?: number;
    winnerId: string | null;
    loot?: Array<{ id: string; active: boolean }>;
    builtWalls?: BuiltWallSegment[];
    fighters: Array<{
      playerId: string;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      yaw: number;
      hp: number;
      maxHp: number;
      shield?: number;
      stamina: number;
      action: FighterPose;
      actionTimer: number;
      actionDuration: number;
      attackIndex: number;
      stunTimer: number;
      combo: number;
      gunId?: GunId | null;
      magAmmo?: number;
      reserveAmmo?: number;
      reloading?: boolean;
      movementItem?: MovementItemId;
      movementCharges?: number;
      bandages?: number;
      healRocks?: number;
      buildCharges?: number;
    }>;
  }): void {
    if (!this.config?.isServerAuthoritative) return;

    const prevPhase = this.phase;
    this.phase = payload.phase;
    this.countdownTimer = payload.countdown;
    if (typeof payload.laserRadius === 'number') {
      this.laserRadius = payload.laserRadius;
    }

    if (prevPhase === 'countdown' && payload.phase === 'active') {
      soundEngine.playCountdown(true);
      this.showBanner('DROP IN & LOOT!');
    }

    if (Array.isArray(payload.loot) && this.arena) {
      const activeSet = new Set(payload.loot.filter((l) => l.active).map((l) => l.id));
      for (const ls of this.lootStates) ls.active = activeSet.has(ls.id);
      this.arena.syncLootActive(activeSet, []);
    }

    if (Array.isArray(payload.builtWalls) && this.arena) {
      this.builtWalls = payload.builtWalls;
      this.arena.syncBuiltWalls(this.builtWalls);
    }

    for (const sf of payload.fighters) {
      const f = this.fighters.find((item) => item.id === sf.playerId);
      if (!f) continue;
      if (sf.hp < f.hp - 1) {
        f.hitFlash = 1;
        this.spawnSparks(sf.x, sf.y + 1.2, sf.z, '#F59E0B', 8);
      }
      f.x = sf.x;
      f.y = sf.y;
      f.z = sf.z;
      f.vx = sf.vx;
      f.vy = sf.vy;
      f.vz = sf.vz;
      f.yaw = sf.yaw;
      f.hp = sf.hp;
      f.maxHp = sf.maxHp;
      if (typeof sf.shield === 'number') f.shield = sf.shield;
      f.stamina = sf.stamina;
      f.pose = sf.action;
      f.actionTimer = sf.actionTimer;
      f.actionDuration = sf.actionDuration;
      f.attackIndex = sf.attackIndex;
      f.stunTimer = sf.stunTimer;
      f.combo = sf.combo;
      if (sf.gunId !== undefined) {
        f.gunId = sf.gunId;
        if (sf.gunId) {
          f.activeSlot = 1;
          f.rig.setActiveTool('gun', sf.gunId, f.gunRarity);
        } else {
          f.activeSlot = 0;
          f.rig.setActiveTool('pickaxe');
        }
      }
      if (typeof sf.magAmmo === 'number') f.magAmmo = sf.magAmmo;
      if (typeof sf.reserveAmmo === 'number') f.reserveAmmo = sf.reserveAmmo;
      if (typeof sf.reloading === 'boolean') f.reloading = sf.reloading;
      if (sf.movementItem) f.movementItem = sf.movementItem;
      if (typeof sf.movementCharges === 'number') {
        if (f.movementItem === 'grappler') f.grapplerCharges = sf.movementCharges;
        else f.bunkerCharges = sf.movementCharges;
      }
      if (typeof sf.bandages === 'number') f.bandages = sf.bandages;
      if (typeof sf.healRocks === 'number') f.healRocks = sf.healRocks;
      if (typeof sf.buildCharges === 'number') {
        f.materials.wood = sf.buildCharges * 10;
      }

      f.rig.root.position.set(f.x, f.y, f.z);
      f.rig.root.rotation.y = f.yaw;
    }

    if (payload.phase === 'finished' && !this.matchEndDispatched) {
      this.finishMatch(payload.winnerId);
    }
    this.emitSnapshot(true);
  }

  public completeTutorial(): void {
    this.tutorialDone = true;
    this.finishMatch(this.getLocalFighter()?.id ?? null);
  }

  private clearCurrentMatch(): void {
    for (const f of this.fighters) {
      this.scene.remove(f.rig.root);
      f.rig.dispose();
    }
    this.fighters = [];
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.dispose();
      this.arena = null;
    }
  }

  private showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 2.6;
  }

  private getLocalFighter(): SimFighter | undefined {
    return this.fighters.find((f) => f.isLocalPlayer) ?? this.fighters[0];
  }

  private getPrimaryRival(): SimFighter | undefined {
    const local = this.getLocalFighter();
    if (!local) return this.fighters[1];
    let best: SimFighter | undefined;
    let bestDist = Infinity;
    for (const f of this.fighters) {
      if (f.id === local.id) continue;
      if (f.hp <= 0 && best && best.hp > 0) continue;
      const d = Math.hypot(f.x - local.x, f.z - local.z);
      if (!best || (best.hp <= 0 && f.hp > 0) || d < bestDist) {
        best = f;
        bestDist = d;
      }
    }
    return best ?? this.fighters[1];
  }

  private getSurfaceHeightAt(x: number, z: number, prevY: number): number {
    let h = getTerrainHeightAt(x, z, this.islandSeed, this.compact);
    if (!this.arena) return h;
    for (const b of this.arena.layout.buildings) {
      if (
        Math.abs(x - b.x) <= b.width * 0.5 + 0.4 &&
        Math.abs(z - b.z) <= b.depth * 0.5 + 0.4
      ) {
        const roofY = b.baseY + b.height + 0.36;
        if (prevY >= roofY - 0.55) {
          h = Math.max(h, roofY);
        } else {
          h = Math.max(h, b.baseY + 0.16);
        }
      }
    }
    for (const bw of this.builtWalls) {
      if (bw.hp <= 0) continue;
      const pieceY = getBuildPieceSurfaceY(x, z, prevY, bw);
      if (pieceY !== null) {
        h = Math.max(h, pieceY);
      }
    }
    return h;
  }

  private resolveHorizontalWalls(f: SimFighter): void {
    if (!this.arena) return;
    const rad = 0.46;

    for (const b of this.arena.layout.buildings) {
      if (Math.abs(f.x - b.x) > b.width * 0.7 + 2 || Math.abs(f.z - b.z) > b.depth * 0.7 + 2) continue;
      for (const w of b.walls) {
        if (f.y >= w.topY - 0.12 || f.y + 1.85 <= w.baseY) continue;
        this.pushOutAABB(f, w.minX, w.maxX, w.minZ, w.maxZ, rad);
      }
    }

    for (const bw of this.builtWalls) {
      if (bw.hp <= 0) continue;
      const pushed = resolveBuildPieceHorizontal(f.x, f.z, f.y, rad, bw);
      if (pushed) {
        f.x = pushed.x;
        f.z = pushed.z;
      }
    }
  }

  private pushOutAABB(
    f: SimFighter,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    rad: number,
  ): void {
    const cx = Math.max(minX, Math.min(maxX, f.x));
    const cz = Math.max(minZ, Math.min(maxZ, f.z));
    const dx = f.x - cx;
    const dz = f.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= rad * rad) return;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const push = rad - dist;
      f.x += (dx / dist) * push;
      f.z += (dz / dist) * push;
    } else {
      const left = f.x - minX;
      const right = maxX - f.x;
      const top = f.z - minZ;
      const bottom = maxZ - f.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) f.x = minX - rad;
      else if (m === right) f.x = maxX + rad;
      else if (m === top) f.z = minZ - rad;
      else f.z = maxZ + rad;
    }
  }

  private startLoop(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (!this.paused) {
        this.stepSimulation(dt, rawDt);
      }
      this.renderFrame(dt);

      if (this.isSoftwareGl && this.renderer && !this.contextLost) {
        this.afterDraw(() => {
          if (!this.destroyed) this.frameId = requestAnimationFrame(tick);
        });
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    if (!this.renderer || this.contextLost) {
      this.afterDrawTimer = window.setTimeout(cb, 80);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || gl.isContextLost() || !gl.fenceSync) {
      this.afterDrawTimer = window.setTimeout(cb, 0);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.afterDrawTimer = window.setTimeout(cb, 0);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.destroyed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.clientWaitSync(sync, 0, 0);
      if (status === gl.WAIT_FAILED || status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
        gl.deleteSync(sync);
        cb();
      } else {
        this.afterDrawTimer = window.setTimeout(poll, 0);
      }
    };
    this.afterDrawTimer = window.setTimeout(poll, 0);
  }

  private stepSimulation(dt: number, rawDt = dt): void {
    this.elapsed += dt;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }
    if (this.shockwaveTimer > 0) {
      this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
      const t = 1 - this.shockwaveTimer / 0.35;
      this.shockwaveRing.scale.setScalar(1 + t * 5.2);
      (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.72 * (1 - t));
      if (this.shockwaveTimer === 0) this.shockwaveRing.visible = false;
    }

    // Step floating damage numbers
    for (const dp of this.damagePopups) dp.age += dt;
    this.damagePopups = this.damagePopups.filter((dp) => dp.age < 0.85);

    this.stepSparks(dt);
    this.stepBullets(dt);
    if (this.mouseHoldFire && !this.pointerMoved && this.phase === 'active' && !this.paused) {
      this.mouseHoldDuration += dt;
    }

    if (this.arena) {
      this.arena.update(this.elapsed, dt);
      this.arena.setLaserState(
        this.laserRadius,
        this.stormCenterX,
        this.stormCenterZ,
        this.elapsed,
      );
    }

    if (this.config?.isServerAuthoritative) {
      this.sendOnlineInputs();
      this.emitSnapshot(false);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === 'countdown') {
      const wallDt = Math.min(0.5, Math.max(0.001, rawDt));
      const prevCeil = Math.ceil(this.countdownTimer);
      this.countdownTimer = Math.max(0, this.countdownTimer - wallDt);
      const nextCeil = Math.ceil(this.countdownTimer);
      if (nextCeil !== prevCeil && nextCeil > 0) {
        soundEngine.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'active';
        soundEngine.playCountdown(true);
        this.showBanner('DROP & LOOT — SURVIVE THE STORM!');
      }
      this.emitSnapshot(false);
      return;
    }

    if (this.phase === 'finished') {
      this.emitSnapshot(false);
      return;
    }

    // Exhibition Lobby Stage: bright radial blue pedestal + live Emote showcase
    if (this.mode === 'exhibition') {
      const hero = this.getLocalFighter();
      if (hero) {
        if (this.lobbyEmoteActive) this.lobbyEmoteElapsed += dt;
        hero.rig.setActiveTool('heal');
        hero.rig.root.position.set(hero.x, hero.y, hero.z);
        hero.rig.root.rotation.y = this.lobbyEmoteActive
          ? Math.sin(this.lobbyEmoteElapsed * 0.9) * 0.22
          : Math.sin(this.elapsed * 0.55) * 0.14;
        animateFighterRig(
          hero.rig,
          this.lobbyEmoteActive ? 'emote' : 'idle',
          this.lobbyEmoteActive ? this.lobbyEmoteElapsed : this.elapsed,
          0,
          0,
          0,
          this.lobbyEmoteId || hero.loadout.emoteId || 'em_boogie',
          dt,
        );
      }
      this.justPressed.clear();
      this.prevVirtualInput = { ...this.virtualInput };
      this.emitSnapshot(false);
      return;
    }

    // Advance Battle Bus flight path while any fighter is aboard or bus is still crossing
    const anyOnBus = this.fighters.some((f) => f.skyPhase === 'bus' && f.hp > 0);
    if (this.arena && (anyOnBus || this.busProgress < 1)) {
      this.busProgress = Math.min(1, this.busProgress + dt * 0.034);
      if (this.busProgress < 0.99) {
        const pose = computeBattleBusPose(this.busProgress, this.arena.layout.radius);
        this.arena.setBusPose(pose, this.elapsed);
      } else {
        this.arena.setBusPose(null);
      }
    }

    // Active Storm Circle Closing & 7-Phase Longer Progression
    if (this.mode !== 'tutorial') {
      this.laserRadius = computeNextLaserRadius(
        this.laserRadius,
        this.laserShrinkRate,
        this.laserMinRadius,
        dt,
      );
      this.stormPhaseSecondsLeft = Math.max(0, this.stormPhaseSecondsLeft - dt);
      if (this.stormPhaseSecondsLeft <= 0 && this.stormPhase < MAX_STORM_PHASES) {
        this.stormPhase += 1;
        const nextPhase = computeStormPhase(this.stormPhase, this.arena?.layout.radius);
        this.laserMinRadius = nextPhase.minRadius;
        this.laserShrinkRate = nextPhase.shrinkPerSec;
        this.stormCenterX = nextPhase.centerX;
        this.stormCenterZ = nextPhase.centerZ;
        this.stormDamagePerSec = nextPhase.damagePerSec;
        this.stormPhaseSecondsLeft = nextPhase.phaseDurationSec;
        this.showBanner(`STORM PHASE ${this.stormPhase} CLOSING!`);
      }
    }

    // Loot & Chest Respawns
    let lootDirty = false;
    for (const ls of this.lootStates) {
      if (!ls.active && !ls.dynamic) {
        ls.respawnTimer -= dt;
        if (ls.respawnTimer <= 0) {
          ls.active = true;
          lootDirty = true;
        }
      }
    }
    let chestDirty = false;
    for (const ch of this.chestStates) {
      if (!ch.active) {
        ch.respawnTimer -= dt;
        if (ch.respawnTimer <= 0) {
          ch.active = true;
          chestDirty = true;
        }
      }
    }
    if ((lootDirty || chestDirty) && this.arena) {
      this.syncWorldCollectibles();
    }

    // Reload Mode Reboot Van Recovery Timer
    const local = this.getLocalFighter();
    const reloadState = computeReloadRebootState({
      mode: this.mode,
      laserRadius: this.laserRadius,
      rebootsRemaining: this.reloadRebootsRemaining,
      stormPhase: this.stormPhase,
    });
    if (reloadState.rebootsActive && local && local.hp <= 0) {
      if (this.rebootTimer <= 0) {
        this.rebootTimer = 3.2;
        this.showBanner(`ELIMINATED — REBOOT SKY-DROP IN 3s (${this.reloadRebootsRemaining} LEFT)!`);
      } else {
        this.rebootTimer -= dt;
        if (this.rebootTimer <= 0) {
          this.rebootTimer = 0;
          this.respawnLocalFromRebootVan(local);
        }
      }
    }

    // Step each fighter
    for (const f of this.fighters) {
      this.stepFighter(f, dt);
    }

    // Lightweight anti-overlap body separation so 50 fighters never stack/glitch inside each other
    const nFighters = this.fighters.length;
    const minSep = 1.25;
    const minSepSq = minSep * minSep;
    for (let i = 0; i < nFighters; i++) {
      const a = this.fighters[i];
      if (a.hp <= 0 || a.skyPhase !== 'ground') continue;
      for (let j = i + 1; j < nFighters; j++) {
        const b = this.fighters[j];
        if (b.hp <= 0 || b.skyPhase !== 'ground') continue;
        if (Math.abs(a.y - b.y) > 2.2) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minSepSq) {
          const dist = Math.sqrt(dSq);
          const nx = dist > 0.001 ? dx / dist : Math.cos((i + j) * 1.7);
          const nz = dist > 0.001 ? dz / dist : Math.sin((i + j) * 1.7);
          const push = (minSep - dist) * 0.5;
          if (!a.isLocalPlayer) {
            a.x -= nx * push;
            a.z -= nz * push;
          }
          if (!b.isLocalPlayer) {
            b.x += nx * push;
            b.z += nz * push;
          }
        }
      }
    }

    // Update Cyan Hologram Build Blueprint Preview for Local Player
    if (this.arena) {
      if (local && local.hp > 0 && local.buildMode && !this.zeroBuildMode && local.skyPhase === 'ground') {
        const gY = getTerrainHeightAt(local.x, local.z, this.islandSeed, this.compact);
        const snap = snapToBuildGrid(local.x, local.y, local.z, this.cameraYaw, local.buildShape, gY);
        this.arena.setBlueprintPreview({
          ...snap,
          shape: local.buildShape,
        });
      } else {
        this.arena.setBlueprintPreview(null);
      }

      this.builtWalls = this.builtWalls.filter((w) => w.hp > 0);
      this.arena.syncBuiltWalls(this.builtWalls);
    }

    // Victory / Training Island Check
    if (this.mode === 'tutorial') {
      const trainer = this.fighters.find((f) => !f.isLocalPlayer);
      if (trainer && trainer.hp < 25) trainer.hp = trainer.maxHp;
      if (local && local.hp < 50) local.hp = 60;
      if (local && local.gunId && local.reserveAmmo < 10) local.reserveAmmo = 25;
      this.evaluateTutorialProgress();
    } else {
      const alive = this.fighters.filter((f) => f.hp > 0);
      const localWaitingReboot = Boolean(this.mode === 'reload' && local && local.hp <= 0 && reloadState.rebootsActive);
      if (!localWaitingReboot && alive.length <= 1) {
        this.finishMatch(alive[0]?.id ?? null);
      }
    }

    this.justPressed.clear();
    this.prevVirtualInput = { ...this.virtualInput };
    this.emitSnapshot(false);
  }

  private respawnLocalFromRebootVan(local: SimFighter): void {
    this.reloadRebootsRemaining = Math.max(0, this.reloadRebootsRemaining - 1);
    const rx = this.stormCenterX + (Math.random() - 0.5) * 16;
    const rz = this.stormCenterZ + (Math.random() - 0.5) * 16;
    const gY = getTerrainHeightAt(rx, rz, this.islandSeed, this.compact);
    local.x = rx;
    local.z = rz;
    local.y = gY + 38;
    local.vx = 0;
    local.vy = 0;
    local.vz = 0;
    local.hp = local.maxHp;
    local.shield = 50;
    local.skyPhase = 'glider';
    local.pose = 'glider';
    local.stunTimer = 0;
    local.healing = false;
    local.reloading = false;
    local.rig.root.visible = true;
    local.rig.setGliderOpen(true);
    local.materials.wood = Math.max(local.materials.wood, 100);
    if (!local.gunId) {
      const starterGun = getGunDef('rust_pistol');
      local.gunId = starterGun.id;
      local.gunRarity = 'common';
      local.magAmmo = starterGun.magSize;
      local.reserveAmmo = starterGun.startingReserve;
      local.activeSlot = 1;
    }
    soundEngine.playGliderOpen();
    this.showBanner(`REBOOTED! (${this.reloadRebootsRemaining} REBOOTS LEFT)`);
  }

  private getLocalAimLock(local: SimFighter, overrideYaw?: number, overridePitch?: number) {
    const maxRange = local.gunId ? getGunDef(local.gunId).range : 40;
    const yaw = overrideYaw ?? this.cameraYaw;
    const pitch = overridePitch ?? 0;
    return findAimAssistTarget({
      shooter: local,
      aimYaw: yaw,
      aimPitch: pitch,
      maxRange,
      candidates: this.fighters,
      islandSeed: this.islandSeed,
      compact: this.compact,
      buildings: this.arena?.layout.buildings ?? [],
      builtWalls: this.builtWalls,
      coneRadians: 0.3,
    });
  }

  private sendOnlineInputs(): void {
    const local = this.getLocalFighter();
    if (!local || !this.config?.onSendInput) return;

    if (this.consumeAction('cycleBuild')) {
      const order: BuildShape[] = ['wall', 'floor', 'stairs', 'cone'];
      local.buildShape = order[(order.indexOf(local.buildShape) + 1) % order.length];
      this.showBanner(`BUILD PIECE: ${local.buildShape.toUpperCase()}`);
    } else if (this.consumeAction('setBuildWall')) {
      local.buildShape = 'wall';
    } else if (this.consumeAction('setBuildFloor')) {
      local.buildShape = 'floor';
    } else if (this.consumeAction('setBuildStairs')) {
      local.buildShape = 'stairs';
    } else if (this.consumeAction('setBuildCone')) {
      local.buildShape = 'cone';
    }

    const { moveX, moveZ } = this.readLocalMoveVector();
    const attack: 'light' | 'heavy' | undefined = this.consumeAction('light')
      ? 'light'
      : this.consumeAction('heavy')
      ? 'heavy'
      : undefined;

    const holdMouseShoot = this.mouseHoldFire && !this.pointerMoved && this.mouseHoldDuration > 0.14;
    const lock = this.getLocalAimLock(local, this.lastClickAimYaw ?? this.cameraYaw, this.lastClickAimPitch ?? 0);
    const sendYaw = lock ? lock.aimYaw : (this.lastClickAimYaw ?? this.cameraYaw);
    this.lastClickAimYaw = null;
    this.lastClickAimPitch = null;

    this.config.onSendInput({
      moveX,
      moveZ,
      yaw: sendYaw,
      aimPitch: this.cameraPitch,
      jump: this.consumeAction('jump'),
      shoot: this.keysHeld.has('KeyG') || this.justPressed.has('MouseShoot') || holdMouseShoot || this.virtualInput.shoot,
      reload: this.consumeAction('reload'),
      attack,
      useSlot2: this.consumeAction('slot4'),
      useSlot3: this.consumeAction('slot5') ? local.activeHeal : undefined,
      build: this.consumeAction('build'),
      buildShape: local.buildShape,
      pickupLoot: this.consumeAction('pickupLoot') || this.consumeAction('interactChest'),
      lootPickupMode: this.lootPickupMode,
      parry: this.consumeAction('parry'),
    });
    this.justPressed.clear();
    this.prevVirtualInput = { ...this.virtualInput };
  }

  private readLocalMoveVector(): { moveX: number; moveZ: number } {
    let rawRight = 0;
    let rawForward = 0;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.virtualInput.left) rawRight -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.virtualInput.right) rawRight += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.virtualInput.forward) rawForward += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.virtualInput.back) rawForward -= 1;

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    const moveX = sinY * rawForward - cosY * rawRight;
    const moveZ = cosY * rawForward + sinY * rawRight;
    return { moveX, moveZ };
  }

  private consumeAction(
    name:
      | 'jump'
      | 'slide'
      | 'shoot'
      | 'reload'
      | 'light'
      | 'heavy'
      | 'pickaxe'
      | 'slot1'
      | 'slot2'
      | 'slot3'
      | 'slot4'
      | 'slot5'
      | 'slot6'
      | 'swapHeal'
      | 'build'
      | 'toggleBuild'
      | 'cycleBuild'
      | 'cycleMaterial'
      | 'setBuildWall'
      | 'setBuildStairs'
      | 'setBuildFloor'
      | 'setBuildCone'
      | 'pickupLoot'
      | 'interactChest'
      | 'parry',
  ): boolean {
    switch (name) {
      case 'jump':
        return this.justPressed.has('Space') || (this.virtualInput.jump && !this.prevVirtualInput.jump);
      case 'slide':
        return this.justPressed.has('ControlLeft') || this.justPressed.has('ControlRight') || (this.virtualInput.slide && !this.prevVirtualInput.slide);
      case 'shoot':
        return (
          this.justPressed.has('MouseShoot') ||
          this.justPressed.has('KeyG') ||
          (this.virtualInput.shoot && !this.prevVirtualInput.shoot)
        );
      case 'reload':
        return this.justPressed.has('KeyR') || (this.virtualInput.reload && !this.prevVirtualInput.reload);
      case 'light':
        return (
          this.justPressed.has('KeyJ') ||
          this.justPressed.has('KeyZ') ||
          (this.virtualInput.light && !this.prevVirtualInput.light)
        );
      case 'heavy':
        return (
          this.justPressed.has('KeyK') ||
          this.justPressed.has('MouseHeavy') ||
          (this.virtualInput.heavy && !this.prevVirtualInput.heavy)
        );
      case 'pickaxe':
        return (
          this.justPressed.has('Digit1') ||
          this.justPressed.has('KeyX') ||
          (this.virtualInput.pickaxe && !this.prevVirtualInput.pickaxe)
        );
      case 'slot1':
        return this.justPressed.has('Digit2') || (this.virtualInput.slot1 && !this.prevVirtualInput.slot1);
      case 'slot2':
        return this.justPressed.has('Digit3') || (this.virtualInput.slot2 && !this.prevVirtualInput.slot2);
      case 'slot3':
        return this.justPressed.has('Digit4') || (this.virtualInput.slot3 && !this.prevVirtualInput.slot3);
      case 'slot4':
        return this.justPressed.has('Digit5') || (this.virtualInput.slot4 && !this.prevVirtualInput.slot4);
      case 'slot5':
        return (
          this.justPressed.has('Digit6') ||
          this.justPressed.has('KeyH') ||
          (this.virtualInput.slot5 && !this.prevVirtualInput.slot5)
        );
      case 'slot6':
        return this.virtualInput.slot6 && !this.prevVirtualInput.slot6;
      case 'swapHeal':
        return this.justPressed.has('KeyC') || (this.virtualInput.swapHeal && !this.prevVirtualInput.swapHeal);
      case 'toggleBuild':
        return this.justPressed.has('KeyQ') || (this.virtualInput.toggleBuild && !this.prevVirtualInput.toggleBuild);
      case 'build':
        return (
          this.justPressed.has('KeyB') ||
          this.justPressed.has('MouseBuild') ||
          (this.virtualInput.build && !this.prevVirtualInput.build)
        );
      case 'cycleBuild': {
        if (this.queuedShapeCycles > 0) {
          this.queuedShapeCycles -= 1;
          return true;
        }
        return this.justPressed.has('KeyN') || (this.virtualInput.cycleBuild && !this.prevVirtualInput.cycleBuild);
      }
      case 'cycleMaterial': {
        if (this.queuedMaterialCycles > 0) {
          this.queuedMaterialCycles -= 1;
          return true;
        }
        return (
          this.justPressed.has('KeyV') ||
          this.justPressed.has('MouseCycleMaterial') ||
          (this.virtualInput.cycleMaterial && !this.prevVirtualInput.cycleMaterial)
        );
      }
      case 'setBuildWall':
        return this.justPressed.has('F1') || (this.virtualInput.setBuildWall && !this.prevVirtualInput.setBuildWall);
      case 'setBuildFloor':
        return this.justPressed.has('F2') || (this.virtualInput.setBuildFloor && !this.prevVirtualInput.setBuildFloor);
      case 'setBuildStairs':
        return this.justPressed.has('F3') || (this.virtualInput.setBuildStairs && !this.prevVirtualInput.setBuildStairs);
      case 'setBuildCone':
        return this.justPressed.has('F4') || (this.virtualInput.setBuildCone && !this.prevVirtualInput.setBuildCone);
      case 'pickupLoot':
        return this.justPressed.has('KeyT') || (this.virtualInput.pickupLoot && !this.prevVirtualInput.pickupLoot);
      case 'interactChest':
        return this.justPressed.has('KeyE') || (this.virtualInput.interactChest && !this.prevVirtualInput.interactChest);
      case 'parry':
        return this.justPressed.has('KeyF') || (this.virtualInput.parry && !this.prevVirtualInput.parry);
    }
  }

  private stepFighter(f: SimFighter, dt: number): void {
    if (f.hp <= 0) {
      f.pose = 'ko';
      f.rig.setGliderOpen(false);
      f.vx *= Math.exp(-6 * dt);
      f.vz *= Math.exp(-6 * dt);
      f.vy -= 26 * dt;
      f.y = Math.max(this.getSurfaceHeightAt(f.x, f.z, f.y), f.y + f.vy * dt);
      f.rig.root.position.set(f.x, f.y, f.z);
      animateFighterRig(f.rig, f.pose, this.elapsed, f.stridePhase, 0, 0, f.loadout.emoteId ?? 'em_boogie', dt);
      return;
    }

    // Battle Bus / Skydiving / Gliding Phases
    if (f.skyPhase === 'bus') {
      const busPose = computeBattleBusPose(this.busProgress, this.arena?.layout.radius);
      f.x = busPose.x;
      f.y = busPose.y;
      f.z = busPose.z;
      f.yaw = busPose.yaw;
      f.rig.root.position.set(f.x, f.y, f.z);
      f.rig.root.visible = false;

      if (f.isLocalPlayer) {
        if ((this.consumeAction('interactChest') || this.consumeAction('pickupLoot')) && !this.thankedBusDriver) {
          this.thankedBusDriver = true;
          this.xpEarned += 10;
          soundEngine.playBusHorn();
          this.showBanner(`${f.callsign} THANKED THE BUS DRIVER! (+10 XP)`);
        }
        if (this.consumeAction('jump') || this.busProgress >= 0.86) {
          this.dropFromBus(f);
        }
      } else if (this.busProgress >= f.busDropTime) {
        this.dropFromBus(f);
      }
      return;
    }

    if (f.skyPhase === 'skydive' || f.skyPhase === 'glider') {
      this.stepSkyDescent(f, dt);
      return;
    }

    // Ground Gameplay: Timers & Sprint Stamina
    f.rig.root.visible = true;
    f.rig.setGliderOpen(false);
    const speedBonus = (f.sprinting ? 1.42 : 1) * (f.slideTimer > 0 ? 1.52 : 1);

    if (f.sprinting) {
      f.stamina = Math.max(0, f.stamina - 18 * dt);
      if (f.stamina <= 0) f.sprinting = false;
    } else {
      f.stamina = Math.min(100, f.stamina + f.stats.staminaRegen * dt);
    }

    if (f.slideTimer > 0) f.slideTimer = Math.max(0, f.slideTimer - dt);
    if (f.actionTimer > 0) f.actionTimer = Math.max(0, f.actionTimer - dt);
    if (f.fireCooldown > 0) f.fireCooldown = Math.max(0, f.fireCooldown - dt);
    if (f.buildCooldown > 0) f.buildCooldown = Math.max(0, f.buildCooldown - dt);
    if (f.parryTimer > 0) f.parryTimer = Math.max(0, f.parryTimer - dt);
    if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
    if (f.coyoteTimer > 0) f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);
    if (f.jumpBufferTimer > 0) f.jumpBufferTimer = Math.max(0, f.jumpBufferTimer - dt);
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 5);
    if (f.muzzleFlashTimer > 0) f.muzzleFlashTimer = Math.max(0, f.muzzleFlashTimer - dt * 11);
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) f.combo = 0;
    }

    f.rig.setHitFlash(f.hitFlash);
    f.rig.setMuzzleFlash(f.muzzleFlashTimer);
    f.rig.parryShield.visible = f.parryTimer > 0;
    f.rig.parryShield.rotation.y = this.elapsed * 3.2;

    // Storm Damage (bypasses Shield -> hits green HP directly!)
    if (this.mode !== 'exhibition' && this.mode !== 'tutorial' && this.arena) {
      const distCenter = Math.hypot(f.x - this.stormCenterX, f.z - this.stormCenterZ);
      if (distCenter > this.laserRadius) {
        const res = applyShieldAndHpDamage(f.hp, f.shield, this.stormDamagePerSec * dt, true);
        f.hp = res.hp;
      }
    }

    // Magazine Reload completion
    if (f.reloading) {
      f.reloadTimer -= dt;
      if (f.reloadTimer <= 0) {
        f.reloading = false;
        if (f.gunId) {
          const gun = getGunDef(f.gunId);
          const res = performMagReload(f.magAmmo, f.reserveAmmo, gun.magSize);
          f.magAmmo = res.magAmmo;
          f.reserveAmmo = res.reserveAmmo;
          if (f.isLocalPlayer && this.mode === 'tutorial') {
            this.tutorialReloaded = true;
          }
        }
      }
    }

    // Shield / Med Consumable Channeling
    if (f.healing) {
      f.healTimer -= dt;
      if (f.healTimer <= 0) {
        f.healing = false;
        const applied = applyFortniteConsumable(f.activeHeal, f.hp, f.shield, f.maxHp, f.maxShield);
        if (applied.applied) {
          this.decrementHealItem(f, f.activeHeal);
          f.hp = applied.hp;
          f.shield = applied.shield;
        }
        if (f.isLocalPlayer) {
          if (f.activeHeal === 'mini_shield' || f.activeHeal === 'big_shield' || f.activeHeal === 'chug_splash') {
            soundEngine.playDrinkShield();
          } else {
            soundEngine.playHeal();
          }
          if (applied.applied) this.showBanner(applied.label.toUpperCase());
          this.tutorialHealed = true;
        }
      }
    }

    // Grappler Pull Physics
    if (f.grappleActive) {
      f.grappleTimer -= dt;
      const gx = f.grappleTargetX - f.x;
      const gy = f.grappleTargetY - f.y;
      const gz = f.grappleTargetZ - f.z;
      const gDist = Math.hypot(gx, gy, gz);
      if (f.grappleTimer <= 0 || gDist < 2.2) {
        f.grappleActive = false;
        f.vy = Math.max(f.vy, 5.2);
      } else {
        const pullSpeed = 24.5;
        f.vx = (gx / gDist) * pullSpeed;
        f.vy = (gy / gDist) * pullSpeed + 1.8;
        f.vz = (gz / gDist) * pullSpeed;
        f.grounded = false;
        f.yaw = Math.atan2(gx, gz);
      }
    }

    // Stagger windup melee / pickaxe hit delivery
    if (f.attackPending !== 'none') {
      f.attackWindup -= dt;
      if (f.attackWindup <= 0 && !f.attackHitDelivered) {
        f.attackHitDelivered = true;
        this.resolveMeleeHit(f, f.attackPending === 'heavy', f.attackPending === 'pickaxe');
        f.attackPending = 'none';
      }
    }

    // Gather Input
    if (f.stunTimer <= 0) {
      if (f.isLocalPlayer) {
        this.applyLocalPlayerControls(f, dt, speedBonus);
      } else {
        this.stepFighterAI(f, dt, speedBonus);
      }
    }

    // World Loot Pickup
    if (!f.isLocalPlayer || this.lootPickupMode === 'auto') {
      this.checkLootPickups(f);
    }

    // Physics Integration
    const prevX = f.x;
    const prevZ = f.z;
    const prevY = f.y;
    const gravity = 25.5;
    if (!f.grappleActive) {
      f.vy -= gravity * dt;
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;

    const worldLimit = (this.arena?.layout.radius ?? 185) - 2;
    const radDist = Math.hypot(f.x, f.z);
    if (radDist > worldLimit) {
      const s = worldLimit / radDist;
      f.x *= s;
      f.z *= s;
    }

    this.resolveHorizontalWalls(f);

    const surfaceY = this.getSurfaceHeightAt(f.x, f.z, prevY);
    if (f.y <= surfaceY + 0.02 && f.vy <= 0.1) {
      f.y = surfaceY;
      f.vy = 0;
      f.grounded = true;
      f.coyoteTimer = 0.12;
    } else if (f.y > surfaceY + 0.14) {
      f.grounded = false;
    }

    if (f.isLocalPlayer && this.mode === 'tutorial') {
      this.tutorialMoveDist += Math.hypot(f.x - prevX, f.z - prevZ);
    }

    if (!f.grappleActive) {
      const damp = f.slideTimer > 0 ? 2.8 : f.grounded ? 8.2 : 1.8;
      f.vx *= Math.exp(-damp * dt);
      f.vz *= Math.exp(-damp * dt);
    }

    if (f.isLocalPlayer && this.matchEmoteTimer > 0) {
      this.matchEmoteTimer = Math.max(0, this.matchEmoteTimer - dt);
    }

    // Pose resolution
    const hSpeed = Math.hypot(f.vx, f.vz);
    if (f.stunTimer > 0) {
      f.pose = 'stun';
    } else if (f.grappleActive) {
      f.pose = 'grapple';
    } else if (f.slideTimer > 0) {
      f.pose = 'slide';
    } else if (f.healing) {
      f.pose = 'heal';
    } else if (f.reloading) {
      f.pose = 'reload';
    } else if (f.actionTimer > 0) {
      // keep explicit combat pose ('shoot', 'light', 'heavy', 'pickaxe', 'build', 'parry')
    } else if (!f.grounded) {
      f.pose = 'jump';
    } else if (hSpeed > 0.7) {
      if (f.isLocalPlayer && this.matchEmoteTimer > 0) this.matchEmoteTimer = 0;
      f.pose = 'run';
      f.stridePhase += hSpeed * dt * (f.sprinting ? 1.85 : 1.45);
    } else if (f.isLocalPlayer && this.matchEmoteTimer > 0) {
      f.pose = 'emote';
    } else {
      f.pose = 'idle';
    }

    // Visual hand tool sync
    if (f.pose === 'emote' || f.healing) {
      f.rig.setActiveTool('heal', f.gunId, f.gunRarity);
    } else if (f.buildMode) {
      f.rig.setActiveTool('build', f.gunId, f.gunRarity);
    } else if (f.activeSlot === 0 || !f.gunId) {
      f.rig.setActiveTool('pickaxe', f.gunId, f.gunRarity);
    } else {
      f.rig.setActiveTool('gun', f.gunId, f.gunRarity);
    }

    f.rig.root.position.set(f.x, f.y, f.z);
    const yawDiff = ((f.yaw - f.rig.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    f.rig.root.rotation.y += yawDiff * (1 - Math.exp(-(f.isLocalPlayer ? 18 : 10) * dt));

    // Distance-based animation throttling keeps 50-player matches butter-smooth
    const localRef = this.getLocalFighter();
    const distToCam =
      f.isLocalPlayer || !localRef ? 0 : Math.hypot(f.x - localRef.x, f.z - localRef.z);
    f.rig.root.visible = f.isLocalPlayer || distToCam <= 115;
    if (!f.rig.root.visible) return;

    f.aiAnimAccum += dt;
    const animInterval = distToCam > 85 ? 0.14 : distToCam > 48 ? 0.06 : 0;
    if (f.aiAnimAccum < animInterval) return;
    const animDt = f.aiAnimAccum;
    f.aiAnimAccum = 0;

    const actionProgress = f.actionDuration > 0 ? 1 - f.actionTimer / f.actionDuration : 0;
    const animTime =
      f.pose === 'emote' && f.isLocalPlayer && this.matchEmoteTimer > 0
        ? Math.max(0, 4.0 - this.matchEmoteTimer)
        : this.elapsed;
    animateFighterRig(
      f.rig,
      f.pose,
      animTime,
      f.stridePhase,
      actionProgress,
      f.attackIndex,
      f.loadout.emoteId ?? 'em_boogie',
      animDt,
    );
  }

  private dropFromBus(f: SimFighter): void {
    f.skyPhase = 'skydive';
    f.rig.root.visible = true;
    f.rig.setGliderOpen(false);
    f.vy = -12;
    if (f.isLocalPlayer) {
      this.showBanner('SKYDIVING — PRESS [SPACE] TO DEPLOY GLIDER!');
    }
  }

  private stepSkyDescent(f: SimFighter, dt: number): void {
    f.rig.root.visible = true;
    const groundY = this.getSurfaceHeightAt(f.x, f.z, f.y);

    if (f.isLocalPlayer) {
      if (this.consumeAction('jump')) {
        f.skyPhase = f.skyPhase === 'skydive' ? 'glider' : 'skydive';
        f.rig.setGliderOpen(f.skyPhase === 'glider');
        if (f.skyPhase === 'glider') soundEngine.playGliderOpen();
      }
      const { moveX, moveZ } = this.readLocalMoveVector();
      const len = Math.hypot(moveX, moveZ);
      const horizSpeed = f.skyPhase === 'glider' ? 19.5 : 15.0;
      if (len > 0.04) {
        f.vx = (moveX / len) * horizSpeed;
        f.vz = (moveZ / len) * horizSpeed;
        f.yaw = Math.atan2(f.vx, f.vz);
      } else {
        f.vx = Math.sin(this.cameraYaw) * (f.skyPhase === 'glider' ? 8.5 : 3.5);
        f.vz = Math.cos(this.cameraYaw) * (f.skyPhase === 'glider' ? 8.5 : 3.5);
      }
    } else {
      // Spread all 49 bots across the entire island using golden-angle spacing
      const maxSpread = Math.min(115, Math.max(48, (this.arena?.layout.radius ?? 185) * 0.68));
      const angle = f.team * 2.399963 + this.islandSeed * 0.35;
      const radial = 20 + ((f.team * 23) % Math.max(25, Math.round(maxSpread - 20)));
      const tx = Math.cos(angle) * radial;
      const tz = Math.sin(angle) * radial;
      const dx = tx - f.x;
      const dz = tz - f.z;
      const dist = Math.hypot(dx, dz) || 1;
      const spd = f.skyPhase === 'glider' ? 16 : 13;
      f.vx = (dx / dist) * spd;
      f.vz = (dz / dist) * spd;
      f.yaw = Math.atan2(f.vx, f.vz);
    }

    // Auto-deploy glider near island surface
    if (f.skyPhase === 'skydive' && f.y - groundY < 16) {
      f.skyPhase = 'glider';
      f.rig.setGliderOpen(true);
      if (f.isLocalPlayer) soundEngine.playGliderOpen();
    }

    f.vy = f.skyPhase === 'glider' ? -5.8 : -16.5;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;

    if (f.y <= groundY + 0.15) {
      f.y = groundY;
      f.vy = 0;
      f.grounded = true;
      f.skyPhase = 'ground';
      f.rig.setGliderOpen(false);
      f.pose = 'idle';
      if (f.isLocalPlayer) {
        this.showBanner('LANDED! SEARCH GOLD CHESTS [E] & HARVEST [1]!');
      }
    } else {
      f.pose = f.skyPhase === 'glider' ? 'glider' : 'skydive';
    }

    f.rig.root.position.set(f.x, f.y, f.z);
    const skyYawDiff = ((f.yaw - f.rig.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    f.rig.root.rotation.y += skyYawDiff * (1 - Math.exp(-12 * dt));
    animateFighterRig(f.rig, f.pose, this.elapsed, f.stridePhase, 0, 0, f.loadout.emoteId ?? 'em_boogie', dt);
  }

  private selectHotbarSlot(f: SimFighter, slot: HotbarSlot): void {
    f.activeSlot = slot;
    if (slot === 0) {
      f.buildMode = false;
      f.rig.setActiveTool('pickaxe', f.gunId, f.gunRarity);
    } else if (slot === 1) {
      f.buildMode = false;
      if (!f.gunId) {
        f.activeSlot = 0;
        f.rig.setActiveTool('pickaxe', null, f.gunRarity);
        if (f.isLocalPlayer) this.showBanner('EMPTY SLOT — LOOT CHESTS OR FLOOR WEAPONS!');
      } else {
        f.rig.setActiveTool('gun', f.gunId, f.gunRarity);
      }
    } else if (slot === 2) {
      if (f.secondaryGunId && f.gunId) {
        const oldId = f.gunId;
        const oldRarity = f.gunRarity;
        const oldMag = f.magAmmo;
        const oldRes = f.reserveAmmo;
        f.gunId = f.secondaryGunId;
        f.gunRarity = f.secondaryGunRarity;
        f.magAmmo = f.secondaryMagAmmo;
        f.reserveAmmo = f.secondaryReserveAmmo;
        f.secondaryGunId = oldId;
        f.secondaryGunRarity = oldRarity;
        f.secondaryMagAmmo = oldMag;
        f.secondaryReserveAmmo = oldRes;
        f.reloading = false;
        f.activeSlot = 1;
        f.buildMode = false;
        f.rig.setActiveTool('gun', f.gunId, f.gunRarity);
        if (f.isLocalPlayer) this.showBanner(`EQUIPPED: ${getGunDef(f.gunId).name.toUpperCase()}`);
      } else if (f.isLocalPlayer) {
        f.activeSlot = f.gunId ? 1 : 0;
        this.showBanner('SLOT [3] EMPTY');
      }
    } else if (slot === 3) {
      f.buildMode = false;
      this.activateMovementSlot(f, this.cameraYaw, this.cameraPitch);
    } else if (slot === 4) {
      f.buildMode = false;
      if (f.miniShields + f.bigShields + f.chugSplashes <= 0) {
        if (f.isLocalPlayer) this.showBanner('NO SHIELDS — SEARCH CHESTS OR LOOT');
        return;
      }
      f.activeHeal = f.miniShields > 0 && f.shield < 50 ? 'mini_shield' : f.bigShields > 0 ? 'big_shield' : 'chug_splash';
      this.tryStartHeal(f);
    } else if (slot === 5) {
      f.buildMode = false;
      if (f.medkits + f.bandages + f.healRocks <= 0) {
        if (f.isLocalPlayer) this.showBanner('NO MEDKITS OR BANDAGES');
        return;
      }
      f.activeHeal = f.medkits > 0 ? 'medkit' : f.bandages > 0 ? 'bandage' : 'heal_rock';
      this.tryStartHeal(f);
    }
  }

  private applyLocalPlayerControls(f: SimFighter, _dt: number, speedBonus: number): void {
    const { moveX, moveZ } = this.readLocalMoveVector();
    const len = Math.hypot(moveX, moveZ);
    const healMoveSlow = f.healing ? 0.52 : 1;

    // Tactical Sprint (ShiftLeft / ShiftRight / Phone Sprint)
    const wantsSprint =
      (this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') || this.virtualInput.sprint) &&
      len > 0.1 &&
      !f.healing &&
      f.stamina > 5;
    f.sprinting = wantsSprint;

    // Slide (Ctrl or [C] while running)
    if (this.consumeAction('slide') && f.grounded && f.slideTimer <= 0 && len > 0.2) {
      f.slideTimer = 0.72;
      const nx = moveX / len;
      const nz = moveZ / len;
      f.vx = nx * f.stats.speed * 1.68;
      f.vz = nz * f.stats.speed * 1.68;
      soundEngine.playDash();
    }

    if (len > 0.04) {
      const nx = moveX / len;
      const nz = moveZ / len;
      const accel = f.grounded ? 1 : 0.65;
      const maxSpd = f.stats.speed * speedBonus * healMoveSlow;
      f.vx = f.vx * (1 - accel * 0.45) + nx * maxSpd * accel * 0.45;
      f.vz = f.vz * (1 - accel * 0.45) + nz * maxSpd * accel * 0.45;
      if (f.actionTimer <= 0 && !f.grappleActive) {
        f.yaw = Math.atan2(nx, nz);
      }
    }

    // Jump
    if (this.consumeAction('jump')) {
      f.jumpBufferTimer = 0.14;
    }
    if (f.jumpBufferTimer > 0 && f.coyoteTimer > 0) {
      f.jumpBufferTimer = 0;
      f.coyoteTimer = 0;
      f.grappleActive = false;
      f.slideTimer = 0;
      f.vy = f.stats.jumpForce;
      f.grounded = false;
      this.jumpCount += 1;
      soundEngine.playJump();
    }

    // Toggle Build Mode [Q]
    if (this.consumeAction('toggleBuild') && !this.zeroBuildMode) {
      f.buildMode = !f.buildMode;
      if (f.buildMode) {
        this.showBanner(`BUILD MODE: ${f.buildShape.toUpperCase()} (${f.activeMaterial.toUpperCase()})`);
      } else {
        this.showBanner('COMBAT MODE');
      }
    }

    // Hotbar Slot Switching [1..6]
    if (this.consumeAction('pickaxe')) {
      this.selectHotbarSlot(f, 0);
      this.startMeleeAttack(f, false, true);
    } else if (this.consumeAction('slot1')) {
      this.selectHotbarSlot(f, 1);
    } else if (this.consumeAction('slot2')) {
      this.selectHotbarSlot(f, 2);
    } else if (this.consumeAction('slot3')) {
      this.selectHotbarSlot(f, 3);
    } else if (this.consumeAction('slot4')) {
      this.selectHotbarSlot(f, 4);
    } else if (this.consumeAction('slot5')) {
      this.selectHotbarSlot(f, 5);
    }

    // Swap active heal item [C] (when standing still / slow)
    if (this.consumeAction('swapHeal')) {
      if (len > 0.45 && f.grounded && f.slideTimer <= 0) {
        f.slideTimer = 0.72;
        soundEngine.playDash();
      } else {
        const heals: HealItemId[] = ['mini_shield', 'big_shield', 'chug_splash', 'bandage', 'medkit'];
        f.activeHeal = heals[(heals.indexOf(f.activeHeal) + 1) % heals.length];
        this.showBanner(`HEAL SELECTED: ${getHealConfig(f.activeHeal).label.toUpperCase()}`);
      }
    }

    // Primary Fire / Pickaxe Swing / Build Click
    const holdMouseShoot = this.mouseHoldFire && !this.pointerMoved && this.mouseHoldDuration > 0.14;
    const triggerPrimary =
      this.consumeAction('shoot') ||
      this.keysHeld.has('KeyG') ||
      holdMouseShoot ||
      this.virtualInput.shoot;

    if (triggerPrimary) {
      if (f.buildMode && !this.zeroBuildMode) {
        this.tryBuildPiece(f);
      } else if (f.activeSlot === 0 || !f.gunId) {
        f.activeSlot = 0;
        this.startMeleeAttack(f, false, true);
      } else {
        f.activeSlot = 1;
        const fireYaw = this.lastClickAimYaw ?? this.cameraYaw;
        const firePitch = this.lastClickAimPitch ?? this.cameraPitch;
        this.lastClickAimYaw = null;
        this.lastClickAimPitch = null;
        this.tryShootGun(f, fireYaw, firePitch);
      }
    }

    // Reload [R]
    if (this.consumeAction('reload')) {
      this.tryStartReload(f);
    }

    // Punch & Heavy Kick [J / K]
    if (this.consumeAction('light')) {
      this.startMeleeAttack(f, false, f.activeSlot === 0);
    } else if (this.consumeAction('heavy')) {
      this.startMeleeAttack(f, true, false);
    }

    // Emote Dance [Y] while standing in match
    if (this.justPressed.has('KeyY') && len < 0.25 && f.grounded) {
      this.triggerLobbyEmote();
    }
    if (len > 0.25 || this.keysHeld.has('Space')) {
      this.matchEmoteTimer = 0;
    }

    // Highlight nearest harvest weak-point ring when Pickaxe is out
    if (this.arena) {
      let nextHighlight: string | null = null;
      if (f.activeSlot === 0 && !f.buildMode) {
        let bestD = 5.4;
        for (const hn of this.harvestNodes) {
          if (hn.hp <= 0) continue;
          const d = Math.hypot(hn.x - f.x, hn.z - f.z);
          if (d < bestD && Math.abs(hn.y - f.y) < 3.6) {
            bestD = d;
            nextHighlight = hn.id;
          }
        }
      }
      if (nextHighlight !== this.activeHarvestHighlightId) {
        this.activeHarvestHighlightId = nextHighlight;
        this.arena.syncHarvestNodes(this.harvestNodes, nextHighlight);
      }
    }

    // Interact: Supply Llama [E] OR Gold/Rare Chest [E] OR Fallen Loot [E / T]
    if (this.consumeAction('interactChest')) {
      if (!this.tryOpenNearestLlama(f) && !this.tryOpenNearestChest(f)) {
        this.pickupNearestLoot(f);
      }
    } else if (this.consumeAction('pickupLoot')) {
      if (!this.pickupNearestLoot(f) && !this.tryOpenNearestLlama(f)) {
        this.tryOpenNearestChest(f);
      }
    }

    // Build Pieces & Materials [B / N (Shape) / V (Material) / F1-F4]
    if (!this.zeroBuildMode) {
      if (this.consumeAction('cycleBuild')) {
        f.buildShape = cycleBuildShape(f.buildShape);
        f.buildMode = true;
        this.showBanner(`BUILD SHAPE: ${f.buildShape.toUpperCase()} [N]`);
      } else if (this.consumeAction('cycleMaterial')) {
        this.cycleBuildMaterial();
      } else if (this.consumeAction('setBuildWall')) {
        f.buildShape = 'wall';
        f.buildMode = true;
      } else if (this.consumeAction('setBuildFloor')) {
        f.buildShape = 'floor';
        f.buildMode = true;
      } else if (this.consumeAction('setBuildStairs')) {
        f.buildShape = 'stairs';
        f.buildMode = true;
      } else if (this.consumeAction('setBuildCone')) {
        f.buildShape = 'cone';
        f.buildMode = true;
      }

      if (this.consumeAction('build')) {
        f.buildMode = true;
        this.tryBuildPiece(f);
      }
    }

    // Guard / Parry [F]
    if (this.consumeAction('parry') && f.actionTimer <= 0 && f.stamina >= 10) {
      f.stamina -= 10;
      f.healing = false;
      f.parryTimer = 0.26;
      f.pose = 'parry';
      f.actionTimer = 0.26;
      f.actionDuration = 0.26;
      this.parryAttempts += 1;
      soundEngine.playParry();
    }
  }

  private tryOpenNearestLlama(f: SimFighter): boolean {
    if (!this.arena) return false;
    let found: (typeof this.arena.llamas)[number] | null = null;
    let bestD = 4.4;
    for (const lm of this.arena.llamas) {
      if (!this.activeLlamaIds.has(lm.id)) continue;
      if (Math.abs(f.y - lm.y) > 3.2) continue;
      const d = Math.hypot(f.x - lm.x, f.z - lm.z);
      if (d < bestD) {
        bestD = d;
        found = lm;
      }
    }
    if (!found) return false;

    this.activeLlamaIds.delete(found.id);
    this.arena.syncLlamas(this.activeLlamaIds);
    soundEngine.playChestOpen();

    f.materials.wood += 150;
    f.materials.brick += 150;
    f.materials.metal += 150;
    f.reserveAmmo += 45;
    f.miniShields += 3;
    f.bigShields += 1;
    f.chugSplashes += 2;
    f.grapplerCharges = Math.min(12, f.grapplerCharges + 4);

    if (f.isLocalPlayer) {
      this.chestsOpenedCount += 1;
      this.xpEarned += 75;
      this.goldEarned += 35;
      this.showBanner('SUPPLY LLAMA OPENED! (+150 MATS, SHIELDS & +75 XP)');
    }
    this.spawnSparks(found.x, found.y + 1.0, found.z, '#A855F7', 20);
    return true;
  }

  private breakSlurpBarrel(sb: { id: string; x: number; y: number; z: number }, attacker?: SimFighter): void {
    if (!this.arena || !this.activeBarrelIds.has(sb.id)) return;
    this.activeBarrelIds.delete(sb.id);
    this.arena.syncSlurpBarrels(this.activeBarrelIds);
    this.spawnSparks(sb.x, sb.y + 0.7, sb.z, '#38BDF8', 16);
    soundEngine.playDrinkShield();

    if (attacker && attacker.hp > 0) {
      const gained = Math.min(10, Math.max(0, attacker.maxShield - attacker.shield));
      attacker.shield = Math.min(attacker.maxShield, attacker.shield + 10);
      if (attacker.isLocalPlayer) {
        this.pushDamagePopup(sb.x, sb.y + 1.2, sb.z, gained > 0 ? gained : 10, false, true);
        this.showBanner('+10 SLURP SHIELD!');
      }
    }
  }

  private tryOpenNearestChest(f: SimFighter): boolean {
    const ch = this.findNearestChest(f, 4.0);
    if (!ch) return false;
    ch.active = false;
    ch.respawnTimer = 45;
    soundEngine.playChestOpen();

    if (f.isLocalPlayer) {
      this.chestsOpenedCount += 1;
      this.xpEarned += ch.rare ? 35 : 20;
      this.goldEarned += ch.rare ? 15 : 8;
      this.showBanner(ch.rare ? 'RARE CHEST OPENED! (+EPIC/LEGENDARY LOOT)' : 'GOLD CHEST OPENED!');
      if (this.mode === 'tutorial' && this.tutorialStep >= 4) {
        this.tutorialStep = 5;
      }
    }

    // Burst 3 Fortnite loot items around the chest
    const chestGuns: GunId[] = ch.rare
      ? ['pulse_carbine', 'marksman_rifle', 'apex_railgun']
      : ['viper_smg', 'foundry_shotgun', 'pulse_carbine'];
    const chestGun = chestGuns[Math.floor(Math.random() * chestGuns.length)];
    const chestRarity: RarityTier = ch.rare ? (Math.random() < 0.35 ? 'legendary' : 'epic') : Math.random() < 0.45 ? 'rare' : 'uncommon';
    const healChoice: LootSpawn['kind'] = ch.rare ? 'chug_splash' : Math.random() < 0.5 ? 'mini_shield' : 'big_shield';

    const gY = getTerrainHeightAt(ch.x, ch.z, this.islandSeed, this.compact) + 0.14;
    const bursts: ActiveLootState[] = [
      {
        id: `dyn_${++this.dynamicLootCounter}`,
        kind: 'gun',
        gunId: chestGun,
        rarity: chestRarity,
        amount: 30,
        x: ch.x - 1.15,
        y: gY,
        z: ch.z + 0.85,
        active: true,
        respawnTimer: 0,
        dynamic: true,
      },
      {
        id: `dyn_${++this.dynamicLootCounter}`,
        kind: healChoice,
        rarity: 'rare',
        amount: healChoice === 'mini_shield' ? 3 : 1,
        x: ch.x + 1.15,
        y: gY,
        z: ch.z + 0.85,
        active: true,
        respawnTimer: 0,
        dynamic: true,
      },
      {
        id: `dyn_${++this.dynamicLootCounter}`,
        kind: 'build_pack',
        rarity: 'uncommon',
        amount: 60,
        x: ch.x,
        y: gY,
        z: ch.z + 1.35,
        active: true,
        respawnTimer: 0,
        dynamic: true,
      },
    ];
    this.lootStates.push(...bursts);
    this.spawnSparks(ch.x, ch.y + 0.8, ch.z, ch.rare ? '#38BDF8' : '#FACC15', 16);
    this.syncWorldCollectibles();
    return true;
  }

  private syncWorldCollectibles(): void {
    if (!this.arena) return;
    const activeLoot = new Set(this.lootStates.filter((l) => l.active).map((l) => l.id));
    const extras = this.lootStates.filter((l) => l.dynamic && l.active);
    this.arena.syncLootActive(activeLoot, extras);
    this.arena.syncChestsActive(new Set(this.chestStates.filter((c) => c.active).map((c) => c.id)));
  }

  private tryShootGun(f: SimFighter, aimYaw: number, aimPitch: number): void {
    if (!f.gunId) {
      this.startMeleeAttack(f, false, true);
      return;
    }
    if (f.fireCooldown > 0 || f.reloading || f.stunTimer > 0) return;

    const gun = getGunDef(f.gunId);
    if (f.magAmmo <= 0) {
      if (f.reserveAmmo > 0) {
        this.tryStartReload(f);
      } else {
        f.fireCooldown = 0.35;
        if (f.isLocalPlayer) {
          soundEngine.playDryClick();
          this.showBanner('NO BULLETS LEFT! Press [1] Pickaxe or [J] Punch!');
        }
      }
      return;
    }

    f.healing = false;
    f.buildMode = false;
    f.magAmmo -= 1;
    f.fireCooldown = 1 / gun.fireRate;
    f.yaw = aimYaw;
    f.pose = 'shoot';
    f.actionTimer = 0.16;
    f.actionDuration = 0.16;
    f.muzzleFlashTimer = 1;

    if (f.isLocalPlayer) {
      soundEngine.playShoot(gun.tier);
      if (this.mode === 'tutorial') this.tutorialShotCount += 1;
    }

    if (f.magAmmo === 0 && f.reserveAmmo > 0) {
      setTimeout(() => {
        if (!this.destroyed && f.hp > 0 && f.magAmmo === 0) {
          this.tryStartReload(f);
        }
      }, 110);
    }

    const muzzleX = f.x + Math.sin(aimYaw) * 0.72 + Math.cos(aimYaw) * 0.25;
    const muzzleY = f.y + 1.38;
    const muzzleZ = f.z + Math.cos(aimYaw) * 0.72 - Math.sin(aimYaw) * 0.25;

    let baseDx: number;
    let baseDy: number;
    let baseDz: number;
    let effectiveSpread = gun.spread;

    if (f.isLocalPlayer) {
      this.camera.getWorldDirection(_rayDir);
      const camFarX = this.camera.position.x + _rayDir.x * 75;
      const camFarY = this.camera.position.y + _rayDir.y * 75;
      const camFarZ = this.camera.position.z + _rayDir.z * 75;
      const camRayHit = traceBulletSegment(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        camFarX,
        camFarY,
        camFarZ,
        this.islandSeed,
        this.compact,
        this.arena?.layout.buildings ?? [],
        this.builtWalls,
      );
      let aimTargetX = camRayHit ? camRayHit.x : camFarX;
      let aimTargetY = camRayHit ? camRayHit.y : camFarY;
      let aimTargetZ = camRayHit ? camRayHit.z : camFarZ;
      if (Math.hypot(aimTargetX - muzzleX, aimTargetZ - muzzleZ) < 4.5) {
        aimTargetX = muzzleX + _rayDir.x * 35;
        aimTargetY = muzzleY + _rayDir.y * 35;
        aimTargetZ = muzzleZ + _rayDir.z * 35;
      }

      const toCrossX = aimTargetX - muzzleX;
      const toCrossY = aimTargetY - muzzleY;
      const toCrossZ = aimTargetZ - muzzleZ;
      const crossHoriz = Math.max(0.5, Math.hypot(toCrossX, toCrossZ));
      const crossPitch = Math.atan2(toCrossY, crossHoriz);

      const lock = this.getLocalAimLock(f, aimYaw, crossPitch);
      if (lock) {
        const lx = lock.aimX - muzzleX;
        const ly = lock.aimY - muzzleY;
        const lz = lock.aimZ - muzzleZ;
        const lLen = Math.hypot(lx, ly, lz) || 1;
        baseDx = lx / lLen;
        baseDy = ly / lLen;
        baseDz = lz / lLen;
        f.yaw = lock.aimYaw;
        effectiveSpread = gun.spread * 0.45;
      } else if (aimYaw !== this.cameraYaw) {
        const cp = Math.cos(aimPitch);
        baseDx = Math.sin(aimYaw) * cp;
        baseDy = Math.sin(aimPitch);
        baseDz = Math.cos(aimYaw) * cp;
      } else {
        const cLen = Math.hypot(toCrossX, toCrossY, toCrossZ) || 1;
        baseDx = toCrossX / cLen;
        baseDy = toCrossY / cLen;
        baseDz = toCrossZ / cLen;
      }
      if (this.adsHeld && !f.buildMode) {
        effectiveSpread *= 0.48;
      }
    } else {
      const pitchLift = Math.max(-0.48, Math.min(0.48, aimPitch));
      const cosP = Math.cos(pitchLift);
      baseDx = Math.sin(aimYaw) * cosP;
      baseDy = Math.sin(pitchLift);
      baseDz = Math.cos(aimYaw) * cosP;
      const aiSkill = Math.min(0.58, Math.max(0.22, 0.28 + (this.islandSeed % 5) * 0.045));
      effectiveSpread = gun.spread * (2.1 - aiSkill * 0.6);
    }

    const rarityHex = getRarityColorHex(f.gunRarity);
    const hexNum = parseInt(rarityHex.replace('#', ''), 16) || 0xf59e0b;
    const rarityMult = getRarityMultiplier(f.gunRarity);
    const shotDamage = Math.round(gun.damage * rarityMult);

    const barrelObstruction = traceBulletSegment(
      f.x,
      muzzleY,
      f.z,
      muzzleX,
      muzzleY,
      muzzleZ,
      this.islandSeed,
      this.compact,
      this.arena?.layout.buildings ?? [],
      this.builtWalls,
    );
    if (barrelObstruction) {
      if (barrelObstruction.kind === 'built_wall' && barrelObstruction.wallIndex !== undefined) {
        const bw = this.builtWalls[barrelObstruction.wallIndex];
        if (bw) {
          bw.hp = Math.max(0, bw.hp - shotDamage * gun.pellets);
          this.spawnSparks(barrelObstruction.x, barrelObstruction.y, barrelObstruction.z, '#F59E0B', 7);
        }
      } else {
        this.spawnSparks(barrelObstruction.x, barrelObstruction.y, barrelObstruction.z, '#CBD5E1', 5);
      }
      return;
    }

    for (let p = 0; p < gun.pellets; p++) {
      const sx = baseDx + (Math.random() - 0.5) * effectiveSpread * 2;
      const sy = baseDy + (Math.random() - 0.5) * effectiveSpread * 1.3;
      const sz = baseDz + (Math.random() - 0.5) * effectiveSpread * 2;
      const nLen = Math.hypot(sx, sy, sz) || 1;

      this.spawnBullet(
        f.id,
        gun.name,
        f.gunRarity,
        muzzleX,
        muzzleY,
        muzzleZ,
        (sx / nLen) * gun.projectileSpeed,
        (sy / nLen) * gun.projectileSpeed,
        (sz / nLen) * gun.projectileSpeed,
        shotDamage,
        gun.range / gun.projectileSpeed,
        hexNum,
      );
    }
  }

  private tryStartReload(f: SimFighter): void {
    if (!f.gunId) return;
    const gun = getGunDef(f.gunId);
    if (f.reloading || f.magAmmo >= gun.magSize || f.reserveAmmo <= 0) return;
    f.healing = false;
    f.reloading = true;
    f.reloadDuration = gun.reloadSeconds;
    f.reloadTimer = gun.reloadSeconds;
    if (f.isLocalPlayer) soundEngine.playReload();
  }

  private startMeleeAttack(f: SimFighter, isHeavy: boolean, isPickaxe = false): void {
    if (f.actionTimer > 0) return;
    const cost = isPickaxe ? 0 : isHeavy ? 18 : 8;
    if (f.stamina < cost) return;
    f.stamina -= cost;
    f.healing = false;
    f.buildMode = false;
    f.attackIndex = (f.attackIndex + 1) % 2;
    f.pose = isPickaxe ? 'pickaxe' : isHeavy ? 'heavy' : 'light';
    const dur = isHeavy ? 0.52 : 0.34;
    f.actionTimer = dur;
    f.actionDuration = dur;
    f.attackPending = isPickaxe ? 'pickaxe' : isHeavy ? 'heavy' : 'light';
    f.attackWindup = isHeavy ? 0.16 : 0.09;
    f.attackHitDelivered = false;
    if (isHeavy) {
      this.heavyCount += 1;
      if (f.isLocalPlayer) soundEngine.playKick();
    } else {
      this.lightCount += 1;
      if (f.isLocalPlayer) soundEngine.playStrike();
    }
  }

  private resolveMeleeHit(attacker: SimFighter, isHeavy: boolean, isPickaxe: boolean): void {
    const reach = isHeavy ? 3.9 : 3.35;
    const dmg = isPickaxe ? attacker.stats.pickaxeDamage : isHeavy ? 24 : 15;

    // 1. Harvest Trees (Wood), Rocks (Brick), and Crates (Metal) with Pickaxe!
    let harvested = false;
    for (const node of this.harvestNodes) {
      if (node.hp <= 0) continue;
      if (Math.hypot(node.x - attacker.x, node.z - attacker.z) <= reach + 1.35 && Math.abs(node.y - attacker.y) < 3.6) {
        const hitDmg = isPickaxe ? 50 : 25;
        const crit = attacker.attackIndex === 1;
        const yieldGain = crit ? Math.round(node.yieldPerHit * 1.65) : node.yieldPerHit;
        node.hp = Math.max(0, node.hp - hitDmg);
        attacker.materials[node.material] += yieldGain;
        harvested = true;
        if (attacker.isLocalPlayer) {
          this.harvestedTotal += yieldGain;
          if (crit) soundEngine.playHarvestCrit();
          else soundEngine.playBuild();
          this.xpEarned += crit ? 8 : 4;
          this.pushDamagePopup(node.x, node.y + 1.6, node.z, yieldGain, crit, false);
          this.showBanner(`+${yieldGain} ${node.material.toUpperCase()}${crit ? ' CRIT!' : ''}`);
          if (this.mode === 'tutorial') this.tutorialLightHit = true;
        }
        this.spawnSparks(node.x, node.y + 1.5, node.z, crit ? '#38BDF8' : '#FBBF24', 10);
        if (this.arena) {
          this.arena.syncHarvestNodes(this.harvestNodes, this.activeHarvestHighlightId);
        }
        break;
      }
    }

    // 1b. Smash Slurp Barrels for instant +10 Shield!
    if (this.arena) {
      for (const sb of this.arena.slurpBarrels) {
        if (!this.activeBarrelIds.has(sb.id)) continue;
        if (Math.hypot(sb.x - attacker.x, sb.z - attacker.z) <= reach + 1.1 && Math.abs(sb.y - attacker.y) < 3.2) {
          this.breakSlurpBarrel(sb, attacker);
        }
      }
    }

    // 2. Break player-built walls
    for (const bw of this.builtWalls) {
      if (bw.hp <= 0) continue;
      if (Math.hypot(bw.x - attacker.x, bw.z - attacker.z) <= reach + 1.1 && Math.abs(bw.y - attacker.y) < 3.2) {
        const wallDmg = isPickaxe ? 55 : Math.round(dmg * 1.5);
        bw.hp = Math.max(0, bw.hp - wallDmg);
        this.spawnSparks(bw.x, bw.y + 1.2, bw.z, '#F59E0B', 7);
      }
    }

    // 3. Damage enemy fighters
    for (const target of this.fighters) {
      if (target.id === attacker.id || target.hp <= 0 || target.team === attacker.team) continue;
      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      const dy = Math.abs(target.y - attacker.y);
      const dist = Math.hypot(dx, dz);
      if (dist > reach || dy > 2.5) continue;

      if (target.parryTimer > 0) {
        attacker.stunTimer = 1.1;
        attacker.pose = 'stun';
        attacker.actionTimer = 1.1;
        attacker.actionDuration = 1.1;
        attacker.vx = -Math.sin(attacker.yaw) * 9;
        attacker.vz = -Math.cos(attacker.yaw) * 9;
        if (target.isLocalPlayer) {
          this.parriesLanded += 1;
          soundEngine.playParry();
        }
        this.spawnSparks(target.x, target.y + 1.3, target.z, '#38BDF8', 12);
        continue;
      }

      this.applyHitDamageToFighter(
        attacker,
        target,
        dmg,
        isHeavy,
        isPickaxe ? 'Pickaxe' : isHeavy ? 'Kick' : 'Strike',
        'common',
        dist,
        target.x,
        target.y + 1.3,
        target.z,
      );

      const dirX = dist > 0.01 ? dx / dist : Math.sin(attacker.yaw);
      const dirZ = dist > 0.01 ? dz / dist : Math.cos(attacker.yaw);
      const kb = isHeavy ? 11.2 : 5.2;
      target.vx += dirX * kb;
      target.vz += dirZ * kb;
      target.vy = Math.max(target.vy, isHeavy ? 4.6 : 1.6);
    }

    if (harvested && attacker.isLocalPlayer && this.mode === 'tutorial') {
      this.tutorialLightHit = true;
    }
  }

  private applyHitDamageToFighter(
    attacker: SimFighter | undefined,
    target: SimFighter,
    damage: number,
    isCrit: boolean,
    weaponName: string,
    rarity: RarityTier,
    distance: number,
    hx: number,
    hy: number,
    hz: number,
  ): void {
    const res = applyShieldAndHpDamage(target.hp, target.shield, damage, false);
    target.hp = res.hp;
    target.shield = res.shield;
    target.hitFlash = 1;
    target.healing = false;
    target.aiAggroTimer = 9.0;

    if (res.shieldBroken) {
      soundEngine.playShieldBreak();
      this.showBanner(`${target.callsign} SHIELD CRACKED!`);
    }

    if (attacker) {
      attacker.combo += 1;
      attacker.comboTimer = 2.6;
      if (attacker.isLocalPlayer) {
        this.damageDealt += damage;
        this.pushDamagePopup(hx, hy, hz, damage, isCrit, res.shieldDamage > 0 && res.hpDamage === 0);
        if (this.mode === 'tutorial') {
          if (isCrit) this.tutorialHeavyHit = true;
          else this.tutorialLightHit = true;
        }
        soundEngine.playHit(isCrit);
        this.trauma = Math.min(1, this.trauma + (isCrit ? 0.35 : 0.16));
      }
    }

    this.spawnSparks(hx, hy, hz, res.shieldDamage > 0 ? '#38BDF8' : '#EF4444', isCrit ? 13 : 8);

    // Elimination reward + Kill Feed
    if (target.hp <= 0) {
      const killerName = attacker?.callsign ?? 'THE STORM';
      this.pushKillFeed(killerName, target.callsign, weaponName, rarity, Math.round(distance));
      this.dropLootOnElimination(target);
      if (attacker?.isLocalPlayer) {
        this.totalKills += 1;
        this.xpEarned += 55;
        this.goldEarned += 25;
        soundEngine.playCountdown(true);
        this.showBanner(`ELIMINATED ${target.callsign}! (+55 XP)`);
      }
    }
  }

  private pushDamagePopup(wx: number, wy: number, wz: number, amount: number, isCrit: boolean, isShield: boolean): void {
    this.damagePopups.push({
      id: ++this.damagePopupCounter,
      wx,
      wy,
      wz,
      amount: Math.round(amount),
      isCrit,
      isShield,
      age: 0,
    });
    if (this.damagePopups.length > 16) {
      this.damagePopups.shift();
    }
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, rarity: RarityTier, distance: number): void {
    this.killFeed.unshift({
      id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      killer,
      victim,
      weapon,
      rarity,
      distance,
    });
    if (this.killFeed.length > 5) {
      this.killFeed.length = 5;
    }
  }

  private dropLootOnElimination(victim: SimFighter): void {
    const gY = getTerrainHeightAt(victim.x, victim.z, this.islandSeed, this.compact) + 0.14;
    if (victim.gunId) {
      this.lootStates.push({
        id: `elim_${++this.dynamicLootCounter}`,
        kind: 'gun',
        gunId: victim.gunId,
        rarity: victim.gunRarity,
        amount: 35,
        x: victim.x - 0.8,
        y: gY,
        z: victim.z,
        active: true,
        respawnTimer: 0,
        dynamic: true,
      });
    }
    this.lootStates.push({
      id: `elim_${++this.dynamicLootCounter}`,
      kind: 'mini_shield',
      rarity: 'uncommon',
      amount: 2,
      x: victim.x + 0.8,
      y: gY,
      z: victim.z + 0.6,
      active: true,
      respawnTimer: 0,
      dynamic: true,
    });
    this.syncWorldCollectibles();
  }

  private activateMovementSlot(f: SimFighter, aimYaw: number, aimPitch: number): void {
    let item = f.movementItem;
    if (item === 'grappler' && f.grapplerCharges <= 0 && f.bunkerCharges > 0) item = 'bunker';
    else if (item === 'bunker' && f.bunkerCharges <= 0 && f.grapplerCharges > 0) item = 'grappler';

    if (item === 'grappler') {
      if (f.grapplerCharges <= 0) {
        if (f.isLocalPlayer) this.showBanner('GRAPPLER EMPTY (0/12)! Loot another Grappler!');
        return;
      }
      f.grapplerCharges -= 1;
      f.healing = false;
      this.dashCount += 1;

      let tx = f.x + Math.sin(aimYaw) * 28;
      let tz = f.z + Math.cos(aimYaw) * 28;
      let ty = getTerrainHeightAt(tx, tz, this.islandSeed, this.compact) + 1.4;

      if (this.arena) {
        const lift = f.isLocalPlayer ? Math.max(-0.25, Math.min(0.6, -aimPitch * 0.65 + 0.14)) : Math.max(0.06, aimPitch + 0.12);
        const cp = Math.cos(lift);
        _rayOrigin.set(f.x, f.y + 1.4, f.z);
        _rayDir.set(Math.sin(aimYaw) * cp, Math.sin(lift), Math.cos(aimYaw) * cp).normalize();
        this.raycaster.set(_rayOrigin, _rayDir);
        this.raycaster.far = 72;
        const hits = this.raycaster.intersectObjects(this.arena.collidableMeshes, false);
        if (hits.length > 0 && hits[0].distance > 2.5) {
          tx = hits[0].point.x;
          ty = hits[0].point.y + 0.5;
          tz = hits[0].point.z;
        }
      }

      f.grappleActive = true;
      f.grappleTimer = 3.0;
      f.grappleTargetX = tx;
      f.grappleTargetY = ty;
      f.grappleTargetZ = tz;

      if (f.isLocalPlayer) {
        soundEngine.playGrapple();
        if (this.mode === 'tutorial') this.tutorialGrappled = true;
      }
      return;
    }

    if (f.bunkerCharges <= 0) {
      if (f.isLocalPlayer) this.showBanner('NO PORT-A-BUNKERS LEFT!');
      return;
    }
    f.bunkerCharges -= 1;
    this.spawnWallRingAroundFighter(f, 'bunker', 220, 3.2, 3.3);
    if (f.isLocalPlayer) {
      soundEngine.playBuild();
      this.showBanner('PORT-A-BUNKER DEPLOYED!');
    }
  }

  private tryBuildPiece(f: SimFighter): void {
    if (this.zeroBuildMode) return;
    if (f.buildCooldown > 0) return;

    let mat = f.activeMaterial;
    if (f.materials[mat] < 10) {
      const alt = (['wood', 'brick', 'metal'] as MaterialType[]).find((m) => f.materials[m] >= 10);
      if (!alt) {
        if (f.isLocalPlayer) this.showBanner('OUT OF MATERIALS! Hit Trees/Rocks [1]!');
        return;
      }
      mat = alt;
      f.activeMaterial = alt;
    }

    f.materials[mat] -= 10;
    f.buildCooldown = 0.24;

    const aimYaw = f.isLocalPlayer ? this.cameraYaw : f.yaw;
    const gY = getTerrainHeightAt(f.x, f.z, this.islandSeed, this.compact);
    const snap = snapToBuildGrid(f.x, f.y, f.z, aimYaw, f.buildShape, gY);
    const matStats = getBuildMaterialStats(mat);

    this.builtWalls.push({
      id: `piece_${++this.wallIdCounter}`,
      ownerId: f.id,
      x: snap.x,
      y: snap.y,
      z: snap.z,
      width: snap.width,
      height: snap.height,
      depth: snap.depth,
      hp: matStats.maxHp,
      maxHp: matStats.maxHp,
      kind: 'build',
      shape: f.buildShape,
      material: mat,
      yaw: snap.yaw,
    });
    this.triggerShockwave(snap.x, snap.y + 0.35, snap.z, matStats.color);

    if (this.builtWalls.length > 72) {
      this.builtWalls.splice(0, this.builtWalls.length - 72);
    }

    if (f.isLocalPlayer) {
      soundEngine.playBuild();
      if (this.mode === 'tutorial') this.tutorialBuilt = true;
    }
  }

  private spawnWallRingAroundFighter(
    f: SimFighter,
    kind: 'build' | 'bunker',
    maxHp: number,
    radius: number,
    height: number,
  ): void {
    const baseY = getTerrainHeightAt(f.x, f.z, this.islandSeed, this.compact) - 0.15;
    const span = radius * 2;
    const thickness = 0.48;
    const segments: Array<{ x: number; z: number; yaw: number }> = [
      { x: f.x, z: f.z - radius, yaw: 0 },
      { x: f.x, z: f.z + radius, yaw: 0 },
      { x: f.x - radius, z: f.z, yaw: Math.PI * 0.5 },
      { x: f.x + radius, z: f.z, yaw: Math.PI * 0.5 },
    ];

    for (const s of segments) {
      this.builtWalls.push({
        id: `wall_${++this.wallIdCounter}`,
        ownerId: f.id,
        x: s.x,
        y: baseY,
        z: s.z,
        width: span,
        height,
        depth: thickness,
        hp: maxHp,
        maxHp,
        kind,
        shape: 'wall',
        material: 'metal',
        yaw: s.yaw,
      });
    }

    if (this.builtWalls.length > 72) {
      this.builtWalls.splice(0, this.builtWalls.length - 72);
    }
    this.triggerShockwave(f.x, f.y + 0.15, f.z, '#38BDF8');
  }

  private getHealCount(f: SimFighter, item: HealItemId): number {
    switch (item) {
      case 'mini_shield':
        return f.miniShields;
      case 'big_shield':
        return f.bigShields;
      case 'bandage':
        return f.bandages;
      case 'medkit':
        return f.medkits;
      case 'chug_splash':
        return f.chugSplashes;
      case 'heal_rock':
      default:
        return f.healRocks;
    }
  }

  private decrementHealItem(f: SimFighter, item: HealItemId): void {
    switch (item) {
      case 'mini_shield':
        f.miniShields = Math.max(0, f.miniShields - 1);
        break;
      case 'big_shield':
        f.bigShields = Math.max(0, f.bigShields - 1);
        break;
      case 'bandage':
        f.bandages = Math.max(0, f.bandages - 1);
        break;
      case 'medkit':
        f.medkits = Math.max(0, f.medkits - 1);
        break;
      case 'chug_splash':
        f.chugSplashes = Math.max(0, f.chugSplashes - 1);
        break;
      case 'heal_rock':
      default:
        f.healRocks = Math.max(0, f.healRocks - 1);
        break;
    }
  }

  private tryStartHeal(f: SimFighter): void {
    if (f.healing) return;

    // Pick best applicable heal if currently selected one cannot apply or has 0 stock
    const tryOrder: HealItemId[] = [
      f.activeHeal,
      'mini_shield',
      'big_shield',
      'chug_splash',
      'medkit',
      'bandage',
      'heal_rock',
    ];
    let chosen: HealItemId | null = null;
    for (const candidate of tryOrder) {
      if (this.getHealCount(f, candidate) <= 0) continue;
      const preview = applyFortniteConsumable(candidate, f.hp, f.shield, f.maxHp, f.maxShield);
      if (preview.applied) {
        chosen = candidate;
        break;
      }
    }

    if (!chosen) {
      if (f.isLocalPlayer) {
        const preview = applyFortniteConsumable(f.activeHeal, f.hp, f.shield, f.maxHp, f.maxShield);
        this.showBanner(
          this.getHealCount(f, f.activeHeal) > 0 ? preview.label.toUpperCase() : 'NO SHIELDS OR MEDS LEFT!',
        );
      }
      return;
    }

    f.activeHeal = chosen;
    const cfg = getHealConfig(chosen);
    f.reloading = false;
    f.healing = true;
    f.healDuration = cfg.channelSeconds;
    f.healTimer = cfg.channelSeconds;
  }

  private applyLootPickup(f: SimFighter, ls: ActiveLootState): void {
    const pickedRarity: RarityTier = ls.rarity ?? 'common';
    if (ls.kind === 'gun' && ls.gunId) {
      const foundGun = getGunDef(ls.gunId);
      const curGun = f.gunId ? getGunDef(f.gunId) : null;
      const scoreNew = foundGun.tier + getRarityMultiplier(pickedRarity);
      const scoreCur = curGun ? curGun.tier + getRarityMultiplier(f.gunRarity) : -1;
      if (!f.gunId || scoreNew >= scoreCur) {
        if (f.gunId && !f.secondaryGunId) {
          f.secondaryGunId = f.gunId;
          f.secondaryGunRarity = f.gunRarity;
          f.secondaryMagAmmo = f.magAmmo;
          f.secondaryReserveAmmo = f.reserveAmmo;
        }
        f.gunId = foundGun.id;
        f.gunRarity = pickedRarity;
        f.magAmmo = foundGun.magSize;
        f.reserveAmmo = foundGun.startingReserve;
        f.reloading = false;
        f.activeSlot = 1;
        f.buildMode = false;
        f.rig.setActiveTool('gun', foundGun.id, pickedRarity);
        if (f.isLocalPlayer) {
          this.showBanner(`EQUIPPED ${RARITY_COLORS[pickedRarity].name.toUpperCase()} ${foundGun.name.toUpperCase()}!`);
        }
      } else if (!f.secondaryGunId) {
        f.secondaryGunId = foundGun.id;
        f.secondaryGunRarity = pickedRarity;
        f.secondaryMagAmmo = foundGun.magSize;
        f.secondaryReserveAmmo = foundGun.startingReserve;
        if (f.isLocalPlayer) {
          this.showBanner(`STOWED ${RARITY_COLORS[pickedRarity].name.toUpperCase()} ${foundGun.name.toUpperCase()} [3]`);
        }
      } else {
        f.reserveAmmo += 20;
        if (f.isLocalPlayer) this.showBanner(`+20 AMMO (${foundGun.name})`);
      }
    } else if (ls.kind === 'ammo') {
      f.reserveAmmo += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} AMMO ROUNDS`);
    } else if (ls.kind === 'grappler') {
      f.movementItem = 'grappler';
      f.grapplerCharges = Math.min(12, f.grapplerCharges + ls.amount);
      if (f.isLocalPlayer) this.showBanner(`GRAPPLER REFILLED (${f.grapplerCharges}/12)`);
    } else if (ls.kind === 'bunker') {
      f.movementItem = 'bunker';
      f.bunkerCharges += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} PORT-A-BUNKER`);
    } else if (ls.kind === 'mini_shield') {
      f.miniShields += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} MINI SHIELD (+25 Shield up to 50)`);
    } else if (ls.kind === 'big_shield') {
      f.bigShields += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} SHIELD POTION (+50 Shield)`);
    } else if (ls.kind === 'chug_splash') {
      f.chugSplashes += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} CHUG SPLASH (+20 HP/Shield)`);
    } else if (ls.kind === 'medkit') {
      f.medkits += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} MEDKIT (100% HP)`);
    } else if (ls.kind === 'bandage') {
      f.bandages += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} BANDAGES`);
    } else if (ls.kind === 'heal_rock') {
      f.healRocks += ls.amount;
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} SLURP CRYSTAL`);
    } else if (ls.kind === 'build_pack') {
      f.materials.wood += Math.round(ls.amount * 0.5);
      f.materials.brick += Math.round(ls.amount * 0.3);
      f.materials.metal += Math.round(ls.amount * 0.2);
      if (f.isLocalPlayer) this.showBanner(`+${ls.amount} BUILD MATERIALS`);
    }

    ls.active = false;
    ls.respawnTimer = 26;
    if (f.isLocalPlayer) soundEngine.playHeal();
    this.syncWorldCollectibles();
  }

  private findNearestChest(f: SimFighter, maxDist = 4.0): ActiveChestState | null {
    let best: ActiveChestState | null = null;
    let bestD = maxDist;
    for (const ch of this.chestStates) {
      if (!ch.active) continue;
      if (Math.abs(f.y - ch.y) > 3.0) continue;
      const d = Math.hypot(f.x - ch.x, f.z - ch.z);
      if (d < bestD) {
        bestD = d;
        best = ch;
      }
    }
    return best;
  }

  private findNearestLoot(f: SimFighter, maxDist = 3.2): ActiveLootState | null {
    let best: ActiveLootState | null = null;
    let bestD = maxDist;
    for (const ls of this.lootStates) {
      if (!ls.active) continue;
      if (Math.abs(f.y - ls.y) > 2.8) continue;
      const d = Math.hypot(f.x - ls.x, f.z - ls.z);
      if (d < bestD) {
        bestD = d;
        best = ls;
      }
    }
    return best;
  }

  private pickupNearestLoot(f: SimFighter): boolean {
    const ls = this.findNearestLoot(f, 3.8);
    if (!ls) return false;
    this.applyLootPickup(f, ls);
    return true;
  }

  private checkLootPickups(f: SimFighter): void {
    const ls = this.findNearestLoot(f, 2.3);
    if (ls) {
      this.applyLootPickup(f, ls);
    }
  }

  private stepFighterAI(f: SimFighter, dt: number, speedBonus: number): void {
    f.aiThinkTimer -= dt;
    f.aiLosTimer -= dt;
    f.aiPatrolTimer -= dt;
    f.aiJumpCooldown = Math.max(0, f.aiJumpCooldown - dt);
    f.aiBurstTimer = Math.max(0, f.aiBurstTimer - dt);
    f.aiAggroTimer = Math.max(0, f.aiAggroTimer - dt);
    f.aiUnstuckTimer = Math.max(0, f.aiUnstuckTimer - dt);

    // Zero-allocation nearest alive opponent search + alive count for endgame awareness
    let enemy: SimFighter | undefined;
    let enemyDist = 99999;
    let aliveCount = 0;
    for (let i = 0; i < this.fighters.length; i++) {
      const other = this.fighters[i];
      if (other.hp <= 0) continue;
      aliveCount += 1;
      if (other.id === f.id || other.team === f.team || other.skyPhase === 'bus') continue;
      const d = Math.hypot(other.x - f.x, other.z - f.z);
      if (d < enemyDist) {
        enemyDist = d;
        enemy = other;
      }
    }

    const centerX = this.stormCenterX;
    const centerZ = this.stormCenterZ;
    const distFromCenter = Math.hypot(f.x - centerX, f.z - centerZ);
    const buildings = this.arena?.layout.buildings ?? [];
    const totalAmmo = f.magAmmo + f.reserveAmmo;
    const gun = f.gunId ? getGunDef(f.gunId) : null;
    const hasGun = gun !== null;
    const isEndgame = aliveCount <= 12 || this.laserRadius <= 42;

    // Open nearby Gold Chests when AI runs past one
    if (!hasGun || f.shield < 50) {
      this.tryOpenNearestChest(f);
    }

    // Throttle expensive terrain/wall line-of-sight checks so 49 bots stay super smooth
    if (enemy && f.aiLosTimer <= 0) {
      f.aiLosTimer = 0.24 + Math.random() * 0.16;
      f.aiHasLos =
        enemyDist <= 88
          ? hasLineOfSight(
              f.x,
              f.y,
              f.z,
              enemy.x,
              enemy.y,
              enemy.z,
              this.islandSeed,
              this.compact,
              buildings,
              this.builtWalls,
            )
          : false;
    } else if (!enemy) {
      f.aiHasLos = false;
    }
    const hasLoS = f.aiHasLos;

    if (enemy && hasLoS && enemyDist <= 68) {
      f.aiAggroTimer = Math.max(f.aiAggroTimer, 6.0);
    }

    if (this.mode === 'tutorial' && f.id === 'trainer_ai') {
      if (enemy) {
        f.yaw = Math.atan2(enemy.x - f.x, enemy.z - f.z);
        if (enemyDist > 10) {
          const dirX = (enemy.x - f.x) / enemyDist;
          const dirZ = (enemy.z - f.z) / enemyDist;
          f.vx = f.vx * 0.8 + dirX * f.stats.speed * 0.45 * 0.2;
          f.vz = f.vz * 0.8 + dirZ * f.stats.speed * 0.45 * 0.2;
        } else if ((this.tutorialStep >= 2 || f.aiAggroTimer > 0) && enemyDist <= 3.5 && Math.abs(enemy.y - f.y) < 2.5) {
          if (f.actionTimer <= 0 && f.aiBurstTimer <= 0) {
            this.startMeleeAttack(f, false, false);
            f.aiBurstTimer = 2.0;
          }
        }
      }
      return;
    }

    if (f.healing && (enemyDist < 9.5 || f.hitFlash > 0.7)) {
      f.healing = false;
    }

    const combatPriority = Boolean(
      enemy &&
        (isEndgame ||
          shouldAiPrioritizeCombat({
            enemyDist,
            hasLos: hasLoS,
            aggroTimer: f.aiAggroTimer,
            totalAmmo,
            hasGun,
            hpRatio: f.hp / Math.max(1, f.maxHp),
          })),
    );

    if (f.aiThinkTimer <= 0) {
      f.aiThinkTimer = 0.26 + Math.random() * 0.24;
      if (Math.random() < 0.34) f.aiStrafeDir *= -1;

      if (combatPriority) {
        f.aiLootTargetId = null;
        f.aiChestTargetId = null;
      } else {
        const curTier = gun ? gun.tier : 0;
        const needsAmmo = hasGun && totalAmmo <= 10;
        const needsShield = f.shield < 50;

        let bestLoot: ActiveLootState | null = null;
        let bestChest: ActiveChestState | null = null;
        let bestScore = -Infinity;
        const lootSafeMax = Math.max(6, this.laserRadius - 6);
        for (const ls of this.lootStates) {
          if (!ls.active) continue;
          if (Math.hypot(ls.x - centerX, ls.z - centerZ) > lootSafeMax) continue;
          const d = Math.hypot(ls.x - f.x, ls.z - f.z);
          if (d > 82) continue;

          let value = 0;
          if (ls.kind === 'gun' && ls.gunId) {
            const t = getGunDef(ls.gunId).tier;
            value = !hasGun ? 85 + t * 10 : t > curTier ? 58 + (t - curTier) * 18 : needsAmmo ? 34 : 4;
          } else if (ls.kind === 'ammo') {
            value = needsAmmo ? 52 : hasGun && totalAmmo < 30 ? 22 : 2;
          } else if (ls.kind === 'mini_shield' || ls.kind === 'big_shield' || ls.kind === 'chug_splash') {
            value = needsShield ? 54 : 16;
          } else if (ls.kind === 'medkit' || ls.kind === 'bandage') {
            value = f.hp < 70 ? 50 : 12;
          } else if (ls.kind === 'bunker' || ls.kind === 'grappler' || ls.kind === 'build_pack') {
            value = 22;
          }
          const score = value - d * 0.65;
          if (score > bestScore) {
            bestScore = score;
            bestLoot = ls;
          }
        }
        if (!hasGun || bestScore < 42) {
          for (const ch of this.chestStates) {
            if (!ch.active) continue;
            if (Math.hypot(ch.x - centerX, ch.z - centerZ) > lootSafeMax) continue;
            const d = Math.hypot(ch.x - f.x, ch.z - f.z);
            if (d > 82) continue;
            const score = (hasGun ? 48 : 82) - d * 0.6;
            if (score > bestScore) {
              bestScore = score;
              bestLoot = null;
              bestChest = ch;
            }
          }
        }
        f.aiLootTargetId = bestScore > 6 && bestLoot ? bestLoot.id : null;
        f.aiChestTargetId = bestScore > 6 && bestChest ? bestChest.id : null;
      }
    }

    // Fortnite AI Build Defense when shot in Battle Royale!
    if (
      !this.zeroBuildMode &&
      f.hitFlash > 0.7 &&
      f.buildCooldown <= 0 &&
      f.materials.wood >= 10 &&
      enemy &&
      enemyDist > 7
    ) {
      f.yaw = Math.atan2(enemy.x - f.x, enemy.z - f.z);
      f.buildShape = 'wall';
      this.tryBuildPiece(f);
    }

    // Heal / Drink Shields behind cover when safe
    if (
      !f.healing &&
      !isEndgame &&
      (f.hp < f.maxHp * 0.5 || f.shield < 25) &&
      enemyDist > 16 &&
      (!hasLoS || enemyDist > 26)
    ) {
      this.tryStartHeal(f);
    }

    // Refresh rotating patrol waypoint inside safe zone so no bot EVER freezes
    const safePatrolRadius = Math.max(4, Math.min(this.laserRadius * 0.68, 52));
    if (
      f.aiPatrolTimer <= 0 ||
      Math.hypot(f.aiPatrolX - f.x, f.aiPatrolZ - f.z) < 3.2 ||
      Math.hypot(f.aiPatrolX - centerX, f.aiPatrolZ - centerZ) > safePatrolRadius + 4
    ) {
      const patrolAngle = Math.random() * Math.PI * 2;
      const patrolDist = (0.2 + Math.random() * 0.75) * safePatrolRadius;
      f.aiPatrolX = centerX + Math.cos(patrolAngle) * patrolDist;
      f.aiPatrolZ = centerZ + Math.sin(patrolAngle) * patrolDist;
      f.aiPatrolTimer = 2.8 + Math.random() * 3.0;
    }

    let goalX = f.aiPatrolX;
    let goalZ = f.aiPatrolZ;
    let moveFactor = 0.88;
    let targetBuildingId: string | undefined;

    const stormEdgeThreshold = Math.max(5, this.laserRadius * 0.74);
    if (distFromCenter > stormEdgeThreshold) {
      // Push inside the safe zone with slight spread so endgame bots don't stack at exact (0,0)
      const jitterAng = (f.team * 1.9 + this.elapsed * 0.25) % (Math.PI * 2);
      const jitterR = Math.min(6, Math.max(1.5, this.laserRadius * 0.22));
      goalX = centerX + Math.cos(jitterAng) * jitterR;
      goalZ = centerZ + Math.sin(jitterAng) * jitterR;
      moveFactor = 1.0;
    } else if (f.aiChestTargetId && !combatPriority) {
      const targetChest = this.chestStates.find((c) => c.id === f.aiChestTargetId && c.active);
      if (targetChest) {
        goalX = targetChest.x;
        goalZ = targetChest.z;
        targetBuildingId = targetChest.buildingId;
        moveFactor = 0.96;
      } else {
        f.aiChestTargetId = null;
      }
    } else if (f.aiLootTargetId && !combatPriority) {
      const targetLoot = this.lootStates.find((l) => l.id === f.aiLootTargetId && l.active);
      if (targetLoot) {
        goalX = targetLoot.x;
        goalZ = targetLoot.z;
        targetBuildingId = targetLoot.buildingId;
        moveFactor = 0.96;
      } else {
        f.aiLootTargetId = null;
      }
    } else if (enemy) {
      const dirX = (enemy.x - f.x) / (enemyDist || 1);
      const dirZ = (enemy.z - f.z) / (enemyDist || 1);
      const perpX = -dirZ * f.aiStrafeDir;
      const perpZ = dirX * f.aiStrafeDir;
      const effectiveRange = gun ? gun.range : 10;

      if (!hasGun || !hasLoS || totalAmmo === 0 || enemyDist > Math.min(effectiveRange * 0.72, 42)) {
        // Actively close distance while weaving so bots never stall behind buildings
        goalX = enemy.x + perpX * (isEndgame ? 2.5 : 1.0);
        goalZ = enemy.z + perpZ * (isEndgame ? 2.5 : 1.0);
        moveFactor = 0.98;
      } else if (enemyDist <= 6.0) {
        goalX = f.x + perpX * 8 + dirX * 2.5;
        goalZ = f.z + perpZ * 8 + dirZ * 2.5;
        moveFactor = 0.95;
      } else {
        const engageBand = Math.min(effectiveRange * 0.48, isEndgame ? 11 : f.aiPolicy === 'hunter' ? 13 : 22);
        const pushForward = enemyDist > engageBand ? 5.5 : 1.5;
        goalX = f.x + perpX * 11 + dirX * pushForward;
        goalZ = f.z + perpZ * 11 + dirZ * pushForward;
        moveFactor = 0.92;
      }
    }

    const steered = computeAiSteerPoint(f.x, f.z, goalX, goalZ, targetBuildingId, buildings);
    let sdx = steered.x - f.x;
    let sdz = steered.z - f.z;
    let sDist = Math.hypot(sdx, sdz);

    // Guarantee non-zero desired direction during unstuck recovery or tiny endgame rings
    if (f.aiUnstuckTimer > 0) {
      sdx = Math.sin(f.aiUnstuckAngle);
      sdz = Math.cos(f.aiUnstuckAngle);
      sDist = 4;
    } else if (sDist <= 0.6) {
      sdx = f.aiPatrolX - f.x;
      sdz = f.aiPatrolZ - f.z;
      sDist = Math.hypot(sdx, sdz);
      if (sDist <= 0.6) {
        const spin = f.team * 1.3 + this.elapsed * 0.8;
        sdx = Math.cos(spin);
        sdz = Math.sin(spin);
        sDist = 2;
      }
    }

    const nx = sdx / sDist;
    const nz = sdz / sDist;
    const spd = f.stats.speed * speedBonus * moveFactor * (f.healing ? 0.52 : 1);
    const blend = 1 - Math.exp(-8 * dt);
    f.vx += (nx * spd - f.vx) * blend;
    f.vz += (nz * spd - f.vz) * blend;

    const faceMoveHeading =
      !enemy || !hasLoS || enemyDist > 42 || f.aiLootTargetId !== null || f.aiChestTargetId !== null || f.aiUnstuckTimer > 0;
    if (faceMoveHeading) {
      f.yaw = Math.atan2(nx, nz);
    }

    const movedSinceLast = Math.hypot(f.x - f.aiLastX, f.z - f.aiLastZ);
    f.aiLastX = f.x;
    f.aiLastZ = f.z;
    if (sDist > 1.2 && movedSinceLast < 0.85 * dt) {
      f.aiStuckTimer += dt;
    } else {
      f.aiStuckTimer = Math.max(0, f.aiStuckTimer - dt * 1.8);
    }

    if (f.aiStuckTimer > 0.42) {
      f.aiStrafeDir *= -1;
      const baseHeading = Math.atan2(nx, nz);
      f.aiUnstuckAngle = baseHeading + f.aiStrafeDir * (Math.PI * 0.42);
      f.aiUnstuckTimer = 0.85;
      f.aiPatrolTimer = 0; // force a fresh patrol point next frame
      if (f.grounded && f.aiJumpCooldown <= 0) {
        f.vy = f.stats.jumpForce;
        f.grounded = false;
        f.aiJumpCooldown = 2.6;
      }
      f.aiStuckTimer = 0;
    }

    if (!enemy) return;
    const edx = enemy.x - f.x;
    const edz = enemy.z - f.z;

    if (enemyDist <= 3.8 && Math.abs(enemy.y - f.y) < 2.6) {
      f.yaw = Math.atan2(edx, edz);
      if (gun && enemyDist > 2.0 && f.magAmmo > 0 && !f.reloading && f.fireCooldown <= 0 && f.aiBurstTimer <= 0 && Math.random() < 0.35) {
        const shot = computeAiShotSolution({
          shooterX: f.x,
          shooterY: f.y,
          shooterZ: f.z,
          targetX: enemy.x,
          targetY: enemy.y,
          targetZ: enemy.z,
          targetVx: enemy.vx,
          targetVz: enemy.vz,
          islandSeed: this.islandSeed,
        });
        this.tryShootGun(f, shot.aimYaw, shot.aimPitch);
        f.fireCooldown = Math.max(f.fireCooldown, gun.fireRate < 4 ? 0.44 + Math.random() * 0.18 : 0.22);
        f.aiBurstShotsLeft -= 1;
        if (f.aiBurstShotsLeft <= 0) {
          f.aiBurstTimer = shot.burstPauseSeconds;
          f.aiBurstShotsLeft = gun.fireRate >= 4 ? 3 : 2;
        }
        return;
      }
      if (f.actionTimer <= 0) {
        this.startMeleeAttack(f, Math.random() < 0.35, !hasGun);
      }
      return;
    }

    if (gun && f.magAmmo === 0 && f.reserveAmmo > 0 && !f.reloading) {
      this.tryStartReload(f);
      return;
    }

    if (gun && !hasLoS && enemyDist <= 28 && f.magAmmo > 0 && !f.reloading && !f.healing) {
      const blockingWall = this.builtWalls.find(
        (bw) => bw.hp > 0 && Math.hypot(bw.x - f.x, bw.z - f.z) <= 14,
      );
      if (blockingWall && f.fireCooldown <= 0) {
        const aimYaw = Math.atan2(blockingWall.x - f.x, blockingWall.z - f.z);
        const aimPitch = Math.atan2((blockingWall.y + 1.2) - (f.y + 1.38), Math.max(1, Math.hypot(blockingWall.x - f.x, blockingWall.z - f.z)));
        f.yaw = aimYaw;
        this.tryShootGun(f, aimYaw, aimPitch);
        return;
      }
    }

    if (gun && hasLoS && enemyDist <= gun.range && f.magAmmo > 0 && !f.reloading && !f.healing) {
      const shot = computeAiShotSolution({
        shooterX: f.x,
        shooterY: f.y,
        shooterZ: f.z,
        targetX: enemy.x,
        targetY: enemy.y,
        targetZ: enemy.z,
        targetVx: enemy.vx,
        targetVz: enemy.vz,
        islandSeed: this.islandSeed,
      });
      f.yaw = Math.atan2(edx, edz);
      if (f.fireCooldown <= 0 && f.aiBurstTimer <= 0) {
        this.tryShootGun(f, shot.aimYaw, shot.aimPitch);
        f.fireCooldown = Math.max(f.fireCooldown, gun.fireRate < 4 ? 0.44 + Math.random() * 0.2 : 0.2 + Math.random() * 0.08);
        f.aiBurstShotsLeft -= 1;
        if (f.aiBurstShotsLeft <= 0) {
          f.aiBurstTimer = shot.burstPauseSeconds;
          f.aiBurstShotsLeft = gun.fireRate >= 4 ? 2 + Math.floor(Math.random() * 2) : 2;
        }
      }
    }
  }

  private spawnBullet(
    ownerId: string,
    weaponName: string,
    rarity: RarityTier,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    damage: number,
    life: number,
    color: number,
  ): void {
    const slot = this.bullets.find((b) => !b.active);
    if (!slot) return;
    slot.active = true;
    slot.ownerId = ownerId;
    slot.weaponName = weaponName;
    slot.rarity = rarity;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.damage = damage;
    slot.life = life;
    slot.color = color;
  }

  private stepBullets(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;
      dirty = true;

      const nextX = b.x + b.vx * dt;
      const nextY = b.y + b.vy * dt;
      const nextZ = b.z + b.vz * dt;
      b.life -= dt;

      let hitSomething = b.life <= 0;

      const obsHit = traceBulletSegment(
        b.x,
        b.y,
        b.z,
        nextX,
        nextY,
        nextZ,
        this.islandSeed,
        this.compact,
        this.arena?.layout.buildings ?? [],
        this.builtWalls,
      );
      const maxSegT = obsHit ? obsHit.t : 1;

      const segDx = nextX - b.x;
      const segDy = nextY - b.y;
      const segDz = nextZ - b.z;
      const segLenSq = segDx * segDx + segDy * segDy + segDz * segDz || 1;
      let hitTarget: SimFighter | null = null;
      let hitTargetT = maxSegT;
      let hitPx = nextX;
      let hitPy = nextY;
      let hitPz = nextZ;

      const attacker = this.fighters.find((f) => f.id === b.ownerId);
      const hitRadius = attacker?.isLocalPlayer ? 0.8 : 0.46;
      const hitVDist = attacker?.isLocalPlayer ? 1.18 : 0.96;

      for (const target of this.fighters) {
        if (target.id === b.ownerId || target.hp <= 0 || (attacker && attacker.team === target.team)) continue;
        const t = Math.max(
          0,
          Math.min(
            1,
            ((target.x - b.x) * segDx + (target.y + 1.15 - b.y) * segDy + (target.z - b.z) * segDz) / segLenSq,
          ),
        );
        if (t > hitTargetT) continue;
        const px = b.x + segDx * t;
        const py = b.y + segDy * t;
        const pz = b.z + segDz * t;
        const hDist = Math.hypot(target.x - px, target.z - pz);
        const vDist = Math.abs(py - (target.y + 1.05));
        if (hDist <= hitRadius && vDist <= hitVDist) {
          hitTarget = target;
          hitTargetT = t;
          hitPx = px;
          hitPy = py;
          hitPz = pz;
        }
      }

      if (hitTarget) {
        hitSomething = true;
        if (hitTarget.parryTimer > 0) {
          this.spawnSparks(hitPx, hitPy, hitPz, '#38BDF8', 8);
        } else {
          // 1.75x Fortnite Headshot Multiplier when bullet strikes head height!
          const isHeadshot = hitPy >= hitTarget.y + 1.46;
          const finalDmg = isHeadshot ? Math.round(b.damage * 1.75) : b.damage;
          const dist = attacker ? Math.hypot(hitTarget.x - attacker.x, hitTarget.z - attacker.z) : 15;
          this.applyHitDamageToFighter(
            attacker,
            hitTarget,
            finalDmg,
            isHeadshot,
            b.weaponName,
            b.rarity,
            dist,
            hitPx,
            hitPy,
            hitPz,
          );
        }
      } else if (this.arena) {
        for (const sb of this.arena.slurpBarrels) {
          if (!this.activeBarrelIds.has(sb.id)) continue;
          if (Math.hypot(sb.x - nextX, sb.z - nextZ) <= 0.95 && Math.abs(nextY - (sb.y + 0.65)) <= 0.95) {
            hitSomething = true;
            this.breakSlurpBarrel(sb, attacker);
            break;
          }
        }
      }

      if (!hitSomething && obsHit) {
        hitSomething = true;
        if (obsHit.kind === 'built_wall' && obsHit.wallIndex !== undefined) {
          const bw = this.builtWalls[obsHit.wallIndex];
          if (bw) {
            bw.hp = Math.max(0, bw.hp - b.damage);
            this.spawnSparks(obsHit.x, obsHit.y, obsHit.z, '#F59E0B', 7);
          }
        } else if (obsHit.kind === 'building') {
          this.spawnSparks(obsHit.x, obsHit.y, obsHit.z, '#CBD5E1', 5);
        } else {
          this.spawnSparks(obsHit.x, obsHit.y + 0.08, obsHit.z, '#94A3B8', 4);
        }
      }

      if (hitSomething) {
        b.active = false;
        _dummyMatrix.makeScale(0, 0, 0);
        this.bulletMesh.setMatrixAt(i, _dummyMatrix);
      } else {
        b.x = nextX;
        b.y = nextY;
        b.z = nextZ;
        _dummyPos.set(b.x, b.y, b.z);
        const yaw = Math.atan2(b.vx, b.vz);
        _dummyQuat.setFromAxisAngle(_rayOrigin.set(0, 1, 0), yaw);
        _dummyScale.set(1, 1, 1);
        _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
        this.bulletMesh.setMatrixAt(i, _dummyMatrix);
        this.bulletMesh.setColorAt(i, _dummyColor.setHex(b.color));
      }
    }

    if (dirty) {
      this.bulletMesh.instanceMatrix.needsUpdate = true;
      if (this.bulletMesh.instanceColor) this.bulletMesh.instanceColor.needsUpdate = true;
    }
  }

  private evaluateTutorialProgress(): void {
    if (this.tutorialStep === 0 && this.tutorialMoveDist >= 6.5) {
      this.tutorialStep = 1;
      soundEngine.playCountdown(true);
    } else if (this.tutorialStep === 1 && this.tutorialShotCount >= 2 && this.tutorialReloaded) {
      this.tutorialStep = 2;
      soundEngine.playCountdown(true);
    } else if (this.tutorialStep === 2 && (this.tutorialLightHit || this.tutorialHeavyHit)) {
      this.tutorialStep = 3;
      soundEngine.playCountdown(true);
    } else if (this.tutorialStep === 3 && (this.tutorialBuilt || this.tutorialGrappled)) {
      this.tutorialStep = 4;
      soundEngine.playCountdown(true);
    } else if (this.tutorialStep === 4 && this.tutorialHealed) {
      this.tutorialStep = 5;
      soundEngine.playCountdown(true);
    }
  }

  private spawnSparks(x: number, y: number, z: number, hexColor: string, count: number): void {
    const colorNum = parseInt(hexColor.replace('#', ''), 16) || 0xf59e0b;
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const sp = this.sparks[i];
      if (!sp.active) {
        sp.active = true;
        sp.x = x;
        sp.y = y;
        sp.z = z;
        const a = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 7.5;
        sp.vx = Math.cos(a) * spd;
        sp.vy = 2 + Math.random() * 5.5;
        sp.vz = Math.sin(a) * spd;
        sp.maxLife = 0.28 + Math.random() * 0.25;
        sp.life = sp.maxLife;
        sp.color = colorNum;
        spawned += 1;
      }
    }
  }

  private stepSparks(dt: number): void {
    let anyActive = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      anyActive = true;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        _dummyMatrix.makeScale(0, 0, 0);
        this.sparkMesh.setMatrixAt(i, _dummyMatrix);
        continue;
      }
      sp.vy -= 18 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
      const scale = Math.max(0.05, sp.life / sp.maxLife);
      _dummyPos.set(sp.x, sp.y, sp.z);
      _dummyQuat.identity();
      _dummyScale.setScalar(scale);
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.sparkMesh.setMatrixAt(i, _dummyMatrix);
      this.sparkMesh.setColorAt(i, _dummyColor.setHex(sp.color));
    }
    if (anyActive) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }
  }

  private triggerShockwave(x: number, y: number, z: number, colorHex: string): void {
    this.shockwaveRing.position.set(x, y, z);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.set(colorHex);
    this.shockwaveRing.scale.setScalar(1);
    this.shockwaveRing.visible = true;
    this.shockwaveTimer = 0.35;
  }

  public endMatchEarly(): void {
    const local = this.getLocalFighter();
    this.finishMatch(local?.id ?? null);
  }

  private finishMatch(winnerId: string | null): void {
    if (this.matchEndDispatched) return;
    this.matchEndDispatched = true;
    this.phase = 'finished';

    const local = this.getLocalFighter();
    const rival = this.getPrimaryRival();
    const winner = this.fighters.find((f) => f.id === winnerId) ?? null;
    const won = Boolean(local && winnerId === local.id);

    if (won) soundEngine.playVictoryRoyale();
    this.emitSnapshot(true, winner);

    if (this.config?.onMatchEnd && local && rival) {
      const totalHits = this.lightCount + this.heavyCount;
      const winXp = won ? 120 : 30;
      const winGold = won ? 60 : 15;
      this.config.onMatchEnd({
        won,
        winnerId,
        winnerCallsign: winner?.callsign ?? null,
        rivalId: rival.id,
        rivalCallsign: rival.callsign,
        rivalLevel: rival.accountLevel,
        rivalLoadout: rival.loadout,
        damageDealt: Math.round(this.damageDealt),
        parriesLanded: this.parriesLanded,
        knockdown: won,
        hpRatioRemaining: Math.max(0.1, local.hp / Math.max(1, local.maxHp)),
        xpEarned: this.xpEarned + winXp,
        goldEarned: this.goldEarned + winGold,
        crownsEarned: this.crownsHeld + (won ? 1 : 0),
        killsEarned: this.totalKills,
        heuristicsSample: {
          aggression: Math.min(1, totalHits / 25),
          jumpRate: Math.min(1, this.jumpCount / 18),
          kickRatio: totalHits > 0 ? this.heavyCount / totalHits : 0.4,
          parryReflex: Math.min(1, this.parryAttempts / 10),
          dashFrequency: Math.min(1, this.dashCount / 14),
        },
      });
    }
  }

  private projectOpponentTags(local: SimFighter | undefined): NametagProjection[] {
    if (!local || this.mode === 'exhibition') return [];
    // Rank alive opponents by distance and cap floating HUD tags to nearest 6 so 50-player HUD stays clean & fast
    const nearest = this.fighters
      .filter((f) => f.id !== local.id && f.hp > 0 && f.skyPhase !== 'bus')
      .map((f) => ({ f, dist: Math.hypot(f.x - local.x, f.z - local.z) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 6);

    const tags: NametagProjection[] = [];
    for (const entry of nearest) {
      const f = entry.f;
      const dist = Math.round(entry.dist);
      _projVec.set(f.x, f.y + 2.35, f.z);
      _projVec.project(this.camera);

      const inFront = _projVec.z <= 1;
      let nx = _projVec.x;
      let ny = _projVec.y;
      if (!inFront) {
        nx = -nx;
        ny = -Math.abs(ny);
      }
      const onScreen = inFront && Math.abs(nx) <= 0.88 && ny >= -0.52 && ny <= 0.62;
      const clampedX = Math.max(-0.86, Math.min(0.86, nx));
      const clampedY = !inFront
        ? -0.46
        : onScreen
        ? Math.max(-0.52, Math.min(0.62, ny))
        : Math.max(-0.46, Math.min(0.48, ny));

      tags.push({
        id: f.id,
        callsign: f.callsign,
        xPct: (clampedX * 0.5 + 0.5) * 100,
        yPct: (-clampedY * 0.5 + 0.5) * 100,
        inFront,
        onScreen,
        distance: dist,
        hpPct: Math.max(0, Math.min(100, Math.round((f.hp / Math.max(1, f.maxHp)) * 100))),
        shieldPct: Math.max(0, Math.min(100, Math.round((f.shield / Math.max(1, f.maxShield)) * 100))),
        gunName: f.gunId ? getGunDef(f.gunId).name : 'Pickaxe',
      });
    }
    return tags;
  }

  private projectDamagePopups(): FloatingDamageEvent[] {
    const out: FloatingDamageEvent[] = [];
    for (const dp of this.damagePopups) {
      _projVec.set(dp.wx, dp.wy + dp.age * 1.4, dp.wz);
      _projVec.project(this.camera);
      if (_projVec.z > 1) continue;
      out.push({
        id: dp.id,
        xPct: (_projVec.x * 0.5 + 0.5) * 100,
        yPct: (-_projVec.y * 0.5 + 0.5) * 100,
        amount: dp.amount,
        isCrit: dp.isCrit,
        isShield: dp.isShield,
        age: dp.age,
      });
    }
    return out;
  }

  private buildHotbarItems(local: SimFighter | undefined): HotbarItem[] {
    if (!local) return [];
    const pickaxeDef = PICKAXES.find((p) => p.id === local.loadout.pickaxeId) ?? PICKAXES[0];
    const gun1 = local.gunId ? getGunDef(local.gunId) : null;
    const gun2 = local.secondaryGunId ? getGunDef(local.secondaryGunId) : null;
    const movCharges = local.movementItem === 'grappler' ? local.grapplerCharges : local.bunkerCharges;
    const shieldCount = local.miniShields + local.bigShields + local.chugSplashes;
    const medCount = local.medkits + local.bandages + local.healRocks;
    return [
      {
        slot: 0,
        kind: 'pickaxe',
        name: pickaxeDef.name,
        rarity: pickaxeDef.rarity,
      },
      gun1
        ? {
            slot: 1,
            kind: 'gun',
            name: gun1.name,
            rarity: local.gunRarity,
            gunId: gun1.id,
            magAmmo: local.magAmmo,
            magCapacity: gun1.magSize,
            reserveAmmo: local.reserveAmmo,
          }
        : {
            slot: 1,
            kind: 'empty',
            name: 'Empty',
            rarity: 'common',
          },
      gun2
        ? {
            slot: 2,
            kind: 'gun',
            name: gun2.name,
            rarity: local.secondaryGunRarity,
            gunId: gun2.id,
            magAmmo: local.secondaryMagAmmo,
            magCapacity: gun2.magSize,
            reserveAmmo: local.secondaryReserveAmmo,
          }
        : {
            slot: 2,
            kind: 'empty',
            name: 'Empty',
            rarity: 'common',
          },
      movCharges > 0
        ? {
            slot: 3,
            kind: 'mobility',
            name: local.movementItem === 'grappler' ? 'Grappler' : 'Port-A-Bunker',
            rarity: local.movementItem === 'grappler' ? 'epic' : 'rare',
            movementId: local.movementItem,
            count: movCharges,
          }
        : {
            slot: 3,
            kind: 'empty',
            name: 'Empty',
            rarity: 'common',
          },
      shieldCount > 0
        ? {
            slot: 4,
            kind: 'heal',
            name: local.miniShields > 0 ? 'Mini Shield' : local.bigShields > 0 ? 'Shield Pot' : 'Chug Splash',
            rarity: local.bigShields > 0 || local.chugSplashes > 0 ? 'rare' : 'uncommon',
            healId: local.miniShields > 0 ? 'mini_shield' : local.bigShields > 0 ? 'big_shield' : 'chug_splash',
            count: shieldCount,
          }
        : {
            slot: 4,
            kind: 'empty',
            name: 'Empty',
            rarity: 'common',
          },
      medCount > 0
        ? {
            slot: 5,
            kind: 'heal',
            name: local.medkits > 0 ? 'Medkit' : local.bandages > 0 ? 'Bandage' : 'Heal Rock',
            rarity: local.medkits > 0 ? 'uncommon' : 'common',
            healId: local.medkits > 0 ? 'medkit' : local.bandages > 0 ? 'bandage' : 'heal_rock',
            count: medCount,
          }
        : {
            slot: 5,
            kind: 'empty',
            name: 'Empty',
            rarity: 'common',
          },
    ];
  }

  private emitSnapshot(force: boolean, winnerOverride?: SimFighter | null): void {
    const now = performance.now();
    if (!force && now - this.lastSnapEmit < 85) return;
    this.lastSnapEmit = now;

    const local = this.getLocalFighter();
    const rival = this.getPrimaryRival();
    const gun = local?.gunId ? getGunDef(local.gunId) : null;

    // Nearby Supply Llama, Chest OR Loot interaction prompt
    let nearbyInteractPrompt: string | null = null;
    let nearbyLootLabel: string | null = null;
    if (local && local.skyPhase === 'ground' && this.mode !== 'exhibition') {
      const llama = this.arena?.llamas.find(
        (lm) => this.activeLlamaIds.has(lm.id) && Math.abs(local.y - lm.y) <= 3.2 && Math.hypot(local.x - lm.x, local.z - lm.z) < 4.4,
      );
      if (llama) {
        nearbyInteractPrompt = '[E] SEARCH SUPPLY LLAMA';
      } else {
        const ch = this.findNearestChest(local, 4.2);
        if (ch) {
          nearbyInteractPrompt = ch.rare ? '[E] SEARCH RARE BLUE CHEST' : '[E] SEARCH GOLD CHEST';
        } else {
          const ls = this.findNearestLoot(local, 4.8);
          if (ls) {
            nearbyLootLabel =
              ls.kind === 'gun' && ls.gunId
                ? `${RARITY_COLORS[ls.rarity ?? 'common'].name} ${getGunDef(ls.gunId).name}`
                : ls.kind.replace(/_/g, ' ').toUpperCase();
            nearbyInteractPrompt =
              this.lootPickupMode === 'manual' ? `[E / T] PICK UP ${nearbyLootLabel}` : nearbyLootLabel;
          }
        }
      }
    }

    const distFromCenter = local ? Math.round(Math.hypot(local.x - this.stormCenterX, local.z - this.stormCenterZ)) : 0;
    const rivalDist = local && rival ? Math.round(Math.hypot(rival.x - local.x, rival.z - local.z)) : 0;
    const groundAtLocal = local ? getTerrainHeightAt(local.x, local.z, this.islandSeed, this.compact) : 0;

    const movItem: MovementItemId = local?.movementItem ?? 'grappler';
    const movCharges = movItem === 'grappler' ? (local?.grapplerCharges ?? 0) : (local?.bunkerCharges ?? 0);
    const reloadState = computeReloadRebootState({
      mode: this.mode,
      laserRadius: this.laserRadius,
      rebootsRemaining: this.reloadRebootsRemaining,
      stormPhase: this.stormPhase,
    });

    this.onSnapshot({
      phase: this.phase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      skyPhase: local?.skyPhase ?? 'ground',
      altitude: Math.max(0, Math.round((local?.y ?? 0) - groundAtLocal)),
      busProgress: Number(this.busProgress.toFixed(2)),
      playerHp: Math.max(0, Math.round(local?.hp ?? 0)),
      playerMaxHp: local?.maxHp ?? 100,
      playerShield: Math.max(0, Math.round(local?.shield ?? 0)),
      playerMaxShield: local?.maxShield ?? 100,
      playerStamina: Math.round(local?.stamina ?? 100),
      playerSprinting: local?.sprinting ?? false,
      playerSliding: (local?.slideTimer ?? 0) > 0,
      playerCombo: local?.combo ?? 0,
      buildMode: local?.buildMode ?? false,
      zeroBuildMode: this.zeroBuildMode,
      reloadMode: this.mode === 'reload',
      reloadRebootsActive: reloadState.rebootsActive,
      reloadRebootsRemaining: this.reloadRebootsRemaining,
      rebootTimer: Number(this.rebootTimer.toFixed(1)),
      activeSlot: local?.activeSlot ?? 0,
      hotbar: this.buildHotbarItems(local),
      slot1: {
        gunId: gun ? gun.id : null,
        gunName: gun ? gun.name : 'Empty',
        rarity: local?.gunRarity ?? 'common',
        magAmmo: local?.magAmmo ?? 0,
        magCapacity: gun ? gun.magSize : 0,
        reserveAmmo: local?.reserveAmmo ?? 0,
        reloading: local?.reloading ?? false,
        reloadProgress: local?.reloading && local.reloadDuration > 0 ? 1 - local.reloadTimer / local.reloadDuration : 0,
      },
      slot2: {
        itemId: movItem,
        label: movItem === 'grappler' ? 'Grappler' : 'Bunker',
        charges: movCharges,
        maxCharges: movItem === 'grappler' ? 12 : 6,
        activePulling: local?.grappleActive ?? false,
        pullSecondsLeft: Math.max(0, Number((local?.grappleTimer ?? 0).toFixed(1))),
      },
      slot3: {
        activeHeal: local?.activeHeal ?? 'mini_shield',
        miniShields: local?.miniShields ?? 0,
        bigShields: local?.bigShields ?? 0,
        bandages: local?.bandages ?? 0,
        medkits: local?.medkits ?? 0,
        chugSplashes: local?.chugSplashes ?? 0,
        healRocks: local?.healRocks ?? 0,
        healing: local?.healing ?? false,
        healProgress: local?.healing && local.healDuration > 0 ? 1 - local.healTimer / local.healDuration : 0,
        healLabel: getHealConfig(local?.activeHeal ?? 'mini_shield').label,
      },
      materials: {
        wood: local?.materials.wood ?? 0,
        brick: local?.materials.brick ?? 0,
        metal: local?.materials.metal ?? 0,
      },
      activeMaterial: local?.activeMaterial ?? 'wood',
      buildShape: local?.buildShape ?? 'wall',
      lootPickupMode: this.lootPickupMode,
      stormPhase: this.stormPhase,
      stormPhaseSecondsLeft: Math.ceil(this.stormPhaseSecondsLeft),
      laserRadius: Math.round(this.laserRadius),
      laserMaxRadius: this.arena?.layout.laserStartRadius ?? LASER_START_RADIUS,
      laserShrinkRate: this.laserShrinkRate,
      stormCenterX: this.stormCenterX,
      stormCenterZ: this.stormCenterZ,
      distanceFromCenter: distFromCenter,
      outsideLaser: distFromCenter > this.laserRadius && (local?.skyPhase ?? 'ground') === 'ground',
      nearbyInteractPrompt,
      nearbyLootLabel,
      nearbyLootPrompt: nearbyInteractPrompt,
      playerX: local?.x ?? 0,
      playerZ: local?.z ?? 0,
      playerYaw: this.cameraYaw,
      islandRadius: this.arena?.layout.radius ?? 185,
      minimapRivals: this.fighters
        .filter((f) => f.id !== local?.id && f.hp > 0)
        .map((f) => ({ id: f.id, x: f.x, z: f.z, isEnemy: true })),
      rivalName: rival?.callsign ?? 'RIVAL',
      rivalLevel: rival?.accountLevel ?? 1,
      rivalHp: Math.max(0, Math.round(rival?.hp ?? 0)),
      rivalMaxHp: rival?.maxHp ?? 100,
      rivalShield: Math.max(0, Math.round(rival?.shield ?? 0)),
      rivalLoadout: rival?.loadout ?? DEFAULT_LOADOUT,
      rivalDistance: rivalDist,
      aimLockedTarget:
        local && this.phase === 'active' && local.skyPhase === 'ground'
          ? (this.getLocalAimLock(local)?.callsign ?? null)
          : null,
      opponentTags: this.projectOpponentTags(local),
      floatingDamage: this.projectDamagePopups(),
      killFeed: [...this.killFeed],
      aliveCount: this.fighters.filter((f) => f.hp > 0).length,
      totalFighters: this.fighters.length,
      kills: this.totalKills,
      xpEarned: this.xpEarned,
      goldEarned: this.goldEarned,
      crownsHeld: this.crownsHeld,
      damageDealt: Math.round(this.damageDealt),
      winnerId: winnerOverride?.id ?? null,
      winnerCallsign: winnerOverride?.callsign ?? null,
      tutorialStep: this.tutorialStep,
      tutorialPrompt: TUTORIAL_STEPS[this.tutorialStep]?.instruction ?? '',
      tutorialDone: this.tutorialDone,
      bannerMessage: this.bannerMessage,
      adsActive: Boolean(this.adsHeld && local && !local.buildMode && local.skyPhase === 'ground'),
      thankedBusDriver: this.thankedBusDriver,
      questsProgress: {
        chests: this.chestsOpenedCount,
        harvest: this.harvestedTotal,
        elims: this.totalKills,
      },
    });
  }

  private renderFrame(dt: number): void {
    const local = this.getLocalFighter();
    const rival = this.getPrimaryRival();

    // Smooth Fortnite ADS / Sprint / Skydive FOV zoom
    const isAds = Boolean(
      this.mode !== 'exhibition' &&
        local &&
        local.skyPhase === 'ground' &&
        this.adsHeld &&
        !local.buildMode,
    );
    const targetFov = isAds
      ? 41
      : local?.skyPhase === 'skydive'
      ? 65
      : local?.sprinting
      ? 63
      : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.03) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-13 * dt));
      this.camera.updateProjectionMatrix();
    }

    const grapplerFighter = this.fighters.find((f) => f.grappleActive);
    if (grapplerFighter) {
      this.grappleLine.visible = true;
      this.grapplePositions[0] = grapplerFighter.x;
      this.grapplePositions[1] = grapplerFighter.y + 1.3;
      this.grapplePositions[2] = grapplerFighter.z;
      this.grapplePositions[3] = grapplerFighter.grappleTargetX;
      this.grapplePositions[4] = grapplerFighter.grappleTargetY;
      this.grapplePositions[5] = grapplerFighter.grappleTargetZ;
      this.grappleLine.geometry.attributes.position.needsUpdate = true;
    } else {
      this.grappleLine.visible = false;
    }

    if (rival && rival.hp > 0 && this.mode !== 'exhibition' && local?.skyPhase === 'ground') {
      this.targetLockRing.visible = true;
      this.targetLockRing.position.set(rival.x, rival.y + 0.08, rival.z);
    } else {
      this.targetLockRing.visible = false;
    }

    if (this.mode === 'exhibition' && local) {
      // Bright Fortnite Lobby Pedestal framing hero prominently with blue sky & clouds overhead
      const sway = Math.sin(this.elapsed * 0.35) * 0.12;
      _camTarget.set(local.x, local.y + 1.24, local.z);
      _camGoal.set(local.x + sway, local.y + 1.18, local.z + 3.16);
      if (!this.camLookInitialized) {
        this.camera.position.copy(_camGoal);
        _camLookCurrent.copy(_camTarget);
        this.camLookInitialized = true;
      } else {
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-10 * dt));
        _camLookCurrent.lerp(_camTarget, 1 - Math.exp(-14 * dt));
      }
      this.camera.lookAt(_camLookCurrent);
    } else if (local) {
      if (local.skyPhase === 'bus') {
        const bus = computeBattleBusPose(this.busProgress, this.arena?.layout.radius);
        _camTarget.set(bus.x, bus.y, bus.z);
        _camGoal.set(bus.x - Math.sin(bus.yaw) * 18, bus.y + 7.5, bus.z - Math.cos(bus.yaw) * 18);
        if (!this.camLookInitialized) {
          this.camera.position.copy(_camGoal);
          _camLookCurrent.copy(_camTarget);
          this.camLookInitialized = true;
        } else {
          this.camera.position.lerp(_camGoal, 1 - Math.exp(-8 * dt));
          _camLookCurrent.lerp(_camTarget, 1 - Math.exp(-12 * dt));
        }
        this.camera.lookAt(_camLookCurrent);
      } else {
        const dist = local.skyPhase !== 'ground' ? 7.2 : isAds ? 2.55 : local.slideTimer > 0 ? 4.0 : 4.35;
        const horizDist = Math.cos(this.cameraPitch) * dist;
        const vertDist = (local.slideTimer > 0 ? 1.42 : isAds ? 1.72 : 1.92) + Math.sin(this.cameraPitch) * dist;
        const shoulderOffset = isAds ? 0.64 : 0.72;
        const rightX = -Math.cos(this.cameraYaw) * shoulderOffset;
        const rightZ = Math.sin(this.cameraYaw) * shoulderOffset;

        _camTarget.set(local.x + rightX, local.y + (local.slideTimer > 0 ? 1.15 : 1.62), local.z + rightZ);
        _camGoal.set(
          local.x + rightX - Math.sin(this.cameraYaw) * horizDist,
          local.y + vertDist,
          local.z + rightZ - Math.cos(this.cameraYaw) * horizDist,
        );

        const camTerrainY = getTerrainHeightAt(_camGoal.x, _camGoal.z, this.islandSeed, this.compact) + 0.8;
        if (_camGoal.y < camTerrainY) _camGoal.y = camTerrainY;

        if (this.arena && this.arena.collidableMeshes.length > 0 && local.skyPhase === 'ground') {
          _rayOrigin.copy(_camTarget);
          _rayDir.copy(_camGoal).sub(_camTarget);
          const targetDist = _rayDir.length();
          if (targetDist > 0.2) {
            _rayDir.divideScalar(targetDist);
            this.raycaster.set(_rayOrigin, _rayDir);
            this.raycaster.far = targetDist;
            const hits = this.raycaster.intersectObjects(this.arena.collidableMeshes, false);
            if (hits.length > 0 && hits[0].distance < targetDist - 0.35) {
              _camGoal.copy(_rayOrigin).addScaledVector(_rayDir, Math.max(1.6, hits[0].distance - 0.35));
            }
          }
        }

        if (this.trauma > 0) {
          const shake = this.trauma * this.trauma * 0.28;
          _camGoal.x += (Math.random() - 0.5) * shake;
          _camGoal.y += (Math.random() - 0.5) * shake;
          this.trauma = Math.max(0, this.trauma - dt * 2.2);
        }

        if (!this.camLookInitialized) {
          this.camera.position.copy(_camGoal);
          _camLookCurrent.copy(_camTarget);
          this.camLookInitialized = true;
        } else {
          this.camera.position.lerp(_camGoal, 1 - Math.exp(-15 * dt));
          _camLookCurrent.lerp(_camTarget, 1 - Math.exp(-20 * dt));
        }
        this.camera.lookAt(_camLookCurrent);
      }
    }

    if (this.renderer && !this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    } else if (this.fallbackCanvas) {
      this.renderFallback2D();
    }
  }

  private renderFallback2D(): void {
    const canvas = this.fallbackCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);

    const local = this.getLocalFighter();
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w, h) / Math.max(120, (this.arena?.layout.radius ?? 100) * 2.2);
    const ox = local ? local.x : 0;
    const oz = local ? local.z : 0;

    ctx.strokeStyle = 'rgba(168, 85, 247, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const lcx = cx + (this.stormCenterX - ox) * scale;
    const lcz = cy + (this.stormCenterZ - oz) * scale;
    ctx.arc(lcx, lcz, Math.max(10, this.laserRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    for (const b of this.arena?.layout.buildings ?? []) {
      const bx = cx + (b.x - ox) * scale - (b.width * scale) / 2;
      const bz = cy + (b.z - oz) * scale - (b.depth * scale) / 2;
      ctx.fillRect(bx, bz, b.width * scale, b.depth * scale);
    }

    for (const f of this.fighters) {
      if (f.hp <= 0) continue;
      const fx = cx + (f.x - ox) * scale;
      const fz = cy + (f.z - oz) * scale;
      ctx.fillStyle = f.isLocalPlayer ? '#FACC15' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(fx, fz, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('2D Tactical Radar Mode (Refresh browser tab to restore 3D WebGL)', w * 0.5, 28);
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.afterDrawTimer);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const dom = this.activeCanvas;
    if (dom) {
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('contextmenu', this.onContextMenu);
      if (dom.parentNode === this.container) {
        this.container.removeChild(dom);
      }
    }
    this.resizeObserver?.disconnect();
    this.clearCurrentMatch();
    this.sparkMesh.geometry.dispose();
    (this.sparkMesh.material as THREE.Material).dispose();
    this.bulletMesh.geometry.dispose();
    (this.bulletMesh.material as THREE.Material).dispose();
    this.grappleLine.geometry.dispose();
    (this.grappleLine.material as THREE.Material).dispose();
    this.targetLockRing.geometry.dispose();
    (this.targetLockRing.material as THREE.Material).dispose();
    this.shockwaveRing.geometry.dispose();
    (this.shockwaveRing.material as THREE.Material).dispose();
    this.envTex?.dispose();
    this.renderer?.dispose();
  }
}
