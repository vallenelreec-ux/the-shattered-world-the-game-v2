/**
 * Pure verification checks for class passive skills in src/gameplay/passives.ts
 * and Assassin passive crit hooks in src/game/combatSystem.ts.
 *
 * Usage: npx tsx scripts/verify-passives.ts
 */
import assert from 'node:assert/strict';
import {
  CLASS_PASSIVES,
  PASSIVE_TUNING,
  getClassPassive,
  resolveKnightIncomingHit,
  resolveMageSkillCast,
} from '../src/gameplay/passives';
import { resolveMitigatedHitDamage } from '../src/game/combatSystem';
import { tPassive } from '../src/game/i18n';

// 1. Catalog coverage and localization
assert.equal(getClassPassive('adventurer'), null);
const playable = ['knight', 'assassin', 'mage'] as const;
const passiveIds = new Set<string>();

for (const cls of playable) {
  const def = getClassPassive(cls);
  assert.ok(def, `Missing passive for ${cls}`);
  assert.equal(def.classId, cls);
  assert.ok(def.icon.length > 0);
  assert.ok(def.accentHex.startsWith('#'));
  assert.ok(def.nameAr && def.nameEn);
  assert.ok(def.shortAr && def.shortEn);
  assert.ok(def.descAr && def.descEn);
  passiveIds.add(def.id);

  const ar = tPassive('ar', cls);
  const en = tPassive('en', cls);
  assert.equal(ar.name, CLASS_PASSIVES[cls].nameAr);
  assert.equal(en.name, CLASS_PASSIVES[cls].nameEn);
}
assert.equal(passiveIds.size, 3, 'Each class must have a unique passive ID');

// 2. Knight: Iron Bastion (30% reflect + 3rd-hit 40% reduction, heal, and Aura)
const k1 = resolveKnightIncomingHit({ baseTakenDamage: 20, hitCount: 0, maxHp: 160 });
assert.equal(k1.bastionTriggered, false);
assert.equal(k1.finalDamage, 20);
assert.equal(k1.thornsDamage, 6);
assert.equal(k1.healAmount, 0);
assert.equal(k1.auraGain, 0);
assert.equal(k1.nextHitCount, 1);

const k2 = resolveKnightIncomingHit({ baseTakenDamage: 5, hitCount: k1.nextHitCount, maxHp: 160 });
assert.equal(k2.bastionTriggered, false);
assert.equal(k2.thornsDamage, PASSIVE_TUNING.knight.minReflectDamage);
assert.equal(k2.nextHitCount, 2);

const k3 = resolveKnightIncomingHit({ baseTakenDamage: 20, hitCount: k2.nextHitCount, maxHp: 160 });
assert.equal(k3.bastionTriggered, true);
assert.equal(k3.finalDamage, 12);
assert.equal(k3.healAmount, 8);
assert.equal(k3.auraGain, 8);
assert.equal(k3.thornsDamage, 6);
assert.equal(k3.nextHitCount, 0);

// 3. Mage: Arcane Flow (25% mana refund + 1s cooldown shave + 3rd cast +35% surge & +15 mana)
const m1 = resolveMageSkillCast({ skillCost: 20, castCount: 0 });
assert.equal(m1.surgeTriggered, false);
assert.equal(m1.manaRefund, 5);
assert.equal(m1.bonusMana, 0);
assert.equal(m1.totalManaRestored, 5);
assert.equal(m1.cooldownShaveMs, 1000);
assert.equal(m1.damageMultiplier, 1);
assert.equal(m1.nextCastCount, 1);

const m2 = resolveMageSkillCast({ skillCost: 32, castCount: m1.nextCastCount });
assert.equal(m2.surgeTriggered, false);
assert.equal(m2.manaRefund, 8);
assert.equal(m2.nextCastCount, 2);

const m3 = resolveMageSkillCast({ skillCost: 20, castCount: m2.nextCastCount });
assert.equal(m3.surgeTriggered, true);
assert.equal(m3.manaRefund, 5);
assert.equal(m3.bonusMana, 15);
assert.equal(m3.totalManaRestored, 20);
assert.equal(m3.damageMultiplier, 1.35);
assert.equal(m3.nextCastCount, 0);

// 4. Assassin: Shadow Instinct (+15% crit damage & Shadow Rush +12% crit chance)
const baseCrit = resolveMitigatedHitDamage({
  rawDamage: 40,
  enemyDefense: 0,
  stealthed: false,
  crouching: false,
  critChance: 0.2,
  critMultiplier: 1.5,
  critRoll: 0.1,
});
assert.equal(baseCrit.isCrit, true);
assert.equal(baseCrit.damage, 60);

const assassinCrit = resolveMitigatedHitDamage({
  rawDamage: 40,
  enemyDefense: 0,
  stealthed: false,
  crouching: false,
  critChance: 0.2,
  critMultiplier: 1.5,
  critRoll: 0.25,
  critChanceBonus: PASSIVE_TUNING.assassin.rushCritChanceBonus,
  critMultiplierBonus: PASSIVE_TUNING.assassin.critDamageBonus,
});
assert.equal(assassinCrit.isCrit, true);
assert.equal(assassinCrit.mode, 'crit');
assert.equal(assassinCrit.damage, 66);

console.log('verify-passives: all checks passed');
