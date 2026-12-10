import * as THREE from 'three';
import {
  BEACH,
  CLASSES,
  CROPS,
  FARM,
  NPCS,
  PLOT_COST,
  ISLAND_MAX_RESOURCE_TIER,
  ROOM,
  SKILLS,
  TREE_TYPES,
  VOLCANO,
  WEAPONS,
} from './data';
import {
  applyDamageToEnemy,
  applyPassiveReflectDamage,
  executePendingStrike,
  type CombatContext,
} from './combatSystem';
import {
  PASSIVE_TUNING,
  resolveKnightIncomingHit,
  resolveMageSkillCast,
} from '../gameplay/passives';
import { drawMinimapCanvas } from './minimapRenderer';
import {
  setupPointerPicking,
  type PointerPickController,
} from './pointerInput';
import {
  createBossGolem,
  createCompanionWolf,
  createGoblin,
  createGolem,
  createMiniSkeleton,
  createNpcMesh,
  createStag,
  createWarrior,
  createWolf,
  type CompanionRig,
  type NpcRig,
  type WarriorRig,
  type WolfRig,
} from './models';
import { CombatVfxManager } from './vfx';
import { MobaNameplate } from './nameplates';
import { playSfx } from './sfx';
import { attachFikitHero, type FikitHeroSkin } from './fikitHero';
import {
  CLASS_BY_ID as PLAYABLE_CLASS_BY_ID,
  type ClassId as PlayableClassId,
} from '../gameplay/classes';
import {
  collectRuntimeManifestEntities,
  createIslandRuntimeManifest,
  downloadIslandRuntimeManifest,
  getRuntimeManifestAnchors,
  registerRuntimePlacement,
} from './islandRuntimeManifest';
import { createIslandBenchmarkRecorder, type IslandBenchmarkOptions } from './islandBenchmark';
import { makeId, resetIdCounter } from './ids';
import {
  makeAvallon,
  makeBlade,
  makeBlob,
  makeBox,
  makeBurnt,
  makeCedar,
  makeCone,
  makeCyl,
  makeIco,
  makeLeafyTree,
  makeLowMat,
  makePalm,
  makePine,
  makeStump,
  makeGroundMesh,
  mergeParts,
  type MergePart,
} from './sceneBuilders';
import { tClass, tItem, tNpc, tr } from './i18n';
import { buildHudSnapshot } from './hudSnapshot';
import { ENEMY_STATS, type EnemyKind } from '../gameplay/enemies/stats';
import {
  edgeRadius as edgeRadius1,
  insideBuildingAt,
  insideIslandAt as insideIslandAt1,
  isSandAt as isSandAt1,
  regionAt as regionAt1,
  zoneAt,
} from '../world/islandGeography';
import {
  getIslandDescriptor,
  getIslandDisplayName,
  ISLAND2_VOLCANO,
  type IslandCustomSceneResult,
  type IslandDescriptor,
} from '../world/islandRegistry';
import { createTravelBoatVisual, type TravelBoatVisual } from './boatMesh';
import type { GameStore } from './store';
import {
  TargetLock,
  buildTargetCandidates,
  nearestEnemy,
  type TargetCandidate,
  type TargetPriority,
} from './targeting';
import type {
  ActiveSkillId,
  CropId,
  HudSnapshot,
  IslandId,
  ItemId,
  ModalView,
  NpcId,
  RegionId,
  TreeTypeId,
} from './types';

import { TARGET_LOCK_RANGE } from './engineEntities';

const ENGINE_PATHS = [
  [-27, 46, -27, -15],
  [-27, 6, 26, 6],
  [26, 6, 26, 28],
  [26, 6, 18, -17],
];

import type {
  ChipParticle,
  HunterTrapEntity,
  NodeObj,
  PendingStrike,
  ProjectileEntity,
  SkyStrikeEntity,
  SolidCircle,
  SummonEntity,
  TreeObj,
  UsableTarget,
  WolfEntity,
} from './engineEntities';

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

interface IslandRenderContext {
  sun: THREE.DirectionalLight;
  waterTime: { value: number };
  volcanoCenter: { x: number; z: number } | null;
  hasFarmAndChest: boolean;
  mountain: {
    mat: THREE.MeshStandardMaterial;
    hot: THREE.MeshBasicMaterial;
    smoke: THREE.Mesh[];
  } | null;
  house: { x: number; z: number; mesh: THREE.Mesh } | null;
  wallMat: THREE.MeshStandardMaterial | null;
  wind: { value: number };
  ovenLight: THREE.PointLight | null;
  WELL: { x: number; z: number } | null;
  ripple: THREE.Mesh | null;
  ring: THREE.Mesh | null;
  bucket: THREE.Group | null;
  rope: THREE.Mesh | null;
  plots: {
    id: string;
    i: number;
    x: number;
    z: number;
    soil: THREE.Mesh;
    plants: THREE.Mesh[];
    mark: THREE.Mesh;
  }[];
  isRipe: (s: { c: CropId | null; g: number }) => boolean;
  soilDry: THREE.MeshStandardMaterial | null;
  soilWet: THREE.MeshStandardMaterial | null;
  soilLocked: THREE.MeshStandardMaterial | null;
  young: Record<CropId, THREE.BufferGeometry> | null;
  ripe: Record<CropId, THREE.BufferGeometry> | null;
  dropMark: THREE.MeshBasicMaterial | null;
  ripeMark: THREE.MeshBasicMaterial | null;
  chipGeo: THREE.BufferGeometry;
  chipMats: Record<string, THREE.MeshStandardMaterial>;
  baseMap: HTMLCanvasElement;
  toMap: (v: number) => number;
  travelBoat: TravelBoatVisual;
  customResult?: IslandCustomSceneResult | null;
}

