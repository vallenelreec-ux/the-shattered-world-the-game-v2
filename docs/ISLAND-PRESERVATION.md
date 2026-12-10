# Avallon World Island Preservation Record

**Baseline ID:** `avallon-island-v1`  
**Game names:** Avallon World and Shattered World refer to the same project.  
**Scope:** Source inspection and documentation only. No game code, gameplay, assets, or configuration were changed.

## 1. Preservation status

The existing island is procedurally assembled in `src/game/IslandEngine.ts`, primarily in `initScene()` (lines 2124 onward). Its world is not a loaded terrain/map asset. The ground is a single generated radial mesh, with region-colored ground and hand-authored landmark placement mixed with seeded procedural object placement.

This record captures the island outline formula, its sampled boundary, region assignment, anchor coordinates, path segments, and placement rules. A reference map and machine-readable geography baseline accompany it:

- [Island geography snapshot](./island-preservation-v1.svg) — source-derived top-down schematic of the outline, region classifier, path centerlines, and fixed landmarks. It is not a screenshot of the rendered game and does not claim to depict every randomly placed prop.
- [Geography baseline data](./island-preservation-v1-baseline.json) — 220 outline vertices (the same angular sample count used by the terrain mesh), fixed anchors, and a 2-unit region/beach classification grid evaluated from the current source formulas.

**Important limitation:** The exact seeded placements of trees, rocks, herbs, lava pools, and enemies depend on the shared PRNG's call order throughout scene construction. The source does not currently export a placement manifest. The SVG and JSON lock the geography and fixed anchors, but do not independently prove every generated resource coordinate. Before a refactor changes the generator, capture a runtime placement manifest from the untouched baseline and add it beside these files. Until that exists, preserving the seed alone is insufficient: preserve the PRNG algorithm, initialization point, and every earlier random call in order.

## 2. Authoritative source locations

| Concern | Source location |
|---|---|
| Island outline function `edge(angle)` and boundary test `insideIsland(x,z,margin)` | `src/game/IslandEngine.ts:2019-2029` |
| Beach/sand test `isSand(x,z)` | `src/game/IslandEngine.ts:2041-2043` |
| Region classifier `regionOf(x,z)` | `src/game/IslandEngine.ts:2045-2049` |
| Scene setup, seed, renderer, camera, lights | `src/game/IslandEngine.ts:2124-2166` |
| Path centerlines and yard bounds | `src/game/IslandEngine.ts:2168-2185` |
| Ground mesh sampling and colors | `src/game/IslandEngine.ts:2282-2347` |
| Placement helper with acceptance/rejection and spacing | `src/game/IslandEngine.ts:2377-2398` |
| Volcano geometry, pools, ore nodes, burnt trees | `src/game/IslandEngine.ts:2682-2835` |
| House, farm enclosure and gate | `src/game/IslandEngine.ts:2837-2968` |
| Trees, rocks, grasses and flowers | `src/game/IslandEngine.ts:2986-3250` |
| Herbs | `src/game/IslandEngine.ts:3252-3302` |
| Player and initial placement | `src/game/IslandEngine.ts:3320-3336` |
| NPC coordinates | `src/game/data.ts:1180-1217` |
| Island resource tier gate | `src/game/IslandEngine.ts:352-353`, `2623-2624`; data table `src/game/data.ts:471-475` |

Line numbers refer to the inspected baseline and will move if source changes.

## 3. Outline and terrain dimensions

### Boundary formula

`edge(a)` returns a polar radius in world units:

```text
r(a) = 55 / (cos(a)^4 + sin(a)^4)^(1/4)
       + 2.2 sin(5a)
       + 1.2 sin(11a + 1)
```

For a point `(x,z)`, the boundary check is:

```text
hypot(x,z) < edge(atan2(z,x)) - margin
```

The formula's base term is centered at world origin `(0,0)`. Preserve the coefficients `55`, `2.2`, `1.2`, the frequencies `5` and `11`, phase `1`, the exponent `0.25`, angle convention `atan2(z,x)`, and the boundary comparison. Gameplay callers also pass different margins; do not fold those into a redesigned shape.

### Ground mesh

The terrain mesh uses `N = 220` angular segments and radial rings `[0]`, `i/42` for integer `i=1..42`, then `1.06`. For angle `a=2πi/N`, the ring vertex is `(cos(a)·edge(a)·r, y, sin(a)·edge(a)·r)`. Heights are `0` for interior rings, `-0.15` on the `r=1` coastline, and `-1.4` on the `r=1.06` outer skirt. This mesh topology and sampling are part of the geographic/terrain baseline.

