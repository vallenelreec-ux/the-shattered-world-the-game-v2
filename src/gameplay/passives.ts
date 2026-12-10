import type { ClassId } from '../game/types';

export type PlayableClassId = Exclude<ClassId, 'adventurer'>;

export type PassiveSkillId = 'iron_bastion' | 'shadow_instinct' | 'arcane_flow';

export interface ClassPassiveDef {
  id: PassiveSkillId;
  classId: PlayableClassId;
  icon: string;
  accentHex: string;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  descAr: string;
  descEn: string;
}

export const PASSIVE_TUNING = {
  knight: {
    reflectRatio: 0.3,
    minReflectDamage: 4,
    guardInterval: 3,
    guardDamageReduction: 0.4,
    guardHealRatio: 0.05,
    minGuardHeal: 5,
    guardAuraGain: 8,
  },
  assassin: {
    critDamageBonus: 0.15,
    rushDurationMs: 4000,
    rushSpeedBonus: 0.2,
    rushCritChanceBonus: 0.12,
    critAuraGain: 6,
    killAuraGain: 10,
  },
  mage: {
    manaRefundRatio: 0.25,
    cooldownShaveMs: 1000,
    surgeCastInterval: 3,
    surgeDamageMultiplier: 1.35,
    surgeManaRestore: 15,
    surgeBarrierHealBonus: 15,
    surgeBarrierDurationBonusMs: 2000,
  },
} as const;

export const CLASS_PASSIVES: Record<PlayableClassId, ClassPassiveDef> = {
  knight: {
    id: 'iron_bastion',
    classId: 'knight',
    icon: '🛡️',
    accentHex: '#e8b04a',
    nameAr: 'درع الصمود',
    nameEn: 'Iron Bastion',
    shortAr: 'رد الضرر 30% + صد دوري وشفاء',
    shortEn: '30% Reflect + Periodic Guard',
    descAr:
      'يعكس 30% من الضرر الوارد إلى المهاجم (بحد أدنى 4). كل ثالث ضربة تتلقاها تُصدّ بنسبة 40% وتستعيد 5% من صحتك القصوى و+8 هالة.',
    descEn:
      'Reflects 30% of incoming damage back to attackers (min 4). Every 3rd hit taken is reduced by 40% and restores 5% Max HP + 8 Aura.',
  },
  assassin: {
    id: 'shadow_instinct',
    classId: 'assassin',
    icon: '⚡',
    accentHex: '#9b6bff',
    nameAr: 'غريزة الظل',
    nameEn: 'Shadow Instinct',
    shortAr: '+15% ضرر حرج + اندفاع الظل',
    shortEn: '+15% Crit DMG + Shadow Rush',
    descAr:
      'تزيد ضرر الضربات الحرجة بنسبة +15%. كل ضربة حرجة أو هزيمة عدو تمنحك اندفاع الظل لـ4 ثوانٍ (+20% سرعة حركة و+12% فرصة حرجة) وتستعيد +6 هالة (+10 عند الهزيمة).',
    descEn:
      'Increases critical damage by +15%. Critical strikes and enemy kills grant Shadow Rush for 4s (+20% Move Speed, +12% Crit Chance) and restore +6 Aura (+10 on kill).',
  },
  mage: {
    id: 'arcane_flow',
    classId: 'mage',
    icon: '✨',
    accentHex: '#43b9f5',
    nameAr: 'تدفق الأثير',
    nameEn: 'Arcane Flow',
    shortAr: 'استرداد 25% مانا + شحنة ثالثة +35%',
    shortEn: '25% Mana Refund + 3rd Cast Surge',
    descAr:
      'كل مهارة نشطة تسترد 25% من تكلفتها وتُقلّص تهدئة باقي المهارات ثانية واحدة. كل ثالث مهارة تطلقها تُشحن بضرر +35% وتستعيد +15 مانا.',
    descEn:
      'Active skills refund 25% Mana cost and reduce other skill cooldowns by 1s. Every 3rd skill cast triggers Arcane Surge (+35% effect & +15 Mana).',
  },
};

export function getClassPassive(classId: ClassId): ClassPassiveDef | null {
  if (classId === 'adventurer') return null;
  return CLASS_PASSIVES[classId] ?? null;
}

export interface KnightHitResolution {
  finalDamage: number;
  thornsDamage: number;
  bastionTriggered: boolean;
  healAmount: number;
  auraGain: number;
  nextHitCount: number;
}

export function resolveKnightIncomingHit(params: {
  baseTakenDamage: number;
  hitCount: number;
  maxHp: number;
}): KnightHitResolution {
  const t = PASSIVE_TUNING.knight;
  const nextRaw = Math.max(0, Math.floor(params.hitCount)) + 1;
  const bastionTriggered = nextRaw >= t.guardInterval;
  const finalDamage = bastionTriggered
    ? Math.max(1, Math.round(params.baseTakenDamage * (1 - t.guardDamageReduction)))
    : params.baseTakenDamage;
  const healAmount = bastionTriggered
    ? Math.max(t.minGuardHeal, Math.round(params.maxHp * t.guardHealRatio))
    : 0;
  const auraGain = bastionTriggered ? t.guardAuraGain : 0;
  const thornsDamage = Math.max(
    t.minReflectDamage,
    Math.round(params.baseTakenDamage * t.reflectRatio)
  );
  return {
    finalDamage,
    thornsDamage,
    bastionTriggered,
    healAmount,
    auraGain,
    nextHitCount: bastionTriggered ? 0 : nextRaw,
  };
}

export interface MageSkillCastResolution {
  manaRefund: number;
  bonusMana: number;
  totalManaRestored: number;
  cooldownShaveMs: number;
  surgeTriggered: boolean;
  damageMultiplier: number;
  nextCastCount: number;
}

export function resolveMageSkillCast(params: {
  skillCost: number;
  castCount: number;
}): MageSkillCastResolution {
  const t = PASSIVE_TUNING.mage;
  const nextRaw = Math.max(0, Math.floor(params.castCount)) + 1;
  const surgeTriggered = nextRaw >= t.surgeCastInterval;
  const manaRefund = Math.round(params.skillCost * t.manaRefundRatio);
  const bonusMana = surgeTriggered ? t.surgeManaRestore : 0;
  return {
    manaRefund,
    bonusMana,
    totalManaRestored: manaRefund + bonusMana,
    cooldownShaveMs: t.cooldownShaveMs,
    surgeTriggered,
    damageMultiplier: surgeTriggered ? t.surgeDamageMultiplier : 1,
    nextCastCount: surgeTriggered ? 0 : nextRaw,
  };
}
