#!/usr/bin/env node
/**
 * Compares two island runtime manifests produced by
 * `window.__AVALLON_EXPORT_ISLAND_MANIFEST__()`.
 *
 * Usage: node scripts/compare-island-manifests.mjs <before.json> <after.json> [--strict]
 *
 * Default mode ignores session-varying animation/runtime fields (hero and NPC
 * mesh transforms, enemy runtime position/HP). --strict compares everything.
 * Exit code 1 means the preserved geography or placement structure changed.
 */
import fs from 'node:fs';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const files = args.filter((arg) => !arg.startsWith('--'));
if (files.length !== 2) {
  console.error('usage: node scripts/compare-island-manifests.mjs <before.json> <after.json> [--strict]');
  process.exit(2);
}

const [aPath, bPath] = files;
const before = JSON.parse(fs.readFileSync(aPath, 'utf8'));
const after = JSON.parse(fs.readFileSync(bPath, 'utf8'));

const failures = [];
const warnings = [];
const sample = (label, items) => ({ label, count: items.length, sample: items.slice(0, 5) });

function jsonEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function diffArrays(label, a, b) {
  if (jsonEqual(a, b)) return;
  failures.push(`${label}: changed (${a.length} -> ${b.length})`);
}

// 1. Preserved geography.
const cmpA = before.preservationBaseline.comparison;
const cmpB = after.preservationBaseline.comparison;
if (cmpA.status !== cmpB.status) failures.push(`baseline status ${cmpA.status} -> ${cmpB.status}`);
diffArrays('outlineVerticesXZ', before.preservationBaseline.outlineVerticesXZ, after.preservationBaseline.outlineVerticesXZ);
diffArrays('regionGrid', before.preservationBaseline.regionGrid, after.preservationBaseline.regionGrid);
diffArrays('anchors', before.anchors, after.anchors);

// 2. Counts.
const countDiffs = Object.keys(before.counts).filter((key) => before.counts[key] !== after.counts[key]);
if (countDiffs.length) {
  failures.push(`counts changed: ${countDiffs.map((k) => `${k} ${before.counts[k]}->${after.counts[k]}`).join(', ')}`);
}

// 3. Generated entities keyed by id.
function stableEntity(entity) {
  const { runtimePosition, rotation, scale, ...rest } = entity;
  const properties = { ...(rest.properties ?? {}) };
  delete properties.currentHp;
  delete properties.depleted;
  return { ...rest, properties: Object.keys(properties).length ? properties : undefined };
}

function compareKeyed(label, aItems, bItems, project) {
  const aMap = new Map(aItems.map((item) => [item.id, item]));
  const bMap = new Map(bItems.map((item) => [item.id, item]));
  const added = [...bMap.keys()].filter((id) => !aMap.has(id));
  const removed = [...aMap.keys()].filter((id) => !bMap.has(id));
  const changed = [];
  for (const [id, aItem] of aMap) {
    const bItem = bMap.get(id);
    if (!bItem) continue;
    const aProjected = project(aItem);
    const bProjected = project(bItem);
    if (!jsonEqual(aProjected, bProjected)) changed.push({ id, before: aProjected, after: bProjected });
  }
  if (added.length) failures.push(`${label}: ${added.length} added ids (e.g. ${added.slice(0, 3).join(', ')})`);
  if (removed.length) failures.push(`${label}: ${removed.length} removed ids (e.g. ${removed.slice(0, 3).join(', ')})`);
  if (changed.length) {
    failures.push(`${label}: ${changed.length} changed records`);
    warnings.push(sample(`${label} changed`, changed));
  }
}

compareKeyed(
  'generatedEntities',
  before.generatedEntities,
  after.generatedEntities,
  (entity) => stableEntity(entity)
);

/**
 * Animated meshes (wind-swayed trees, hero/NPC rigs, enemies, volcano emitters)
 * change transform between two sessions. Their stable identity is the id and
 * semantic type; only instanced scatter and the semantic generated entities
 * are compared by position.
 */
function placementProjection(placement) {
  if (strict) return placement;
  if (placement.objectType === 'instanced-prop') return placement;
  const semantic = String(placement.propType ?? '');
  if (
    semantic.startsWith('tree:') ||
    semantic.startsWith('resource:') ||
    semantic === 'interactive-environment'
  ) {
    const { rotation, scale, ...rest } = placement;
    return rest;
  }
  return {
    id: placement.id,
    objectType: placement.objectType,
    propType: placement.propType,
    name: placement.name ?? null,
    region: placement.region,
  };
}

compareKeyed(
  'scenePlacements',
  before.scenePlacements,
  after.scenePlacements,
  (placement) => placementProjection(placement)
);

const report = {
  before: aPath,
  after: bPath,
  mode: strict ? 'strict' : 'stable',
  baselineStatus: { before: cmpA.status, after: cmpB.status },
  counts: { before: before.counts, after: after.counts },
  failures,
  warnings,
  ok: failures.length === 0,
};

console.log(JSON.stringify(report, null, 2));
process.exitCode = failures.length ? 1 : 0;
