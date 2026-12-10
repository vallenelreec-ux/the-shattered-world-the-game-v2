# Shattered World — Project Knowledge Report

**Audit date:** 2026-12-05  
**Scope:** Read-only inspection of the current working tree. This report describes the code as it exists now, including uncommitted changes already present before this audit. It does not claim that every gameplay path was exercised in a running browser.

## Executive summary

Shattered World (also called Avallon World in source and older documents) is a browser-based, single-player island survival RPG. React renders the account/start screens, HUD and modals; a single large Three.js `IslandEngine` builds and updates the world, player, enemies and interactions. `GameStore` owns persistent progression and most gameplay data. The island is a deterministic, procedural scene generated with seed 11, while its geography and region rules are also described by source-side helpers and preservation documents.

The project already contains a broad playable loop: local accounts and character slots, three classes, combat and skills, enemy encounters, NPC quests, gathering, crafting/cooking, farming, equipment, a chest, consumables, death/respawn, minimap, settings, Arabic/English UI, and save/load. The strongest architectural risk is that a large amount of simulation, rendering, AI, interaction and combat orchestration still resides in `src/game/IslandEngine.ts` (5,697 lines at audit time). A second risk is multiple class definitions: `src/game/data.ts` is the source for live stats and skills, while `src/gameplay/classes/*.ts` supplies model/animation selection and contains different illustrative stat values. Use the former for balance claims and the latter only for visual configuration.

The current working tree has pre-existing modified and untracked files. They were left untouched. This report is the only file created for this audit.

## 1. Project overview and runtime

### Technologies

| Area | Current implementation |
|---|---|
| UI | React 19, React DOM, TypeScript 7, Tailwind CSS 4, Motion, Lucide React |
| 3D | Three.js 0.187, WebGLRenderer, GLTFLoader, AnimationMixer |
| Build/dev | Vite 8; local development server is configured on port 3000 |
| Browser data | `localStorage`; no server-backed account or save API found in the inspected game flow |
| Other dependencies | `@google/genai`, Express and dotenv are declared; their role in the playable client was not established in this audit |

### Important directories and entry points

- `src/main.tsx` mounts the React application.
- `src/App.tsx` owns account/game page transitions, the `GameStore`, the `IslandEngine` lifecycle, HUD snapshots and modal wiring.
- `src/components/` contains `StartScreen`, `HudOverlay`, `GameModal`, inventory UI, joystick and class model preview.
- `src/game/` contains the engine, store, game data/types, derived stats, local accounts, models, animation integration, sound/VFX, benchmark and runtime manifest helpers.
- `src/gameplay/classes/` contains visual class definitions (model URL, weapon attach node, clip map and preview-oriented stats).
- `src/gameplay/enemies/stats.ts` is the enemy tuning table.
- `src/world/` contains geography and zone metadata helpers.
- `src/anim/` contains the Fikit animation JSON loader and Three.js clip adapter.
- `public/assets/` contains bundled GLB files, JSON animation sets, reference HTML/JS and documents.
- `docs/` contains preservation, class, animation, zone, performance, inventory and planning records.

### Startup and frame loop

`App` starts on the account/start screen. Entering a character creates a `GameStore` for that slot's save key and mounts `IslandEngine` into the stage element. Leaving the game saves the store and unmounts the engine. `IslandEngine.initScene()` creates the renderer, scene, camera, lights, terrain and entities; the Three.js renderer's `setAnimationLoop` advances simulation and renders continuously. Frame delta is capped at 50 ms. HUD state is emitted on a roughly 100 ms cadence.

The renderer uses an orthographic camera for the isometric view, enables shadows with a 1024² directional-light shadow map, and caps pixel ratio at 1.75. Keyboard (WASD/arrows), pointer-to-move, mouse/touch, analog joystick and virtual keys feed the same engine. Mobile support is therefore present at the input/layout level, but a validated Android performance baseline is still missing (see Performance).

### PC and Android

The game is a browser/WebGL app and exposes touch/joystick controls. Desktop keyboard/mouse and Android touch are intended runtime paths. The repository contains PC benchmark captures, but the benchmark instructions explicitly say three valid foreground Android captures remain outstanding. Platform support should be described as implemented at the input/rendering level and not yet performance-validated on Android.

## 2. Gameplay systems inventory

“Implemented” means source behavior exists; it does not imply every edge case has been play-tested in this audit.

