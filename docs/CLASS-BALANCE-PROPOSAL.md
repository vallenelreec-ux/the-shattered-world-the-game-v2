# Shattered World — Class Balance Proposal

**Status: proposal only.** No gameplay values or code were changed while preparing this document. Existing values below describe the current implementation; recommended values are a separate design proposal and require approval before implementation.

## Goals and recommendation at a glance

Keep the three distinct roles: Knight is the durable close-range controller, Assassin is the mobile burst specialist, and Mage is the ranged area-damage and utility caster. Replace the split stat sources with one derived-stat pipeline, use one level formula for all classes, and let class identity come from a small class profile rather than per-class calculation branches.

Recommended level-1 profile:

| Stat | Knight | Assassin | Mage |
|---|---:|---:|---:|
| Max HP | 150 | 105 | 110 |
| Attack Power | 22 | 20 | 21 |
| Defense | 22 | 7 | 9 |
| Critical chance | 5% | 15% | 8% |
| Critical damage multiplier | 1.50× | 1.90× | 1.60× |
| Movement multiplier | 0.95× | 1.15× | 1.00× |
| Attack speed multiplier | 0.90× | 1.05× | 0.95× |
| Resource | Aura | Aura | Mana |
| Max resource | 100 | 100 | 100 |
| Cooldown reduction | 0% | 0% | 5% |

The values deliberately leave the Knight clearly sturdier, the Assassin faster and more likely to land a high-damage critical, and the Mage at range with efficient cooldowns and area effects. Assassin’s higher critical multiplier is paired with lower HP and defense. These are starting recommendations, not proven final balance; playtesting against the same enemy and equipment assumptions should tune them.

## A. Current baseline (source-derived)

### Current live stat sources

Live calculations are in `src/game/store.ts`, class bonuses and skill definitions are in `src/game/data.ts`, and attacks resolve in `src/game/IslandEngine.ts`. The `src/gameplay/classes/*.ts` absolute stats are separate visual/model configuration; they do not drive the store formulas. The two systems disagree, so there is no single source of truth today.

| Current level-1 value, no gear or buffs | Knight | Assassin | Mage |
|---|---:|---:|---:|
| Max HP | 155 | 115 | 115 |
| Class attack bonus | +8 | +12 | +15 |
| Basic hit before defense | 26 | 30 | 33 |
| Defense | 17 | 7 | 7 |
| Critical chance | 5% | 20% | 9% |
| Critical damage | 1.50× | 1.50× | 1.50× |
| Movement multiplier | 1.00× | 1.10× | 1.02× |
| Attack-speed stat | None | None | None |
| Cooldown reduction | 0% | 0% | 5% |
| Resource maximum | Aura 100 | Aura 100 | Mana 140 |

### Current formulas

All formulas include equipment/set effects where noted; the table above isolates class values.

