# Shattered World — Class Design

**Audit date:** 3 December 2026  
**Scope:** The three playable classes, their live gameplay implementation, class data, skill UI, progression, combat resolution, and model/animation configuration. Documentation only; no gameplay code was changed for this report.

## Status key

- **IMPLEMENTED** — present in the current gameplay path.
- **PARTIALLY IMPLEMENTED** — some of the described behavior exists, but the implementation does not fully match its label or description.
- **NOT IMPLEMENTED** — absent from the current playable class system. Any ideas below are proposals only.

## How to read the class values

The live combat and progression values come from `src/game/data.ts` (`CLASSES`, `SKILLS`, `WEAPONS`) and `src/game/store.ts`; execution is in `src/game/IslandEngine.ts`. The separate `src/gameplay/classes/*.ts` definitions supply the character model, weapon attachment, visual metadata, and animation clip names. Their `stats` numbers are a second, conflicting set of absolute values and are **not** the values used by the live store formulas. To avoid mixing them, this document labels live values and lists the visual configuration separately.

The level-1 figures below are calculated from the live formulas with no equipment, set bonuses, or temporary buffs. “Attack bonus” is added to the shared basic attack (18 damage at level 1); thus the derived basic hit values are 26 Knight, 30 Assassin, and 33 Mage before defense, criticals, or other effects. Gear, levels, and buffs can change the final numbers.

## Shared player rules

- **Level cap — IMPLEMENTED:** 20. XP needed to move from level `L` is `35 + 20 × L`. An Adventurer at level 20 is XP-locked until the class trial is completed. New characters can choose a class at game entry; the legacy promotion path remains in the store.
- **Shared growth — IMPLEMENTED:** maximum HP gains 6 per level; attack bonus gains `floor(0.8 × (L−1))`; defense gains `floor(0.5 × (L−1))`; critical chance gains 0.25 percentage points per level, capped at 65%. Class and equipment bonuses are then added by the store formulas.
- **Critical damage — IMPLEMENTED:** ordinary critical hits multiply damage by 1.5 for every class. No per-class critical-damage attribute exists. The Assassin’s Ultimate is a temporary x2 next-hit effect, not a different critical-damage stat.
- **Attack speed — NOT IMPLEMENTED as an attribute:** no class attack-speed field or attack-speed growth exists. Attacks have shared hard-coded action/recovery timings; weapon and skill actions have different timings.
- **Ultimate charge — IMPLEMENTED:** successful basic hits grant 12 charge; activating an active skill grants 18 charge. At 100, the class Ultimate can be activated and consumes the gauge. No separate Ultimate cooldown is defined.
- **Active skill progression — IMPLEMENTED:** each level grants an additional skill point when the total-point threshold `1 + floor(level/3)` increases. Choosing a class initializes its three class skills at rank 1 (so they are already unlocked); a rank-0 skill can be unlocked with one point, and a point can raise an existing rank. Skills have a maximum rank of 3. Each class has three equipable active-skill slots; the Ultimate is the fourth HUD slot.
- **Passives — IMPLEMENTED only as stats/common mechanics:** class bonuses such as HP, defense, speed, and critical chance always apply. Crouch/sneak is a shared player action, not a class passive. **No unlockable class passive-skill tree is implemented.**

## Knight

### Class identity

- **Status: IMPLEMENTED.** Knight (`الفارس`) is the close-range defender/frontliner. The class description emphasizes high durability, shields, interruption, and a sword.
- **Strengths:** highest live maximum HP and defense; two defensive skills; shield Ultimate also stuns nearby enemies.
- **Weaknesses:** lowest of the three class critical chances and no class movement-speed bonus; melee skills need nearby enemies.
- **Combat style:** sword strikes and a three-hit combo, with shield-based control and damage reduction.

### Base attributes (live values)

| Attribute | Level-1 class value | Source/rule |
|---|---:|---|
| HP | 155 max | 100 shared base + 55 class bonus |
| Attack / damage | +8 attack bonus; 26 basic hit | Shared basic hit 18 + class bonus 8 |
| Defense | 17 | Shared base 5 + 12 class bonus |
| Critical chance | 5% | Shared base; no class bonus |
| Critical damage | ×1.5 | Shared ordinary critical multiplier |
| Movement speed | ×1.00 | No class bonus; equipment may add speed |
| Attack speed | No class-specific value | No attack-speed stat exists |
| Cooldown reduction | 0% | No class bonus |