| System | Status | What it does and dependencies | Main files / limitations |
|---|---|---|---|
| Local accounts and character slots | Implemented | Browser-local username/password records; up to three character slots per account; each slot has a separate save key. First account can adopt an older save as “Previous Character.” | `src/game/accounts.ts`, `src/components/StartScreen.tsx`, `src/App.tsx`. No server identity/sync. Password derivation uses Web Crypto PBKDF2 when available and a custom fallback otherwise; this is local convenience, not server-grade account security. No delete/rename slot operation was found in the store API inspected. |
| Player movement | Implemented | Keyboard, virtual key, joystick and pointer navigation; collision/terrain checks happen in engine update logic. Crouch changes movement and enemy detection. | `IslandEngine.ts`, `HudOverlay.tsx`, `LdoeJoystick.tsx`. Movement, collision, and entity update remain coupled in the engine. |
| Camera / minimap | Implemented | Orthographic isometric follow camera with close/wide view setting; canvas minimap displays current island and player position/region. | `IslandEngine.ts`, `HudOverlay.tsx`. Map is based on the one island and is not a world-map/streaming system. |
| Classes and derived player stats | Implemented | Knight, Assassin and Mage stats are combined with level, equipment, set bonuses and modifier pipeline. | `data.ts`, `derivedStats.ts`, `store.ts`, `gameplay/classes/*.ts`. See deep reference below; visual class stats differ from live gameplay stats. |
| Basic combat and damage | Implemented | Player attacks resolve against enemy defense, then stealth/crouch/crit modifiers; enemies can attack, stagger, slow, be stunned, knocked back and killed. | `IslandEngine.ts`, `store.ts`, `data.ts`, `gameplay/enemies/stats.ts`. Combat target entity is still named `WolfEntity` despite handling multiple enemy kinds. |
| Active skills and Ultimates | Implemented | Three active skills per class plus class Ultimate gauge/activation. Skills use resource, cooldown, hit/projectile/strike queues, VFX and clip mappings. | `data.ts`, `IslandEngine.ts`, `fikitHero.ts`, `vfx.ts`, `types.ts`. Several skill descriptions are aspirational/approximate; e.g. Shadow Step description says evades hits but inspected implementation is a dash plus temporary stealth/aggro reset, not explicit invulnerability frames. |
| Enemies and AI | Implemented | Shadow Wolves, Forest Goblins, Lava Golems, Elder Lava Golem and passive Plains Stags have stats, detection, chasing/leashing, attacks/death and timed home respawn. | `gameplay/enemies/stats.ts`, `IslandEngine.ts`. The actor logic is in the large engine; a separate general-purpose AI framework was not found. |
| NPCs and interactions | Implemented | Three named NPCs provide dialogue/quest interactions; context interaction also serves world objects. | `data.ts`, `IslandEngine.ts`, `GameModal.tsx`. NPC behavior is primarily static interaction/dialogue rather than schedules or simulation. |
| Quests and progression | Implemented | Main/side/daily quest definitions, objective events, prerequisites, turn-ins, rewards, player XP/levels and skill points. | `data.ts`, `store.ts`, `IslandEngine.ts`, `GameModal.tsx`. Player max level is 20; profession/farm/craft caps are separately defined. |
| Inventory, gear and consumables | Implemented | Item quantities, categories, equipment tiers/lines, three active skill slots, one quick consumable pocket and character inventory UI. | `types.ts`, `data.ts`, `store.ts`, `LdoeInventoryView.tsx`, `GameModal.tsx`. Inventory/equipment data shares the general save object. |
| Gathering and resource nodes | Implemented | Trees, ore and herb nodes have distance/action checks, drops and profession XP; resource tiers are gated by character/island progress. | `IslandEngine.ts`, `data.ts`, `store.ts`. World object placement and action resolution are coupled to island construction/update. |
| Crafting, cooking and selling | Implemented | Recipe tables consume resources and award products/XP; cooking uses indoor workstations; selling and seed purchases update inventory/gold. | `data.ts`, `store.ts`, `IslandEngine.ts`, `GameModal.tsx`. Recipe data is hard-coded. |
| Farming and water | Implemented | 24 plot states, planting, watering, growth-time advancement, harvesting and plot unlocks. | `data.ts`, `store.ts`, `IslandEngine.ts`, `GameModal.tsx`. Growth is store/time based; no separate simulation service. |
| Chest/storage | Implemented | Chest array with capacity/unlock costs and deposit/withdraw operations. | `store.ts`, `GameModal.tsx`. It is local per character save. |
| Death and respawn | Implemented | On zero HP, player falls and after ~3 seconds respawns indoors beside the bed with full HP and resource reset. | `IslandEngine.ts`. Player position, region and save persistence are separate concerns; runtime respawn is not a server checkpoint. |
| Save/load and migration | Implemented | JSON state in localStorage, default-merging, legacy item-key read, plot ID backfill, gear migration and old save adoption. | `store.ts`, `accounts.ts`. Skill ranks/loadout are deliberately rebuilt from the currently selected class kit during load, so older skill configurations are not preserved as-is. |
| HUD, menus and localization | Implemented | React overlays show health/resource/XP, quests, minimap, actions and settings; Arabic and English translations/RTL-LTR switching exist. | `HudOverlay.tsx`, `GameModal.tsx`, `StartScreen.tsx`, `i18n.ts`, `App.tsx`. Some labels/engine hints are direct strings; localization coverage should be audited whenever adding text. |
| Audio and VFX | Implemented | SFX helpers and pooled/reused combat effects for projectiles, impacts, rings, particles and shadow motes. | `sfx.ts`, `vfx.ts`, `IslandEngine.ts`. Browser audio behavior depends on user gesture/settings; no full audio-content audit performed. |
| World/island generation | Implemented | Seeded procedural terrain, regions, props/resources/enemies with fixed landmarks and an interior room. | `IslandEngine.ts`, `islandGeography.ts`, `zones.ts`, preservation docs. Runtime stream is sensitive to call order. |
| Zones / multiple islands | Partially Implemented | Six region/zone labels and landmarks overlay the existing geometry. Island index/tier rules exist for resources. | `zones.ts`, `islandGeography.ts`, `IslandEngine.ts`, `data.ts`. No connected multi-island travel, streaming, or multiple independently generated worlds were found. |
| Weather / environment | Partially Implemented | Lighting, sea plane, volcano/lava and ambient terrain exist. | `IslandEngine.ts`. A full dynamic weather/day-night system was not found in inspected implementation. |
| Asset loading and animation | Implemented | GLB hero/class previews, JSON animation clips retargeted by bone-name tracks, procedural Three.js models for most world actors/props. | `fikitHero.ts`, `fikitAnim.ts`, `models.ts`, `gameplay/classes/*.ts`. External skeleton compatibility is not proven solely by names; see asset inventory. |
| Performance collection | Implemented | Development-only renderer sampler and runtime placement manifest exporter. | `islandBenchmark.ts`, `islandRuntimeManifest.ts`, `IslandEngine.ts`. Collector reports Three.js geometry/texture counts, not GPU bytes. |
| Instancing / LOD / culling | Partially Implemented | Ground scatter batches use `InstancedMesh`; some entities disable frustum culling for correctness. | `IslandEngine.ts`, `fikitHero.ts`. No general LOD or broad scene streaming/zone culling system was found; only selected scatter is instanced. |

