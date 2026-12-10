import type * as THREE from 'three';
import { BEACH, ISLAND_MAX_RESOURCE_TIER } from '../game/data';
import type { GameStore } from '../game/store';
import type { EnemyKind } from '../gameplay/enemies/stats';
import type {
  GameLanguage,
  IslandId,
  ItemId,
  RegionId,
  TreeTypeId,
} from '../game/types';
import {
  ISLAND_SEED,
  edgeRadius as edgeRadius1,
  insideIslandAt as insideIsland1,
  isSandAt as isSand1,
  regionAt as region1,
  zoneAt as zone1,
  type ZoneId,
} from './islandGeography';

export interface IslandBoatDock {
  pierX: number;
  pierZ: number;
  boatX: number;
  boatZ: number;
  /** Direction vector pointing from the shoreline outward into open water. */
  seaDirX: number;
  seaDirZ: number;
  /** Safe walkable arrival/spawn spot on land right beside the pier. */
  spawnX: number;
  spawnZ: number;
  spawnFacing: number;
}

export interface IslandSceneBuildHelpers {
  scene: THREE.Scene;
  rand: () => number;
  store: GameStore;
  descriptor: IslandDescriptor;
  sharedLowMat: THREE.MeshStandardMaterial;
  treeOpaqueMat: THREE.MeshStandardMaterial;
  add: (
    geo: THREE.BufferGeometry,
    x: number,
    z: number,
    o?: { mat?: THREE.Material; y?: number; ry?: number; s?: number }
  ) => THREE.Mesh;
  block: (x: number, z: number, r: number) => void;
  place: (
    minGap: number,
    margin: number,
    test: (x: number, z: number) => boolean
  ) => { x: number; z: number } | null;
  addTree: (
    p: { x: number; z: number } | null,
    type: TreeTypeId
  ) => void;
  addRock: (
    p: { x: number; z: number },
    s: number,
    res: 'ore' | 'stone',
    tierVariant?: number
  ) => void;
  addHerb: (p: { x: number; z: number }) => void;
  spawnEnemy: (
    kind: EnemyKind,
    spot: { x: number; z: number },
    explicitLevel?: number
  ) => void;
  addLavaPool: (x: number, z: number, r: number) => void;
}

export interface IslandCustomSceneResult {
  /** Optional custom volcano or ambient point/smoke elements cleaned up automatically via scene disposal. */
  wind?: { value: number };
  waterTime?: { value: number };
  volcanoCenter?: { x: number; z: number } | null;
  onFrame?: (t: number, dt: number, heroPos: THREE.Vector3) => void;
}

/**
 * Pluggable island adapter contract.
 * Drop in ready-made Island 1 or Island 2 world modules via `registerIslandAdapter()`
 * without modifying IslandEngine combat, movement, camera, or UI code.
 */
export interface IslandWorldAdapter {
  id: IslandId;
  nameAr?: string;
  nameEn?: string;
  subtitleAr?: string;
  subtitleEn?: string;
  seed?: number;
  maxResourceTier?: 1 | 2 | 3 | 4 | 5;
  hasFarmAndChest?: boolean;
  skyHex?: number;
  waterHex?: number;
  boundsRadius?: number;
  edgeRadius?: (angle: number) => number;
  insideIslandAt?: (x: number, z: number, margin?: number) => boolean;
  isSandAt?: (x: number, z: number) => boolean;
  regionAt?: (x: number, z: number) => RegionId;
  zoneAt?: (x: number, z: number, indoors?: boolean) => ZoneId;
  boatDock?: IslandBoatDock;
  minimapLandmarks?: (
    ctx: CanvasRenderingContext2D,
    toMap: (v: number) => number
  ) => void;
  buildScene?: (helpers: IslandSceneBuildHelpers) => IslandCustomSceneResult | void;
}

export interface IslandDescriptor {
  id: IslandId;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  seed: number;
  maxResourceTier: 1 | 2 | 3 | 4 | 5;
  hasFarmAndChest: boolean;
  hasNpcs: boolean;
  skyHex: number;
  waterHex: number;
  boundsRadius: number;
  edgeRadius: (angle: number) => number;
  insideIslandAt: (x: number, z: number, margin?: number) => boolean;
  isSandAt: (x: number, z: number) => boolean;
  regionAt: (x: number, z: number) => RegionId;
  zoneAt: (x: number, z: number, indoors?: boolean) => ZoneId;
  boatDock: IslandBoatDock;
  minimapTints: Record<'forest' | 'plains' | 'farm' | 'volcano', string>;
  minimapLandmarks?: (
    ctx: CanvasRenderingContext2D,
    toMap: (v: number) => number
  ) => void;
  customAdapter: IslandWorldAdapter | null;
}

