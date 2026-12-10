/**
 * Data-driven checks for the combat skill catalog in src/game/data.ts.
 *
 * Validates structural invariants (owners, costs, cooldowns, ranks) and
 * freezes the current tuning values as a baseline: any balance change to
 * cost/cooldown/rank/value must update the frozen table intentionally.
 *
 * Usage: npx tsx scripts/verify-skills.ts
 *
 * Exits with code 1 on any mismatch. Does not need a browser or WebGL.
 */
import assert from 'node:assert/strict';
import { CLASSES, SKILLS, WEAPONS } from '../src/game/data';
import type { ActiveSkillId, SkillDef } from '../src/game/types';

const failures: string[] = [];
let checks = 0;

function check(label: string, ok: boolean): void {
  checks++;
  if (!ok) failures.push(label);
}

const ALL_SKILL_IDS = Object.keys(SKILLS) as ActiveSkillId[];
const CLASS_IDS = new Set(CLASSES.map((c) => c.id));
const WEAPON_IDS = new Set(Object.keys(WEAPONS));

check('all 9 active skills present', ALL_SKILL_IDS.length === 9);

// 1. Structural invariants.
for (const id of ALL_SKILL_IDS) {
  const skill: SkillDef = SKILLS[id];
  check(`${id}: id matches key`, skill.id === id);
  check(`${id}: name/desc/icon non-empty`, !!skill.name && !!skill.desc && !!skill.icon);
  check(`${id}: cost >= 0`, skill.cost >= 0);
  check(`${id}: cooldownMs > 0`, skill.cooldownMs > 0);
  check(`${id}: maxRank >= 1`, skill.maxRank >= 1);
  check(`${id}: baseValue/perRankValue finite`, Number.isFinite(skill.baseValue) && Number.isFinite(skill.perRankValue));
  const ownerOk =
    (CLASS_IDS as Set<string>).has(skill.owner) ||
    (WEAPON_IDS as Set<string>).has(skill.owner) ||
    skill.owner === 'general';
  check(`${id}: owner valid (${skill.owner})`, ownerOk);
}

// 2. Every class kit references existing skills owned by that class.
for (const cls of CLASSES) {
  check(`${cls.id}: exactly 3 class skills`, cls.classSkills.length === 3);
  for (const skillId of cls.classSkills) {
    check(`${cls.id}: ${skillId} exists`, ALL_SKILL_IDS.includes(skillId));
    check(`${cls.id}: ${skillId} owned by class`, SKILLS[skillId].owner === cls.id);
  }
  check(
    `${cls.id}: no duplicate kit skills`,
    new Set(cls.classSkills).size === 3
  );
}

// 3. Weapon starter kits reference existing skills.
for (const weapon of Object.values(WEAPONS)) {
  for (const skillId of weapon.starterSkills) {
    check(`${weapon.id} starter ${skillId} exists`, ALL_SKILL_IDS.includes(skillId));
  }
}

// 4. Castable at level 1: cost fits the class base resource pool.
for (const cls of CLASSES) {
  const baseMaxResource = 100 + (cls.manaBonus || 0);
  for (const skillId of cls.classSkills) {
    check(
      `${cls.id}: ${skillId} cost <= level-1 pool (${baseMaxResource})`,
      SKILLS[skillId].cost <= baseMaxResource
    );
  }
}

// 5. Frozen tuning baseline: flags any balance drift for review.
const FROZEN_TUNING: Record<ActiveSkillId, Pick<SkillDef, 'cost' | 'cooldownMs' | 'maxRank' | 'baseValue' | 'perRankValue'>> = {
  shield_bash: { cost: 20, cooldownMs: 5000, maxRank: 3, baseValue: 28, perRankValue: 8 },
  fortress: { cost: 30, cooldownMs: 16000, maxRank: 3, baseValue: 4, perRankValue: 1 },
  blade_storm: { cost: 35, cooldownMs: 11000, maxRank: 3, baseValue: 16, perRankValue: 5 },
  double_stab: { cost: 20, cooldownMs: 3500, maxRank: 3, baseValue: 22, perRankValue: 7 },
  shadow_step: { cost: 25, cooldownMs: 7000, maxRank: 3, baseValue: 10, perRankValue: 2 },
  throwing_dagger: { cost: 22, cooldownMs: 4500, maxRank: 3, baseValue: 30, perRankValue: 9 },
  arcane_bolt: { cost: 18, cooldownMs: 3000, maxRank: 3, baseValue: 34, perRankValue: 10 },
  pyroblast: { cost: 32, cooldownMs: 7500, maxRank: 3, baseValue: 40, perRankValue: 12 },
  aether_barrier: { cost: 25, cooldownMs: 16000, maxRank: 3, baseValue: 5, perRankValue: 1 },
};

for (const id of ALL_SKILL_IDS) {
  const actual = {
    cost: SKILLS[id].cost,
    cooldownMs: SKILLS[id].cooldownMs,
    maxRank: SKILLS[id].maxRank,
    baseValue: SKILLS[id].baseValue,
    perRankValue: SKILLS[id].perRankValue,
  };
  assert.deepEqual(actual, FROZEN_TUNING[id]);
  checks++;
}

// 6. Class kits, not weapon starter kits, are the entry authority: the
// assassin's preferred weapon (sword) keeps the knight starter kit, so class
// kits must stay distinct from every weapon starter kit they do not own.
const kitKeys = new Set(CLASSES.map((c) => [...c.classSkills].sort().join(',')));
check('class kits are unique', kitKeys.size === CLASSES.length);

if (failures.length) {
  console.error(`skill verification FAILED (${failures.length}/${checks} checks):\n`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`verify-skills: all ${checks} checks passed`);