## 3. Class and combat reference

### Live gameplay stat source of truth

For gameplay numbers use `src/game/data.ts` (`CLASSES`, `SKILLS`, weapons and gear tables), `src/game/derivedStats.ts` (`calculateDerivedStats`) and `src/game/store.ts` (`getDerivedStats` plus compatibility getters). `src/gameplay/classes/knight.ts`, `assassin.ts`, and `mage.ts` are a separate visual/model/animation configuration. Their `stats` blocks do not drive the live combat calculation and should not be quoted as live values.

The architecture currently routes live stat reads through one derived-stat function. It supports class profile, level growth, gear, set bonuses and generic flat/percent modifiers, including the future-passive insertion point. No passive skills currently feed modifiers. This audit did not rerun the previous stat equivalence verifier; the untracked architecture report records an earlier verification, and the code is present in the current tree.

### Shared live formulas

Values below are for level 1 or 20 **without gear, set bonuses, temporary modifiers, or starter equipment flags**. Runtime saves may differ due to equipped items. “Attack bonus” is added to base basic-attack damage; it is not by itself the final post-defense hit.

| Live stat | Current calculation |
|---|---|
| Base HP | `100 + 6 × (level−1) + class HP + helmet/armor HP`, then physical set HP percent and modifiers, rounded |
| Attack bonus | `floor(0.8 × levelOffset) + weapon/class bonuses`, gear/set percentages and modifiers, rounded |
| Basic hit before attack bonus | `18 + floor(1.4 × levelOffset)` |
| Defense | `5 + floor(0.5 × levelOffset) + class defense + armor defense` (magic armor line applies 0.75 to armor defense) |
| Damage reduction | `defense / (defense + 60)` |
| Critical chance | `5% + 0.25 percentage points × levelOffset + class bonus`, clamped 0–65% |
| Critical damage | ×1.5 baseline |
| Speed | `1 + class speed + boots speed`; tier boots capped at +0.15; starter boots +0.05 |
| Cooldown reduction | class + qualifying set bonus + modifiers, clamped 0–40% |
| Aura | max 100; class resource for Knight and Assassin |
| Mana | `100 + 5 × levelOffset + class bonus + magic gear contribution`; Mage uses Mana |
| Runtime resource flow | Mana regenerates 5.5/sec; Aura decays 4.5/sec after 10 sec out of combat. Successful basic hits grant +12 Ultimate charge; active skills grant +18. |

