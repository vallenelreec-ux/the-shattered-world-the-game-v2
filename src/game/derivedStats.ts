import type {
  ClassDef,
  GearLine,
  ResourceKind,
  TierGearSpec,
  WeaponDef,
} from './types';

/**
 * A gameplay-only view of a class. Values are intentionally the existing
 * additive class bonuses; visual/model configuration lives in gameplay/classes.
 */
export interface ClassCombatProfile {
  id: ClassDef['id'] | 'adventurer';
  resourceKind: ResourceKind;
  base: {
    maxHp: number;
    attackBonus: number;
    basicAttackBaseDamage: number;
    defense: number;
    critChance: number;
    critDamageMultiplier: number;
    cooldownReduction: number;
    speedMultiplier: number;
    maxAura: number;
    maxMana: number;
  };
  growth: {
    maxHp: number;
    attackBonus: number;
    basicAttackBaseDamage: number;
    defense: number;
    critChance: number;
    maxMana: number;
  };
  classModifiers: {
    maxHp: number;
    attack: number;
    defense: number;
    critChance: number;
    maxMana: number;
    cooldownReduction: number;
    moveSpeed: number;
  };
}

export type DerivedStatKey =
  | 'maxHp'
  | 'attackBonus'
  | 'defense'
  | 'critChance'
  | 'critDamageMultiplier'
  | 'cooldownReduction'
  | 'speedMultiplier'
  | 'maxResource';

/** Flat and percentage modifiers allow future passive effects to use the
 * same stat pipeline as equipment and temporary effects. No passives are
 * currently supplied by the game.
 */
export interface StatModifier {
  stat: DerivedStatKey;
  operation: 'flat' | 'percent';
  value: number;
}

export interface DerivedStatsInput {
  level: number;
  profile: ClassCombatProfile;
  gear: {
    weaponTier: number;
    helmetTier: number;
    armorTier: number;
    bootsTier: number;
    line: GearLine;
  };
  setBonus: { hpPct: number; atkPct: number; cdrPct: number };
  starterEquipment: { sword: boolean; boots: boolean };
  gearSpecs: readonly TierGearSpec[];
  /** Runtime effects and future passive modifiers enter through one path. */
  modifiers?: readonly StatModifier[];
}

export interface DerivedPlayerStats {
  resourceKind: ResourceKind;
  maxHp: number;
  attackBonus: number;
  /** Shared level-scaled base hit, before attack bonus, defense, and crits. */
  basicAttackBaseDamage: number;
  defense: number;
  damageReduction: number;
  critChance: number;
  critDamageMultiplier: number;
  cooldownReduction: number;
  speedMultiplier: number;
  maxResource: number;
}

const CURRENT_BASE = {
  maxHp: 100,
  defense: 5,
  critChance: 0.05,
  critChanceCap: 0.65,
  critDamageMultiplier: 1.5,
  basicAttackDamage: 18,
  basicAttackDamagePerLevel: 1.4,
  auraMax: 100,
  manaMax: 100,
  damageReductionConstant: 60,
  cooldownReductionCap: 0.4,
  starterSwordAttack: 6,
  starterBootsSpeed: 0.05,
  bootsSpeedCap: 0.15,
} as const;

const CURRENT_GROWTH = {
  maxHp: 6,
  attackBonus: 0.8,
  basicAttackBaseDamage: 1.4,
  defense: 0.5,
  critChance: 0.0025,
  maxMana: 5,
} as const;

export function createClassCombatProfile(
  definition: ClassDef | null,
  fallbackWeapon: WeaponDef
): ClassCombatProfile {
  return {
    id: definition?.id ?? 'adventurer',
    resourceKind: definition?.resource ?? fallbackWeapon.resource,
    base: {
      maxHp: CURRENT_BASE.maxHp,
      attackBonus: 0,
      basicAttackBaseDamage: CURRENT_BASE.basicAttackDamage,
      defense: CURRENT_BASE.defense,
      critChance: CURRENT_BASE.critChance,
      critDamageMultiplier: CURRENT_BASE.critDamageMultiplier,
      cooldownReduction: 0,
      speedMultiplier: 1,
      maxAura: CURRENT_BASE.auraMax,
      maxMana: CURRENT_BASE.manaMax,
    },
    growth: CURRENT_GROWTH,
    classModifiers: {
      maxHp: definition?.hpBonus ?? 0,
      attack: definition?.atkBonus ?? 0,
      defense: definition?.defBonus ?? 0,
      critChance: definition?.critBonus ?? 0,
      maxMana: definition?.manaBonus ?? 0,
      cooldownReduction: definition?.cdrBonus ?? 0,
      moveSpeed: definition?.speedBonus ?? 0,
    },
  };
}

function applyModifiers(
  value: number,
  stat: DerivedStatKey,
  modifiers: readonly StatModifier[]
): number {
  let flat = 0;
  let percent = 0;
  for (const modifier of modifiers) {
    if (modifier.stat !== stat) continue;
    if (modifier.operation === 'flat') flat += modifier.value;
    else percent += modifier.value;
  }
  return (value + flat) * (1 + percent);
}

/**
 * Computes the existing live stat rules in one place. With no optional
 * modifiers, rounding order and values match GameStore's legacy getters.
 */
