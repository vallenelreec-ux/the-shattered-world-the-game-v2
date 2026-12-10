# Phase 1.5 Validation Record

**Scope:** Add a development-only exporter for existing runtime island placements. No optimization or gameplay change was intended.

## Completed checks

- TypeScript check: `npm run lint` — **passed** (`tsc --noEmit`).
- Exporter fixture check: **passed**. The helper matched all 220 outline samples, all 2,812 region cells, and anchors against the v1 baseline; a scene containing a mesh and two instances retained identical source transforms/matrices after export.
- Source review: exporter and transform composition do not call `rand()` or `Math.random()` and do not assign to scene transforms, visibility, parentage, geometry, or game state.
- Source diff review: seed initialization, random-generator formula, terrain generation, placement loops, candidate predicates, and existing random calls remain unchanged. Only an optional development metadata argument was added to the existing scatter helper; it labels meshes through an external `WeakMap` and makes no random call.
- Development boundary: export hook and metadata registration are guarded by `import.meta.env.DEV`; the hook is removed during engine disposal.

## Runtime capture status

**Captured and matched.** The real development runtime manifest is saved as [`island-runtime-manifest.json`](./island-runtime-manifest.json). It was captured on 2026-12-02 with seed `11` and island index `1`.

The comparison result is `match`: all 220 outline samples, all 2,812 region cells, and all 13 fixed anchors match the v1 geography baseline, with zero mismatches. The capture contains 421 semantic generated entities and 7,346 scene placements (5,270 instances and 2,076 meshes). Its SHA-256 is `513a04a546fe4e0bb1b8ac07a9dda4d53e091b6142c8a135b3ba01b977375221`.

This is the first prop-by-prop runtime reference. It establishes the v1 placement snapshot for future comparisons; it cannot prove equality to an earlier runtime manifest because none existed before this capture. Keep this file unchanged when making future versions.

## Follow-up capture requirement

The development performance collector is documented in [PERFORMANCE-BENCHMARK.md](./PERFORMANCE-BENCHMARK.md). Use this manifest as the geography/resource placement gate for refactors and optimizations; retain new versioned snapshots only when a reviewed intentional island change is approved.

## Change-safety result

**Confirmed by source diff, helper fixture, and live capture:** the exporter does not alter the island generator's seed, RNG implementation, call sequence, placement checks, or existing gameplay systems. The helper fixture verifies transform-read behavior, and the live capture independently matches the geographic baseline.