### Resource

- **Status: IMPLEMENTED.** Uses Aura, maximum 100.
- Aura has no passive regeneration. A successful sword basic hit adds 8 Aura. If out of combat for over 10 seconds, Aura drains at 4.5 per second. Skills spend their listed Aura cost. `fortress` restores 15 Aura.

### Active skills

All three skills start at rank 1, max at rank 3, and are unlocked/upgraded with skill points. Skill damage values below are the skill’s rank-scaled base; the player’s attack bonus is added in combat before enemy defense and critical resolution.

| Skill | Implemented behavior | Rank scaling | Cost / cooldown |
|---|---|---:|---|
| **Shield Bash** (`shield_bash`) | Front-facing shield hit; 2-second stun and knockback. **IMPLEMENTED.** | 28 / 36 / 44 base damage | 20 Aura / 5 s |
| **Blade Fortress** (`fortress`) | Sword-block stance: 60% incoming-damage reduction and +15 Aura. Duration 4 / 5 / 6 seconds. **IMPLEMENTED.** | Rank value controls duration; no direct damage | 30 Aura / 16 s |
| **Blade Storm** (`blade_storm`) | Three timed forward sword hits at about 70, 850, and 1,750 ms. **IMPLEMENTED.** | Each hit uses 16 / 21 / 26 base damage | 35 Aura / 11 s |

### Ultimate

- **Shield Quake** (`earth_cleave`) — **IMPLEMENTED.** The strike resolves about 620 ms after activation, hits in a 4.6-unit area, deals `92 + 3 × (level−1)` base damage plus attack bonus, stuns for 2.5 seconds, and grants 60% damage reduction for 6 seconds. It consumes a full Ultimate gauge.

### Passive skills

- **Class stat bonuses — IMPLEMENTED:** +55 max HP, +8 attack, +12 defense.
- **Unlockable passive skills — NOT IMPLEMENTED.** No class passive rank, passive slot, or passive unlock requirements exist.
- **Future tree ideas — NOT IMPLEMENTED / proposal only:** defensive mastery, shield-control duration, or ally protection. These require design approval and are not current effects.

### Other combat mechanics

- No class-specific healing or damage-over-time effect is implemented.
- The Ultimate shield is the same general timed-shield mechanism used by `fortress`; the Ultimate also adds a stun and area strike.

## Assassin

### Class identity

- **Status: IMPLEMENTED.** Assassin (`القاتل`) is a mobile melee/skirmisher with high critical chance, a dash/stealth skill, and a thrown dagger.
- **Strengths:** highest live movement multiplier and critical chance; ranged piercing dagger; stealth effects can reduce enemy detection.
- **Weaknesses:** less HP and defense than Knight; Aura does not regenerate; the roll skill’s “evade” wording overstates the current code because it does not grant hit invulnerability.
- **Combat style:** quick sword/dagger-style hits, short movement burst, projectile, and temporary stealth.

### Base attributes (live values)

| Attribute | Level-1 class value | Source/rule |
|---|---:|---|
| HP | 115 max | 100 shared base + 15 class bonus |
| Attack / damage | +12 attack bonus; 30 basic hit | Shared basic hit 18 + class bonus 12 |
| Defense | 7 | Shared base 5 + 2 class bonus |
| Critical chance | 20% | Shared base 5% + 15% class bonus |
| Critical damage | ×1.5 | Shared ordinary critical multiplier; Shadow Veil is a separate x2 hit buff |
| Movement speed | ×1.10 | +10% class bonus, before equipment |
| Attack speed | No class-specific value | No attack-speed stat exists |
| Cooldown reduction | 0% | No class bonus |

### Resource

- **Status: IMPLEMENTED.** Uses Aura, maximum 100.
- Aura rules are shared with Knight: no passive regeneration, +8 on a successful sword basic hit, then drain at 4.5/sec after 10 seconds out of combat.

