import { BEACH, FARM, NPCS, ROOM, VOLCANO } from '../game/data';
import type { RegionId } from '../game/types';
import { zoneAt, type ZoneId } from './islandGeography';

/**
 * Zone metadata layer.
 *
 * Zones sit on top of the existing regions; they do not move geometry, change
 * generation, or alter collision. They give gameplay/UI a stable vocabulary
 * (danger, biome, landmark ownership) for the content phases.
 */

export type ZoneTerrain = 'sand' | 'grass' | 'dirt' | 'volcanic' | 'interior';

export interface ZoneLandmark {
  id: string;
  labelAr: string;
  labelEn: string;
  kind: 'spawn' | 'npc' | 'landmark' | 'building' | 'entrance' | 'interior';
  x: number;
  z: number;
  zone: ZoneId;
}

export interface ZoneDefinition {
  id: RegionId;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  terrain: ZoneTerrain;
  /** 1 = safe hub, 5 = endgame hazard. Used by spawning and UI only. */
  danger: 1 | 2 | 3 | 4 | 5;
}

export const ZONE_ORDER: RegionId[] = ['beach', 'forest', 'plains', 'farm', 'volcano', 'house'];

export const ZONES: Record<RegionId, ZoneDefinition> = {
  beach: {
    id: 'beach',
    labelAr: 'الشاطئ',
    labelEn: 'Beach',
    descriptionAr: 'نقطة البداية، الرمل، والمعالم الأولى.',
    terrain: 'sand',
    danger: 1,
  },
  forest: {
    id: 'forest',
    labelAr: 'الغابة',
    labelEn: 'Forest',
    descriptionAr: 'أشجار كثيفة، غوبلين، وموارد خشب.',
    terrain: 'grass',
    danger: 2,
  },
  plains: {
    id: 'plains',
    labelAr: 'السهول',
    labelEn: 'Plains',
    descriptionAr: 'مساحات مفتوحة، غزلان، وأعشاب.',
    terrain: 'grass',
    danger: 2,
  },
  farm: {
    id: 'farm',
    labelAr: 'المزرعة',
    labelEn: 'Farm',
    descriptionAr: 'البيت، البئر، الحقول، وسالم.',
    terrain: 'dirt',
    danger: 1,
  },
  volcano: {
    id: 'volcano',
    labelAr: 'البركان',
    labelEn: 'Volcano',
    descriptionAr: 'صخور حمم، غوليم، وأعلى خطر في الجزيرة.',
    terrain: 'volcanic',
    danger: 5,
  },
  house: {
    id: 'house',
    labelAr: 'البيت',
    labelEn: 'House',
    descriptionAr: 'الداخل الآمن للبيت.',
    terrain: 'interior',
    danger: 1,
  },
};

/**
 * The 12 current anchors of the runtime manifest, enriched with the zone they
 * belong to. Coordinates must match `getRuntimeManifestAnchors()` exactly.
 */
