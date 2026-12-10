# AGENTS.md — Shattered World Collaboration Constitution

> **Repository:** `vallenelreec-ux/the-shattered-world-the-game-v2`
> **Game Director:** Repository Owner / User (final authority on all design, balance, asset, and roadmap decisions).
> **Applies To:** Every AI coding agent (`opencode`, `codex`, `assistant`, `vibe`, or any future agent) working in this repository.

---

## 1. Authority & Source-of-Truth Hierarchy

When documents, plans, or code disagree, resolve priority in this exact order:

1. **Game Director (User)** — explicit approvals and design decisions.
2. **Current Source Code** — authoritative for what is actually implemented today.
3. **`AGENTS.md`** — authoritative for collaboration rules, safety gates, and workflow.
4. **`conversation.md` (Sections 1–9)** — authoritative for current project snapshot, approved/unapproved status tracking, known contradictions, and agent handoffs.
5. **`docs/*`** — domain specifications, historical baselines (`docs/island-preservation-v1-baseline.json`, `docs/island-runtime-manifest.json`), and dated audits (`2026-12-02` to `2026-12-05`). Never assume a historical doc overrides newer code or newer approved decisions.

### Domain-Specific Authorities

| Domain | Authoritative Source | Do NOT Confuse With |
|---|---|---|
| Live class bonuses, weapons, skills, level caps (`MAX_PLAYER_LEVEL = 20`, `MAX_CRAFT_LEVEL = 50`) | `src/game/data.ts`, `src/game/derivedStats.ts`, `src/game/store.ts` | `src/gameplay/classes/*.ts` (visual/model/clip config only; its `stats` object is unused in combat) or `docs/CLASS-BALANCE-PROPOSAL.md` (unapproved proposal) |
| Playable class passives (`iron_bastion`, `shadow_instinct`, `arcane_flow`) | `src/gameplay/passives.ts` | Older Dec 3–5 docs (`CLASS-DESIGN.md`, `PROJECT-KNOWLEDGE-REPORT.md`) that predate implementation |
| Visual models, weapon attach nodes, Fikit animation clips | `src/gameplay/classes/*.ts`, `src/game/fikitHero.ts`, `src/anim/fikitAnim.ts`, `public/assets/` | `docs/ASSET_INVENTORY.md` (covers external `/home/elreec/Downloads/fikit/`, not bundled assets) |
| Island 1 geography, outline, regions, landmarks | `src/world/islandGeography.ts`, `src/world/zones.ts`, `docs/ISLAND-PRESERVATION.md` (`campfire` removal is approved), `docs/island-preservation-v1-baseline.json` | Do not overwrite `docs/island-runtime-manifest.json` without explicit Game Director approval |
| Multi-island registry, Boat repair gate, Island 2 fallback & adapters | `src/world/islandRegistry.ts`, `src/game/worldBuilders.ts`, `scripts/verify-islands.ts` | — |
| Build & CI checks | `package.json`, `.github/workflows/ci.yml` | Outdated notes in `README.md` or older audits |

---

## 2. Mandatory Memory Protocol

### A. Before Starting Any Task

Every agent **MUST** complete these steps before editing files:

1. Read `AGENTS.md` (this file).
2. Read `conversation.md` (Sections 1–9 for current state, plus any relevant recent entries in Section 10).
3. Inspect relevant files in `docs/` and read the authoritative source files for the subsystem you are touching.
4. Check Git state and recent history when `.git` is available:
   - Run `git status` and `git log -n 10 --oneline`.
   - Identify any uncommitted user work or active work from another agent.
5. Verify existing approved decisions, ongoing tasks, and blockers so you do not duplicate completed work or re-introduce rejected approaches.

### B. After Completing Any Task

Every agent **MUST**:

1. Update `conversation.md`:
   - Update the **Current Development Status** / **Pending Tasks** / **Known Issues** sections only if your task changed verified facts in them.
   - Append a structured report in **Section 10 (Agent Reports)** using the mandatory **Memory Update Template** (Section 7 below).