| Stat / rule | Current implementation |
|---|---|
| Max HP | `round((100 + 6×(level−1) + classHp + helmetHp + armorHp) × setHpMultiplier)`; temporary buff can add 10%. |
| Attack bonus | `round((floor(0.8×(level−1)) + classAttack + weaponAttack) × setAttackMultiplier)`. A starter sword can add 6 when no tier weapon is equipped. |
| Basic attack base | `18 + floor(1.4×(level−1))`, then attack bonus is added when damage is applied. Sword recovery lock is 640 ms; bow 520 ms; staff 540 ms. These are action locks, not a unified attack-speed stat. |
| Defense | `5 + floor(0.5×(level−1)) + classDefense + armorDefense`; magic gear armor defense is multiplied by 0.75. |
| Player damage reduction | `defense / (defense + 60)`. |
| Enemy damage mitigation | `enemyDefense / (enemyDefense + 55)`, applied before player critical and Assassin stealth multipliers. |
| Critical chance | `min(65%, 5% + 0.25 percentage points×(level−1) + classCritical + set bonuses)`. |
| Critical damage | Ordinary criticals multiply by 1.5× for all classes; there is no class-specific critical-damage stat. |
| Movement | `1 + classSpeed + bootsSpeed`; boot contribution is capped at 15%. |
| Cooldown reduction | `min(40%, classCDR + armor-set CDR)`. Applied to active-skill cooldowns. |
| Aura | Fixed max 100. No regeneration. Successful basic hits give +8. Begins draining at 4.5/sec after 10 seconds out of combat. |
| Mana | `100 + 5×(level−1) + classMana + magic-gear bonuses`; Mage starts at 140. Regenerates at 5.5/sec and successful staff hits grant +2. |
| Active skills | Three ranks; base damage/value plus `(rank−1)×perRankValue`; each activation spends the listed resource and adds 18 Ultimate charge. |
| Ultimate | Full 100-point gauge; successful basic hit gives +12; no separate cooldown or resource cost. |
| XP | `35 + 20×currentLevel` for the next level; max level 20. Current cumulative XP from level 1 to 20 is 4,465. |
| Skill points | `1 + floor(level/3)` total; additional points appear at levels 3, 6, 9, 12, 15, and 18. Each class begins with its three skills at rank 1; rank cap is 3. |

### Current skills and level-1 single-target reference

Values here are current rank-1 skill base plus current class attack bonus, before enemy defense/critical. Multi-hit totals assume all hits connect to one target.

| Class | Current skill | Current rank-1 damage / effect | Cost / cooldown |
|---|---|---|---|
| Knight | Shield Bash | 28 + 8 = **36**; 2s stun | 20 Aura / 5s |
|  | Fortress | 60% damage reduction for 4s; restores 15 Aura | 30 Aura / 16s |
|  | Blade Storm | 3 × (16 + 8) = **72 total** | 35 Aura / 11s |
|  | Ultimate: Shield Quake | Base 92 + attack bonus; +3 base per level; AoE, 2.5s stun, 60% reduction for 6s | 100 charge |
| Assassin | Lightning Stab | round(22×1.55) + 12 = **46**; no special crit chance in code | 20 Aura / 3.5s |
|  | Shadow Step | 4.2-unit dash; 1.7s stealth at rank 1; no hit-invulnerability | 25 Aura / 7s |
|  | Ghost Dagger | 30 + 12 = **42**; pierces and slows 2.5s | 22 Aura / 4.5s |
|  | Ultimate: Shadow Veil | 5s stealth; next successful player damage ×2, then stealth ends. Already implemented as a buff-only Ultimate. | 100 charge |
| Mage | Arcane Bolt | 34 + 15 = **49**; projectile with 2.2-unit explosion | 18 Mana / 3s |
|  | Skyfire | 40 + 15 = **55**; 4.2-unit-radius nearby strike | 32 Mana / 7.5s |
|  | Aether Barrier | 50% damage reduction, +25 HP, 5s duration at rank 1 | 25 Mana / 16s |
|  | Ultimate: Meteor | 117 base + attack bonus; +3 base per level; 4.8-unit radius after 900ms | 100 charge |

### Current design concerns

1. Model configuration gives different absolute HP/attack/defense/speed/reach values from live formulas (e.g. config HP 140/95/85 vs live 155/115/115). Attack/defense field meanings also differ: config is absolute, while live class values are additive bonuses.
2. Attack speed is implicit in per-action locks; cross-class sustained damage is therefore difficult to compare or modify consistently.
3. Player and enemy mitigation use separate constants (60 and 55), and class stats are stored as different additive bonuses rather than one profile.
4. Aura decays while idle after combat, while Mana regenerates continuously; this makes the physical resource feel punitive outside combat and gives the Mage a substantially larger pool.
5. The current class level-1 damage leads to Mage’s basic hit 33, Assassin 30, Knight 26 before defense, despite their different range and durability. Other balancing effects are spread across skill timings, enemy armor, criticals, and hard-coded action locks.

## B. Proposed unified stat architecture