The sea is a `240 × 240` plane with `56 × 56` subdivisions at `y=-0.45`; its vertex heights are animated in the render loop. That is the water surface, not the island land dimensions. The generated island's un-margined radial extent is directional and about 55–59 world units from the origin, rather than a square map.

Ground colors use `groundColor(x,z)` in `IslandEngine.ts:2282-2296`: beach/sand first, path next, then volcano/plains/farm/forest. The colors and color-selection random calls affect appearance and PRNG sequencing; preserve the seeded baseline if identical prop positions are required.

## 4. Determinism and the random stream

At the start of `initScene()`, `seed` is initialized to `11` and advanced by:

```text
seed = (seed * 16807) % 2147483647
random = seed / 2147483647
```

This is a Park–Miller style multiplicative generator with modulus `2147483647`. It is one local stream shared by procedural geometry variation, prop placement, transforms, colors, and other scene-generation choices. It is not a separate per-object random stream. Seed `11` does not guarantee identical coordinates if code inserts, removes, or reorders calls to `rand()`.

**Preserve exactly:** initial seed `11`; multiplier `16807`; modulus `2147483647`; output normalization; generator lifetime/reset at `initScene()`; call order and number of calls wherever the stream contributes to world generation. For future extensibility, introduce named, versioned independent streams only in a deliberate migration that first records and verifies the original placements.

## 5. Region and beach assignment

`regionOf(x,z)` first warps the coordinates:

```text
u = x + 3 sin(0.17 z)
v = z + 3 sin(0.15 x)
```

Then it assigns quadrants:

| Condition | Region |
|---|---|
| `v > 0` and `u < 0` | forest |
| `v > 0` and `u >= 0` | plains |
| `v <= 0` and `u < 0` | farm |
| `v <= 0` and `u >= 0` | volcano |

The beach is not a fifth classifier quadrant. `isSand(x,z)` returns true outside the island's boundary inset by 5 units, or within 9 units of `BEACH`. HUD/minimap region reporting prioritizes this sand test as `beach`, then uses `regionOf`; indoor reporting is `house`. Keep the explicit beach exception and the 5/9-unit values.

## 6. Fixed anchors and paths

All coordinates below are world `(x,z)` units. Values derived from constants are shown resolved to make comparison straightforward.

| Landmark | Coordinate | Source / detail |
|---|---:|---|
| Island origin | `(0, 0)` | Center for the radial outline formula. |
| Starting beach / hero spawn | `(-27, 47)` | `BEACH` in `data.ts:26`; hero is placed here at `IslandEngine.ts:3323`. |
| Starting campfire | `(-24, 46)` | Offset `(BEACH.x+3, BEACH.z-1)` at `IslandEngine.ts:3304-3315`. |
| Elder Adrik | `(-31.4, 44.4)` | `NPCS.elder`, derived from beach offsets. |
| Farm center | `(-28, -30)` | `FARM` in `data.ts:28`. |
| House center | `(-32, -37)` | `(FARM.x-4, FARM.z-7)` at `IslandEngine.ts:2896-2898`; footprint roughly 9×6 units. |
| House exterior door | `(-32, -32.7)` | `(house.x, house.z+4.3)` at `IslandEngine.ts:3743`. |
| House interior anchor | `(200, 200)` | `ROOM` in `data.ts:29`; interior is placed at a remote coordinate and entered by teleport. |
| Interior return door | `(201, 203.2)` | `(ROOM.x+1, ROOM.z+3.2)` at `IslandEngine.ts:3744`. |
| Well | `(-22, -28)` | `(FARM.x+6, FARM.z+2)` at `IslandEngine.ts:3766-3767`. |
| Farm gate center | `(-27, -15)` | `(FARM.x+1, FARM.z+15)` at `IslandEngine.ts:2939-2942`. |
| Salem the farmer | `(-23, -18.6)` | `NPCS.salem`, derived from farm offsets. |
| Arthur the commander | `(4.5, 8.5)` | `NPCS.arthur` in `data.ts:1211-1213`. |
| Volcano center | `(30, -31)` | `VOLCANO` in `data.ts:27`; central collision radius 13.4; mesh profile reaches about 11.3 units high. |

### Approved deviation from the v1 baseline

The starting beach campfire at `(-24, 46)` was removed by user request. Its blocker and local passive-healing effect were removed with it. Its deterministic solid ID and two empty scene-child slots remain reserved so later stable entity and scene-mesh IDs match the v1 manifest. The v1 JSON and SVG baseline remain unchanged as records of the original island; current anchor comparisons should report this one intentional landmark difference. Island outline, dimensions, seed, and random-call order were not changed.