export function calculateDerivedStats(input: DerivedStatsInput): DerivedPlayerStats {
  const levelOffset = input.level - 1;
  const { profile, gear, setBonus, starterEquipment, gearSpecs } = input;
  const modifiers = input.modifiers ?? [];
  const tierSpec = (tier: number) => (tier > 0 ? gearSpecs[tier - 1] : undefined);
  const weaponSpec = tierSpec(gear.weaponTier);
  const helmetSpec = tierSpec(gear.helmetTier);
  const armorSpec = tierSpec(gear.armorTier);
  const bootsSpec = tierSpec(gear.bootsTier);

  const helmetHp = helmetSpec?.helmetHp ?? 0;
  const armorHp = armorSpec?.armorHp ?? 0;
  const maxHpBeforeModifiers = Math.round(
    (profile.base.maxHp + levelOffset * profile.growth.maxHp + profile.classModifiers.maxHp + helmetHp + armorHp) *
      (1 + setBonus.hpPct)
  );
  const maxHp = Math.round(applyModifiers(maxHpBeforeModifiers, 'maxHp', modifiers));

  const weaponAttack = weaponSpec?.weaponAtk ??
    (gear.weaponTier <= 0 && starterEquipment.sword ? CURRENT_BASE.starterSwordAttack : 0);
  const attackRaw =
    Math.floor(levelOffset * profile.growth.attackBonus) +
    profile.base.attackBonus +
    weaponAttack +
    profile.classModifiers.attack;
  const attackBonus = Math.round(
    applyModifiers(attackRaw * (1 + setBonus.atkPct), 'attackBonus', modifiers)
  );
  const basicAttackBaseDamage =
    profile.base.basicAttackBaseDamage +
    Math.floor(levelOffset * profile.growth.basicAttackBaseDamage);

  const armorDefense =
    (helmetSpec?.helmetDef ?? 0) +
    (armorSpec?.armorDef ?? 0) +
    (bootsSpec?.bootsDef ?? 0);
  const armorLineMultiplier = gear.line === 'magic' ? 0.75 : 1;
  const defense = Math.round(
    applyModifiers(
        profile.base.defense +
        Math.floor(levelOffset * profile.growth.defense) +
        profile.classModifiers.defense +
        Math.round(armorDefense * armorLineMultiplier),
      'defense',
      modifiers
    )
  );
  const damageReduction =
    defense / (defense + CURRENT_BASE.damageReductionConstant);

  const critChance = Math.min(
    CURRENT_BASE.critChanceCap,
    Math.max(
      0,
      applyModifiers(
        profile.base.critChance +
          levelOffset * profile.growth.critChance +
          profile.classModifiers.critChance,
        'critChance',
        modifiers
      )
    )
  );
  const critDamageMultiplier = applyModifiers(
    profile.base.critDamageMultiplier,
    'critDamageMultiplier',
    modifiers
  );

  const bootsSpeed =
    gear.bootsTier > 0
      ? Math.min(CURRENT_BASE.bootsSpeedCap, bootsSpec?.bootsSpd ?? 0)
      : starterEquipment.boots
        ? CURRENT_BASE.starterBootsSpeed
        : 0;
  const speedMultiplier = applyModifiers(
    profile.base.speedMultiplier + bootsSpeed + profile.classModifiers.moveSpeed,
    'speedMultiplier',
    modifiers
  );
  const cooldownReduction = Math.min(
    CURRENT_BASE.cooldownReductionCap,
    Math.max(
      0,
      applyModifiers(
        profile.base.cooldownReduction + profile.classModifiers.cooldownReduction + setBonus.cdrPct,
        'cooldownReduction',
        modifiers
      )
    )
  );

  let maxResource: number = profile.base.maxAura;
  if (profile.resourceKind === 'mana') {
    let gearMana = 0;
    if (gear.line === 'magic') {
      for (const tier of [gear.weaponTier, gear.helmetTier, gear.armorTier, gear.bootsTier]) {
        if (tier > 0) {
          gearMana += Math.round((tierSpec(tier)?.magicManaBonus ?? 0) * 0.35);
        }
      }
    }
    maxResource =
      profile.base.maxMana +
      levelOffset * profile.growth.maxMana +
      profile.classModifiers.maxMana +
      gearMana;
  }
  maxResource = Math.round(applyModifiers(maxResource, 'maxResource', modifiers));

  return {
    resourceKind: profile.resourceKind,
    maxHp,
    attackBonus,
    basicAttackBaseDamage,
    defense,
    damageReduction,
    critChance,
    critDamageMultiplier,
    cooldownReduction,
    speedMultiplier,
    maxResource,
  };
}

/** Computes exact level-1 stats for class previews using the unified pipeline. */
export function getLevelOneClassStats(
  definition: ClassDef,
  fallbackWeapon: WeaponDef,
  gearSpecs: readonly TierGearSpec[]
): DerivedPlayerStats {
  return calculateDerivedStats({
    level: 1,
    profile: createClassCombatProfile(definition, fallbackWeapon),
    gear: {
      weaponTier: 0,
      helmetTier: 0,
      armorTier: 0,
      bootsTier: 0,
      line: definition.resource === 'mana' ? 'magic' : 'physical',
    },
    setBonus: { hpPct: 0, atkPct: 0, cdrPct: 0 },
    starterEquipment: { sword: false, boots: false },
    gearSpecs,
  });
}