/** Resources required on Island 1 to repair the damaged beach travel boat. */
export const BOAT_REPAIR_COST: {
  gold: number;
  cost: Partial<Record<ItemId, number>>;
} = {
  gold: 120,
  cost: {
    wood: 20,
    oak_wood: 10,
    stone: 15,
    ore: 10,
    hide: 6,
  },
};

function computeIsland1Dock(): IslandBoatDock {
  // Position on the south-west beach shoreline just beyond BEACH spawn,
  // avoiding all 12 runtime-manifest anchors and existing palm placements.
  const angle = Math.atan2(BEACH.z, BEACH.x);
  const shoreR = edgeRadius1(angle);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    pierX: cos * (shoreR - 1.6),
    pierZ: sin * (shoreR - 1.6),
    boatX: cos * (shoreR + 2.3),
    boatZ: sin * (shoreR + 2.3),
    seaDirX: cos,
    seaDirZ: sin,
    spawnX: cos * (shoreR - 5.2),
    spawnZ: sin * (shoreR - 5.2),
    spawnFacing: Math.atan2(-cos, -sin),
  };
}

// ── Island 2 Default High-Tier Archipelago Geography (Fallback / Slot Ready) ──

const ISLAND2_BEACH = { x: 0, z: 46 };
export const ISLAND2_VOLCANO = { x: 26, z: -26 };

export function edgeRadius2(angle: number): number {
  return (
    58 / Math.pow(Math.cos(angle) ** 4 + Math.sin(angle) ** 4, 0.25) +
    Math.cos(angle * 4 + 0.5) * 2.6 +
    Math.sin(angle * 9) * 1.4
  );
}

export function insideIsland2At(
  x: number,
  z: number,
  margin: number = 0
): boolean {
  return Math.hypot(x, z) < edgeRadius2(Math.atan2(z, x)) - margin;
}

export function isSand2At(x: number, z: number): boolean {
  return (
    !insideIsland2At(x, z, 5) ||
    Math.hypot(x - ISLAND2_BEACH.x, z - ISLAND2_BEACH.z) < 8.5
  );
}

export function region2At(x: number, z: number): RegionId {
  const u = x + Math.sin(z * 0.14) * 3.5;
  const v = z + Math.cos(x * 0.14) * 3.5;
  if (v > 8 && u < 14) return 'forest';
  if (u > 8 && v < 8) return 'volcano';
  return 'plains';
}

export function zone2At(x: number, z: number): ZoneId {
  if (insideIsland2At(x, z, 0) && isSand2At(x, z)) return 'beach';
  if (insideIsland2At(x, z, 0)) return region2At(x, z);
  return 'outside';
}

function computeIsland2Dock(): IslandBoatDock {
  const angle = Math.PI / 2; // Direct south beach arrival dock
  const shoreR = edgeRadius2(angle);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    pierX: cos * (shoreR - 1.6),
    pierZ: sin * (shoreR - 1.6),
    boatX: cos * (shoreR + 2.3),
    boatZ: sin * (shoreR + 2.3),
    seaDirX: cos,
    seaDirZ: sin,
    spawnX: cos * (shoreR - 5.5),
    spawnZ: sin * (shoreR - 5.5),
    spawnFacing: Math.PI,
  };
}