### Base values by class

| Class | Level | Max HP | Attack bonus | Basic hit before mitigation | Defense / reduction | Crit chance | Crit damage | Speed | Resource |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Knight | 1 | 155 | 8 | 26 | 17 / 22.1% | 5% | ×1.5 | 1.00 | Aura 100 |
| Assassin | 1 | 115 | 12 | 30 | 7 / 10.4% | 20% | ×1.5 | 1.10 | Aura 100 |
| Mage | 1 | 115 | 15 | 33 | 7 / 10.4% | 9% | ×1.5 | 1.02 | Mana 140 |
| Knight | 20 | 269 | 23 | 67 | 26 / 30.2% | 9.75% | ×1.5 | 1.00 | Aura 100 |
| Assassin | 20 | 229 | 27 | 71 | 16 / 21.1% | 34.75% | ×1.5 | 1.10 | Aura 100 |
| Mage | 20 | 229 | 30 | 74 | 16 / 21.1% | 23.75% | ×1.5 | 1.02 | Mana 235 |

### Class kits and actual mechanics

Damage/rank values below are pre-enemy-mitigation values from skill data and engine hit handling. Cooldowns can be reduced by current derived cooldown reduction. Ranks are 1–3.

| Class / skill | Cost / cooldown | Rank scaling and behavior | Unlock |
|---|---|---|---|
| Knight — Shield Bash | 20 Aura / 5.0 s | 28 + 8/rank after first; frontal hit, 2 s stun | Class active skill; ranks via skill progression |
| Knight — Fortress | 30 Aura / 16 s | duration 4 + 1 s per rank; 60% incoming damage reduction; restores 15 Aura | Same |
| Knight — Blade Storm | 35 Aura / 11 s | Three hits, each 16 + 5/rank; timed combo | Same |
| Knight — Earth Cleave (Ultimate) | Full Ultimate charge; no skill-resource cost/cooldown | Base 92 + 3 per player level above 1 plus attack bonus through hit handling; radius 4.6; 620 ms hit; 2.5 s stun; 60% shield for 6 s | Ultimate gauge |
| Assassin — Lightning Stab (`double_stab`) | 20 Aura / 3.5 s | 22 + 7/rank then engine ×1.55; short frontal hit | Class active skill; ranks via skill progression |
| Assassin — Shadow Step | 25 Aura / 7 s | moves up to 4.2 units if destination passes island test; stealth 1.2 s + 0.5 s × rank; clears nearby wolves' anger. No explicit damage immunity frame was found. | Same |
| Assassin — Ghost Dagger (`throwing_dagger`) | 22 Aura / 4.5 s | 30 + 9/rank; projectile pierces and slows for 2.5 s | Same |
| Assassin — Shadow Veil (Ultimate) | Full Ultimate charge; no skill-resource cost/cooldown | Activates 5 s stealth. First successful player damage instance gets ×2 and ends stealth; expiry also ends the pending multiplier. Ally-source damage is excluded. Re-activation while stealthed is blocked. Purple motes are emitted every 260 ms. | Ultimate gauge |
| Mage — Arcane Bolt | 18 Mana / 3.0 s | 34 + 10/rank projectile, 2.2 AoE radius | Class active skill; ranks via skill progression |
| Mage — Pyroblast | 32 Mana / 7.5 s | 40 + 12/rank; 4.2-radius local blast, hit at 240 ms | Same |
| Mage — Aether Barrier | 25 Mana / 16 s | duration 5 + 1 s/rank; 50% reduction; heals fixed 25 HP | Same |
| Mage — Meteor (Ultimate) | Full Ultimate charge; no skill-resource cost/cooldown | Base 92 + 3 per level above 1 +25; strike after 900 ms, radius 4.8 | Ultimate gauge |

Ultimate charge is reset on activation. Skill cost/cooldown and Ultimate activation are handled in `IslandEngine.triggerSkill()` / `triggerUltimate()`; Ultimate uses the `ultCharge` runtime field. Basic hit grants 12 charge, and an active skill activation grants 18. The persisted save schema does not include Ultimate charge or an Ultimate ID.

### Damage, buffs and weaknesses in implementation