Farm plot centers are derived from 24 ordered `[column,row]` pairs. Their world coordinate formula is `x = FARM.x - 12.4 + 2.1·column`, `z = FARM.z + 1 + 2.1·row`, where columns/rows are laid out at `IslandEngine.ts:3960-3975`. Preserve the order, formula, and plot state-to-position mapping.

The path centerline segments are the four endpoints below, tested as capsules with default half-width `1.5` units (`onPath`, `IslandEngine.ts:2168-2183`):

```text
(-27, 46) → (-27, -15)
(-27,   6) → ( 26,   6)
( 26,   6) → ( 26,  28)
( 26,   6) → ( 18, -17)
```

Farm yard checks use an axis-aligned square centered at `FARM`, half-width 15 units, with the optional margin parameter (`IslandEngine.ts:2184-2185`).

## 7. Procedural placement rules

Placement uses a shared `place(minGap, margin, predicate)` helper. Each attempt samples `x,z` uniformly from `[-61,61)` independently, accepts only points inside the island with the requested margin and matching predicate, and requires distance greater than `minGap` from every existing entry in `solids`. Each call tries at most 400 samples and can return `null`. Calls happen in a fixed order, so a failed placement also consumes random values and affects later placements.

| Object group | Current rules / source |
|---|---|
| Farm perimeter trees | Four sides around FARM at offsets from `-17` through `17` in steps of `3.1`, jittered by up to `0.5` units; skip where island margin/path checks fail. `IslandEngine.ts:2986-3004`. |
| Farm-side leafy trees | Up to 22; `farm` region, outside yard plus margin 4, not sand/path. `IslandEngine.ts:3006-3017`. |
| Forest trees | Up to 110; region `forest`, free land, farther than 7 units from beach; types cycle leafy/pine/oak/leafy/pine. `IslandEngine.ts:3018-3031`. |
| Beach palms | Up to 30; sand, not volcanic region, off paths, more than 5 units from beach center. `IslandEngine.ts:3033-3047`. |
| Cedar | Up to 26 forest + 6 plains requests, but tier 3 is gated out on current island index 1. `IslandEngine.ts:3048-3069`, `2623-2624`; max tier 1 is 2 in data. |
| Avallon tree | Up to 5 forest requests, tier 5 and thus gated out on current island 1. `IslandEngine.ts:3070-3083`. |
| Extra plains trees | Up to 10 leafy trees. `IslandEngine.ts:3084-3090`. |
| Stone rocks | Up to 55; forest/plains only, not near paths/beach; spaced via `place`. `IslandEngine.ts:3092-3108`. |
| Ground scatter | Instanced batches grouped into 20-unit cells; grass/flowers, volcanic rubble (260 request count), beach detail (220). `IslandEngine.ts:3125-3159`, `3196-3250`. |
| Herbs | Up to 80; free non-volcano land, outside yard. Individual gatherable nodes. `IslandEngine.ts:3252-3302`. |
| Volcano | Profile rings `[14,0],[11,2.2],[8,5],[6,8],[4.4,10.5],[3.3,11.3],[2.4,10.2]`, 22 angular points each; lava pools up to 9, ore nodes up to 46, charred trees up to 45 requests. Tiers 4-5 are gated out on island 1. `IslandEngine.ts:2682-2784`, `2786-2835`. |
| Enemies | Procedurally placed by region and spacing rules: forest wolves/goblins, volcanic golems/boss, plains stags. Counts and acceptance predicates are in `IslandEngine.ts:3480-3559`. |

“Up to” is intentional: placement can fail within its 400 attempts, and `addTree` can reject a type above the current island tier. Do not treat requested counts as guaranteed final counts.

## 8. Proposed versioned `IslandDefinition`

This is a data-model proposal only; it is not implemented by this phase. The intent is to describe the same geography independently from renderer/gameplay systems while retaining an exact legacy generation mode.

