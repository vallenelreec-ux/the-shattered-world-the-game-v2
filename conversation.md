# Shattered World — Shared Project Memory (`conversation.md`)

> **Mandatory Constitution:** Read [`AGENTS.md`](./AGENTS.md) before editing anything in this repository.
> **Rule:** Never delete or rewrite historical reports below. Append new reports to **Section 10** using the mandatory template in `AGENTS.md`. Update Sections 1–9 only with facts verified directly from current code or explicit Game Director approvals.
> **Status Key:** `APPROVED` · `IMPLEMENTED` · `VERIFIED` · `IN PROGRESS` · `PROPOSED` · `BLOCKED` · `DEPRECATED`

---

## 1. Project Identity and Current Direction

- **Game Name:** **Shattered World** (`APPROVED` — formerly *Avallon World*, still used as the original island name and internal manifest/symbol prefix `__AVALLON_*`).
- **Repository:** `vallenelreec-ux/the-shattered-world-the-game-v2`
- **Core Concept:** Browser-based, single-player 3D isometric survival RPG built with Three.js, React, TypeScript, and Vite (`IMPLEMENTED`).
- **Design Authority:** The repository owner / user is the **Game Director** and holds final authority on all design, balance, asset, and roadmap decisions (`APPROVED`).
- **Active Direction:**
  1. Preserve Starter Island (Island 1, `seed = 11`) geography and procedural layout (`APPROVED`).
  2. Three playable classes chosen at character creation: **Knight**, **Assassin**, and **Mage** (`APPROVED`, `IMPLEMENTED`).
  3. Expand safely toward multi-island play (repairing the beach boat with Island 1 resources to unlock Island 2; backpack-only travel while Farm and Chest stay on Island 1) with pluggable `IslandWorldAdapter` hooks ready for custom island imports (`APPROVED`, `IMPLEMENTED`, `VERIFIED` at store/registry/UI level).
  4. Stabilize architecture via modular refactoring, deterministic verification suites, code splitting, and cross-device PC + Android benchmarking (`IN PROGRESS`).

---

## 2. Approved Architecture and Technical Decisions

| Decision | Status | Details & Evidence |
|---|---|---|
| **Starter Island Preservation (`seed=11`)** | `APPROVED` / `VERIFIED` | Island 1 outline (`220` segments), Park–Miller RNG (`16807` / `2147483647`), warped quadrants, paths, and landmarks are frozen in `src/world/islandGeography.ts` and `src/world/zones.ts` (`npm run verify:zones`). |
| **Campfire Removal on Beach** | `APPROVED` / `IMPLEMENTED` | Intentional removal of the starting beach campfire (`2026-12-03`). Explains the expected `13 -> 12` anchor difference vs the historical `2026-12-02` `docs/island-runtime-manifest.json`. |
| **Playable Classes & Weapon Pivot** | `APPROVED` / `IMPLEMENTED` | Bow/Archer removed due to missing free bow clips; 3 classes are **Knight** (`human-knight.glb`), **Assassin** (`human-assassin.glb`, thrown dagger via `Throw`), and **Mage** (`human-mage.glb`). |
| **Local Accounts & 3 Character Slots** | `APPROVED` / `IMPLEMENTED` | `src/game/accounts.ts` + `src/components/StartScreen.tsx` manage local browser accounts (`localStorage`) with up to 3 independent character saves per account; legacy `island-farm` save is migrated into slot 1. |
| **Unified Derived-Stat Pipeline (Phase 1)** | `APPROVED` / `VERIFIED` | `src/game/derivedStats.ts` centralizes live stat math while keeping legacy formulas unchanged (`npm run verify:stats` checks 2,488,320 scenarios). |
| **Class Passives (`iron_bastion`, `shadow_instinct`, `arcane_flow`)** | `IMPLEMENTED` / `VERIFIED` | Implemented in `src/gameplay/passives.ts` and wired into combat/skill loops (`npm run verify:passives`). |
| **Island 2 Travel Rules & Boat Repair Gate** | `APPROVED` / `VERIFIED` | Travel to Island 2 requires repairing the beach boat with Island 1 resources (`BOAT_REPAIR_COST` in `src/world/islandRegistry.ts`). Backpack travels; Farm & Chest remain isolated on Island 1 (`npm run verify:islands` 59/59 checks). |
| **Modular Split of `IslandEngine.ts`** | `IMPLEMENTED` / `VERIFIED` | `IslandEngine.ts` reduced from `6,267` to `2,541` lines by extracting `worldBuilders.ts`, `skillExecutor.ts`, `enemyAiSystem.ts`, `combatSystem.ts`, `sceneBuilders.ts`, `pointerInput.ts`, `minimapRenderer.ts`, `hudSnapshot.ts`, `targeting.ts`, `boatMesh.ts`. |
| **Dependency Cleanup & CI** | `APPROVED` / `VERIFIED` | Removed conflicting `esbuild` pin and unused `@google/genai`, `express`, `dotenv`, `@types/express`; added `.github/workflows/ci.yml` running `npm ci`, `verify`, `lint`, and `build`. |
| **Bundle Code Splitting** | `IMPLEMENTED` / `VERIFIED` | Lazy-loaded `ClassModelPreview`, `HudOverlay`, `GameModal`, and dynamic `IslandEngine`, plus Rolldown `codeSplitting.groups` in `vite.config.ts` (60% reduction in initial gzip JS). |
| **Fikit Asset Scope** | `APPROVED` / `IMPLEMENTED` | Only `.glb` + local `combat.json`/`sneak.json` clips are shipped (`.mjs` CDN scripts excluded). From new packs, only `minotaur-base.glb` and `alpine-ibex-base.glb` are bundled in `public/assets/creatures/`. |

---

## 3. Important Gameplay Rules and Constraints

1. **Authoritative Stat Source:** Live gameplay stats and bonuses MUST read from `src/game/data.ts`, `src/game/derivedStats.ts`, and `src/game/store.ts` — **never** from `src/gameplay/classes/*.ts` (visual/model/clip config only) or `docs/CLASS-BALANCE-PROPOSAL.md` (`PROPOSED`).
2. **Level Caps (Current Live Code):**
   - `MAX_PLAYER_LEVEL = 20` (`src/game/data.ts:22`).
   - `MAX_CRAFT_LEVEL = 50` (`src/game/data.ts:24`, profession/craft tiers T1–T5).
   - `ISLAND_MAX_RESOURCE_TIER` (`src/game/data.ts:472`): Island 1 = Tier `2`, Island 2 = Tier `5`.
3. **Seeded World RNG (`seed = 11`):** Scene building (`src/game/worldBuilders.ts`, `src/game/sceneBuilders.ts`) shares one deterministic `rand()` stream. Never add, remove, or reorder `rand()` calls casually; run the manifest comparison gate (`window.__AVALLON_EXPORT_ISLAND_MANIFEST__()` + `npm run verify:zones` + `npm run verify:manifest`) whenever scene building is touched. Combat crits use `Math.random()` separately.
4. **Save Compatibility:** Preserve `GameSaveState` backwards compatibility (`island-farm` legacy adoption, `shattered-world.local-accounts.v1`, `shattered-world.character-save.*`). `loadGameState()` deliberately rebuilds class active-skill ranks/loadout on load.
5. **Island 2 Isolation:** `hasFarmAndChest` and `hasNpcs` are `false` on Island 2; never leak Island 1 Chest or Farm mutations onto Island 2.
6. **Bilingual Support:** UI supports Arabic (`RTL`) and English (`LTR`) via `src/game/i18n.ts` and component helpers; new UI/engine text must cover both languages.

---

## 4. Current Development Status (Project Snapshot — Verified 2026-12-10)

- **What It Is:** A browser-based 3D isometric single-player survival RPG (`Shattered World`) with local multi-character saves, combat, quests, resource gathering, crafting/cooking, farming, and multi-island boat travel.
- **Tech Stack:** React `19.0.1`, React DOM `19.0.1`, TypeScript `^7.0.2`, Three.js `^0.187.0`, Tailwind CSS `^4.3.3`, Motion `^12.23.24`, Lucide React `^0.546.0`, Vite `^8.3.0` (`v8.4.0` build). Pure client-side persistence via `localStorage`; no backend server or AI API calls.
- **Current Architecture:**
  - `src/App.tsx` (241 lines): Account/game screen routing, `GameStore` ownership, dynamic `IslandEngine` mount, lazy `HudOverlay` & `GameModal`.
  - `src/game/IslandEngine.ts` (2,541 lines): Core loop, camera, player controller, scene lifecycle, modal/HUD bridges — backed by extracted modules: `worldBuilders.ts` (2,269), `models.ts` (2,491), `skillExecutor.ts` (983), `vfx.ts` (708), `enemyAiSystem.ts` (647), `combatSystem.ts` (455), `sceneBuilders.ts` (402), `islandRuntimeManifest.ts` (400), `islandBenchmark.ts` (168), `minimapRenderer.ts` (195), `pointerInput.ts` (139), `hudSnapshot.ts` (150), `targeting.ts` (205), `boatMesh.ts` (287).
  - `src/game/store.ts` (1,593 lines) + `src/game/data.ts` (1,137 lines) + `src/game/derivedStats.ts` (321 lines) + `src/game/accounts.ts` (261 lines): Saves, accounts, crafting/farming/quests, derived stats, island travel state.
  - `src/gameplay/`: Visual class configs (`classes/*.ts`), enemy stats (`enemies/stats.ts`), and live passives (`passives.ts`, 166 lines).
  - `src/world/`: `islandGeography.ts`, `zones.ts`, `islandRegistry.ts` (357 lines, Island 1 + Island 2 descriptors & `registerIslandAdapter()`).
  - `src/anim/fikitAnim.ts` + `src/game/fikitHero.ts`: Mixamo-22-bone JSON clip retargeting (`combat.json`, `sneak.json`) onto Fikit GLBs.
  - `src/components/`: `StartScreen.tsx` (627), `HudOverlay.tsx` (705), `GameModal.tsx` (2,085), `LdoeInventoryView.tsx` (646), `LdoeJoystick.tsx` (125), `ClassModelPreview.tsx` (152).
- **Playable Systems (`IMPLEMENTED`):**
  - Local accounts + 3 character slots + 3D `ClassModelPreview` on character creation & inventory (`VERIFIED`).
  - 3 classes (`knight`, `assassin`, `mage`) with 9 active skills, 3 Ultimates (`earth_cleave`, `shadow_veil`, `meteor`), and 3 class passives (`iron_bastion`, `shadow_instinct`, `arcane_flow`).
  - Crouch/sneak (`45%` speed, `20%` enemy detection, `+25%` sneak attack bonus).
  - 5 enemy types (Shadow Wolves, Forest Goblins, Lava Golems, Elder Lava Golem boss, Plains Stags), 3 NPCs (Elder Adrik, Salem, Arthur), main/side/daily quests, 24 farm plots, cooking, crafting, storage chest, minimap (indoor & outdoor), desktop + touch/joystick controls.
- **Island / World Status:**
  - **Island 1 (`Starter Island`):** Preserved (`seed=11`), with beach campfire removed (`APPROVED`). Includes procedural beach travel boat + repair prompt (`IMPLEMENTED`).
  - **Island 2 (`Outer Avallon Isle`):** Fallback procedural Island 2 (`seed=29`, Tier 3–5 resources, high-tier enemies) + pluggable `registerIslandAdapter()` infrastructure (`IMPLEMENTED`, `VERIFIED` by `verify:islands`). Waiting if user chooses to import custom Island 1 / Island 2 scene modules.
- **Testing & CI Pipeline (`VERIFIED`):**
  - `.github/workflows/ci.yml` runs `npm ci`, `npm run verify` (7 suites: `zones`, `saves`, `stats`, `skills`, `passives`, `targeting`, `islands`), `npm run lint` (`tsc --noEmit`), and `npm run build` on PRs and pushes to `main`.
- **Performance & Bundle Status:**
  - PC baseline + post-refactor captures verified (`44.99` median FPS, `16.7 ms` median frame, `33.4 ms` p95).
  - Vite 8 code splitting (`IMPLEMENTED`, `VERIFIED`): initial login JS gzip transfer dropped **60%** (`421.52 kB` → `168.49 kB`), deferring Three.js, engine, HUD, and modals.
- **Immediate Development Priorities (`IN PROGRESS` / Next):**
  1. **Combat Unit Tests (`scripts/verify-combat.ts`)** — Priority Item 4.
  2. **Physical Android 3×60s Benchmarks (`lab/benchmark.html`)** — Priority Item 9 (`BLOCKED` on real phone access).
  3. **Custom Island 1 / Island 2 Adapter Import** — ready via `registerIslandAdapter()`, awaiting user's ready-made island files if desired.

---

## 5. Completed Work History (Summary Index)

> Complete verbatim chronological reports from all agents are preserved in **Section 10** below.