Enemy defense mitigation is `enemyDef / (enemyDef + 55)`, then damage is rounded with a minimum of 2. For player hits, Assassin stealth doubling is applied before crouch and natural critical checks; stealth consumes on first successful non-ally damage. Crouching instead gives +25% on next player hit and consumes crouch; otherwise the random critical check uses the live derived chance and ×1.5 baseline. `heavy` attack flag also marks the event as critical in presentation, not necessarily through a separate damage multiplier. Player damage reduction is derived from player defense as shown above; active shields use their own 50% or 60% reduction and time window.

Equipment affects live stats through tier gear, physical/magic lines, armor set thresholds and weapon attack. Temporary HP buff contributes a +10% max-HP modifier while active. The shared modifier representation is designed for future passives, but no passive tree or passive skill behavior is implemented.

### Animation connection and Shadow Veil audit

`src/gameplay/classes/*.ts` defines clip names and class model GLBs. `src/game/fikitHero.ts` loads GLB and JSON clips, while `src/anim/fikitAnim.ts` maps bone quaternion tracks and hips deltas into Three.js animation clips. Attack/skill actions call `hero.userData.attack(...)` from the engine.

Current source references use `shadow_veil`; a source-wide search found no remaining `shadow_dance` reference. `UltimateId` is a TypeScript union, and the per-class ultimate ID is source configuration rather than persisted save data, so the rename has no observed serialized-ID migration impact. Saves persist class, level, gear, ranks/loadout and progression, not an ultimate identifier.

The Assassin visual config still maps `ultimate: 'Slide'`, but `triggerUltimate()` has a dedicated `shadow_veil` early-return before the generic Ultimate attack animation. Therefore the configured Slide clip is stale for the current Ultimate behavior and is not invoked by that path. Shadow Veil's stealth visibility is applied through `setVisualBuffs({stealthed})`, with purple shadow motes from VFX. There is still a brief activation shockwave and burst in addition to the persistent subtle motes; the engine code should be treated as authoritative over a simple textual expectation of “subtle particles.”

## 4. World, island and exploration

### Geography and generation

The terrain and scene are procedurally built in `IslandEngine.initScene()`; geography helpers live in `src/world/islandGeography.ts`. The older detailed record is `docs/ISLAND-PRESERVATION.md`, with source-derived SVG and JSON baselines. Current `data.ts` anchors are beach `(-27,47)`, volcano `(30,-31)`, farm `(-28,-30)`, room `(200,200)`.

The legacy island outline uses the seed-11 local Park–Miller-style random stream and a polar radius approximately `55/(cos⁴(a)+sin⁴(a))^0.25 + 2.2sin(5a) + 1.2sin(11a+1)`. The region classifier warps coordinates and assigns forest/plains/farm/volcano quadrants; beach is a shoreline/near-spawn overlay and house is a remote interior scene. See the preservation document for exact inequalities, terrain rings, path endpoints and anchor positions.

Scene setup uses deterministic `rand()` calls for placements and variation, but gameplay combat uses `Math.random()` for critical checks. Thus “seed 11” applies to scene generation, not every random gameplay event. Placement helper tries up to 400 samples in `[-61,61)` and enforces island margin, region/predicate and spacing; requested counts may not all be accepted. The v1 runtime manifest and comparison scripts capture the generated placement set. The previous campfire removal is an intentional user-approved change documented in preservation notes; it does not imply the whole original map was regenerated.

### Regions, landmarks and access

The current named zones are beach, forest, plains, farm, volcano and house. `zones.ts` adds labels, danger metadata and 12 landmarks on top of existing geometry; it explicitly does not redefine collision or terrain boundaries. The interior room is placed remotely around `(200,200)` and entered/exited via teleport-style doorway handling. The player can use HUD navigation to farm and minimap labels to identify current region. No second traversable island or world streaming system was found.

Enemy placement is region-specific: wolf/goblin content is associated with forest, stags with plains, and golems/boss with volcano. NPC anchors include Elder Adrik near beach, Salem near farm and Arthur around `(4.5,8.5)`. Resource tier maxima are gated by island index; current game data has a single current island context, so future islands are an intended extension, not a fully implemented travel layer.

### Preservation requirements for future expansion

Preserve seed and random call order when exact procedural placement matters; preserve outline formula, 220 angular samples, radial terrain topology, region classifier, beach override, paths, farm plot order/formula, landmark coordinates and current runtime manifest. Add future islands/zones as explicit versioned definitions and metadata/activation around existing geography; do not silently reshape or reseed the start island.

## 5. Asset and animation inventory

### Bundled project assets

At audit time `public/assets/` contains 29 files: 13 GLB, 2 animation JSON sets plus one animation manifest, and 13 reference/license/document/HTML/JS files. The 13 GLB split into 11 under `characters/` and 2 under `creatures/`:

