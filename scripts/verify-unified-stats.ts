import { GameStore } from '../src/game/store';
import { TIER_GEAR_SPECS, WEAPONS } from '../src/game/data';
import type { ClassId, ResourceKind } from '../src/game/types';

const PLAYABLE_BASELINE_SHA256 =
  'fcf5804a79437de9b5f0c4633b1cb25f62115b369554da73abd626745f1fe9d6';
const classes: ClassId[] = ['knight', 'assassin', 'mage', 'adventurer'];
const levels = Array.from({ length: 20 }, (_, index) => index + 1);
const baselineLevels = new Set([1, 10, 20]);
const playableRows: unknown[] = [];
let scenarioCount = 0;

function captureCurrent(store: GameStore) {
  const stats = store.getDerivedStats();
  return {
    resourceKind: stats.resourceKind,
    maxHp: stats.maxHp,
    attackBonus: stats.attackBonus,
    baseBasicDamage: stats.basicAttackBaseDamage,
    defense: stats.defense,
    damageReduction: stats.damageReduction,
    critChance: stats.critChance,
    critDamageMultiplier: stats.critDamageMultiplier,
    cooldownReduction: stats.cooldownReduction,
    speedMultiplier: stats.speedMultiplier,
    maxResource: stats.maxResource,
  };
}

/** Frozen copy of the pre-pipeline GameStore formulas, used as an oracle. */
function calculateLegacy(store: GameStore) {
  const classDef = store.getClassDef();
  const level = store.state.playerLevel;
  const levelOffset = level - 1;
  const gear = store.state.gear;
  const setBonus = store.getSetBonus();
  const gearAt = (tier: number) => (tier > 0 ? TIER_GEAR_SPECS[tier - 1] : undefined);
  const helmet = gearAt(gear.helmetTier);
  const armor = gearAt(gear.armorTier);
  const boots = gearAt(gear.bootsTier);
  const weapon = gearAt(gear.weaponTier);
  const maxHpBase = Math.round(
    (100 + levelOffset * 6 + (classDef?.hpBonus || 0) +
      (helmet?.helmetHp || 0) + (armor?.armorHp || 0)) *
      (1 + setBonus.hpPct)
  );
  const maxHp = store.state.buff > Date.now() ? Math.round(maxHpBase * 1.1) : maxHpBase;
  const weaponAttack = gear.weaponTier > 0
    ? weapon?.weaponAtk || 0
    : store.state.eq.sword ? 6 : 0;
  const attackBonus = Math.round(
    (Math.floor(levelOffset * 0.8) + weaponAttack + (classDef?.atkBonus || 0)) *
      (1 + setBonus.atkPct)
  );
  const defense = 5 + Math.floor(levelOffset * 0.5) + (classDef?.defBonus || 0) +
    Math.round(((helmet?.helmetDef || 0) + (armor?.armorDef || 0) +
      (boots?.bootsDef || 0)) * (gear.line === 'magic' ? 0.75 : 1));
  const damageReduction = defense / (defense + 60);
  const critChance = Math.min(
    0.65,
    0.05 + levelOffset * 0.0025 + (classDef?.critBonus || 0)
  );
  const cooldownReduction = Math.min(
    0.4,
    (classDef?.cdrBonus || 0) + setBonus.cdrPct
  );
  const bootsSpeed = gear.bootsTier > 0
    ? Math.min(0.15, boots?.bootsSpd || 0)
    : store.state.eq.boots ? 0.05 : 0;
  const speedMultiplier = 1 + bootsSpeed + (classDef?.speedBonus || 0);
  const resourceKind: ResourceKind = classDef?.resource || WEAPONS[store.state.weaponType].resource;
  let maxResource = 100;
  if (resourceKind === 'mana') {
    let gearMana = 0;
    if (gear.line === 'magic') {
      for (const tier of [gear.weaponTier, gear.helmetTier, gear.armorTier, gear.bootsTier]) {
        if (tier > 0) gearMana += Math.round((gearAt(tier)?.magicManaBonus || 0) * 0.35);
      }
    }
    maxResource = 100 + levelOffset * 5 + (classDef?.manaBonus || 0) + gearMana;
  }
  return {
    resourceKind,
    maxHp,
    attackBonus,
    baseBasicDamage: 18 + Math.floor(levelOffset * 1.4),
    defense,
    damageReduction,
    critChance,
    critDamageMultiplier: 1.5,
    cooldownReduction,
    speedMultiplier,
    maxResource,
  };
}

for (const classId of classes) {
  const weapons = classId === 'adventurer'
    ? (['sword', 'bow', 'staff'] as const)
    : [classId === 'mage' ? 'staff' : 'sword'] as const;
  for (const weaponType of weapons) for (const level of levels) {
    const store = new GameStore(`unified-stat-check-${classId}-${weaponType}-${level}`);
    store.state.playerClass = classId;
    store.state.weaponType = weaponType;
    store.state.playerLevel = level;

    for (const line of ['physical', 'magic'] as const)
    for (let weaponTier = 0; weaponTier <= 5; weaponTier++)
    for (let helmetTier = 0; helmetTier <= 5; helmetTier++)
    for (let armorTier = 0; armorTier <= 5; armorTier++)
    for (let bootsTier = 0; bootsTier <= 5; bootsTier++)
    for (const starterSword of [false, true])
    for (const starterBoots of [false, true])
    for (const buffActive of [false, true]) {
      store.state.gear = { weaponTier, helmetTier, armorTier, bootsTier, line };
      store.state.eq = { sword: starterSword, boots: starterBoots };
      store.state.buff = buffActive ? Date.now() + 900_000 : 0;

      const actual = captureCurrent(store);
      const expected = calculateLegacy(store);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(
          `Stat mismatch: ${classId}/${weaponType}/L${level}/${line}/` +
          `${weaponTier}-${helmetTier}-${armorTier}-${bootsTier}/` +
          `sword=${starterSword}/boots=${starterBoots}/buff=${buffActive}\n` +
          `expected=${JSON.stringify(expected)}\nactual=${JSON.stringify(actual)}`
        );
      }
      scenarioCount++;
      if (classId !== 'adventurer' && baselineLevels.has(level)) {
        const { critDamageMultiplier: _critDamageMultiplier, ...baselineSnapshot } = actual;
        playableRows.push([
          classId, level, line, weaponTier, helmetTier, armorTier, bootsTier,
          starterSword, starterBoots, buffActive, baselineSnapshot,
        ]);
      }
    }
  }
}

const digest = Array.from(
  new Uint8Array(await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(playableRows))
  ))
).map((value) => value.toString(16).padStart(2, '0')).join('');

if (digest !== PLAYABLE_BASELINE_SHA256) {
  throw new Error(`Pre-change playable-class digest mismatch: ${digest}`);
}

console.log(
  `Verified ${scenarioCount.toLocaleString()} derived-stat scenarios ` +
  `(including legacy Adventurer weapon choices). Playable baseline SHA-256: ${digest}`
);