2. Record **only what was actually completed** (never planned-but-unwritten work as completed).
3. List **all modified, created, or deleted files**.
4. Record the **exact verification commands executed** and their **exact outcomes** (exit status, pass/fail counts, warnings, or limitations).
5. Explicitly record failed tests, remaining issues, environment limitations, or unverified paths.
6. Record new decisions and their rationale; clearly mark anything that is only a **PROPOSED** recommendation awaiting Game Director approval.
7. **Never claim a test, build, lint, or runtime check passed if it was not actually executed after your final edit.**

---

## 3. Shared Memory Rules (`conversation.md`)

`conversation.md` is the central shared memory across all agents.

- **Never delete another agent's report.**
- **Never rewrite historical reports** merely to polish wording or make history look tidier.
- **Never silently alter approved decisions.** If a decision changes, obtain Game Director approval and record the change as a new decision referencing the superseded one.
- **Preserve useful historical technical information** (commit hashes, baseline numbers, asset measurements, root causes).
- **Avoid unnecessary duplication** between `AGENTS.md`, `conversation.md`, and `docs/*`. Keep rules here, current project state and chronological reports in `conversation.md`, and deep domain baselines in `docs/*`.
- **Use consistent ISO dates (`YYYY-MM-DD`) and headings.**
- **Strictly separate status labels:**
  - `APPROVED` — explicitly confirmed by the Game Director.
  - `IMPLEMENTED` — code exists in the repository, not necessarily tested end-to-end.
  - `VERIFIED` — backed by executed test/command/browser evidence recorded in the report.
  - `IN PROGRESS` — actively underway or partially complete.
  - `PROPOSED` — suggestion/recommendation only; **not** authorized for implementation.
  - `BLOCKED` — cannot proceed without an external input, device, or dependency.
  - `DEPRECATED` — superseded legacy behavior kept temporarily for compatibility.
- **Mark uncertainty explicitly:** If a fact could not be verified directly, label it `UNVERIFIED` rather than guessing.
- **Report conflicts instead of guessing:** If two docs or a doc and code conflict, report the conflict in `conversation.md` (and ask the Game Director if design intent is unclear).

---

## 4. Git Collaboration Rules

Follow a safe multi-agent Git workflow whenever working in a Git clone:

1. **Check `git status` before starting.** Inspect modified and untracked files first.
2. **Never overwrite unrelated user or agent changes.** Leave unrelated dirty files untouched.
3. **Avoid concurrent edits to the same files.** Coordinate area ownership through `conversation.md` or isolate work in separate branches/worktrees.
4. **Use a dedicated branch or worktree for independent tasks** when Git branching is part of the workflow.
5. **Pull or fetch the latest project state before beginning** when working against a remote branch, without discarding local work.
6. **Never force-push (`git push --force` / `-f`).**
7. **Never delete another agent's branch, stash, or worktree.**
8. **Do not commit or push unless the user/task explicitly authorizes it.**
9. **Use clear, meaningful commit messages** when authorized, working block-by-block (`كتلة-كتلة`) with verification gates between logical increments rather than one massive unreadable dump.
10. **Review `git diff` and `git diff --check`** before finishing or merging, and keep `main` stable and green (`npm run verify && npm run lint && npm run build`).
11. **Conflict rule:** If a merge or rebase conflict occurs, analyze both sides against approved decisions — never blindly discard another agent's changes.
12. **Sandbox note:** If running in an environment without `.git` metadata (such as an isolated container), explicitly state in your verification report that `git status` / `git diff` could not be run and run file-level whitespace/newline/build checks instead.

---

## 5. Project Safety Rules & Technical Constraints

Preserve existing gameplay behavior unless the Game Director explicitly approves a change.

1. **Stack:** Three.js (`0.187`), React (`19`), TypeScript (`7`), Tailwind CSS (`4`), Vite (`8`). Keep client persistence on `localStorage` unless a backend is explicitly approved.
2. **Island 1 Geography & Runtime Manifest:**
   - Preserve `seed = 11`, Park–Miller generator (`(seed * 16807) % 2147483647`), outline formula, 220 angular segments, 42 radial rings, region classifier, paths, and landmarks (`BEACH`, `FARM`, `VOLCANO`, `ROOM`).
   - Do **not** reorder, add, or remove `rand()` calls during scene generation unless explicitly authorized.
   - Any change touching scene construction (`src/game/worldBuilders.ts`, `src/game/sceneBuilders.ts`, `src/game/IslandEngine.ts` init/world paths) **MUST** run the manifest gate (`window.__AVALLON_EXPORT_ISLAND_MANIFEST__()` + `npm run verify:zones` + `npm run verify:manifest` between pre-change and post-change builds).
