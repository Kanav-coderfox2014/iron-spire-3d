import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  DEFAULT_LOADOUT,
  SHADOW_PLAYER_HANDLES,
  STRATA,
  TUTORIAL_STEPS,
} from './catalog';
import { computeFighterStats, isArmorShattered } from './rules';
import { buildArena3D, BuiltArenaScene } from './threeArena';
import { animateFighterRig, buildFighterRig3D, FighterPose, FighterRig3D } from './threeFighter';
import {
  ArenaLayout,
  CombatHeuristics,
  CombatSnapshot,
  FighterLoadout,
  MatchMode,
  MatchParticipant,
  RelicId,
} from './types';

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  forward: boolean;
  back: boolean;
  jump: boolean;
  drop: boolean;
  light: boolean;
  heavy: boolean;
  dash: boolean;
  parry: boolean;
  relic: boolean;
}

interface SimFighter {
  id: string;
  callsign: string;
  team: number;
  isLocalPlayer: boolean;
  isBoss: boolean;
  spireRank: number;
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
  armorHp: number;
  stamina: number;
  pose: FighterPose;
  actionTimer: number;
  actionDuration: number;
  attackIndex: number;
  attackWindup: number;
  attackPending: 'none' | 'light' | 'heavy';
  attackHitDelivered: boolean;
  parryTimer: number;
  stunTimer: number;
  dashCooldown: number;
  portalCooldown: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dropTimer: number;
  hitFlash: number;
  combo: number;
  comboTimer: number;
  stridePhase: number;
  grounded: boolean;
  armorBroken: boolean;
  relicUsed: boolean;
  cloakTimer: number;
  aegisTimer: number;
  overdriveTimer: number;
  lifestealTimer: number;
  aiPolicy: 'rusher' | 'flanker' | 'counter';
  aiThinkTimer: number;
  aiStrafeDir: number;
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
  stratumId: number;
  participants: MatchParticipant[];
  initialHpRatio?: number;
  isServerAuthoritative?: boolean;
  onSendInput?: (input: {
    moveX: number;
    moveZ: number;
    yaw: number;
    jump: boolean;
    dash: boolean;
    parry: boolean;
    attack?: 'light' | 'heavy';
  }) => void;
  onPortalFlash?: (color: string) => void;
  onMatchEnd?: (result: {
    won: boolean;
    winnerId: string | null;
    winnerCallsign: string | null;
    rivalId: string;
    rivalCallsign: string;
    rivalRank: number;
    rivalLoadout: FighterLoadout;
    damageDealt: number;
    parriesLanded: number;
    limbKo: boolean;
    knockdown: boolean;
    hpRatioRemaining: number;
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
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _dummyMatrix = new THREE.Matrix4();
const _dummyPos = new THREE.Vector3();
const _dummyScale = new THREE.Vector3();
const _dummyQuat = new THREE.Quaternion();
const _dummyColor = new THREE.Color();

function detectSoftwareGl(): boolean {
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

export class Arena3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private arena: BuiltArenaScene | null = null;
  private fighters: SimFighter[] = [];
  private sparkMesh: THREE.InstancedMesh;
  private sparks: SparkParticle[] = [];
  private targetLockRing: THREE.Mesh;
  private shockwaveRing: THREE.Mesh;
  private shockwaveTimer = 0;
  private raycaster = new THREE.Raycaster();

  private frameId = 0;
  private destroyed = false;
  private paused = false;
  private lastTime = 0;
  private elapsed = 0;

  private mode: MatchMode = 'exhibition';
  private stratumId = 1;
  private phase: 'countdown' | 'active' | 'finished' = 'active';
  private countdownTimer = 0;
  private roundClock = 75;
  private hitstopTimer = 0;
  private trauma = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;

  private cameraYaw = 0;
  private cameraPitch = 0.16;
  private pointerDragging = false;
  private pointerButton = 0;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private virtualInput: VirtualInputState = {
    left: false,
    right: false,
    forward: false,
    back: false,
    jump: false,
    drop: false,
    light: false,
    heavy: false,
    dash: false,
    parry: false,
    relic: false,
  };
  private prevVirtualInput: VirtualInputState = { ...this.virtualInput };

  private config: MatchStartConfig | null = null;
  private onSnapshot: (snap: CombatSnapshot) => void;
  private lastSnapEmit = 0;
  private damageDealt = 0;
  private parriesLanded = 0;
  private matchEndDispatched = false;

  // Tutorial progress tracking
  private tutorialStep = 0;
  private tutorialMoveDist = 0;
  private tutorialJumped = false;
  private tutorialDropped = false;
  private tutorialLightHit = false;
  private tutorialHeavyHit = false;
  private tutorialDashed = false;
  private tutorialParried = false;
  private tutorialDone = false;

  // Heuristic counters
  private lightCount = 0;
  private heavyCount = 0;
  private jumpCount = 0;
  private parryAttempts = 0;
  private dashCount = 0;

  constructor(container: HTMLElement, onSnapshot: (snap: CombatSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0E131D');
    this.scene.fog = new THREE.FogExp2('#0E131D', 0.0052);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(56, aspect, 0.25, 320);
    this.camera.position.set(0, 8, 18);

    // Vivid 3-point + molten forge under-bounce lighting
    const hemi = new THREE.HemisphereLight('#A5F3FC', '#9A3412', 1.35);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF1D6', 2.3);
    keyLight.position.set(28, 44, 24);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 115;
    const d = 48;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#FDBA74', 0.85);
    fillLight.position.set(0, -12, 18);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#38BDF8', 1.45);
    rimLight.position.set(-30, 18, -32);
    this.scene.add(rimLight);

    // Zero-GC Pooled Sparks InstancedMesh (160 instances)
    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.36);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, 160);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < 160; i++) {
      this.sparks.push({
        active: false,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        color: 0xf59e0b,
      });
      _dummyMatrix.makeTranslation(0, -999, 0);
      this.sparkMesh.setMatrixAt(i, _dummyMatrix);
      this.sparkMesh.setColorAt(i, _dummyColor.setHex(0xf59e0b));
    }
    this.scene.add(this.sparkMesh);

    // Target Lock-On Ring under nearest opponent
    this.targetLockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.88, 28),
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.targetLockRing.rotation.x = -Math.PI / 2;
    this.targetLockRing.visible = false;
    this.scene.add(this.targetLockRing);

    // Impact Shockwave Ring
    this.shockwaveRing = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.65, 24),
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.shockwaveRing.visible = false;
    this.scene.add(this.shockwaveRing);

