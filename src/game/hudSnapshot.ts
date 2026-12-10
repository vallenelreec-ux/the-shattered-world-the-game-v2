/**
 * Pure assembly of the HUD snapshot the engine pushes to React.
 *
 * Reads a structural input bundle and derives every displayed value; the
 * engine only gathers the live fields. No scene objects are touched here.
 */
import { ENEMY_STATS, type EnemyKind } from '../gameplay/enemies/stats';
import {
  classifyIslandRegion,
  getIslandDisplayName,
} from '../world/islandRegistry';
import { tr } from './i18n';
import type {
  ActiveSkillId,
  HudSnapshot,
  IslandId,
  ModalView,
  ResourceKind,
} from './types';

export interface HudLockedEnemy {
  id: string;
  kind: EnemyKind;
  level: number;
  hp: number;
  maxHp: number;
}

export interface HudSnapshotInputs {
  save: HudSnapshot['save'];
  heroX: number;
  heroZ: number;
  indoors: boolean;
  islandId?: IslandId;
  hp: number;
  resource: number;
  ultCharge: number;
  /** Engine death timer; > 0 means dead. */
  dead: number;
  /** Engine hurt flash timer; rendered as hurt/350 opacity. */
  hurt: number;
  hintText: string;
  fastMode: boolean;
  skillCooldowns: Partial<Record<ActiveSkillId, number>>;
  warcryUntil: number;
  bloodRageUntil: number;
  shieldUntil: number;
  stealthUntil: number;
  passiveBuffMs: number;
  passiveStacks: number;
  passiveStacksMax: number;
  clock: number;
  summonCount: number;
  crouching: boolean;
  autoMode: boolean;
  currentUsable: { label: () => string } | null;
  currentModal: ModalView;
  readyTurnInCount: number;
  availableQuestCount: number;
  locked: HudLockedEnemy | null;
  maxHp: number;
  maxResource: number;
  resourceKind: ResourceKind;
}

export function buildHudSnapshot(inputs: HudSnapshotInputs): HudSnapshot {
  const {
    save,
    heroX,
    heroZ,
    indoors,
    islandId: inputIslandId,
    hp,
    resource,
    ultCharge,
    dead,
    hurt,
    hintText,
    fastMode,
    skillCooldowns,
    warcryUntil,
    bloodRageUntil,
    shieldUntil,
    stealthUntil,
    passiveBuffMs,
    passiveStacks,
    passiveStacksMax,
    clock,
    summonCount,
    crouching,
    autoMode,
    currentUsable,
    currentModal,
    readyTurnInCount,
    availableQuestCount,
    locked,
    maxHp,
    maxResource,
    resourceKind,
  } = inputs;

  const islandId: IslandId = inputIslandId ?? save.currentIsland ?? 1;
  const lang = save.settings?.language;
  const region = classifyIslandRegion(islandId, heroX, heroZ, indoors);
  const islandName = getIslandDisplayName(lang, islandId);
  const lockedStat = locked ? ENEMY_STATS[locked.kind] : null;

  return {
    save,
    hp: Math.ceil(Math.max(0, hp)),
    maxHp,
    resource: Math.min(maxResource, Math.floor(Math.max(0, resource))),
    maxResource,
    resourceKind,
    ultCharge: Math.min(100, Math.floor(Math.max(0, ultCharge))),
    dead: dead > 0,
    hurtOpacity: Math.max(0, hurt / 350),
    indoors,
    islandId,
    islandName,
    region,
    hint: hintText,
    fastMode,
    skillCooldowns: { ...skillCooldowns },
    warcryBuffMs: Math.max(0, Math.max(warcryUntil, bloodRageUntil) - clock),
    shieldMs: Math.max(0, shieldUntil - clock),
    stealthMs: Math.max(0, stealthUntil - clock),
    passiveBuffMs: Math.max(0, passiveBuffMs),
    passiveStacks,
    passiveStacksMax,
    summonCount,
    crouching,
    autoMode,
    interactPrompt:
      currentUsable && !dead && !currentModal ? currentUsable.label() : null,
    readyTurnInCount,
    availableQuestCount,
    target:
      locked && lockedStat
        ? {
            id: locked.id,
            name: tr(lang, lockedStat.name, lockedStat.nameEn),
            level: locked.level,
            hp: Math.ceil(Math.max(0, locked.hp)),
            maxHp: Math.max(1, Math.ceil(locked.maxHp)),
            boss: !!lockedStat.isBoss,
          }
        : null,
  };
}