### One calculation pipeline

Every class should provide the same typed profile fields. The store should calculate the same derived stat keys in one shared function, and gear, temporary buffs, and future passives should contribute through modifiers to those keys. Do not put class-specific exceptions in the damage or level-up code.

Recommended order:

1. **Base profile:** class starting values plus shared level growth.
2. **Flat modifiers:** equipment and passive flat bonuses (for example `+8 maxHp`, `+2 attack`).
3. **Percentage modifiers:** equipment/passive percentages (for example `+5% movement`, `+10% maxHp`), combined additively within a category and then clamped.
4. **Action coefficient:** each attack or skill multiplies final Attack Power by its documented coefficient.
5. **Defense mitigation:** `finalDamage = max(1, round(rawDamage × 100 / (100 + targetDefense)))`.
6. **Critical multiplier:** on a critical, multiply by the character’s final critical-damage stat.
7. **Named skill effects:** apply explicit effects such as stun, slow, healing, shield, or a one-hit Ultimate bonus at one documented point in the order.

Suggested data shape (conceptual only):

```ts
interface ClassCombatProfile {
  id: 'knight' | 'assassin' | 'mage';
  base: {
    maxHp: number;
    attack: number;
    defense: number;
    critChance: number;
    critDamage: number;
    moveSpeed: number;
    attackSpeed: number;
    maxResource: number;
    cooldownReduction: number;
  };
  growth: {
    maxHp: number;
    attack: number;
    defense: number;
    critChancePerLevel: number;
    maxResource: number;
  };
  resource: { kind: 'aura' | 'mana'; regenPerSecond: number; gainOnBasicHit: number };
}
```

Passives would emit the same modifier format as gear, e.g. `{ stat: 'critChance', kind: 'flat', value: 0.03 }`. They would not need class-specific combat formulas. Skill/Ultimate effects remain skill data, not passive-stat exceptions.

## C. Recommended level-1 design and reasoning

| Proposed stat | Knight | Assassin | Mage | Reasoning |
|---|---:|---:|---:|---|
| Max HP | 150 | 105 | 110 | Knight clearly leads. Assassin is deliberately fragile; Mage gets a small buffer for ranged casting without approaching Knight. |
| Attack Power | 22 | 18 | 21 | A shared basic attack uses Attack Power directly. Knight is steady, Assassin’s burst comes from criticals/positioning, Mage compensates for lower HP through reach/AoE. |
| Defense | 22 | 7 | 9 | One shared mitigation formula keeps armor understandable. Knight resists reliably; Assassin/Mage must avoid or manage incoming hits. |
| Critical chance | 5% | 15% | 8% | Class identity remains visible without the current Assassin’s 20% starting chance dominating all hits. |
| Critical damage | 1.50× | 1.90× | 1.60× | Assassin specializes in burst. Knight is reliable; Mage gets modest spell burst. |
| Move speed | 0.95× | 1.15× | 1.00× | Knight pays a small mobility cost for defense; Assassin is the clear repositioner; Mage stays at the shared pace. |
| Attack speed | 0.90× | 1.05× | 0.95× | Knight has deliberate heavy swings; Assassin has fast light attacks; Mage’s casting is slightly slower than the shared reference. |
| Cooldown reduction | 0% | 0% | 5% | Mage’s spell cadence is part of its class identity. Keep a global cap so future passive/gear bonuses cannot erase cooldown tradeoffs. |
| Critical chance growth | +0.20 percentage points/level for all | same | same | One common growth rule; level 20 values become 8.8%, 18.8%, and 11.8%. Cap at 50%. |

No attack-speed or movement growth is recommended by level. Levels improve durability, attack, defense, critical chance, and resource capacity; gear/passives can later modify speed through the same modifier path.

## D. Proposed level progression

Use `levelValue = base + growth × (level−1)` for each stat. The same formula and rounding rules apply to every class. No separate integer-floor expression per stat. Recommended growth:

