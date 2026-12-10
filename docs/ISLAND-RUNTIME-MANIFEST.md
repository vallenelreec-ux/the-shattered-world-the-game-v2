# Runtime Island Placement Manifest

## Purpose

Export the actual placements created by the existing island generator before changing its geometry, seed, random number generator, or random-call order. This is a development-only capture tool. It does not regenerate, move, hide, or otherwise alter scene objects.

## Export from a development run

1. Start the game with `npm run dev` and open the local game in a browser.
2. Open the browser developer console while the game is loaded.
3. Run:

   ```js
   const islandManifest = await window.__AVALLON_EXPORT_ISLAND_MANIFEST__();
   ```

4. The browser downloads `island-runtime-manifest.json`. Move that downloaded file into `docs/island-runtime-manifest.json` to keep it beside the preservation baseline.
5. Check `preservationBaseline.comparison.status`. It should normally be `match`; after the approved beach-campfire removal, the only expected fixed-anchor difference is the missing `campfire`. Inspect all other mismatch arrays/counts. A baseline fetch failure is reported as `unavailable` and must not be treated as a match.

Capture immediately after the island loads, before moving or fighting, when possible. The export also records each enemy's original spawn/home position, so AI movement does not replace its placement coordinate. Current transform and current HP/depletion state are recorded as runtime context.

## Manifest contents

- Schema and capture metadata, project name, seed `11`, random-generator formula, and island index.
- Baseline comparison for the 220 outline samples, 2-unit region/beach grid, and fixed anchors.
- Stable named anchors for the beach spawn, NPCs, farm, house/doors, well, and volcano (12 current anchors).
- Semantic tree, gatherable-node, enemy, NPC, and lava-pool records with IDs, positions, rotations/scales where available, region, and relevant resource/level/HP properties.
- Farm plot meshes tagged with plot index/row/column.
- Each instance from the existing batched environmental scatter, with a type, transform, zone/region, and stable batch/cell/index ID.
- A scene mesh inventory for other placed environment geometry. Semantic entities are also included separately so that generated gameplay resources retain their resource properties and stable engine IDs.

Generated entity IDs use the existing per-scene IDs. Instanced scatter IDs use the scatter type, existing 20-unit cell key, and instance index. Other scene-mesh IDs use a deterministic scene-child path. The latter two forms are stable for the same scene construction order; compare manifests together with their schema/generator version.

## Read-only guarantee

The export helper reads entity arrays, local transforms, instanced matrices, and the existing baseline file. It computes composed transforms in temporary matrices without calling `updateMatrixWorld`, changing object transforms, changing visibility, adding/removing scene objects, saving game state, or calling `rand()`/`Math.random()`.

Export labels are held in a `WeakMap` outside Three.js objects and are registered only in Vite development mode. The optional `runtimePlacementType` argument only labels existing scatter batches; all pre-existing arguments, candidate predicates, loops, and random calls remain in their original order. The global export hook is installed only when `import.meta.env.DEV` is true and is removed when the engine is disposed.

## Baseline comparison

The exporter loads `docs/island-preservation-v1-baseline.json` from the local Vite server and independently recomputes:

- The 220 points from the existing radial `edge(angle)` function, allowing `1e-6` world units for JSON rounding.
- The existing 2-unit region/beach grid, requiring exact region-label matches.
- Every fixed anchor by ID and exact `(x,z)` coordinate.

The original v1 baseline retains the starting beach campfire. The campfire was later removed with user approval, so current anchor comparison reports that single intentional landmark difference; keep the v1 baseline unchanged as the historical reference.

This validates the geography contract, not a prior resource manifest. Once the actual runtime JSON is captured, retain it unchanged as the prop-by-prop v1 reference for future comparisons.
