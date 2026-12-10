# Unified Player Stat Architecture — Phase 1

**Status:** Implemented as an architecture-only extraction. Existing gameplay values and calculations remain authoritative; none of the numbers in `CLASS-BALANCE-PROPOSAL.md` were applied. No skills, resource rules, or save fields were changed.

## What changed

`src/game/derivedStats.ts` now contains the gameplay-only `ClassCombatProfile`, the shared `calculateDerivedStats()` function, the typed `StatModifier` shape, and the current shared base/growth rules. `GameStore.getDerivedStats()` adapts the existing class data and state into that function. Existing public stat getters remain and delegate to the new result, preserving callers and saves.

The visual/model/animation class definitions in `src/gameplay/classes/` were not imported or changed. Live gameplay still uses the existing class bonuses from `src/game/data.ts`; the new profile adapter maps those current values rather than replacing them with proposed balance values.

## Current profile shape and modifier stages

Each runtime profile contains:

- **Base stats:** the existing shared starting HP, attack bonus, basic hit, defense, critical chance/damage, speed, and resource pool.
- **Growth:** the existing shared level formulas, including the current floor behavior for Attack and Defense.
- **Class modifiers:** the existing `CLASSES` additive bonuses for HP, Attack, Defense, crit chance, Mana maximum, cooldown reduction, and movement speed.
- **Resource kind:** taken from the playable class, or from the selected weapon for a legacy Adventurer save.

The shared calculation pipeline applies these stages:

1. Base values and current level growth.
2. Current class modifiers and equipment values from `TIER_GEAR_SPECS` (including starter sword/boots compatibility).
3. Existing armor-set bonuses in the same order and with the same rounding as before.
4. Temporary effects and future flat/percentage modifiers. The current 10% HP buff enters here. The function accepts additional typed modifiers, but the game does not currently pass passive modifiers.
5. Existing caps and derived outputs: damage reduction from Defense, critical chance capped at 65%, cooldown reduction capped at 40%, and resource maximum.

For additional generic modifiers, flat values are summed first and percentage values are summed and applied after the existing equipment/set calculation. No optional modifiers are added to normal gameplay in this phase. Special runtime effects such as Fortress’s timed shield remain ability effects; they are not reclassified as permanent stats.

## Compatibility and dependencies

| Area | Existing path | Phase 1 result |
|---|---|---|
| Class source | `GameStore.getClassDef()` reads the current `CLASSES` entry. | `getClassCombatProfile()` maps those unchanged bonuses into the typed gameplay profile. |
| Saves | Class, level, gear, equipment flags, and buff expiry already live in `GameSaveState`. | No new save key, field, or migration. Existing saves load through the same path. |
| Equipment | `craftTierGear`, `unequipGear`, and `setGearLine` update the same `gear`/`eq` state. | The derived function reads that state plus `TIER_GEAR_SPECS`; equipment behavior is unchanged. |
| Set bonuses | `GameStore.getSetBonus()` computes the existing physical/magic set values. | Its output is passed to the unified function unchanged. |
| Temporary buff | `state.buff` stores its expiry time; the engine clears expired buffs. | The store converts the active HP buff to a generic `maxHp +10%` modifier. |
| Combat | `IslandEngine` reads max HP/resource, Attack bonus, Defense reduction, crit chance, cooldown reduction, and movement through store getters. | Those getters remain stable wrappers. The ordinary crit multiplier and basic-attack base damage now also come from the derived-stat result with the same values. No skill/Ultimate logic was rewritten. |
| UI | `App.tsx` seeds HUD data; `HudOverlay` consumes it; `LdoeInventoryView.tsx` shows derived Attack, Defense, reduction, crit chance, and movement; `GameModal.tsx` shows class selection’s existing class bonuses. | Getter-based HUD/UI remains compatible; the inventory’s basic Attack display now calls `getBasicAttackDamage()` instead of copying the formula. Class selection continues to show unchanged source bonuses. |
| State modifiers | `craftTierGear`, `unequipGear`, `setGearLine`, item buffs, and `gainPlayerXp()` update the same gear, buff-expiry, and level state. | Those existing writes are untouched. The derived function reads the current values; no save serialization or state transition changed. |
| Combat mitigation | `IslandEngine` calculates enemy armor mitigation and applies the returned player damage reduction during enemy attacks. | Enemy-defense math and timed shields are unchanged; this extraction centralizes the player Defense-derived reduction only. |
| Progression | `gainPlayerXp()` changes `playerLevel`; skill point and quest logic read the same level. | No progression or skill-point changes. Derived values update from the existing level. |
| Model/animation | `src/gameplay/classes/*.ts` controls character models, weapon nodes, and animation clips. | Kept separate; no model config values are used as gameplay stats. |