- **2026-12-02:** Asset pack audit (`opencode`), Fikit class GLBs + 33 combat clips (`opencode`), initial Git setup `cd71cf7` (`opencode`), `PLAN.md` (`opencode`/`codex`), Island v1 preservation & SVG/JSON baseline (`codex`), Runtime Manifest exporter (`codex`), PC manifest + 4 performance captures (`opencode`), benchmark `deviceLabel` bugfix (`opencode`), `fikitAnim` + creature labs (`opencode`), Phase 0 Geography/Zones/Enemies refactor + 3 post-refactor PC runs (`opencode`), local accounts + 3 character slots + class entry + inventory 3D preview (`opencode`/`codex`).
- **2026-12-03:** Beach campfire removal (`APPROVED`) + blue-screen bugfix + bed respawn + minimap improvements + crouch/sneak animation & balance (`codex`), skill-to-clip integration (`assistant`), Assassin `shadow_veil` Ultimate rework (`codex`), `CLASS-DESIGN.md` & `CLASS-BALANCE-PROPOSAL.md` (`codex`), Phase 1 `derivedStats.ts` + `verify-unified-stats.ts` (`codex`).
- **2026-12-05:** `PROJECT-KNOWLEDGE-REPORT.md` audit, `verify-save-migration.ts` + `verify-skills.ts` (`vibe`), early pure extractions from `IslandEngine.ts` (`vibe`).
- **2026-12-09 / 2026-12-10:** `passives.ts` + `verify-passives.ts` + `verify-islands.ts` & multi-island boat travel architecture (`assistant`), `package.json` dependency cleanup (`esbuild` / unused deps) + GitHub Actions `ci.yml`, `IslandEngine.ts` modular split (`6,267 -> 2,541` lines) + Chromium manifest verification (`assistant`), Vite 8 / React.lazy code splitting (`assistant`), shared memory & `AGENTS.md` infrastructure setup (`2026-12-10`).

---

## 6. Known Issues, Technical Debt & Documentation Contradictions

### Technical Debt & Known Bugs

1. **Duplicate Class Stat Tables (`HIGH RISK`):** `src/game/data.ts` holds live combat bonuses, while `src/gameplay/classes/{knight,assassin,mage}.ts` holds a second, conflicting unused `stats` block (`maxHP` 140/95/85 vs live 155/115/115). Visual files must NEVER be read as combat balance.
2. **Stale Assassin Ultimate Clip Mapping:** `src/gameplay/classes/assassin.ts` still maps `ultimate: 'Slide'`, even though `shadow_veil` returns early as a stealth buff and never triggers `Slide`.
3. **Skill Descriptions vs Actual Code (`CLASS-DESIGN.md`):**
   - `double_stab` (Lightning Stab) description mentions elevated crit chance, which is not implemented as a separate crit bonus in combat code.
   - `shadow_step` description says "evades hits", but implementation performs dash + stealth + wolf aggro clear without explicit invulnerability frames; its `baseValue` rank field is also unused for damage.
   - `aether_barrier` heals a flat `25 HP` (+15 with `arcane_flow` surge) while its rank value extends shield duration rather than heal amount.
4. **Legacy Naming (`WolfEntity`):** `src/game/engineEntities.ts` / `combatSystem.ts` / `enemyAiSystem.ts` still name the shared enemy runtime type `WolfEntity` even though it handles wolves, goblins, golems, elder golem boss, and stags.
5. **Missing Automated Combat Loop Tests:** `npm run verify` validates zones, saves, stats, skills, passives, targeting, and islands, but has no `scripts/verify-combat.ts` covering damage formulas, stealth consumption, crouch bonus, cooldowns, shields, and enemy AI yet.
6. **Historical `docs/island-runtime-manifest.json` Baseline Drift:** `docs/island-runtime-manifest.json` (`2026-12-02`) predates the approved campfire removal (`2026-12-03`), instancing of volcano lava rims/pools & farm fences, and the wolf `!onPath` predicate difference (`enemy-687..695`). Running `npm run verify:manifest` against that Dec 2 file therefore flags those pre-existing differences rather than comparing same-commit pre/post edits.
7. **Unused Monster/NPC GLBs in Runtime:** `minotaur-base.glb` and `alpine-ibex-base.glb` are bundled in `public/assets/creatures/`, and Elder/Salem/Arthur still use procedural meshes rather than Fikit GLBs.
8. **Vite Chunk Warning:** `vendor-three` (`672.03 kB`) remains above Vite's `500 kB` threshold because `three` is a single external ESM bundle, though it is now cleanly lazy-loaded off the critical path.

### Verified Contradictions Across Older Documentation

| Topic | Older Doc Claim | Verified Current Code / Reality | Action / Authority |
|---|---|---|---|
| **Player vs Craft Level Cap** | `docs/PLAN.md` (lines 134, 150) says progression cap is level 50 across T1–T5; `CLASS-DESIGN.md` & `CLASS-BALANCE-PROPOSAL.md` say cap is 20. | `src/game/data.ts` defines **`MAX_PLAYER_LEVEL = 20`** and **`MAX_CRAFT_LEVEL = 50`**, with `ISLAND_MAX_RESOURCE_TIER` gating T1–T2 on Island 1 and T3–T5 on Island 2. | Live code has Player Lv 20 / Craft Lv 50. Expanding `MAX_PLAYER_LEVEL` to 50 requires **Game Director confirmation**. |
| **Passive Skills** | `docs/PROJECT-KNOWLEDGE-REPORT.md` (Dec 5) and `docs/CLASS-DESIGN.md` (Dec 3) state passives are `NOT IMPLEMENTED`. | `src/gameplay/passives.ts` implements all 3 class passives (`iron_bastion`, `shadow_instinct`, `arcane_flow`), verified by `scripts/verify-passives.ts`. | Passives are **IMPLEMENTED / VERIFIED** (per-class single passives; multi-node passive *skill tree* remains unimplemented). |
| **3D Class Preview (`ClassModelPreview`)** | `docs/CLASS-ENTRY.md` (Dec 3) states `ClassModelPreview` is unwired / cards have no 3D preview. | Wired and lazy-loaded in both `StartScreen.tsx` (new character) and `LdoeInventoryView.tsx` (inventory). | Updated notice in `docs/CLASS-ENTRY.md`. |
| **`IslandEngine.ts` Size & Monolith** | `docs/PROJECT-KNOWLEDGE-REPORT.md` (Dec 5) cites `5,697` lines combining everything. | Modular split completed (`IslandEngine.ts` is now `2,541` lines across 10+ extracted modules). | Architecture snapshot updated here and in `docs/PLAN.md` note. |
| **Multi-Island Travel** | `docs/PROJECT-KNOWLEDGE-REPORT.md` (Dec 5) states no travel layer or second island exists. | `src/world/islandRegistry.ts`, `worldBuilders.ts`, `store.ts`, `GameModal.tsx`, and `scripts/verify-islands.ts` implement boat repair + Island 1↔2 travel + adapter slots. | Island 2 infrastructure is **IMPLEMENTED / VERIFIED**. |
| **Removed Dependencies & AI Boilerplate** | `docs/PROJECT-KNOWLEDGE-REPORT.md` lists `@google/genai`, `express`, `dotenv`; `README.md` referenced `GEMINI_API_KEY`. | Removed from `package.json` (`fix/deps-and-ci`); app has zero Gemini/server code. | `README.md` updated to reflect Shattered World accurately. |

---

## 7. Pending Tasks and Dependencies

| Task | Status | Dependencies / Blocker |
|---|---|---|
| **Item 4: Combat System Unit Tests (`scripts/verify-combat.ts`)** | `IN PROGRESS` (Queued next) | Extract/import deterministic helpers from `src/game/combatSystem.ts` / `skillExecutor.ts` without touching gameplay math; wire into `npm run verify`. |
| **Item 9: Physical Android Benchmarks (3×60s via `lab/benchmark.html`)** | `BLOCKED` | Requires physical mid-range Android device on same network; PC benchmarks are already complete. |
| **Custom Island 1 / Island 2 Files Import** | `BLOCKED` / Ready | Registry & `registerIslandAdapter()` are ready (`src/world/islandRegistry.ts`); waiting on user-provided island modules if desired. |
| **Refresh `docs/island-runtime-manifest.json` (Optional v2 Snapshot)** | `PROPOSED` | Needs Game Director approval before overwriting or adding a post-campfire/post-instancing reference manifest. |

---

## 8. Unapproved Proposals (`PROPOSED` — Do NOT Implement Without Game Director Approval)

1. **`docs/CLASS-BALANCE-PROPOSAL.md` Rebalance:** Changing HP/Attack/Defense/CritDamage/MoveSpeed/AttackSpeed, switching skill scaling to unified `Attack Power` coefficients, changing defense mitigation to `100/(100+Defense)`, removing Aura idle drain, and changing Mana regen to `3/sec`.
2. **Open Questions from `docs/CLASS-DESIGN.md`:**
   - Whether `ClassDef.stats` in `src/gameplay/classes/*.ts` should be retired or synced with `data.ts`.
   - Whether legacy level-20 `adventurer` class promotion remains.
   - Whether `double_stab` gets a real crit bonus or updated text; whether `shadow_step` gets real invulnerability frames or narrowed text; what to do with unused `shadow_step` `baseValue` / `aether_barrier` `baseValue` / Assassin `Slide` clip.
   - Whether to build a multi-node passive skill tree beyond the 3 current class passives.
3. **Player Level Cap 50 Expansion (`docs/PLAN.md`):** Raising `MAX_PLAYER_LEVEL` from `20` to `50` vs keeping `20` for players and `50` for crafting professions.
4. **Dragons Lair Assets & Future Content (`docs/NEW-ASSET-PACKS.md`):** Dragons, 4 extra human NPCs, animated props, dynamic weather/day-night, or cloud/server accounts.

---

## 9. Important Testing and Performance Baselines

- **Automated Verification (`npm run verify`):**
  - `verify:zones`: `220` outline samples (`maxDelta <= 1.42e-14`), `2,812` region cells (`0` mismatches), `13` v1 anchors (`campfire` approved difference).
  - `verify:saves`: `56` checks.
  - `verify:stats`: `2,488,320` derived-stat scenarios (baseline SHA-256 `fcf5804a79437de9b5f0c4633b1cb25f62115b369554da73abd626745f1fe9d6`).
  - `verify:skills`: `116` checks.
  - `verify:passives`: Knight/Assassin/Mage passive formulas + i18n + crit hooks.
  - `verify:targeting`: Target lock & priority helpers.
  - `verify:islands`: `59` checks (boat repair, bag-only travel, Island 1/2 isolation, adapter registry).
- **PC Performance Baselines (`docs/performance/`):**
  - Pre-refactor clean PC (`pc-run-4-clean.json`, Linux Intel UHD TGL GT2, DPR 1.25): `48.42 FPS`, median `16.7 ms`, p95 `33.4 ms`, `350.5` draw calls, `380,355` tris.
  - Post-refactor PC median (`pc-run-post-refactor-{1,2,3}.json`): `44.99 FPS`, median `16.7 ms`, p95 `33.4 ms`, `349.5` draw calls, `401,361` tris.
- **Bundle Metrics (Vite `8.4.0` build, 2026-12-10):**
  - Initial critical JS (StartScreen): `168.49 kB` gzip (`index` `33.81 kB` raw + `game-core` `79.33 kB` + `vendor-react` `425.30 kB` + `vendor-icons` `9.86 kB` + `rolldown-runtime` `0.59 kB`), down from `421.52 kB` gzip (`1,527.94 kB` raw).
  - Lazy chunks: `vendor-three` (`672.03 kB`), `GameModal` (`101.84 kB`), `IslandEngine` (`87.91 kB`), `game-world` (`85.71 kB`), `HudOverlay` (`32.97 kB`), `ClassModelPreview` (`2.46 kB`), `fikitAnim` (`2.30 kB`).
- **Android Baseline:** `BLOCKED` / Pending 3×60s foreground runs via `lab/benchmark.html`.

---

## 10. Agent Reports