    this.bindEvents();
    this.startExhibition(1);
    this.lastTime = performance.now();
    this.loop();
  }

  private handleResize = () => {
    if (this.destroyed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const code = e.code;
    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code) && this.mode !== 'exhibition') {
      e.preventDefault();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    // Variable jump height cut when Spacebar released early
    if (e.code === 'Space' && this.mode !== 'exhibition') {
      const player = this.fighters.find((f) => f.isLocalPlayer);
      if (player && player.vy > 3.5) {
        player.vy *= 0.48;
      }
    }
  };

  private handleBlur = () => {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.pointerDragging = false;
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode === 'exhibition' || this.paused) return;
    this.pointerDragging = true;
    this.pointerButton = e.button;
    this.pointerMoved = false;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.pointerDragging || this.mode === 'exhibition') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY) > 6) {
      this.pointerMoved = true;
    }
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.005;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0038, 0.12, 0.78);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.pointerDragging && !this.pointerMoved && this.mode !== 'exhibition' && !this.paused) {
      if (this.pointerButton === 0 || e.button === 0) {
        this.justPressed.add('MouseLeft');
      } else if (this.pointerButton === 2 || e.button === 2) {
        this.justPressed.add('MouseRight');
      }
    }
    this.pointerDragging = false;
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.mode !== 'exhibition') e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);
  }

  public setVirtualInput(next: Partial<VirtualInputState>): void {
    this.virtualInput = { ...this.virtualInput, ...next };
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keysHeld.clear();
      this.justPressed.clear();
    }
  }

  public startExhibition(stratumId = 1, customLoadout?: FighterLoadout): void {
    const p1Loadout: FighterLoadout = customLoadout ?? {
      ...DEFAULT_LOADOUT,
      frame: 'boy',
      armorId: 'valkyrie_titanium',
      chassisColor: '#1D4ED8',
      coreColor: '#38BDF8',
      headgearId: 'hg_winged',
      backGearId: 'bg_valkyrie_wings',
      auraId: 'aura_arc',
    };
    const p2Loadout: FighterLoadout = {
      ...DEFAULT_LOADOUT,
      frame: 'girl',
      armorId: 'obsidian_carapace',
      chassisColor: '#991B1B',
      coreColor: '#F59E0B',
      headgearId: 'hg_oni_horns',
      backGearId: 'bg_blade_rack',
      auraId: 'aura_ember',
    };
    this.startMatch({
      mode: 'exhibition',
      stratumId,
      participants: [
        {
          id: 'exhibit_1',
          callsign: 'VALKYRIE_7',
          team: 1,
          isLocalPlayer: false,
          spireRank: 12,
          loadout: p1Loadout,
          spawnIndex: 0,
        },
        {
          id: 'exhibit_2',
          callsign: 'IRON_APEX',
          team: 2,
          isLocalPlayer: false,
          spireRank: 8,
          loadout: p2Loadout,
          spawnIndex: 1,
        },
      ],
    });
  }

  public startMatch(config: MatchStartConfig): void {
    this.config = config;
    this.mode = config.mode;
    this.stratumId = config.stratumId;
    this.paused = false;
    this.matchEndDispatched = false;
    this.bannerMessage = null;
    this.bannerTimer = 0;
    this.damageDealt = 0;
    this.parriesLanded = 0;
    this.lightCount = 0;
    this.heavyCount = 0;
    this.jumpCount = 0;
    this.parryAttempts = 0;
    this.dashCount = 0;

    this.tutorialStep = 0;
    this.tutorialMoveDist = 0;
    this.tutorialJumped = false;
    this.tutorialDropped = false;
    this.tutorialLightHit = false;
    this.tutorialHeavyHit = false;
    this.tutorialDashed = false;
    this.tutorialParried = false;
    this.tutorialDone = false;

    // Tear down old arena & fighters
    if (this.arena) {
      this.scene.remove(this.arena.group);
      this.arena.dispose();
    }
    for (const f of this.fighters) {
      this.scene.remove(f.rig.root);
      f.rig.dispose();
    }
    this.fighters = [];

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.arena = buildArena3D(config.stratumId, maxAniso);
    this.scene.add(this.arena.group);

    const stratum = STRATA.find((s) => s.id === config.stratumId) ?? STRATA[0];
    this.scene.background = new THREE.Color(stratum.ambientHex);
    (this.scene.fog as THREE.FogExp2).color.set(stratum.ambientHex);

    const layout: ArenaLayout = this.arena.layout;
    const policies: Array<'rusher' | 'flanker' | 'counter'> = ['rusher', 'flanker', 'counter'];

    config.participants.forEach((p, idx) => {
      const sp = layout.spawnPoints[p.spawnIndex % layout.spawnPoints.length];
      const rig = buildFighterRig3D(p.loadout);
      rig.root.position.set(sp.x, sp.y, sp.z);
      rig.root.rotation.y = sp.yaw;
      this.scene.add(rig.root);

      const stats = computeFighterStats(p.loadout);
      const hpScale = p.isBoss ? 1.35 : 1.0;
      const maxHp = Math.round(stats.maxHp * hpScale);
      const initialRatio = p.isLocalPlayer && config.initialHpRatio ? config.initialHpRatio : 1.0;

      this.fighters.push({
        id: p.id,
        callsign: p.callsign,
        team: p.team,
        isLocalPlayer: p.isLocalPlayer,
        isBoss: Boolean(p.isBoss),
        spireRank: p.spireRank,
        loadout: p.loadout,
        heuristics: p.heuristics ?? {},
        rig,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: sp.yaw,
        hp: Math.max(15, Math.round(maxHp * initialRatio)),
        maxHp,
        armorHp: stats.armorHp,
        stamina: 100,
        pose: 'idle',
        actionTimer: 0,
        actionDuration: 0.35,
        attackIndex: 0,
        attackWindup: 0,
        attackPending: 'none',
        attackHitDelivered: false,
        parryTimer: 0,
        stunTimer: 0,
        dashCooldown: 0,
        portalCooldown: 0,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        dropTimer: 0,
        hitFlash: 0,
        combo: 0,
        comboTimer: 0,
        stridePhase: 0,
        grounded: true,
        armorBroken: false,
        relicUsed: false,
        cloakTimer: 0,
        aegisTimer: 0,
        overdriveTimer: 0,
        lifestealTimer: 0,
        aiPolicy: policies[idx % policies.length],
        aiThinkTimer: 0,
        aiStrafeDir: idx % 2 === 0 ? 1 : -1,
        stats,
      });
    });

    const local = this.fighters.find((f) => f.isLocalPlayer);
    if (local) {
      this.cameraYaw = local.yaw + Math.PI;
      this.cameraPitch = 0.16;
    }

    if (config.mode === 'exhibition') {
      this.phase = 'active';
      this.countdownTimer = 0;
      this.roundClock = 999;
    } else if (config.mode === 'tutorial') {
      this.phase = 'active';
      this.countdownTimer = 0;
      this.roundClock = 180;
      this.showBanner('AI TRAINING ENGAGED · FOLLOW @TRAINER_AI');
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 3.0;
      this.roundClock = 75;
      soundEngine.playCountdown(false);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitSnapshot(true);
  }

  public applyServerState(payload: {
    phase: 'countdown' | 'active' | 'finished';
    countdown: number;
    timeRemaining: number;
    winnerId: string | null;
    orbs: Array<{ id: string; active: boolean }>;
    fighters: Array<{
      playerId: string;
      x: number;
      y: number;
      z: number;
      yaw: number;
      hp: number;
      maxHp: number;
      stamina: number;
      action: FighterPose;
      combo: number;
    }>;
  }): void {
    if (!this.config?.isServerAuthoritative) return;
    this.phase = payload.phase;
    this.countdownTimer = payload.countdown;
    this.roundClock = payload.timeRemaining;
    if (this.arena) {
      for (const orbState of payload.orbs) {
        const orb = this.arena.orbs.find((o) => o.id === orbState.id);
        if (orb) orb.active = orbState.active;
      }
    }
    for (const sf of payload.fighters) {
      const f = this.fighters.find((item) => item.id === sf.playerId);
      if (!f) continue;
      f.x = THREE.MathUtils.lerp(f.x, sf.x, 0.55);
      f.y = THREE.MathUtils.lerp(f.y, sf.y, 0.55);
      f.z = THREE.MathUtils.lerp(f.z, sf.z, 0.55);
      f.yaw = sf.yaw;
      if (sf.hp < f.hp) f.hitFlash = 1.0;
      f.hp = sf.hp;
      f.maxHp = sf.maxHp;
      f.stamina = sf.stamina;
      f.pose = sf.action;
      f.combo = sf.combo;
    }
    if (payload.phase === 'finished' && !this.matchEndDispatched) {
      this.finishMatch(payload.winnerId);
    }
  }

  private showBanner(msg: string): void {
    this.bannerMessage = msg;
    this.bannerTimer = 2.4;
  }

  private spawnSparks(x: number, y: number, z: number, colorHex: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const s = this.sparks[i];
      if (!s.active) {
        s.active = true;
        s.x = x;
        s.y = y;
        s.z = z;
        const a = Math.random() * Math.PI * 2;
        const spd = 4 + Math.random() * 11;
        s.vx = Math.cos(a) * spd;
        s.vy = 2 + Math.random() * 8;
        s.vz = Math.sin(a) * spd;
        s.maxLife = 0.25 + Math.random() * 0.28;
        s.life = s.maxLife;
        s.color = colorHex;
        spawned++;
      }
    }
  }

  private updateSparks(dt: number): void {
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) {
        _dummyMatrix.makeTranslation(0, -999, 0);
        this.sparkMesh.setMatrixAt(i, _dummyMatrix);
        continue;
      }
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        _dummyMatrix.makeTranslation(0, -999, 0);
        this.sparkMesh.setMatrixAt(i, _dummyMatrix);
        continue;
      }
      s.vy -= 22 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const ratio = s.life / s.maxLife;
      _dummyPos.set(s.x, s.y, s.z);
      _dummyScale.set(ratio, ratio, ratio * 1.6);
      _dummyQuat.identity();
      _dummyMatrix.compose(_dummyPos, _dummyQuat, _dummyScale);
      this.sparkMesh.setMatrixAt(i, _dummyMatrix);
      this.sparkMesh.setColorAt(i, _dummyColor.setHex(s.color));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  private activateRelic(fighter: SimFighter): void {
    if (fighter.relicUsed || fighter.loadout.relicId === 'none') return;
    fighter.relicUsed = true;
    const relic: RelicId = fighter.loadout.relicId;
    soundEngine.playPortal();
    this.spawnSparks(fighter.x, fighter.y + 1.1, fighter.z, 0x10b981, 18);

    if (relic === 'invisibility_cloak') {
      fighter.cloakTimer = 5.0;
      this.showBanner('INVISIBILITY CLOAK ACTIVE (5.0s)');
    } else if (relic === 'nano_self_repair') {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 50);
      fighter.stamina = Math.min(100, fighter.stamina + 25);
      this.showBanner('NANO SELF-REPAIR (+50 HP / +25 STAMINA)');
    } else if (relic === 'titan_aegis') {
      fighter.aegisTimer = 4.5;
      this.showBanner('TITAN AEGIS BARRIER ACTIVE (4.5s)');
    } else if (relic === 'hyper_overdrive') {
      fighter.overdriveTimer = 5.5;
      this.showBanner('HYPER OVERDRIVE CORE ACTIVE (5.5s)');
    } else if (relic === 'chrono_phase_blink') {
      const target = this.fighters.find((other) => other.team !== fighter.team && other.hp > 0);
      if (target) {
        fighter.x = target.x - Math.sin(target.yaw) * 2.2;
        fighter.y = target.y;
        fighter.z = target.z - Math.cos(target.yaw) * 2.2;
        fighter.yaw = target.yaw;
      }
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 25);
      this.showBanner('CHRONO PHASE BLINK (+25 HP)');
    } else if (relic === 'sovereign_lifesteal') {
      fighter.lifestealTimer = 6.0;
      this.showBanner('SOVEREIGN LIFESTEAL CORE (6.0s)');
    } else if (relic === 'emerald_nova') {
      fighter.hp = Math.min(fighter.maxHp, fighter.hp + 30);
      this.trauma = Math.min(1, this.trauma + 0.75);
      this.spawnSparks(fighter.x, fighter.y + 1.0, fighter.z, 0x10b981, 32);
      for (const other of this.fighters) {
        if (other.team === fighter.team || other.hp <= 0) continue;
        const dx = other.x - fighter.x;
        const dz = other.z - fighter.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= 9.5) {
          other.hp = Math.max(0, other.hp - 26);
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          other.vx += nx * 22;
          other.vz += nz * 22;
          other.vy += 8;
          other.hitFlash = 1.0;
        }
      }
      this.showBanner('EMERALD NOVA DETONATION');
    }
  }

  private consumeEdge(key: string): boolean {
    if (this.justPressed.has(key)) {
      this.justPressed.delete(key);
      return true;
    }
    return false;
  }

  private stepFighterAI(f: SimFighter, dt: number): {
    moveX: number;
    moveZ: number;
    jump: boolean;
    drop: boolean;
    light: boolean;
    heavy: boolean;
    dash: boolean;
    parry: boolean;
  } {
    const out = {
      moveX: 0,
      moveZ: 0,
      jump: false,
      drop: false,
      light: false,
      heavy: false,
      dash: false,
      parry: false,
    };
    const enemies = this.fighters.filter((other) => other.team !== f.team && other.hp > 0);
    if (enemies.length === 0) return out;

    // Pick closest enemy
    let target = enemies[0];
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e.cloakTimer > 0) continue;
      const d = Math.hypot(e.x - f.x, e.z - f.z) + Math.abs(e.y - f.y);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    if (this.mode === 'tutorial') {
      // Passive sparring trainer unless Step 4 parry test is active
      const dx = target.x - f.x;
      const dz = target.z - f.z;
      const dist = Math.hypot(dx, dz) || 1;
      f.yaw = Math.atan2(dx, dz);
      if (this.tutorialStep === 4) {
        if (dist > 2.6) {
          out.moveX = dx / dist;
          out.moveZ = dz / dist;
        } else if (f.actionTimer <= 0 && Math.random() < 1.8 * dt) {
          out.light = true;
        }
      } else if (dist > 5.5) {
        out.moveX = (dx / dist) * 0.5;
        out.moveZ = (dz / dist) * 0.5;
      }
      return out;
    }

    const dx = target.x - f.x;
    const dz = target.z - f.z;
    const horizDist = Math.hypot(dx, dz) || 1;
    const nx = dx / horizDist;
    const nz = dz / horizDist;
    f.yaw = Math.atan2(nx, nz);

    f.aiThinkTimer -= dt;
    if (f.aiThinkTimer <= 0) {
      f.aiThinkTimer = 0.45 + Math.random() * 0.65;
      if (Math.random() < 0.4) f.aiStrafeDir *= -1;
    }

    const aggr = f.heuristics.aggression ?? 0.55;
    const jumpRate = f.heuristics.jumpRate ?? 0.3;
    const kickRatio = f.heuristics.kickRatio ?? 0.4;
    const parryReflex = f.heuristics.parryReflex ?? 0.3;
    const difficultyScale =
      this.mode === 'exhibition' ? 0.85 : Math.min(1.0, 0.52 + (this.stratumId - 1) * 0.015);

    // Seek repair orb if wounded
    if (f.hp < f.maxHp * 0.45 && this.arena) {
      const activeOrb = this.arena.orbs.find((o) => o.active);
      if (activeOrb) {
        const odx = activeOrb.x - f.x;
        const odz = activeOrb.z - f.z;
        const od = Math.hypot(odx, odz) || 1;
        if (od < 16) {
          out.moveX = (odx / od) * 0.85;
          out.moveZ = (odz / od) * 0.85;
          if (activeOrb.y > f.y + 1.5 && f.grounded) out.jump = true;
          return out;
        }
      }
    }

    if (f.aiPolicy === 'flanker') {
      out.moveX = (nx * 0.65 - nz * 0.55 * f.aiStrafeDir) * difficultyScale;
      out.moveZ = (nz * 0.65 + nx * 0.55 * f.aiStrafeDir) * difficultyScale;
      if (horizDist > 13 && f.dashCooldown <= 0 && Math.random() < 0.025 * difficultyScale) out.dash = true;
    } else if (f.aiPolicy === 'counter') {
      const desired = horizDist > 4.2 ? 0.72 : horizDist < 2.3 ? -0.35 : 0.1;
      out.moveX = (nx * desired - nz * 0.48 * f.aiStrafeDir) * difficultyScale;
      out.moveZ = (nz * desired + nx * 0.48 * f.aiStrafeDir) * difficultyScale;
      if (target.attackWindup > 0 && horizDist < 3.6 && Math.random() < parryReflex * 0.25 * difficultyScale) {
        out.parry = true;
      }
    } else {
      // Rusher
      out.moveX = nx * (0.52 + aggr * 0.32) * difficultyScale;
      out.moveZ = nz * (0.52 + aggr * 0.32) * difficultyScale;
      if (horizDist > 11 && f.dashCooldown <= 0 && Math.random() < 0.03 * difficultyScale) out.dash = true;
    }

    if (target.y > f.y + 1.6 && f.grounded && Math.random() < 0.05 + jumpRate * 0.05) {
      out.jump = true;
    } else if (target.y < f.y - 1.8 && f.y > 0.5) {
      out.drop = true;
    }

    if (horizDist < 3.1 && Math.abs(target.y - f.y) < 2.2 && f.actionTimer <= 0) {
      if (Math.random() < (0.025 + aggr * 0.032) * difficultyScale) {
        if (Math.random() < kickRatio) out.heavy = true;
        else out.light = true;
      }
    }

    return out;
  }

  private triggerShockwave(x: number, y: number, z: number, colorHex: number): void {
    this.shockwaveRing.position.set(x, y, z);
    this.shockwaveRing.lookAt(this.camera.position);
    this.shockwaveRing.scale.setScalar(0.5);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = 0.9;
    this.shockwaveRing.visible = true;
    this.shockwaveTimer = 0.26;
  }

  private deliverMeleeHit(attacker: SimFighter, type: 'light' | 'heavy'): void {
    const reach = type === 'heavy' ? 3.85 : 3.15;
    const baseDmg = type === 'heavy' ? attacker.stats.heavyDamage : attacker.stats.lightDamage;
    const mult = attacker.overdriveTimer > 0 ? 1.3 : attacker.lifestealTimer > 0 ? 1.2 : 1.0;
    const earlyAiPenalty = !attacker.isLocalPlayer && this.mode !== 'exhibition'
      ? Math.min(1.0, 0.72 + (this.stratumId - 1) * 0.02)
      : 1.0;
    const dmg = Math.max(4, Math.round(baseDmg * mult * earlyAiPenalty));

    for (const target of this.fighters) {
      if (target.id === attacker.id || target.team === attacker.team || target.hp <= 0) continue;
      const dx = target.x - attacker.x;
      const dz = target.z - attacker.z;
      const dy = Math.abs(target.y - attacker.y);
      const dist = Math.hypot(dx, dz);
      if (dist > reach || dy > 2.45) continue;

      // Forgiving martial-arts facing cone
      const fwdX = Math.sin(attacker.yaw);
      const fwdZ = Math.cos(attacker.yaw);
      const dot = dist > 0.05 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1;
      if (dot < -0.15) continue;

      if (target.aegisTimer > 0) {
        soundEngine.playParry();
        attacker.vx -= fwdX * 9;
        attacker.vz -= fwdZ * 9;
        this.spawnSparks(target.x, target.y + 1.15, target.z, 0xf59e0b, 14);
        this.triggerShockwave(target.x, target.y + 1.15, target.z, 0xf59e0b);
        continue;
      }

      if (target.parryTimer > 0) {
        soundEngine.playParry();
        attacker.stunTimer = 1.25;
        attacker.pose = 'stun';
        attacker.actionTimer = 1.25;
        attacker.actionDuration = 1.25;
        attacker.vx -= fwdX * 8;
        attacker.vz -= fwdZ * 8;
        this.hitstopTimer = 0.055;
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.spawnSparks(target.x, target.y + 1.2, target.z, 0x38bdf8, 22);
        this.triggerShockwave(target.x, target.y + 1.2, target.z, 0x38bdf8);
        if (target.isLocalPlayer) {
          this.parriesLanded++;
          if (this.mode === 'tutorial' && this.tutorialStep === 4) {
            this.tutorialParried = true;
          }
        }
        continue;
      }

      // Clean Hit!
      const prevArmorBroken = target.armorBroken;
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 1.0;
      target.armorBroken = isArmorShattered(target.hp, target.maxHp, target.armorHp);

      if (!prevArmorBroken && target.armorBroken) {
        soundEngine.playArmorBreak();
        this.spawnSparks(target.x, target.y + 1.1, target.z, 0xf59e0b, 26);
        this.showBanner(`${target.callsign} ARMOR SHATTERED!`);
      }

      if (attacker.lifestealTimer > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * 0.6));
      }

      const kbScale = (type === 'heavy' ? 11.5 : 5.8) / target.stats.knockbackResist;
      target.vx += fwdX * kbScale;
      target.vz += fwdZ * kbScale;
      target.vy = Math.max(target.vy, type === 'heavy' ? 4.8 : 1.8);

      attacker.combo += 1;
      attacker.comboTimer = 2.8;
      if (attacker.isLocalPlayer) {
        this.damageDealt += dmg;
        if (this.mode === 'tutorial' && this.tutorialStep === 2) {
          if (type === 'light') this.tutorialLightHit = true;
          if (type === 'heavy') this.tutorialHeavyHit = true;
        }
      }

      soundEngine.playHit(type === 'heavy');
      this.hitstopTimer = type === 'heavy' ? 0.055 : 0.03;
      this.trauma = Math.min(1, this.trauma + (type === 'heavy' ? 0.38 : 0.18));
      const impactColor = type === 'heavy' ? 0xf59e0b : 0x38bdf8;
      this.spawnSparks(target.x, target.y + 1.15, target.z, impactColor, type === 'heavy' ? 24 : 14);
      this.triggerShockwave(target.x, target.y + 1.15, target.z, impactColor);
    }
  }

  private stepSimulation(dt: number): void {
    if (!this.arena) return;
    const layout = this.arena.layout;
    const stratum = STRATA.find((s) => s.id === layout.stratumId) ?? STRATA[0];

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    if (this.phase === 'countdown') {
      const prevCeil = Math.ceil(this.countdownTimer);
      this.countdownTimer -= dt;
      const nextCeil = Math.ceil(this.countdownTimer);
      if (nextCeil !== prevCeil && nextCeil > 0) {
        soundEngine.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'active';
        this.countdownTimer = 0;
        soundEngine.playCountdown(true);
        this.showBanner('FIGHT!');
      }
      return;
    }

    if (this.phase === 'finished') return;

    if (this.mode !== 'exhibition' && this.mode !== 'tutorial') {
      this.roundClock = Math.max(0, this.roundClock - dt);
    }

    // Read edge triggers for Virtual Input (Phone Mode)
    const vLightEdge = this.virtualInput.light && !this.prevVirtualInput.light;
    const vHeavyEdge = this.virtualInput.heavy && !this.prevVirtualInput.heavy;
    const vJumpEdge = this.virtualInput.jump && !this.prevVirtualInput.jump;
    const vDashEdge = this.virtualInput.dash && !this.prevVirtualInput.dash;
    const vParryEdge = this.virtualInput.parry && !this.prevVirtualInput.parry;
    const vRelicEdge = this.virtualInput.relic && !this.prevVirtualInput.relic;
    this.prevVirtualInput = { ...this.virtualInput };

    // Camera Q/E keyboard yaw orbit
    if (this.mode !== 'exhibition') {
      if (this.keysHeld.has('KeyQ')) this.cameraYaw += 2.2 * dt;
      if (this.keysHeld.has('KeyE') && this.fighters.find((f) => f.isLocalPlayer)?.loadout.relicId === 'none') {
        // E activates relic when equipped
      }
    }

    // If server-authoritative, forward player inputs over WS and skip local authority
    if (this.config?.isServerAuthoritative && this.config.onSendInput) {
      const local = this.fighters.find((f) => f.isLocalPlayer);
      if (local) {
        let inX = 0;
        let inZ = 0;
        if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.virtualInput.left) inX -= 1;
        if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.virtualInput.right) inX += 1;
        if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.virtualInput.forward) inZ -= 1;
        if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.virtualInput.back) inZ += 1;

        const sinY = Math.sin(this.cameraYaw);
        const cosY = Math.cos(this.cameraYaw);
        const moveX = inX * cosY + inZ * sinY;
        const moveZ = -inX * sinY + inZ * cosY;
        const yaw = Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05 ? Math.atan2(moveX, moveZ) : local.yaw;

        const jump = this.consumeEdge('Space') || vJumpEdge;
        const dash = this.consumeEdge('KeyL') || this.consumeEdge('ShiftLeft') || this.consumeEdge('ShiftRight') || vDashEdge;
        const parry = this.consumeEdge('KeyF') || vParryEdge;
        const light = this.consumeEdge('KeyJ') || this.consumeEdge('KeyZ') || this.consumeEdge('MouseLeft') || vLightEdge;
        const heavy = this.consumeEdge('KeyK') || this.consumeEdge('KeyX') || this.consumeEdge('MouseRight') || vHeavyEdge;

        this.config.onSendInput({
          moveX,
          moveZ,
          yaw,
          jump,
          dash,
          parry,
          attack: heavy ? 'heavy' : light ? 'light' : undefined,
        });
      }
      return;
    }

    // Update Repair Orbs respawn
    for (const orb of this.arena.orbs) {
      if (!orb.active) {
        (orb as ArenaOrbWithTimer).respawnTimer = ((orb as ArenaOrbWithTimer).respawnTimer ?? 12) - dt;
        if ((orb as ArenaOrbWithTimer).respawnTimer! <= 0) orb.active = true;
      }
    }

    const gravity = stratum.hazard === 'low_gravity' ? 16 : 25;

    for (const f of this.fighters) {
      if (f.hp <= 0) {
        f.pose = 'ko';
        f.vx *= Math.exp(-6 * dt);
        f.vz *= Math.exp(-6 * dt);
        continue;
      }

      if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - 6 * dt);
      if (f.cloakTimer > 0) f.cloakTimer = Math.max(0, f.cloakTimer - dt);
      if (f.aegisTimer > 0) f.aegisTimer = Math.max(0, f.aegisTimer - dt);
      if (f.overdriveTimer > 0) f.overdriveTimer = Math.max(0, f.overdriveTimer - dt);
      if (f.lifestealTimer > 0) f.lifestealTimer = Math.max(0, f.lifestealTimer - dt);
      if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
      if (f.parryTimer > 0) f.parryTimer = Math.max(0, f.parryTimer - dt);
      if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
      if (f.portalCooldown > 0) f.portalCooldown = Math.max(0, f.portalCooldown - dt);
      if (f.dropTimer > 0) f.dropTimer = Math.max(0, f.dropTimer - dt);
      if (f.comboTimer > 0) {
        f.comboTimer -= dt;
        if (f.comboTimer <= 0) f.combo = 0;
      }
      f.stamina = Math.min(100, f.stamina + f.stats.staminaRegen * dt);

      let moveX = 0;
      let moveZ = 0;
      let wantJump = false;
      let wantDrop = false;
      let wantLight = false;
      let wantHeavy = false;
      let wantDash = false;
      let wantParry = false;
      let wantRelic = false;

      if (f.isLocalPlayer && f.stunTimer <= 0) {
        let inX = 0;
        let inZ = 0;
        if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') || this.virtualInput.left) inX -= 1;
        if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') || this.virtualInput.right) inX += 1;
        if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') || this.virtualInput.forward) inZ -= 1;
        if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') || this.virtualInput.back) inZ += 1;

        const sinY = Math.sin(this.cameraYaw);
        const cosY = Math.cos(this.cameraYaw);
        moveX = inX * cosY + inZ * sinY;
        moveZ = -inX * sinY + inZ * cosY;

        wantJump = this.consumeEdge('Space') || vJumpEdge;
        wantDrop = this.consumeEdge('KeyC') || this.virtualInput.drop;
        wantLight =
          this.consumeEdge('KeyJ') ||
          this.consumeEdge('KeyZ') ||
          this.consumeEdge('MouseLeft') ||
          vLightEdge;
        wantHeavy =
          this.consumeEdge('KeyK') ||
          this.consumeEdge('KeyX') ||
          this.consumeEdge('MouseRight') ||
          vHeavyEdge;
        wantDash =
          this.consumeEdge('KeyL') ||
          this.consumeEdge('ShiftLeft') ||
          this.consumeEdge('ShiftRight') ||
          vDashEdge;
        wantParry = this.consumeEdge('KeyF') || vParryEdge;
        wantRelic = this.consumeEdge('KeyE') || vRelicEdge;
      } else if (!f.isLocalPlayer && f.stunTimer <= 0) {
        const ai = this.stepFighterAI(f, dt);
        moveX = ai.moveX;
        moveZ = ai.moveZ;
        wantJump = ai.jump;
        wantDrop = ai.drop;
        wantLight = ai.light;
        wantHeavy = ai.heavy;
        wantDash = ai.dash;
        wantParry = ai.parry;
      }

      if (wantRelic) this.activateRelic(f);

      const moveLen = Math.hypot(moveX, moveZ);
      const speedMult = f.overdriveTimer > 0 ? 1.3 : 1.0;
      if (moveLen > 0.05 && f.stunTimer <= 0) {
        const nx = moveX / moveLen;
        const nz = moveZ / moveLen;
        const accel = f.grounded ? 14 : 7;
        f.vx = THREE.MathUtils.lerp(f.vx, nx * f.stats.speed * speedMult, 1 - Math.exp(-accel * dt));
        f.vz = THREE.MathUtils.lerp(f.vz, nz * f.stats.speed * speedMult, 1 - Math.exp(-accel * dt));
        if (f.actionTimer <= 0) {
          f.yaw = Math.atan2(nx, nz);
        }
        if (f.isLocalPlayer && this.mode === 'tutorial' && this.tutorialStep === 0) {
          this.tutorialMoveDist += Math.hypot(f.vx, f.vz) * dt;
        }
      } else {
        const friction = stratum.hazard === 'neon_ice' ? 2.5 : f.grounded ? 11 : 2.2;
        f.vx *= Math.exp(-friction * dt);
        f.vz *= Math.exp(-friction * dt);
      }

      // Coyote + Jump Buffer
      if (f.grounded) f.coyoteTimer = 0.11;
      else f.coyoteTimer = Math.max(0, f.coyoteTimer - dt);

      if (wantJump) f.jumpBufferTimer = 0.12;
      else f.jumpBufferTimer = Math.max(0, f.jumpBufferTimer - dt);

      if (f.jumpBufferTimer > 0 && f.coyoteTimer > 0 && f.stunTimer <= 0) {
        f.vy = f.stats.jumpForce;
        f.grounded = false;
        f.coyoteTimer = 0;
        f.jumpBufferTimer = 0;
        if (f.isLocalPlayer) {
          this.jumpCount++;
          soundEngine.playJump();
          if (this.mode === 'tutorial' && this.tutorialStep === 1) this.tutorialJumped = true;
        }
      }

      if (wantDrop && f.grounded && f.y > 0.3) {
        f.dropTimer = 0.28;
        f.grounded = false;
        f.y -= 0.12;
        if (f.isLocalPlayer && this.mode === 'tutorial' && this.tutorialStep === 1) {
          this.tutorialDropped = true;
        }
      }

      if (wantDash && f.dashCooldown <= 0 && f.stamina >= 16 && f.stunTimer <= 0) {
        f.stamina -= 16;
        f.dashCooldown = f.stats.dashCooldown;
        f.actionTimer = 0.24;
        f.actionDuration = 0.24;
        f.pose = 'dash';
        f.vx = Math.sin(f.yaw) * f.stats.dashImpulse;
        f.vz = Math.cos(f.yaw) * f.stats.dashImpulse;
        this.spawnSparks(f.x, f.y + 0.8, f.z, 0x38bdf8, 8);
        if (f.isLocalPlayer) {
          this.dashCount++;
          soundEngine.playDash();
          if (this.mode === 'tutorial' && this.tutorialStep === 3) this.tutorialDashed = true;
        }
      }

      if (wantParry && f.actionTimer <= 0 && f.stamina >= 10 && f.stunTimer <= 0) {
        f.stamina -= 10;
        f.parryTimer = f.stats.parryWindow;
        f.actionTimer = f.stats.parryWindow;
        f.actionDuration = f.stats.parryWindow;
        f.pose = 'parry';
        if (f.isLocalPlayer) this.parryAttempts++;
      }

      if ((wantHeavy || wantLight) && f.actionTimer <= 0 && f.stunTimer <= 0) {
        const isHeavy = wantHeavy;
        const cost = isHeavy ? 18 : 8;
        if (f.stamina >= cost) {
          f.stamina -= cost;

          // Smart Soft-Lock Assist: smoothly face nearest enemy within 6.8m so strikes feel intuitive
          if (f.isLocalPlayer) {
            let nearest: SimFighter | null = null;
            let bestDist = 6.8;
            for (const other of this.fighters) {
              if (other.id === f.id || other.team === f.team || other.hp <= 0) continue;
              const d = Math.hypot(other.x - f.x, other.z - f.z);
              if (d < bestDist && Math.abs(other.y - f.y) < 3.0) {
                bestDist = d;
                nearest = other;
              }
            }
            if (nearest) {
              f.yaw = Math.atan2(nearest.x - f.x, nearest.z - f.z);
            }
          }

          f.attackIndex = (f.attackIndex + 1) % 2;
          f.pose = isHeavy ? 'heavy' : 'light';
          const dur = isHeavy ? 0.52 : 0.32;
          f.actionTimer = dur;
          f.actionDuration = dur;
          f.attackWindup = f.isLocalPlayer ? (isHeavy ? 0.18 : 0.09) : (isHeavy ? 0.28 : 0.16);
          f.attackPending = isHeavy ? 'heavy' : 'light';
          f.attackHitDelivered = false;

          // Natural forward combat lunge step into strike/kick
          if (f.grounded) {
            const step = isHeavy ? 4.4 : 3.2;
            f.vx += Math.sin(f.yaw) * step;
            f.vz += Math.cos(f.yaw) * step;
          }

          if (f.isLocalPlayer) {
            if (isHeavy) {
              this.heavyCount++;
              soundEngine.playKick();
            } else {
              this.lightCount++;
              soundEngine.playStrike();
            }
          }
        }
      }

      // Windup -> Active Hitbox delivery
      if (f.attackPending !== 'none') {
        f.attackWindup -= dt;
        if (f.attackWindup <= 0 && !f.attackHitDelivered) {
          f.attackHitDelivered = true;
          this.deliverMeleeHit(f, f.attackPending);
          f.attackPending = 'none';
        }
      }

      if (f.actionTimer > 0) {
        f.actionTimer = Math.max(0, f.actionTimer - dt);
      }

      // Physics integration
      const prevY = f.y;
      f.vy -= gravity * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;

      // Platform landing
      let landed = false;
      for (const plat of layout.platforms) {
        if (plat.passThrough && f.dropTimer > 0) continue;
        const halfW = plat.width / 2;
        const halfD = plat.depth / 2;
        if (
          f.x >= plat.x - halfW &&
          f.x <= plat.x + halfW &&
          f.z >= plat.z - halfD &&
          f.z <= plat.z + halfD &&
          f.vy <= 0 &&
          prevY >= plat.y - 0.35 &&
          f.y <= plat.y
        ) {
          f.y = plat.y;
          f.vy = 0;
          landed = true;
          break;
        }
      }
      f.grounded = landed;

      // Ring-out / abyssal recovery
      if (f.y < -8.5) {
        f.hp = Math.max(0, f.hp - 25);
        f.x = 0;
        f.y = 5;
        f.z = 0;
        f.vx = 0;
        f.vy = 0;
        f.vz = 0;
        this.spawnSparks(0, 5, 0, 0xef4444, 16);
      }

      // Arena perimeter containment
      const dist = Math.hypot(f.x, f.z);
      if (dist > layout.radius) {
        const s = layout.radius / dist;
        f.x *= s;
        f.z *= s;
        if (stratum.hazard === 'mag_walls') {
          f.vx *= -0.8;
          f.vz *= -0.8;
        }
      }

      // Warp Portals
      if (f.portalCooldown <= 0) {
        for (const portal of layout.portals) {
          if (Math.hypot(f.x - portal.x, f.z - portal.z) < 2.2 && Math.abs(f.y - portal.y) < 2.3) {
            f.x = portal.targetX;
            f.y = portal.targetY + 0.3;
            f.z = portal.targetZ;
            f.portalCooldown = 2.2;
            this.spawnSparks(f.x, f.y + 1, f.z, 0x38bdf8, 16);
            if (f.isLocalPlayer) {
              soundEngine.playPortal();
              this.config?.onPortalFlash?.(portal.color);
            }
            break;
          }
        }
      }

      // Repair Orbs (+22 HP)
      for (const orb of this.arena.orbs) {
        if (orb.active && Math.hypot(f.x - orb.x, f.z - orb.z) < 2.1 && Math.abs(f.y + 1 - orb.y) < 2.4) {
          orb.active = false;
          (orb as ArenaOrbWithTimer).respawnTimer = 14;
          f.hp = Math.min(f.maxHp, f.hp + 22);
          this.spawnSparks(orb.x, orb.y, orb.z, 0x10b981, 14);
          if (f.isLocalPlayer) {
            soundEngine.playHeal();
            this.showBanner('+22 HP REPAIR ORB');
          }
        }
      }

      // Stratum Hazard tick
      for (const hz of layout.hazards) {
        if (Math.hypot(f.x - hz.x, f.z - hz.z) < hz.radius && Math.abs(f.y - hz.y) < 1.8) {
          if (hz.type === 'steam_vents') {
            f.vy = Math.max(f.vy, 11);
          } else if (hz.type === 'laser_walls' || hz.type === 'apex_shock') {
            f.hp = Math.max(1, f.hp - 6 * dt);
          }
        }
      }

      // Update Pose
      if (f.stunTimer > 0) {
        f.pose = 'stun';
      } else if (f.actionTimer <= 0) {
        const horiz = Math.hypot(f.vx, f.vz);
        if (!f.grounded) f.pose = 'jump';
        else if (horiz > 1.0) {
          f.pose = 'run';
          f.stridePhase += horiz * dt * 1.85;
        } else {
          f.pose = 'idle';
        }
      }
    }

    // Check Tutorial progression
    if (this.mode === 'tutorial' && !this.tutorialDone) {
      if (this.tutorialStep === 0 && this.tutorialMoveDist >= 10) {
        this.tutorialStep = 1;
        soundEngine.playHeal();
      } else if (this.tutorialStep === 1 && this.tutorialJumped && this.tutorialDropped) {
        this.tutorialStep = 2;
        soundEngine.playHeal();
      } else if (this.tutorialStep === 2 && this.tutorialLightHit && this.tutorialHeavyHit) {
        this.tutorialStep = 3;
        soundEngine.playHeal();
      } else if (this.tutorialStep === 3 && this.tutorialDashed) {
        this.tutorialStep = 4;
        soundEngine.playHeal();
      } else if (this.tutorialStep === 4 && this.tutorialParried) {
        this.tutorialStep = 5;
        soundEngine.playVictory();
      }
      // Keep trainer alive during tutorial
      for (const f of this.fighters) {
        if (f.hp < 25) f.hp = f.maxHp;
      }
    }

    // Exhibition duel auto-revives so title screen stays lively forever
    if (this.mode === 'exhibition') {
      const dead = this.fighters.filter((f) => f.hp <= 0);
      if (dead.length > 0) {
        for (const f of this.fighters) {
          f.hp = f.maxHp;
          f.armorBroken = false;
        }
      }
      return;
    }

    // Check match victory / defeat
    const aliveTeams = new Set(this.fighters.filter((f) => f.hp > 0).map((f) => f.team));
    if (aliveTeams.size <= 1 || this.roundClock <= 0) {
      let winnerId: string | null = null;
      const alive = this.fighters.filter((f) => f.hp > 0);
      if (alive.length === 1) {
        winnerId = alive[0].id;
      } else {
        const sorted = [...this.fighters].sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);
        winnerId = sorted[0]?.id ?? null;
      }
      this.finishMatch(winnerId);
    }
  }

  public completeTutorial(): void {
    this.tutorialDone = true;
    const local = this.fighters.find((f) => f.isLocalPlayer);
    this.finishMatch(local?.id ?? null);
  }

  private finishMatch(winnerId: string | null): void {
    if (this.matchEndDispatched) return;
    this.matchEndDispatched = true;
    this.phase = 'finished';

    const local = this.fighters.find((f) => f.isLocalPlayer);
    const rival = this.fighters.find((f) => !f.isLocalPlayer) ?? this.fighters[0];
    const winner = this.fighters.find((f) => f.id === winnerId) ?? null;
    const won = Boolean(local && winner && winner.team === local.team);
    if (won) soundEngine.playVictory();

    const totalAttacks = Math.max(1, this.lightCount + this.heavyCount);
    this.emitSnapshot(true, winner?.id ?? null, winner?.callsign ?? null);

    this.config?.onMatchEnd?.({
      won,
      winnerId: winner?.id ?? null,
      winnerCallsign: winner?.callsign ?? null,
      rivalId: rival?.id ?? 'rival',
      rivalCallsign: rival?.callsign ?? SHADOW_PLAYER_HANDLES[0],
      rivalRank: rival?.spireRank ?? 250,
      rivalLoadout: rival?.loadout ?? DEFAULT_LOADOUT,
      damageDealt: this.damageDealt,
      parriesLanded: this.parriesLanded,
      limbKo: won && this.heavyCount >= this.lightCount,
      knockdown: won,
      hpRatioRemaining: local ? Math.max(0.15, local.hp / local.maxHp) : 1,
      heuristicsSample: {
        aggression: Math.min(1, totalAttacks / 18),
        jumpRate: Math.min(1, this.jumpCount / 14),
        kickRatio: this.heavyCount / totalAttacks,
        parryReflex: Math.min(1, this.parriesLanded / Math.max(1, this.parryAttempts)),
        dashFrequency: Math.min(1, this.dashCount / 12),
      },
    });
  }

  private updateCamera(dt: number): void {
    const traumaShake = this.trauma * this.trauma * 0.45;
    this.trauma = Math.max(0, this.trauma - 1.9 * dt);

    if (this.mode === 'exhibition') {
      const angle = this.elapsed * 0.22;
      _camGoal.set(Math.cos(angle) * 23, 8.5 + Math.sin(this.elapsed * 0.4) * 1.4, Math.sin(angle) * 23);
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-3.5 * dt));
      _camTarget.set(0, 1.5, 0);
      this.camera.lookAt(_camTarget);
      return;
    }

    const local = this.fighters.find((f) => f.isLocalPlayer) ?? this.fighters[0];
    if (!local) return;

    const camDist = 5.4;
    const camHeight = 1.65;
    const offsetX = Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;
    const offsetY = Math.sin(this.cameraPitch) * camDist + camHeight * 0.55;
    const offsetZ = Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * camDist;

    _rayOrigin.set(local.x, local.y + 1.5, local.z);
    _camGoal.set(local.x + offsetX, local.y + offsetY, local.z + offsetZ);

    // Raycast camera collision pull-in against arena geometry
    if (this.arena && this.arena.collidableMeshes.length > 0) {
      _rayDir.subVectors(_camGoal, _rayOrigin);
      const maxLen = _rayDir.length();
      if (maxLen > 0.1) {
        _rayDir.divideScalar(maxLen);
        this.raycaster.set(_rayOrigin, _rayDir);
        this.raycaster.far = maxLen;
        const hits = this.raycaster.intersectObjects(this.arena.collidableMeshes, false);
        if (hits.length > 0 && hits[0].distance < maxLen) {
          const pull = Math.max(2.0, hits[0].distance - 0.35);
          _camGoal.copy(_rayOrigin).addScaledVector(_rayDir, pull);
        }
      }
    }

    this.camera.position.lerp(_camGoal, 1 - Math.exp(-11 * dt));
    const lookAheadX = -Math.sin(this.cameraYaw) * 2.2;
    const lookAheadZ = -Math.cos(this.cameraYaw) * 2.2;
    _camTarget.set(
      local.x + lookAheadX + (Math.random() - 0.5) * traumaShake,
      local.y + 1.55 + (Math.random() - 0.5) * traumaShake,
      local.z + lookAheadZ + (Math.random() - 0.5) * traumaShake,
    );
    this.camera.lookAt(_camTarget);
  }

  private emitSnapshot(
    force = false,
    winnerId: string | null = null,
    winnerCallsign: string | null = null,
  ): void {
    const now = performance.now();
    if (!force && now - this.lastSnapEmit < 90) return;
    this.lastSnapEmit = now;

    const local = this.fighters.find((f) => f.isLocalPlayer) ?? this.fighters[0];
    const rival = this.fighters.find((f) => !f.isLocalPlayer) ?? this.fighters[1] ?? local;
    if (!local || !rival) return;

    const tutInfo = TUTORIAL_STEPS[this.tutorialStep] ?? TUTORIAL_STEPS[5];
    const activeRelic =
      local.cloakTimer > 0
        ? 'CLOAK ACTIVE'
        : local.aegisTimer > 0
        ? 'AEGIS ACTIVE'
        : local.overdriveTimer > 0
        ? 'OVERDRIVE'
        : local.lifestealTimer > 0
        ? 'LIFESTEAL'
        : '';

    this.onSnapshot({
      phase: this.phase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      timeRemaining: Math.ceil(this.roundClock),
      playerHp: Math.round(local.hp),
      playerMaxHp: local.maxHp,
      playerStamina: Math.round(local.stamina),
      playerArmorBroken: local.armorBroken,
      playerCombo: local.combo,
      playerRelicUsed: local.relicUsed,
      playerRelicActiveLabel: activeRelic,
      rivalName: rival.callsign,
      rivalRank: rival.spireRank,
      rivalHp: Math.round(rival.hp),
      rivalMaxHp: rival.maxHp,
      rivalArmorBroken: rival.armorBroken,
      rivalLoadout: rival.loadout,
      aliveCount: this.fighters.filter((f) => f.hp > 0).length,
      totalFighters: this.fighters.length,
      kills: this.fighters.filter((f) => !f.isLocalPlayer && f.hp <= 0).length,
      damageDealt: this.damageDealt,
      parriesLanded: this.parriesLanded,
      winnerId,
      winnerCallsign,
      tutorialStep: this.tutorialStep,
      tutorialPrompt: tutInfo.instruction,
      tutorialDone: this.tutorialDone,
      bannerMessage: this.bannerMessage,
    });
  }

  private loop = (): void => {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    if (!this.paused) {
      this.elapsed += dt;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.stepSimulation(dt);
      }

      if (this.arena) {
        this.arena.update(this.elapsed, dt);
      }

      if (this.shockwaveTimer > 0) {
        this.shockwaveTimer = Math.max(0, this.shockwaveTimer - dt);
        const t = 1 - this.shockwaveTimer / 0.26;
        this.shockwaveRing.scale.setScalar(0.5 + t * 3.2);
        (this.shockwaveRing.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
        if (this.shockwaveTimer <= 0) this.shockwaveRing.visible = false;
      }

      // Update Target Lock floor ring under nearest living enemy
      const localPlayer = this.fighters.find((item) => item.isLocalPlayer);
      if (localPlayer && this.mode !== 'exhibition') {
        let lockedEnemy: SimFighter | null = null;
        let minDist = Infinity;
        for (const other of this.fighters) {
          if (other.team === localPlayer.team || other.hp <= 0 || other.cloakTimer > 0) continue;
          const d = Math.hypot(other.x - localPlayer.x, other.z - localPlayer.z);
          if (d < minDist) {
            minDist = d;
            lockedEnemy = other;
          }
        }
        if (lockedEnemy) {
          this.targetLockRing.visible = true;
          this.targetLockRing.position.set(lockedEnemy.x, lockedEnemy.y + 0.04, lockedEnemy.z);
          this.targetLockRing.rotation.z = this.elapsed * 1.4;
        } else {
          this.targetLockRing.visible = false;
        }
      } else {
        this.targetLockRing.visible = false;
      }

      // Sync visual 3D fighter rigs
      for (const f of this.fighters) {
        f.rig.root.position.set(f.x, f.y, f.z);
        f.rig.root.rotation.y = f.yaw;
        f.rig.setArmorBroken(f.armorBroken);
        f.rig.setCloaked(f.cloakTimer > 0);
        f.rig.setHitFlash(f.hitFlash);
        const denom = Math.max(0.1, f.actionDuration);
        const actionProgress = f.actionTimer > 0 ? 1 - f.actionTimer / denom : 0;
        animateFighterRig(f.rig, f.pose, this.elapsed, f.stridePhase, actionProgress, f.attackIndex);
      }

      this.updateSparks(dt);
      this.updateCamera(dt);
      this.emitSnapshot(false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.destroyed) return;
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

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('contextmenu', this.handleContextMenu);

    if (this.arena) this.arena.dispose();
    for (const f of this.fighters) f.rig.dispose();
    this.sparkMesh.geometry.dispose();
    (this.sparkMesh.material as THREE.Material).dispose();
    this.targetLockRing.geometry.dispose();
    (this.targetLockRing.material as THREE.Material).dispose();
    this.shockwaveRing.geometry.dispose();
    (this.shockwaveRing.material as THREE.Material).dispose();
    this.renderer.dispose();
  }
}

interface ArenaOrbWithTimer {
  respawnTimer?: number;
}