- Playable class visual models: `human-knight.glb`, `human-assassin.glb`, `human-mage.glb`.
- Other character/prop GLBs: `human-warrior.glb`, `elf-hunter.glb`, `hooded-staff-acolyte.glb`, `adventurer-backpack.glb`, `magic-wand.glb`, `living-wood-druid-staff.glb`, `recurve-hunting-bow.glb`, `stiletto-dagger.glb`.
- Creature GLBs: `minotaur-base.glb`, `alpine-ibex-base.glb`.
- Animation files: `animations/combat.json` (~808 KB), `animations/sneak.json` (~91 KB), `animations/manifest.json`.

Runtime use is narrower than the bundled inventory. `FikitHero` defaults to `human-warrior.glb`; selected classes use the class visual definitions for human Knight/Assassin/Mage and attach-node/clip configuration. Animation data is loaded from the two local JSON sets. Most island vegetation, resources, NPCs and enemy visuals are generated from procedural Three.js geometry/materials in `models.ts` and `IslandEngine`, rather than one GLB per actor. The Alpine Ibex and Minotaur GLBs are present but were not confirmed as current live island actors by the inspected spawn code.

`docs/ASSET_INVENTORY.md` is a separate audit of the external `/home/elreec/Downloads/fikit` asset pack (443 files, including 195 GLBs); it is not the count of bundled/runtime project assets. Avoid mixing those inventories.

### Compatibility and limitations

The clip adapter binds named bones such as `Hips` and builds quaternion tracks. This is not general retargeting across arbitrary skeletons. The player GLBs and current clip set are intended to share compatible humanoid bone naming; compatibility of unused external GLBs is not proven by file presence alone. Class visual configuration references clip names such as `Slide`, but this audit did not validate each name against clip payload or visually replay every action. In particular, Assassin Ultimate currently has a stale `Slide` mapping because Shadow Veil returns before animation playback.

The external asset-pack inventory reports triangle/joint/clip counts per asset but should be used only when reasoning about that separate source folder. This report does not reinterpret external asset metadata as game runtime content.

## 6. Technical architecture and performance

### Rendering, simulation, collisions and object lifetime

`IslandEngine` owns the renderer, scene, camera, terrain, player controller, interactables, enemy actors and the render/update loop. `GameStore` provides persisted state and derived player stats. React is used for UI, not as the simulation loop. Water vertex positions animate in the frame loop. Basic collision and region/path/building checks are custom distance/geometric tests; no standalone rigid-body physics engine was found.

Ground scatter has `InstancedMesh` batches grouped into spatial cells. Other world objects are individual meshes/groups and entities are updated in the main loop. A targeted frustum-culling override is present on loaded hero meshes. No general LOD framework was found. `dispose()` stops the animation loop, removes listeners, disposes VFX/nameplate/renderer resources and removes the renderer canvas. Full per-material/geometry disposal coverage for every procedural scene object was not established by this audit and is a candidate for a focused lifetime review.

Enemy AI and combat update are co-located in `IslandEngine`; enemy stats are extracted as pure data. The benchmark and manifest exporters attach development-only global functions and are cleared on engine disposal.

### Measured performance evidence

`docs/PERFORMANCE-BENCHMARK.md` records three valid 60-second PC runs: median per-run average 43.83 FPS, 372 draw calls and 403,335 triangles; median p95 frame time 33.4 ms; median maximum frame time 116.7 ms. This is a single idle-beach benchmark scenario, not a combat or traversal profile. A post-refactor capture document exists, but comparisons should be made against same-device/same-scenario captures. Three.js renderer geometry/texture counts are not GPU memory bytes; `performance.memory` is browser-dependent.

Android does not yet have the required three valid foreground captures. Therefore mobile performance is **Needs Verification**. Observed draw-call and geometry-count variance during runs is attributed in the benchmark notes to entities/effects spawning and despawning; it is a measured limitation of repeatability, not proof of a specific performance bottleneck.

## 7. Save system and data safety

### Storage and contents

`GameStore.save()` serializes `GameSaveState` JSON into localStorage. Legacy default key is `island-farm`; account slots use `shattered-world.character-save...`, while account metadata is stored under `shattered-world.local-accounts.v1`. Saved state includes gold/items/chest/capacity, plots/well, profession and player XP/levels, class/weapon, equipment/gear, buff timestamp, skill ranks/loadout/points, quests and settings/visited regions.

Runtime-only values such as current HP, current resource, enemy positions, player coordinates, Ultimate charge, active stealth timer and animation state are not fields in the inspected save type. World seed/placement are regenerated from code on scene initialization.

### Loading and migrations