export const LANDMARKS: ZoneLandmark[] = [
  { id: 'beach_spawn', labelAr: 'نقطة الظهور', labelEn: 'Beach spawn', kind: 'spawn', x: BEACH.x, z: BEACH.z, zone: zoneAt(BEACH.x, BEACH.z) },
  { id: 'elder', labelAr: 'الشيخ', labelEn: 'Elder', kind: 'npc', x: NPCS.elder.x, z: NPCS.elder.z, zone: zoneAt(NPCS.elder.x, NPCS.elder.z) },
  { id: 'farm', labelAr: 'المزرعة', labelEn: 'Farm', kind: 'landmark', x: FARM.x, z: FARM.z, zone: zoneAt(FARM.x, FARM.z) },
  { id: 'house', labelAr: 'البيت', labelEn: 'House', kind: 'building', x: FARM.x - 4, z: FARM.z - 7, zone: zoneAt(FARM.x - 4, FARM.z - 7) },
  { id: 'house_door', labelAr: 'باب البيت', labelEn: 'House door', kind: 'entrance', x: FARM.x - 4, z: FARM.z - 7 + 4.3, zone: zoneAt(FARM.x - 4, FARM.z - 7 + 4.3) },
  { id: 'room', labelAr: 'الغرفة', labelEn: 'Room', kind: 'interior', x: ROOM.x, z: ROOM.z, zone: zoneAt(ROOM.x, ROOM.z) },
  { id: 'room_door', labelAr: 'باب الغرفة', labelEn: 'Room door', kind: 'entrance', x: ROOM.x + 1, z: ROOM.z + 3.2, zone: zoneAt(ROOM.x + 1, ROOM.z + 3.2) },
  { id: 'well', labelAr: 'البئر', labelEn: 'Well', kind: 'landmark', x: FARM.x + 6, z: FARM.z + 2, zone: zoneAt(FARM.x + 6, FARM.z + 2) },
  { id: 'farm_gate', labelAr: 'بوابة المزرعة', labelEn: 'Farm gate', kind: 'entrance', x: FARM.x + 1, z: FARM.z + 15, zone: zoneAt(FARM.x + 1, FARM.z + 15) },
  { id: 'salem', labelAr: 'سالم', labelEn: 'Salem', kind: 'npc', x: NPCS.salem.x, z: NPCS.salem.z, zone: zoneAt(NPCS.salem.x, NPCS.salem.z) },
  { id: 'arthur', labelAr: 'آرثر', labelEn: 'Arthur', kind: 'npc', x: NPCS.arthur.x, z: NPCS.arthur.z, zone: zoneAt(NPCS.arthur.x, NPCS.arthur.z) },
  { id: 'volcano', labelAr: 'البركان', labelEn: 'Volcano', kind: 'landmark', x: VOLCANO.x, z: VOLCANO.z, zone: zoneAt(VOLCANO.x, VOLCANO.z) },
];

export function landmarksInZone(zone: ZoneId): ZoneLandmark[] {
  return LANDMARKS.filter((landmark) => landmark.zone === zone);
}

export interface ZoneBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerZ: number;
  /** Number of 2×2 sample cells assigned to this zone. */
  cells: number;
}

const boundsCache = new Map<ZoneId, ZoneBounds>();

/**
 * Approximate bounds derived from the same 2-unit grid used by the
 * preservation baseline. This is metadata, not a collision shape.
 */
export function zoneBounds(zone: ZoneId): ZoneBounds {
  const cached = boundsCache.get(zone);
  if (cached) return cached;

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let cells = 0;

  for (let z = -60; z <= 60; z += 2) {
    for (let x = -60; x <= 60; x += 2) {
      if (zoneAt(x + 1, z + 1) !== zone) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x + 2);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z + 2);
      cells += 1;
    }
  }

  // The interior room lives far outside the island grid.
  if (zone === 'house' && cells === 0) {
    const hx = ROOM.x;
    const hz = ROOM.z;
    const half = 10;
    const bounds: ZoneBounds = {
      minX: hx - half,
      maxX: hx + half,
      minZ: hz - half,
      maxZ: hz + half,
      centerX: hx,
      centerZ: hz,
      cells: 0,
    };
    boundsCache.set(zone, bounds);
    return bounds;
  }

  const bounds: ZoneBounds =
    cells === 0
      ? { minX: 0, maxX: 0, minZ: 0, maxZ: 0, centerX: 0, centerZ: 0, cells: 0 }
      : {
          minX,
          maxX,
          minZ,
          maxZ,
          centerX: (minX + maxX) / 2,
          centerZ: (minZ + maxZ) / 2,
          cells,
        };
  boundsCache.set(zone, bounds);
  return bounds;
}

/** Clear cached bounds after tests or hot reloads. */
export function resetZoneBoundsCache(): void {
  boundsCache.clear();
}

/** Zone at a point, including the `outside` fallback. */
export function zoneAtPoint(x: number, z: number, indoors: boolean = false): ZoneId {
  return zoneAt(x, z, indoors);
}
