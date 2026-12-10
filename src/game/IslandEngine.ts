import * as THREE from 'three';
import {
  CROPS,
  FARM,
  ROOM,
  TREE_TYPES,
  WEAPONS,
} from './data';
import type { CombatContext } from './combatSystem';
import { PASSIVE_TUNING } from '../gameplay/passives';
import { drawMinimapCanvas } from './minimapRenderer';
import {
  setupPointerPicking,
  type PointerPickController,
} from './pointerInput';
import type {
  CompanionRig,
  NpcRig,
  WarriorRig,
  WolfRig,
} from './models';
import { CombatVfxManager } from './vfx';
import type { MobaNameplate } from './nameplates';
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
} from './islandRuntimeManifest';
import { createIslandBenchmarkRecorder, type IslandBenchmarkOptions } from './islandBenchmark';
import { makeId } from './ids';
import { makeLowMat } from './sceneBuilders';
import { tClass, tItem, tNpc, tr } from './i18n';
import { buildHudSnapshot } from './hudSnapshot';
import {
  edgeRadius as edgeRadius1,
  insideBuildingAt,
  insideIslandAt as insideIslandAt1,
  isSandAt as isSandAt1,
  regionAt as regionAt1,
  zoneAt,
} from '../world/islandGeography';
import { getIslandDescriptor, getIslandDisplayName } from '../world/islandRegistry';
import type { TravelBoatVisual } from './boatMesh';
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
  HudSnapshot,
  IslandId,
  ItemId,
  ModalView,
  NpcId,
  RegionId,
  TreeTypeId,
} from './types';
import {
  TARGET_LOCK_RANGE,
  type ChipParticle,
  type HunterTrapEntity,
  type NodeObj,
  type PendingStrike,
  type ProjectileEntity,
  type SkyStrikeEntity,
  type SolidCircle,
  type SummonEntity,
  type TreeObj,
  type UsableTarget,
  type WolfEntity,
} from './engineEntities';
import { buildIslandWorldScene, type IslandRenderContext } from './worldBuilders';
import {
  executeActiveSkill,
  executeBasicAttack,
  executeUltimate,
  type SkillExecutionContext,
} from './skillExecutor';
import {
  stepCombatEntities,
  stepEnemies,
  stepNodesRegrowth,
  type EnemyAiContext,
} from './enemyAiSystem';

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
  private enemyAiContext!: EnemyAiContext;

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

  private nextShadowMoteAt = 0;

  private createSkillExecutionContext(): SkillExecutionContext {
    return {
      scene: this.scene,
      store: this.store,
      vfx: this.vfx,
      hero: this.hero,
      wolves: this.wolves,
      hits: this.hits,
      projectiles: this.projectiles,
      skyStrikes: this.skyStrikes,
      traps: this.traps,
      summons: this.summons,
      skillCooldowns: this.skillCooldowns,
      getClock: () => this.clock,
      isDead: () => Boolean(this.dead),
      isIndoors: () => this.indoors,
      getBusy: () => this.busy,
      setBusy: (v) => {
        this.busy = v;
      },
      getCasting: () => this.casting,
      setCasting: (v) => {
        this.casting = v;
      },
      getFacing: () => this.facing,
      setFacing: (v) => {
        this.facing = v;
      },
      getHp: () => this.hp,
      setHp: (v) => {
        this.hp = v;
      },
      getResource: () => this.resource,
      setResource: (v) => {
        this.resource = v;
      },
      getUltCharge: () => this.ultCharge,
      setUltCharge: (v) => {
        this.ultCharge = v;
      },
      getStealthUntil: () => this.stealthUntil,
      setStealthUntil: (v) => {
        this.stealthUntil = v;
      },
      setShield: (until, reduction) => {
        this.shieldUntil = until;
        this.shieldReduction = reduction;
      },
      getArcaneFlowCounter: () => this.arcaneFlowCounter,
      setArcaneFlowCounter: (v) => {
        this.arcaneFlowCounter = v;
      },
      setArcaneSurgeUntil: (v) => {
        this.arcaneSurgeUntil = v;
      },
      setNextShadowMoteAt: (v) => {
        this.nextShadowMoteAt = v;
      },
      setLastCombatAt: (v) => {
        this.lastCombatAt = v;
      },
      setHintText: (text) => {
        this.hintText = text;
      },
      clearGoalAndJob: () => {
        this.goal = null;
        this.job = null;
        this.marker.visible = false;
      },
      insideIsland: (x, z, margin) => this.insideIsland(x, z, margin),
      nearestWolf: (max) => this.nearestWolf(max),
      aimTarget: (max) => this.getLockedTarget() ?? this.nearestWolf(max),
      emitHud: () => this.emitHud(),
    };
  }

  public triggerBasicAttack(explicitTarget?: WolfEntity): void {
    executeBasicAttack(this.createSkillExecutionContext(), explicitTarget);
  }

  public triggerSkill(skillId: ActiveSkillId): void {
    executeActiveSkill(this.createSkillExecutionContext(), skillId);
  }

  public triggerUltimate(): void {
    executeUltimate(this.createSkillExecutionContext());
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
  private sharedLowMat!: THREE.MeshStandardMaterial;
  private treeOpaqueMat!: THREE.MeshStandardMaterial;
  private treeFadedMat!: THREE.MeshStandardMaterial;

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

  private buildIslandWorld(spawnAtDock: boolean): IslandRenderContext {
    const desc = getIslandDescriptor(this.islandIndex);
    const scene = this.scene;
    const renderCtx = buildIslandWorldScene(
      {
        scene,
        store: this.store,
        isSoftwareGl: this.isSoftwareGl,
        sharedLowMat: this.sharedLowMat,
        treeOpaqueMat: this.treeOpaqueMat,
        trees: this.trees,
        nodes: this.nodes,
        solids: this.solids,
        uses: this.uses,
        usables: this.usables,
        wolves: this.wolves,
        npcs: this.npcs,
        chips: this.chips,
        lavaPools: this.lavaPools,
        edge: (a) => this.edge(a),
        insideIsland: (x, z, margin) => this.insideIsland(x, z, margin),
        isSand: (x, z) => this.isSand(x, z),
        regionOf: (x, z) => this.regionOf(x, z),
        setRand: (rand) => {
          this.rand = rand;
        },
        setVfx: (vfx) => {
          this.vfx = vfx;
        },
        setHeroObjects: (hero, plate, marker) => {
          this.hero = hero;
          this.heroPlate = plate;
          this.marker = marker;
        },
        setFacing: (angle) => {
          this.facing = angle;
        },
        syncHeroSkin: (force) => this.syncHeroSkin(force),
        refreshClassAccent: () => this.refreshClassAccent(),
        setActiveTravelBoat: (boat) => {
          this.activeTravelBoat = boat;
        },
        setSpawnBurstFn: (fn) => {
          this.spawnBurstFn = fn;
        },
        setFetchWaterFn: (fn) => {
          this.fetchWaterFn = fn;
        },
        isWellBusy: () => this.wellDraw > 0,
        startWellDraw: () => {
          this.wellDraw = 1400;
        },
        openModal: (modal) => this.openModal(modal),
        travel: (toIn) => this.travel(toIn),
      },
      desc,
      spawnAtDock
    );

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
    this.enemyAiContext = this.createEnemyAiContext();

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

    this.sharedLowMat = makeLowMat();
    this.treeOpaqueMat = makeLowMat();
    this.treeFadedMat = makeLowMat();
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

  private createEnemyAiContext(): EnemyAiContext {
    return {
      scene: this.scene,
      store: this.store,
      vfx: this.vfx,
      combatContext: this.combatContext,
      rand: this.rand,
      hero: this.hero,
      nodes: this.nodes,
      solids: this.solids,
      wolves: this.wolves,
      hits: this.hits,
      projectiles: this.projectiles,
      skyStrikes: this.skyStrikes,
      traps: this.traps,
      summons: this.summons,
      getClock: () => this.clock,
      isDead: () => Boolean(this.dead),
      isIndoors: () => this.indoors,
      isCrouching: () => this.crouching,
      getHp: () => this.hp,
      setHp: (hp) => {
        this.hp = hp;
      },
      getResource: () => this.resource,
      setResource: (res) => {
        this.resource = res;
      },
      setHurt: (ms) => {
        this.hurt = ms;
      },
      setLastCombatAt: (at) => {
        this.lastCombatAt = at;
      },
      getBloodRageUntil: () => this.bloodRageUntil,
      getWarcryUntil: () => this.warcryUntil,
      getStealthUntil: () => this.stealthUntil,
      getShieldUntil: () => this.shieldUntil,
      getShieldReduction: () => this.shieldReduction,
      getKnightHitCounter: () => this.knightHitCounter,
      setKnightHitCounter: (v) => {
        this.knightHitCounter = v;
      },
      setBastionFlashUntil: (v) => {
        this.bastionFlashUntil = v;
      },
      raiseImpactShake: (v) => {
        this.impactShake = Math.max(this.impactShake, v);
      },
      insideIsland: (x, z, margin) => this.insideIsland(x, z, margin),
      isSand: (x, z) => this.isSand(x, z),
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
    stepNodesRegrowth(this.enemyAiContext, dt);
    stepCombatEntities(this.enemyAiContext, t, dt);
    stepEnemies(this.enemyAiContext, t, dt);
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