const BASE_ISLANDS: Record<IslandId, IslandDescriptor> = {
  1: {
    id: 1,
    nameAr: 'جزيرة البداية',
    nameEn: 'Starter Island',
    subtitleAr: 'المزرعة، البيت، صندوق التخزين، وموارد الطبقة 1–2',
    subtitleEn: 'Farm, House, Storage Chest & Tier 1–2 Resources',
    seed: ISLAND_SEED,
    maxResourceTier: (ISLAND_MAX_RESOURCE_TIER[1] ?? 2) as 1 | 2 | 3 | 4 | 5,
    hasFarmAndChest: true,
    hasNpcs: true,
    skyHex: 0x1d6f93,
    waterHex: 0x2c9ec0,
    boundsRadius: 66,
    edgeRadius: edgeRadius1,
    insideIslandAt: insideIsland1,
    isSandAt: isSand1,
    regionAt: region1,
    zoneAt: zone1,
    boatDock: computeIsland1Dock(),
    minimapTints: {
      forest: '#4f8f3a',
      plains: '#b9bf55',
      farm: '#8fbf6a',
      volcano: '#6a5550',
    },
    customAdapter: null,
  },
  2: {
    id: 2,
    nameAr: 'جزيرة أفالون العليا',
    nameEn: 'Outer Avallon Isle',
    subtitleAr: 'أخشاب الأرز والأفالون، خامات عليا، وأعداء الطبقة 3–5',
    subtitleEn: 'Cedar & Avallon Timber, High-Tier Ores & Tier 3–5 Enemies',
    seed: 29,
    maxResourceTier: (ISLAND_MAX_RESOURCE_TIER[2] ?? 5) as 1 | 2 | 3 | 4 | 5,
    hasFarmAndChest: false,
    hasNpcs: false,
    skyHex: 0x164e6c,
    waterHex: 0x1f7d9e,
    boundsRadius: 66,
    edgeRadius: edgeRadius2,
    insideIslandAt: insideIsland2At,
    isSandAt: isSand2At,
    regionAt: region2At,
    zoneAt: (x, z) => zone2At(x, z),
    boatDock: computeIsland2Dock(),
    minimapTints: {
      forest: '#2b6b4c',
      plains: '#77a86b',
      farm: '#77a86b',
      volcano: '#4a393e',
    },
    minimapLandmarks: (g, toMap) => {
      g.fillStyle = '#ff6a14';
      g.beginPath();
      g.arc(toMap(ISLAND2_VOLCANO.x), toMap(ISLAND2_VOLCANO.z), 8, 0, Math.PI * 2);
      g.fill();
    },
    customAdapter: null,
  },
};

const customAdapters = new Map<IslandId, IslandWorldAdapter>();

/**
 * Registers a pluggable adapter for Island 1 or Island 2.
 * Once the user's pre-built islands are imported, call this during bootstrap
 * to swap in their scene geometry, geography, or dock coordinates cleanly.
 */
export function registerIslandAdapter(adapter: IslandWorldAdapter): void {
  customAdapters.set(adapter.id, adapter);
}

export function clearIslandAdapter(id: IslandId): void {
  customAdapters.delete(id);
}

export function getIslandDescriptor(id: IslandId): IslandDescriptor {
  const base = BASE_ISLANDS[id] || BASE_ISLANDS[1];
  const adapter = customAdapters.get(id) ?? null;
  if (!adapter) return base;
  return {
    ...base,
    nameAr: adapter.nameAr ?? base.nameAr,
    nameEn: adapter.nameEn ?? base.nameEn,
    subtitleAr: adapter.subtitleAr ?? base.subtitleAr,
    subtitleEn: adapter.subtitleEn ?? base.subtitleEn,
    seed: adapter.seed ?? base.seed,
    maxResourceTier: adapter.maxResourceTier ?? base.maxResourceTier,
    hasFarmAndChest: adapter.hasFarmAndChest ?? base.hasFarmAndChest,
    skyHex: adapter.skyHex ?? base.skyHex,
    waterHex: adapter.waterHex ?? base.waterHex,
    boundsRadius: adapter.boundsRadius ?? base.boundsRadius,
    edgeRadius: adapter.edgeRadius ?? base.edgeRadius,
    insideIslandAt: adapter.insideIslandAt ?? base.insideIslandAt,
    isSandAt: adapter.isSandAt ?? base.isSandAt,
    regionAt: adapter.regionAt ?? base.regionAt,
    zoneAt: adapter.zoneAt ?? base.zoneAt,
    boatDock: adapter.boatDock ?? base.boatDock,
    minimapLandmarks: adapter.minimapLandmarks ?? base.minimapLandmarks,
    customAdapter: adapter,
  };
}

export function getIslandDisplayName(
  lang: GameLanguage | undefined,
  id: IslandId
): string {
  const desc = getIslandDescriptor(id);
  return lang === 'en' ? desc.nameEn : desc.nameAr;
}

export function classifyIslandRegion(
  islandId: IslandId,
  x: number,
  z: number,
  indoors = false
): RegionId {
  const desc = getIslandDescriptor(islandId);
  const zId = desc.zoneAt(x, z, indoors);
  return zId === 'outside' ? desc.regionAt(x, z) : zId;
}