> New reports MUST use the template in [`AGENTS.md`](./AGENTS.md#7-mandatory-memory-update-template) and be appended below the historical archive (or in strict chronological order at the bottom of the file).

### Preserved Historical Archive (Verbatim, 2026-12-02 → 2026-12-10)

## 2026-12-02

### opencode — تحليل الأصول (بدون تعديل)
- القرار: تحليل فولدر `/home/elreec/Downloads/fikit` كامل (3 packs).
- النتيجة: 68 قطعة vault + 60 قطعة farm + KayKit resources + **95 أنيميشن** من `polyfork.dev/anim/clips.json`.
- الملفات: لا شيء (قراية فقط).
- الحالة: ✅ تم

### opencode — وثيقة الأصول والأنيميشن
- القرار: توثيق كل الأصول والأنيميشن والتراخيص وخطة الفئات.
- الملفات: `docs/ASSETS-ANIMATIONS.md` (جديد).
- الحالة: ✅ تم

### opencode — تجهيز أصول الفئات
- القرار: نسخ 3 موديلات + سلاحين للمشروع، وتقطيع 33 clip من 95.
- الملفات:
  - `public/assets/characters/human-knight.glb`
  - `public/assets/characters/elf-hunter.glb`
  - `public/assets/characters/hooded-staff-acolyte.glb`
  - `public/assets/characters/recurve-hunting-bow.glb`
  - `public/assets/characters/living-wood-druid-staff.glb`
  - `public/assets/animations/combat.json` (789 KB)
  - `public/assets/animations/manifest.json`
- الحالة: ✅ تم

### opencode — Git
- القرار: تهيئة git فالمشروع + أول commit.
- التفاصيل: branch `main`، commit `cd71cf7`، 56 ملف، `.env` و`node_modules` و`dist` مستثنيين.
- الحالة: ✅ تم

### opencode — Backup
- القرار: أخذ نسخة كاملة (فيه `.git` و`.env`) قبل البناء من الصفر.
- الملف: `/home/elreec/antigravity/BACKUP/Avallon-World_2026-12-02_1651.zip` (7.3 MB، 241 ملف).
- الحالة: ✅ تم

### opencode — قرارات التصميم (متفق عليها)
- الخريطة والجزيرة **ما كيتبدّلوش** — نفس التضاريس والمناطق والموارد.
- الفئات ولّاو **كيتختارو عند الدخول** ديال اللعبة (ماشي عند المستوى 20).
- **3 فئات**: 🛡️ الفارس (`human-knight`) / 🏹 الصياد (`elf-hunter`) / 🔮 الساحر (`hooded-staff-acolyte`).
- إعادة البناء من الصفر فـ نفس الريبو، مع الاحتفاظ ببيانات الخريطة.
- الحالة: ✅ متفق عليه، ⏸️ التنفيذ موقوف حتى يجي جواب Codex + اللعبة الأخرى للمقارنة.

### opencode — بحث أنيميشن القوس
- القرار: التحقق من توفر أنيميشن قوس مجاني قبل تثبيت فئة الصياد.
- النتيجة: **ما كاينش**. polyfork (95 clip) بلا قوس، و UAL1 Standard (43 clip) و UAL2 Standard (43 clip) بلا قوس. القوس كاين غير فـ النسخ المدفوعة (UAL1 Pro $6.99) أو Mixamo.
- البدائل: `Throw` كبديل (جرّبناه: كيبان كرمية ماشي سهم)، أنيميشن يدوي بالكود، ولا تبديل الفئة.
- الملفات: لا شيء فالمشروع (تحقق فقط).
- الحالة: ⏸️ في انتظار قرار المستخدم

### opencode — خطة إعادة البناء
- القرار: كتابة خطة متعددة المراحل (Phase 0-7) لإعادة بناء النظام مع الحفاظ على الجزيرة.
- الملفات: `docs/PLAN.md` (جديد).
- الحالة: ✅ تم، ⏸️ في انتظار موافقة المستخدم + إكمال Phase 0 ديال codex.

### codex — Roadmap: Preservation + Performance + Refactor + Zones
- القرار: خطة codex الرسمية = إكمال الـ runtime capture → قياس أداء PC وAndroid → refactor `IslandEngine` → تحسين مقاس → Zones.
- الملفات المتوقعة: `docs/island-runtime-manifest.json`، `IslandDefinition` contract، أنظمة جديدة من refactor.
- قيود: ترتيب التوليد و`rand()` ما كيتبدّلوش؛ كل تحسين خاصو before/after؛ الـ exporter غير المcommit كيتمسّ محفوظ.
- الحالة: 🟡 جاري (codex)

### codex — Phase 1: Island Preservation
- القرار: توثيق الجزيرة الحالية كمرجع ثابت (seed=11، outline، terrain، معالم، المناطق وقواعد توزيع الموارد) بلا تغيير ملفات اللعبة.
- النتيجة: تقرير حفظ الجزيرة، اقتراح `IslandDefinition` وZones، لائحة الإحداثيات، checklist، وbaseline جغرافي فيه 220 نقطة للساحل و2812 خلية للمناطق.
- الملفات: `docs/ISLAND-PRESERVATION.md`، `docs/island-preservation-v1-baseline.json`، `docs/island-preservation-v1.svg`.
- الحالة: ✅ تم؛ ما تبدّل حتى ملف ديال كود اللعبة.

### codex — Phase 1.5: Runtime Placement Manifest
- القرار: إضافة مُصدّر تطويري read-only للمواقع والتحويلات الفعلية؛ بلا تغيير للـseed أو RNG أو ترتيب استدعاءاته.
- النتيجة: فحص TypeScript ناجح، وفحص helper طابق 220 نقطة للساحل و2812 خلية مناطق، وأكد أن transforms ديال scene fixture ما تبدلوش.
- الملفات: `src/game/islandRuntimeManifest.ts`، تحديث تطويري محدود فـ`src/game/IslandEngine.ts`، `docs/ISLAND-RUNTIME-MANIFEST.md`، و`docs/ISLAND-RUNTIME-MANIFEST-VALIDATION.md`.
- الحالة: ✅ تم؛ الـruntime capture الحقيقي موجود ودار match مع baseline (220 نقطة ساحل، 2812 خلية، و13 anchor بلا اختلاف).

### codex — تنفيذ خطة الحفظ والقياس
- القرار: تجهيز قياس تطويري ثابت للأداء قبل refactor/optimization، مع إبقاء IslandDefinition كعقد موثق وZones كطبقة على المناطق الحالية.
- النتيجة: زِدنا benchmark recorder للـFPS/frame time وdraw calls وtriangles وrenderer memory counts وذاكرة JS إلا كانت متاحة؛ ما لمسناش ترتيب RNG ولا placement generation.
- الملفات: `src/game/islandBenchmark.ts`، ربط تطويري في `src/game/IslandEngine.ts`، `docs/PERFORMANCE-BENCHMARK.md`، وتحديث وثيقة تحقق manifest.
- الحالة: 🟡 PC baseline موجود (3 captures صالحة)؛ باقي Android (3×60s) قبل refactor والoptimization.

### opencode — PC capture: runtime manifest + performance baseline
- القرار: تشغيل الـcapture اللي كان موقوف على codex، من متصفح opencode (dev server محلي).
- النتيجة: `docs/island-runtime-manifest.json` (4.5 MB، 7346 placement، 421 generated entity، 13 anchor) — المقارنة مع baseline: **match** (220 نقطة ساحل، 2812 خلية، 0 اختلاف). و4 قياسات PC فـ`docs/performance/`، التقرير النظيف: **48.42 FPS**، median 16.7 ms، p95 33.4 ms، 350 draw call، 380k triangle.
- ملاحظات للمرحلة الجاية: median كيبقى 16.7 ms (vsync) والفريمات الضائعة هي المشكل؛ draw calls/geometries كيتبدلو وسط الـcapture (spawn/despawn)؛ لازم reload قبل كل قياس.
- الملفات: `docs/island-runtime-manifest.json`، `docs/performance/pc-run-{1,2,3,4-clean}.json`، `docs/performance/CAPTURE-PC-2026-12-02.md`.
- الحالة: ✅ PC كمل؛ ⏸️ باقي Android (3×60s).

### opencode — إصلاح bug فـ benchmark recorder (ملفات codex)
- القرار: `islandBenchmark.ts` كان كيرمي `ReferenceError: deviceLabel is not defined` من أول frame، فالقياس ما كانش كيوصل. صلّحتها بـ4 سطور: خزّنت `deviceLabel` فـstate ديال الـrun وقريناه من `runState`. وزيد فـ`IslandEngine.ts` بدّلت نوع `__AVALLON_RUN_ISLAND_BENCHMARK__` باش `tsc` يعدّي (TS2683).
- الأثر: غير مسار التطوير (DEV)، بلا أي تبديل فـRNG/terrain/placement. `npx tsc --noEmit` ناجح.
- الملفات: `src/game/islandBenchmark.ts`، `src/game/IslandEngine.ts`.
- الحالة: ✅ مصلّح ومراجع من codex؛ نخلي fix لأنه حفظ label ديال الجهاز فـstate ديال capture، والتقرير الناتج فيه label صحيح.

### opencode — Phase 1: قرارات التصميم (محسومة)
- القرار: 🛡️ **فارس** (`human-knight`) / 🗡️ **قاتل** (`human-assassin`) / 🔮 **ساحر** (`human-mage`). القوس تحيّد؛ القاتل كيستعمل `Throw` (خنجر مرمي). شاشة الاختيار = 3 كاردات.
- السبب: الموديلات الثلاثة Human بنفس الـ rig (22 عظمة) وعندهم Idle/Walk/Run مدمجين + `attach-held-*`؛ و`Throw` طبيعي كرمي خنجر بلا حاجة لـ bow clips.
- الملفات: نسخ `human-assassin.glb`، `human-mage.glb`، `stiletto-dagger.glb`، `magic-wand.glb` لـ`public/assets/characters/`؛ تحديث `docs/ASSETS-ANIMATIONS.md`، `docs/CHARACTERS.md`، `docs/PLAN.md`.
- الحالة: ✅ Phase 1 كمل — Phase 2 مازال موقوف على بوابة Phase 0 ديال codex.

### codex — الخطة الموحدة ديال Avallon (2026-12-02)
- القرار: اعتماد gameplay ideas من GDD الثاني مع تثبيت جزيرة Avallon v1، seed 11، Warrior/Assassin/Mage، أصول Fikit، ودعم العربية والإنجليزية.
- النتيجة: إعادة تنظيم `docs/PLAN.md` إلى Phase 0–8؛ Phase 0 باقي واقف على 3 قياسات Android قبل refactor والتحسينات.
- الملفات: `docs/PLAN.md`.
- الحالة: 🟡 الخطة الرسمية محدثة؛ التنفيذ كيكمل من بوابة Phase 0.

### codex — Warrior basic attack: Sword combo (2026-12-02)
- القرار: اختيار المستخدم أن `Sword combo` يكون الهجوم الأساسي للفارس، ماشي الثقيل؛ clip مدته 3 ثواني وفيه 3 حركات متتابعة.
- التنفيذ المخطط: input واحد يشغل التسلسل كامل، ونربط hit events بكل ضربة بعد التحقق من توقيتها داخل اللعبة.
- الملفات: `docs/PLAN.md`.
- ملاحظة تنسيق: تعريف الفارس الحالي فـ`src/gameplay/classes/knight.ts` حاط `Sword combo` كـheavy؛ يتبدل وقت ربط الـcombat وبالتنسيق مع OpenCode.
- الحالة: ✅ القرار تسجل؛ التنفيذ مؤجل لمرحلة القتال.

### codex — تحسينات الخطة بعد مراجعة GDD (2026-12-02)
- القرار: Phase 5 تجمع أنظمة GDD القابلة للتكييف؛ الـskills تتصمم من clips؛ Sword combo ياخذ input buffer/recovery باش يبقى responsive؛ الأداء يتقاس بـp95/max؛ ومقارنة manifest تفرق بين placements v1 والإضافات المعتمدة.
- القرار: progression سقفو level 50؛ الجزيرة 1 تفتح T1–T2، والجزيرة 2 تفتح T3–T5 حسب جدول الموارد الحالي. ما نعتمدوش level 100 ديال GDD لأنه أكبر من حجم المحتوى المخطط حالياً.
- الملفات: `docs/PLAN.md`.
- الحالة: ✅ الخطة محسنة ومحسومة حسب نطاق اللعب الحالي؛ ما تبدل حتى gameplay code.

### opencode — fikitAnim + تعريفات الفئات + مختبر بصري
- القرار: بناء الأنيميشن والبيانات والفئات **برّا** `IslandEngine` (بلا ما نلمسو ملفات codex)، والتحقق البصري فـ صفحة مختبر مستقلة.
- النتيجة: `FikitAnimator` كيبني `QuaternionKeyframeTrack` لكل عظمة (22) + `Hips.position` (الفارق مضروب فـ `hipsRest.y / 0.95`) وكيخدم بـ`AnimationMixer` (crossfade/loop/timeScale). 3 تعريفات فئة (فارس/قاتل/ساحر). `lab/` = 3 كاردات اختيار + تجربة الـ33 clip على الموديل اللي مختار.
- التحقق: `tsc --noEmit` ناجح؛ 33/33 clip كيشتغلو بلا أخطاء console؛ 3 موديلات كتحمّل (22 عظمة لكل واحد؛ الطول 1.72–1.80م)؛ `Throw` و`Spell cast` و`Sword slash A` تأكدو بصرياً؛ one-shot كيرجع لـIdle أوتوماتيك.
- الملفات: `src/anim/fikitAnim.ts`، `src/gameplay/classes/{ClassDef,knight,assassin,mage,index}.ts`، `lab/index.html`، `lab/main.ts`.
- الحالة: ✅ واجد — كيتسنى بوابة Phase 0 باش نربطو الفئة بالـengine الجديد.

### opencode — تحليل حزم fikit الجديدة (الوعل، المينوتور، عرين التنين)
- القرار: فحص شامل للـ3 حزم الجداد اللي زاد المستخدم، بقياسات من الـGLB (عظام/مثلثات/clips/أحجام) بدل ما نعتمد على الوصف.
- النتيجة: **المينوتور** عندو بالضبط نفس 22 عظمة Mixamo → كل الـ33 clip كتخدم عليه (زعيم جاهز). **الوعل** 26 عظمة، 2,844 triangle، draw call واحد، Idle/Walk/Run. **Dragons Lair** = 62 قطعة: 4 تنانين بالغين (11–14م) + 4 صغار، 4 NPCs بشر (22 + 9 عظام وجه، الـclips ديالنا كتخدم على الجسم)، ≈45 prop + 12 prop متحرك. `scene.glb` (19MB) و`terrain.glb` ما كنحتاجوهش.
- الملفات: `docs/NEW-ASSET-PACKS.md` (جديد).
- الحالة: ✅ التحليل كمل؛ ⏸️ النسخ لـ`public/` وربطهم كيتسنى موافقة المستخدم.

### opencode — إدخال المينوتور والوعل + مختبر المخلوقات
- القرار: حسب اختيار المستخدم ("أخف حاجة")، دخلنا غير المينوتور والوعل دابا؛ التنين وNPCs وprops تأجّلو للمرحلة 5.
- النتيجة: نسخ `minotaur-base.glb` و`alpine-ibex-base.glb` لـ`public/assets/creatures/` مع `LICENSE-polyfork.txt` (CC BY 4.0). صفحة `lab/creatures.html` كتحمّل الجوج: المينوتور كيتحرك بـ`combat.json` (22 عظمة، 4,955 مثلث، toggle للفأس)، والوعل بـclips المدمجين (26 عظمة، 2,844 مثلث).
- التحقق: `tsc` ناجح؛ **33/33 clip** على المينوتور بلا أخطاء console؛ الوعل Idle/Walk/Run كيخدمو؛ الجوج كيبانو مزيان فـ3D.
- الملفات: `public/assets/creatures/*`، `lab/creatures.html`، `lab/creatures.ts`، تحديث `docs/NEW-ASSET-PACKS.md`.
- الحالة: ✅ واجد للاستعمال فـ المرحلة 4/5 (أعداء/حيوانات).

### opencode — Phase 0: Refactor + Zones (2026-12-02)
- القرار: تنفيذ الشق ديال refactor + Zones من Phase 0 بطلب صريح من المستخدم، بلا تبديل فـ الجغرافيا ولا RNG.
- النتيجة:
  - `src/world/islandGeography.ts`: outline/sand/regions/`zoneAt` — مصدر واحد بدل النسخ inline.
  - `src/world/zones.ts`: 6 zones (beach/forest/plains/farm/volcano/house) + danger/terrain + 13 landmark + bounds.
  - `src/gameplay/enemies/stats.ts`: `ENEMY_STATS` + `EnemyKind` منقولين بلا أي تبديل.
  - `IslandEngine` ولّى كيستعمل wrappers على نفس الدوال؛ ما تبدلش حتى call order.
- التحقق:
  - `npm run verify:zones` → outline delta `1.42e-14`، **2,812/2,812 خلية**، **13/13 anchor**، 0 اختلاف.
  - manifest diff قبل/بعد → `match`، **5,270 instanced** مطابقين، **421 entity** بنفس IDs/home، **7,346 placement** بلا حذف/زيادة.
  - `npx tsc --noEmit` ✅.
- الملفات: `src/world/*`، `src/gameplay/enemies/stats.ts`، `src/game/IslandEngine.ts`، `scripts/verify-zones.ts`، `scripts/compare-island-manifests.mjs`، `docs/ZONES.md`، `docs/REFACTOR-PHASE0.md`، `package.json`.
- الحالة: ✅ geography + enemies + zones؛ ⏳ إعادة كتابة `initScene` مؤجلة لـPhase 2.

### opencode — Phase 0: قياس بعد الـ refactor + منصة Android
- القرار: 3 جولات PC نظيفة بعد الـ refactor + تجهيز صفحة قياس للهاتف.
- النتيجة: **44.99 / 44.90 / 46.30 FPS**، median 16.7 ms، p95 33.4 ms فـ الثلاثة، draw calls 342–361، triangles ~401k. المقارنة مع baseline قبل الـ refactor: p95/median/draw calls نفسهم → **بلا regression**.
- Android: ما كاينش هاتف موصول (`adb devices` خاوي)، فما كاينش قياس حقيقي. الصفحة `lab/benchmark.html` واجدة: كتشغّل 3×60s أوتوماتيكياً، كتخبّي الـ panel أثناء القياس، وكتنزّل JSON واحد.
- الملفات: `docs/performance/pc-run-post-refactor-{1,2,3}.json`، `docs/performance/CAPTURE-POST-REFACTOR-2026-12-02.md`، `lab/benchmark.html`.
- الحالة: ✅ PC post-refactor؛ ⏳ Android 3×60s كيتسنى الهاتف الحقيقي.

### opencode — اختيار الفئة عند الدخول (2026-12-02)
- القرار: حسب اختيار المستخدم، ربطنا الفئات الـ3 باللعبة الحالية: كل شخصية كتختار فئتها عند الإنشاء، والاختيار ثابت داخل حفظ تلك الشخصية.
- النتيجة:
  - مودال `classSelect` بـ3 كاردات (فارس/قاتل/ساحر) مع السلاح والمكافآت والـUltimate، ومقفول بلا إغلاق.
  - `store.chooseStartingClass()` بلا شرط المستوى 20: كيثبّت `playerClass` + `weaponType` + `classGear` + `respecSkills`.
  - `FikitHeroSkin` فـ `fikitHero.ts`: موديل/سلاح/backpack/scale لكل فئة بدل `human-warrior` الثابت.
  - `IslandEngine.syncHeroSkin()` كيعاود يركّب الموديل ملي كتتبدّل الفئة، مع token باش يتلغى التحميل القديم.
- التحقق: `tsc` ✅، `build` ✅، `verify:zones` ✅ (2,812 خلية)؛ الفئات 3/3 كيحمّلو الـGLB الصحيح وكيثبتو بعد reload؛ HUD والمهارات والمانا كيتبدّلو؛ 0 console errors.
- الملفات: `docs/CLASS-ENTRY.md`، `src/game/{types,store,fikitHero,IslandEngine}.ts`، `src/components/GameModal.tsx`.
- الحالة: ✅ slice ديال Phase 3 واجد؛ ⏳ clips القتال مازال؛ ⏳ Android 3×60s كيتسنى الهاتف.

---

## قرارات مفتوحة (مازال ما تحسمتش)

| القرار | الخيارات | المسؤول |
|---|---|---|
| قياس Android على الهاتف | حل `http://<ip>:3000/lab/benchmark.html` ودوس البدء | المستخدم |

**محسوم:** الفئات (فارس/قاتل/ساحر)، القوس (تحيّد)، موديل الساحر (`human-mage`)، شاشة الاختيار (3 كاردات)، أصول Fikit، ودعم العربية والإنجليزية.

---

## قواعد التعاون

1. **ما نمسّوش نفس الملفات فنفس الوقت.**
   - codex: `IslandEngine.ts` (terrain/regions)، `data.ts` (الخريطة/الموارد).
   - opencode: `components/`، `fikitHero.ts`، `fikitAnim.ts`، شاشة الفئات.
2. كل تعديل = commit صغير + سطر هنا.
3. إلا تبدّل قرار من الجدول، تحدّث الجدول + زيد سطر فـ السجل.
4. الجزيرة مرجع ثابت: أي تغيير فـ `seed` ولا `terrain` ممنوع بلا موافقة صريحة.

### codex — حسابات محلية واختيار الشخصيات (2026-12-02)
- القرار: أول صفحة تسجيل محلي على نفس الجهاز؛ كل حساب عندو حتى 3 شخصيات، وكل شخصية عندها حفظ مستقل.
- التنفيذ: الحساب بكلمة سر محلية؛ الحفظ القديم كيتنسخ كأول شخصية فالحساب الأول مع إبقاء النسخة القديمة. زر الإعدادات كيرجع لاختيار الشخصية بلا حذف التقدم.
- الواجهة: الاسم الظاهر ولى Shattered World، تحيّد زر تسريع ×20، وتبدل نص الحقوق إلى “Game created by Youssef Karmad”.
- الملاحظة: الحسابات محلية فالمتصفح وما فيهاش مزامنة ولا تسجيل عبر سيرفر.
- الملفات: `src/game/accounts.ts`, `src/game/store.ts`, `src/App.tsx`, `src/components/StartScreen.tsx`, `src/components/GameModal.tsx`, `src/components/HudOverlay.tsx`, `index.html`, `metadata.json`, `docs/PLAN.md`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — تعيين أي مستهلك للجيب السريع (2026-12-02)
- التغيير: خانة الجيب داخل الحقيبة كتفتح قائمة بجميع المستهلكات اللي عند اللاعب، ويقدر يختار أو يزيل أي واحد؛ تعيين العنصر من تفاصيل الحقيبة باقي متاح.
- السلوك: تصنيف المستهلكات كيعتمد على `ITEM_META`; الخانة كتفضى تلقائياً ملي كتخلص الكمية أو كتتخزن/تتباع/تترمى، والحفظ القديم اللي فيه اختيار غير صالح كيتنظف عند التحميل.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/HudOverlay.tsx`, `src/game/store.ts`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — إصلاح الخروج من البيت (2026-12-02)
- السبب: فحص الخروج كان كيقارن إحداثيات داخل البيت بإحداثيات البيت الخارجي قرب المزرعة، وهادشي كان كيرفض الانتقال.
- التغيير: الخروج كيتحقق دابا من قرب اللاعب لباب الداخل؛ فحص الدخول وباقي توليد الجزيرة ما تبدلوش.
- التحقق: مراجعة مسار التفاعل والإحداثيات؛ ما تشغلاتش الاختبارات أو build.

### codex — تحسين حقيبة الشخصية (2026-12-02)
- الواجهة: صغّرت خانات الموارد والأيقونات شوية باش تجي أخف ومتناسقة.
- الشخصية: الرسم الوسطي كيعرض موديل 3D ديال الفارس أو القاتل أو الساحر حسب الشخصية المختارة، مع رمز بديل إلا ما تحمّلش الموديل.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/ClassModelPreview.tsx`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — ست خانات ومعاينة شخصية أوضح (2026-12-02)
- الواجهة: زدت جوج خانات فارغين حول الشخصية ليصبح المجموع 6، وصغّرت الخانات شوية مع الحفاظ على النصوص الأصلية.
- المعاينة: عرضت الشخصية بوضعية Idle ديال اللعبة وضبطت الكاميرا باش تبان كاملة داخل الإطار؛ تمت مراجعتها فالمتصفح.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/ClassModelPreview.tsx`.
- التحقق: مراجعة بصرية فالتطبيق؛ ما تشغلاتش اختبارات آلية أو build.

### codex — توسيط معاينة الشخصية (2026-12-02)
- السبب: موديل القاتل كان باين مزاح لليمين فالإطار.
- التغيير: تحرك مركز كاميرا المعاينة لليسار باش تتوسّط الشخصية بين خانات التجهيز؛ تمت مراجعة النتيجة فالمتصفح.
- الملفات: `src/components/ClassModelPreview.tsx`.

### codex — ترتيب معلومات HUD (2026-12-02)
- الواجهة: الاسم المختار للشخصية ولى فالسطر الأول، والفئة وأيقونتها ولات فالسطر الثاني؛ تحيد شريط Ultimate من لوحة الحالة وبقات القدرة نفسها فالأزرار.
- الموارد: خليت الذهب بوحدو فملخص أعلى الشاشة.
- الملفات: `src/App.tsx`, `src/components/HudOverlay.tsx`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — حذف نار الشاطئ وإعداد عصا التحكم (2026-12-03)
- العالم: تحيدات نار المخيم وحاجزها وتأثير تجدد الصحة القريب منها. بقا baseline ديال v1 محفوظ كمرجع تاريخي، وتوثق الحذف كتغيير موافق عليه؛ تحافظو على تسلسل RNG ومعرّفات العناصر الأخرى.
- الإعدادات: تزاد اختيار إظهار/إخفاء عصا التحكم فالإعدادات، محفوظ لكل شخصية وافتراضياً ظاهر حتى فالحفظ القديم.
- الملفات: `src/game/IslandEngine.ts`, `src/world/zones.ts`, `src/game/types.ts`, `src/game/store.ts`, `src/components/GameModal.tsx`, `src/components/HudOverlay.tsx`, `scripts/verify-zones.ts`, `docs/ISLAND-PRESERVATION.md`, `docs/ISLAND-RUNTIME-MANIFEST.md`, `docs/ZONES.md`.
- التحقق: مراجعة المصدر؛ ما تشغلاتش الاختبارات أو build.

### codex — إصلاح الشاشة الزرقاء (2026-12-03)
- السبب: حلقة الرسم بقات كتحدّث ضوء نار المخيم بعد حذف المتغير `fire`، فوقفت قبل رسم المشهد.
- التغيير: تحيد تحديث الضوء القديم، وتعاود تشغيل خادم Vite اللي كان عالق.
- التحقق: صفحة اللعبة وموديول المحرك كيرجعو HTTP 200؛ ما تشغلاتش الاختبارات أو build.

### codex — نقطة رجوع الموت عند السرير (2026-12-03)
- التغيير: بعد الموت، اللاعب كيرجع لداخل البيت بجانب السرير، فالجهة اللي ما فيهاش حاجز، والكاميرا كتنتاقل للغرفة. بقات نقطة بداية اللعبة العادية فالشاطئ.
- النص: رسالة الرجوع كتقول البيت بالعربية أو الإنجليزية حسب اللغة.
- الملف: `src/game/IslandEngine.ts`.
- التحقق: مراجعة إحداثيات السرير والحواجز؛ ما تشغلاتش الاختبارات أو build.

### codex — تحسين الميني ماب داخل وخارج البيت (2026-12-03)
- الميني ماب ولات أكبر وأوضح، كتبيّن اتجاه اللاعب، مؤشر الشمال، ولون المنطقة الحالية.
- داخل البيت كتبقى باينة وكتعرض مخطط الغرفة مع الباب والسرير وموقد الطبخ ومكان اللاعب.
- التغيير بصري فقط؛ ما تبدلاتش جغرافية الجزيرة ولا توليد العالم أو سلوك اللعب.
- الملفات: `src/components/HudOverlay.tsx`, `src/game/IslandEngine.ts`.
- التحقق: `git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — تصحيح اتجاه سهم الميني ماب (2026-12-03)
- قلبت دوران سهم اللاعب فالخريطة الخارجية ومخطط البيت باش يطابق اتجاه الشخصية.
- التحقق: `git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — معايرة سهم اتجاه اللاعب (2026-12-03)
- صححت تحويل زاوية الشخصية إلى اتجاه الشاشة؛ السهم كيتبع متجه الحركة في إحداثيات الخريطة بدل دوران الموديل مباشرة.
- التغيير مطبق فالخريطة الخارجية ومخطط البيت.

### codex — إضافة أنيميشن التسلل (2026-12-03)
- ضمّنت حركتي `Crouch` و`Crouch walk` محلياً من مكتبة Fikit؛ الوقوف بوضع التسلل يعرض Crouch، والحركة تعرض Crouch walk.
- الملفات: `public/assets/animations/sneak.json`, `src/anim/fikitAnim.ts`, `src/game/fikitHero.ts`، مع تحديث manifest وتوثيق الأصول ومختبر الحركة.
- التحقق: راجعت أن الملفين يحتويان بيانات 22 عظمة ومدتي 2.93 و2 ثانية، و`git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — إضافة أنيميشن التسلل (2026-12-03)
- ضمّنت حركتي `Crouch` و`Crouch walk` محلياً من مكتبة Fikit؛ الوقوف بوضع التسلل يعرض Crouch، والحركة تعرض Crouch walk.
- الملفات: `public/assets/animations/sneak.json`, `src/anim/fikitAnim.ts`, `src/game/fikitHero.ts`، مع تحديث manifest وتوثيق الأصول ومختبر الحركة.
- التحقق: راجعت أن الملفين يحتويان بيانات 22 عظمة ومدتي 2.93 و2 ثانية، و`git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — تعديل توازن التسلل (2026-12-03)
- سرعة الحركة أثناء التسلل أصبحت 45%، ومدى اكتشاف الأعداء أصبح 20% من المدى الأساسي.
- حدّثت تلميح الزر ورسالة التفعيل بالعربية والإنجليزية؛ مكافأة الضربة المباغتة (+25%) بقيت كما هي.

### assistant — أنيميشن المهارات + تدفق الحسابات (2026-12-03)
- الربط: كل مهارة/Ultimate ديال الفئات الثلاث ولات كتشغّل clip من `combat.json` عبر `FikitAnimator`، وحيدت الـ tilt/spin القديم من `fikitHero.ts`.
- القاتل: `throwing_dagger` عوض `stealth`، بـ clip `Throw` وprojectile جديد.
- الدخول: تحقق من `StartScreen` (حساب محلي + 3 شخصيات) واختيار الفئة عند إنشاء الشخصية؛ الحفظ القديم باقي كيتنسخ لشخصية legacy.
- التوثيق: `docs/CLASS-ANIMATIONS.md` جديد + تحديث `docs/CLASS-ENTRY.md` و`docs/ASSETS-ANIMATIONS.md`.
- التحقق: `npx tsc --noEmit` ✅، `npm run build` ✅، `npm run verify:zones` ✅، واختبار المتصفح للفئات الثلاث (0 console errors).
- ملاحظة: `docs/island-runtime-manifest.json` باقي فيه anchor ديال `campfire` المحذوف؛ الفرق متوقع حيت الحذف موثق من codex.

### codex — Ultimate القاتل: ستار الظل (2026-12-03)
- صار الـUltimate يخفي القاتل 5 ثوانٍ؛ أول ضرر ناجح من اللاعب يتضاعف وتنتهي معه حالة التخفي. أضرار الحلفاء المستدعين ما كتستهلكش الضربة.
- حيدت الحركة وضربة الـUltimate والمؤثرات القديمة؛ زدّت ذرات ظل بنفسجية خفيفة وثابتة ما كتستهلكش RNG القتال. منعت تكديس Ultimate أو Shadow Step فوق تخفٍّ نشط.
- حدّثت الاسم والوصف بالعربية والإنجليزية. الملفات: `IslandEngine.ts`, `vfx.ts`, `models.ts`, `fikitHero.ts`, `data.ts`, `i18n.ts`.
- التحقق: `npm run lint` و`npm run build` نجحا؛ ما درتش تجربة قتال داخل اللعبة. خرجو تحذيرات Vite المعتادة على `__dirname` وحجم bundle، بلا فشل build.

### codex — توثيق تصميم الفئات (2026-12-03)
- راجعت مصادر الفارس والقاتل والساحر، الإحصائيات والمهارات والموارد والتقدم والقتال والأنيميشن.
- أنشأت `docs/CLASS-DESIGN.md`؛ وضحت القيم اللي كتخدم فعلياً، الفروقات مع أرقام إعداد الموديلات، والـpassives اللي مازال ما تطبقاتش، وزدت قرارات التصميم اللي خاصها موافقتك.
- ما تبدل حتى كود ديال اللعب. راجعت `git diff --check`؛ ما شغلتش build ولا اختبارات لهاد التوثيق.

### codex — مقترح توازن الفئات (2026-12-03)
- أنشأت `docs/CLASS-BALANCE-PROPOSAL.md` وفيه baseline الحالي من الكود، نظام إحصائيات موحد مقترح، قيم البداية ونمو المستوى 1–20، الموارد، ومقارنات ضرر/تحمل/استدامة.
- وضحت أن قيم المقترح غير معتمدة للتطبيق بعد، وما تبدل حتى gameplay code أو قيمة حالية أو passive.
- التحقق: `git diff --check`؛ ما شغلتش build ولا اختبارات لأنها مهمة توثيق فقط.

### codex — Phase 1 ديال Unified Stat Architecture (2026-12-03)
- جمعت حساب الإحصائيات الحالية فـ`src/game/derivedStats.ts` مع profile typed، growth/base الحاليين، وممر modifiers للتجهيزات والـset bonus والـbuff والـpassives مستقبلاً. خليت getters القديمة والحفظ متوافقين.
- نقلت عرض ضربة اللاعب الأساسية ومضاعف Crit للنتيجة المشتركة؛ ما تبدل لا damage ولا cooldown ولا resource ولا attack timing ولا skill.
- وثقت المسارات والباسلاين فـ`docs/UNIFIED-STAT-ARCHITECTURE.md`، وزدت `scripts/verify-unified-stats.ts` للمقارنة الدقيقة.
- التحقق: 2,488,320 حالة equipment/buff بين المستويات 1–20 مطابقة للصيغ القديمة؛ baseline hash للفئات فالمستويات 1/10/20 مطابق. `npm run lint` و`npm run build` نجحو، مع تحذيرات Vite الموجودة على config وحجم bundle.


## 2026-12-05

### vibe (Mistral) - تحقّقات حتمية للحفظ والمهارات
- القرار: تنفيذ البند الآمن رقم 2 من تقرير التدقيق: إضافة تحقّقات حتمية قبل التوسع. تثبيت سلوك ترحيل الحفظ الحالي كـ fixtures (51 فحصاً)، وتثبيت بيانات المهارات (تكاليف/تهدئة/رتب) كـ baseline (116 فحصاً)، مع دمجها في npm run verify.
- الإصلاحات المرافقة في loadGameState: (1) weaponType غير صالح كان يتخطى بقية خطوات الترحيل بصمت، الآن يرجع إلى sword؛ (2) استيراد مفاتيح island-* القديمة كان كوداً ميتاً بعد إضافة دمج العناصر مع الافتراضيات، عاد يعمل للمفاتيح الغائبة من الحفظ.
- الملفات: scripts/verify-save-migration.ts، scripts/verify-skills.ts، src/game/store.ts، package.json.
- الحالة: تم - npm run verify (zones + saves + stats + skills + targeting) و npm run lint و npm run build كلها ناجحة.

### vibe (Mistral) - بداية تقطيع IslandEngine خطوات محافظة
- القرار: تنفيذ البند الآمن رقم 6: استخراجات صغيرة تحافظ على السلوك تماماً، كل خطوة في commit منفصل مع npm run verify وlint وbuild بعد كل خطوة. لا شيء يلمس ترتيب نداءات RNG أو بناء المشهد.
- الخطوات: (1) أنواع الكيانات والثوابت إلى engineEntities.ts؛ (2) مساعدات الاستهداف إلى targeting.ts كدوال صِرفة مع فحوص جديدة؛ (3) تجميع anchors/entities للـ manifest إلى islandRuntimeManifest.ts؛ (4) تجميع لقطة الـ HUD إلى hudSnapshot.ts كدالة صِرفة.
- النتيجة: IslandEngine من 5862 إلى 5608 سطراً، مع فواصل واضحة (وحدات صِرفة قابلة للاختبار) قبل التعامل مع initScene الضخم.
- الحالة: تم - كل الفحوص ناجحة، والخطوة التالية المقترحة هي استخراج أنظمة initScene كتلة كتلة (terrain ثم scatter) بعد مقارنة manifest المتصفح.

### vibe (Mistral) - استخراج أنظمة initScene الأولى (خطوتا 5-7)
- القرار: متابعة التقطيع داخل initScene مع قاعدة صارمة: تمرير rand صراحة للدوال المستخرجة، والحفاظ على نفس ترتيب التعريف/التقييم كي يبقى تسلسل rand() متطابقاً بتّياً.
- الخطوات: (5) مصانع الهندسة الصِرفة (blob/blade/merge/lowMat/cyl/cone/ico/box) إلى sceneBuilders.ts؛ (6) مصانع الأشجار السبعة (leafy/pine/burnt/palm/cedar/avallon/stump) بنفس الملف؛ (7) كتلة الأرضي كاملة إلى makeGroundMesh مع تمرير isSand/regionOf/edge كـ closures.
- الحماية: wrappers بنفس الأسماء داخل initScene تُبقي مواضع النداءات كما هي؛ lint وverify وbuild ناجحة بعد كل خطوة.
- تنبيه: هذه الخطوات تلمس بناء المشهد، والأمان الكامل يتطلب مقارنة manifest من المتصفح (تصدير قبل/بعد) قبل الدمج النهائي.
- الحالة: تم - IslandEngine الآن 5297 سطراً (كان 5862).

### vibe (Mistral) - استخراج كتل بناء المشهد من initScene (خطوات 9-18)
- القرار: متابعة التقطيع المحافظ بعد ترقية المساعدات إلى أعضاء صف (خطوة 8): نقل كل كتلة بناء مشهد حرفيًا إلى دالة خاصة تُستدعى في نفس موضعها بالضبط داخل initScene، مع إعادة أي مرجع تستخدمه حلقة الرسم في القيمة المرجعة. لا تغيير في ترتيب نداءات rand().
- الخطوات: (9) buildVolcano — الجبل وبرك الحمم والخامات والأشجار المتفحمة؛ (10) buildFarm — البيت وسور المزرعة والبوابة وبالات القش (تُعيد house وwallMat)؛ (11) buildForest — محيط الجزيرة وأشجار الغربلة/النخيل/الأرز/أفالون؛ (12) buildRocksAndGrass — الصخور ونظام scatter المتمايل (تُعيد wind وswayMat)؛ (13) buildHerbs؛ (14) usable كعضو صف + buildHero + buildNpcsAndEnemies (ذئاب/غوبلن/غولمات/زعيم/غزلان)؛ (15) buildHouseInterior — أرضية وجدران وصندوق وطهو وأبواب (تُعيد ovenLight)؛ (16) buildWell — البئر والدلو والحبل (تُعيد WELL/ripple/ring/bucket/rope)؛ (17) buildPlots — 24 حوضًا وهندسة المحاصيل (تُعيد plots/soil*/young/ripe/marks)؛ (18) buildMarketStall؛ ثم setupResizeObserver وbuildBaseMinimap.
- الحماية: مقارنة آلية لكل جسم مُستخرج بعد تطبيع بادئة this. — مطابقة حرفية 100% في كل الخطوات؛ npm run verify (zones + saves 51 + stats + skills 116 + targeting) وlint وbuild ناجحة بعد كل خطوة، وcommit منفصل لكل خطوة.
- النتيجة: IslandEngine من 5,366 إلى 5,516 سطرًا (الزيادة من توقيعات الدوال) لكن initScene أصبح تسلسل استدعاءات بناء فقط؛ كل منطق البناء الآن دوال خاصة قابلة للاختبار.
- المتبقي: كتل التفاعل وحلقة الرسم (Raycasting & Pointer movement، damageWolf، Main Render Loop) — تتشابك مع متغيرات كثيرة وتحتاج خطوة تحليل مستقلة.
- تنبيه: يظل التحقق من manifest المتصفح (تصدير قبل/بعد ومقارنته) شرطًا للدمج النهائي.

- 2026-12-10: حذف esbuild (تعارض peer مع vite@8) والحزم الميتة (@google/genai, express, dotenv, @types/express) + إضافة CI workflow. npm install يعمل بدون --legacy-peer-deps.

### assistant — 2026-12-09 (تقطيع IslandEngine.ts — البند 1)
- القرار: تقسيم `IslandEngine.ts` إلى وحدات متخصصة مع الحفاظ التام على تسلسل `rand()` لـ `seed=11` وترتيب إضافة عناصر المشهد للـ runtime manifest.
- النتيجة:
  - `src/game/worldBuilders.ts` (2,269 سطراً): بناء مشاهد الجزيرة 1 و2 والـ customAdapter والقارب والميني ماب والأراضي والمباني والبئر والمزرعة والسوق.
  - `src/game/skillExecutor.ts` (983 سطراً): تنفيذ الهجوم الأساسي والمهارات النشطة والـ Ultimate ومولّدات المقذوفات وضربات السماء والفخاخ والاستدعاءات.
  - `src/game/enemyAiSystem.ts` (647 سطراً): تجدد الموارد وحلقة الكيانات القتالية وذكاء الأعداء ومنطق صد/ارتداد الفارس.
  - انخفض `src/game/IslandEngine.ts` من 6,267 إلى **2,540** سطراً (تقليص 59%) مع إضافة `NpcEntity` و`LavaPool` إلى `src/game/engineEntities.ts`.
- الملفات: `src/game/IslandEngine.ts`، `src/game/worldBuilders.ts`، `src/game/skillExecutor.ts`، `src/game/enemyAiSystem.ts`، `src/game/engineEntities.ts`.
- التحقق: `npm run verify` (zones + saves + stats + skills + passives + targeting + islands 59/59) ✅، `npm run lint` (`tsc --noEmit`) ✅، `npm run build` ✅.
- فحص Manifest المتصفح (`window.__AVALLON_EXPORT_ISLAND_MANIFEST__()` عبر Chromium headless):
  - `npx tsx scripts/verify-zones.ts` على الـ manifest المُصدَّر: ✅ (`outlineSamples: 220`, `outlineMaxDelta: 1.42e-14`, `regionCells: 2812` بـ `0` أخطاء، `12` anchors بـ `0` انحراف عن الجغرافيا الحالية).
  - مقارنة الـ manifest المُصدَّر مع `docs/island-runtime-manifest.json` (لقطة `2026-12-02`): تطابق **100%** في الأشجار (`208/208`)، الموارد (`181/181`)، الـ scatter المجمّع (`5270/5270`)، الـ NPCs (`3/3`)، برك الحمم (`3/3`)، والأعداء `9–19` (`11/11`). الفروقات المسجّلة في `npm run verify:manifest` ناتجة عن تغييرات سابقة قبل التقطيع (حذف `campfire` في `2026-12-03`، تحويل حواف/برك الحمم وأسوار المزرعة إلى `InstancedMesh`، واختلاف شرط `!onPath` للذئاب `enemy-687..695` عن لقطة ديسمبر 2).
  - ملاحظة: بيئة التشغيل لا تحتوي `.git` لتصدير `before.json` من الكومِت السابق مباشرة؛ يُنصح بتشغيل `npm run verify:manifest -- before.json after.json` محلياً بين الكومِت السابق وهذا التعديل للتأكيد الحاسم 100%.
- الحالة: ✅ تم (مع الالتزام بالتنفيذ كتلة-كتلة وتحديث `conversation.md` والـ gates في كل خطوة قادمة)

### assistant — 2026-12-10 (تقسيم الحزمة Code Splitting — البند 3)
- القرار: تقسيم الحزمة على ثلاث كتل متدرجة لتجنب تحميل Three.js ومحرك اللعب والنوافذ عند فتح شاشة الحسابات:
  1. تحميل `ClassModelPreview` كسولاً (`React.lazy` + `Suspense`) داخل `StartScreen.tsx` (عند صفحة إنشاء شخصية فقط) و`LdoeInventoryView.tsx`.
  2. تحويل `IslandEngine` إلى `import('./game/IslandEngine')` ديناميكي عند دخول اللعبة في `App.tsx` (مع cancellation guard ومؤشر تحميل جزيرة)، وتحميل `HudOverlay` و`GameModal` كسولاً (مع تركيب `GameModal` فقط عند فتح نافذة).
  3. ضبط `build.rolldownOptions.output.codeSplitting.groups` في `vite.config.ts` لفصل `vendor-react` و`vendor-three` و`vendor-icons` و`game-core` و`game-world` ومنع سحب `data`/`store` إلى حزمة Three.js.
- النتيجة (قبل ← بعد):
  - التحميل الأولي (شاشة الدخول): من حزمة واحدة `1,527.94 kB` (`421.52 kB` gzip) ← **`index` `33.81 kB`** + `game-core` `79.33 kB` + `vendor-react` `425.30 kB` + `vendor-icons` `9.86 kB` + `rolldown-runtime` `0.59 kB` (**إجمالي gzip أولي `168.49 kB`، تقليص 60%**) بدون أي Three.js أو محرك أو نوافذ.
  - الحزم الكسولة: `vendor-three` (`672.03 kB`)، `GameModal` (`101.84 kB`)، `IslandEngine` (`87.91 kB`)، `game-world` (`85.71 kB`)، `HudOverlay` (`32.97 kB`)، `ClassModelPreview` (`2.46 kB`)، `fikitAnim` (`2.30 kB`).
- الملفات: `src/components/StartScreen.tsx`، `src/components/LdoeInventoryView.tsx`، `src/App.tsx`، `vite.config.ts`.
- التحقق: `npm run verify` (7 suites) ✅، `npm run lint` ✅، `npm run build` ✅، وفحص Playwright على `dist/` لكل مرحلة (دخول الحساب ← شخصية جديدة ← دخول الجزيرة ← فتح الحقيبة بـ `B`) مع `0` أخطاء console/page وتحقق تحميل كل chunk في مرحلته فقط ✅.
- الحالة: ✅ تم (البند القادم المقترح: البند 4 — اختبارات `combat`)

### assistant — 2026-12-10 — Build Shared Memory & AI Agent Collaboration System

Status: COMPLETED

Objective:
Establish enforceable collaboration rules (`AGENTS.md`), upgrade `conversation.md` into an authoritative long-term technical memory with a source-verified Current Project Snapshot (preserving all historical records verbatim), and resolve verifiable documentation contradictions without altering gameplay code.

Work Completed:
- Created root `AGENTS.md` defining the source-of-truth hierarchy, Mandatory Memory Protocol (pre-task & post-task), Shared Memory Rules, multi-agent Git collaboration rules, Project Safety Rules (Seed 11 RNG, manifest gate, save compatibility, Island 2 isolation, Android/PC performance), Agent Communication handoff rules, and the Mandatory Memory Update Template.
- Reorganized the top of `conversation.md` into Sections 1–10 (Project Identity & Direction, Approved Architecture & Decisions with explicit status tags, Gameplay Rules & Constraints, Current Project Snapshot verified against source files, Completed Work Index, Known Issues/Technical Debt & Documentation Contradictions table, Pending Tasks/Dependencies, Unapproved Proposals, Testing/Performance Baselines, and Agent Reports), while preserving all 47 historical agent entries (`2026-12-02` through `2026-12-10`) verbatim.
- Updated `README.md` to remove outdated `GEMINI_API_KEY` / AI Studio template text and point to `AGENTS.md`, `conversation.md`, and live npm commands.
- Added a concise live-status header note in `docs/PLAN.md` (clarifying `MAX_PLAYER_LEVEL = 20` vs `MAX_CRAFT_LEVEL = 50` and completed milestones) and updated stale `ClassModelPreview` unwired notes in `docs/CLASS-ENTRY.md`.
- Avoided creating redundant `docs/ARCHITECTURE.md` / `docs/DECISIONS.md` files to prevent multi-file duplication.

Files Modified:
- `AGENTS.md` — Created root collaboration constitution and report template.
- `conversation.md` — Added structured Sections 1–9 + Current Project Snapshot above preserved historical archive and appended this report.
- `README.md` — Replaced outdated template instructions with accurate Shattered World setup and links.
- `docs/PLAN.md` — Added 2026-12-10 status note pointing to `AGENTS.md` and `conversation.md`.
- `docs/CLASS-ENTRY.md` — Updated `ClassModelPreview` wired/lazy-loaded status.

Verification:
- Source & doc inspection across `conversation.md`, `docs/*`, `package.json`, `.github/workflows/ci.yml`, `src/game/*`, `src/gameplay/*`, `src/world/*`, `scripts/*` — verified every snapshot figure directly from files.
- Markdown link, CRLF, conflict-marker, trailing-whitespace, and historical-header check script across all 5 touched markdown files — passed (`5` files, `0` issues, `47` historical headers preserved).
- `npm run verify` — passed all 7 suites (`verify:zones`, `verify:saves` 56 checks, `verify:stats` 2,488,320 scenarios, `verify:skills` 116 checks, `verify:passives`, `verify:targeting`, `verify:islands` 59/59 checks).
- `npm run lint` — passed (`tsc --noEmit`, 0 errors).
- `git status` / `git diff --check` — NOT RUN directly because `.git` directory is absent in this container (`fatal: not a git repository`); equivalent whitespace/CRLF/conflict-marker checks ran via Node instead, and zero gameplay files (`src/*`) were modified.

Decisions:
- `AGENTS.md` + `conversation.md` designated as the dual authoritative collaboration hub (`AGENTS.md` for rules/authority matrix, `conversation.md` for live snapshot/decisions/reports) instead of duplicating docs across extra `docs/ARCHITECTURE.md` or `docs/DECISIONS.md` files.

Problems / Limitations:
- `.git` metadata is unavailable in this sandbox workspace, so `git diff` / `git diff --check` should be run in the user's local Git clone before committing.
- Pre-existing historical audit reports (`docs/PROJECT-KNOWLEDGE-REPORT.md`, `docs/CLASS-DESIGN.md`, `docs/CLASS-BALANCE-PROPOSAL.md`) remain dated snapshots; their contradictions with current code are documented in `conversation.md` Section 6 rather than rewriting historical audits.

Next Steps:
- Run `git diff --check` and review diffs locally before committing if desired.
- Next engineering priority remains **Item 4: Combat System Unit Tests (`scripts/verify-combat.ts`)**, followed by **Item 9: Physical Android 3×60s Benchmarks (`lab/benchmark.html`)**.

Approval Required:
- Game Director confirmation on unapproved proposals listed in `conversation.md` Section 8 (`CLASS-BALANCE-PROPOSAL.md`, `CLASS-DESIGN.md` open questions, whether `MAX_PLAYER_LEVEL` should ever expand from `20` to `50`, and whether to refresh `docs/island-runtime-manifest.json` after campfire removal & instancing).

### assistant — 2026-12-10 — Enemy AI & Creature Behavior Analysis (Evaluation Test 01)

- **Author:** `assistant` (AI Evaluation Agent — Gemini / AI Studio)
- **Status:** `COMPLETED` (Analysis Only — Zero Gameplay Code Changes)
- **Objective:** Conduct a source-verified technical and game-AI analysis of Shattered World V2's enemy AI, creature behaviors (focusing on Island 1 while noting shared Island 2 systems), animation/asset usage, immersion gaps, and PC/Android performance characteristics without modifying gameplay code or creating commits/pushes.

#### Full Detailed Analysis Report (9 Sections)

##### 1. Executive Summary

Shattered World V2 already has a **cleanly modularized AI and combat loop** (`src/game/enemyAiSystem.ts`, `src/game/combatSystem.ts`, `src/gameplay/enemies/stats.ts`, `src/game/worldBuilders.ts`, `src/game/models.ts`) supporting 5 creature kinds (`wolf`, `goblin`, `golem`, `boss_golem`, `stag`), stealth/crouch detection modifiers, Knight passive block/thorns integration, out-of-combat HP regeneration, and distance-culled visual/nameplate updates. **Replacing the AI system from scratch is unnecessary and unjustified** — the existing state machine and data table are solid, deterministic-friendly foundations.

However, **all 5 creature types share one monolithic state machine (`stepEnemies`) and identical combat cadence**. Apart from `aggroRadius`, `speed`, `reach`, `scale`, `passive`, and `isBoss`, a Shadow Wolf, Forest Goblin, Lava Golem, and Elder Lava Golem boss behave identically in combat (same 35% `pounce` / 65% `bite` selection, same single-target hit check, same leash logic). Even `boss_golem` phase shifts (`bossPhase` `2 -> 1 -> 0`) are currently cosmetic only. On the Android/rendering side, procedural rigs duplicate geometries and materials heavily per creature instance (64 meshes per wolf; 31 materials per goblin), creating avoidable GPU draw calls and material churn alongside per-frame updates across all active enemies.

##### 2. Current Implementation (`VERIFIED` From Source)

1. **Architecture & Data (`src/gameplay/enemies/stats.ts:6–141`, `src/game/engineEntities.ts:64–91`):**
   - `ENEMY_STATS` defines tuning for `wolf`, `goblin`, `golem`, `boss_golem`, and `stag` (`minLevel`/`maxLevel`, `baseHp`/`hpPerLvl`, `baseDef`/`defPerLvl`, `xp`/`xpPerLvl`, `scale`, `speed`, `baseDmg`/`heavyDmg`/`dmgPerLvl`, `reach`, `barY`, `respawnMs`, `aggroRadius`, `passive`, `isBoss`).
   - All runtime creatures share `WolfEntity` (`id`, `kind`, `level`, `def`, `baseDmg`, `heavyDmg`, `xpReward`, `m`, `mats`, `plate`, `home`, `hp`, `maxHp`, `bossPhase` initialized to `2`, `dead`, `flash`, `cool` initialized to `600`, `hitIn`, `dmg`, `wander`, `wait`, `angry`, `slowUntil`, `stunUntil`, `lastCombatAt`, `lastEmissiveHex`).
2. **Spawning & Island Counts (`src/game/worldBuilders.ts:399–467, 1446–1516, 2199–2235`):**
   - `spawnEnemy(kind, spot, explicitLevel?)` consumes `rand()` twice (level roll + `wait = rand() * 3000`), adds `m` and `plate.sprite` to `scene`, sets `o.userData.wolf = idx`, and caches emissive `MeshStandardMaterial`s in `o.mats`.
   - **Island 1 (`seed = 11`):** Up to **20 creatures** — `6` `wolf` (forest, Lv 1–3, `BEACH` distance > 15, spacing > 7), `4` `goblin` (forest, Lv `[3, 4, 6, 7]`, `BEACH` distance > 18, spacing > 6), `4` `golem` (volcano, Lv 10, `VOLCANO` distance > 16, spacing > 8), `1` `boss_golem` (volcano, Lv 15, 17–28 from `VOLCANO` or fallback `{ x: VOLCANO.x - 16, z: VOLCANO.z + 10 }`), `5` `stag` (plains, Lv 1–2, spacing > 7).
   - **Island 2 (`seed = 29`):** Up to **16 creatures** — `6` `goblin` (forest, Lv 5–8), `5` `wolf` (plains, Lv 4–6), `4` `golem` (volcano, Lv 12–14), `1` `boss_golem` (volcano, Lv 18).
3. **Update Loop, Detection & Aggro (`src/game/IslandEngine.ts:1610–1649`, `src/game/enemyAiSystem.ts:370–428`, `src/game/skillExecutor.ts:691–693`):**
   - `IslandEngine.renderFrame` caps `dt <= 50 ms` and executes `stepCombatEntities` and `stepEnemies` every rendered frame.
   - Safe zone: `safe = ctx.isSand(hero.position.x, hero.position.z)` blocks new aggro and clears `o.angry`.
   - Stealth & Crouch: `clock < ctx.getStealthUntil()` or `dead` blocks aggro and clears `o.angry`; `shadow_step` also resets `w.angry = false` on all enemies (`skillExecutor.ts:691–693`). Crouching (`ctx.isCrouching()`) scales detection to `stat.aggroRadius * 0.2`.
   - Damage aggro: `applyDamageToEnemy` and `applyPassiveReflectDamage` (`src/game/combatSystem.ts:181, 268`) set `o.angry = true` on hit (including passive stags and ally-sourced hits).
4. **Leash, Regeneration & Wander (`src/game/enemyAiSystem.ts:417, 424–426, 569–590`):**
   - Aggro drops if `dead || safe || isStealthed || leash > 15 || d > 13`.
   - Unaggroed enemies out of combat for `>= 6000 ms` regenerate `2% maxHp/sec` (and restore `bossPhase` for `boss_golem`).
   - If `leash > 3.5`, enemies walk home at `0.0022`; otherwise every `3000 + rand() * 4000 ms` they pick a random point within `±2.5` of `home` at speed `0.0013`.
5. **Movement, Steering & Collision (`src/game/enemyAiSystem.ts:592–622`):**
   - Moves along direct `(to.x - w.x, to.z - w.z)` toward `hero.position` (chase), `o.home` (return), `o.wander` (idle), or `w - dir * 6` (stag flee).
   - Resolves against static `ctx.solids` (trees, active nodes, rocks, buildings, NPCs) with fixed push radius `min = q.r + 0.45`. Rejects moves failing `ctx.insideIsland(x, z, 1) && !ctx.isSand(x, z)`.
6. **Attack Cadence, Boss Phases, Death & Respawn (`src/game/enemyAiSystem.ts:388–412, 436–568`, `src/game/combatSystem.ts:95–168, 272–290`):**
   - Hostile attack trigger (`d <= stat.reach && o.cool <= 0`): `leap = rand() < 0.35`, `attack(leap ? 'pounce' : 'bite')`, `hitIn = leap ? 700 : 380`, `dmg = leap ? o.heavyDmg : o.baseDmg`, `cool = leap ? 2400 : 1650`.
   - Hit resolution (`o.hitIn <= 0 && d < stat.reach + 0.7 && !dead`): applies `shieldReduction`, `damageReduction`, Knight `resolveKnightIncomingHit()` (Iron Bastion + thorns reflection), SFX/VFX/floating text, and purely visual shockwaves for `golem`/`boss_golem`. Stun cancels `o.hitIn = -1`; Slow cuts chase speed to `0.5x` (`0.55x` for fleeing stags).
   - `boss_golem` updates `bossPhase` (`2 -> 1 -> 0`) at `2/3` and `1/3` HP (`combatSystem.ts:184–201, 273–290`), playing shockwave VFX and `"Elder Golem Enraged! HP bar broken!"`.
   - Defeat clears target lock, drops species loot/XP, saves `localStorage`, tilts mesh over `500 ms`, hides at `2500 ms`, and respawns at `o.home` after `stat.respawnMs` (28–60s) when hero distance from `home` > 9.
7. **Animation & Asset Pipeline (`src/game/models.ts`, `src/game/fikitHero.ts`, `src/anim/fikitAnim.ts`, `src/game/nameplates.ts`, `public/assets/`):**
   - Procedural `WolfRig` rigs drive all 5 enemy models (`createWolf` also powers `createCompanionWolf` at `models.ts:1320–1353`).
   - Visual updates are culled beyond `d >= 28` unless `o.angry` (`enemyAiSystem.ts:623`); emissive writes cache `lastEmissiveHex`; `MobaNameplate.update()` (`nameplates.ts:44–51`) caches `lastKey` so canvas textures only redraw when HP/level/label changes.
   - `combat.json` + `sneak.json` contain 35 22-bone Mixamo clips (`public/assets/animations/manifest.json`), currently only used by the playable hero (`fikitHero.ts`).
   - `public/assets/creatures/` already contains `minotaur-base.glb` (22 Mixamo bones, 4,955 tris, 1 material, tested 33/33 `combat.json` compatible in `lab/creatures.ts`) and `alpine-ibex-base.glb` (26 quadruped bones, 2,844 tris, 1 material / 1 draw call, baked `Idle`/`Walk`/`Run`).

##### 3. Problems and Weaknesses (`VERIFIED` Unless Marked `ASSUMPTION`)

1. **Zero Behavioral Differentiation Across Hostile Species:** Wolves, goblins, golems, and the Elder Golem share identical chase/attack/cooldown logic (`enemyAiSystem.ts:555–568`).
2. **Cosmetic-Only Boss Phases (`boss_golem`):** Crossing `2/3` and `1/3` HP changes `o.bossPhase` and announces enrage (`combatSystem.ts:273–290`), yet `stepEnemies` never reads `o.bossPhase` — stats, speed, reach, cooldowns, and abilities remain unchanged.
3. **Visual-Only Golem AoE Slam:** `golem` and `boss_golem` spawn expanding shockwave rings (`endScale` `2.5` / `3.5`) on hit (`enemyAiSystem.ts:494–504`), while damage remains a single-target hero check (`d < stat.reach + 0.7`), miscommunicating AoE danger and ignoring summons.
4. **Unused Procedural Animation Capabilities:** `createWolf` implements a complete `howling` animation (`models.ts:1749–1830`) that `enemyAiSystem.ts:624` hard-codes to `false`; `createGoblin`, `createGolem`, and `createStag` ignore `_howling`; `createStag.attack` is a no-op.
5. **No Enemy-to-Enemy Separation & Uniform Obstacle Radius:** Fixed `q.r + 0.45` obstacle push (`enemyAiSystem.ts:605`) ignores creature scale (`0.35` wolf vs `0.98` boss), letting golems clip obstacles; no pairwise enemy separation lets packs stack on the exact same spot.
6. **Stuck-Prone Straight-Line Steering & Permanent Stag Panic:** When straight-line movement (`enemyAiSystem.ts:593–619`) hits `!insideIsland`, `isSand`, or dense solids, enemies stop (`run = false`) rather than sliding tangentially — especially noticeable when fleeing stags hit borders or trees. Moreover, shooting/hitting a stag sets `o.angry = true` with no calm-down timer until leash (`15`), sand, or stealth resets it.
7. **Windup Hit Check Ignores Facing/Dodge:** Once `o.hitIn` starts, impact checks only `d < stat.reach + 0.7` (`enemyAiSystem.ts:440`), so dodging behind an enemy still connects if within radius.
8. **Summons Pull Aggro Onto the Hero:** Ally summons (`ctx.summons`, `enemyAiSystem.ts:305–367`) trigger `o.angry = true` (`combatSystem.ts:268`), which draws enemies toward `hero.position` because summons cannot be targeted by `stepEnemies`.
9. **Heavy Procedural Mesh & Material Duplication (GPU/Android Bottleneck):**
   - `createWolf()` (`models.ts:1355–1728`) creates **64 separate `BufferGeometry` + `Mesh` objects per wolf** (including 36 individual mane spike meshes, 18 chest/spine spikes, 12 claw spikes) and per-instance materials (6 wolves = ~384 mesh draw candidates).
   - `createGoblin()` (`models.ts:2008–2154`) calls `ball()` 23 times + 6 club spikes + 1 handle, creating **31 separate `MeshStandardMaterial`s and 32 `BufferGeometry`s per goblin** (~124 materials on Island 1; ~186 on Island 2).
   - `createGolem`, `createBossGolem`, and `createStag` similarly create fresh geometries/materials per spawn rather than sharing static assets.
10. **Uncapped AI Loop Cadence & Pointer Raycast Scope:** All 20 creatures run `stepEnemies` every rendered frame (including distant wandering/idle `solids` loops at `d >= 28` and corpse tilt math). `pointerInput.ts:48–56` recursively traverses all living enemy hierarchies on every `pointerdown`.
11. **Shared Runtime RNG Reference:** `stepEnemies` consumes `ctx.rand()` (`enemyAiSystem.ts:562, 581–584`). Safe post-build, but any future AI changes touching `spawnEnemy` `rand()` calls during world build risk breaking `seed = 11` determinism.

##### 4. Creature-by-Creature Analysis

- **Shadow Wolf (`wolf`, 6 in Forest Lv 1–3; 5 in Island 2 Plains Lv 4–6):** Speed `0.0046`, reach `1.6`, aggro `5.8`, scale `0.35`, `createWolf` (64 meshes; `bite`, `pounce`, unused `howling`, tail wag/tuck). High potential for pack identity: howling on first sight to alert nearby wolves, flanking offsets when 2+ wolves chase, and telegraphed pounce.
- **Forest Goblin (`goblin`, 4 in Forest Lv 3–7; 6 in Island 2 Forest Lv 5–8):** Speed `0.0044`, reach `1.75`, aggro `6.4`, scale `0.44`, `createGoblin` (32 meshes, 31 materials; club slam + spin). Needs mechanical distinction from wolves (e.g., opening rock/dart throw at mid-range or low-HP retreat/skirmish) and urgent material/mesh sharing.
- **Lava Golem (`golem`, 4 in Volcano Lv 10; 4 in Island 2 Lv 12–14):** Speed `0.0031`, `480 HP`, `22 DEF`, reach `2.2`, aggro `6.8`, scale `0.64`, `createGolem` (14 meshes, 3 mats). Needs species-scaled `bodyRadius` collision, synced `hitIn` (`~520 ms` vs `950 ms` slam animation), and real AoE ground-slam damage matching its shockwave VFX.
- **Elder Lava Golem (`boss_golem`, 1 in Volcano Lv 15; 1 in Island 2 Lv 18):** `1450 HP`, `30 DEF`, speed `0.0032`, reach `2.6`, aggro `8.5`, scale `0.98`, 3-tier `x3` nameplate (`nameplates.ts:92–110`). Largest missed gameplay opportunity: needs active `bossPhase` (`2 -> 1 -> 0`) escalation (faster cadence, telegraphed ground AoE/eruption ring, wider `~22` leash so Mage kiting doesn't force constant 2%/sec regen + phase reset).
- **Plains Stag (`stag`, 5 in Plains Lv 1–2):** Fastest (`0.0054`), `45 HP`, `passive: true`, scale `0.65`, `createStag` (12 meshes, 3 mats). Drops `meat`, `hide`, and Skinning XP. Needs herd-startle propagation, calm-down timer (`fleeUntil`), grazing pauses, and obstacle-sliding steering (`±45°`) so stags don't stall on trees/coastlines.

##### 5. Recommended Improvements (`PROPOSED` — Prioritized by Impact & Cost)

> **Constraint:** All proposals preserve `seed = 11` world-build `rand()` sequence (using `Math.random()` or an isolated runtime AI PRNG) and avoid rewriting the existing `stepEnemies`/`ENEMY_STATS` architecture.

- **R1 (Priority 1) — Wire Real `boss_golem` Phase Mechanics & Telegraphed Golem AoE Slams**
  - *Details:* Read `o.bossPhase` in `stepEnemies` (`2 -> 1 -> 0`) to shorten cooldowns/windups, trigger a phase-transition magma pulse, convert `golem`/`boss_golem` heavy `'pounce'` into a telegraphed ground-ring AoE slam hitting hero + summons, widen boss leash (`~22`), and sync golem `hitIn` to animation peak.
  - *Why it matters:* Resolves the mismatch between the boss's `"Enraged!"` / shockwave presentation and zero mechanical escalation.
  - *Expected gameplay benefit:* Turns the volcano boss into a skill-based encounter rewarding dodge/block timing across all 3 classes.
  - *Technical complexity:* `Low–Medium`.
  - *Performance impact:* Negligible (1 boss per island; reuses `CombatVfxManager` ring geometry).
  - *Dependencies and risks:* Balance check needed against Lv 12–15 player HP (`src/game/data.ts`) and volcano crater lava burn zones (`IslandEngine.ts:2144–2185`).

- **R2 (Priority 1) — Data-Driven Species AI Profiles + Wolf Howl/Flanking & Stag Calm/Steering**
  - *Details:* Extend `ENEMY_STATS` with optional behavior tuning (`leashRadius`, `bodyRadius`, `behavior`, `windupMs`). Trigger `createWolf`'s existing `howling` animation (`~900 ms`) to alert nearby wolves (`d < 9`) with slight flanking angles; add stag `fleeUntil` calm timer + herd startle (`d < 5`) + `±45°` tangent fallback steering; add `q.r + stat.bodyRadius` collision and pairwise enemy separation (`d < 20`).
  - *Why it matters:* Activates already-implemented rig features (`howling`) and eliminates pack stacking and stag wall-stalling.
  - *Expected gameplay benefit:* Distinct ecological feel per zone (pack hunters in forest, scattering herds in plains, heavy bruisers in volcano).
  - *Technical complexity:* `Low–Medium`.
  - *Performance impact:* Neutral (`<= 20` enemies => tiny pairwise separation check only within `d < 20`).
  - *Dependencies and risks:* Must keep runtime randomness isolated from `worldBuilders` `rand()`, preserve crouch `0.2x` detection and `shadow_step`/`shadow_veil` stealth clears, and add coverage in queued `scripts/verify-combat.ts`.

- **R3 (Priority 1 / Performance) — Consolidate Procedural Enemy Meshes & Materials (Wolf & Goblin First)**
  - *Details:* Merge static vertex-colored parts in `createWolf` (64 meshes -> ~10 articulated sub-groups) and share cached `BufferGeometry`/`MeshStandardMaterial`s in `createGoblin` (31 materials -> 2–3 shared templates, isolating emissive hit flash via single-clone-on-flash or 1 shared-per-entity flashable material).
  - *Why it matters:* Eliminates ~300+ redundant mesh draw candidates and ~120–180 redundant shader/material instances across Island 1 and Island 2.
  - *Expected gameplay benefit:* Higher, steadier FPS and lower memory pressure on Android WebGL without altering gameplay or visual silhouettes.
  - *Technical complexity:* `Medium` (animated sub-groups and `o.userData.wolf` raycast tags must stay intact).
  - *Performance impact:* **High positive GPU/Android impact** (cuts enemy main-pass and shadow-pass draw calls by ~65–80%).
  - *Dependencies and risks:* Naive material sharing breaks per-enemy `o.mats` emissive hit/stun/slow flashes unless flash materials are isolated per active/flashing entity.

- **R4 (Priority 2) — Distinct Goblin Skirmish Behavior & Windup Readability**
  - *Details:* Give `goblin` a mid-range thrown pebble/dart (reusing projectile infrastructure) or low-HP evade step (`hp < 25%`) + wider camp patrol, plus clearer heavy-attack windup telegraphs across enemies.
  - *Why it matters:* Differentiates Forest Goblins mechanically from Shadow Wolves in the same biome.
  - *Expected gameplay benefit:* Richer tactical variety for melee/ranged classes.
  - *Technical complexity:* `Medium`.
  - *Performance impact:* Low (bounded projectile/VFX pools).
  - *Dependencies and risks:* Enemy projectiles must obey Knight block/Iron Bastion, Mage Aether Barrier, and Island 2 scaling.

- **R5 (Priority 2 / Performance) — Distance-Tiered AI Ticks & Raycast Pre-Filtering**
  - *Details:* Stagger `stepEnemies` updates for distant idle creatures (`!o.angry && d >= 28` at ~2–5 Hz, skipping `solids` loops when stationary), and filter `ctx.wolves` by distance (`< 22`) or lightweight bounds before `ray.intersectObjects(..., true)` on `pointerdown` (`pointerInput.ts:48–54`).
  - *Why it matters:* Protects CPU frame budget (`p95`/`max` frame time) as creature counts grow on current and future islands.
  - *Expected gameplay benefit:* Fewer micro-stutters on mobile touch input and movement.
  - *Technical complexity:* `Low`.
  - *Performance impact:* **Medium–High positive CPU impact**.
  - *Dependencies and risks:* Accumulate `dt` accurately for `o.dead` respawn timers and regen; keep `TARGET_LOCK_RANGE` (`16`) consistent.

- **R6 (Priority 3 / Asset Upgrade) — Wire Bundled `alpine-ibex-base.glb` & `minotaur-base.glb` + Unused Combat Clips**
  - *Details:* Optionally adopt already-bundled `alpine-ibex-base.glb` (1 draw call) and `minotaur-base.glb` (22 Mixamo bones, 33/35 `combat.json` clips including unused `Zombie attack`, `Punch cross`, `Kick`, `Knockback`, `Hit chest`, `Death`) using cached `GLTFLoader` + skeleton cloning and `d < 28` `AnimationMixer` sleep culling.
  - *Why it matters:* High-quality 3D assets already sit in `public/assets/creatures/` (~3.6 MB) and pass `lab/creatures.ts`.
  - *Expected gameplay benefit:* Major visual upgrade for wildlife/elites at **1 draw call per creature**.
  - *Technical complexity:* `Medium–High` (requires `WolfRig` adapter, `SkeletonUtils.clone`, `timeScale ~0.82` leg tuning per `docs/NEW-ASSET-PACKS.md:47`, and ACES lighting check).
  - *Performance impact:* Large draw-call savings vs procedural meshes, offset slightly by skeletal animation CPU cost (mitigated via `d < 28` culling).
  - *Dependencies and risks:* Requires explicit **Game Director approval**, preservation of `seed = 11` `rand()` order, and passing `npm run verify:manifest` if Island 1 spawns change.

##### 6. Performance Recommendations (PC + Android Focus)

1. **Mesh & Material Consolidation (Primary GPU Lever):** Merge static wolf spikes/shells and share goblin geometries/materials (`R3`) to slash both main-camera draw calls and `512x512` mobile shadow-map (`worldBuilders.ts:294`) render cost.
2. **Three-Tier Distance AI & Animation LOD:** Full 60 Hz (`o.angry || d < 18`), ~15 Hz (`18 <= d < 28`), and ~2 Hz regen/respawn-only (`d >= 28`, keeping existing `userData.update` animation cull at `d >= 28`).
3. **Preserve Session Entity Pooling & Pool Floating Damage Popups:** `stepEnemies` already pools enemy instances across death/respawn (`o.dead` hides and resets the existing rig at `enemyAiSystem.ts:397–406`). Keep this pattern for any GLB creatures, and consider pooling `FloatingTextEffect` `CanvasTexture` sprites in `src/game/vfx.ts` to reduce GC spikes during multi-target AoE combat.
4. **Pre-Filter Pointer Raycasts:** Restrict `ray.intersectObjects` in `pointerInput.ts:48–54` to nearby non-dead enemies (`d < 22`) before traversing child meshes.

##### 7. Missing Information (`UNVERIFIED` / `ASSUMPTION` Gaps)

1. **Physical Android 3x60s Telemetry (`BLOCKED`):** No real-device `lab/benchmark.html` JSON captures exist yet in `docs/performance/`; Android impact estimates are inferred from PC baselines (`44.99 FPS`, median `16.7 ms`, p95 `33.4 ms`, `~350` draw calls, `~401k` tris) and static mesh/material inspection.
2. **Active Combat Benchmark Runs:** Recorded PC runs were predominantly idle/settle windows; multi-enemy aggro + AoE VFX `p95` spikes have not yet been profiled in `islandBenchmark.ts`.
3. **Live Runtime Manifest Re-Export:** No live browser run was executed during this read-only evaluation; exact runtime `place()` vs fallback coordinates for all 20 Island 1 enemies were not re-exported in this session (last headless verification on 2026-12-09 matched `11/11` enemies `9–19` against `docs/island-runtime-manifest.json`).
4. **External Unbundled Packs (`/home/elreec/Downloads/fikit/`):** Only `minotaur-base.glb`, `alpine-ibex-base.glb`, and docs (`docs/NEW-ASSET-PACKS.md`) exist in this repo workspace.
5. **Game Director Roster Intent (`ASSUMPTION`):** Whether `minotaur` / `alpine-ibex` belong on Island 1, Island 2, or future islands requires explicit Game Director confirmation.

##### 8. Suggested Implementation Roadmap (`PROPOSED` — Incremental `كتلة-كتلة`)

- **Phase 0 (Pre-requisite, Queued Item 4):** Add `scripts/verify-combat.ts` (`npm run verify`) covering damage formulas, stealth/crouch, shields/Knight Bastion, stun cancel, and AI aggro/leash invariants.
- **Phase 1:** Boss phase mechanics (`o.bossPhase`), telegraphed golem/boss AoE slam, wider boss leash, synced `hitIn`, and summon aggro handling (`R1`).
- **Phase 2:** `ENEMY_STATS` species AI profiles, wolf howling/pack alert/flanking, stag calm timer/herd flee/tangent steering, pairwise separation, and `bodyRadius` collision (`R2`).
- **Phase 3:** Wolf/goblin mesh merging + shared material refactor, 3-tier distance AI throttling, and `pointerInput.ts` raycast pre-filter (`R3`, `R5`).
- **Phase 4:** Physical Android 3x60s benchmark gate via `lab/benchmark.html` before/after Phase 3.
- **Phase 5 (Pending Approval):** Goblin skirmish tactics (`R4`) and optional `alpine-ibex-base.glb` / `minotaur-base.glb` integration (`R6`) gated by `npm run verify:manifest`.

##### 9. Final Verdict — The 3 Most Valuable Improvements

1. **Real `boss_golem` Phase Mechanics & Telegraphed Golem AoE Slams (`R1`):** Closes the largest gameplay/presentation gap at minimal cost and zero asset risk.
2. **Wolf & Goblin Mesh/Material Consolidation + Distance-Tiered AI Throttling (`R3` + `R5`):** Removes ~150+ redundant materials and ~300+ mesh draw candidates, delivering the biggest Android frame-pacing safety margin.
3. **Lightweight Species AI Profiles — Wolf Pack Howling/Flanking & Stag Calm/Steering (`R2`):** Activates already-built `howling` animation code and fixes passive stag wall-stalling while preserving the clean `stepEnemies` architecture.

---

#### Task Metadata (`AGENTS.md` Template)

- **Work Completed:** Audited all AI, combat, spawning, rig, animation, VFX, nameplate, pointer-picking, and performance docs/source files; wrote and stored the complete 9-section analysis report above.
- **Files Modified:**
  - `conversation.md` — Added the full 9-section Evaluation Test 01 report inside Section 10 (`Agent Reports`). Zero gameplay source files, assets, configs, or other project files modified.
- **Verification:**
  - Direct source & doc inspection across `AGENTS.md`, `conversation.md`, `docs/*`, `src/game/*`, `src/gameplay/*`, `src/anim/*`, `lab/creatures.ts`, `public/assets/*` — passed (`0` unverified source claims; `0` gameplay files touched).
  - Read-back verification of `conversation.md` contents and formatting check (no CRLF, no conflict markers, no trailing whitespace, historical lines `1–584` intact) — verified after edit.
  - `npm run verify`, `npm run lint`, `npm run build` — NOT RUN (documentation-only update to `conversation.md`; zero code changes).
  - `git status` / `git commit` / `git push` — NOT RUN (`.git` absent in sandbox; Git operations reserved for project owner).
- **Decisions:** None implemented (all recommendations `R1–R6` and Phases `0–5` are `PROPOSED` awaiting Game Director sign-off).
- **Problems / Limitations:** Physical Android 3x60s telemetry (`lab/benchmark.html`) remains `BLOCKED`; out-of-scope observations documented in Section 3 (`hitIn` facing/dodge check, ally-triggered aggro, `stepEnemies` runtime `ctx.rand()`).
- **Next Steps:** Game Director review and approval of desired `PROPOSED` phases; proceed with queued Item 4 (`scripts/verify-combat.ts`).
- **Approval Required:** Game Director approval before implementing any `R1–R6` AI, balance, rig, or asset changes.