### Active skills

| Skill | Implemented behavior | Rank scaling | Cost / cooldown |
|---|---|---:|---|
| **Lightning Stab** (`double_stab`) | Fast forward-facing hit. Its damage is multiplied by 1.55 before attack bonus; it does **not** currently add a separate critical-chance bonus despite the skill description. **PARTIALLY IMPLEMENTED** relative to the description. | 22 / 29 / 36 × 1.55 base damage (rounded) | 20 Aura / 3.5 s |
| **Shadow Step** (`shadow_step`) | Moves 4.2 units forward if space is valid, then grants 1.7 / 2.2 / 2.7 seconds of stealth by rank; nearby wolves stop being angry. It has no invulnerability window in the combat damage code. **PARTIALLY IMPLEMENTED** relative to the “evades hits” description. | 10 / 12 / 14 listed base value is not used for damage by this skill | 25 Aura / 7 s |
| **Ghost Dagger** (`throwing_dagger`) | Piercing projectile; slows hit enemies for 2.5 seconds. **IMPLEMENTED.** | 30 / 39 / 48 base damage | 22 Aura / 4.5 s |

### Ultimate

- **Shadow Veil** (`shadow_veil`) — **IMPLEMENTED.** Activating at full charge makes the Assassin stealthed for 5 seconds. The next successful damage instance from the player is doubled and immediately ends stealth; if the timer expires first, the effect expires. Ally damage does not consume the hit. Subtle purple shadow motes provide feedback. Re-activating the Ultimate or Shadow Step while the stealth window is active is blocked.
- It deals no direct Ultimate strike and has no movement, ground ring, arc, spikes, or camera-shake attack effect in the current Assassin branch.

### Passive skills

- **Class stat bonuses — IMPLEMENTED:** +15 max HP, +12 attack, +2 defense, +15 percentage points critical chance, +10% movement speed.
- **Shared sneak/crouch — IMPLEMENTED, not an Assassin passive:** movement runs at 45% of normal, enemy detection range is 20% of normal, and the next crouch attack gains +25% damage and consumes crouch. It is available as a general player action.
- **Unlockable passive skills — NOT IMPLEMENTED.**
- **Future tree ideas — NOT IMPLEMENTED / proposal only:** stealth duration, dagger utility, or critical specialization. No values or unlock levels have been chosen.

### Other combat mechanics

- Ordinary critical chance comes from the live class bonus; ordinary critical hits deal ×1.5 damage.
- Shadow Veil’s ×2 next successful hit is separate from ordinary critical scaling. The implementation consumes the stealth strike when the player’s damage is successfully applied.
- The configured visual Ultimate clip is `Slide`, but the current Ultimate returns early to activate the buff and does not call the Ultimate attack animation. **PARTIALLY IMPLEMENTED** as a clip mapping; not played by this Ultimate behavior.

## Mage

### Class identity

- **Status: IMPLEMENTED.** Mage (`الساحر`) is a ranged spellcaster with the highest live attack bonus, Mana, area damage, and a defensive/healing barrier.
- **Strengths:** longest live reach, strong area attacks, Mana regenerates over time, and the barrier both protects and heals.
- **Weaknesses:** tied with Assassin for the lowest live max HP and defense; skill costs can exceed the Aura costs of the other classes.
- **Combat style:** ranged staff bolts and fire/arcane area spells, with a timed barrier.

### Base attributes (live values)

| Attribute | Level-1 class value | Source/rule |
|---|---:|---|
| HP | 115 max | 100 shared base + 15 class bonus |
| Attack / damage | +15 attack bonus; 33 basic hit | Shared basic hit 18 + class bonus 15 |
| Defense | 7 | Shared base 5 + 2 class bonus |
| Critical chance | 9% | Shared base 5% + 4% class bonus |
| Critical damage | ×1.5 | Shared ordinary critical multiplier |
| Movement speed | ×1.02 | +2% class bonus, before equipment |
| Attack speed | No class-specific value | No attack-speed stat exists |
| Cooldown reduction | 5% | Class bonus; reduces active-skill cooldowns |
| Reach | Staff basic attack uses 9-unit weapon range | Actual weapon data; separate model-config value is 8 |