```ts
interface IslandDefinition {
  id: string;                    // "avallon-start-island"
  version: number;               // starts at 1; increment for intentional definition changes
  coordinateSystem: "xz-world-units";
  seed: number;                  // 11
  generator: {
    algorithm: "park-miller-16807-2147483647-v1";
    compatibilityMode: "legacy-initScene-call-order-v1";
    outline: {
      baseRadius: 55;
      lobeAmplitude5: 2.2;
      lobeFrequency5: 5;
      lobeAmplitude11: 1.2;
      lobeFrequency11: 11;
      lobePhase11: 1;
      angularSegments: 220;
      radialDivisions: 42;
      outerSkirtScale: 1.06;
      coastInset: 5;
    };
    terrain: { innerY: 0; coastY: -0.15; skirtY: -1.4 };
  };
  regions: Array<{
    id: "forest" | "plains" | "farm" | "volcano";
    classifier: "legacy-warped-quadrants-v1";
    beachCenterRadius?: number;
    landmarks: Array<{ id: string; x: number; z: number }>;
    placementRules: Array<{
      kind: string; requestedCount: number; minGap: number; margin: number;
      predicateId: string; tierMin?: number; tierMax?: number;
    }>;
  }>;
  anchors: Array<{ id: string; x: number; z: number; kind: string }>;
  paths: Array<{ from: [number, number]; to: [number, number]; halfWidth: number }>;
  baseline: {
    outlineSha256: string;
    regionGridSha256: string;
    placementManifestSha256?: string;
    snapshot: string;
  };
}
```

For the first implementation, `compatibilityMode` must call or exactly reproduce the existing generator and must not reorder random calls. Keep an immutable `v1` baseline and introduce intentional future changes only as `v2` plus a reviewed diff. Prefer explicit stable IDs and recorded coordinates for gameplay-critical resource nodes once the baseline placement manifest has been captured; rendering can later batch those instances without moving their stored coordinates.

## 9. Future Zones without moving geography

The current region classifier already supplies four geographic areas, with beach as a shoreline overlay and house as an interior location. Treat Zones as metadata and activation boundaries layered over this map:

1. Keep the existing island coordinate space, outline, classifier, anchors, and paths authoritative.
2. Define each outdoor Zone by the existing classifier result (`forest`, `plains`, `farm`, `volcano`) and preserve the existing beach predicate as an overlay. Do not redraw or normalize the boundaries.
3. Associate current resources, enemies, NPCs, props, and quests with Zone IDs by their current coordinates and placement predicates.
4. Implement zone loading/unloading later as visibility/activation around existing areas. It must not regenerate the map with a different seed or move any anchor/resource coordinate.
5. Keep `house` as an interior Zone/scene with the current teleport entry/exit coordinates. It is deliberately placed around `ROOM=(200,200)` outside the outdoor island bounds.
6. If a future story needs sub-zones, subdivide metadata inside a legacy region while retaining the parent region assignment and current points.

The classifier's warped quadrant boundaries are not rectangular cuts; use the exact function above for membership rather than drawing new straight zone borders.

## 10. Preservation validation checklist

### Geographic baseline

- [ ] `BEACH=(-27,47)`, `VOLCANO=(30,-31)`, `FARM=(-28,-30)`, and `ROOM=(200,200)` remain unchanged.
- [ ] `edge(a)` coefficients, frequencies, phase, exponent, center, and `atan2(z,x)` usage match this record.
- [ ] Terrain remains `N=220`, 42 radial divisions, outer skirt `1.06`, heights `0/-0.15/-1.4`.
- [ ] Seed remains `11`; PRNG multiplier/modulus/output mapping and random call order remain compatible.
- [ ] `regionOf`, its warped coordinates, quadrant inequalities, and beach override retain current values.
- [ ] Path endpoints, default width, farm yard dimensions, house/door, well, gate, NPCs, and plot coordinate formula match this record.
- [ ] Resource placement predicates, candidate range, 400-attempt cap, spacing rule, type rotation, tier gating, and requested counts remain documented and stable.

### Automated comparison (proposed process)

- [ ] Regenerate 220 outline samples from the current and candidate definitions; require exact equality in floating-point serialization or a strict documented tolerance (suggested `1e-6` world units).
- [ ] Compare the 2-unit region grid in `island-preservation-v1-baseline.json`; require zero mismatched cells. Also compare each anchor coordinate and path endpoint exactly.
- [ ] Once a runtime extraction step exists, compare sorted stable-ID manifests for every tree, rock, herb, pool, enemy home, and other fixed procedural placement; require zero coordinate changes for preservation-only changes.
- [ ] Compare the source-derived SVG or a canonical top-down runtime minimap screenshot. Use the same camera, viewport, graphics settings, and map overlay for any runtime screenshot pair.
- [ ] Keep intentional geographic edits in a new IslandDefinition version with an explicit reviewed diff; do not overwrite the `v1` baseline.
- [ ] Record project commit/revision, generator version, seed, renderer settings, and snapshot hash with each future comparison.

### Current baseline coverage

The included JSON can validate outline vertices, classifier output, beach classification, and listed anchor coordinates. A runtime resource-placement manifest and canonical game screenshot have **not** been captured in this inspection-only step. The SVG is a generated map schematic, not a claim that all live scene details were photographed.
