/**
 * Verifies the extracted geography/zones layer against the preserved
 * runtime manifest of seed 11.
 *
 * Usage: npx tsx scripts/verify-zones.ts [manifest.json]
 *
 * Exits with code 1 on any mismatch. This does not need a browser or WebGL.
 */
import fs from 'node:fs';
import { edgeRadius, zoneAt } from '../src/world/islandGeography';
import { LANDMARKS, ZONES, ZONE_ORDER, zoneBounds } from '../src/world/zones';

interface Cell {
  x: number;
  z: number;
  region: string;
}

interface Manifest {
  preservationBaseline: {
    comparison: Record<string, unknown>;
    outlineVerticesXZ: number[][];
    regionGrid: Cell[];
  };
  anchors: { id: string; type: string; x: number; z: number }[];
}

const manifestPath = process.argv[2] ?? 'docs/island-runtime-manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Manifest;

const failures: string[] = [];
const warnings: string[] = [];

// 1. Outline: 220 radial samples at 1e-6 tolerance.
const outline = manifest.preservationBaseline.outlineVerticesXZ;
const OUTLINE_SAMPLES = 220;
if (outline.length !== OUTLINE_SAMPLES) {
  failures.push(`outline sample count ${outline.length} != ${OUTLINE_SAMPLES}`);
}
let outlineMaxDelta = 0;
for (let i = 0; i < Math.min(outline.length, OUTLINE_SAMPLES); i++) {
  const angle = (2 * Math.PI * i) / OUTLINE_SAMPLES;
  const radius = edgeRadius(angle);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  outlineMaxDelta = Math.max(
    outlineMaxDelta,
    Math.abs(x - outline[i][0]),
    Math.abs(z - outline[i][1])
  );
}
if (outlineMaxDelta > 1e-6) {
  failures.push(`outline max delta ${outlineMaxDelta} > 1e-6`);
}

// 2. Region grid: every 2-unit cell must classify exactly as the manifest says.
const cells = manifest.preservationBaseline.regionGrid;
const cellMismatches: { x: number; z: number; expected: string; actual: string }[] = [];
const countsByZone: Record<string, number> = {};
for (const cell of cells) {
  const actual = zoneAt(cell.x + 1, cell.z + 1);
  countsByZone[actual] = (countsByZone[actual] ?? 0) + 1;
  if (actual !== cell.region) {
    cellMismatches.push({ x: cell.x, z: cell.z, expected: cell.region, actual });
  }
}
if (cellMismatches.length) {
  failures.push(`${cellMismatches.length}/${cells.length} region cells mismatch`);
}

// 3. Zone bounds must agree with the same grid.
const boundsReport: Record<string, { cells: number; manifestCells: number }> = {};
for (const id of ZONE_ORDER) {
  const boundCells = zoneBounds(id).cells;
  const manifestCells = countsByZone[id] ?? 0;
  boundsReport[id] = { cells: boundCells, manifestCells };
  if (boundCells !== manifestCells) {
    failures.push(`zone ${id}: bounds sampled ${boundCells} cells, manifest ${manifestCells}`);
  }
}

// The v1 baseline still contains the user-approved removed beach campfire.
const APPROVED_REMOVED_ANCHORS = new Set(['campfire']);
const approvedAnchorDifferences: string[] = [];

// 4. All current anchors must match; accept only explicitly approved removals.
const anchorMismatches: string[] = [];
for (const anchor of manifest.anchors) {
  const landmark = LANDMARKS.find((item) => item.id === anchor.id);
  if (!landmark) {
    if (APPROVED_REMOVED_ANCHORS.has(anchor.id)) {
      approvedAnchorDifferences.push(`${anchor.id}: approved removal from the beach`);
      continue;
    }
    anchorMismatches.push(`${anchor.id}: missing`);
    continue;
  }
  if (landmark.x !== anchor.x || landmark.z !== anchor.z) {
    anchorMismatches.push(`${anchor.id}: landmark (${landmark.x},${landmark.z}) != (${anchor.x},${anchor.z})`);
  }
  if (landmark.zone !== zoneAt(anchor.x, anchor.z)) {
    anchorMismatches.push(`${anchor.id}: zone ${landmark.zone} != ${zoneAt(anchor.x, anchor.z)}`);
  }
}
if (anchorMismatches.length) failures.push(...anchorMismatches);

// 5. Sanity: every declared zone has a definition and appears on the grid.
for (const id of ZONE_ORDER) {
  if (!ZONES[id]) failures.push(`missing zone definition: ${id}`);
}
if (!countsByZone.house) {
  warnings.push('house zone has no cells inside the island grid (expected: interior room at 200,200)');
}

const summary = {
  manifest: manifestPath,
  baselineStatus: manifest.preservationBaseline.comparison.status,
  outlineSamples: outline.length,
  outlineMaxDelta,
  regionCells: cells.length,
  regionMismatches: cellMismatches.length,
  countsByZone,
  zoneBounds: boundsReport,
  anchors: manifest.anchors.length,
  approvedAnchorDifferences,
  anchorMismatches,
  landmarks: LANDMARKS.map((l) => ({ id: l.id, zone: l.zone })),
  warnings,
  failures,
  ok: failures.length === 0,
};

console.log(JSON.stringify(summary, null, 2));
process.exitCode = failures.length ? 1 : 0;