### Resource

- **Status: IMPLEMENTED.** Uses Mana. At level 1, maximum is 140 (100 shared + 40 class bonus); the formula adds 5 maximum Mana per level and applicable magic-gear bonuses.
- Mana regenerates continuously at 5.5 per second, up to its maximum. Successful staff basic hits add another 2 Mana. Mana potions can also restore it.

### Active skills

| Skill | Implemented behavior | Rank scaling | Cost / cooldown |
|---|---|---:|---|
| **Arcane Bolt** (`arcane_bolt`) | Ranged projectile that explodes in a 2.2-unit area. **IMPLEMENTED.** | 34 / 44 / 54 base damage | 18 Mana / 3 s |
| **Skyfire** (`pyroblast`) | Immediate nearby fire area strike; it does not launch a separate projectile. **IMPLEMENTED**, though the “raise staff then explode” wording only describes the clip/visual loosely. | 40 / 52 / 64 base damage | 32 Mana / 7.5 s |
| **Aether Barrier** (`aether_barrier`) | 50% damage reduction and heals 25 HP, capped at max HP. Duration 5 / 6 / 7 seconds by rank. **IMPLEMENTED.** | Rank value controls duration; the listed `baseValue` is not the heal amount | 25 Mana / 16 s |

### Ultimate

- **Meteor** (`meteor`) — **IMPLEMENTED.** A sky strike lands after 900 ms, centered on the nearest enemy or a point 4 units forward, within a 4.8-unit radius. Base damage is `117 + 3 × (level−1)` plus attack bonus. It consumes a full Ultimate gauge.

### Passive skills

- **Class stat bonuses — IMPLEMENTED:** +15 max HP, +15 attack, +2 defense, +4 percentage points critical chance, +40 max Mana, +5% cooldown reduction, and +2% movement speed.
- **Mana regeneration — IMPLEMENTED:** resource rule, not an unlockable passive skill.
- **Unlockable passive skills — NOT IMPLEMENTED.**
- **Future tree ideas — NOT IMPLEMENTED / proposal only:** Mana efficiency, spell-area specialization, or barrier mastery. No values or unlock levels have been chosen.

### Other combat mechanics

- Class attacks can still critically hit using the shared critical system.
- Aether Barrier uses the same timed shield fields as the Knight skill, but with 50% reduction and a flat +25 HP heal.

## Model/animation configuration (separate from live stats)

These are the `src/gameplay/classes/*.ts` configuration values, not the live store attributes:

| Class | Config maxHP / attack / defense | Config speed / reach | Notable clip mapping |
|---|---|---|---|
| Knight | 140 / 12 / 8 | 0.9 / 1.7 | Shield bash, Sword block, Sword combo, Shield break |
| Assassin | 95 / 15 / 4 | 1.2 / 1.5 | Sword slash A, Roll, Throw, Slide |
| Mage | 85 / 16 / 3 | 1.0 / 8 | Spell cast, Spell raise/lower, Spell idle |

**Inconsistency:** the model config’s absolute `attack`/`defense` fields and the live store’s additive class bonuses use different semantics, and the absolute HP/speed values also disagree. For example, live level-1 max HP is Knight 155, Assassin 115, Mage 115, while the model config says 140, 95, and 85. Live movement multipliers are 1.00, 1.10, and 1.02, while the model config says 0.9, 1.2, and 1.0. The live game store formulas are the authoritative source for current combat; the model config values appear to be intended class design metadata and need an explicit source-of-truth decision before any future balance work.

## Side-by-side comparison

