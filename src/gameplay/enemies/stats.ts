/**
 * Enemy tuning table. Pure data: no scene, no RNG, no side effects.
 * Extracted from IslandEngine without changing any value.
 */

export type EnemyKind = 'wolf' | 'goblin' | 'golem' | 'boss_golem' | 'stag';

export const ENEMY_STATS: Record<
  EnemyKind,
  {
    name: string;
    nameEn: string;
    minLevel: number;
    maxLevel: number;
    baseHp: number;
    hpPerLvl: number;
    baseDef: number;
    defPerLvl: number;
    xp: number;
    xpPerLvl: number;
    scale: number;
    speed: number;
    baseDmg: number;
    heavyDmg: number;
    dmgPerLvl: number;
    reach: number;
    barY: number;
    respawnMs: number;
    aggroRadius: number;
    passive?: boolean;
    isBoss?: boolean;
  }
> = {
  wolf: {
    name: 'ذئب الظل',
    nameEn: 'Shadow Wolf',
    minLevel: 1,
    maxLevel: 3,
    baseHp: 65,
    hpPerLvl: 32,
    baseDef: 2,
    defPerLvl: 2,
    xp: 28,
    xpPerLvl: 8,
    scale: 0.35,
    speed: 0.0046,
    baseDmg: 10,
    heavyDmg: 16,
    dmgPerLvl: 3,
    reach: 1.6,
    barY: 2.1,
    respawnMs: 30000,
    aggroRadius: 5.8,
  },
  goblin: {
    name: 'غوبلين الغابة',
    nameEn: 'Forest Goblin',
    minLevel: 3,
    maxLevel: 7,
    baseHp: 135,
    hpPerLvl: 42,
    baseDef: 6,
    defPerLvl: 2,
    xp: 42,
    xpPerLvl: 7,
    scale: 0.44,
    speed: 0.0044,
    baseDmg: 17,
    heavyDmg: 25,
    dmgPerLvl: 3.5,
    reach: 1.75,
    barY: 2.45,
    respawnMs: 32000,
    aggroRadius: 6.4,
  },
  golem: {
    name: 'غوليم الحمم',
    nameEn: 'Lava Golem',
    minLevel: 10,
    maxLevel: 10,
    baseHp: 480,
    hpPerLvl: 0,
    baseDef: 22,
    defPerLvl: 0,
    xp: 110,
    xpPerLvl: 0,
    scale: 0.64,
    speed: 0.0031,
    baseDmg: 42,
    heavyDmg: 58,
    dmgPerLvl: 0,
    reach: 2.2,
    barY: 3.1,
    respawnMs: 42000,
    aggroRadius: 6.8,
  },
  boss_golem: {
    name: 'ملك الحمم',
    nameEn: 'Elder Lava Golem',
    minLevel: 15,
    maxLevel: 15,
    baseHp: 1450,
    hpPerLvl: 0,
    baseDef: 30,
    defPerLvl: 0,
    xp: 350,
    xpPerLvl: 0,
    scale: 0.98,
    speed: 0.0032,
    baseDmg: 58,
    heavyDmg: 78,
    dmgPerLvl: 0,
    reach: 2.6,
    barY: 4.35,
    respawnMs: 60000,
    aggroRadius: 8.5,
    isBoss: true,
  },
  stag: {
    name: 'غزال السهول',
    nameEn: 'Plains Stag',
    minLevel: 1,
    maxLevel: 2,
    baseHp: 45,
    hpPerLvl: 15,
    baseDef: 1,
    defPerLvl: 1,
    xp: 18,
    xpPerLvl: 4,
    scale: 0.65,
    speed: 0.0054,
    baseDmg: 0,
    heavyDmg: 0,
    dmgPerLvl: 0,
    reach: 1.5,
    barY: 2.15,
    respawnMs: 28000,
    aggroRadius: 0,
    passive: true,
  },
};