## Before/after equivalence

The baseline was captured from the pre-extraction `GameStore` getters at levels 1, 10, and 20 for each playable class. The comparison includes resource kind, maximum HP, class/equipment Attack bonus, shared basic-hit base, Defense, damage reduction, crit chance, cooldown reduction, movement, and maximum resource.

| Class / level | Max HP | Attack bonus | Basic-hit base | Defense | Damage reduction | Crit chance | Crit damage | CDR | Speed | Max resource | After pipeline |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Knight 1 | 155 | 8 | 18 | 17 | 22.0779% | 5% | 1.50× | 0% | 1.00× | Aura 100 | Identical |
| Knight 10 | 209 | 15 | 30 | 21 | 25.9259% | 7.25% | 1.50× | 0% | 1.00× | Aura 100 | Identical |
| Knight 20 | 269 | 23 | 44 | 26 | 30.2326% | 9.75% | 1.50× | 0% | 1.00× | Aura 100 | Identical |
| Assassin 1 | 115 | 12 | 18 | 7 | 10.4478% | 20% | 1.50× | 0% | 1.10× | Aura 100 | Identical |
| Assassin 10 | 169 | 19 | 30 | 11 | 15.4930% | 22.25% | 1.50× | 0% | 1.10× | Aura 100 | Identical |
| Assassin 20 | 229 | 27 | 44 | 16 | 21.0526% | 24.75% | 1.50× | 0% | 1.10× | Aura 100 | Identical |
| Mage 1 | 115 | 15 | 18 | 7 | 10.4478% | 9% | 1.50× | 5% | 1.02× | Mana 140 | Identical |
| Mage 10 | 169 | 22 | 30 | 11 | 15.4930% | 11.25% | 1.50× | 5% | 1.02× | Mana 185 | Identical |
| Mage 20 | 229 | 30 | 44 | 16 | 21.0526% | 13.75% | 1.50× | 5% | 1.02× | Mana 235 | Identical |

**Result:** before and after values match exactly for all nine snapshots. A SHA-256 comparison over **186,624 pre-change playable-class combinations** also matches: `fcf5804a79437de9b5f0c4633b1cb25f62115b369554da73abd626745f1fe9d6`.

The exhaustive grid covers all combinations of levels 1–20, playable class, both gear lines, gear tiers 0–5 in all four slots, starter sword and boots flags on/off, and the temporary HP buff on/off. `scripts/verify-unified-stats.ts` compares the new result with a frozen copy of the old formulas for those scenarios. It additionally checks legacy Adventurer saves with each of the three weapon choices against the old formulas. Together these checks cover **2,488,320 scenarios**. The historical playable-class digest is computed for levels 1, 10, and 20 only, matching the explicitly captured pre-change matrix.

## Files changed for Phase 1

- `src/game/derivedStats.ts` — typed gameplay profile, stat modifiers, common base/growth, and sole derived-stat function.
- `src/game/store.ts` — profile adapter and stable getter wrappers; no save schema change.
- `src/game/IslandEngine.ts` — basic attack base and ordinary crit multiplier read from the shared result; all skill/combat behavior remains in place.
- `src/components/LdoeInventoryView.tsx` — uses the shared basic Attack display value.
- `scripts/verify-unified-stats.ts` — pre-change equivalence oracle and exhaustive regression check.
- `docs/UNIFIED-STAT-ARCHITECTURE.md` — this architecture and audit record.

## Scope boundaries and unresolved issues

- Attack speed is not a live gameplay stat; current action locks remain unchanged. Adding and consuming it needs a separately approved phase.
- Critical damage is currently a shared 1.5× multiplier and is not shown in the UI. The pipeline exposes it without changing its value.
- Current class combat bonuses remain in `src/game/data.ts`; visual class metadata remains in `src/gameplay/classes/`. The separate absolute model stats are still inconsistent by design and are not selected as the gameplay source.
- Future passives can supply typed flat/percentage modifiers, but there is no passive tree, stacking definition, passive UI, or passive caller yet. This work does not choose passive balance values or implement them.
- Existing per-skill effects (including their rank behavior), resource rules, enemy defense, shields, stealth, and attack timings are intentionally outside this extraction.

## Validation

- Pre-change baseline captured for all three classes at levels 1, 10, and 20.
- `npx tsx scripts/verify-unified-stats.ts` — **passed**: 2,488,320 scenarios matched the frozen old formulas; playable-class SHA-256 matched the pre-change capture.
- `npm run lint` — **passed** (`tsc --noEmit`).
- `npm run build` — **passed**. Vite emitted the existing config-loader/`__dirname` notice and bundle-size warning.
- No project unit-test script is configured; the exhaustive stat-equivalence verifier was run directly.