| | Knight | Assassin | Mage |
|---|---|---|---|
| Role | Durable melee defender | Mobile skirmisher | Ranged spellcaster |
| Level-1 HP (live) | 155 | 115 | 115 |
| Attack bonus / basic hit | +8 / 26 | +12 / 30 | +15 / 33 |
| Defense (live) | 17 | 7 | 7 |
| Critical chance (level 1) | 5% | 20% | 9% |
| Critical damage | ×1.5 | ×1.5; Shadow Veil next hit ×2 | ×1.5 |
| Movement multiplier | 1.00 | 1.10 | 1.02 |
| Resource | Aura 100 | Aura 100 | Mana 140 at level 1 |
| Resource regeneration | None; Aura decays after combat | None; Aura decays after combat | Mana +5.5/sec |
| Cooldown reduction | 0% | 0% | 5% |
| Active skills | Bash / Fortress / Blade Storm | Lightning Stab / Shadow Step / Ghost Dagger | Arcane Bolt / Skyfire / Aether Barrier |
| Ultimate | Area strike + stun + 6s shield | 5s stealth + next hit ×2 | Delayed area Meteor |
| Unlockable passives | None implemented | None implemented | None implemented |

## Inconsistencies and incomplete implementation

1. **Two stat sources:** live combat reads class bonuses from `src/game/data.ts`; model configuration holds conflicting absolute stats in `src/gameplay/classes/*.ts`. The live store is used for current combat math.
2. **Skill descriptions vs runtime:** Assassin Lightning Stab is described as having elevated critical chance, but has no separate crit modifier. Shadow Step says it evades hits, but no hit-invulnerability interval is set. Marked **PARTIALLY IMPLEMENTED** above.
3. **Rank fields not used as their labels imply:** Shadow Step has a damage rank value that is not used for damage; Aether Barrier’s base rank value controls shield duration, while healing remains fixed at 25. These may be intentional but the design meaning is unspecified.
4. **Visual Ultimate mapping:** Assassin’s model config maps `Slide`, but Shadow Veil is now a buff-only Ultimate that returns before playing the attack animation.
5. **Descriptions and names:** some stored descriptions refer to clips or older attacks (e.g. shield-break language for Knight, “staff raise” for Skyfire). Actual live effects are recorded in the skill sections.

## Proposed future passive tree (NOT IMPLEMENTED)

These are directions for discussion only; they are not abilities, unlocks, or balance recommendations:

- **Knight:** defensive stance, shield control, or protection specialization.
- **Assassin:** stealth utility, dagger utility, or critical specialization.
- **Mage:** Mana efficiency, spell area, or barrier specialization.

No passive point budget, tree size, unlock level, stacking rule, or numeric bonus is defined in the source.

## Design decisions needing approval

1. Which stat set should be canonical in future work: live `CLASSES` bonuses plus store formulas, or the absolute `ClassDef.stats` values? This document leaves existing live combat authoritative and makes no code changes.
2. Should the Knight’s legacy level-20 class trial/promotion remain, given that newly created characters choose one of the three classes at game entry?
3. Should Assassin Lightning Stab actually receive a special critical chance, or should its description be changed to match the current high-damage hit?
4. Should Shadow Step grant true damage avoidance/invulnerability, or should its “evade” description be narrowed to movement and stealth?
5. Should unused skill rank fields be connected to effects or removed/renamed in a later implementation? In particular, Shadow Step damage scaling and Aether Barrier’s rank value versus fixed healing.
6. What should happen to the Assassin Ultimate animation mapping now that the Ultimate has no direct attack animation?
7. What passive skills should each class get, at what levels, with what point budget, stacking rules, and UI? All class passive trees remain unimplemented pending this design.

## Source files reviewed

- `src/game/data.ts` — live class bonuses, resources, weapons, skill values, level cap, XP formula.
- `src/game/types.ts` — class, resource, skill, and Ultimate identifiers/contracts.
- `src/game/store.ts` — derived stats, skill points/ranks, unlock/equip flow, XP progression, class selection.
- `src/game/IslandEngine.ts` — basic damage, skill effects, cooldown/resource handling, Ultimate effects, criticals, stealth, resource regeneration.
- `src/gameplay/classes/ClassDef.ts` and `knight.ts`, `assassin.ts`, `mage.ts` — model/animation configuration and the separate absolute stat values.
- `src/components/GameModal.tsx` — class selection and active skill upgrade/equip UI.
- `src/game/i18n.ts` — localized class and skill labels/descriptions.
- `docs/CLASS-ENTRY.md` and `docs/CLASS-ANIMATIONS.md` — recent class-entry and animation implementation context.