| Stat | Knight growth / level | Assassin growth / level | Mage growth / level |
|---|---:|---:|---:|
| Max HP | +7 | +5 | +5 |
| Attack Power | +2 | +2 | +2 |
| Defense | +1 | +1 | +1 |
| Critical chance | +0.20 percentage points | +0.20 pp | +0.20 pp |
| Max Aura/Mana | +2 | +2 | +2 |
| Critical damage, move speed, attack speed, CDR | No level growth | No level growth | No level growth |

### Resulting level snapshots

| Class / level | Max HP | Attack | Defense | Critical chance | Move / attack speed |
|---|---:|---:|---:|---:|---:|
| Knight 1 | 150 | 22 | 22 | 5.0% | 0.95× / 0.90× |
| Knight 10 | 213 | 40 | 31 | 6.8% | 0.95× / 0.90× |
| Knight 20 | 283 | 60 | 41 | 8.8% | 0.95× / 0.90× |
| Assassin 1 | 105 | 18 | 7 | 15.0% | 1.15× / 1.05× |
| Assassin 10 | 150 | 36 | 16 | 16.8% | 1.15× / 1.05× |
| Assassin 20 | 200 | 56 | 26 | 18.8% | 1.15× / 1.05× |
| Mage 1 | 110 | 21 | 9 | 8.0% | 1.00× / 0.95× |
| Mage 10 | 155 | 39 | 18 | 9.8% | 1.00× / 0.95× |
| Mage 20 | 205 | 59 | 28 | 11.8% | 1.00× / 0.95× |

Keep the current level cap of 20 and current XP curve (`35 + 20×level`) for this proposal. Keep the existing skill-point schedule unless a separate progression review approves changing it. The stat redesign does not need to change quests, class entry, or XP.

## E. Resource design

| Class | Resource and reason | Proposed max | Regeneration / gain | Limitations |
|---|---|---:|---|---|
| Knight | Aura expresses momentum from landing physical attacks and ties shield/sword techniques to combat engagement. | 100 + 2 per level after level 1 (138 at level 20). | +10 per successful basic hit; no passive regen or idle drain. | Must land hits to refill; shield skill may restore a small fixed amount only if that is retained as part of the approved skill. |
| Assassin | Aura shares the physical-combat rule; it rewards engaging, then spending on mobility and burst. | Same: 100 + 2/level. | +10 per successful basic hit; no passive regen or idle drain. | Must choose between stab, repositioning, and dagger casts; stealth Ultimate costs charge instead. |
| Mage | Mana represents spell capacity and allows deliberate ranged casting. | Same: 100 + 2/level. | +3 per second, no basic-hit bonus. | The pool recovers gradually; high-cost spells cannot be repeated indefinitely. |

Recommended starting skill costs: Knight **18 / 24 / 30 Aura**; Assassin **18 / 22 / 20 Aura**; Mage **18 / 30 / 24 Mana**. These keep the initial full-kit expenditure at 72 / 60 / 72 resource and leave 28 / 40 / 28 from a full level-1 pool. At 10 Aura per landed basic attack, a dry Knight needs 8 hits and a dry Assassin 6 hits to restore their entire initial kit. A dry Mage restores the 72 Mana kit in 24 seconds at 3 Mana/second. These are useful constraints, not mandatory rotation timings.

Recommendation: remove Aura’s current out-of-combat drain. It punishes players for pausing and does not improve combat choices. Make the Aura and Mana caps use the same base/level formula; class distinction comes from how each resource is earned, not from a hidden Mage-only +40 maximum.

## F. Combat identity, active skills, and balance comparison

The following is a proposed direction, not an instruction to silently alter current skill behavior. Use Attack Power ratios so skills scale consistently with level, gear, and future passives. Preserve recognizable skill concepts, but approve individual behavior and values before implementing.

