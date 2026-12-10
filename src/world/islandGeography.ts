import { BEACH, FARM, ROOM } from '../game/data';
import type { RegionId } from '../game/types';

/**
 * Island geography contract.
 *
 * These functions are the single source of truth for the island outline,
 * sand/beach detection, and the four playable regions. They were extracted
 * from `IslandEngine` without changing the formulas or the call order: the
 * runtime manifest of seed 11 must stay byte-for-byte identical.
 */

/** The one and only generator seed for the starting island. */
export const ISLAND_SEED = 11;

/** Half-width of the interior room marker used by the manifest classifier. */
export const HOUSE_HALF_EXTENT = 10;

/**
 * Radial island outline in world units.
 * Do not tune without re-capturing the preservation baseline.
 */
export function edgeRadius(angle: number): number {
  return (
    55 / Math.pow(Math.cos(angle) ** 4 + Math.sin(angle) ** 4, 0.25) +
    Math.sin(angle * 5) * 2.2 +
    Math.sin(angle * 11 + 1) * 1.2
  );
}

export function insideIslandAt(x: number, z: number, margin: number = 0): boolean {
  return Math.hypot(x, z) < edgeRadius(Math.atan2(z, x)) - margin;
}

/**
 * Check if a position is within the farmhouse footprint (used for the
 * indoor/outdoor transition gate).
 */
export function insideBuildingAt(x: number, z: number, margin: number = 0): boolean {
  // House is at FARM.x - 4, FARM.z - 7 with size ~9x6.
  const hx = FARM.x - 4;
  const hz = FARM.z - 7;
  const hw = 9; // house width
  const hl = 6; // house length
  return Math.abs(x - hx) < hw / 2 + margin && Math.abs(z - hz) < hl / 2 + margin;
}

export function isSandAt(x: number, z: number): boolean {
  return !insideIslandAt(x, z, 5) || Math.hypot(x - BEACH.x, z - BEACH.z) < 9;
}

/**
 * One of the four land regions. The sin() offsets are part of the v1 island
 * identity: changing them changes every resource placement.
 */
export function regionAt(x: number, z: number): RegionId {
  const u = x + Math.sin(z * 0.17) * 3;
  const v = z + Math.sin(x * 0.15) * 3;
  return v > 0 ? (u < 0 ? 'forest' : 'plains') : u < 0 ? 'farm' : 'volcano';
}

/** Zone id used by the HUD and the runtime manifest. */
export type ZoneId = RegionId | 'outside';

/**
 * Classify any point into a zone.
 *
 * Priority is identical to the old inline classifier:
 * house -> beach -> land region -> outside.
 * Pass `indoors` to force the interior zone while the player is inside.
 */
export function zoneAt(x: number, z: number, indoors: boolean = false): ZoneId {
  if (indoors) return 'house';
  if (Math.abs(x - ROOM.x) < HOUSE_HALF_EXTENT && Math.abs(z - ROOM.z) < HOUSE_HALF_EXTENT) {
    return 'house';
  }
  if (insideIslandAt(x, z, 0) && isSandAt(x, z)) return 'beach';
  if (insideIslandAt(x, z, 0)) return regionAt(x, z);
  return 'outside';
}