`loadGameState()` starts with fresh defaults and merges parsed data, backfills item/craft/gear/settings fields, preserves legacy sword/boot tiers, restores old item keys, normalizes chest/plots and fills plot IDs. It handles daily quest date rollover. Importantly, the loader reconstructs current class kit skill ranks/loadout for the saved class instead of preserving older ranks/loadouts. `accounts.ts` can copy a legacy save into the first character slot while keeping the legacy source key.

### Identifier compatibility risks

- `playerClass`, item IDs, weapon IDs, quest IDs, plot IDs and skill IDs are persisted or participate in save interpretation. Renaming them requires explicit migration/alias handling.
- Ultimate IDs are source config/type data and were not found in serialized `GameSaveState`; the current `shadow_dance` → `shadow_veil` rename therefore has no observed save migration requirement.
- Changing region IDs, plot ordering, item catalog entries or gear tier semantics may reinterpret saved progress even if JSON still parses.
- Because local saves have no server backup/sync, destructive migration errors can be difficult to recover from; maintain a copyable/exportable backup path before broad schema changes.

## 8. Development status

| System | Status | Evidence / files | Remaining work |
|---|---|---|---|
| Browser game shell and account entry | Implemented | `App.tsx`, `accounts.ts`, `StartScreen.tsx` | Server-backed identity/cloud save is not present; decide if ever needed. |
| Single island terrain and region generation | Implemented | `IslandEngine.ts`, `islandGeography.ts`, preservation docs | Preserve seed/call order and manifests for future changes. |
| Current geographic Zones | Implemented | `zones.ts`, `islandGeography.ts` | Activation/streaming and multi-island links not implemented. |
| Knight / Assassin / Mage live kits | Implemented | `data.ts`, `IslandEngine.ts`, `derivedStats.ts` | Continue balance review without conflating visual profiles. |
| Unified live stat calculation | Implemented | `derivedStats.ts`, `store.ts`, `UNIFIED-STAT-ARCHITECTURE.md` | Future passives need explicit source data and equivalence regression coverage. |
| Passive skill tree | Not Implemented | No passive definitions/activation tree found; modifier hook exists | Design unlock/storage/UI and stacking rules; no passive effect should be assumed. |
| Enemy behavior and respawn | Implemented | `IslandEngine.ts`, `gameplay/enemies/stats.ts` | Separate AI system is not present; test boss phase and edge cases as needed. |
| Quest/profession/farm/crafting loop | Implemented | `data.ts`, `store.ts`, `IslandEngine.ts` | Automated gameplay regression suite absent in package scripts. |
| Local save and migrations | Implemented | `types.ts`, `store.ts`, `accounts.ts` | Add export/backup and migration tests before schema changes. |
| Runtime asset animation coverage | Partially Implemented | `fikitHero.ts`, `fikitAnim.ts`, class visual files, asset files | Verify every configured clip visually; fix stale Assassin `Slide` mapping when authorized. |
| Performance benchmark | Partially Implemented | `islandBenchmark.ts`, `docs/performance/*` | Complete Android baseline and add repeatable combat/traversal scenarios. |
| General LOD / world streaming | Not Implemented | Selected scatter instancing exists; no general system found | Only pursue after benchmark identifies need. |
| Full dynamic weather/day-night | Not Implemented | Environment code has lighting/water/lava, no full system found | Confirm product scope before adding. |
| Browser/mobile runtime validation | Needs Verification | WebGL, touch and joystick code exists | Test current browser matrix and physical Android devices. |
| Full visual quality of every bundled model/clip | Needs Verification | GLBs and clip manifests exist | Open/replay each in project-compatible runtime; inventory alone is insufficient. |

## 9. Architecture dependency map

```text
StartScreen / local accounts
        │ selects saveKey + class
        ▼
GameStore ── load/save ── localStorage
   │    │
   │    ├── items / gear / set bonuses ──► calculateDerivedStats
   │    │                                      │
   │    ├── skills / quests / XP / farm        ├── HUD stat reads
   │    │                                      └── combat stat reads
   ▼
IslandEngine ── movement / collision / gathering / NPC interaction
   ├── enemy AI ── combat hit resolver ── XP/items/events ──► GameStore
   ├── class skill/Ultimate handlers ──► resource + cooldown + VFX + animation
   ├── islandGeography / zones ──► placement, region label, landmarks
   ├── procedural models + GLB/JSON loaders
   └── frame update ──► Three.js renderer / HUD snapshots

HudOverlay / GameModal ◄── App ◄── GameStore + IslandEngine callbacks
```

### Critical high-connectivity files