| Class | Proposed identity | Recommended active-skill direction | Ultimate direction |
|---|---|---|---|
| Knight | Stand close, control threats, survive sustained pressure. | Shield Bash: 1.4× Attack, 1s stun, 6s cooldown, 18 Aura. Fortress: 35% reduction for 4s, 14s cooldown, 24 Aura. Blade Storm: three hits ×0.65 Attack (1.95× total if all hit), 12s cooldown, 30 Aura. | Keep Shield Quake recognizable: 2.5× Attack area strike, brief stun, 50% reduction for 5s. Avoid stacking the current 60% shield for 6s on top of high passive defense. |
| Assassin | Move to a target, deliver a short burst, and disengage before being hit. | Lightning Stab: 1.3× Attack with a short-lived +15 pp crit chance, 4s cooldown, 18 Aura. Shadow Step: preserve dash/stealth; decide separately whether to grant a short dodge window, 8s cooldown, 22 Aura. Ghost Dagger: 1.25× Attack, pierce and brief slow, 6s cooldown, 20 Aura. | Shadow Veil is already buff-only: 5s stealth and one successful player hit ×2, then stealth ends. Keep it that way; it must not gain a second AoE attack. |
| Mage | Stay at range, punish groups with spells, use barrier when pressured. | Arcane Bolt: 1.25× Attack and small blast, 3s cooldown, 18 Mana. Skyfire: 1.8× Attack in a smaller close area, 8s cooldown, 30 Mana. Aether Barrier: 30% reduction for 5s plus heal for 10% max HP (minimum 10, maximum 25), 16s cooldown, 24 Mana. | Keep Meteor: 2.8× Attack in a clear telegraphed area after a delay. No separate Mana cost beyond Ultimate charge. |

### Comparable basic attacks

Assumptions: level 1, no gear, no buffs, one target, no target defense, 1-second shared reference attack interval, expected crit damage included, no active skill use. Expected basic DPS is `Attack × attackSpeed × (1 + critChance × (critDamage−1))`.

| Class | Basic hit | Expected DPS | Role tradeoff |
|---|---:|---:|---|
| Knight | 22 | 20.3 | Lowest cadence and crit; much better survivability and control. |
| Assassin | 18 | 21.5 | About 6% above Knight on a stationary target; earns extra value from moving, flanking, and the Ultimate. |
| Mage | 21 | 20.6 | Similar single-target throughput, but has 9-unit basic reach and area effects. |

The comparison intentionally does not count weapon range or multi-target skill value as single-target DPS. Mage’s reach and AoE should be tested in encounters with several enemies; Assassin’s survival depends more on positioning and whether Shadow Step gets approved invulnerability frames.

### Comparable survivability

Use one proposed mitigation rule for every target: `damageTaken = rawDamage × 100/(100+Defense)`. Effective HP (EHP) against repeated identical hits is `maxHP × (100+Defense)/100`.

| Class | Level-1 HP / DEF | Damage reduction | Level-1 EHP | Intended consequence |
|---|---:|---:|---:|---|
| Knight | 150 / 22 | 18.0% | 183 | About 62% more EHP than Assassin; can hold a frontline. |
| Assassin | 105 / 7 | 6.5% | 112 | Lowest EHP; mobility and burst must compensate. |
| Mage | 110 / 9 | 8.3% | 119 | Fragile, but has reach, control via space, and a defensive skill. |

At level 20 the same calculation gives Knight about **399 EHP**, Assassin **252**, Mage **262** before gear or shields. Gear/passives should add to Defense through this same formula, not multiply the final mitigation separately.

### Skill damage reference

For a transparent cross-class comparison, proposed rank-1 single-target skill damage before target defense/crit is:

| Class | Skill | Coefficient | Level-1 hit |
|---|---|---:|---:|
| Knight | Shield Bash | 1.4× Attack | 30.8 (round to 31) |
| Knight | Blade Storm | 3 × 0.65× Attack | 42.9 total if all three hits connect |
| Assassin | Lightning Stab | 1.3× Attack | 23.4 before its proposed short crit window |
| Assassin | Ghost Dagger | 1.25× Attack | 22.5 per target |
| Mage | Arcane Bolt | 1.25× Attack | 26.3 per target; may also hit nearby enemies |
| Mage | Skyfire | 1.8× Attack | 37.8 to each enemy in its smaller area |