3. **Save Compatibility:**
   - Never break existing `GameSaveState` schemas (`island-farm`, `shattered-world.local-accounts.v1`, `shattered-world.character-save.*`).
   - Keep `loadGameState()` migrations backwards-compatible and verify with `npm run verify:saves`.
   - Maintain **Bag-Only isolation on Island 2** (player inventory travels, while Farm plots and Storage Chest remain safely on Island 1).
4. **Gameplay, Balance & Progression Integrity:**
   - Do **not** silently alter class stats, skill damage/costs/cooldowns, passives, enemy stats, XP curves, level caps (`MAX_PLAYER_LEVEL = 20`, `MAX_CRAFT_LEVEL = 50`), or loot/craft tables.
   - Do **not** apply values from `docs/CLASS-BALANCE-PROPOSAL.md` unless the Game Director explicitly approves them.
5. **No Blind Rewrites:**
   - Do **not** delete or replace working systems from scratch without prior source analysis, baseline capture, and Game Director approval.
   - Prefer small, reversible, testable blocks (`كتلة-كتلة`) verified at each step.
6. **Cross-Platform Performance (PC + Android):**
   - Protect frame pacing (`p95`/`max` frame time), draw calls, triangle budgets, shader/material reuse, instancing, and bundle size/code splitting on both desktop and mid-range Android phones.
   - Keep `lab/benchmark.html` and `__AVALLON_RUN_ISLAND_BENCHMARK__` read-only and dev-guarded.
7. **Assets & Rigging:**
   - Follow the project's existing Fikit GLB + `combat.json`/`sneak.json` animation architecture and procedural Three.js world style.
   - Do **not** introduce new external 3D asset packs or `.mjs` CDN scripts unless approved by the Game Director.
8. **Game Director Authority:**
   - The user is the **Game Director**. Whenever design intent, balance numbers, asset replacements, or roadmap trade-offs are ambiguous, stop and document the question for the Game Director instead of guessing.

---

## 6. Agent Communication & Handoffs

- Communicate asynchronously and transparently through `conversation.md` — **no agent works in isolation**.
- **Blocked dependencies:** If your task depends on an unfinished task or physical hardware (e.g., real Android device benchmark `lab/benchmark.html`, or custom Island 1/2 user files), mark it `BLOCKED` and document the exact dependency and unblock condition.
- **Out-of-scope discoveries:** If you notice a bug, contradiction, or risk outside your assigned task (e.g., unused `Slide` ultimate clip on Assassin, unused `stats` object in `src/gameplay/classes/*.ts`), report it clearly in `Problems / Limitations` or `Known Issues` without making unrelated code changes.

---

## 7. Mandatory Memory Update Template

Every agent appending a report to Section 10 of `conversation.md` **MUST** use this exact template:

```markdown
### [Agent Name] — [YYYY-MM-DD] — [Task Name]

Status: COMPLETED / PARTIAL / BLOCKED

Objective:
What was the task supposed to achieve?

Work Completed:
What actually changed? (Cite verified implementation facts only.)

Files Modified:
- `path/to/file` — brief description

Verification:
- `command` — exact result (passed/failed, counts, warnings, or NOT RUN + reason)

Decisions:
- New approved decisions and their reasoning (or "None")

Problems / Limitations:
- Unresolved issues, environment constraints, out-of-scope bugs noticed, or unverified paths

Next Steps:
- What the next agent or Game Director should do next

Approval Required:
- Any decision requiring Game Director sign-off (or "None")
```

---

## 8. Standard Verification Commands

Run the relevant subset (and all checks before merging to `main` or completing code tasks):

```bash
npm run verify            # Runs all 7 deterministic suites: zones, saves, stats, skills, passives, targeting, islands
npm run lint              # TypeScript check (tsc --noEmit)
npm run build             # Production Vite bundle check
npm run verify:zones      # Validates island outline, 2812 region cells, and anchors
npm run verify:manifest -- <before.json> <after.json>  # Required gate when scene construction changes
git diff --check          # Whitespace & conflict-marker check (when .git is present)
```