export class IslandEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private store: GameStore;
  private onModalChange: (modal: ModalView) => void;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onWebGLError: (msg: string | null) => void;

  /** 1 = starting island (resource tiers 1-2), 2 = endgame island (tiers 3-5). */
  private islandIndex: IslandId = 1;
  private isSoftwareGl = false;
  private renderCtx!: IslandRenderContext;
  private activeTravelBoat: TravelBoatVisual | null = null;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private cam!: THREE.OrthographicCamera;
  private detachFikitHero: (() => void) | null = null;
  private heroSkinKey: string | null = null;
  private heroSkinToken = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;
  private runtimeManifestExporter?: () => Promise<unknown>;
  private benchmarkRecorder?: ReturnType<typeof createIslandBenchmarkRecorder>;
  private benchmarkRunner?: (options?: IslandBenchmarkOptions) => Promise<unknown>;

  private hero!: WarriorRig;
  private heroPlate!: MobaNameplate;
  private marker!: THREE.Mesh;
  private targetRing!: THREE.Mesh;
  private targetLock = new TargetLock();
  private wolves: WolfEntity[] = [];
  private npcs: { id: NpcId; rig: NpcRig; usable: UsableTarget }[] = [];
  private trees: TreeObj[] = [];
  private nodes: NodeObj[] = [];
  private solids: SolidCircle[] = [];
  private uses: UsableTarget[] = [];
  private usables: THREE.Object3D[] = [];
  private chips: ChipParticle[] = [];
  private projectiles: ProjectileEntity[] = [];
  private skyStrikes: SkyStrikeEntity[] = [];
  private traps: HunterTrapEntity[] = [];
  private summons: SummonEntity[] = [];
  private lavaPools: { id: string; x: number; z: number; r: number }[] = [];
  private lavaBurnTimer = 0;
  private vfx!: CombatVfxManager;
  private impactShake = 0;

  private hp = 100;
  private resource = 0;
  private ultCharge = 0;
  private lastCombatAt = -20000;
  private hurt = 0;
  private dead = 0;
  private busy = 0;
  private facing = Math.PI;
  private indoors = false;
  private snapCam = false;
  private fastMode = false;
  private crouching = false;
  private autoMode = false;
  private currentModal: ModalView = null;
  private currentUsable: UsableTarget | null = null;
  private hintText = '';
  private lastRegion: RegionId | '' = '';
  private eatReadyAt = 0;
  private warcryUntil = 0;
  private bloodRageUntil = 0;
  private shieldUntil = 0;
  private shieldReduction = 0.55;
  private stealthUntil = 0;
  private knightHitCounter = 0;
  private bastionFlashUntil = 0;
  private shadowRushUntil = 0;
  private lastRushToastAt = -10000;
  private arcaneFlowCounter = 0;
  private arcaneSurgeUntil = 0;
  private skillCooldowns: Partial<Record<ActiveSkillId, number>> = {};

  private clock = 0;
  private lastFrame = 0;
  private wallTime = Date.now();
  private saveTimer = 0;
  private hudEmitTimer = 0;
  private minimapTimer = 0;
  private lastMinimapZone: RegionId | '' = '';
  private lastMinimapIndoors = false;
  private lastHudPollKey = '';
  private hitAt = 0;
  private casting: ActiveSkillId | 'ultimate' | 'basic' | null = null;
  private hits: PendingStrike[] = [];

  private goal: { x: number; z: number } | null = null;
  private job:
    | TreeObj
    | NodeObj
    | WolfEntity
    | { x: number; z: number; use: UsableTarget }
    | null = null;
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private pointerController?: PointerPickController;
  private combatContext!: CombatContext;

  // Bindings for cleanup
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onVisibilityChangeBound: () => void;
  private onPointerUpBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  // World action helpers exposed to React
  private wellDraw = 0;
  private wellSplash = 0;
  private wellDrawnLevel = 0;
  private fetchWaterFn!: () => void;
  private spawnBurstFn!: (p: { x: number; z: number }, kind: 'herb' | 'water') => void;

  constructor(
    container: HTMLElement,
    store: GameStore,
    callbacks: {
      onModalChange: (modal: ModalView) => void;
      onHudUpdate: (snap: HudSnapshot) => void;
      onWebGLError: (msg: string | null) => void;
    }
  ) {
    this.container = container;
    this.store = store;
    this.islandIndex = this.store.state.currentIsland === 2 ? 2 : 1;
    this.onModalChange = callbacks.onModalChange;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onWebGLError = callbacks.onWebGLError;
    this.hintText = tr(
      this.store.state.settings?.language,
      'تحرّك بعصا التحكم أو WASD · C للتسلل · T للوضع التلقائي',
      'Move with Joystick or WASD · C to Sneak · T for Auto'
    );

    this.hp = this.store.getMaxHp();
    this.resource =
      this.store.getResourceKind() === 'mana' ? this.store.getMaxResource() : 0;
    this.wallTime = this.store.state.t || Date.now();
    this.store.advanceFarmTime(Math.max(0, (Date.now() - this.wallTime) / 1000));
    this.wallTime = Date.now();

    this.store.onSay = (msg) => {
      this.hintText = msg;
      this.emitHud();
    };
    this.store.onQuestBurst = (msg) => {
      this.hintText = msg;
      this.emitHud();
    };
    this.store.onPlayerHeal = (amount) => {
      this.hp = Math.min(this.store.getMaxHp(), this.hp + amount);
      this.emitHud();
    };
    this.store.onRestoreMana = (amount) => {
      this.resource = Math.min(this.store.getMaxResource(), this.resource + amount);
      this.emitHud();
    };
    this.store.onWeaponChanged = () => {
      this.syncWeaponAndResource();
    };
    this.store.onOpenClassTrial = () => {
      this.openModal({ view: 'classTrial' });
    };

    const resolveCode = (e: KeyboardEvent): string => {
      if (e.code && e.code !== 'Unidentified') return e.code;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'ص') return 'KeyW';
      if (k === 's' || k === 'س') return 'KeyS';
      if (k === 'a' || k === 'ش') return 'KeyA';
      if (k === 'd' || k === 'ي') return 'KeyD';
      if (k === 'q' || k === 'ض') return 'KeyQ';
      if (k === 'e' || k === 'ث') return 'KeyE';
      if (k === 'r' || k === 'ق') return 'KeyR';
      if (k === 'b') return 'KeyB';
      if (k === 'j') return 'KeyJ';
      if (k === 'k') return 'KeyK';
      if (k === ' ') return 'Space';
      return e.code || k;
    };

    this.onKeyDownBound = (e) => {
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (this.currentModal) {
        // The entry class pick is permanent; Escape must not dismiss it.
        if (e.key === 'Escape' && this.currentModal.view !== 'classSelect') {
          this.closeModal();
        }
        return;
      }
      const code = resolveCode(e);
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          code
        )
      ) {
        e.preventDefault();
      }
      if (document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }
      this.keys.add(code);
      if (e.repeat) return;

      const eq = this.store.state.equippedSkills;
      if (code === 'KeyQ') this.triggerBasicAttack();
      else if (code === 'Digit1') this.triggerSkill(eq[0]);
      else if (code === 'Digit2') this.triggerSkill(eq[1]);
      else if (code === 'Digit3') this.triggerSkill(eq[2]);
      else if (code === 'Digit4' || code === 'KeyR') this.triggerUltimate();
      else if (code === 'KeyE' || code === 'Space') this.triggerContextAction();
      else if (code === 'KeyC') this.toggleCrouch();
      else if (code === 'KeyT') this.toggleAutoMode();
      else if (code === 'KeyF') this.triggerQuickPocket();
      else if (code === 'KeyB') this.openModal({ view: 'bag' });
      else if (code === 'KeyJ') this.openModal({ view: 'quests' });
      else if (code === 'KeyK') this.openModal({ view: 'skills' });
    };
    this.onKeyUpBound = (e) => {
      this.keys.delete(resolveCode(e));
    };
    this.onBlurBound = () => {
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.pointerController?.clearHold();
    };
    this.onVisibilityChangeBound = () => {
      if (document.hidden) {
        this.keys.clear();
        this.joyX = 0;
        this.joyY = 0;
        this.pointerController?.clearHold();
      }
    };
    this.onPointerUpBound = () => {
      this.pointerController?.clearHold();
    };
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.onWebGLError(
        tr(
          this.store.state.settings?.language,
          'تم فقدان سياق الرسوميات (WebGL)، جارٍ الاستعادة…',
          'WebGL graphics context lost, restoring…'
        )
      );
    };
    this.onContextRestoredBound = () => {
      this.onWebGLError(null);
    };

    this.initScene();

    if (import.meta.env.DEV && this.scene) {
      const exporter = async () => {
        const desc = getIslandDescriptor(this.islandIndex);
        const manifest = await createIslandRuntimeManifest({
          scene: this.scene,
          seed: desc.seed,
          islandIndex: this.islandIndex,
          edge: (angle) => this.edge(angle),
          classify: (x, z) => desc.zoneAt(x, z),
          anchors: this.getRuntimeManifestAnchors(),
          entities: this.getRuntimeManifestEntities(),
        });
        downloadIslandRuntimeManifest(manifest);
        return manifest;
      };
      this.runtimeManifestExporter = exporter;
      (window as Window & { __AVALLON_EXPORT_ISLAND_MANIFEST__?: typeof exporter })
        .__AVALLON_EXPORT_ISLAND_MANIFEST__ = exporter;

      this.benchmarkRecorder = createIslandBenchmarkRecorder(this.renderer);
      const benchmarkRunner = (options?: IslandBenchmarkOptions) =>
        this.benchmarkRecorder!.run(options);
      this.benchmarkRunner = benchmarkRunner;
      (window as Window & {
        __AVALLON_RUN_ISLAND_BENCHMARK__?: typeof benchmarkRunner;
      }).__AVALLON_RUN_ISLAND_BENCHMARK__ = benchmarkRunner;
    }

    // The class is picked at game entry and is permanent for that save.
    if (this.store.state.playerClass === 'adventurer') {
      this.openModal({ view: 'classSelect' });
    }
  }

  private getRuntimeManifestAnchors() {
    return getRuntimeManifestAnchors();
  }


  private getRuntimeManifestEntities() {
    return collectRuntimeManifestEntities({
      trees: this.trees,
      nodes: this.nodes,
      wolves: this.wolves,
      npcs: this.npcs,
      lavaPools: this.lavaPools,
    });
  }


  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public setVirtualKey(code: string, active: boolean): void {
    if (this.currentModal) {
      this.keys.clear();
      return;
    }
    if (active) this.keys.add(code);
    else this.keys.delete(code);
  }

  public setAnalogInput(sx: number, sy: number): void {
    if (this.currentModal || this.dead) {
      this.joyX = 0;
      this.joyY = 0;
      return;
    }
    const len = Math.hypot(sx, sy);
    if (len > 1) {
      this.joyX = sx / len;
      this.joyY = sy / len;
    } else if (len < 0.08) {
      this.joyX = 0;
      this.joyY = 0;
    } else {
      this.joyX = sx;
      this.joyY = sy;
    }
  }

  public toggleCrouch(): void {
    if (this.dead) return;
    this.crouching = !this.crouching;
    const lang = this.store.state.settings?.language;
    this.hintText = this.crouching
      ? tr(
          lang,
          'التسلل: سرعة 45%، مدى اكتشاف الأعداء 20%، وضربة مباغتة +25%',
          'Sneak: 45% movement speed, 20% enemy detection range, +25% ambush strike'
        )
      : tr(lang, 'الوقوف العادي', 'Standing');
    this.emitHud();
  }

  public toggleAutoMode(): void {
    const lang = this.store.state.settings?.language;
    if (this.dead || this.indoors) {
      this.autoMode = false;
      this.emitHud();
      return;
    }
    this.autoMode = !this.autoMode;
    if (!this.autoMode) {
      this.goal = null;
      this.job = null;
      if (this.marker) this.marker.visible = false;
      this.hintText = tr(lang, 'تم إيقاف الجمع التلقائي', 'AUTO mode disabled');
    } else {
      this.hintText = tr(
        lang,
        'الوضع التلقائي (AUTO): جمع الموارد القريبة والدفاع تلقائياً',
        'AUTO Mode: Gathering nearby resources & auto-defending'
      );
    }
    this.emitHud();
  }

  public triggerQuickPocket(): void {
    if (this.dead) return;
    const lang = this.store.state.settings?.language;
    const item = this.store.state.quickPocketItem;
    if (!item) {
      this.hintText = tr(
        lang,
        'اختر عنصراً للجيب السريع من الحقيبة',
        'Assign an item to Quick Pocket from your Bag'
      );
      this.emitHud();
      return;
    }
    if ((this.store.state.items[item] || 0) <= 0) {
      this.hintText = tr(lang, 'نفد العنصر في الجيب السريع', 'Quick Pocket item depleted');
      this.emitHud();
      return;
    }
    const ok = this.store.eatItem(item, this.canUsePotion());
    if (ok && (item === 'potion' || item === 'mana_potion')) {
      this.markPotionUsed();
    }
    this.emitHud();
  }

  public setModalState(modal: ModalView): void {
    this.currentModal = modal;
    this.keys.clear();
    this.joyX = 0;
    this.joyY = 0;
    this.pointerController?.clearHold();
    if (modal) {
      this.goal = null;
      this.job = null;
      this.autoMode = false;
      if (this.marker) this.marker.visible = false;
    } else if (this.renderer?.domElement) {
      this.renderer.domElement.focus({ preventScroll: true });
    }
    this.emitHud();
  }

  public openModal(modal: ModalView): void {
    if (
      !this.store.isOnHomeIsland() &&
      modal &&
      (modal.view === 'chest' || modal.view === 'seed')
    ) {
      const lang = this.store.state.settings?.language;
      this.hintText = tr(
        lang,
        'الصندوق والمزرعة في الجزيرة الأولى فقط — عد بالقارب لاستخدامهما',
        'Chest and Farm are on Island 1 only — sail back by boat to use them'
      );
      this.emitHud();
      return;
    }
    this.setModalState(modal);
    this.onModalChange(modal);
  }

  public closeModal(): void {
    this.setModalState(null);
    this.onModalChange(null);
  }

  public syncTravelBoatState(): void {
    this.activeTravelBoat?.setRepaired(this.store.state.boatRepaired);
    this.lastMinimapZone = '';
    this.emitHud();
  }

  public switchIsland(target: IslandId): boolean {
    if (this.disposed || this.dead) return false;
    if (target === this.islandIndex) {
      this.closeModal();
      return false;
    }
    if (!this.store.setCurrentIsland(target)) return false;

    this.closeModal();
    this.autoMode = false;
    this.crouching = false;
    this.goal = null;
    this.job = null;
    this.hits.length = 0;
    this.casting = null;
    this.busy = 0;
    this.indoors = false;
    this.lastRegion = '';
    this.lastMinimapZone = '';

    this.clearWorldScene();
    this.islandIndex = target;
    this.renderCtx = this.buildIslandWorld(true);

    const lang = this.store.state.settings?.language;
    const islandLabel = getIslandDisplayName(lang, target);
    this.hintText = tr(
      lang,
      `وصلت إلى ${islandLabel}`,
      `Arrived at ${islandLabel}`
    );
    this.snapCam = true;
    this.emitHud();
    return true;
  }

  public canUsePotion(): boolean {
    return this.clock >= this.eatReadyAt;
  }

  public markPotionUsed(): void {
    this.eatReadyAt = this.clock + 30000;
  }

  public teleportToFarm(): void {
    if (this.dead) return;
    if (!this.store.isOnHomeIsland()) {
      const lang = this.store.state.settings?.language;
      this.hintText = tr(
        lang,
        'المزرعة في الجزيرة الأولى فقط — عد بالقارب لزيارتها',
        'Your farm is on Island 1 only — sail back by boat to visit it'
      );
      this.emitHud();
      return;
    }
    if (this.indoors) this.travel(false);
    this.hero.position.set(FARM.x + 1, 0, FARM.z + 6);
    this.goal = null;
    this.job = null;
    this.autoMode = false;
    this.marker.visible = false;
    this.snapCam = true;
    this.emitHud();
  }

  public toggleFastMode(): void {
    this.fastMode = !this.fastMode;
    const lang = this.store.state.settings?.language;
    this.hintText = this.fastMode
      ? tr(lang, 'تسريع الزرع والبئر ×20 (للتجربة)', 'Fast farming & well ×20 (Test)')
      : tr(lang, 'السرعة العادية', 'Normal speed');
    this.emitHud();
  }

  public triggerContextAction(): void {
    if (this.dead) return;
    if (this.currentUsable) {
      this.goal = null;
      this.job = null;
      this.autoMode = false;
      this.marker.visible = false;
      this.currentUsable.act();
      return;
    }
    if (!this.indoors) {
      const h = this.hero.position;
      let best: TreeObj | NodeObj | null = null;
      let bd = 6.5;
      let lockedBest: TreeObj | null = null;
      let lockedDist = Infinity;
      for (const t of this.trees) {
        if (t.down) continue;
        const d = Math.hypot(t.x - h.x, t.z - h.z);
        if (this.canChopTree(t.type)) {
          if (d < bd) {
            bd = d;
            best = t;
          }
        } else if (d < lockedDist) {
          lockedDist = d;
          lockedBest = t;
        }
      }
      for (const n of this.nodes) {
        if (n.down) continue;
        const d = Math.hypot(n.x - h.x, n.z - h.z);
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
      if (best) {
        this.job = best;
        this.goal = { x: best.x, z: best.z };
        this.marker.position.set(best.x, 0.05, best.z);
        this.marker.visible = true;
      } else if (lockedBest) {
        this.hintText = this.treeLockMessage(lockedBest.type);
        this.emitHud();
      }
    }
  }

  public triggerGather(kind: 'tree' | 'ore' | 'herb'): void {
    if (this.dead || this.indoors) return;
    const h = this.hero.position;
    let best: TreeObj | NodeObj | null = null;
    let bd = 24;
    let lockedBest: TreeObj | null = null;
    let lockedDist = Infinity;
    if (kind === 'tree') {
      for (const t of this.trees) {
        if (t.down) continue;
        const d = Math.hypot(t.x - h.x, t.z - h.z);
        if (this.canChopTree(t.type)) {
          if (d < bd) {
            bd = d;
            best = t;
          }
        } else if (d < lockedDist) {
          lockedDist = d;
          lockedBest = t;
        }
      }
    } else {
      for (const n of this.nodes) {
        if (n.down || n.kind !== kind) continue;
        const d = Math.hypot(n.x - h.x, n.z - h.z);
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
    }
    const lang = this.store.state.settings?.language;
    const noneMsgs = {
      tree: tr(lang, 'لا توجد أشجار قريبة', 'No trees nearby'),
      ore: tr(lang, 'لا توجد صخور قريبة', 'No ore nodes nearby'),
      herb: tr(lang, 'لا توجد أعشاب قريبة', 'No herbs nearby'),
    };
    if (!best) {
      this.hintText =
        kind === 'tree' && lockedBest
          ? this.treeLockMessage(lockedBest.type)
          : noneMsgs[kind];
      this.emitHud();
      return;
    }
    this.job = best;
    this.goal = { x: best.x, z: best.z };
    this.marker.position.set(best.x, 0.05, best.z);
    this.marker.visible = true;
  }

  private getWoodcuttingLevel(): number {
    return this.store.state.crafts.woodcutting?.level || 1;
  }

  private canChopTree(type: TreeTypeId): boolean {
    return this.getWoodcuttingLevel() >= TREE_TYPES[type].requiredLevel;
  }

  private treeLockMessage(type: TreeTypeId): string {
    const def = TREE_TYPES[type];
    const lang = this.store.state.settings?.language;
    return tr(
      lang,
      `تحتاج مستوى ${def.requiredLevel} في قطع الخشب لقطع ${def.nameAr}`,
      `Requires Woodcutting Lv ${def.requiredLevel} to chop ${def.nameEn}`
    );
  }

  private spawnProjectile(opts: {
    kind: ProjectileEntity['kind'];
    x: number;
    z: number;
    angle: number;
    speed: number;
    dmg: number;
    radius?: number;
    pierce?: boolean;
    aoeRadius?: number;
    slowMs?: number;
    life?: number;
    isBasic?: boolean;
  }): void {
    if (!this.scene) return;
    const g = new THREE.Group();
    if (opts.kind === 'arrow' || opts.kind === 'pierce_arrow' || opts.kind === 'slow_arrow') {
      const col =
        opts.kind === 'pierce_arrow'
          ? 0xffd45e
          : opts.kind === 'slow_arrow'
          ? 0x63cf77
          : 0xffe4b8;
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5),
        new THREE.MeshBasicMaterial({ color: col })
      );
      shaft.rotation.x = Math.PI / 2;
      g.add(shaft);
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.24, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.55;
      g.add(tip);
    } else if (opts.kind === 'bone_spear') {
      const spear = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 1.2, 5),
        new THREE.MeshBasicMaterial({ color: 0xd8f5e6 })
      );
      spear.rotation.x = Math.PI / 2;
      g.add(spear);
    } else if (opts.kind === 'throwing_dagger') {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.07, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xc9a3ff })
      );
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.2, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 0.34;
      const guard = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.06),
        new THREE.MeshBasicMaterial({ color: 0x9b6bff })
      );
      guard.position.z = -0.12;
      g.add(blade, tip, guard);
    } else {
      const isFire = opts.kind === 'fireball';
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(isFire ? 0.28 : 0.22),
        new THREE.MeshBasicMaterial({
          color: isFire ? 0xff6a1f : 0x43b9f5,
        })
      );
      g.add(orb);
    }
    g.position.set(opts.x, 1.15, opts.z);
    g.rotation.y = opts.angle;
    this.scene.add(g);

    const muzzleColor =
      opts.kind === 'fireball'
        ? 0xff6a1f
        : opts.kind === 'pierce_arrow'
        ? 0xffd45e
        : opts.kind === 'slow_arrow'
        ? 0x63cf77
        : opts.kind === 'bone_spear'
        ? 0x9cf0d1
        : opts.kind === 'throwing_dagger'
        ? 0xb788ff
        : opts.kind === 'arcane_bolt' || opts.kind === 'staff_bolt'
        ? 0x43b9f5
        : 0xffe4b8;
    if (this.vfx) {
      this.vfx.spawnShockwave(opts.x, opts.z, muzzleColor, {
        y: 1.1,
        startScale: 0.16,
        endScale: 0.85,
        duration: 190,
        opacity: 0.8,
        thin: true,
      });
      this.vfx.spawnSparks(opts.x, 1.15, opts.z, muzzleColor, 4, {
        speed: 0.005,
        upBias: 0.001,
        gravity: 0.000008,
        scale: 0.7,
        duration: 210,
      });
    }

    this.projectiles.push({
      id: makeId('projectile'),
      mesh: g,
      kind: opts.kind,
      x: opts.x,
      z: opts.z,
      vx: Math.sin(opts.angle) * opts.speed,
      vz: Math.cos(opts.angle) * opts.speed,
      dmg: opts.dmg,
      radius: opts.radius ?? 0.9,
      pierce: Boolean(opts.pierce),
      aoeRadius: opts.aoeRadius ?? 0,
      slowMs: opts.slowMs ?? 0,
      hitWolves: new Set(),
      life: opts.life ?? 1100,
      isBasic: Boolean(opts.isBasic),
      trailTimer: 0,
    });
  }

  private spawnSkyStrike(opts: {
    tx: number;
    tz: number;
    delay: number;
    radius: number;
    dmg: number;
    isMeteor?: boolean;
    healOnHit?: boolean;
  }): void {
    if (!this.scene) return;
    const color = opts.isMeteor ? 0xff5a14 : 0x63cf77;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(opts.radius * 0.78, opts.radius, 28),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(opts.tx, 0.08, opts.tz);
    this.scene.add(ring);

    const mesh = new THREE.Mesh(
      opts.isMeteor
        ? new THREE.DodecahedronGeometry(0.95, 0)
        : new THREE.ConeGeometry(0.22, 1.4, 5),
      new THREE.MeshBasicMaterial({ color: opts.isMeteor ? 0xff8a24 : 0xd2ff7a })
    );
    if (!opts.isMeteor) mesh.rotation.x = Math.PI;
    mesh.position.set(opts.tx, 14, opts.tz);
    this.scene.add(mesh);

    this.skyStrikes.push({
      id: makeId('strike'),
      mesh,
      ring,
      tx: opts.tx,
      tz: opts.tz,
      delay: opts.delay,
      totalDelay: opts.delay,
      radius: opts.radius,
      dmg: opts.dmg,
      healOnHit: Boolean(opts.healOnHit),
    });
  }

  private spawnHunterTrap(x: number, z: number, dmg: number): void {
    if (!this.scene) return;
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 12),
      new THREE.MeshBasicMaterial({
        color: 0x63cf77,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    g.add(ring);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18),
      new THREE.MeshBasicMaterial({ color: 0xffd45e })
    );
    core.position.y = 0.14;
    g.add(core);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.traps.push({ id: makeId('trap'), mesh: g, x, z, dmg, life: 22000 });
    this.vfx?.spawnShockwave(x, z, 0x63cf77, {
      y: 0.1,
      startScale: 0.3,
      endScale: 1.35,
      duration: 340,
      opacity: 0.85,
    });
  }

  private spawnSummon(kind: 'skeleton' | 'wolf', dmg: number, durationMs: number): void {
    if (!this.scene) return;
    if (kind === 'wolf') {
      // Max 1 Spirit Wolf companion at a time
      for (let i = this.summons.length - 1; i >= 0; i--) {
        if (this.summons[i].kind === 'wolf') {
          this.scene.remove(this.summons[i].rig);
          this.summons.splice(i, 1);
        }
      }
    } else {
      // Max 3 skeletons
      const existing = this.summons.filter((s) => s.kind === 'skeleton');
      if (existing.length >= 3) {
        const oldestIdx = this.summons.findIndex((s) => s.kind === 'skeleton');
        if (oldestIdx >= 0) {
          this.scene.remove(this.summons[oldestIdx].rig);
          this.summons.splice(oldestIdx, 1);
        }
      }
    }

    const rig = kind === 'wolf' ? createCompanionWolf() : createMiniSkeleton();
    const a = this.facing + (Math.random() - 0.5) * 1.4;
    const sx = this.hero.position.x + Math.sin(a) * 1.5;
    const sz = this.hero.position.z + Math.cos(a) * 1.5;
    rig.position.set(sx, 0, sz);
    this.scene.add(rig);
    this.summons.push({
      id: makeId('summon'),
      kind,
      rig,
      life: durationMs,
      cool: 400,
      dmg,
    });

    const sumColor = kind === 'wolf' ? 0x63cf77 : 0x3ce0a3;
    this.vfx?.spawnShockwave(sx, sz, sumColor, {
      y: 0.12,
      startScale: 0.3,
      endScale: 1.9,
      duration: 450,
      opacity: 0.9,
    });
    this.vfx?.spawnAuraPillar(sx, sz, sumColor, {
      scale: 0.45,
      endScale: 1.0,
      duration: 480,
      opacity: 0.6,
    });
  }

  private spawnBurstColor(x: number, z: number, colorHex: number, count = 8): void {
    if (!this.scene) return;
    this.vfx?.spawnSparks(x, 0.9, z, colorHex, count, {
      speed: 0.0085,
      upBias: 0.0045,
      scale: 1.05,
      duration: 440,
    });
  }

  public syncWeaponAndResource(): void {
    if (this.hero) {
      this.hero.userData.setWeaponType(this.store.state.weaponType);
    }
    this.refreshClassAccent();
    this.syncHeroSkin();
    this.knightHitCounter = 0;
    this.bastionFlashUntil = 0;
    this.shadowRushUntil = 0;
    this.arcaneFlowCounter = 0;
    this.arcaneSurgeUntil = 0;
    this.resource =
      this.store.getResourceKind() === 'mana' ? this.store.getMaxResource() : 0;
    this.emitHud();
  }

  /** Model/weapon rig for the selected class; adventurer keeps the legacy hero. */
  private resolveHeroSkin(): { key: string; skin: FikitHeroSkin } {
    const cls = this.store.getClassDef();
    const playable = cls
      ? PLAYABLE_CLASS_BY_ID[cls.id as PlayableClassId]
      : undefined;
    if (playable) {
      return {
        key: playable.id,
        skin: {
          modelUrl: playable.modelUrl,
          weaponNode: playable.weaponNode,
          backpack: false,
          scale: playable.scale,
          clips: playable.clips,
        },
      };
    }
    return {
      key: 'adventurer',
      skin: {
        modelUrl: '/assets/characters/human-warrior.glb',
        backpack: true,
        scale: 1,
      },
    };
  }

  /**
   * (Re)attaches the animated hero skin for the current class. Safe to call
   * before the first load and after a class pick; stale loads are discarded.
   */
  public syncHeroSkin(force = false): void {
    if (!this.hero || !this.scene) return;
    const { key, skin } = this.resolveHeroSkin();
    if (!force && this.heroSkinKey === key) return;
    this.heroSkinKey = key;
    const token = ++this.heroSkinToken;
    this.detachFikitHero?.();
    this.detachFikitHero = null;
    void attachFikitHero(
      this.hero,
      this.scene,
      () => this.store.state.weaponType,
      skin
    ).then((detach) => {
      if (!detach) return;
      if (this.disposed || token !== this.heroSkinToken) detach();
      else this.detachFikitHero = detach;
    });
  }

  public triggerBasicAttack(explicitTarget?: WolfEntity): void {
    if (this.dead || this.indoors) return;
    if (this.busy > 0) return;

    const wDef = this.store.getWeaponDef();
    const target = explicitTarget || this.nearestWolf(Math.max(4.5, wDef.range + 1.5));
    if (target) {
      this.facing = Math.atan2(
        target.m.position.x - this.hero.position.x,
        target.m.position.z - this.hero.position.z
      );
    }

    this.casting = 'basic';
    this.hero.userData.cancel();
    this.hits.length = 0;
    this.lastCombatAt = this.clock;

    const baseDmg = this.store.getBasicAttackBaseDamage();

    if (wDef.id === 'sword') {
      this.hero.userData.attack('slash');
      this.busy = 640;
      this.hits.push({ id: makeId('hit'),
        at: this.clock + 260,
        r: 2.4,
        arc: 1.45,
        n: baseDmg,
        ahead: 0.2,
        isBasic: true,
        vfxColor: 0xffc864,
        vfxSlash: { color: 0xffe4a8, tilt: 0.28, scale: 0.85 },
        knockback: 0.26,
      });
    } else if (wDef.id === 'bow') {
      this.hero.userData.attack('shoot');
      this.busy = 520;
      this.spawnProjectile({
        kind: 'arrow',
        x: this.hero.position.x + Math.sin(this.facing) * 0.6,
        z: this.hero.position.z + Math.cos(this.facing) * 0.6,
        angle: this.facing,
        speed: 0.023,
        dmg: baseDmg,
        isBasic: true,
      });
    } else {
      this.hero.userData.attack('cast');
      this.busy = 540;
      this.spawnProjectile({
        kind: 'staff_bolt',
        x: this.hero.position.x + Math.sin(this.facing) * 0.6,
        z: this.hero.position.z + Math.cos(this.facing) * 0.6,
        angle: this.facing,
        speed: 0.02,
        dmg: baseDmg,
        isBasic: true,
      });
    }
    this.emitHud();
  }

  public triggerSkill(skillId: ActiveSkillId): void {
    if (this.dead || this.indoors) return;
    if (skillId === 'shadow_step' && this.clock < this.stealthUntil) return;
    const lang = this.store.state.settings?.language;
    const rank = this.store.state.skillRanks[skillId] || 0;
    if (rank <= 0) {
      this.hintText = tr(
        lang,
        'افتح هذه المهارة أولاً من صفحة المهارات',
        'Unlock this skill first in the Skills menu'
      );
      this.emitHud();
      return;
    }
    if (this.busy > 0 && this.casting === skillId) return;
    if ((this.skillCooldowns[skillId] || 0) > 0) return;

    const def = SKILLS[skillId];
    if (this.resource < def.cost) {
      this.hintText =
        this.store.getResourceKind() === 'aura'
          ? tr(
              lang,
              `تحتاج ${def.cost} هالة (هاجم الذئاب لشحن الهالة)`,
              `Requires ${def.cost} Aura (attack enemies to charge Aura)`
            )
          : tr(
              lang,
              `المانا غير كافية (تحتاج ${def.cost} مانا)`,
              `Not enough Mana (requires ${def.cost} Mana)`
            );
      this.emitHud();
      return;
    }

    this.resource = Math.max(0, this.resource - def.cost);
    this.ultCharge = Math.min(100, this.ultCharge + 18);
    this.lastCombatAt = this.clock;
    playSfx('skill', this.store.state.settings?.soundEnabled ?? true);
    if (def.cooldownMs > 0) {
      const cdr = this.store.getCooldownReduction();
      this.skillCooldowns[skillId] = Math.round(def.cooldownMs * (1 - cdr));
    }

    let mageDamageMultiplier = 1;
    let mageSurgeActive = false;
    if (this.store.state.playerClass === 'mage') {
      const flow = resolveMageSkillCast({
        skillCost: def.cost,
        castCount: this.arcaneFlowCounter,
      });
      this.arcaneFlowCounter = flow.nextCastCount;
      mageDamageMultiplier = flow.damageMultiplier;
      mageSurgeActive = flow.surgeTriggered;
      this.resource = Math.min(
        this.store.getMaxResource(),
        this.resource + flow.totalManaRestored
      );
      for (const k of Object.keys(this.skillCooldowns) as ActiveSkillId[]) {
        if (k === skillId) continue;
        const val = this.skillCooldowns[k] || 0;
        if (val > 0) {
          this.skillCooldowns[k] = Math.max(0, val - flow.cooldownShaveMs);
        }
      }
      if (flow.surgeTriggered) {
        this.arcaneSurgeUntil = this.clock + 1600;
        this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, 0x56ccf2, {
          y: 0.2,
          startScale: 0.35,
          endScale: 2.3,
          duration: 380,
          opacity: 0.85,
          thin: true,
        });
        this.vfx?.spawnFloatingTextAt(
          this.hero.position.x,
          2.8,
          this.hero.position.z,
          tr(lang, 'تدفق الأثير! +15 مانا', 'Arcane Surge! +15 Mana'),
          '#56ccf2',
          1.05
        );
      }
    }

    this.hero.userData.cancel();
    this.hits.length = 0;
    this.casting = skillId;
    const near = this.nearestWolf(9.5);
    if (near) {
      this.facing = Math.atan2(
        near.m.position.x - this.hero.position.x,
        near.m.position.z - this.hero.position.z
      );
    }

    this.goal = null;
    this.job = null;
    this.marker.visible = false;

    const rankScale = def.baseValue + (rank - 1) * def.perRankValue;
    const spellPowerScale = Math.round(rankScale * mageDamageMultiplier);

    const dashForward = (dist: number) => {
      const tx = this.hero.position.x + Math.sin(this.facing) * dist;
      const tz = this.hero.position.z + Math.cos(this.facing) * dist;
      if (this.insideIsland(tx, tz, 1)) {
        this.hero.position.x = tx;
        this.hero.position.z = tz;
      }
    };

    switch (skillId) {
      // ── Knight ──
      case 'shield_bash':
        this.hero.userData.attack('skill1');
        this.busy = 760;
        {
          const bx = this.hero.position.x + Math.sin(this.facing) * 0.9;
          const bz = this.hero.position.z + Math.cos(this.facing) * 0.9;
          this.vfx?.spawnSparks(bx, 1.05, bz, 0xffe066, 6, {
            orb: true,
            speed: 0.004,
            upBias: 0.002,
            duration: 260,
            scale: 0.8,
          });
        }
        this.hits.push({ id: makeId('hit'),
          at: this.clock + 260,
          r: 2.6,
          arc: 1.7,
          n: rankScale,
          ahead: 0.2,
          stunMs: 2000,
          vfxColor: 0xffe066,
          vfxRing: 0xffd45e,
          vfxSpikes: 0xffe066,
          vfxShake: 3.2,
          knockback: 0.55,
        });
        break;
      case 'fortress':
        this.hero.userData.attack('skill2');
        this.busy = 1150;
        this.shieldUntil = this.clock + rankScale * 1000;
        this.shieldReduction = 0.6;
        this.resource = Math.min(this.store.getMaxResource(), this.resource + 15);
        this.hintText = tr(
          lang,
          'حصن النصل! تقليل الضرر 60% واستعادة هالة',
          'Blade Fortress! 60% damage reduction & Aura restored'
        );
        this.vfx?.spawnAuraPillar(this.hero.position.x, this.hero.position.z, 0xffd45e, {
          scale: 0.85,
          endScale: 1.55,
          duration: 580,
          opacity: 0.7,
        });
        this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, 0xffe49e, {
          y: 0.2,
          startScale: 0.4,
          endScale: 2.8,
          duration: 420,
          opacity: 0.9,
          thin: true,
        });
        this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, 0xffd45e, {
          y: 0.16,
          startScale: 0.9,
          endScale: 3.6,
          duration: 640,
          opacity: 0.5,
        });
        this.vfx?.spawnSparks(this.hero.position.x, 0.5, this.hero.position.z, 0xffe49e, 12, {
          orb: true,
          speed: 0.0045,
          upBias: 0.007,
          gravity: 0,
          duration: 680,
          scale: 0.85,
        });
        this.vfx?.spawnFloatingTextAt(
          this.hero.position.x,
          2.6,
          this.hero.position.z,
          tr(lang, 'حصن 60%', 'Fortress 60%'),
          '#ffd45e',
          1.05
        );
        break;
      case 'blade_storm':
        this.hero.userData.attack('skill3');
        this.busy = 2900;
        for (const [idx, at] of [70, 850, 1750].entries()) {
          const finisher = idx === 2;
          this.hits.push({ id: makeId('hit'),
            at: this.clock + at,
            r: 3.0,
            arc: 3.2,
            n: rankScale,
            ahead: 0.3,
            vfxColor: 0xffd45e,
            vfxSlash: {
              color: idx === 1 ? 0xfff2b0 : 0xffd45e,
              wide: finisher,
              tilt: idx === 1 ? -0.22 : 0.22,
              scale: finisher ? 0.85 : idx === 1 ? 0.98 : 0.9,
              spinSign: idx === 1 ? -1 : 1,
            },
            vfxRing: finisher ? 0xffd45e : undefined,
            vfxSpikes: finisher ? 0xffe066 : undefined,
            vfxShake: finisher ? 4.0 : 2.4,
            knockback: finisher ? 0.6 : 0.25,
          });
        }
        this.spawnBurstColor(this.hero.position.x, this.hero.position.z, 0xffd45e, 10);
        break;

      // ── Assassin ──
      case 'double_stab':
        this.hero.userData.attack('skill1');
        this.busy = 560;
        this.hits.push({ id: makeId('hit'),
          at: this.clock + 170,
          r: 2.4,
          arc: 1.5,
          n: Math.round(rankScale * 1.55),
          ahead: 0.2,
          vfxColor: 0xb788ff,
          vfxSlash: { color: 0xd0adff, tilt: 0.48, scale: 1.0, spinSign: 1 },
          vfxShake: 2.6,
          knockback: 0.3,
        });
        break;
      case 'shadow_step':
        this.hero.userData.attack('skill2');
        this.busy = 1450;
        dashForward(4.2);
        this.stealthUntil = this.clock + 1200 + rank * 500;
        this.wolves.forEach((w) => {
          w.angry = false;
        });
        this.hintText = tr(
          lang,
          'دحرجة الظل! تفادٍ واختفاء قصير',
          'Shadow Roll! Evade & brief stealth'
        );
        this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, 0x9b6bff, {
          y: 0.2,
          startScale: 0.4,
          endScale: 2.2,
          duration: 340,
          opacity: 0.85,
        });
        this.vfx?.spawnAuraPillar(this.hero.position.x, this.hero.position.z, 0x8656eb, {
          scale: 0.65,
          endScale: 1.4,
          duration: 460,
          opacity: 0.6,
        });
        this.vfx?.spawnSparks(this.hero.position.x, 1.0, this.hero.position.z, 0xb788ff, 10, {
          orb: true,
          duration: 420,
        });
        break;
      case 'throwing_dagger':
        this.hero.userData.attack('skill3');
        this.busy = 1250;
        this.spawnProjectile({
          kind: 'throwing_dagger',
          x: this.hero.position.x + Math.sin(this.facing) * 0.5,
          z: this.hero.position.z + Math.cos(this.facing) * 0.5,
          angle: this.facing,
          speed: 0.032,
          dmg: rankScale,
          pierce: true,
          slowMs: 2500,
        });
        break;

      // ── Mage ──
      case 'arcane_bolt':
        this.hero.userData.attack('skill1');
        this.busy = 520;
        this.spawnProjectile({
          kind: 'arcane_bolt',
          x: this.hero.position.x + Math.sin(this.facing) * 0.6,
          z: this.hero.position.z + Math.cos(this.facing) * 0.6,
          angle: this.facing,
          speed: 0.025,
          dmg: spellPowerScale,
          aoeRadius: mageSurgeActive ? 2.8 : 2.2,
        });
        break;
      case 'pyroblast':
        this.hero.userData.attack('skill2');
        this.busy = 700;
        this.hits.push({ id: makeId('hit'),
          at: this.clock + 240,
          r: mageSurgeActive ? 4.8 : 4.2,
          arc: 4,
          n: spellPowerScale,
          ahead: 0,
          vfxColor: 0xff6a1f,
          vfxRing: 0xff5a14,
          vfxSpikes: 0xff8a24,
          vfxShake: mageSurgeActive ? 5.2 : 4.5,
          knockback: 0.65,
        });
        this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, 0xff6a1f, {
          y: 0.22,
          startScale: 0.4,
          endScale: mageSurgeActive ? 4.9 : 4.3,
          duration: 440,
          opacity: 0.95,
          thin: true,
        });
        this.spawnBurstColor(this.hero.position.x, this.hero.position.z, 0xff6a1f, 16);
        break;
      case 'aether_barrier': {
        this.hero.userData.attack('skill3');
        this.busy = 620;
        const barrierBonusMs = mageSurgeActive
          ? PASSIVE_TUNING.mage.surgeBarrierDurationBonusMs
          : 0;
        const barrierHeal =
          25 + (mageSurgeActive ? PASSIVE_TUNING.mage.surgeBarrierHealBonus : 0);
        this.shieldUntil = this.clock + rankScale * 1000 + barrierBonusMs;
        this.shieldReduction = 0.5;
        this.hp = Math.min(this.store.getMaxHp(), this.hp + barrierHeal);
        this.hintText = tr(
          lang,
          `درع الأثير: حماية 50% وشفاء +${barrierHeal} صحة`,
          `Aether Barrier: 50% shield & +${barrierHeal} HP healed`
        );
        this.vfx?.spawnAuraPillar(this.hero.position.x, this.hero.position.z, 0x43b9f5, {
          scale: 0.75,
          endScale: 1.45,
          duration: 560,
          opacity: 0.7,
        });
        this.vfx?.spawnSparks(this.hero.position.x, 0.8, this.hero.position.z, 0x45e696, 10, {
          orb: true,
          upBias: 0.0065,
          gravity: 0.000003,
        });
        this.vfx?.spawnFloatingTextAt(
          this.hero.position.x,
          2.6,
          this.hero.position.z,
          tr(lang, `+${barrierHeal} درع`, `+${barrierHeal} Shield`),
          '#45e696',
          1.1
        );
        break;
      }
    }

    this.emitHud();
  }

  private nextShadowMoteAt = 0;

  public triggerUltimate(): void {
    if (this.dead || this.indoors) return;
    const cls = this.store.getClassDef();
    if (cls?.id === 'assassin' && this.clock < this.stealthUntil) return;
    if (this.ultCharge < 100) return;
    if (this.busy > 0 && this.casting === 'ultimate') return;

    this.ultCharge = 0;
    this.lastCombatAt = this.clock;
    playSfx('ult', this.store.state.settings?.soundEnabled ?? true);
    this.hero.userData.cancel();
    this.hits.length = 0;
    this.casting = 'ultimate';
    const near = cls?.id === 'assassin' ? null : this.nearestWolf(9);
    if (near) {
      this.facing = Math.atan2(
        near.m.position.x - this.hero.position.x,
        near.m.position.z - this.hero.position.z
      );
    }

    this.goal = null;
    this.job = null;
    this.marker.visible = false;

    const lvlDamage = (this.store.state.playerLevel - 1) * 3;
    const baseUlt = cls ? 92 + lvlDamage : 70 + lvlDamage;
    const ultColor = cls ? cls.accentColor : 0xff8a1f;

    const lang = this.store.state.settings?.language;
    const knightUlt = cls?.id === 'knight';
    if (cls?.id === 'assassin') {
      this.hero.userData.attack('ultimate');
      this.stealthUntil = this.clock + 5000;
      this.nextShadowMoteAt = 0;
      const hx = this.hero.position.x;
      const hz = this.hero.position.z;
      this.vfx?.spawnShockwave(hx, hz, 0x9b6bff, {
        y: 0.2,
        startScale: 0.4,
        endScale: 2.6,
        duration: 420,
        opacity: 0.85,
        thin: true,
      });
      this.spawnBurstColor(hx, hz, 0x9b6bff, 14);
      this.vfx?.spawnShadowMotes(hx, hz);
      this.vfx?.spawnFloatingTextAt(
        hx,
        2.5,
        hz,
        tr(lang, 'حجاب الظل!', 'Shadow Veil!'),
        '#c9a8ff',
        1.15
      );
      this.hintText = tr(
        lang,
        'تخفٍّ! ضربتك القادمة مضاعفة لمدة 5 ثوانٍ',
        'Stealthed! Your next hit deals double damage for 5 seconds'
      );
      this.casting = null;
      this.emitHud();
      return;
    }

    if (!knightUlt) {
      this.vfx?.spawnShockwave(this.hero.position.x, this.hero.position.z, ultColor, {
        y: 0.2,
        startScale: 0.5,
        endScale: 3.4,
        duration: 500,
        opacity: 0.9,
        thin: true,
      });
      this.vfx?.spawnAuraPillar(this.hero.position.x, this.hero.position.z, ultColor, {
        scale: 0.75,
        endScale: 1.75,
        duration: 620,
        opacity: 0.72,
      });
    }

    if (cls?.ultimateId === 'meteor') {
      this.hero.userData.attack('ultimate');
      this.busy = 1900;
      const tx = near ? near.m.position.x : this.hero.position.x + Math.sin(this.facing) * 4;
      const tz = near ? near.m.position.z : this.hero.position.z + Math.cos(this.facing) * 4;
      this.spawnSkyStrike({ tx, tz, delay: 900, radius: 4.8, dmg: baseUlt + 25, isMeteor: true });
    } else {
      this.hero.userData.attack('ultimate');
      this.busy = knightUlt ? 1300 : 1500;
      if (knightUlt) {
        this.shieldUntil = this.clock + 6000;
        this.shieldReduction = 0.6;
        const hx = this.hero.position.x;
        const hz = this.hero.position.z;
        this.vfx?.spawnShockwave(hx, hz, 0xffd45e, {
          y: 0.18,
          startScale: 0.5,
          endScale: 5.2,
          duration: 620,
          opacity: 0.95,
          thin: true,
        });
        this.vfx?.spawnShockwave(hx, hz, 0xfff2b0, {
          y: 0.15,
          startScale: 0.8,
          endScale: 3.9,
          duration: 470,
          opacity: 0.7,
        });
        this.vfx?.spawnShockwave(hx, hz, 0xffe066, {
          y: 0.21,
          startScale: 1.0,
          endScale: 6.4,
          duration: 780,
          opacity: 0.5,
          thin: true,
        });
        this.vfx?.spawnAuraPillar(hx, hz, 0xffe066, {
          scale: 0.7,
          endScale: 2.05,
          duration: 540,
          opacity: 0.55,
        });
        this.vfx?.spawnSparks(hx, 0.35, hz, 0xffd45e, 18, {
          spike: true,
          speed: 0.009,
          upBias: 0.012,
          gravity: 0.000028,
          scale: 1.55,
          duration: 620,
        });
        this.spawnBurstColor(hx, hz, 0xffd45e, 14);
      }

      this.hits.push({ id: makeId('hit'),
        at: this.clock + (knightUlt ? 620 : 1000),
        r: cls ? 4.6 : 3.8,
        arc: 4,
        n: baseUlt,
        ahead: 1.2,
        stunMs: knightUlt ? 2500 : undefined,
        vfxColor: ultColor,
        vfxRing: ultColor,
        vfxSlash: knightUlt
          ? undefined
          : { color: ultColor, wide: true, tilt: 0.08, scale: 1.55 },
        vfxSpikes: ultColor,
        vfxShake: 6.5,
        knockback: 0.85,
      });
    }

    if (cls) {
      const ultName = tClass(lang, cls.id).ultimateName;
      this.hintText = tr(
        lang,
        `المهارة النهائية: ${ultName}!`,
        `Ultimate: ${ultName}!`
      );
      this.vfx?.spawnFloatingTextAt(
        this.hero.position.x,
        2.9,
        this.hero.position.z,
        `${ultName}!`,
        '#ffd45e',
        1.25
      );
    }
    this.emitHud();
  }

  public refreshClassAccent(): void {
    const cls = this.store.getClassDef();
    if (this.hero) {
      this.hero.userData.setAccentColor(cls ? cls.accentColor : 0xff8a1f);
      this.hero.userData.setWeaponType(this.store.state.weaponType);
    }
  }

  public harvestOrPlantSoundBurst(plotPos: { x: number; z: number }, kind: 'herb' | 'water'): void {
    this.spawnBurstFn?.(plotPos, kind);
  }

  private nearestWolf(max: number): WolfEntity | undefined {
    return nearestEnemy(this.wolves, this.hero.position, max) as
      | WolfEntity
      | undefined;
  }

  private targetCandidates(): TargetCandidate[] {
    return buildTargetCandidates(this.wolves, this.hero.position);
  }

  private getLockedTarget(): WolfEntity | null {
    if (!this.targetLock.id) return null;
    const candidate = this.targetLock.validate(
      this.targetCandidates(),
      TARGET_LOCK_RANGE
    );
    if (!candidate) return null;
    return (
      this.wolves.find((o) => o.id === candidate.id && !o.dead) ?? null
    );
  }

  private clearTargetLock(): void {
    this.targetLock.clear();
    if (this.targetRing) this.targetRing.visible = false;
  }

  private toggleTargetLock(wolf: WolfEntity): void {
    if (this.dead || this.indoors) return;
    if (this.targetLock.has(wolf.id)) {
      this.clearTargetLock();
      this.emitHud();
      return;
    }
    const distance = Math.hypot(
      wolf.m.position.x - this.hero.position.x,
      wolf.m.position.z - this.hero.position.z
    );
    if (distance > TARGET_LOCK_RANGE) {
      const lang = this.store.state.settings?.language;
      this.hintText = tr(
        lang,
        'الهدف بعيد جداً (أقصى مدى 16)',
        'Target is too far (max 16)'
      );
      this.emitHud();
      return;
    }
    this.targetLock.toggle(wolf.id);
    this.job = null;
    this.goal = null;
    this.marker.visible = false;
    this.emitHud();
  }

  public cycleTargetPriority(): void {
    const order: TargetPriority[] = ['nearest', 'lowestHp', 'threat'];
    const current = this.store.state.settings?.targetPriority ?? 'nearest';
    const index = Math.max(0, order.indexOf(current));
    const next = order[(index + 1) % order.length];
    this.store.updateSettings({ targetPriority: next });
    const lang = this.store.state.settings?.language;
    const labels: Record<TargetPriority, [string, string]> = {
      nearest: ['الأقرب', 'Nearest'],
      lowestHp: ['أقل صحة', 'Lowest HP'],
      threat: ['الأخطر', 'Most Dangerous'],
    };
    this.hintText = tr(
      lang,
      `أولوية الهدف: ${labels[next][0]}`,
      `Target priority: ${labels[next][1]}`
    );
    this.emitHud();
  }

  private updateTargetLock(): void {
    if (!this.targetRing) return;
    if (this.dead || this.indoors || this.clock < this.stealthUntil) {
      this.clearTargetLock();
      return;
    }
    const target = this.getLockedTarget();
    if (!target) {
      this.clearTargetLock();
      return;
    }
    const size =
      target.kind === 'boss_golem' ? 2.4 : target.kind === 'golem' ? 1.7 : 1;
    const pulse = 1 + Math.sin(this.clock * 0.006) * 0.08;
    this.targetRing.position.set(
      target.m.position.x,
      0.16,
      target.m.position.z
    );
    this.targetRing.scale.setScalar(size * pulse);
    this.targetRing.visible = true;
  }

  private edge(a: number): number {
    return this.islandIndex === 1
      ? edgeRadius1(a)
      : getIslandDescriptor(this.islandIndex).edgeRadius(a);
  }

  private insideIsland(x: number, z: number, m: number): boolean {
    return this.islandIndex === 1
      ? insideIslandAt1(x, z, m)
      : getIslandDescriptor(this.islandIndex).insideIslandAt(x, z, m);
  }

  /** Check if position is within a building/indoor area boundary. */
  private insideBuilding(x: number, z: number, margin: number = 0): boolean {
    if (!getIslandDescriptor(this.islandIndex).hasFarmAndChest) return false;
    return insideBuildingAt(x, z, margin);
  }

  private isSand(x: number, z: number): boolean {
    return this.islandIndex === 1
      ? isSandAt1(x, z)
      : getIslandDescriptor(this.islandIndex).isSandAt(x, z);
  }

  private regionOf(x: number, z: number): RegionId {
    return this.islandIndex === 1
      ? regionAt1(x, z)
      : getIslandDescriptor(this.islandIndex).regionAt(x, z);
  }

  /** Validate that a position is safe for indoor/outdoor transition. */
  private isTransitionSafe(x: number, z: number, toIn: boolean): boolean {
    // When entering building, check we're not already inside without reason
    if (toIn && this.indoors) return false;
    // When leaving building, check we're not trying to enter from invalid position
    if (!toIn && !this.indoors) return false;
    if (!toIn) {
      // Interior coordinates use ROOM (200, 200), while insideBuilding checks
      // the farmhouse's exterior footprint near FARM. Validate against the
      // interior doorway so the exit interaction can succeed from inside.
      const doorIn = { x: ROOM.x + 1, z: ROOM.z + 3.2 };
      return Math.hypot(x - doorIn.x, z - doorIn.z) <= 3;
    }
    // For entering, keep the existing farmhouse exterior boundary check.
    return this.insideBuilding(x, z, 3);
  }

  private travel(toIn: boolean): void {
    // Validate transition is safe
    if (!this.isTransitionSafe(this.hero.position.x, this.hero.position.z, toIn)) {
      this.emitHud();
      return;
    }

    const doorOut = { x: FARM.x - 4, z: FARM.z - 7 + 4.3 };
    const doorIn = { x: ROOM.x + 1, z: ROOM.z + 3.2 };
    this.indoors = toIn;
    const p = toIn ? doorIn : doorOut;
    this.hero.position.set(p.x, 0, p.z);
    this.facing = toIn ? Math.PI : 0;
    this.goal = null;
    this.job = null;
    this.marker.visible = false;
    this.snapCam = true;
    (this.scene.background as THREE.Color).setHex(toIn ? 0x17120f : 0x1d6f93);
    this.emitHud();
  }

  private getEffectiveSpeedMultiplier(): number {
    const assassinRush =
      this.store.state.playerClass === 'assassin' && this.clock < this.shadowRushUntil
        ? 1 + PASSIVE_TUNING.assassin.rushSpeedBonus
        : 1;
    return this.store.getSpeedMultiplier() * assassinRush;
  }

  private getPassiveHudFields(): {
    passiveBuffMs: number;
    passiveStacks: number;
    passiveStacksMax: number;
  } {
    const clsId = this.store.state.playerClass;
    if (clsId === 'knight') {
      return {
        passiveBuffMs: Math.max(0, this.bastionFlashUntil - this.clock),
        passiveStacks: this.knightHitCounter,
        passiveStacksMax: PASSIVE_TUNING.knight.guardInterval,
      };
    }
    if (clsId === 'assassin') {
      return {
        passiveBuffMs: Math.max(0, this.shadowRushUntil - this.clock),
        passiveStacks: 0,
        passiveStacksMax: 0,
      };
    }
    if (clsId === 'mage') {
      return {
        passiveBuffMs: Math.max(0, this.arcaneSurgeUntil - this.clock),
        passiveStacks: this.arcaneFlowCounter,
        passiveStacksMax: PASSIVE_TUNING.mage.surgeCastInterval,
      };
    }
    return { passiveBuffMs: 0, passiveStacks: 0, passiveStacksMax: 0 };
  }

  private emitHud(): void {
    this.hudEmitTimer = 0;
    const counts = this.store.getQuestSummaryCounts();
    const passiveHud = this.getPassiveHudFields();
    this.onHudUpdate(
      buildHudSnapshot({
        save: this.store.state,
        heroX: this.hero.position.x,
        heroZ: this.hero.position.z,
        indoors: this.indoors,
        islandId: this.islandIndex,
        hp: this.hp,
        resource: this.resource,
        ultCharge: this.ultCharge,
        dead: this.dead,
        hurt: this.hurt,
        hintText: this.hintText,
        fastMode: this.fastMode,
        skillCooldowns: this.skillCooldowns,
        warcryUntil: this.warcryUntil,
        bloodRageUntil: this.bloodRageUntil,
        shieldUntil: this.shieldUntil,
        stealthUntil: this.stealthUntil,
        passiveBuffMs: passiveHud.passiveBuffMs,
        passiveStacks: passiveHud.passiveStacks,
        passiveStacksMax: passiveHud.passiveStacksMax,
        clock: this.clock,
        summonCount: this.summons.length,
        crouching: this.crouching,
        autoMode: this.autoMode,
        currentUsable: this.currentUsable,
        currentModal: this.currentModal,
        readyTurnInCount: counts.readyTurnInCount,
        availableQuestCount: counts.availableQuestCount,
        locked: this.getLockedTarget(),
        maxHp: this.store.getMaxHp(),
        maxResource: this.store.getMaxResource(),
        resourceKind: this.store.getResourceKind(),
      })
    );
  }


  private rand: () => number = () => 0;
  private treeGeo!: Record<TreeTypeId, THREE.BufferGeometry>;
  private stumpGeo!: THREE.BufferGeometry;
  private sharedLowMat!: THREE.MeshStandardMaterial;
  private treeOpaqueMat!: THREE.MeshStandardMaterial;
  private treeFadedMat!: THREE.MeshStandardMaterial;

  private blob(r: number, bump = 0.22): THREE.BufferGeometry {
    return makeBlob(r, bump);
  }

  private blade(
    len: number,
    wide: number,
    rise: number,
    droop: number,
    yaw: number,
    n = 4,
    both = true
  ): THREE.BufferGeometry {
    return makeBlade(len, wide, rise, droop, yaw, n, both);
  }

  private merge(parts: MergePart[]): THREE.BufferGeometry {
    return mergeParts(this.rand, parts);
  }

  private lowMat(): THREE.MeshStandardMaterial {
    return makeLowMat();
  }

  private cyl(a: number, b: number, h: number, n = 6): THREE.BufferGeometry {
    return makeCyl(a, b, h, n);
  }

  private cone(r: number, h: number, n = 7): THREE.BufferGeometry {
    return makeCone(r, h, n);
  }

  private ico(r: number): THREE.BufferGeometry {
    return makeIco(r);
  }

  private box(w: number, h: number, d: number): THREE.BufferGeometry {
    return makeBox(w, h, d);
  }

  private add(
    geo: THREE.BufferGeometry,
    x: number,
    z: number,
    o: { mat?: THREE.Material; y?: number; ry?: number; s?: number } = {}
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, o.mat || this.sharedLowMat);
    m.position.set(x, o.y || 0, z);
    m.rotation.y = o.ry || 0;
    m.scale.setScalar(o.s || 1);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  private block(x: number, z: number, r: number): void {
    this.solids.push({ id: makeId('solid'), x, z, r });
  }

  private onPath(x: number, z: number, w = 1.5): boolean {
    return ENGINE_PATHS.some(([ax, az, bx, bz]) => {
      const dx = bx - ax;
      const dz = bz - az;
      const u = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
      );
      return Math.hypot(x - ax - dx * u, z - az - dz * u) < w;
    });
  }

  private inYard(x: number, z: number, m = 0): boolean {
    return Math.abs(x - FARM.x) < 15 + m && Math.abs(z - FARM.z) < 15 + m;
  }

  private free(x: number, z: number): boolean {
    return !this.isSand(x, z) && !this.onPath(x, z, 2);
  }

  private place(
    minGap: number,
    margin: number,
    test: (x: number, z: number) => boolean
  ): { x: number; z: number } | null {
    for (let n = 0; n < 400; n++) {
      const x = (this.rand() - 0.5) * 122;
      const z = (this.rand() - 0.5) * 122;
      if (
        this.insideIsland(x, z, margin) &&
        test(x, z) &&
        this.solids.every((s) => Math.hypot(s.x - x, s.z - z) > minGap)
      ) {
        return { x, z };
      }
    }
    return null;
  }

  private buildVolcano(
    burnt: THREE.BufferGeometry,
    addTree: (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number } | null,
      type: TreeTypeId
    ) => void,
    addRock: (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number },
      s: number,
      res: 'ore' | 'stone'
    ) => void
  ): {
    mat: THREE.MeshStandardMaterial;
    hot: THREE.MeshBasicMaterial;
    smoke: THREE.Mesh[];
  } {
    const mountain = (() => {
      const prof = [
        [14, 0],
        [11, 2.2],
        [8, 5],
        [6, 8],
        [4.4, 10.5],
        [3.3, 11.3],
        [2.4, 10.2],
      ];
      const N = 22;
      const R = prof.map(([r, y], k) =>
        Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2;
          const j = 1 + (k && k < 6 ? (this.rand() - 0.5) * 0.2 : 0);
          return [
            Math.cos(a) * r * j,
            y + (k && k < 6 ? (this.rand() - 0.5) * 0.6 : 0),
            Math.sin(a) * r * j,
          ];
        })
      );
      const pos: number[] = [];
      const col: number[] = [];
      const lava: number[] = [];
      for (let k = 0; k < R.length - 1; k++) {
        for (let i = 0; i < N; i++) {
          const n = (i + 1) % N;
          const a = R[k][i];
          const b = R[k][n];
          const c = R[k + 1][n];
          const d = R[k + 1][i];
          for (const t of [
            [a, c, b],
            [a, d, c],
          ]) {
            const color = new THREE.Color(
              k > 3 ? 0x2e2523 : k % 2 ? 0x55443e : 0x4a3c38
            ).multiplyScalar(0.9 + this.rand() * 0.2);
            for (const p of t) {
              pos.push(...p);
              col.push(color.r, color.g, color.b);
            }
          }
        }
      }
      for (const i of [2, 7, 13, 18]) {
        for (let k = 1; k < 5; k++) {
          const lift = (p: number[]) => [p[0] * 1.025, p[1] + 0.08, p[2] * 1.025];
          const a = lift(R[k][i]);
          const b = lift(R[k + 1][i]);
          const c = lift(R[k][(i + 1) % N]);
          const m = a.map((v, j) => v + (c[j] - v) * 0.4);
          const n = b.map(
            (v, j) => v + (lift(R[k + 1][(i + 1) % N])[j] - v) * 0.4
          );
          lava.push(...a, ...n, ...m, ...a, ...b, ...n);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const group = new THREE.Group();
      group.position.set(VOLCANO.x, 0, VOLCANO.z);
      this.scene.add(group);
      const mat = this.lowMat();
      mat.transparent = true;
      mat.side = THREE.DoubleSide;
      const body = new THREE.Mesh(g, mat);
      body.castShadow = true;
      group.add(body);
      const hot = new THREE.MeshBasicMaterial({
        color: 0xff6a14,
        side: THREE.DoubleSide,
        transparent: true,
      });
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lava, 3));
      group.add(new THREE.Mesh(lg, hot));
      const top = new THREE.Mesh(new THREE.CircleGeometry(2.9, 18), hot);
      top.rotation.x = -Math.PI / 2;
      top.position.y = 10.5;
      group.add(top);
      const glow = new THREE.PointLight(0xff5a14, 2.2, 24);
      glow.position.y = 13;
      group.add(glow);
      const smoke = Array.from({ length: 9 }, () => {
        const m = new THREE.Mesh(
          this.ico(1),
          new THREE.MeshBasicMaterial({
            color: 0x6b6466,
            transparent: true,
            depthWrite: false,
          })
        );
        group.add(m);
        return m;
      });
      this.block(VOLCANO.x, VOLCANO.z, 13.4);
      return { mat, hot, smoke };
    })();

    const poolsMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x231c1b });
    const spawnedPools: { x: number; z: number; r: number }[] = [];
    for (let i = 0; i < 9; i++) {
      const p = this.place(
        3.5,
        5,
        (x, z) => this.regionOf(x, z) === 'volcano' && this.free(x, z)
      );
      if (!p) continue;
      const r = 0.8 + this.rand() * 1.1;
      spawnedPools.push({ x: p.x, z: p.z, r });
      this.lavaPools.push({ id: makeId('lava'), x: p.x, z: p.z, r });
      this.block(p.x, p.z, r);
    }
    if (spawnedPools.length > 0) {
      const unitPoolGeo = new THREE.CircleGeometry(1, 9);
      unitPoolGeo.rotateX(-Math.PI / 2);
      const rimsInstanced = new THREE.InstancedMesh(
        unitPoolGeo,
        rimMat,
        spawnedPools.length
      );
      const hotInstanced = new THREE.InstancedMesh(
        unitPoolGeo,
        poolsMat,
        spawnedPools.length
      );
      const dummy = new THREE.Object3D();
      spawnedPools.forEach((pool, idx) => {
        dummy.position.set(pool.x, 0.02, pool.z);
        dummy.scale.setScalar(pool.r * 1.3);
        dummy.updateMatrix();
        rimsInstanced.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(pool.x, 0.04, pool.z);
        dummy.scale.setScalar(pool.r);
        dummy.updateMatrix();
        hotInstanced.setMatrixAt(idx, dummy.matrix);
      });
      rimsInstanced.instanceMatrix.needsUpdate = true;
      rimsInstanced.castShadow = true;
      rimsInstanced.receiveShadow = true;
      rimsInstanced.computeBoundingSphere();
      hotInstanced.instanceMatrix.needsUpdate = true;
      hotInstanced.castShadow = false;
      hotInstanced.receiveShadow = true;
      hotInstanced.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(rimsInstanced, {
          id: 'volcano-lava-rims',
          type: 'environment-instanced',
        });
        registerRuntimePlacement(hotInstanced, {
          id: 'volcano-lava-pools',
          type: 'environment-instanced',
        });
      }
      this.scene.add(rimsInstanced, hotInstanced);
    }

    const ores = [0xd9843b, 0x62d6e8, 0xe8c84a, 0xb06be0].map((c) =>
      this.merge([
        [new THREE.DodecahedronGeometry(0.8, 0), 0x4f4a4c, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x423e40, 0.65, 0.2, 0.3],
        [this.cone(0.22, 0.8, 4), c, -0.2, 1.05, 0.1, 0, 0.4],
        [this.cone(0.17, 0.6, 4), c, 0.28, 0.95, -0.2, -0.4, -0.3],
        [this.ico(0.18), c, 0.3, 0.45, 0.62],
      ])
    );
    for (let i = 0; i < 46; i++) {
      const p = this.place(
        2.3,
        3,
        (x, z) => this.regionOf(x, z) === 'volcano' && this.free(x, z)
      );
      if (!p) continue;
      addRock(ores[i % 4], p, 0.7 + this.rand() * 0.6, 'ore');
    }
    // Charred trees are tier 4, so they only spawn on the second island.
    for (let i = 0; i < 45; i++) {
      addTree(
        burnt,
        this.place(2.6, 4, (x, z) => this.regionOf(x, z) === 'volcano' && this.free(x, z)),
        'burnt'
      );
    }

    return mountain;
  }


  private buildFarm(): {
    house: { x: number; z: number; mesh: THREE.Mesh };
    wallMat: THREE.MeshStandardMaterial;
  } {
    const wallMat = this.lowMat();
    wallMat.transparent = true;
    const house = (() => {
      const parts: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const y = 0.28 + i * 0.46;
        for (const z of [-3, 3]) {
          parts.push([
            this.cyl(0.25, 0.25, 8.5, 7),
            i % 2 ? 0x8a5a34 : 0x7a4e2e,
            0,
            y,
            z,
            0,
            Math.PI / 2,
          ]);
        }
        for (const x of [-4, 4]) {
          parts.push([
            this.cyl(0.25, 0.25, 6.5, 7),
            i % 2 ? 0x7a4e2e : 0x8a5a34,
            x,
            y + 0.2,
            0,
            Math.PI / 2,
            0,
          ]);
        }
      }
      for (const s of [-1, 1]) {
        parts.push([this.box(9.2, 0.25, 4.5), 0xa63f32, 0, 4.4, s * 1.75, s * 0.62, 0]);
        parts.push([this.box(9.3, 0.3, 0.3), 0x7d2d25, 0, 3.2, s * 3.58]);
      }
      parts.push([this.box(9.3, 0.35, 0.4), 0x7d2d25, 0, 5.68, 0]);
      for (const x of [-4, 4]) {
        for (const [w, y] of [
          [5, 3.65],
          [3.4, 4.3],
          [1.7, 4.95],
        ]) {
          parts.push([this.box(0.3, 0.68, w), 0x9a6a40, x, y, 0]);
        }
      }
      parts.push(
        [this.box(1.4, 2.4, 0.2), 0x4a2e1c, 0, 1.2, 3.25],
        [this.ico(0.1), 0xe8c84a, 0.45, 1.15, 3.4]
      );
      for (const x of [-2.4, 2.4]) {
        parts.push(
          [this.box(1.3, 1.1, 0.2), 0x5a3b27, x, 1.8, 3.25],
          [this.box(1, 0.8, 0.24), 0xffd98a, x, 1.8, 3.27],
          [this.box(0.1, 0.8, 0.28), 0x5a3b27, x, 1.8, 3.28]
        );
      }
      parts.push(
        [this.box(0.9, 2.6, 0.9), 0x8d8a86, 2.6, 5.3, -1.4],
        [this.box(2.4, 0.25, 1), 0x9a9690, 0, 0.12, 3.8]
      );
      const pos = { x: FARM.x - 4, z: FARM.z - 7, mesh: null as unknown as THREE.Mesh };
      pos.mesh = this.add(this.merge(parts), pos.x, pos.z, { mat: wallMat });
      for (let x = -4; x <= 4; x += 1.33) {
        for (let z = -2.7; z <= 2.7; z += 1.35) {
          this.block(pos.x + x, pos.z + z, 0.75);
        }
      }
      return pos;
    })();

    const post = this.merge([
      [this.cyl(0.14, 0.17, 1.3), 0x8a6038, 0, 0.65],
      [this.cone(0.17, 0.25, 6), 0x6d4a2c, 0, 1.42],
    ]);
    const rails = this.merge([
      [this.box(1.7, 0.13, 0.09), 0xa57a4a, 0, 0.55],
      [this.box(1.7, 0.13, 0.09), 0xa57a4a, 0, 1.02],
    ]);
    const postSpots: { x: number; z: number }[] = [];
    const railSpots: { x: number; z: number; ry: number }[] = [];
    for (let side = 0; side < 4; side++) {
      for (let u = -15; u < 15; u += 1.5) {
        const mid = u + 0.75;
        const at = (v: number): [number, number] =>
          [
            [v, 15],
            [15, -v],
            [-v, -15],
            [-15, v],
          ][side] as [number, number];
        const gate = side === 0 && Math.abs(mid - 1) < 2.6;
        const [px, pz] = at(u);
        if (!(side === 0 && Math.abs(u - 1) < 2.2)) {
          postSpots.push({ x: FARM.x + px, z: FARM.z + pz });
        }
        if (gate) continue;
        const [mx, mz] = at(mid);
        railSpots.push({
          x: FARM.x + mx,
          z: FARM.z + mz,
          ry: side % 2 ? Math.PI / 2 : 0,
        });
        for (const d of [-0.5, 0, 0.5]) {
          const [bx, bz] = at(mid + d);
          this.block(FARM.x + bx, FARM.z + bz, 0.3);
        }
      }
    }
    const fenceDummy = new THREE.Object3D();
    if (postSpots.length > 0) {
      const postsMesh = new THREE.InstancedMesh(
        post,
        this.sharedLowMat,
        postSpots.length
      );
      postSpots.forEach((spot, idx) => {
        fenceDummy.position.set(spot.x, 0, spot.z);
        fenceDummy.rotation.set(0, 0, 0);
        fenceDummy.scale.setScalar(1);
        fenceDummy.updateMatrix();
        postsMesh.setMatrixAt(idx, fenceDummy.matrix);
      });
      postsMesh.instanceMatrix.needsUpdate = true;
      postsMesh.castShadow = true;
      postsMesh.receiveShadow = true;
      postsMesh.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(postsMesh, {
          id: 'farm-fence-posts',
          type: 'farm-fence',
        });
      }
      this.scene.add(postsMesh);
    }
    if (railSpots.length > 0) {
      const railsMesh = new THREE.InstancedMesh(
        rails,
        this.sharedLowMat,
        railSpots.length
      );
      railSpots.forEach((spot, idx) => {
        fenceDummy.position.set(spot.x, 0, spot.z);
        fenceDummy.rotation.set(0, spot.ry, 0);
        fenceDummy.scale.setScalar(1);
        fenceDummy.updateMatrix();
        railsMesh.setMatrixAt(idx, fenceDummy.matrix);
      });
      railsMesh.instanceMatrix.needsUpdate = true;
      railsMesh.castShadow = true;
      railsMesh.receiveShadow = true;
      railsMesh.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(railsMesh, {
          id: 'farm-fence-rails',
          type: 'farm-fence',
        });
      }
      this.scene.add(railsMesh);
    }

    // Farm gate
    {
      const gx = FARM.x + 1;
      const gz = FARM.z + 15;
      this.add(
        this.merge([
          [this.cyl(0.28, 0.34, 3.4), 0x6d4a2c, -2.4, 1.7],
          [this.cyl(0.28, 0.34, 3.4), 0x6d4a2c, 2.4, 1.7],
          [this.box(5.8, 0.4, 0.45), 0x8a5a34, 0, 3.4],
          [this.box(2.2, 0.7, 0.2), 0xc9a066, 0, 2.9],
          [this.cone(0.4, 0.5, 4), 0x7d2d25, -2.4, 3.9],
          [this.cone(0.4, 0.5, 4), 0x7d2d25, 2.4, 3.9],
        ]),
        gx,
        gz
      );
      const leaf: MergePart[] = [];
      for (let i = 0; i < 5; i++) {
        leaf.push([this.box(0.18, 1.5, 0.09), 0xa57a4a, 0.2 + i * 0.42, 0.85]);
      }
      leaf.push(
        [this.box(2, 0.14, 0.12), 0x8a6038, 1.05, 0.5],
        [this.box(2, 0.14, 0.12), 0x8a6038, 1.05, 1.25]
      );
      const openGate = this.merge(leaf);
      this.add(openGate, gx - 2.2, gz, { ry: 1.9 });
      this.add(openGate, gx + 2.2, gz, { ry: 1.25 });
      this.block(gx - 2.4, gz, 0.4);
      this.block(gx + 2.4, gz, 0.4);
    }

    // Hay bales
    {
      const hay = this.merge([
        [this.cyl(0.8, 0.8, 1.2, 10), 0xdcb54e, 0, 0.8, 0, 0, Math.PI / 2],
        [this.cyl(0.81, 0.81, 0.12, 10), 0xa57a2e, 0, 0.8, 0, 0, Math.PI / 2],
      ]);
      for (const [x, z] of [
        [9, -9],
        [10.5, -7.5],
        [11, 5],
      ]) {
        this.add(hay, FARM.x + x, FARM.z + z, { ry: this.rand() * 3 });
        this.block(FARM.x + x, FARM.z + z, 0.9);
      }
    }

    return { house, wallMat };
  }


  private buildForest(
    treeGeo: Record<TreeTypeId, THREE.BufferGeometry>,
    addTree: (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number } | null,
      type: TreeTypeId
    ) => void
  ): void {
    const FOREST_MIX: TreeTypeId[] = ['leafy', 'pine', 'oak', 'leafy', 'pine'];
    // Perimeter & forest trees
    for (let side = 0; side < 4; side++) {
      for (let u = -17; u <= 17; u += 3.1) {
        const [x, z] = [
          [u, 18],
          [18, -u],
          [-u, -18],
          [-18, u],
        ][side];
        const p = {
          x: FARM.x + x + (this.rand() - 0.5),
          z: FARM.z + z + (this.rand() - 0.5),
        };
        if (this.insideIsland(p.x, p.z, 5.8) && !this.onPath(p.x, p.z, 3.5)) {
          const type: TreeTypeId = this.rand() > 0.4 ? 'pine' : 'leafy';
          addTree(treeGeo[type], p, type);
        }
      }
    }
    for (let i = 0; i < 22; i++) {
      addTree(
        treeGeo.leafy,
        this.place(
          3,
          6,
          (x, z) =>
            this.regionOf(x, z) === 'farm' && !this.inYard(x, z, 4) && this.free(x, z)
        ),
        'leafy'
      );
    }
    for (let i = 0; i < 110; i++) {
      const type = FOREST_MIX[i % FOREST_MIX.length];
      addTree(
        treeGeo[type],
        this.place(
          3.1,
          6,
          (x, z) =>
            this.regionOf(x, z) === 'forest' &&
            this.free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 7
        ),
        type
      );
    }
    for (let i = 0; i < 30; i++) {
      addTree(
        treeGeo.palm,
        this.place(
          3,
          1.5,
          (x, z) =>
            this.isSand(x, z) &&
            this.regionOf(x, z) !== 'volcano' &&
            !this.onPath(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 5
        ),
        'palm'
      );
    }
    // Cedar (tier 3) and Avallon (tier 5) only spawn on the second island.
    for (let i = 0; i < 26; i++) {
      addTree(
        treeGeo.cedar,
        this.place(
          3.1,
          6,
          (x, z) =>
            this.regionOf(x, z) === 'forest' &&
            this.free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 10
        ),
        'cedar'
      );
    }
    for (let i = 0; i < 6; i++) {
      addTree(
        treeGeo.cedar,
        this.place(6, 6, (x, z) => this.regionOf(x, z) === 'plains' && this.free(x, z)),
        'cedar'
      );
    }
    for (let i = 0; i < 5; i++) {
      addTree(
        treeGeo.avallon,
        this.place(
          4.5,
          8,
          (x, z) =>
            this.regionOf(x, z) === 'forest' &&
            this.free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 14
        ),
        'avallon'
      );
    }
    for (let i = 0; i < 10; i++) {
      addTree(
        treeGeo.leafy,
        this.place(6, 6, (x, z) => this.regionOf(x, z) === 'plains' && this.free(x, z)),
        'leafy'
      );
    }
  }


  private buildRocksAndGrass(
    addRock: (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number },
      s: number,
      res: 'ore' | 'stone'
    ) => void
  ): {
    wind: { value: number };
    swayMat: () => THREE.MeshStandardMaterial;
  } {
    // Rocks & swaying grass/flowers
    const rockGeo = this.merge([
      [new THREE.DodecahedronGeometry(0.8, 0), 0x8d9298, 0, 0.35],
      [new THREE.DodecahedronGeometry(0.45, 0), 0x767b82, 0.65, 0.2, 0.3],
    ]);
    for (let i = 0; i < 55; i++) {
      const p = this.place(2.2, 2, (x, z) => {
        const r = this.regionOf(x, z);
        return (
          (r === 'forest' || r === 'plains') &&
          !this.onPath(x, z, 2) &&
          Math.hypot(x - BEACH.x, z - BEACH.z) > 5
        );
      });
      if (!p) continue;
      addRock(rockGeo, p, 0.6 + this.rand() * 0.7, 'stone');
    }

    const wind = { value: 0 };
    const swayMat = () => {
      const m = this.lowMat();
      m.side = THREE.DoubleSide;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.wind = wind;
        sh.vertexShader =
          'uniform float wind;\n' +
          sh.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat k=sin(wind+instanceMatrix[3].x*.7+instanceMatrix[3].z*.5)*position.y*.16;transformed.x+=k;transformed.z+=k*.6;\n#endif'
          );
      };
      return m;
    };
    const scatterSwayMat = swayMat();
    const scatterStillMat = this.sharedLowMat;
    const scatter = (
      geo: THREE.BufferGeometry,
      count: number,
      test: (x: number, z: number) => boolean,
      still = false,
      runtimePlacementType = 'unclassified'
    ) => {
      const cells = new Map<string, THREE.Matrix4[]>();
      const d = new THREE.Object3D();
      const mat = still ? scatterStillMat : scatterSwayMat;
      const receiveShadow =
        runtimePlacementType !== 'volcanic-rubble' &&
        runtimePlacementType !== 'beach-pebbles';
      let n = 0;
      for (let i = 0; i < count * 12 && n < count; i++) {
        const x = (this.rand() - 0.5) * 122;
        const z = (this.rand() - 0.5) * 122;
        if (!this.insideIsland(x, z, 1) || !test(x, z)) continue;
        d.position.set(x, 0, z);
        d.rotation.y = this.rand() * 6;
        d.scale.setScalar(0.6 + this.rand() * 0.8);
        d.updateMatrix();
        const key = `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(d.matrix.clone());
        n++;
      }
      for (const [key, list] of cells) {
        const [i, j] = key.split(',').map(Number);
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((m, k) => mesh.setMatrixAt(k, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = new THREE.Sphere(
          new THREE.Vector3(i * 20 + 10, 0, j * 20 + 10),
          16
        );
        if (import.meta.env.DEV) {
          registerRuntimePlacement(mesh, {
            id: `scatter:${runtimePlacementType}:${key}`,
            type: runtimePlacementType,
          });
        }
        mesh.receiveShadow = receiveShadow;
        this.scene.add(mesh);
      }
    };

    const tuft = (
      n: number,
      len: number,
      wide: number,
      rise: number,
      droop: number,
      colors: number[]
    ) =>
      this.merge(
        Array.from({ length: n }, (_, i) => [
          this.blade(len * (0.7 + (i % 3) * 0.2), wide, rise * (0.75 + (i % 2) * 0.35), droop, i * 2.4, 2, false),
          colors[i % colors.length],
          0,
          0,
          0,
        ])
      );
    const flower = (c: number) => {
      const parts: MergePart[] = [
        [this.cyl(0.015, 0.02, 0.34, 4), 0x4d8a33, 0, 0.17],
        [this.blade(0.2, 0.06, 0.1, 0.06, 0.5), 0x5fa23d, 0, 0.05],
        [this.blade(0.18, 0.05, 0.09, 0.06, 3.6), 0x5fa23d, 0, 0.08],
        [this.ico(0.045), 0xf6c93b, 0, 0.37],
      ];
      for (let i = 0; i < 6; i++) {
        parts.push([
          this.blade(0.15, 0.055, 0.04, 0.02, (i / 6) * Math.PI * 2),
          c,
          0,
          0.35,
        ]);
      }
      return this.merge(parts);
    };
    const grassy = (x: number, z: number) => {
      const r = this.regionOf(x, z);
      return this.free(x, z) && (r === 'forest' || (r === 'farm' && !this.inYard(x, z)));
    };
    const plain = (x: number, z: number) =>
      this.regionOf(x, z) === 'plains' && this.free(x, z);
    const woods = (x: number, z: number) =>
      this.regionOf(x, z) === 'forest' && this.free(x, z);

    scatter(tuft(7, 0.36, 0.035, 0.55, 0.1, [0x7fc24e, 0x5f9e3c, 0x8fcf58]), 1900, grassy, false, 'grass-short');
    scatter(tuft(9, 0.5, 0.035, 1.05, 0.25, [0xf4ee8a, 0xd8e66c, 0xfff59a, 0xc4da62]), 1700, plain, false, 'grass-plains');
    scatter(tuft(9, 0.75, 0.13, 0.6, 0.45, [0x3f8f3a, 0x55a845, 0x2f7a35]), 330, woods, false, 'grass-forest');
    scatter(
      this.merge([
        [this.blob(0.45), 0x3f8636, 0, 0.3],
        [this.blob(0.32), 0x58a343, 0.36, 0.22, 0.12],
        [this.blob(0.3), 0x347530, -0.32, 0.2, -0.12],
        [this.ico(0.06), 0xd9433a, 0.18, 0.6, 0.2],
        [this.ico(0.06), 0xd9433a, -0.2, 0.45, 0.18],
        [this.ico(0.06), 0xd9433a, 0.45, 0.4, -0.05],
      ]),
      170,
      (x, z) => woods(x, z) || (plain(x, z) && this.rand() < 0.3),
      true,
      'berry-bush'
    );
    scatter(
      this.merge([
        [this.cyl(0.05, 0.07, 0.22, 6), 0xf0e6d2, 0, 0.11],
        [this.cone(0.18, 0.16, 8), 0xc8402f, 0, 0.28],
        [this.cyl(0.035, 0.045, 0.13, 6), 0xf0e6d2, 0.2, 0.065, 0.08],
        [this.cone(0.11, 0.1, 7), 0xd9573a, 0.2, 0.17, 0.08],
        [this.ico(0.025), 0xfff4e0, 0.06, 0.32, 0.07],
      ]),
      120,
      woods,
      true,
      'forest-flower'
    );
    for (const [c, n] of [
      [0xf2e36b, 240],
      [0xe8705f, 170],
      [0xa98be8, 160],
    ]) {
      scatter(
        flower(c),
        n,
        (x, z) => plain(x, z) || (c !== 0xa98be8 && grassy(x, z) && this.rand() < 0.25),
        false,
        `flower-${c.toString(16)}`
      );
    }
    scatter(
      this.merge([[this.ico(0.12), 0x2b2626, 0, 0.04]]),
      260,
      (x, z) => this.regionOf(x, z) === 'volcano' && this.free(x, z),
      true,
      'volcanic-rubble'
    );
    scatter(this.merge([[this.ico(0.1), 0xf3ead7, 0, 0.04]]), 220, (x, z) => this.isSand(x, z), true, 'beach-pebbles');

    return { wind, swayMat: () => scatterSwayMat };
  }


  private buildHerbs(swayMat: () => THREE.MeshStandardMaterial): void {
    // Healing herbs
    const herbParts: MergePart[] = [];
    for (let i = 0; i < 8; i++) {
      herbParts.push([
        this.blade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
        i % 2 ? 0x2fd08a : 0x1fae78,
        0,
        0.02,
      ]);
    }
    for (const [x, y, z] of [
      [0, 0.72, 0],
      [0.17, 0.55, 0.1],
      [-0.15, 0.58, -0.08],
      [0.02, 0.5, -0.19],
    ]) {
      herbParts.push(
        [this.cyl(0.015, 0.02, y, 4), 0x2a8a5a, x * 0.6, y / 2, z * 0.6],
        [this.ico(0.09), 0xfff6a8, x, y, z]
      );
    }
    const herbGeo = this.merge(herbParts);
    const herbMat = this.sharedLowMat;
    for (let i = 0; i < 80; i++) {
      const p = this.place(
        1.6,
        4,
        (x, z) => this.free(x, z) && this.regionOf(x, z) !== 'volcano' && !this.inYard(x, z)
      );
      if (!p) continue;
      const m = this.add(herbGeo, p.x, p.z, {
        ry: this.rand() * 6,
        s: 0.9 + this.rand() * 0.3,
        mat: herbMat,
      });
      m.castShadow = false;
      const n: NodeObj = {
        id: makeId('node'),
        kind: 'herb',
        res: 'herb',
        x: p.x,
        z: p.z,
        r: 0.3,
        m,
        hp: 1,
        down: 0,
        shake: 0,
        s: m.scale.x,
      };
      m.userData.node = n;
      this.nodes.push(n);
    }
  }


  private usable(
    x: number,
    z: number,
    reach: number,
    label: () => string,
    act: () => void,
    mesh?: THREE.Object3D,
    indoor = false
  ): UsableTarget {
    const u: UsableTarget = {
      id: makeId('usable'),
      x,
      z,
      reach,
      label,
      act,
      indoor,
    };
    this.uses.push(u);
    if (mesh) {
      mesh.userData.use = u;
      this.usables.push(mesh);
    }
    return u;
  }

  private buildHero(): WarriorRig {
    const hero = createWarrior();
    hero.scale.setScalar(0.34);
    hero.position.set(BEACH.x, 0, BEACH.z);
    hero.rotation.y = Math.PI;
    this.scene.add(hero);
    this.hero = hero;
    // An adventurer still has to pick a class; load the class rig after that.
    if (this.store.state.playerClass !== 'adventurer') {
      this.syncHeroSkin(true);
    }
    this.heroPlate = new MobaNameplate(false);
    this.scene.add(this.heroPlate.sprite);
    this.refreshClassAccent();

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.5, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
      })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.visible = false;
    this.scene.add(marker);
    this.marker = marker;

    return hero;
  }

  private buildNpcsAndEnemies(): void {
    (Object.keys(NPCS) as NpcId[]).forEach((id) => {
      const def = NPCS[id];
      const rig = createNpcMesh(def);
      this.scene.add(rig);
      this.block(def.x, def.z, 0.6);
      const u = this.usable(
        def.x,
        def.z,
        2.4,
        () => {
          const lang = this.store.state.settings?.language;
          return `${tr(lang, 'تحدّث مع', 'Talk to')} ${tNpc(lang, id).name}`;
        },
        () => this.openModal({ view: 'npc', arg: id }),
        rig
      );
      this.npcs.push({ id, rig, usable: u });
    });

    // Shadow Wolves (6)
    const barMat = (c: number) =>
      new THREE.SpriteMaterial({ color: c, depthTest: false });
    // Enemies Spawner (Wolves Lv 1-3, Goblins Lv 3-7, Golems Lv 10, Boss Golem Lv 15, Stags Lv 1-2)
    const spawnEnemy = (
      kind: EnemyKind,
      spot: { x: number; z: number },
      explicitLevel?: number
    ) => {
      const stat = ENEMY_STATS[kind];
      const level =
        explicitLevel ??
        stat.minLevel +
          Math.floor(this.rand() * (stat.maxLevel - stat.minLevel + 1));
      const lvlOffset = Math.max(0, level - stat.minLevel);
      const maxHp = stat.baseHp + lvlOffset * stat.hpPerLvl;
      const def = stat.baseDef + lvlOffset * stat.defPerLvl;
      const baseDmg = Math.round(stat.baseDmg + lvlOffset * stat.dmgPerLvl);
      const heavyDmg = Math.round(stat.heavyDmg + lvlOffset * stat.dmgPerLvl);
      const xpReward = stat.xp + lvlOffset * stat.xpPerLvl;

      const m =
        kind === 'goblin'
          ? createGoblin()
          : kind === 'boss_golem'
          ? createBossGolem()
          : kind === 'golem'
          ? createGolem()
          : kind === 'stag'
          ? createStag()
          : createWolf();
      m.scale.setScalar(stat.scale);
      m.position.set(spot.x, 0, spot.z);
      this.scene.add(m);
      const mats = new Set<THREE.MeshStandardMaterial>();
      const idx = this.wolves.length;
      m.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat.emissive) mats.add(mat);
          o.userData.wolf = idx;
        }
      });
      const plate = new MobaNameplate(Boolean(stat.isBoss));
      this.scene.add(plate.sprite);
      this.wolves.push({
        id: makeId('enemy'),
        kind,
        level,
        def,
        baseDmg,
        heavyDmg,
        xpReward,
        m,
        mats,
        plate,
        home: spot,
        hp: maxHp,
        maxHp,
        bossPhase: 2,
        dead: 0,
        flash: 0,
        cool: 600,
        hitIn: -1,
        dmg: 0,
        wander: null,
        wait: this.rand() * 3000,
        angry: false,
        slowUntil: 0,
        stunUntil: 0,
        lastCombatAt: -10000,
      });
    };

    // 6 Shadow Wolves in Forest (Lv 1, 2, 3)
    for (let i = 0; i < 6; i++) {
      const spot =
        this.place(
          2,
          7,
          (x, z) =>
            this.regionOf(x, z) === 'forest' &&
            !this.isSand(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 15 &&
            this.wolves.every(
              (o) => Math.hypot(o.home.x - x, o.home.z - z) > 7
            )
        ) ||
        this.place(
          1.5,
          7,
          (x, z) =>
            this.regionOf(x, z) === 'forest' &&
            !this.isSand(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 15
        );
      if (spot) spawnEnemy('wolf', spot, 1 + (i % 3));
    }

    // 4 Forest Goblins in Forest (Lv 3-7)
    const goblinLevels = [3, 4, 6, 7];
    for (let i = 0; i < 4; i++) {
      const spot = this.place(
        2,
        7,
        (x, z) =>
          this.regionOf(x, z) === 'forest' &&
          !this.isSand(x, z) &&
          Math.hypot(x - BEACH.x, z - BEACH.z) > 18 &&
          this.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 6)
      );
      if (spot) spawnEnemy('goblin', spot, goblinLevels[i]);
    }

    // 4 Volcanic Golems in Volcano (Lv 10)
    for (let i = 0; i < 4; i++) {
      const spot = this.place(
        2.5,
        8,
        (x, z) =>
          this.regionOf(x, z) === 'volcano' &&
          !this.isSand(x, z) &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 16 &&
          this.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 8)
      );
      if (spot) spawnEnemy('golem', spot, 10);
    }

    // 1 Elder Lava Golem Boss in Volcano (Lv 15, 3x segmented HP bar)
    {
      const bossSpot = this.place(
        3.5,
        10,
        (x, z) =>
          this.regionOf(x, z) === 'volcano' &&
          !this.isSand(x, z) &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 17 &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 28
      );
      spawnEnemy('boss_golem', bossSpot || { x: VOLCANO.x - 16, z: VOLCANO.z + 10 }, 15);
    }

    // 5 Plains Stags in Plains (Lv 1-2)
    for (let i = 0; i < 5; i++) {
      const spot = this.place(
        2,
        7,
        (x, z) =>
          this.regionOf(x, z) === 'plains' &&
          !this.isSand(x, z) &&
          this.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 7)
      );
      if (spot) spawnEnemy('stag', spot, 1 + (i % 2));
    }
  }


  private buildHouseInterior(
    house: { x: number; z: number; mesh: THREE.Mesh }
  ): THREE.PointLight {
    const part = (
      parts: MergePart[],
      x: number,
      z: number,
      o: { mat?: THREE.Material; y?: number; ry?: number; s?: number } = {}
    ) => this.add(this.merge(parts), ROOM.x + x, ROOM.z + z, o);
    {
      const floor: MergePart[] = [[this.box(10.4, 0.2, 8.4), 0x5c3c24, 0, -0.14, 0]];
      for (let i = 0; i < 13; i++) {
        floor.push([
          this.box(0.74, 0.08, 8),
          i % 2 ? 0x9c6b41 : 0x8f603a,
          -4.62 + i * 0.77,
          -0.03,
          0,
        ]);
      }
      part(floor, 0, 0).castShadow = false;
      const walls: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const y = 0.22 + i * 0.42;
        const c = i % 2 ? 0x8a5a34 : 0x7a4e2e;
        walls.push(
          [this.cyl(0.22, 0.22, 10.4, 7), c, 0, y, -4.15, 0, Math.PI / 2],
          [this.cyl(0.22, 0.22, 8.4, 7), c, -5.15, y, 0, Math.PI / 2, 0]
        );
      }
      walls.push(
        [this.cyl(0.3, 0.3, 3.2, 8), 0x5c3c24, -5.15, 1.5, -4.15],
        [this.cyl(0.28, 0.28, 3, 8), 0x5c3c24, 5.15, 1.4, -4.15],
        [this.cyl(0.28, 0.28, 3, 8), 0x5c3c24, -5.15, 1.4, 4.15],
        [this.box(10.4, 0.28, 0.3), 0x5c3c24, 0, 0.1, 4.15],
        [this.box(0.3, 0.28, 8.4), 0x5c3c24, 5.15, 0.1, 0]
      );
      part(walls, 0, 0);
      part(
        [
          [this.box(2.2, 1.6, 0.2), 0x5a3b27, 0, 1.75, 0],
          [this.box(1.9, 1.3, 0.24), 0x9fd8f2, 0, 1.75, 0.02],
          [this.box(1.9, 0.4, 0.26), 0x6fae45, 0, 1.3, 0.03],
          [this.box(0.1, 1.3, 0.3), 0x5a3b27, 0, 1.75, 0.04],
          [this.box(1.9, 0.1, 0.3), 0x5a3b27, 0, 1.78, 0.04],
          [this.box(2.4, 0.14, 0.45), 0x8a5a34, 0, 0.94, 0.12],
          [this.box(0.32, 1.7, 0.14), 0xb4473a, -1.24, 1.72, 0.18],
          [this.box(0.32, 1.7, 0.14), 0xb4473a, 1.24, 1.72, 0.18],
        ],
        -0.4,
        -3.96
      );
      part(
        [
          [this.box(3, 0.04, 2.2), 0xa8453a, 0, 0.03, 0],
          [this.box(2.5, 0.05, 1.7), 0xd9a35c, 0, 0.035, 0],
          [this.box(1.8, 0.06, 1.1), 0x7d2d25, 0, 0.04, 0],
          [this.box(1.5, 0.04, 0.5), 0x6d5a3a, 1, 0.03, 3.7],
        ],
        0,
        0
      ).castShadow = false;

      // Bed (decorative)
      part(
        [
          [this.box(1.9, 0.35, 3), 0x6d4a2c, 0, 0.3, 0],
          [this.box(1.75, 0.25, 2.85), 0xf0e6d2, 0, 0.58, 0],
          [this.box(1.8, 0.16, 1.8), 0x3f6fa8, 0, 0.74, 0.52],
          [this.box(1.2, 0.2, 0.6), 0xffffff, 0, 0.8, -1.05],
          [this.box(1.9, 1.2, 0.2), 0x5c3c24, 0, 0.7, -1.55],
          [this.box(1.9, 0.7, 0.2), 0x5c3c24, 0, 0.45, 1.55],
        ],
        -3.9,
        1.4
      );
      for (const z of [0.4, 1.4, 2.4]) this.block(ROOM.x - 3.9, ROOM.z + z, 0.8);

      // Storage Chest
      const chest = part(
        [
          [this.box(1.6, 0.75, 0.95), 0x8a5a34, 0, 0.38, 0],
          [this.cyl(0.48, 0.48, 1.6, 10), 0x9a6a40, 0, 0.76, 0, 0, Math.PI / 2],
          [this.box(0.14, 0.8, 1), 0x4a4a52, -0.55, 0.4, 0],
          [this.box(0.14, 0.8, 1), 0x4a4a52, 0.55, 0.4, 0],
          [this.box(0.26, 0.32, 0.1), 0xe8c84a, 0, 0.68, 0.52],
        ],
        -3.4,
        -3.3
      );
      this.block(ROOM.x - 3.4, ROOM.z - 3.3, 0.85);
      this.usable(
        ROOM.x - 3.4,
        ROOM.z - 3.3,
        1.75,
        () => tr(this.store.state.settings?.language, 'افتح الصندوق', 'Open Chest'),
        () => this.openModal({ view: 'chest' }),
        chest,
        true
      );

      // Crafting Table
      const table = part(
        [
          [this.box(2.2, 0.18, 1.15), 0xb07d4a, 0, 0.92, 0],
          [this.box(0.16, 0.9, 0.16), 0x6d4a2c, -0.95, 0.45, -0.42],
          [this.box(0.16, 0.9, 0.16), 0x6d4a2c, 0.95, 0.45, -0.42],
          [this.box(0.16, 0.9, 0.16), 0x6d4a2c, -0.95, 0.45, 0.42],
          [this.box(0.16, 0.9, 0.16), 0x6d4a2c, 0.95, 0.45, 0.42],
          [this.box(1.9, 0.1, 0.9), 0x8a6038, 0, 0.35, 0],
          [this.box(0.5, 0.18, 0.18), 0x8d9298, -0.5, 1.1, 0.1],
          [this.box(0.09, 0.09, 0.6), 0x6d4a2c, -0.5, 1.06, 0.35],
          [this.box(0.9, 0.04, 0.12), 0xb8bcc4, 0.4, 1.03, -0.15],
          [this.box(0.16, 0.07, 0.25), 0x6d4a2c, 0.9, 1.04, -0.15],
          [this.box(0.6, 0.14, 0.3), 0xd2a76b, 0.35, 1.08, 0.3],
          [this.box(0.5, 0.5, 0.5), 0x7a5232, 0.55, 0.62, 0],
        ],
        1.9,
        -3.3
      );
      this.block(ROOM.x + 1.45, ROOM.z - 3.3, 0.7);
      this.block(ROOM.x + 2.35, ROOM.z - 3.3, 0.7);
      this.usable(
        ROOM.x + 1.9,
        ROOM.z - 3.3,
        1.85,
        () => tr(this.store.state.settings?.language, 'طاولة التصنيع', 'Crafting Bench'),
        () => this.openModal({ view: 'craft' }),
        table,
        true
      );

      // Cooking Oven
      const oven = part(
        [
          [this.box(1.7, 1.25, 1.2), 0x8d8a86, 0, 0.62, 0],
          [this.box(1.85, 0.16, 1.35), 0x6f6c69, 0, 1.33, 0],
          [this.box(0.8, 0.65, 0.1), 0x1c1817, 0, 0.55, 0.6],
          [this.cone(0.22, 0.5, 6), 0xff8a24, -0.12, 0.5, 0.64],
          [this.cone(0.15, 0.36, 6), 0xffd23a, 0.16, 0.44, 0.66],
          [this.box(0.55, 1.7, 0.55), 0x7a7774, 0.5, 2.2, -0.25],
          [this.cyl(0.36, 0.28, 0.38, 10), 0x2f2f36, -0.3, 1.6, 0.1],
          [this.cyl(0.3, 0.3, 0.05, 10), 0xc9763a, -0.3, 1.8, 0.1],
        ],
        3.9,
        -3.2
      );
      this.block(ROOM.x + 3.9, ROOM.z - 3.2, 0.95);
      this.usable(
        ROOM.x + 3.9,
        ROOM.z - 3.2,
        1.9,
        () => tr(this.store.state.settings?.language, 'اطبخ في الفرن', 'Use Cooking Stove'),
        () => this.openModal({ view: 'cook' }),
        oven,
        true
      );

      // Shelf & Plant
      part(
        [
          [this.box(0.4, 0.1, 1.8), 0x8a5a34, 0, 1.7, 0],
          [this.cyl(0.13, 0.16, 0.3, 8), 0xc9763a, 0, 1.9, -0.55],
          [this.cyl(0.11, 0.11, 0.4, 8), 0x4f8fb0, 0, 1.95, 0],
          [this.ico(0.18), 0x55a845, 0, 1.93, 0.55],
        ],
        -4.82,
        -1.8
      );
      part(
        [
          [this.cyl(0.28, 0.2, 0.45, 8), 0xb4633a, 0, 0.22, 0],
          [this.blob(0.42), 0x3f9a3f, 0, 0.8, 0],
        ],
        4.5,
        2.9
      );
      this.block(ROOM.x + 4.5, ROOM.z + 2.9, 0.4);
    }

    const ovenLight = new THREE.PointLight(0xff9a3a, 1.5, 6);
    ovenLight.position.set(ROOM.x + 3.9, 1, ROOM.z - 2.2);
    this.scene.add(ovenLight);

    const doorOut = { x: house.x, z: house.z + 4.3 };
    const doorIn = { x: ROOM.x + 1, z: ROOM.z + 3.2 };
    this.usable(
      doorOut.x,
      doorOut.z,
      1.3,
      () => tr(this.store.state.settings?.language, 'ادخل البيت', 'Enter House'),
      () => this.travel(true),
      house.mesh
    );
    const doorMat = this.add(this.box(1.5, 0.06, 0.7), doorIn.x, ROOM.z + 3.75, {
      mat: new THREE.MeshStandardMaterial({ color: 0xe8c84a }),
    });
    this.usable(
      doorIn.x,
      ROOM.z + 3.5,
      1.1,
      () => tr(this.store.state.settings?.language, 'اخرج من البيت', 'Exit to Island'),
      () => this.travel(false),
      doorMat,
      true
    );

    return ovenLight;
  }


  private buildWell(): {
    WELL: { x: number; z: number };
    ripple: THREE.Mesh;
    ring: THREE.Mesh;
    bucket: THREE.Group;
    rope: THREE.Mesh;
  } {
    const WELL = { x: FARM.x + 6, z: FARM.z + 2 };
    {
      const stone = this.lowMat();
      stone.side = THREE.DoubleSide;
      const wall = this.merge([
        [new THREE.CylinderGeometry(1.15, 1.22, 1, 14, 2, true), 0x8d8a86, 0, 0.5],
        [new THREE.CylinderGeometry(0.96, 0.96, 1, 14, 2, true), 0x55524f, 0, 0.5],
      ]);
      const m = this.add(wall, WELL.x, WELL.z, { mat: stone });
      const rim: MergePart[] = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        rim.push([
          this.box(0.46, 0.17, 0.27).rotateY(Math.PI / 2 - a),
          i % 2 ? 0xa39f9a : 0x938f8a,
          Math.cos(a) * 1.07,
          1.04,
          Math.sin(a) * 1.07,
        ]);
      }
      rim.push(
        [this.cyl(0.09, 0.11, 2.9, 6), 0x6d4a2c, -1.25, 1.45, 0],
        [this.cyl(0.09, 0.11, 2.9, 6), 0x6d4a2c, 1.25, 1.45, 0],
        [this.cyl(0.07, 0.07, 2.7, 8), 0x8a6038, 0, 2.55, 0, 0, Math.PI / 2],
        [this.box(3, 0.12, 0.9), 0xa63f32, 0, 3.2, -0.38, -0.5],
        [this.box(3, 0.12, 0.9), 0xa63f32, 0, 3.2, 0.38, 0.5]
      );
      const top = this.add(this.merge(rim), WELL.x, WELL.z);
      this.block(WELL.x, WELL.z, 1.3);
      const wellUse = this.usable(
        WELL.x,
        WELL.z,
        2.4,
        () =>
          `${tr(this.store.state.settings?.language, 'اجلب الماء', 'Draw Water')} (${Math.floor(this.store.state.well)}/30)`,
        () => this.fetchWaterFn(),
        m
      );
      top.userData.use = wellUse;
      this.usables.push(top);
    }

    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.001, 0.95, 28, 7),
      new THREE.MeshStandardMaterial({
        color: 0x35b6dd,
        emissive: 0x0b3a4a,
        flatShading: true,
        roughness: 0.2,
        side: THREE.DoubleSide,
      })
    );
    ripple.geometry.rotateX(-Math.PI / 2);
    ripple.position.set(WELL.x, 0.8, WELL.z);
    this.scene.add(ripple);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 0.9, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);

    const bucket = new THREE.Group();
    bucket.add(
      new THREE.Mesh(
        this.merge([
          [this.cyl(0.27, 0.2, 0.38, 10), 0x8a6038, 0, 0, 0],
          [this.cyl(0.28, 0.28, 0.06, 10), 0x4a4a52, 0, 0.1, 0],
          [this.cyl(0.235, 0.235, 0.03, 10), 0x35b6dd, 0, 0.18, 0],
        ]),
        this.lowMat()
      )
    );
    const rope = new THREE.Mesh(
      this.cyl(0.02, 0.02, 1, 5),
      new THREE.MeshStandardMaterial({ color: 0xc9a066 })
    );
    bucket.position.set(WELL.x, 1.8, WELL.z);
    this.scene.add(bucket, rope);

    this.fetchWaterFn = () => {
      const n = Math.min(10, Math.floor(this.store.state.well));
      if (this.wellDraw > 0) return;
      const lang = this.store.state.settings?.language;
      if (!n) {
        this.store.say(tr(lang, 'البئر فارغة. انتظر قليلاً', 'The well is empty. Wait a moment'));
        return;
      }
      this.store.state.well -= n;
      this.wellDraw = 1400;
      this.wellSplash = 1600;
      this.store.gainItem('water', n);
      this.store.say(`+${n} ${tItem(lang, 'water')}`);
    };

    return { WELL, ripple, ring, bucket, rope };
  }


  private buildPlots(
    chipGeo: THREE.BufferGeometry,
    chipMats: Record<string, THREE.MeshStandardMaterial>
  ): {
    plots: {
      id: string;
      i: number;
      x: number;
      z: number;
      soil: THREE.Mesh;
      plants: THREE.Mesh[];
      mark: THREE.Mesh;
    }[];
    isRipe: (s: { c: CropId | null; g: number }) => boolean;
    soilDry: THREE.MeshStandardMaterial;
    soilWet: THREE.MeshStandardMaterial;
    soilLocked: THREE.MeshStandardMaterial;
    young: Record<CropId, THREE.BufferGeometry>;
    ripe: Record<CropId, THREE.BufferGeometry>;
    dropMark: THREE.MeshBasicMaterial;
    ripeMark: THREE.MeshBasicMaterial;
  } {
    const soilDry = new THREE.MeshStandardMaterial({ color: 0x8d6238, roughness: 1 });
    const soilWet = new THREE.MeshStandardMaterial({ color: 0x4f321d, roughness: 0.8 });
    const soilLocked = new THREE.MeshStandardMaterial({ color: 0x6f9446, roughness: 1 });
    const leaves = (
      n: number,
      len: number,
      wide: number,
      rise: number,
      droop: number,
      c: [number, number]
    ): MergePart[] =>
      Array.from({ length: n }, (_, i) => [
        this.blade(len, wide, rise, droop, (i * Math.PI * 2) / n + 0.3),
        i % 2 ? c[0] : c[1],
        0,
        0.02,
        0,
      ]);
    const stalks = (c: number, head: number): MergePart[] => {
      const p: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = i ? 0.17 : 0;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        p.push(
          [this.cyl(0.014, 0.022, 0.75, 4), c, x, 0.38, z],
          [this.cone(0.055, 0.24, 5), head, x, 0.84, z]
        );
      }
      return p;
    };
    const young: Record<CropId, THREE.BufferGeometry> = {
      lettuce: this.merge(leaves(5, 0.2, 0.08, 0.18, 0.05, [0x7fc24e, 0x9bd65f])),
      carrot: this.merge(leaves(6, 0.2, 0.035, 0.3, 0.06, [0x4f9a35, 0x6cb445])),
      wheat: this.merge(stalks(0x5aa83e, 0x7fc24e)),
      tomato: this.merge([
        [this.cyl(0.025, 0.035, 0.5, 5), 0x3f8636, 0, 0.25],
        [this.blob(0.22), 0x4f9a35, 0, 0.45],
      ]),
    };
    const ripe: Record<CropId, THREE.BufferGeometry> = {
      lettuce: this.merge([
        ...leaves(8, 0.36, 0.17, 0.22, 0.12, [0x7fc24e, 0x9bd65f]),
        ...leaves(5, 0.2, 0.11, 0.3, 0.03, [0xb5e676, 0xcdf08e]),
        [this.blob(0.15), 0xcdf08e, 0, 0.17],
      ]),
      carrot: this.merge([
        ...leaves(9, 0.36, 0.045, 0.65, 0.2, [0x4f9a35, 0x6cb445]),
        [this.cone(0.13, 0.26, 8), 0xf08a28, 0, 0.08, 0, Math.PI, 0],
        [this.cyl(0.125, 0.12, 0.07, 8), 0xf08a28, 0, 0.23],
      ]),
      wheat: this.merge(stalks(0xcfa93a, 0xf0d25a)),
      tomato: this.merge([
        [this.cyl(0.03, 0.045, 0.85, 5), 0x8a6038, 0, 0.42],
        [this.blob(0.3), 0x3f8636, 0, 0.52],
        [this.blob(0.22), 0x55a845, 0.1, 0.8],
        [this.ico(0.11), 0xe0372b, 0.26, 0.5, 0.14],
        [this.ico(0.1), 0xe0372b, -0.2, 0.64, 0.2],
        [this.ico(0.1), 0xf0502f, 0.12, 0.9, 0.14],
        [this.ico(0.09), 0xe0372b, 0.08, 0.4, 0.3],
      ]),
    };
    const cropMat = this.lowMat();
    cropMat.side = THREE.DoubleSide;
    const dropMark = new THREE.MeshBasicMaterial({ color: 0x58c8ff });
    const ripeMark = new THREE.MeshBasicMaterial({ color: 0xffe14a });

    this.spawnBurstFn = (p, kind) => {
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(chipGeo, chipMats[kind]);
        m.position.set(p.x + (this.rand() - 0.5), 0.8, p.z + (this.rand() - 0.5));
        this.scene.add(m);
        this.chips.push({
          id: makeId('chip'),
          m,
          v: new THREE.Vector3(this.rand() - 0.5, this.rand() * 0.6, this.rand() - 0.5).multiplyScalar(0.006),
          life: 600,
        });
      }
    };

    const plots: {
      id: string;
      i: number;
      x: number;
      z: number;
      soil: THREE.Mesh;
      plants: THREE.Mesh[];
      mark: THREE.Mesh;
    }[] = [];
    const SPOTS: [number, number][] = [];
    for (const col of [3, 4, 5]) for (const r of [0, 1, 2]) SPOTS.push([col, r]);
    for (const col of [2, 1, 0]) for (const r of [0, 1, 2]) SPOTS.push([col, r]);
    for (let col = 5; col >= 0; col--) SPOTS.push([col, 3]);

    const isRipe = (s: { c: CropId | null; g: number }) =>
      Boolean(s.c && s.g >= CROPS[s.c].min * 60);
    const timeLeft = (s: { c: CropId | null; g: number }) => {
      if (!s.c) return '0:00';
      const t = Math.ceil(CROPS[s.c].min * 60 - s.g);
      return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    };

    SPOTS.forEach(([col, r], i) => {
      const x = FARM.x - 12.4 + col * 2.1;
      const z = FARM.z + 1 + r * 2.1;
      const soil = this.add(this.box(1.8, 0.14, 1.8), x, z, { y: 0.05, mat: soilLocked });
      if (import.meta.env.DEV) {
        registerRuntimePlacement(soil, {
          id: `plot-${i}`,
          type: 'farm-plot',
          properties: { index: i, column: col, row: r },
        });
      }
      soil.castShadow = false;
      for (const d of [-0.45, 0, 0.45]) {
        const f = new THREE.Mesh(this.box(1.6, 0.06, 0.2), soil.material);
        f.position.set(0, 0.09, d);
        soil.add(f);
      }
      const plants = [
        [-0.42, -0.42],
        [0.42, -0.42],
        [-0.42, 0.42],
        [0.42, 0.42],
      ].map(([dx, dz], k) => {
        const m = new THREE.Mesh(young.lettuce, cropMat);
        m.position.set(x + dx, 0.18, z + dz);
        m.rotation.y = k * 1.7 + i;
        m.visible = false;
        m.castShadow = true;
        this.scene.add(m);
        return m;
      });
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), dropMark);
      mark.visible = false;
      this.scene.add(mark);
      const pObj = { id: `plot-${i}`, i, x, z, soil, plants, mark };
      plots.push(pObj);

      this.usable(
        x,
        z,
        1,
        () => {
          const lang = this.store.state.settings?.language;
          const s = this.store.state.plots[i];
          if (i >= this.store.state.open) {
            const c = PLOT_COST[(this.store.state.open - 9) / 3];
            return tr(lang, `افتح 3 أحواض (${c} ذهبية)`, `Unlock 3 Plots (${c}G)`);
          }
          if (!s.c) return tr(lang, 'ازرع', 'Plant');
          if (isRipe(s)) return `${tr(lang, 'احصد', 'Harvest')} ${tItem(lang, s.c)}`;
          return s.w
            ? `${tItem(lang, s.c)} ${tr(lang, 'ينمو', 'growing')} ${timeLeft(s)}`
            : `${tr(lang, 'اسق', 'Water')} ${tItem(lang, s.c)}`;
        },
        () => {
          const s = this.store.state.plots[i];
          if (i >= this.store.state.open) {
            this.store.unlockPlots();
          } else if (!s.c) {
            this.openModal({ view: 'seed', arg: i });
          } else if (isRipe(s)) {
            const res = this.store.harvestPlot(i);
            if (res) this.spawnBurstFn(pObj, 'herb');
          } else if (!s.w) {
            if (this.store.waterPlot(i)) this.spawnBurstFn(pObj, 'water');
          } else {
            this.store.say(
              tr(this.store.state.settings?.language, 'ينمو… ', 'Growing… ') + timeLeft(s)
            );
          }
        },
        soil
      );
    });

    return { plots, isRipe, soilDry, soilWet, soilLocked, young, ripe, dropMark, ripeMark };
  }


  private buildMarketStall(): void {
    {
      const x = FARM.x + 7.5;
      const z = FARM.z + 9.5;
      const m = this.add(
        this.merge([
          [this.box(2.4, 1, 0.9), 0x8a5a34, 0, 0.5, 0],
          [this.box(2.6, 0.14, 1.1), 0xb07d4a, 0, 1.05, 0],
          [this.cyl(0.08, 0.08, 2.5, 6), 0x6d4a2c, -1.2, 1.25, -0.45],
          [this.cyl(0.08, 0.08, 2.5, 6), 0x6d4a2c, 1.2, 1.25, -0.45],
          ...[-1.05, -0.35, 0.35, 1.05].map(
            (dx, i): MergePart => [
              this.box(0.7, 0.1, 1.5),
              i % 2 ? 0xf0e6d2 : 0xc8402f,
              dx,
              2.5,
              0,
              0.2,
              0,
            ]
          ),
          [this.ico(0.18), 0xf08a28, -0.7, 1.28, 0.1],
          [this.ico(0.18), 0xe0372b, -0.3, 1.26, 0.2],
          [this.blob(0.24), 0x7fc24e, 0.25, 1.3, 0.1],
          [this.cyl(0.2, 0.2, 0.3, 8), 0xd9b83f, 0.75, 1.27, 0.1],
        ]),
        x,
        z
      );
      this.block(x - 0.6, z, 0.8);
      this.block(x + 0.6, z, 0.8);
      this.usable(
        x,
        z,
        2.1,
        () => tr(this.store.state.settings?.language, 'كشك السوق', 'Market Stall'),
        () => this.openModal({ view: 'shop' }),
        m
      );
    }
  }


  private setupResizeObserver(): void {
    const resize = () => {
      if (this.disposed) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const a = w / Math.max(1, h);
      const half = a < 1 ? (6 / a) * 0.9 : 6;
      this.renderer.setSize(w, h);
      Object.assign(this.cam, {
        left: -half * a,
        right: half * a,
        top: half,
        bottom: -half,
      });
      this.cam.updateProjectionMatrix();
    };
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(this.container);
    resize();
  }


  private buildBaseMinimap(
    desc: IslandDescriptor,
    house?: { x: number; z: number; mesh: THREE.Mesh } | null
  ): { baseMap: HTMLCanvasElement; toMap: (v: number) => number } {
    const baseMap = document.createElement('canvas');
    baseMap.width = baseMap.height = 208;
    const scale = 102 / Math.max(1, desc.boundsRadius);
    const toMap = (v: number) => 104 + v * scale;
    const g = baseMap.getContext('2d');
    if (g) {
      const tint = desc.minimapTints;
      const span = desc.boundsRadius;
      for (let x = -span; x < span; x += 1.5) {
        for (let z = -span; z < span; z += 1.5) {
          if (desc.insideIslandAt(x, z, 0)) {
            g.fillStyle = desc.isSandAt(x, z)
              ? '#e4cf94'
              : (tint as Record<string, string>)[desc.regionAt(x, z)] || '#6aa866';
            g.fillRect(toMap(x), toMap(z), 3, 3);
          }
        }
      }
      if (desc.id === 1 && !desc.customAdapter) {
        g.fillStyle = '#ff6a14';
        g.beginPath();
        g.arc(toMap(VOLCANO.x), toMap(VOLCANO.z), 9, 0, Math.PI * 2);
        g.fill();
        if (house) {
          g.fillStyle = '#a63f32';
          g.fillRect(toMap(house.x) - 8, toMap(house.z) - 6, 16, 12);
          g.strokeStyle = '#5a3b27';
          g.lineWidth = 2;
          g.strokeRect(toMap(FARM.x - 15), toMap(FARM.z - 15), 46, 46);
        }
      } else {
        desc.minimapLandmarks?.(g, toMap);
      }
    }

    return { baseMap, toMap };
  }

  private clearWorldScene(): void {
    this.heroSkinToken += 1;
    this.detachFikitHero?.();
    this.detachFikitHero = null;
    this.heroSkinKey = null;
    this.vfx?.dispose();
    this.heroPlate?.dispose();
    this.clearTargetLock();

    if (this.targetRing) {
      this.targetRing.geometry.dispose();
      const mat = this.targetRing.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      this.targetRing.removeFromParent();
    }

    for (const o of this.wolves) o.plate.dispose();

    this.trees = [];
    this.nodes = [];
    this.solids = [];
    this.uses = [];
    this.usables = [];
    this.wolves = [];
    this.npcs = [];
    this.chips = [];
    this.projectiles = [];
    this.skyStrikes = [];
    this.traps = [];
    this.summons = [];
    this.lavaPools = [];
    this.hits = [];
    this.activeTravelBoat = null;
    this.spawnBurstFn = () => {};
    this.fetchWaterFn = () => {};

    if (this.scene) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const sharedSet = new Set<THREE.Material>(
        [this.sharedLowMat, this.treeOpaqueMat, this.treeFadedMat].filter(Boolean)
      );
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        const rawMat = mesh.material;
        if (rawMat) {
          const mats = Array.isArray(rawMat) ? rawMat : [rawMat];
          for (const m of mats) {
            if (!sharedSet.has(m) && !disposedMats.has(m)) {
              disposedMats.add(m);
              m.dispose();
            }
          }
        }
      });
      this.scene.clear();
    }
  }

  private buildTravelBoatOnDock(desc: IslandDescriptor): TravelBoatVisual {
    const travelBoat = createTravelBoatVisual(
      desc.boatDock,
      this.store.state.boatRepaired
    );
    this.scene.add(travelBoat.root);
    this.activeTravelBoat = travelBoat;
    const dock = desc.boatDock;
    this.usable(
      dock.pierX,
      dock.pierZ,
      4.2,
      () => {
        const lang = this.store.state.settings?.language;
        if (this.islandIndex === 1) {
          return this.store.state.boatRepaired
            ? tr(lang, 'الإبحار إلى الجزيرة الثانية', 'Sail to Island 2')
            : tr(lang, 'إصلاح قارب السفر', 'Repair Travel Boat');
        }
        return tr(lang, 'الإبحار للعودة إلى الجزيرة الأولى', 'Sail back to Island 1');
      },
      () => this.openModal({ view: 'boat' }),
      travelBoat.hitProxy
    );
    return travelBoat;
  }

  private buildIslandWorld(spawnAtDock: boolean): IslandRenderContext {
    const desc = getIslandDescriptor(this.islandIndex);
    const scene = this.scene;
    scene.background = new THREE.Color(desc.skyHex);
    this.vfx = new CombatVfxManager(scene);

    resetIdCounter();
    let seed = desc.seed;
    this.rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rand = this.rand;
    const add = (
      geo: THREE.BufferGeometry,
      x: number,
      z: number,
      o: { mat?: THREE.Material; y?: number; ry?: number; s?: number } = {}
    ) => this.add(geo, x, z, o);

    // Calibrated lighting for Three.js r155+ physical light intensities
    scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x6a5a40, 1.1));
    const sun = new THREE.DirectionalLight(0xffe0b0, 1.55);
    sun.castShadow = !this.isSoftwareGl;
    const isMobile =
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      window.innerWidth < 768;
    const shadowSize = isMobile ? 512 : 1024;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.bias = -0.001;
    Object.assign(sun.shadow.camera, {
      left: -18,
      right: 18,
      top: 18,
      bottom: -18,
      far: 80,
    });
    scene.add(sun, sun.target);

    const waterTime = { value: 0 };
    const chipGeo = new THREE.TetrahedronGeometry(0.13);
    const chipMats: Record<string, THREE.MeshStandardMaterial> = {
      tree: new THREE.MeshStandardMaterial({ color: 0xd2a76b, flatShading: true }),
      ore: new THREE.MeshStandardMaterial({ color: 0xa9adb3, flatShading: true }),
      herb: new THREE.MeshStandardMaterial({ color: 0x5fe0a0, flatShading: true }),
      water: new THREE.MeshStandardMaterial({ color: 0x58c8ff, flatShading: true }),
    };

    // Shared tree geometry builders
    const leafyTree = (dark: number, mid: number, light: number) =>
      makeLeafyTree(rand, dark, mid, light);
    const leafy = leafyTree(0x2f7a35, 0x449a3c, 0x66b84a);
    const oak = leafyTree(0x4c7a2a, 0x6f9c33, 0x9bbf45);
    const pine = makePine(rand);
    const burnt = makeBurnt(rand);
    const palm = makePalm(rand);
    const cedar = makeCedar(rand);
    const avallon = makeAvallon(rand);
    const stumpGeo = makeStump(rand);
    const treeGeo: Record<TreeTypeId, THREE.BufferGeometry> = {
      leafy,
      oak,
      pine,
      palm,
      cedar,
      burnt,
      avallon,
    };

    const addTree = (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number } | null,
      type: TreeTypeId
    ) => {
      if (!p) return;
      const maxTier = desc.maxResourceTier;
      if (TREE_TYPES[type].tier > maxTier) return;
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      g.rotation.y = rand() * 6;
      g.scale.setScalar(0.72 + rand() * 0.3);
      const m = new THREE.Mesh(geo, this.treeOpaqueMat);
      m.castShadow = true;
      g.add(m);
      const stump = new THREE.Mesh(stumpGeo, this.sharedLowMat);
      stump.visible = false;
      stump.castShadow = true;
      g.add(stump);
      scene.add(g);
      const t: TreeObj = {
        id: makeId('tree'),
        type,
        x: p.x,
        z: p.z,
        r: 0.45,
        g,
        m,
        stump,
        hp: TREE_TYPES[type].hp,
        down: 0,
        shake: 0,
      };
      m.userData.tree = t;
      this.trees.push(t);
      this.solids.push(t);
    };

    const addRock = (
      geo: THREE.BufferGeometry,
      p: { x: number; z: number },
      s: number,
      res: 'ore' | 'stone'
    ) => {
      const m = add(geo, p.x, p.z, { s, ry: rand() * 6 });
      const n: NodeObj = {
        id: makeId('node'),
        kind: 'ore',
        res,
        x: p.x,
        z: p.z,
        r: 0.8 * s,
        m,
        hp: 4,
        down: 0,
        shake: 0,
        s,
      };
      m.userData.node = n;
      this.nodes.push(n);
      this.solids.push(n);
    };

    const spawnEnemy = (
      kind: EnemyKind,
      spot: { x: number; z: number },
      explicitLevel?: number
    ) => {
      const stat = ENEMY_STATS[kind];
      const level =
        explicitLevel ??
        stat.minLevel +
          Math.floor(this.rand() * (stat.maxLevel - stat.minLevel + 1));
      const lvlOffset = Math.max(0, level - stat.minLevel);
      const maxHp = stat.baseHp + lvlOffset * stat.hpPerLvl;
      const def = stat.baseDef + lvlOffset * stat.defPerLvl;
      const baseDmg = Math.round(stat.baseDmg + lvlOffset * stat.dmgPerLvl);
      const heavyDmg = Math.round(stat.heavyDmg + lvlOffset * stat.dmgPerLvl);
      const xpReward = stat.xp + lvlOffset * stat.xpPerLvl;

      const m =
        kind === 'goblin'
          ? createGoblin()
          : kind === 'boss_golem'
          ? createBossGolem()
          : kind === 'golem'
          ? createGolem()
          : kind === 'stag'
          ? createStag()
          : createWolf();
      m.scale.setScalar(stat.scale);
      m.position.set(spot.x, 0, spot.z);
      this.scene.add(m);
      const mats = new Set<THREE.MeshStandardMaterial>();
      const idx = this.wolves.length;
      m.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat.emissive) mats.add(mat);
          o.userData.wolf = idx;
        }
      });
      const plate = new MobaNameplate(Boolean(stat.isBoss));
      this.scene.add(plate.sprite);
      this.wolves.push({
        id: makeId('enemy'),
        kind,
        level,
        def,
        baseDmg,
        heavyDmg,
        xpReward,
        m,
        mats,
        plate,
        home: spot,
        hp: maxHp,
        maxHp,
        bossPhase: 2,
        dead: 0,
        flash: 0,
        cool: 600,
        hitIn: -1,
        dmg: 0,
        wander: null,
        wait: this.rand() * 3000,
        angry: false,
        slowUntil: 0,
        stunUntil: 0,
        lastCombatAt: -10000,
      });
    };

    const addWaterPlane = () => {
      const waterMat = new THREE.MeshStandardMaterial({
        color: desc.waterHex,
        transparent: true,
        opacity: 0.82,
        flatShading: true,
        roughness: 0.35,
      });
      waterMat.onBeforeCompile = (shader) => {
        shader.uniforms.waterTime = waterTime;
        shader.vertexShader =
          'uniform float waterTime;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
transformed.y += sin(waterTime * 0.0015 + position.x * 0.5) * 0.08 + cos(waterTime * 0.0012 + position.z * 0.6) * 0.08;`
          );
      };
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240, 56, 56),
        waterMat
      );
      water.geometry.rotateX(-Math.PI / 2);
      water.position.y = -0.45;
      scene.add(water);
    };

    let renderCtx: IslandRenderContext;

    if (desc.customAdapter?.buildScene) {
      addWaterPlane();
      this.buildHero();
      const oreGeo = this.merge([
        [new THREE.DodecahedronGeometry(0.8, 0), 0x4f4a4c, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x423e40, 0.65, 0.2, 0.3],
        [this.cone(0.22, 0.8, 4), 0x62d6e8, -0.2, 1.05, 0.1, 0, 0.4],
      ]);
      const stoneGeo = this.merge([
        [new THREE.DodecahedronGeometry(0.8, 0), 0x8d9298, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x767b82, 0.65, 0.2, 0.3],
      ]);
      const herbParts: MergePart[] = [];
      for (let i = 0; i < 8; i++) {
        herbParts.push([
          this.blade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
          i % 2 ? 0x2fd08a : 0x1fae78,
          0,
          0.02,
        ]);
      }
      const herbGeo = this.merge(herbParts);
      const lavaPoolGeo = new THREE.CircleGeometry(1, 9);
      lavaPoolGeo.rotateX(-Math.PI / 2);
      const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });

      const customResult = desc.customAdapter.buildScene({
        scene,
        rand,
        store: this.store,
        descriptor: desc,
        sharedLowMat: this.sharedLowMat,
        treeOpaqueMat: this.treeOpaqueMat,
        add,
        block: (x, z, r) => this.block(x, z, r),
        place: (minGap, margin, test) => this.place(minGap, margin, test),
        addTree: (p, type) => addTree(treeGeo[type], p, type),
        addRock: (p, s, res) =>
          addRock(res === 'ore' ? oreGeo : stoneGeo, p, s, res),
        addHerb: (p) => {
          const m = add(herbGeo, p.x, p.z, {
            ry: rand() * 6,
            s: 0.9 + rand() * 0.3,
            mat: this.sharedLowMat,
          });
          m.castShadow = false;
          const n: NodeObj = {
            id: makeId('node'),
            kind: 'herb',
            res: 'herb',
            x: p.x,
            z: p.z,
            r: 0.3,
            m,
            hp: 1,
            down: 0,
            shake: 0,
            s: m.scale.x,
          };
          m.userData.node = n;
          this.nodes.push(n);
        },
        spawnEnemy,
        addLavaPool: (x, z, r) => {
          this.lavaPools.push({ id: makeId('lava'), x, z, r });
          this.block(x, z, r);
          const poolMesh = new THREE.Mesh(lavaPoolGeo, lavaMat);
          poolMesh.position.set(x, 0.04, z);
          poolMesh.scale.setScalar(r);
          scene.add(poolMesh);
        },
      });
      if (spawnAtDock || desc.id !== 1) {
        this.hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
        this.facing = desc.boatDock.spawnFacing;
        this.hero.rotation.y = desc.boatDock.spawnFacing;
      }
      const travelBoat = this.buildTravelBoatOnDock(desc);
      const { baseMap, toMap } = this.buildBaseMinimap(desc, null);
      renderCtx = {
        sun,
        waterTime: customResult?.waterTime || waterTime,
        volcanoCenter: customResult?.volcanoCenter ?? null,
        hasFarmAndChest: desc.hasFarmAndChest,
        mountain: null,
        house: null,
        wallMat: null,
        wind: customResult?.wind || { value: 0 },
        ovenLight: null,
        WELL: null,
        ripple: null,
        ring: null,
        bucket: null,
        rope: null,
        plots: [],
        isRipe: () => false,
        soilDry: null,
        soilWet: null,
        soilLocked: null,
        young: null,
        ripe: null,
        dropMark: null,
        ripeMark: null,
        chipGeo,
        chipMats,
        baseMap,
        toMap,
        travelBoat,
        customResult: customResult || null,
      };
    } else if (desc.id === 1) {
      const onPath = (x: number, z: number, w = 1.5) => this.onPath(x, z, w);
      const inYard = (x: number, z: number, m = 0) => this.inYard(x, z, m);

      // Ground mesh
      makeGroundMesh({
        scene,
        rand,
        isSand: (x, z) => this.isSand(x, z),
        regionOf: (x, z) => this.regionOf(x, z),
        onPath,
        inYard,
        edge: (a: number) => this.edge(a),
      });

      addWaterPlane();

      const mountain = this.buildVolcano(burnt, addTree, addRock);

      // Farm & House
      const { house, wallMat } = this.buildFarm();

      this.buildForest(treeGeo, addTree);

      const { wind, swayMat } = this.buildRocksAndGrass(addRock);

      this.buildHerbs(swayMat);

      // The removed campfire used one deterministic solid ID. Reserve it so
      // later scene-entity IDs keep matching the v1 placement manifest.
      makeId('solid');
      // It also occupied two scene-child slots (mesh and point light). Keep
      // empty groups in those positions so later scene-mesh paths stay stable.
      const removedCampfireSceneSlot = new THREE.Group();
      removedCampfireSceneSlot.name = 'removed-campfire-scene-slot';
      scene.add(removedCampfireSceneSlot);
      const removedCampfireLightSlot = new THREE.Group();
      removedCampfireLightSlot.name = 'removed-campfire-light-slot';
      scene.add(removedCampfireLightSlot);

      this.buildHero();

      this.buildNpcsAndEnemies();

      const ovenLight = this.buildHouseInterior(house);

      const { WELL, ripple, ring, bucket, rope } = this.buildWell();

      const { plots, isRipe, soilDry, soilWet, soilLocked, young, ripe, dropMark, ripeMark } =
        this.buildPlots(chipGeo, chipMats);

      this.buildMarketStall();

      if (spawnAtDock) {
        this.hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
        this.facing = desc.boatDock.spawnFacing;
        this.hero.rotation.y = desc.boatDock.spawnFacing;
      }

      // Travel boat added AFTER all v1 entities and marked runtimeManifestExclude
      // so the deterministic Island 1 v1 preservation manifest stays untouched.
      const travelBoat = this.buildTravelBoatOnDock(desc);

      const { baseMap, toMap } = this.buildBaseMinimap(desc, house);

      renderCtx = {
        sun,
        waterTime,
        volcanoCenter: VOLCANO,
        hasFarmAndChest: true,
        mountain,
        house,
        wallMat,
        wind,
        ovenLight,
        WELL,
        ripple,
        ring,
        bucket,
        rope,
        plots,
        isRipe,
        soilDry,
        soilWet,
        soilLocked,
        young,
        ripe,
        dropMark,
        ripeMark,
        chipGeo,
        chipMats,
        baseMap,
        toMap,
        travelBoat,
      };
    } else {
      // Default Island 2 archipelago (Tier 3–5 resources & enemies, ready to swap
      // cleanly with user's imported Island 2 adapter via registerIslandAdapter).
      makeGroundMesh({
        scene,
        rand,
        isSand: (x, z) => this.isSand(x, z),
        regionOf: (x, z) => this.regionOf(x, z),
        onPath: () => false,
        inYard: () => false,
        edge: (a: number) => this.edge(a),
      });

      addWaterPlane();

      // Island 2 Volcanic Highlands & Tier 4 Charred Wood + High-Tier Ore
      const oreGeo = this.merge([
        [new THREE.DodecahedronGeometry(0.85, 0), 0x454045, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x383439, 0.65, 0.2, 0.3],
        [this.cone(0.24, 0.9, 4), 0x62d6e8, -0.2, 1.05, 0.1, 0, 0.4],
        [this.cone(0.18, 0.7, 4), 0xb06be0, 0.3, 0.95, -0.2, -0.4, -0.3],
      ]);
      const stoneGeo = this.merge([
        [new THREE.DodecahedronGeometry(0.8, 0), 0x7b8089, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x656972, 0.65, 0.2, 0.3],
      ]);

      // Obsidian crater peak landmark on Island 2
      const peakGeo = this.merge([
        [this.cone(11, 9.5, 11), 0x3b3135, 0, 4.75, 0],
        [this.cyl(3.2, 4.8, 2.2, 10), 0x2a2124, 0, 8.6, 0],
      ]);
      const peakMesh = add(peakGeo, ISLAND2_VOLCANO.x, ISLAND2_VOLCANO.z);
      peakMesh.castShadow = true;
      this.block(ISLAND2_VOLCANO.x, ISLAND2_VOLCANO.z, 10.5);

      for (let i = 0; i < 34; i++) {
        const p = this.place(2.5, 4, (x, z) => this.regionOf(x, z) === 'volcano' && !this.isSand(x, z));
        if (p) addRock(oreGeo, p, 0.8 + rand() * 0.5, 'ore');
      }
      for (let i = 0; i < 28; i++) {
        addTree(
          burnt,
          this.place(2.8, 4, (x, z) => this.regionOf(x, z) === 'volcano' && !this.isSand(x, z)),
          'burnt'
        );
      }

      // Tier 3 Cedar, Tier 2 Pine, Tier 5 Avallon Sacred Groves
      for (let i = 0; i < 42; i++) {
        addTree(
          cedar,
          this.place(3.0, 5, (x, z) => this.regionOf(x, z) === 'forest' && !this.isSand(x, z)),
          'cedar'
        );
      }
      for (let i = 0; i < 26; i++) {
        addTree(
          pine,
          this.place(3.0, 5, (x, z) => this.regionOf(x, z) === 'forest' && !this.isSand(x, z)),
          'pine'
        );
      }
      for (let i = 0; i < 14; i++) {
        addTree(
          avallon,
          this.place(4.4, 7, (x, z) => this.regionOf(x, z) !== 'volcano' && !this.isSand(x, z)),
          'avallon'
        );
      }
      for (let i = 0; i < 18; i++) {
        addTree(
          palm,
          this.place(
            3.2,
            2,
            (x, z) =>
              this.isSand(x, z) &&
              Math.hypot(x - desc.boatDock.spawnX, z - desc.boatDock.spawnZ) > 7
          ),
          'palm'
        );
      }
      for (let i = 0; i < 28; i++) {
        const p = this.place(2.4, 3, (x, z) => this.regionOf(x, z) === 'plains' && !this.isSand(x, z));
        if (p) addRock(stoneGeo, p, 0.7 + rand() * 0.55, 'stone');
      }

      const herbParts: MergePart[] = [];
      for (let i = 0; i < 8; i++) {
        herbParts.push([
          this.blade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
          i % 2 ? 0x2fd08a : 0x1fae78,
          0,
          0.02,
        ]);
      }
      const herbGeo = this.merge(herbParts);
      for (let i = 0; i < 45; i++) {
        const p = this.place(1.8, 4, (x, z) => !this.isSand(x, z) && this.regionOf(x, z) !== 'volcano');
        if (!p) continue;
        const m = add(herbGeo, p.x, p.z, {
          ry: rand() * 6,
          s: 0.95 + rand() * 0.3,
          mat: this.sharedLowMat,
        });
        m.castShadow = false;
        const n: NodeObj = {
          id: makeId('node'),
          kind: 'herb',
          res: 'herb',
          x: p.x,
          z: p.z,
          r: 0.3,
          m,
          hp: 1,
          down: 0,
          shake: 0,
          s: m.scale.x,
        };
        m.userData.node = n;
        this.nodes.push(n);
      }

      this.buildHero();
      this.hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
      this.facing = desc.boatDock.spawnFacing;
      this.hero.rotation.y = desc.boatDock.spawnFacing;

      // Higher-tier enemies across Island 2
      for (let i = 0; i < 6; i++) {
        const spot = this.place(
          2.5,
          7,
          (x, z) => this.regionOf(x, z) === 'forest' && !this.isSand(x, z)
        );
        if (spot) spawnEnemy('goblin', spot, 5 + (i % 4));
      }
      for (let i = 0; i < 5; i++) {
        const spot = this.place(
          2.5,
          7,
          (x, z) => this.regionOf(x, z) === 'plains' && !this.isSand(x, z)
        );
        if (spot) spawnEnemy('wolf', spot, 4 + (i % 3));
      }
      for (let i = 0; i < 4; i++) {
        const spot = this.place(
          3.0,
          7,
          (x, z) => this.regionOf(x, z) === 'volcano' && !this.isSand(x, z)
        );
        if (spot) spawnEnemy('golem', spot, 12 + (i % 3));
      }
      const boss2Spot = this.place(
        3.5,
        8,
        (x, z) =>
          this.regionOf(x, z) === 'volcano' &&
          !this.isSand(x, z) &&
          Math.hypot(x - ISLAND2_VOLCANO.x, z - ISLAND2_VOLCANO.z) > 13
      );
      spawnEnemy(
        'boss_golem',
        boss2Spot || { x: ISLAND2_VOLCANO.x - 14, z: ISLAND2_VOLCANO.z + 10 },
        18
      );

      const travelBoat = this.buildTravelBoatOnDock(desc);
      const { baseMap, toMap } = this.buildBaseMinimap(desc, null);
      renderCtx = {
        sun,
        waterTime,
        volcanoCenter: ISLAND2_VOLCANO,
        hasFarmAndChest: false,
        mountain: null,
        house: null,
        wallMat: null,
        wind: { value: 0 },
        ovenLight: null,
        WELL: null,
        ripple: null,
        ring: null,
        bucket: null,
        rope: null,
        plots: [],
        isRipe: () => false,
        soilDry: null,
        soilWet: null,
        soilLocked: null,
        young: null,
        ripe: null,
        dropMark: null,
        ripeMark: null,
        chipGeo,
        chipMats,
        baseMap,
        toMap,
        travelBoat,
      };
    }

    // Added last so existing scene traversal paths stay stable for the
    // runtime manifest. Excluded from placements via userData below.
    const targetRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.74, 36),
      new THREE.MeshBasicMaterial({
        color: 0xff4a3c,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.visible = false;
    targetRing.userData.runtimeManifestExclude = true;
    scene.add(targetRing);
    this.targetRing = targetRing;

    this.combatContext = this.createCombatContext();

    if (!this.isSoftwareGl) {
      this.renderer.compile(scene, this.cam);
    }

    return renderCtx;
  }

  private initScene(): void {
    const isSoftwareGl = detectSoftwareWebGL();
    this.isSoftwareGl = isSoftwareGl;
    const isMobile =
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      window.innerWidth < 768;

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.onWebGLError(
        tr(
          this.store.state.settings?.language,
          'تعذّر تشغيل محرك 3D WebGL في هذا المتصفح.',
          'Could not initialize the 3D WebGL engine in this browser.'
        )
      );
      return;
    }

    this.renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75)
    );
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = isMobile
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.container.prepend(this.renderer.domElement);

    const scene = new THREE.Scene();
    this.scene = scene;

    this.sharedLowMat = this.lowMat();
    this.treeOpaqueMat = this.lowMat();
    this.treeFadedMat = this.lowMat();
    this.treeFadedMat.transparent = true;
    this.treeFadedMat.opacity = 0.2;
    this.treeFadedMat.depthWrite = false;

    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
    this.cam = cam;

    this.pointerController = setupPointerPicking({
      domElement: this.renderer.domElement,
      camera: cam,
      isBlocked: () => Boolean(this.currentModal || this.dead),
      isIndoors: () => this.indoors,
      getWolves: () => this.wolves,
      getUsables: () => this.usables,
      getTrees: () => this.trees,
      getNodes: () => this.nodes,
      onToggleTargetLock: (found) => this.toggleTargetLock(found),
      onSelectUsable: (u) => {
        this.job = { x: u.x, z: u.z, use: u };
        this.goal = { x: u.x, z: u.z };
        this.marker.position.set(u.x, 0.2, u.z);
        this.marker.visible = true;
      },
      onSelectGather: (target) => {
        this.job = target;
        this.goal = { x: target.x, z: target.z };
        this.marker.position.set(target.x, 0.05, target.z);
        this.marker.visible = true;
      },
      onSelectGroundPoint: (px, pz) => {
        this.job = null;
        this.goal = { x: px, z: pz };
        this.marker.position.set(px, 0.05, pz);
        this.marker.visible = true;
      },
    });

    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);

    this.setupResizeObserver();

    this.renderCtx = this.buildIslandWorld(false);
    this.renderer.setAnimationLoop((t) => this.renderFrame(t, this.renderCtx));
    this.emitHud();
  }

  private createCombatContext(): CombatContext {
    return {
      store: this.store,
      vfx: this.vfx,
      rand: this.rand,
      getClock: () => this.clock,
      getHeroPosition: () => this.hero.position,
      getFacing: () => this.facing,
      getWolves: () => this.wolves,
      getStealthUntil: () => this.stealthUntil,
      setStealthUntil: (v) => {
        this.stealthUntil = v;
      },
      isCrouching: () => this.crouching,
      setCrouching: (v) => {
        this.crouching = v;
      },
      getWarcryUntil: () => this.warcryUntil,
      getBloodRageUntil: () => this.bloodRageUntil,
      getCritChanceBonus: () =>
        this.store.state.playerClass === 'assassin' && this.clock < this.shadowRushUntil
          ? PASSIVE_TUNING.assassin.rushCritChanceBonus
          : 0,
      onCritStrike: () => {
        if (this.store.state.playerClass !== 'assassin') return;
        this.shadowRushUntil = this.clock + PASSIVE_TUNING.assassin.rushDurationMs;
        this.resource = Math.min(
          this.store.getMaxResource(),
          this.resource + PASSIVE_TUNING.assassin.critAuraGain
        );
        if (this.clock - this.lastRushToastAt >= 1800) {
          this.lastRushToastAt = this.clock;
          this.vfx?.spawnSparks(this.hero.position.x, 1.0, this.hero.position.z, 0x9b6bff, 6, {
            orb: true,
            duration: 300,
          });
          this.vfx?.spawnFloatingTextAt(
            this.hero.position.x,
            2.65,
            this.hero.position.z,
            `+${PASSIVE_TUNING.assassin.critAuraGain} ⚡`,
            '#c7a8ff',
            0.95
          );
        }
      },
      onEnemyKilled: () => {
        if (this.store.state.playerClass !== 'assassin') return;
        this.shadowRushUntil = this.clock + PASSIVE_TUNING.assassin.rushDurationMs;
        this.resource = Math.min(
          this.store.getMaxResource(),
          this.resource + PASSIVE_TUNING.assassin.killAuraGain
        );
        this.lastRushToastAt = this.clock;
        this.vfx?.spawnSparks(this.hero.position.x, 1.0, this.hero.position.z, 0x9b6bff, 9, {
          orb: true,
          duration: 380,
        });
        this.vfx?.spawnFloatingTextAt(
          this.hero.position.x,
          2.75,
          this.hero.position.z,
          tr(this.store.state.settings?.language, 'اندفاع الظل!', 'Shadow Rush!'),
          '#c7a8ff',
          1.05
        );
      },
      setLastCombatAt: (v) => {
        this.lastCombatAt = v;
      },
      raiseImpactShake: (v) => {
        this.impactShake = Math.max(this.impactShake, v);
      },
      setHintText: (msg) => {
        this.hintText = msg;
      },
      healHero: (amount) => {
        this.hp = Math.min(this.store.getMaxHp(), this.hp + amount);
      },
      onBasicHitGain: (basicGain) => {
        this.resource = Math.min(this.store.getMaxResource(), this.resource + basicGain);
        this.ultCharge = Math.min(100, this.ultCharge + 12);
      },
      isTargetLocked: (id) => this.targetLock.has(id),
      clearTargetLock: () => this.clearTargetLock(),
      clearJobIfTarget: (wolf) => {
        if (this.job === wolf) {
          this.job = null;
          this.goal = null;
          this.marker.visible = false;
        }
      },
      insideIsland: (x, z, margin) => this.insideIsland(x, z, margin),
      isSand: (x, z) => this.isSand(x, z),
      emitHud: () => this.emitHud(),
    };
  }

  private renderFrame(t: number, ctx: IslandRenderContext): void {
    if (this.disposed) return;
    const dt = Math.min(50, this.lastFrame ? t - this.lastFrame : 16);
    this.lastFrame = t;
    this.clock += dt;

    if (this.busy > 0) this.busy -= dt;

    // Resource regen (Mana) or out-of-combat decay (Aura after 10s)
    const resKind = this.store.getResourceKind();
    const maxRes = this.store.getMaxResource();
    if (resKind === 'mana') {
      this.resource = Math.min(maxRes, this.resource + (dt / 1000) * 5.5);
    } else if (this.clock - this.lastCombatAt > 10000 && this.resource > 0) {
      this.resource = Math.max(0, this.resource - (dt / 1000) * 4.5);
    }

    // Cooldowns
    (Object.keys(this.skillCooldowns) as ActiveSkillId[]).forEach((k) => {
      const val = this.skillCooldowns[k] || 0;
      if (val > 0) {
        this.skillCooldowns[k] = Math.max(0, val - dt);
      }
    });

    const manualWalking = this.stepMovement(dt);
    this.stepAutoGather();
    const goalWalking = this.stepGoalMovement(dt);
    const walking = manualWalking || goalWalking;

    this.stepGatherHit(ctx.chipGeo, ctx.chipMats);
    this.stepFarmAndWell(t, dt, ctx);
    this.stepNodesRegrowth(dt);
    this.stepCombatEntities(t, dt);
    this.stepEnemies(t, dt);
    this.stepHeroAndVfx(t, dt, walking);
    this.stepTreesAndChips(t, dt);
    this.stepEnvironmentAndMinimap(t, dt, ctx);
    this.stepCameraAndRender(t, dt, ctx.sun);
  }

  private stepMovement(dt: number): boolean {
    if (this.currentModal || this.dead) return false;
    const hero = this.hero;

    let kx = this.joyX + this.joyY;
    let kz = -this.joyX + this.joyY;
    let joyMag = Math.hypot(this.joyX, this.joyY);

    let keyX = 0;
    let keyZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
      keyX -= 1;
      keyZ -= 1;
    }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
      keyX += 1;
      keyZ += 1;
    }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      keyX -= 1;
      keyZ += 1;
    }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      keyX += 1;
      keyZ -= 1;
    }
    if (keyX !== 0 || keyZ !== 0) {
      const kl = Math.hypot(keyX, keyZ);
      kx = keyX / kl;
      kz = keyZ / kl;
      joyMag = 1;
    } else if (joyMag > 0.08) {
      const kl = Math.hypot(kx, kz) || 1;
      kx /= kl;
      kz /= kl;
    } else {
      return false;
    }

    if (joyMag <= 0.08) return false;

    this.goal = null;
    this.job = null;
    this.autoMode = false;
    this.marker.visible = false;
    if (this.busy > 0) return false;

    const crouchMult = this.crouching ? 0.45 : 1;
    const step =
      dt *
      0.0055 *
      this.getEffectiveSpeedMultiplier() *
      crouchMult *
      Math.min(1, joyMag);
    const dxStep = kx * step;
    const dzStep = kz * step;
    this.facing = Math.atan2(kx, kz);

    const isWalkable = (x: number, z: number) =>
      this.indoors
        ? Math.abs(x - ROOM.x) < 4.7 && Math.abs(z - ROOM.z) < 3.75
        : this.insideIsland(x, z, 0.8);

    const resolveSolids = (x: number, z: number): [number, number] => {
      let rx = x;
      let rz = z;
      for (let pass = 0; pass < 2; pass++) {
        for (const s of this.solids) {
          if (s.down) continue;
          const ox = rx - s.x;
          const oz = rz - s.z;
          const o = Math.hypot(ox, oz);
          const min = s.r + 0.4;
          if (o < min && o > 0.001) {
            rx = s.x + (ox / o) * min;
            rz = s.z + (oz / o) * min;
          }
        }
      }
      return [rx, rz];
    };

    const prevX = hero.position.x;
    const prevZ = hero.position.z;
    const [candX, candZ] = resolveSolids(prevX + dxStep, prevZ + dzStep);
    if (isWalkable(candX, candZ)) {
      hero.position.x = candX;
      hero.position.z = candZ;
    } else {
      const [slideXx, slideXz] = resolveSolids(prevX + dxStep, prevZ);
      const [slideZx, slideZz] = resolveSolids(prevX, prevZ + dzStep);
      if (isWalkable(slideXx, slideXz)) {
        hero.position.x = slideXx;
        hero.position.z = slideXz;
      } else if (isWalkable(slideZx, slideZz)) {
        hero.position.x = slideZx;
        hero.position.z = slideZz;
      }
    }
    const moved = Math.hypot(hero.position.x - prevX, hero.position.z - prevZ);
    return moved > dt * 0.0005;
  }

  private stepAutoGather(): void {
    if (
      !this.autoMode ||
      this.currentModal ||
      this.dead ||
      this.indoors ||
      this.job ||
      this.goal ||
      this.busy > 0
    ) {
      return;
    }
    const hero = this.hero;
    const threat = this.wolves.find(
      (w) =>
        !w.dead &&
        w.angry &&
        Math.hypot(w.m.position.x - hero.position.x, w.m.position.z - hero.position.z) < 7
    );
    if (threat) {
      this.job = threat;
      this.goal = { x: threat.m.position.x, z: threat.m.position.z };
      return;
    }

    let best: TreeObj | NodeObj | null = null;
    let bd = 28;
    for (const trObj of this.trees) {
      if (trObj.down || !this.canChopTree(trObj.type)) continue;
      const d = Math.hypot(trObj.x - hero.position.x, trObj.z - hero.position.z);
      if (d < bd) {
        bd = d;
        best = trObj;
      }
    }
    for (const nd of this.nodes) {
      if (nd.down) continue;
      const d = Math.hypot(nd.x - hero.position.x, nd.z - hero.position.z);
      if (d < bd) {
        bd = d;
        best = nd;
      }
    }
    if (best) {
      this.job = best;
      this.goal = { x: best.x, z: best.z };
      this.marker.position.set(best.x, 0.05, best.z);
      this.marker.visible = true;
    } else {
      this.autoMode = false;
      this.hintText = tr(
        this.store.state.settings?.language,
        'لا توجد موارد قريبة للجمع التلقائي',
        'No nearby resources for Auto mode'
      );
    }
  }

  private stepGoalMovement(dt: number): boolean {
    const hero = this.hero;
    const foe = this.job && 'home' in this.job ? (this.job as WolfEntity) : null;
    if (foe && this.goal) {
      this.goal.x = foe.m.position.x;
      this.goal.z = foe.m.position.z;
      this.marker.position.set(this.goal.x, 0.05, this.goal.z);
    }

    if (!this.goal || this.busy > 0 || this.dead) return false;

    const dx = this.goal.x - hero.position.x;
    const dz = this.goal.z - hero.position.z;
    const d = Math.hypot(dx, dz);
    const useJob = this.job && 'use' in this.job ? this.job.use : null;
    const treeOrNode =
      this.job && !foe && !useJob ? (this.job as TreeObj | NodeObj) : null;
    const activeWeapon = WEAPONS[this.store.state.weaponType] || WEAPONS.sword;
    const reach = foe
      ? Math.max(1.8, activeWeapon.range - 0.4)
      : useJob
        ? useJob.reach
        : treeOrNode
          ? 'kind' in treeOrNode
            ? treeOrNode.kind === 'herb'
              ? 0.9
              : treeOrNode.r + 0.75
            : 1.45
          : 0.15;

    if (d > 0.01) this.facing = Math.atan2(dx, dz);
    if (d > reach) {
      const step = Math.min(
        d - reach + 0.01,
        dt * 0.0055 * this.getEffectiveSpeedMultiplier()
      );
      let x = hero.position.x + (dx / d) * step;
      let z = hero.position.z + (dz / d) * step;
      for (const s of this.solids) {
        if (s.down) continue;
        const ox = x - s.x;
        const oz = z - s.z;
        const o = Math.hypot(ox, oz);
        const min = s.r + 0.4;
        if (o < min && o > 0.001) {
          x = s.x + (ox / o) * min;
          z = s.z + (oz / o) * min;
        }
      }
      if (
        this.indoors
          ? Math.abs(x - ROOM.x) < 4.7 && Math.abs(z - ROOM.z) < 3.75
          : this.insideIsland(x, z, 0.8)
      ) {
        const moved = Math.hypot(x - hero.position.x, z - hero.position.z);
        hero.position.x = x;
        hero.position.z = z;
        if (moved < step * 0.3 && !this.pointerController?.isHolding()) {
          this.goal = null;
          this.marker.visible = false;
        }
        return moved > dt * 0.001;
      }
      this.goal = null;
      this.marker.visible = false;
      return false;
    }

    if (foe) {
      this.triggerBasicAttack(foe);
    } else if (useJob) {
      this.job = null;
      this.goal = null;
      this.marker.visible = false;
      useJob.act();
    } else if (treeOrNode) {
      if (treeOrNode.down) {
        this.job = null;
        this.goal = null;
        this.marker.visible = false;
      } else if (!('kind' in treeOrNode) && !this.canChopTree(treeOrNode.type)) {
        this.job = null;
        this.goal = null;
        this.marker.visible = false;
        this.hintText = this.treeLockMessage(treeOrNode.type);
        this.emitHud();
      } else {
        const act =
          'kind' in treeOrNode
            ? treeOrNode.kind === 'ore'
              ? 'mine'
              : 'pick'
            : 'chop';
        const time = { chop: 720, mine: 820, pick: 920 }[act];
        hero.userData.cancel();
        hero.userData.attack(act);
        this.casting = null;
        this.busy = time;
        this.hitAt = this.clock + time * (act === 'pick' ? 0.65 : 0.55);
        treeOrNode.pending = true;
      }
    } else {
      this.goal = null;
      this.marker.visible = false;
    }
    return false;
  }

  private stepGatherHit(
    chipGeo: THREE.BufferGeometry,
    chipMats: Record<string, THREE.MeshStandardMaterial>
  ): void {
    const activeGather =
      this.job && !('home' in this.job) && !('use' in this.job)
        ? (this.job as TreeObj | NodeObj)
        : null;
    if (!activeGather || !activeGather.pending || this.clock < this.hitAt) return;

    const rand = this.rand;
    activeGather.pending = false;
    activeGather.hp--;
    activeGather.shake = 250;
    playSfx('gather', this.store.state.settings?.soundEnabled ?? true);
    const kindKey = 'kind' in activeGather ? activeGather.kind : 'tree';
    const mat = chipMats[kindKey];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(chipGeo, mat);
      m.position.set(activeGather.x, kindKey === 'herb' ? 0.4 : 1, activeGather.z);
      this.scene.add(m);
      this.chips.push({
        id: makeId('chip'),
        m,
        v: new THREE.Vector3(rand() - 0.5, rand(), rand() - 0.5).multiplyScalar(0.008),
        life: 600,
      });
    }
    if (activeGather.hp <= 0) {
      activeGather.down = 1;
      if (!('kind' in activeGather)) {
        const def = TREE_TYPES[activeGather.type];
        const bonus = this.store.getCraftBonusYield('woodcutting');
        const n =
          def.minYield + ((rand() * (def.maxYield - def.minYield + 1)) | 0) + bonus;
        this.store.gainItem(def.woodItem, n);
        this.store.recordEvent('gather', def.woodItem, n);
        const lvlMsg = this.store.gainCraftXp('woodcutting', def.xp);
        const lang = this.store.state.settings?.language;
        const treeName = lang === 'en' ? def.nameEn : def.nameAr;
        const woodName = tItem(lang, def.woodItem);
        this.hintText = lvlMsg
          ? `+${n} ${woodName} (${treeName}) · ${lvlMsg}`
          : `+${n} ${woodName} (${treeName})`;
      } else {
        const craftKey = activeGather.res === 'herb' ? 'herbalism' : 'mining';
        const bonus = this.store.getCraftBonusYield(craftKey);
        const n =
          (activeGather.res === 'herb'
            ? 1 + ((rand() * 2) | 0)
            : 2 + ((rand() * 3) | 0)) + bonus;
        this.store.gainItem(activeGather.res as ItemId, n);
        this.store.recordEvent('gather', activeGather.res, n);
        const lvlMsg = this.store.gainCraftXp(
          craftKey,
          activeGather.res === 'herb' ? 14 : 16
        );
        const gatherLang = this.store.state.settings?.language;
        const gatherName = tItem(gatherLang, activeGather.res as ItemId);
        this.hintText = lvlMsg ? `+${n} ${gatherName} · ${lvlMsg}` : `+${n} ${gatherName}`;
        this.job = null;
        this.goal = null;
        this.marker.visible = false;
      }
      this.emitHud();
    }
  }

  private stepFarmAndWell(t: number, dt: number, ctx: IslandRenderContext): void {
    ctx.wind.value = t * 0.0018;
    const now = Date.now();
    const sec = Math.max(0, (now - this.wallTime) / 1000);
    this.wallTime = now;
    this.store.advanceFarmTime(sec * (this.fastMode ? 20 : 1));
    this.store.state.t = now;
    this.saveTimer += dt;
    if (this.saveTimer > 3000) {
      this.saveTimer = 0;
      this.store.save();
    }

    const heroPos = this.hero.position;
    if (
      ctx.hasFarmAndChest &&
      ctx.WELL &&
      ctx.ripple &&
      ctx.ring &&
      ctx.bucket &&
      ctx.rope
    ) {
      const nearWell =
        !this.indoors &&
        Math.hypot(heroPos.x - ctx.WELL.x, heroPos.z - ctx.WELL.z) < 26;
      const level = 0.14 + (this.store.state.well / 30) * 0.74;
      this.wellDrawnLevel += (level - this.wellDrawnLevel) * Math.min(1, dt * 0.004);
      this.wellSplash = Math.max(0, this.wellSplash - dt);
      if (nearWell || this.wellSplash > 0 || this.wellDraw > 0) {
        ctx.ripple.position.y = this.wellDrawnLevel;
        const rp = ctx.ripple.geometry.attributes.position;
        const amp = 0.022 + (this.wellSplash / 1600) * 0.075;
        for (let i = 0; i < rp.count; i++) {
          const x = rp.getX(i);
          const z = rp.getZ(i);
          const d = Math.hypot(x, z);
          rp.setY(
            i,
            (Math.sin(d * 11 - t * 0.006) + Math.sin(x * 6 + t * 0.003) * 0.6) *
              amp *
              Math.max(0, 1 - d * 0.8)
          );
        }
        rp.needsUpdate = true;
        ctx.ripple.geometry.computeVertexNormals();
        const u = (t * 0.0006) % 1;
        ctx.ring.position.set(ctx.WELL.x, this.wellDrawnLevel + 0.035, ctx.WELL.z);
        ctx.ring.scale.setScalar(0.15 + u * 0.9);
        (ctx.ring.material as THREE.MeshBasicMaterial).opacity =
          this.store.state.well >= 1 ? 0.55 * (1 - u) : 0;

        this.wellDraw = Math.max(0, this.wellDraw - dt);
        const k = this.wellDraw > 0 ? Math.sin((1 - this.wellDraw / 1400) * Math.PI) : 0;
        ctx.bucket.position.y = 2.05 + (this.wellDrawnLevel - 2.05) * k;
        const len = Math.max(0.05, 2.55 - ctx.bucket.position.y - 0.19);
        ctx.rope.scale.y = len;
        ctx.rope.position.set(ctx.WELL.x, 2.55 - len / 2, ctx.WELL.z);
      } else {
        this.wellDraw = Math.max(0, this.wellDraw - dt);
      }

      const nearFarm =
        !this.indoors &&
        Math.hypot(heroPos.x - FARM.x, heroPos.z - FARM.z) < 34;
      if (
        nearFarm &&
        ctx.soilLocked &&
        ctx.soilWet &&
        ctx.soilDry &&
        ctx.young &&
        ctx.ripe &&
        ctx.ripeMark &&
        ctx.dropMark
      ) {
        for (const p of ctx.plots) {
          const s = this.store.state.plots[p.i];
          const locked = p.i >= this.store.state.open;
          const full = ctx.isRipe(s);
          const f = s.c ? s.g / (CROPS[s.c].min * 60) : 0;
          const mat = locked ? ctx.soilLocked : s.c && s.w ? ctx.soilWet : ctx.soilDry;
          if (p.soil.material !== mat) {
            p.soil.material = mat;
            p.soil.children.forEach((c) => {
              (c as THREE.Mesh).material = mat;
            });
          }
          p.soil.children.forEach((c) => {
            c.visible = !locked;
          });
          p.plants.forEach((m, n) => {
            m.visible = Boolean(s.c);
            if (!s.c) return;
            const big = f >= 0.55;
            if (m.geometry !== (big ? ctx.ripe![s.c] : ctx.young![s.c])) {
              m.geometry = big ? ctx.ripe![s.c] : ctx.young![s.c];
            }
            m.scale.setScalar(
              full ? 1.05 : big ? 0.6 + (f - 0.55) * 0.6 : 0.45 + f * 0.9
            );
            m.rotation.z = Math.sin(t * 0.0018 + p.x + n) * 0.05;
          });
          p.mark.visible = !locked && Boolean(s.c) && (full || !s.w);
          if (p.mark.visible) {
            const markMat = full ? ctx.ripeMark : ctx.dropMark;
            if (p.mark.material !== markMat) p.mark.material = markMat;
            p.mark.position.set(p.x, 1.5 + Math.sin(t * 0.004 + p.i) * 0.12, p.z);
            p.mark.rotation.y = t * 0.003;
          }
        }
      }
      if (this.indoors && ctx.ovenLight) {
        ctx.ovenLight.intensity = 1.4 + Math.sin(t * 0.017) * 0.3;
      }
    }

    this.currentUsable = null;
    let best = 1e9;
    for (const uItem of this.uses) {
      if (uItem.indoor !== this.indoors) continue;
      const d = Math.hypot(uItem.x - heroPos.x, uItem.z - heroPos.z);
      if (d <= uItem.reach + 0.15 && d < best) {
        best = d;
        this.currentUsable = uItem;
      }
    }
    if (this.store.state.buff && this.store.state.buff < now) {
      this.store.state.buff = 0;
      this.hp = Math.min(this.hp, this.store.getMaxHp());
    }
  }

  private stepNodesRegrowth(dt: number): void {
    const heroPos = this.hero.position;
    for (const n of this.nodes) {
      if (n.down) {
        n.down += dt;
        if (n.kind === 'ore') {
          n.m.scale.set(n.s * 0.7, n.s * 0.18, n.s * 0.7);
        } else {
          n.m.visible = false;
        }
        if (n.down > 35000 && Math.hypot(n.x - heroPos.x, n.z - heroPos.z) > 3) {
          n.down = 0;
          n.hp = n.kind === 'ore' ? 4 : 1;
          n.m.visible = true;
          n.m.scale.setScalar(n.s);
        }
      } else if (n.shake > 0) {
        n.shake -= dt;
        n.m.position.x =
          n.x + Math.sin(n.shake * 0.09) * 0.06 * Math.max(0, n.shake / 250);
      }
    }
  }

  private stepCombatEntities(t: number, dt: number): void {
    for (let i = this.hits.length - 1; i >= 0; i--) {
      if (this.clock >= this.hits[i].at) {
        const h = this.hits.splice(i, 1)[0];
        if (!this.dead) executePendingStrike(this.combatContext, h);
      }
    }

    const atkMult =
      this.bloodRageUntil > this.clock
        ? 1.35
        : this.warcryUntil > this.clock
          ? 1.25
          : 1;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, 1.15, p.z);
      if (p.kind === 'fireball' || p.kind === 'arcane_bolt' || p.kind === 'staff_bolt') {
        p.mesh.rotation.x += dt * 0.01;
        p.mesh.rotation.y += dt * 0.012;
      }
      p.trailTimer = (p.trailTimer || 0) + dt;
      if (p.trailTimer >= 36) {
        p.trailTimer = 0;
        const trailCol =
          p.kind === 'fireball'
            ? 0xff7c29
            : p.kind === 'pierce_arrow'
              ? 0xffd45e
              : p.kind === 'slow_arrow'
                ? 0x63cf77
                : p.kind === 'bone_spear'
                  ? 0x9cf0d1
                  : p.kind === 'throwing_dagger'
                    ? 0xb788ff
                    : p.kind === 'arcane_bolt' || p.kind === 'staff_bolt'
                      ? 0x56ccf2
                      : 0xffe8c2;
        this.vfx.spawnProjectileTrail(
          p.x,
          1.15,
          p.z,
          trailCol,
          p.kind === 'fireball' ? 1.15 : 0.72
        );
      }

      let remove = p.life <= 0;
      for (const o of this.wolves) {
        if (o.dead || p.hitWolves.has(o)) continue;
        if (Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < p.radius + 0.45) {
          p.hitWolves.add(o);
          const finalDmg = Math.round((p.dmg + this.store.getAttackBonus()) * atkMult);
          if (p.aoeRadius > 0) {
            const aoeColor = p.kind === 'fireball' ? 0xff6a1f : 0x43b9f5;
            for (const nearW of this.wolves) {
              if (
                !nearW.dead &&
                Math.hypot(nearW.m.position.x - p.x, nearW.m.position.z - p.z) <=
                  p.aoeRadius
              ) {
                applyDamageToEnemy(this.combatContext, nearW, finalDmg, {
                  slowMs: p.slowMs,
                  vfxColor: aoeColor,
                  heavy: true,
                  knockback: 0.45,
                });
              }
            }
            this.vfx.spawnShockwave(p.x, p.z, aoeColor, {
              y: 0.25,
              startScale: 0.4,
              endScale: p.aoeRadius * 1.15,
              duration: 380,
              opacity: 0.95,
              thin: true,
            });
            this.vfx.spawnSparks(p.x, 1.0, p.z, aoeColor, 14, {
              speed: 0.011,
              upBias: 0.006,
              scale: 1.3,
            });
            this.impactShake = Math.max(this.impactShake, 3.8);
            remove = true;
            break;
          } else {
            const hitCol =
              p.kind === 'pierce_arrow'
                ? 0xffd45e
                : p.kind === 'slow_arrow'
                  ? 0x63cf77
                  : p.kind === 'bone_spear'
                    ? 0x9cf0d1
                    : p.kind === 'throwing_dagger'
                      ? 0xb788ff
                      : p.kind === 'staff_bolt'
                        ? 0x43b9f5
                        : 0xffe4b8;
            applyDamageToEnemy(this.combatContext, o, finalDmg, {
              isBasic: p.isBasic,
              slowMs: p.slowMs,
              vfxColor: hitCol,
              heavy: p.pierce,
              knockback: p.pierce ? 0.4 : 0.22,
            });
            if (!p.pierce) {
              remove = true;
              break;
            }
          }
        }
      }
      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.skyStrikes.length - 1; i >= 0; i--) {
      const s = this.skyStrikes[i];
      s.delay -= dt;
      const frac = Math.max(0, s.delay / Math.max(1, s.totalDelay));
      s.mesh.position.y = 0.5 + frac * 13.5;
      s.ring.scale.setScalar(0.6 + (1 - frac) * 0.4);
      if (s.delay <= 0) {
        const isMeteor = s.radius > 3;
        const skyCol = isMeteor ? 0xff6a1f : 0x63cf77;
        const finalDmg = Math.round((s.dmg + this.store.getAttackBonus()) * atkMult);
        for (const o of this.wolves) {
          if (
            !o.dead &&
            Math.hypot(o.m.position.x - s.tx, o.m.position.z - s.tz) <= s.radius
          ) {
            applyDamageToEnemy(this.combatContext, o, finalDmg, {
              healOnHit: s.healOnHit,
              vfxColor: skyCol,
              heavy: true,
              knockback: isMeteor ? 0.9 : 0.45,
            });
          }
        }
        this.vfx.spawnShockwave(s.tx, s.tz, skyCol, {
          y: 0.22,
          startScale: 0.4,
          endScale: s.radius * 1.2,
          duration: isMeteor ? 560 : 380,
          opacity: 0.95,
          thin: true,
        });
        if (isMeteor) {
          this.vfx.spawnAuraPillar(s.tx, s.tz, 0xff5a14, {
            scale: 1.0,
            endScale: 2.6,
            duration: 540,
            opacity: 0.72,
          });
        }
        this.vfx.spawnSparks(s.tx, 0.8, s.tz, skyCol, isMeteor ? 20 : 10, {
          speed: isMeteor ? 0.014 : 0.009,
          upBias: isMeteor ? 0.009 : 0.005,
          scale: isMeteor ? 1.55 : 1.05,
          duration: isMeteor ? 560 : 380,
        });
        this.impactShake = Math.max(this.impactShake, isMeteor ? 8.5 : 3.2);
        this.scene.remove(s.mesh);
        this.scene.remove(s.ring);
        this.skyStrikes.splice(i, 1);
      }
    }

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      trap.life -= dt;
      let triggered = trap.life <= 0;
      for (const o of this.wolves) {
        if (!o.dead && Math.hypot(o.m.position.x - trap.x, o.m.position.z - trap.z) < 1.3) {
          const finalDmg = Math.round((trap.dmg + this.store.getAttackBonus()) * atkMult);
          applyDamageToEnemy(this.combatContext, o, finalDmg, {
            stunMs: 2800,
            vfxColor: 0x63cf77,
            heavy: true,
            knockback: 0.1,
          });
          this.vfx.spawnShockwave(trap.x, trap.z, 0x63cf77, {
            y: 0.2,
            startScale: 0.4,
            endScale: 2.3,
            duration: 380,
            opacity: 0.92,
            thin: true,
          });
          this.vfx.spawnSparks(trap.x, 0.5, trap.z, 0xffd45e, 10, {
            spike: true,
            upBias: 0.008,
          });
          triggered = true;
          break;
        }
      }
      if (triggered) {
        this.scene.remove(trap.mesh);
        this.traps.splice(i, 1);
      }
    }

    for (let i = this.summons.length - 1; i >= 0; i--) {
      const sum = this.summons[i];
      sum.life -= dt;
      sum.cool -= dt;
      if (sum.life <= 0 || this.indoors) {
        this.scene.remove(sum.rig);
        this.summons.splice(i, 1);
        continue;
      }
      let targetWolf: WolfEntity | null = null;
      let bestD = 12;
      for (const o of this.wolves) {
        if (o.dead) continue;
        const dw = o.m.position.distanceTo(sum.rig.position);
        if (dw < bestD) {
          bestD = dw;
          targetWolf = o;
        }
      }
      let walkingAlly = false;
      let attackingAlly = false;
      const pos = sum.rig.position;
      if (targetWolf) {
        const dx = targetWolf.m.position.x - pos.x;
        const dz = targetWolf.m.position.z - pos.z;
        const dist = Math.hypot(dx, dz);
        sum.rig.rotation.y = Math.atan2(dx, dz);
        if (dist > 1.35) {
          const sp = (sum.kind === 'wolf' ? 0.0052 : 0.004) * dt;
          pos.x += (dx / dist) * sp;
          pos.z += (dz / dist) * sp;
          walkingAlly = true;
        } else if (sum.cool <= 0) {
          attackingAlly = true;
          sum.cool = sum.kind === 'wolf' ? 1100 : 1400;
          applyDamageToEnemy(
            this.combatContext,
            targetWolf,
            sum.dmg + Math.floor(this.store.getAttackBonus() * 0.4),
            {
              vfxColor: sum.kind === 'wolf' ? 0x63cf77 : 0x3ce0a3,
              knockback: 0.2,
              source: 'ally',
            }
          );
        }
      } else {
        const angle = i * 2.1 + 1.2;
        const followX = this.hero.position.x + Math.sin(angle) * 1.9;
        const followZ = this.hero.position.z + Math.cos(angle) * 1.9;
        const dx = followX - pos.x;
        const dz = followZ - pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          sum.rig.rotation.y = Math.atan2(dx, dz);
          const sp = 0.0046 * dt;
          pos.x += (dx / dist) * Math.min(sp, dist);
          pos.z += (dz / dist) * Math.min(sp, dist);
          walkingAlly = true;
        }
      }
      sum.rig.userData.update(t, walkingAlly, attackingAlly);
    }
  }

  private stepEnemies(t: number, dt: number): void {
    const hero = this.hero;
    const rand = this.rand;
    const safe = this.isSand(hero.position.x, hero.position.z);
    const isStealthed = this.clock < this.stealthUntil;
    const curLang = this.store.state.settings?.language;

    for (const o of this.wolves) {
      const stat = ENEMY_STATS[o.kind];
      const w = o.m.position;
      if (o.dead) {
        o.dead += dt;
        o.m.rotation.z = Math.min(1, o.dead / 500) * 1.5;
        if (o.dead > 2500) o.m.visible = false;
        o.plate.sprite.visible = false;
        if (
          o.dead > stat.respawnMs &&
          Math.hypot(o.home.x - hero.position.x, o.home.z - hero.position.z) > 9
        ) {
          o.dead = 0;
          o.hp = o.maxHp;
          o.bossPhase = 2;
          o.angry = false;
          o.slowUntil = 0;
          o.stunUntil = 0;
          o.m.visible = true;
          o.m.rotation.z = 0;
          w.set(o.home.x, 0, o.home.z);
        }
        if (o.lastEmissiveHex !== 0) {
          o.lastEmissiveHex = 0;
          o.mats.forEach((m) => m.emissive.setHex(0));
        }
        continue;
      }

      const dx = hero.position.x - w.x;
      const dz = hero.position.z - w.z;
      const d = Math.hypot(dx, dz);
      const leash = Math.hypot(w.x - o.home.x, w.z - o.home.z);
      const detectRadius = this.crouching
        ? stat.aggroRadius * 0.2
        : stat.aggroRadius;
      if (!stat.passive && !this.dead && !safe && !isStealthed && d < detectRadius) {
        o.angry = true;
      }
      if (this.dead || safe || isStealthed || leash > 15 || d > 13) {
        o.angry = false;
      }
      o.cool -= dt;
      o.wait -= dt;

      let to: { x: number; z: number } | null = null;
      let speed = 0;
      let run = false;
      const stunned = this.clock < o.stunUntil;
      const slowed = this.clock < o.slowUntil;

      if (stunned) {
        o.hitIn = -1;
      } else if (o.hitIn > 0) {
        o.hitIn -= dt;
        if (o.hitIn <= 0 && d < stat.reach + 0.7 && !this.dead) {
          const shielded = this.clock < this.shieldUntil;
          const shieldMult = shielded ? 1 - this.shieldReduction : 1;
          const defMult = 1 - this.store.getDamageReduction();
          const baseTaken = Math.max(1, Math.round(o.dmg * shieldMult * defMult));
          let taken = baseTaken;
          let thornsDamage = 0;
          let bastionProcced = false;
          if (this.store.state.playerClass === 'knight') {
            const maxHp = this.store.getMaxHp();
            const knightRes = resolveKnightIncomingHit({
              baseTakenDamage: baseTaken,
              hitCount: this.knightHitCounter,
              maxHp,
            });
            this.knightHitCounter = knightRes.nextHitCount;
            taken = knightRes.finalDamage;
            thornsDamage = knightRes.thornsDamage;
            bastionProcced = knightRes.bastionTriggered;
            if (knightRes.bastionTriggered) {
              this.bastionFlashUntil = this.clock + 1600;
              this.hp = Math.min(maxHp, this.hp + knightRes.healAmount);
              this.resource = Math.min(
                this.store.getMaxResource(),
                this.resource + knightRes.auraGain
              );
              this.vfx.spawnShockwave(hero.position.x, hero.position.z, 0xffd45e, {
                y: 0.85,
                startScale: 0.45,
                endScale: 2.2,
                duration: 360,
                opacity: 0.92,
                thin: true,
              });
              this.vfx.spawnFloatingTextAt(
                hero.position.x,
                2.85,
                hero.position.z,
                tr(
                  curLang,
                  `درع الصمود! +${knightRes.healAmount}`,
                  `Iron Bastion! +${knightRes.healAmount}`
                ),
                '#ffd45e',
                1.05
              );
            }
          }
          this.hp -= taken;
          this.hurt = 350;
          this.lastCombatAt = this.clock;
          playSfx('hurt', this.store.state.settings?.soundEnabled ?? true);
          if (o.kind === 'golem' || o.kind === 'boss_golem') {
            this.vfx.spawnShockwave(w.x, w.z, 0xff6a1f, {
              y: 0.16,
              startScale: 0.4,
              endScale: o.kind === 'boss_golem' ? 3.5 : 2.5,
              duration: 380,
              opacity: 0.88,
              thin: true,
            });
            this.impactShake = Math.max(
              this.impactShake,
              o.kind === 'boss_golem' ? 5.5 : 4.2
            );
          }
          if (shielded || bastionProcced) {
            this.vfx.spawnShockwave(
              hero.position.x,
              hero.position.z,
              bastionProcced ? 0xffd45e : 0x56ccf2,
              {
                y: 0.9,
                startScale: 0.45,
                endScale: 1.7,
                duration: 280,
                opacity: 0.9,
                thin: true,
              }
            );
            this.vfx.spawnFloatingTextAt(
              hero.position.x,
              2.5,
              hero.position.z,
              `${tr(curLang, 'صد', 'Block')} -${taken}`,
              bastionProcced ? '#ffd45e' : '#6bd6ff',
              0.95
            );
            this.impactShake = Math.max(this.impactShake, 1.5);
          } else {
            this.vfx.spawnHitImpact(hero.position.x, hero.position.z, 0xff4238, {});
            this.vfx.spawnFloatingTextAt(
              hero.position.x,
              2.5,
              hero.position.z,
              `-${taken}`,
              '#ff5a4f',
              1.05
            );
            this.impactShake = Math.max(this.impactShake, 3.2);
          }
          if (thornsDamage > 0 && !o.dead) {
            applyPassiveReflectDamage(this.combatContext, o, thornsDamage);
          }
        }
      } else if (
        stat.passive &&
        (o.angry || (!this.crouching && !isStealthed && d < 3.0))
      ) {
        const fd = d || 1;
        to = {
          x: w.x - (dx / fd) * 6,
          z: w.z - (dz / fd) * 6,
        };
        speed = slowed ? stat.speed * 0.55 : stat.speed;
        run = !slowed;
      } else if (o.angry) {
        o.lastCombatAt = this.clock;
        if (d > stat.reach) {
          to = hero.position;
          speed = slowed ? stat.speed * 0.5 : stat.speed;
          run = !slowed;
        } else if (o.cool <= 0) {
          const leap = rand() < 0.35;
          o.m.userData.attack(leap ? 'pounce' : 'bite');
          o.hitIn = leap ? 700 : 380;
          o.dmg = leap ? o.heavyDmg : o.baseDmg;
          o.cool = leap ? 2400 : 1650;
        }
        o.m.rotation.y = Math.atan2(dx, dz);
      } else {
        if (o.hp < o.maxHp && this.clock - o.lastCombatAt >= 6000) {
          o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.02 * (dt / 1000));
          if (o.kind === 'boss_golem') {
            o.bossPhase = o.hp > (o.maxHp * 2) / 3 ? 2 : o.hp > o.maxHp / 3 ? 1 : 0;
          }
        }
        if (leash > 3.5) {
          to = o.home;
          speed = 0.0022;
        } else if (o.wait <= 0) {
          o.wander = {
            x: o.home.x + (rand() - 0.5) * 5,
            z: o.home.z + (rand() - 0.5) * 5,
          };
          o.wait = 3000 + rand() * 4000;
        }
        if (!to && o.wander) {
          to = o.wander;
          speed = 0.0013;
        }
      }

      let wolfWalk = false;
      if (to && !stunned) {
        const mx = to.x - w.x;
        const mz = to.z - w.z;
        const md = Math.hypot(mx, mz);
        if (md > 0.2) {
          let x = w.x + (mx / md) * speed * dt;
          let z = w.z + (mz / md) * speed * dt;
          for (const q of this.solids) {
            if (q.down) continue;
            const ox = x - q.x;
            const oz = z - q.z;
            const l = Math.hypot(ox, oz);
            const min = q.r + 0.45;
            if (l < min && l > 0.001) {
              x = q.x + (ox / l) * min;
              z = q.z + (oz / l) * min;
            }
          }
          if (this.insideIsland(x, z, 1) && !this.isSand(x, z)) {
            w.x = x;
            w.z = z;
            wolfWalk = !run;
          } else {
            run = false;
          }
          o.m.rotation.y = Math.atan2(mx, mz);
        } else {
          o.wander = null;
        }
      }
      if (!this.indoors && (d < 28 || o.angry)) {
        o.m.userData.update(t, wolfWalk, false, run && Boolean(to));
      }
      o.flash -= dt;
      const nextEmissiveHex =
        o.flash > 0 ? 0x882018 : stunned ? 0x6b5610 : slowed ? 0x164258 : 0;
      if (o.lastEmissiveHex !== nextEmissiveHex) {
        o.lastEmissiveHex = nextEmissiveHex;
        o.mats.forEach((m) => m.emissive.setHex(nextEmissiveHex));
      }
      const showPlate = !this.indoors && (d < 18 || o.hp < o.maxHp);
      o.plate.sprite.visible = showPlate;
      if (showPlate) {
        o.plate.sprite.position.set(w.x, stat.barY, w.z);
        o.plate.update({
          level: o.level,
          name: tr(curLang, stat.name, stat.nameEn),
          hp: o.hp,
          maxHp: o.maxHp,
          isBoss: Boolean(stat.isBoss),
          isPassive: Boolean(stat.passive),
        });
      }
    }
  }

  private stepHeroAndVfx(t: number, dt: number, walking: boolean): void {
    const hero = this.hero;
    const curLang = this.store.state.settings?.language;

    if (!this.dead) {
      const clsDef = this.store.getClassDef();
      const heroName = clsDef
        ? tClass(curLang, clsDef.id).name
        : tr(curLang, 'مغامر', 'Adventurer');
      this.heroPlate.sprite.visible = true;
      this.heroPlate.sprite.position.set(hero.position.x, 2.55, hero.position.z);
      this.heroPlate.update({
        level: this.store.state.playerLevel,
        name: heroName,
        hp: this.hp,
        maxHp: this.store.getMaxHp(),
        isHero: true,
        resource: this.resource,
        maxResource: this.store.getMaxResource(),
        isMana: this.store.getResourceKind() === 'mana',
      });
    } else {
      this.heroPlate.sprite.visible = false;
    }

    if (!this.indoors && !this.dead) {
      const vc = this.renderCtx?.volcanoCenter;
      const nearCrater = vc
        ? Math.hypot(hero.position.x - vc.x, hero.position.z - vc.z) < 14.8
        : false;
      const nearPool = this.lavaPools.some(
        (p) => Math.hypot(hero.position.x - p.x, hero.position.z - p.z) < p.r + 0.55
      );
      if (nearCrater || nearPool) {
        this.lavaBurnTimer += dt;
        if (this.lavaBurnTimer >= 750) {
          this.lavaBurnTimer = 0;
          const shielded = this.clock < this.shieldUntil;
          const shieldMult = shielded ? 1 - this.shieldReduction : 1;
          const defMult = 1 - this.store.getDamageReduction() * 0.5;
          const burnDmg = Math.max(2, Math.round(12 * shieldMult * defMult));
          this.hp -= burnDmg;
          this.hurt = 280;
          this.lastCombatAt = this.clock;
          this.vfx.spawnSparks(hero.position.x, 0.4, hero.position.z, 0xff6a1f, 7, {
            upBias: 0.007,
            scale: 0.9,
            duration: 340,
          });
          this.vfx.spawnFloatingTextAt(
            hero.position.x,
            2.4,
            hero.position.z,
            `-${burnDmg} ${tr(curLang, 'حمم!', 'Lava!')}`,
            '#ff7a29',
            1.0
          );
          this.hintText = tr(
            curLang,
            'احذر! الحمم البركانية تحرقك!',
            'Warning! Volcanic lava is burning you!'
          );
        }
      } else {
        this.lavaBurnTimer = 0;
      }
    }

    if (!this.indoors) {
      for (const npc of this.npcs) {
        if (
          Math.hypot(
            npc.rig.position.x - hero.position.x,
            npc.rig.position.z - hero.position.z
          ) < 30
        ) {
          npc.rig.userData.setIndicator(this.store.getNpcIndicator(npc.id));
          npc.rig.userData.update(t);
        }
      }
    }

    this.hurt = Math.max(0, this.hurt - dt);
    if (!this.dead && this.hp <= 0) {
      this.dead = 1;
      this.hp = 0;
      this.goal = null;
      this.job = null;
      this.clearTargetLock();
      this.hits.length = 0;
      this.marker.visible = false;
      this.hintText = getIslandDescriptor(this.islandIndex).hasFarmAndChest
        ? tr(curLang, 'سقطت. ستعود إلى البيت', 'You fell. You will return to the house.')
        : tr(curLang, 'سقطت. ستُنقَذ عند مرسى القارب', 'You fell. You will respawn at the boat pier.');
      this.emitHud();
    }
    if (this.dead) {
      this.dead += dt;
      hero.rotation.x = -Math.min(1, this.dead / 600) * 1.45;
      if (this.dead > 3000) {
        this.dead = 0;
        this.knightHitCounter = 0;
        this.bastionFlashUntil = 0;
        this.shadowRushUntil = 0;
        this.arcaneFlowCounter = 0;
        this.arcaneSurgeUntil = 0;
        this.hp = this.store.getMaxHp();
        this.resource =
          this.store.getResourceKind() === 'mana'
            ? this.store.getMaxResource()
            : 0;
        hero.rotation.x = 0;
        const desc = getIslandDescriptor(this.islandIndex);
        if (desc.hasFarmAndChest) {
          this.indoors = true;
          (this.scene.background as THREE.Color).setHex(0x17120f);
          hero.position.set(ROOM.x - 2.1, 0, ROOM.z + 1.4);
          this.facing = Math.PI / 2;
        } else {
          this.indoors = false;
          (this.scene.background as THREE.Color).setHex(desc.skyHex);
          hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
          this.facing = desc.boatDock.spawnFacing;
        }
        this.snapCam = true;
        this.emitHud();
      }
    } else {
      const maxHp = this.store.getMaxHp();
      if (this.hp < maxHp && this.clock - this.lastCombatAt >= 6000) {
        this.hp = Math.min(maxHp, this.hp + maxHp * 0.02 * (dt / 1000));
      }
    }

    const stealthed = this.clock < this.stealthUntil;
    hero.userData.setVisualBuffs({
      shielded: this.clock < this.shieldUntil,
      stealthed,
    });
    if (stealthed && this.clock >= this.nextShadowMoteAt) {
      this.vfx?.spawnShadowMotes(hero.position.x, hero.position.z);
      this.nextShadowMoteAt = this.clock + 260;
    }

    let turn = this.facing - hero.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    hero.rotation.y += turn * Math.min(1, dt * 0.015);
    hero.userData.update(t, walking, this.crouching);

    this.vfx.update(dt, hero.position);
    if (this.impactShake > 0) {
      this.impactShake = Math.max(0, this.impactShake - dt * 0.025);
    }
  }

  private stepTreesAndChips(t: number, dt: number): void {
    const heroPos = this.hero.position;
    for (const trObj of this.trees) {
      const ax = trObj.x - heroPos.x;
      const az = trObj.z - heroPos.z;
      const near = Math.abs(ax) < 26 && Math.abs(az) < 26;

      if (trObj.down) {
        trObj.down += dt;
        const fall = Math.min(1, trObj.down / 900);
        trObj.m.rotation.z = fall * fall * 1.5;
        trObj.stump.visible = true;
        trObj.m.visible = trObj.down < 2200;
        if (
          trObj.down > 25000 &&
          Math.hypot(ax, az) > 2
        ) {
          trObj.down = 0;
          trObj.hp = TREE_TYPES[trObj.type].hp;
          trObj.m.visible = true;
          trObj.m.rotation.z = 0;
          trObj.stump.visible = false;
        }
      } else if (trObj.shake > 0) {
        trObj.shake -= dt;
        trObj.m.rotation.z =
          Math.sin(trObj.shake * 0.05) * 0.06 * Math.max(0, trObj.shake / 250);
      } else if (near) {
        trObj.m.rotation.z = Math.sin(t * 0.0013 + trObj.x * 0.8 + trObj.z) * 0.014;
      }

      if (near) {
        const front = (ax + az) / 1.414;
        const side = Math.abs(ax - az) / 1.414;
        const shouldFade =
          !trObj.down && front > -0.8 && front < 6.5 && side < 2.3;
        if (shouldFade !== Boolean(trObj.faded)) {
          trObj.faded = shouldFade;
          trObj.m.material = shouldFade ? this.treeFadedMat : this.treeOpaqueMat;
        }
      } else if (trObj.faded) {
        trObj.faded = false;
        trObj.m.material = this.treeOpaqueMat;
      }
    }

    for (let i = this.chips.length - 1; i >= 0; i--) {
      const c = this.chips[i];
      c.life -= dt;
      c.v.y -= dt * 0.000018;
      c.m.position.addScaledVector(c.v, dt);
      c.m.rotation.x += dt * 0.01;
      if (c.life < 0) {
        this.scene.remove(c.m);
        this.chips.splice(i, 1);
      }
    }
  }

  private stepEnvironmentAndMinimap(
    t: number,
    dt: number,
    ctx: IslandRenderContext
  ): void {
    const hero = this.hero;
    ctx.waterTime.value = t;
    ctx.travelBoat.update(t);
    ctx.customResult?.onFrame?.(t, dt, hero.position);

    const vc = ctx.volcanoCenter;
    if (ctx.mountain && vc) {
      const nearVolcano =
        !this.indoors &&
        Math.hypot(hero.position.x - vc.x, hero.position.z - vc.z) < 42;
      if (nearVolcano) {
        ctx.mountain.hot.color.setHSL(
          0.055 + Math.sin(t * 0.003) * 0.015,
          1,
          0.52
        );
        ctx.mountain.smoke.forEach((m, i) => {
          const u = (t * 0.00009 + i / 9) % 1;
          m.position.set(
            Math.sin(i * 2.4) * 1.2 + u * 3,
            12 + u * 9,
            Math.cos(i * 2.4) * 1.2 - u * 2
          );
          m.scale.setScalar(0.7 + u * 2.2);
          (m.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - u);
        });
      }
    }

    const behind = (o: { x: number; z: number }, far: number, wide: number) => {
      const ax = hero.position.x - o.x;
      const az = hero.position.z - o.z;
      const b = -(ax + az) / 1.414;
      return b > 0 && b < far && Math.abs(ax - az) / 1.414 < wide;
    };
    if (ctx.mountain && vc) {
      ctx.mountain.mat.opacity = behind(vc, 32, 15) ? 0.3 : 1;
      ctx.mountain.hot.opacity = ctx.mountain.mat.opacity;
    }
    if (ctx.wallMat && ctx.house) {
      ctx.wallMat.opacity = behind(ctx.house, 12, 6) ? 0.3 : 1;
    }

    const desc = getIslandDescriptor(this.islandIndex);
    const zoneId = desc.zoneAt(hero.position.x, hero.position.z, this.indoors);
    const zone: RegionId =
      zoneId === 'outside' ? this.regionOf(hero.position.x, hero.position.z) : zoneId;
    if (zone !== this.lastRegion) {
      this.lastRegion = zone;
      this.store.recordEvent('visit', zone, 1);
    }

    this.minimapTimer += dt;
    if (
      this.minimapCanvas &&
      (this.minimapTimer >= 80 ||
        zone !== this.lastMinimapZone ||
        this.indoors !== this.lastMinimapIndoors)
    ) {
      this.minimapTimer = 0;
      this.lastMinimapZone = zone;
      this.lastMinimapIndoors = this.indoors;
      drawMinimapCanvas({
        canvas: this.minimapCanvas,
        baseMap: ctx.baseMap,
        toMap: ctx.toMap,
        indoors: this.indoors,
        zone,
        heroX: hero.position.x,
        heroZ: hero.position.z,
        heroRotationY: hero.rotation.y,
        roomX: ROOM.x,
        roomZ: ROOM.z,
        showNpcs: desc.hasNpcs,
        boatDock: {
          x: desc.boatDock.pierX,
          z: desc.boatDock.pierZ,
          repaired: this.store.state.boatRepaired,
        },
        getNpcIndicator: (id) => this.store.getNpcIndicator(id),
      });
    }

    if (this.marker.visible) {
      this.marker.scale.setScalar(1 + Math.sin(t * 0.008) * 0.12);
    }
  }

  private stepCameraAndRender(
    t: number,
    dt: number,
    sun: THREE.DirectionalLight
  ): void {
    const hero = this.hero;
    const cam = this.cam;
    const h = hero.position;
    const vc = this.renderCtx?.volcanoCenter;
    const near =
      this.indoors || !vc
        ? 0
        : Math.max(
            0,
            Math.min(1, (36 - Math.hypot(h.x - vc.x, h.z - vc.z)) / 14)
          );
    const viewScale = this.store.state.settings?.viewMode === 'wide' ? 0.72 : 1.0;
    const zoom = this.indoors
      ? Math.min(1, (cam.right - cam.left) / 14)
      : (1 / (1 + 0.85 * near)) * viewScale;
    if (this.snapCam || Math.abs(cam.zoom - zoom) > 0.002) {
      cam.zoom += (zoom - cam.zoom) * (this.snapCam ? 1 : 0.06);
      this.snapCam = false;
      cam.updateProjectionMatrix();
    }
    const eye = this.indoors ? { x: ROOM.x, z: ROOM.z } : h;
    const shakeAmt = hero.userData.shake * 0.02 + this.impactShake * 0.04;
    const sx = shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0;
    const sz = shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0;
    cam.position.set(eye.x + 30 + sx, 28, eye.z + 30 + sz);
    cam.lookAt(eye.x, 1, eye.z);
    sun.position.set(h.x + 8, 22, h.z - 2);
    sun.target.position.copy(h);

    this.updateTargetLock();
    this.renderer.render(this.scene, cam);
    this.benchmarkRecorder?.recordFrame(t);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 100) {
      this.hudEmitTimer = 0;
      const locked = this.getLockedTarget();
      const hasCooldowns = Object.values(this.skillCooldowns).some(
        (v) => (v || 0) > 0
      );
      const passiveHud = this.getPassiveHudFields();
      const hasTimedBuff =
        this.warcryUntil > this.clock ||
        this.bloodRageUntil > this.clock ||
        this.shieldUntil > this.clock ||
        this.stealthUntil > this.clock ||
        passiveHud.passiveBuffMs > 0;
      const interactLabel =
        this.currentUsable && !this.dead && !this.currentModal
          ? this.currentUsable.label()
          : '';
      const pollKey = `${this.islandIndex}|${this.store.state.boatRepaired ? 1 : 0}|${Math.ceil(this.hp)}|${Math.floor(this.resource)}|${Math.floor(this.ultCharge)}|${this.dead > 0 ? 1 : 0}|${Math.round(this.hurt)}|${this.lastRegion}|${this.indoors ? 1 : 0}|${this.hintText}|${interactLabel}|${this.summons.length}|${locked ? `${locked.id}:${Math.ceil(locked.hp)}` : ''}|${hasCooldowns ? Math.floor(this.clock / 100) : 0}|${hasTimedBuff ? Math.floor(this.clock / 100) : 0}|${passiveHud.passiveStacks}|${this.store.state.gold}|${this.store.state.xp}|${this.store.state.playerLevel}|${this.store.state.well}`;
      if (pollKey !== this.lastHudPollKey) {
        this.lastHudPollKey = pollKey;
        this.emitHud();
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.benchmarkRecorder?.dispose();
    this.benchmarkRecorder = undefined;
    if (this.benchmarkRunner) {
      const devWindow = window as Window & {
        __AVALLON_RUN_ISLAND_BENCHMARK__?: (options?: IslandBenchmarkOptions) => Promise<unknown>;
      };
      if (devWindow.__AVALLON_RUN_ISLAND_BENCHMARK__ === this.benchmarkRunner) {
        delete devWindow.__AVALLON_RUN_ISLAND_BENCHMARK__;
      }
      this.benchmarkRunner = undefined;
    }
    if (this.runtimeManifestExporter) {
      const devWindow = window as Window & {
        __AVALLON_EXPORT_ISLAND_MANIFEST__?: () => Promise<unknown>;
      };
      if (devWindow.__AVALLON_EXPORT_ISLAND_MANIFEST__ === this.runtimeManifestExporter) {
        delete devWindow.__AVALLON_EXPORT_ISLAND_MANIFEST__;
      }
      this.runtimeManifestExporter = undefined;
    }
    this.pointerController?.dispose();
    this.pointerController = undefined;
    this.resizeObserver?.disconnect();
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    if (this.renderer) {
      this.renderer.domElement.removeEventListener(
        'webglcontextlost',
        this.onContextLostBound
      );
      this.renderer.domElement.removeEventListener(
        'webglcontextrestored',
        this.onContextRestoredBound
      );
      this.renderer.setAnimationLoop(null);
    }
    this.clearWorldScene();
    if (this.renderer) {
      this.sharedLowMat?.dispose();
      this.treeOpaqueMat?.dispose();
      this.treeFadedMat?.dispose();
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