These figures use starting Attack Power and exclude Defense, criticals, and any ability-specific buffs. Knight’s multi-hit is a longer commitment, Assassin has a high-crit setup and movement, and Mage gets more value when its area catches multiple targets.

### Cooldown policy

Keep the Mage’s proposed 5% starting cooldown reduction, set a shared hard cap of 25%, and apply the same final cooldown formula to all active skills: `max(minimumCooldown, baseCooldown × (1−finalCDR))`. Passive and gear bonuses add to `finalCDR` and never create special class branches. Proposed cooldown numbers above are base cooldowns. Ultimate availability remains governed only by the shared charge gauge unless a separate design approves an Ultimate cooldown.

## G. Future passive compatibility (foundation only)

Do not implement passive abilities as part of this proposal. The architecture should represent them as data modifiers that feed the same derived stat pipeline:

- Flat stat: `+10 maxHp`, `+2 Attack`, `+3 Defense`.
- Percentage stat: `+5% movement`, `+4% attack speed`, `+3 percentage points crit chance`.
- Resource stat: `+1 Aura per landed basic`, `+0.5 Mana/sec`.
- Skill modifier: a named skill coefficient/duration/cost modifier, applied through the same modifier resolution stage and subject to explicit caps.

Recommended caps: critical chance 50%, cooldown reduction 25%, movement and attack speed 1.35×. Combine flat modifiers first, then percentage modifiers; clamp once after aggregation. Store passive unlock state separately from active skill slots so passives do not consume the three active slots. Reject duplicate passive IDs and make stacking behavior explicit in the passive definition (`unique`, `highestOnly`, or `additive`). These are architecture recommendations only; no passive is defined or unlocked here.

## Approval checklist

The highest-impact decisions to approve before implementation are:

1. **Single source of truth:** adopt the shared profile/derived-stat architecture and retire the disagreement between live bonuses and model absolute stats.
2. **Level-1 stats and level growth:** approve or revise the recommended HP, Attack, Defense, critical, movement, and attack-speed table and level 1–20 growth.
3. **Damage rules:** approve Attack Power as the common skill coefficient base, the Defense mitigation formula, class-specific critical multipliers, and critical ordering.
4. **Resource loop:** approve a shared 100 + 2/level cap, Aura from landed basic attacks without idle drain, and Mana regeneration at 3/sec.
5. **Skill/Ultimate direction:** approve proposed coefficients, cooldowns, shield/ stun / heal values, and keep Assassin’s Ultimate as the already approved stealth buff.
6. **Assassin dodge behavior:** decide whether Shadow Step gains a short invulnerability window; current code does not provide one.
7. **Passive compatibility limits:** approve the proposed stat caps and modifier/stacking rules before passive skills are designed.

Until these decisions are approved, the values in “Current baseline” remain the live game values; the proposal is not authorization to change them.

## Sources reviewed

- `docs/CLASS-DESIGN.md` — previous class audit and current implementation summary.
- `src/game/data.ts` — current `CLASSES`, `SKILLS`, `WEAPONS`, XP curve, and level cap.
- `src/game/store.ts` — current derived stat formulas, class selection, skill progression, and resource maxima.
- `src/game/IslandEngine.ts` — basic attack timings and damage, active skill/Ultimate resolution, mitigation, criticals, resource gain/regeneration, and enemy incoming damage.
- `src/game/types.ts` — class, skill, resource, and equipment contracts.
- `src/gameplay/classes/ClassDef.ts`, `knight.ts`, `assassin.ts`, `mage.ts` — separate model configuration values.
- `src/components/GameModal.tsx` — skill rank/equipment UI and class selection.