- `src/game/IslandEngine.ts`: scene construction, player movement, collision, object interaction, combat, skills, AI, update loop and disposal.
- `src/game/store.ts`: progression, derived-stat adapter, items, gear, skills, quests, farming, crafting and persistence.
- `src/game/data.ts`: class/skill/item/quest/economy/landmark content.
- `src/game/types.ts`: save and content contracts; changing IDs/types can affect several systems.
- `src/game/derivedStats.ts`: shared current player stat pipeline.
- `src/game/fikitHero.ts` + `src/anim/fikitAnim.ts`: player visual and animation boundary.
- `src/App.tsx`: lifecycle and state bridge between UI, store and engine.

## 10. Risks, limitations and safe development order

### Architectural risks grounded in source

1. **Large engine ownership surface:** 5,697 lines combine scene, game loop and many gameplay systems, so an apparently local edit can affect RNG order, rendering, input or combat.
2. **Duplicate class concepts:** live gameplay class values and visual class profile values differ. A new feature must use one explicit source per concern.
3. **Seeded generation order:** the local RNG is shared by procedural scene work; adding an earlier random draw can shift downstream placements even if seed remains 11.
4. **Save identifiers and silent kit rebuild:** item/class/skill/quest IDs are save-sensitive, and loader intentionally reconstructs skill ranks/loadouts. Migration behavior deserves automated fixtures.
5. **Animation mapping drift:** a visual clip name may remain configured after its behavior stops invoking it; Shadow Veil/`Slide` is a concrete example.
6. **Platform evidence gap:** PC idle baseline exists; Android baseline and non-idle scenario evidence do not.
7. **Automated gameplay coverage:** package scripts expose typecheck/build and zone/manifest checks, but no general test script is declared. The project can typecheck/build without proving combat/gameplay flows.

### Recommended safe sequence

1. Treat this report, the island baseline/manifest, class design and unified-stat document as the reference set; reconcile any stale documents against source before making decisions.
2. Add focused data-driven verification for save migration, class stat outputs, skill costs/cooldowns and island manifest before expanding systems. Keep these read-only checks deterministic and avoid introducing random calls into scene construction.
3. Complete same-scenario PC and physical Android benchmarks; add one defined traversal/combat scenario before choosing optimizations.
4. Fix or explicitly accept verified animation mapping gaps such as the unused Assassin Ultimate clip, then validate each class action visually.
5. Implement passive skills only after the stat modifier contract, save schema and unlock/progression rules are agreed; reuse the shared modifier pipeline.
6. Refactor `IslandEngine` in small behavior-preserving extractions only after capturing outputs and checks, keeping each step auditable.
7. Extend the world by versioned island/zone definitions and explicit travel/activation boundaries while retaining the start-island baseline.

These are recommendations only; no code or plan was implemented by this report.

## Important source files

| Concern | File |
|---|---|
| App lifecycle | `src/App.tsx` |
| Scene and gameplay engine | `src/game/IslandEngine.ts` |
| Store, progression, save and load | `src/game/store.ts` |
| Accounts and slots | `src/game/accounts.ts` |
| Live classes, skills, gear, quests and economy | `src/game/data.ts` |
| Shared stat pipeline | `src/game/derivedStats.ts` |
| Save/content types | `src/game/types.ts` |
| Visual class model/clip configuration | `src/gameplay/classes/` |
| Enemy tuning | `src/gameplay/enemies/stats.ts` |
| Geography and zone metadata | `src/world/islandGeography.ts`, `src/world/zones.ts` |
| Player GLB/animation integration | `src/game/fikitHero.ts`, `src/anim/fikitAnim.ts` |
| Models and VFX | `src/game/models.ts`, `src/game/vfx.ts` |
| HUD and dialogs | `src/components/HudOverlay.tsx`, `src/components/GameModal.tsx` |
| Performance and placement capture | `src/game/islandBenchmark.ts`, `src/game/islandRuntimeManifest.ts` |
| Island baseline | `docs/ISLAND-PRESERVATION.md`, `docs/island-runtime-manifest.json` |
| Existing performance evidence | `docs/PERFORMANCE-BENCHMARK.md`, `docs/performance/` |
| Existing class references | `docs/CLASS-DESIGN.md`, `docs/CLASS-ANIMATIONS.md`, `docs/UNIFIED-STAT-ARCHITECTURE.md` |

## Audit boundaries

This was a source/document audit, not a full browser play-through, mobile-device test, exhaustive GLB/clip replay, security review, or formal proof of all save migration cases. Statements about behavior are tied to the current source and checked documents. External asset-pack counts are clearly separated from bundled project counts. No assumptions are presented as verified runtime facts where source was insufficient.
