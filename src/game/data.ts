import type {
  ActiveSkillId,
  ClassDef,
  CropId,
  GearSlot,
  ItemCategory,
  ItemId,
  NpcDef,
  NpcId,
  ProfessionDef,
  ProfessionId,
  QuestDef,
  RegionId,
  SkillDef,
  TierGearSpec,
  TreeTypeDef,
  TreeTypeId,
  WeaponDef,
  WeaponId,
} from './types';

export const MAX_PLAYER_LEVEL = 20;
export const MAX_FARM_LEVEL = 50;
export const MAX_CRAFT_LEVEL = 50;

export const BEACH = { x: -27, z: 47 };
export const VOLCANO = { x: 30, z: -31 };
export const FARM = { x: -28, z: -30 };
export const ROOM = { x: 200, z: 200 };

export const NAMES: Record<RegionId, string> = {
  forest: 'الغابة',
  plains: 'السهول',
  farm: 'المزرعة',
  volcano: 'أرض البركان',
  beach: 'الشاطئ',
  house: 'البيت',
};

export const ITEMS: Record<ItemId, string> = {
  wood: 'خشب',
  palm_wood: 'خشب النخيل',
  oak_wood: 'خشب البلوط',
  pine_wood: 'خشب الصنوبر',
  cedar_wood: 'خشب الأرز',
  charred_wood: 'خشب محترق',
  avallon_wood: 'خشب Avallon',
  stone: 'حجر',
  ore: 'معدن',
  herb: 'أعشاب',
  meat: 'لحم',
  hide: 'جلد',
  water: 'ماء',
  s_lettuce: 'بذور خس',
  s_carrot: 'بذور جزر',
  s_wheat: 'بذور قمح',
  s_tomato: 'بذور طماطم',
  lettuce: 'خس',
  carrot: 'جزر',
  wheat: 'قمح',
  tomato: 'طماطم',
  roast: 'لحم مشوي',
  bread: 'خبز',
  salad: 'سلطة',
  soup: 'حساء جزر',
  potion: 'جرعة شفاء',
  mana_potion: 'جرعة مانا',
};

export const ICON: Record<ItemId, string> = {
  wood: '🪵',
  palm_wood: '🌴',
  oak_wood: '🌳',
  pine_wood: '🌲',
  cedar_wood: '🎄',
  charred_wood: '🔥',
  avallon_wood: '🌟',
  stone: '🪨',
  ore: '⛏️',
  herb: '🌿',
  meat: '🍖',
  hide: '🟫',
  water: '💧',
  s_lettuce: '🌱',
  s_carrot: '🌱',
  s_wheat: '🌱',
  s_tomato: '🌱',
  lettuce: '🥬',
  carrot: '🥕',
  wheat: '🌾',
  tomato: '🍅',
  roast: '🍗',
  bread: '🍞',
  salad: '🥗',
  soup: '🍲',
  potion: '🧪',
  mana_potion: '🔮',
};

export const ITEM_META: Record<
  ItemId,
  { category: ItemCategory; desc: string; stackMax: number }
> = {
  wood: {
    category: 'resource',
    desc: 'أخشاب مقطوعة من الغابة، أساسية للتصنيع والطبخ وإشعال الفرن.',
    stackMax: 99,
  },
  palm_wood: {
    category: 'resource',
    desc: 'جذوع نخيل شاطئية خفيفة، تُجمع من نخيل الشاطئ وتُباع بسعر بسيط.',
    stackMax: 99,
  },
  oak_wood: {
    category: 'resource',
    desc: 'خشب بلوط صلب من طبقة الغابة الثانية، أثقل وأغلى من الخشب العادي.',
    stackMax: 99,
  },
  pine_wood: {
    category: 'resource',
    desc: 'خشب صنوبر عطري من الطبقة الثانية، ممتاز للتصنيع الخفيف والتجارة.',
    stackMax: 99,
  },
  cedar_wood: {
    category: 'resource',
    desc: 'خشب أرز نادر من الطبقة الثالثة، مطلوب للحرف المتقدمة.',
    stackMax: 99,
  },
  charred_wood: {
    category: 'resource',
    desc: 'خشب محترق قاسٍ من أراضي البركان، يتحمل الحرارة العالية.',
    stackMax: 99,
  },
  avallon_wood: {
    category: 'resource',
    desc: 'خشب شجرة Avallon الأسطوري، أندر وأثمن خشب في الجزيرة.',
    stackMax: 99,
  },
  stone: {
    category: 'resource',
    desc: 'أحجار صلبة تُستخدم في البناء وتقوية أدوات البقاء.',
    stackMax: 99,
  },
  ore: {
    category: 'resource',
    desc: 'معادن بركانية ثمينة لصناعة الأسلحة والدروع المتينة.',
    stackMax: 99,
  },
  herb: {
    category: 'resource',
    desc: 'أعشاب برية شافية تدخل في تحضير الجرعات العلاجية وجرعات المانا.',
    stackMax: 99,
  },
  meat: {
    category: 'resource',
    desc: 'لحم طازج من صيد ذئاب الظل، يُشوى في الفرن لمضاعفة أقصى صحة.',
    stackMax: 99,
  },
  hide: {
    category: 'resource',
    desc: 'جلد حيواني متين لصناعة الأحذية والمعدات الجلدية.',
    stackMax: 99,
  },
  water: {
    category: 'resource',
    desc: 'مياه نقية من بئر المزرعة، ضرورية للري والطبخ.',
    stackMax: 99,
  },
  s_lettuce: {
    category: 'seed',
    desc: 'بذور خس سريعة النمو (3 دقائق)، مثالية لبداية الزراعة.',
    stackMax: 99,
  },
  s_carrot: {
    category: 'seed',
    desc: 'بذور جزر مغذية تنضج خلال 5 دقائق وتدخل في حساء الجزر.',
    stackMax: 99,
  },
  s_wheat: {
    category: 'seed',
    desc: 'بذور قمح ذهبية تنضج خلال 8 دقائق لإعداد الخبز.',
    stackMax: 99,
  },
  s_tomato: {
    category: 'seed',
    desc: 'بذور طماطم وفيرة المحصول (12 دقيقة) للسلطة والتجارة.',
    stackMax: 99,
  },
  lettuce: {
    category: 'resource',
    desc: 'خس طازج محصود من المزرعة لتحضير السلطة أو البيع.',
    stackMax: 99,
  },
  carrot: {
    category: 'resource',
    desc: 'جزر طازج يدخل في طبخ حساء الجزر المقوي.',
    stackMax: 99,
  },
  wheat: {
    category: 'resource',
    desc: 'حزم قمح تُخبز في الفرن لإنتاج أرغفة الخبز.',
    stackMax: 99,
  },
  tomato: {
    category: 'resource',
    desc: 'طماطم ناضجة تدخل في تحضير السلطة أو تُباع بسعر جيد.',
    stackMax: 99,
  },
  roast: {
    category: 'consumable',
    desc: 'لحم مشوي دسم يرفع أقصى صحة +10% لمدة 15 دقيقة ويشفي +15.',
    stackMax: 99,
  },
  bread: {
    category: 'consumable',
    desc: 'خبز دافئ يستعيد 25 نقطة صحة فوراً دون فترة انتظار.',
    stackMax: 99,
  },
  salad: {
    category: 'consumable',
    desc: 'سلطة طازجة تستعيد 35 نقطة صحة فوراً.',
    stackMax: 99,
  },
  soup: {
    category: 'consumable',
    desc: 'حساء جزر مغذٍ يستعيد 40 نقطة صحة فوراً.',
    stackMax: 99,
  },
  potion: {
    category: 'consumable',
    desc: 'جرعة شفاء مركّزة تستعيد 50 نقطة صحة (تهدئة 30 ثانية).',
    stackMax: 99,
  },
  mana_potion: {
    category: 'consumable',
    desc: 'إكسير أزرق يستعيد 45 نقطة مانا لمستخدمي العصا والسحرة.',
    stackMax: 99,
  },
};

export const CROPS: Record<
  CropId,
  { level: number; min: number; yield: number; xp: number; seed: number }
> = {
  lettuce: { level: 1, min: 3, yield: 2, xp: 10, seed: 3 },
  carrot: { level: 3, min: 5, yield: 2, xp: 16, seed: 5 },
  wheat: { level: 6, min: 8, yield: 3, xp: 26, seed: 7 },
  tomato: { level: 10, min: 12, yield: 4, xp: 40, seed: 12 },
};

export const SELL: Partial<Record<ItemId, number>> = {
  wood: 2,
  palm_wood: 2,
  oak_wood: 5,
  pine_wood: 6,
  cedar_wood: 10,
  charred_wood: 15,
  avallon_wood: 26,
  stone: 2,
  ore: 5,
  herb: 3,
  meat: 4,
  hide: 5,
  lettuce: 3,
  carrot: 5,
  wheat: 5,
  tomato: 7,
  roast: 12,
  bread: 18,
  salad: 16,
  soup: 20,
  potion: 14,
  mana_potion: 14,
};

export const CRAFT: {
  id: 'sword' | 'boots';
  name: string;
  eq: 'sword' | 'boots';
  cost: Partial<Record<ItemId, number>>;
  fx: string;
}[] = [
  {
    id: 'sword',
    name: 'نصل نحاسي',
    eq: 'sword',
    cost: { ore: 8, wood: 3, hide: 2 },
    fx: 'الهجوم +8',
  },
  {
    id: 'boots',
    name: 'حذاء جلدي',
    eq: 'boots',
    cost: { hide: 4, wood: 2 },
    fx: 'سرعة الحركة +5%',
  },
];

export const COOK: {
  id: string;
  out: ItemId;
  cost: Partial<Record<ItemId, number>>;
  fx: string;
}[] = [
  {
    id: 'cook_roast',
    out: 'roast',
    cost: { meat: 2, wood: 1 },
    fx: 'أقصى صحة +10% لمدة 15 دقيقة',
  },
  { id: 'cook_bread', out: 'bread', cost: { wheat: 3, water: 1 }, fx: 'يستعيد 25 صحة' },
  { id: 'cook_salad', out: 'salad', cost: { lettuce: 2, tomato: 1 }, fx: 'يستعيد 35 صحة' },
  { id: 'cook_soup', out: 'soup', cost: { carrot: 3, water: 1 }, fx: 'يستعيد 40 صحة' },
  { id: 'cook_potion', out: 'potion', cost: { herb: 3, water: 1 }, fx: 'يستعيد 50 صحة' },
  { id: 'cook_mana_potion', out: 'mana_potion', cost: { herb: 2, water: 1 }, fx: 'يستعيد 45 مانا' },
];

export const HEAL: Partial<Record<ItemId, number>> = {
  bread: 25,
  salad: 35,
  soup: 40,
  potion: 50,
};

export const CHEST_COST = [100, 250, 500, 1000, 2000, 4000];
export const PLOT_COST = [150, 300, 500, 800, 1200];

export const farmXpNeeded = (farmLevel: number) => 20 + farmLevel * 10;
export const craftXpNeeded = (craftLevel: number) => 20 + craftLevel * 10;
export const playerXpNeeded = (playerLevel: number) => 35 + playerLevel * 20;

export const RESOURCE_TIERS: {
  tier: 1 | 2 | 3 | 4 | 5;
  minLevel: number;
  maxLevel: number;
  label: string;
  bonusChance: number;
  colorHex: string;
}[] = [
  { tier: 1, minLevel: 1, maxLevel: 9, label: 'الطبقة 1 (المبتدئ)', bonusChance: 0, colorHex: '#9ee8a6' },
  { tier: 2, minLevel: 10, maxLevel: 19, label: 'الطبقة 2 (المتمرّس)', bonusChance: 0.15, colorHex: '#63cf77' },
  { tier: 3, minLevel: 20, maxLevel: 29, label: 'الطبقة 3 (الخبير)', bonusChance: 0.3, colorHex: '#56ccf2' },
  { tier: 4, minLevel: 30, maxLevel: 39, label: 'الطبقة 4 (الماهر)', bonusChance: 0.5, colorHex: '#b788ff' },
  { tier: 5, minLevel: 40, maxLevel: 50, label: 'الطبقة 5 (Avallon)', bonusChance: 0.75, colorHex: '#ffd45e' },
];

export const TIER_GEAR_SPECS: TierGearSpec[] = [
  {
    tier: 1,
    minCraftLevel: 1,
    nameAr: 'طبقة 1 — المبتدئ (نحاس / بلوط)',
    nameEn: 'Tier 1 — Novice (Copper / Oak)',
    colorHex: '#9ee8a6',
    weaponAtk: 6,
    helmetHp: 15,
    helmetDef: 2,
    armorHp: 25,
    armorDef: 4,
    bootsSpd: 0.03,
    bootsDef: 1,
    magicManaBonus: 15,
    materialsAr: 'بلوط، نحاس، حجر عادي، جلد خفيف',
    materialsEn: 'Oak, Copper, Stone, Light Hide',
  },
  {
    tier: 2,
    minCraftLevel: 10,
    nameAr: 'طبقة 2 — المتمرّس (حديد / صنوبر)',
    nameEn: 'Tier 2 — Adept (Iron / Pine)',
    colorHex: '#63cf77',
    weaponAtk: 12,
    helmetHp: 30,
    helmetDef: 5,
    armorHp: 50,
    armorDef: 8,
    bootsSpd: 0.06,
    bootsDef: 3,
    magicManaBonus: 30,
    materialsAr: 'صنوبر، حديد، غرانيت، جلد متين',
    materialsEn: 'Pine, Iron, Granite, Tough Hide',
  },
  {
    tier: 3,
    minCraftLevel: 20,
    nameAr: 'طبقة 3 — الخبير (فضة / أرز)',
    nameEn: 'Tier 3 — Expert (Silver / Cedar)',
    colorHex: '#56ccf2',
    weaponAtk: 20,
    helmetHp: 50,
    helmetDef: 8,
    armorHp: 85,
    armorDef: 13,
    bootsSpd: 0.09,
    bootsDef: 5,
    magicManaBonus: 45,
    materialsAr: 'أرز، فضة، رخام، جلد سميك',
    materialsEn: 'Cedar, Silver, Marble, Thick Hide',
  },
  {
    tier: 4,
    minCraftLevel: 30,
    nameAr: 'طبقة 4 — الماهر (ميثريل / خشب محترق)',
    nameEn: 'Tier 4 — Master (Mithril / Charred)',
    colorHex: '#b788ff',
    weaponAtk: 30,
    helmetHp: 75,
    helmetDef: 12,
    armorHp: 125,
    armorDef: 19,
    bootsSpd: 0.12,
    bootsDef: 8,
    magicManaBonus: 65,
    materialsAr: 'خشب محترق، ميثريل، حجر بركاني',
    materialsEn: 'Charred Wood, Mithril, Volcanic Stone',
  },
  {
    tier: 5,
    minCraftLevel: 40,
    nameAr: 'طبقة 5 — Avallon (الأسطورية)',
    nameEn: 'Tier 5 — Avallon (Mythic)',
    colorHex: '#ffd45e',
    weaponAtk: 42,
    helmetHp: 110,
    helmetDef: 17,
    armorHp: 180,
    armorDef: 26,
    bootsSpd: 0.15,
    bootsDef: 11,
    magicManaBonus: 90,
    materialsAr: 'شجرة Avallon، معدن Avallon، حجر الروح',
    materialsEn: 'Avallon Tree, Avallon Ore, Soulstone',
  },
];

export function getTierCraftCost(
  slot: GearSlot,
  tier: number
): { gold: number; cost: Partial<Record<ItemId, number>> } {
  const m = tier;
  if (slot === 'weapon') {
    return {
      gold: 20 * m * m,
      cost: { ore: 5 * m, wood: 3 * m, hide: 2 * m },
    };
  }
  if (slot === 'helmet') {
    return {
      gold: 15 * m * m,
      cost: { ore: 3 * m, stone: 2 * m, hide: 2 * m },
    };
  }
  if (slot === 'armor') {
    return {
      gold: 25 * m * m,
      cost: { ore: 4 * m, hide: 4 * m, stone: 3 * m },
    };
  }
  return {
    gold: 12 * m * m,
    cost: { hide: 3 * m, wood: 2 * m },
  };
}

export const getResourceTierForLevel = (level: number) => {
  for (let i = RESOURCE_TIERS.length - 1; i >= 0; i--) {
    if (level >= RESOURCE_TIERS[i].minLevel) return RESOURCE_TIERS[i];
  }
  return RESOURCE_TIERS[0];
};

/** Highest resource tier available on each island. */
export const ISLAND_MAX_RESOURCE_TIER: Record<number, number> = {
  1: 2,
  2: 5,
};

/**
 * Tree tier table. Tiers follow RESOURCE_TIERS, so a tree of tier N becomes
 * choppable at the same Woodcutting level that unlocks resource tier N.
 */
export const TREE_TYPES: Record<TreeTypeId, TreeTypeDef> = {
  leafy: {
    id: 'leafy',
    nameAr: 'شجرة عادية',
    nameEn: 'Common Tree',
    tier: 1,
    requiredLevel: 1,
    hp: 3,
    minYield: 3,
    maxYield: 5,
    xp: 14,
    woodItem: 'wood',
  },
  palm: {
    id: 'palm',
    nameAr: 'نخلة',
    nameEn: 'Palm',
    tier: 1,
    requiredLevel: 1,
    hp: 3,
    minYield: 2,
    maxYield: 4,
    xp: 12,
    woodItem: 'palm_wood',
  },
  oak: {
    id: 'oak',
    nameAr: 'بلوط',
    nameEn: 'Oak',
    tier: 2,
    requiredLevel: 10,
    hp: 4,
    minYield: 4,
    maxYield: 7,
    xp: 22,
    woodItem: 'oak_wood',
  },
  pine: {
    id: 'pine',
    nameAr: 'صنوبر',
    nameEn: 'Pine',
    tier: 2,
    requiredLevel: 10,
    hp: 4,
    minYield: 5,
    maxYield: 8,
    xp: 26,
    woodItem: 'pine_wood',
  },
  cedar: {
    id: 'cedar',
    nameAr: 'أرز',
    nameEn: 'Cedar',
    tier: 3,
    requiredLevel: 20,
    hp: 5,
    minYield: 7,
    maxYield: 10,
    xp: 36,
    woodItem: 'cedar_wood',
  },
  burnt: {
    id: 'burnt',
    nameAr: 'شجرة محترقة',
    nameEn: 'Charred Tree',
    tier: 4,
    requiredLevel: 30,
    hp: 6,
    minYield: 9,
    maxYield: 13,
    xp: 48,
    woodItem: 'charred_wood',
  },
  avallon: {
    id: 'avallon',
    nameAr: 'شجرة Avallon',
    nameEn: 'Avallon Tree',
    tier: 5,
    requiredLevel: 40,
    hp: 8,
    minYield: 12,
    maxYield: 16,
    xp: 70,
    woodItem: 'avallon_wood',
  },
};

export const PROFESSIONS: Record<ProfessionId, ProfessionDef> = {
  woodcutting: {
    id: 'woodcutting',
    name: 'قطع الخشب',
    category: 'جمع',
    desc: 'يزيد سرعة وخبرة تقطيع الأشجار ويفتح طبقات الأخشاب النادرة.',
    icon: '🪓',
    tiers: ['شجرة عادية / نخلة', 'بلوط / صنوبر', 'أرز', 'خشب محترق', 'شجرة Avallon'],
  },
  mining: {
    id: 'mining',
    name: 'التعدين',
    category: 'جمع',
    desc: 'تعدين المعادن والأحجار البركانية ويمنح فرصة مضاعفة الحصيلة.',
    icon: '⛏️',
    tiers: ['نحاس / عادي', 'حديد / غرانيت', 'فضة / رخام', 'ميثريل / بركاني', 'معدن Avallon / حجر الروح'],
  },
  herbalism: {
    id: 'herbalism',
    name: 'جمع الأعشاب',
    category: 'جمع',
    desc: 'قطف الأعشاب البرية لصناعة الجرعات العلاجية وجرعات المانا.',
    icon: '🌿',
    tiers: ['عشب أخضر', 'عشب أزرق', 'عشب بنفسجي', 'زهرة النار', 'زهرة Avallon'],
  },
  skinning: {
    id: 'skinning',
    name: 'السلخ',
    category: 'جمع',
    desc: 'استخلاص الجلود من الذئاب والغزلان بعد صيدها.',
    icon: '🧶',
    tiers: ['جلد خفيف', 'جلد متين', 'جلد سميك', 'جلد وحشي', 'جلد Avallon'],
  },
  farming: {
    id: 'farming',
    name: 'الزراعة',
    category: 'جمع',
    desc: 'زراعة المحاصيل في المزرعة لفتح الجزر والقمح والطماطم.',
    icon: '🌾',
    tiers: ['خس (1+)', 'جزر (3+)', 'قمح (6+)', 'طماطم (10+)', 'محاصيل Avallon'],
  },
  crafting: {
    id: 'crafting',
    name: 'الصناعة',
    category: 'إنتاج',
    desc: 'تصنيع الأسلحة والدروع والأحذية على طاولة التصنيع.',
    icon: '⚒️',
    tiers: ['نحاسي', 'حديدي', 'فضي', 'ميثريل', 'عتاد Avallon'],
  },
  cooking: {
    id: 'cooking',
    name: 'الطبخ',
    category: 'إنتاج',
    desc: 'طهي اللحم والمحاصيل وصناعة جرعات الشفاء والمانا.',
    icon: '🍳',
    tiers: ['وجبات بسيطة', 'وجبات مشوية', 'أطباق متبّلة', 'جرع مركّزة', 'وليمة Avallon'],
  },
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: {
    id: 'sword',
    name: 'السيف',
    resource: 'aura',
    resourceLabel: 'الهالة',
    basicName: 'ضربة سيف',
    basicDesc: 'هجوم قريب يولّد +8 هالة ويشحن النهائية.',
    desc: 'قتال متلاحم متوازن بالهالة والضربات الدوارة.',
    range: 2.3,
    basicGain: 8,
    icon: '⚔️',
    starterSkills: ['shield_bash', 'fortress', 'blade_storm'],
  },
  bow: {
    id: 'bow',
    name: 'القوس',
    resource: 'aura',
    resourceLabel: 'الهالة',
    basicName: 'رمية سهم',
    basicDesc: 'سهم سريع بعيد المدى يولّد +8 هالة ويشحن النهائية.',
    desc: 'قتال من مسافة آمنة بالأسهم السريعة والقفزة الخلفية.',
    range: 9.5,
    basicGain: 8,
    icon: '🏹',
    starterSkills: ['double_stab', 'shadow_step', 'throwing_dagger'],
  },
  staff: {
    id: 'staff',
    name: 'العصا',
    resource: 'mana',
    resourceLabel: 'المانا',
    basicName: 'شعاع سحري',
    basicDesc: 'طلقة سحرية بعيدة المدى تمنح +2 مانا وتشحن النهائية.',
    desc: 'تعويذات عنصرية قوية بالمانا التي تتجدد باستمرار.',
    range: 9.0,
    basicGain: 2,
    icon: '🪄',
    starterSkills: ['arcane_bolt', 'pyroblast', 'aether_barrier'],
  },
};

export const SKILLS: Record<ActiveSkillId, SkillDef> = {
  // ── Knight ──
  shield_bash: {
    id: 'shield_bash',
    name: 'صدعة الدرع',
    desc: 'ضربة درع أمامية تُصدم العدو وتُفقد توازنه لثانيتين.',
    owner: 'knight',
    cost: 20,
    cooldownMs: 5000,
    maxRank: 3,
    baseValue: 28,
    perRankValue: 8,
    icon: '🛡️',
  },
  fortress: {
    id: 'fortress',
    name: 'حصن النصل',
    desc: 'وضعية صد بالسيف (Sword block) تقلل الضرر الوارد 60% وتستعيد 15 هالة.',
    owner: 'knight',
    cost: 30,
    cooldownMs: 16000,
    maxRank: 3,
    baseValue: 4,
    perRankValue: 1,
    icon: '🏰',
  },
  blade_storm: {
    id: 'blade_storm',
    name: 'عاصفة النصل',
    desc: 'كومبو سيف من 3 ضربات متتالية (Sword combo) يقطع كل من أمامك.',
    owner: 'knight',
    cost: 35,
    cooldownMs: 11000,
    maxRank: 3,
    baseValue: 16,
    perRankValue: 5,
    icon: '🌪️',
  },

  // ── Assassin ──
  double_stab: {
    id: 'double_stab',
    name: 'طعنة البرق',
    desc: 'طعنة خاطفة (Sword slash A) بفرصة ضرر حرج عالية.',
    owner: 'assassin',
    cost: 20,
    cooldownMs: 3500,
    maxRank: 3,
    baseValue: 22,
    perRankValue: 7,
    icon: '🗡️',
  },
  shadow_step: {
    id: 'shadow_step',
    name: 'دحرجة الظل',
    desc: 'دحرجة سريعة (Roll) تتفادى الضربات وتمنحك اختفاءً قصيراً.',
    owner: 'assassin',
    cost: 25,
    cooldownMs: 7000,
    maxRank: 3,
    baseValue: 10,
    perRankValue: 2,
    icon: '⚡',
  },
  throwing_dagger: {
    id: 'throwing_dagger',
    name: 'خنجر الشبح',
    desc: 'خنجر طائر (Throw) يخترق الهدف ويُبطئه.',
    owner: 'assassin',
    cost: 22,
    cooldownMs: 4500,
    maxRank: 3,
    baseValue: 30,
    perRankValue: 9,
    icon: '🗡️',
  },

  // ── Mage ──
  arcane_bolt: {
    id: 'arcane_bolt',
    name: 'شعاع الأثير',
    desc: 'شعاع سحري (Spell cast) ينفجر في نطاق واسع.',
    owner: 'mage',
    cost: 18,
    cooldownMs: 3000,
    maxRank: 3,
    baseValue: 34,
    perRankValue: 10,
    icon: '💠',
  },
  pyroblast: {
    id: 'pyroblast',
    name: 'لهب السماء',
    desc: 'رفع العصا (Spell raise) ثم انفجار لهب عظيم يحرق الأعداء القريبين.',
    owner: 'mage',
    cost: 32,
    cooldownMs: 7500,
    maxRank: 3,
    baseValue: 40,
    perRankValue: 12,
    icon: '☄️',
  },
  aether_barrier: {
    id: 'aether_barrier',
    name: 'درع الأثير',
    desc: 'إنزال العصا (Spell lower) لصنع درع طاقة يقلل الضرر 50% ويستعيد صحة.',
    owner: 'mage',
    cost: 25,
    cooldownMs: 16000,
    maxRank: 3,
    baseValue: 5,
    perRankValue: 1,
    icon: '🔮',
  },
};

export const CLASSES: ClassDef[] = [
  {
    id: 'knight',
    name: 'الفارس',
    englishName: 'Knight',
    icon: '🛡️',
    resource: 'aura',
    resourceLabel: 'الهالة',
    preferredWeapon: 'sword',
    identity: 'الدفاع والصمود في الصفوف الأمامية بصلابة عالية.',
    weaponName: 'سيف الفارس المقدس',
    ultimateId: 'earth_cleave',
    ultimateName: 'زلزال الدرع',
    ultimateDesc: 'كسر الدرع (Shield break) يهوي بالأرض ويُسقط كل الأعداء حولك.',
    classSkills: ['shield_bash', 'fortress', 'blade_storm'],
    hpBonus: 55,
    atkBonus: 8,
    defBonus: 12,
    critBonus: 0,
    manaBonus: 0,
    cdrBonus: 0,
    speedBonus: 0,
    accentHex: '#e8b04a',
    accentColor: 0xe8b04a,
  },
  {
    id: 'assassin',
    name: 'القاتل',
    englishName: 'Assassin',
    icon: '🗡️',
    resource: 'aura',
    resourceLabel: 'الهالة',
    preferredWeapon: 'sword',
    identity: 'السرعة الفائقة والضربات الحرجة الخاطفة.',
    weaponName: 'خنجرا الظل',
    ultimateId: 'shadow_veil',
    ultimateName: 'حجاب الظل',
    ultimateDesc: 'اختفاء لمدة 5 ثوانٍ؛ ضربة القاتل التالية تسبب ضعف الضرر.',
    classSkills: ['double_stab', 'shadow_step', 'throwing_dagger'],
    hpBonus: 15,
    atkBonus: 12,
    defBonus: 2,
    critBonus: 0.15,
    manaBonus: 0,
    cdrBonus: 0,
    speedBonus: 0.1,
    accentHex: '#9b6bff',
    accentColor: 0x9b6bff,
  },
  {
    id: 'mage',
    name: 'الساحر',
    englishName: 'Mage',
    icon: '🔮',
    resource: 'mana',
    resourceLabel: 'المانا',
    preferredWeapon: 'staff',
    identity: 'التحكم بالعناصر وإلحاق ضرر المساحة الهائل.',
    weaponName: 'صولجان الشهب',
    ultimateId: 'meteor',
    ultimateName: 'نيزك',
    ultimateDesc: 'قناة سحرية (Spell idle) تستدعي نيزكاً ملتهباً ينفجر بضرر مساحة مدمر.',
    classSkills: ['arcane_bolt', 'pyroblast', 'aether_barrier'],
    hpBonus: 15,
    atkBonus: 15,
    defBonus: 2,
    critBonus: 0.04,
    manaBonus: 40,
    cdrBonus: 0.05,
    speedBonus: 0.02,
    accentHex: '#43b9f5',
    accentColor: 0x43b9f5,
  },
];

export const NPCS: Record<NpcId, NpcDef> = {
  elder: {
    id: 'elder',
    name: 'الشيخ أدريك',
    title: 'مرشد الشاطئ',
    greeting:
      'مرحباً بك على جزيرة البداية يا مغامر. تعلّم أساسيات الجمع والبقاء، وستجد طريقك نحو القوة.',
    x: BEACH.x - 4.4,
    z: BEACH.z - 2.6,
    facing: 0.85,
    robeColor: 0x3f6fa8,
    trimColor: 0xe8b04a,
  },
  salem: {
    id: 'salem',
    name: 'سالم المزارع',
    title: 'حارس المزرعة والسوق',
    greeting:
      'أهلاً بك في مزرعتك! البئر والأحواض والسوق جاهزة، ولديّ أعمال يومية وجانبية تعود عليك بالذهب.',
    x: FARM.x + 5.0,
    z: FARM.z + 11.4,
    facing: -0.45,
    robeColor: 0x6b8e3d,
    trimColor: 0xd9a35c,
  },
  arthur: {
    id: 'arthur',
    name: 'القائد آرثر',
    title: 'معلّم الفئات والتجارب',
    greeting:
      'الجزيرة تختبر عزيمتك! تدرّب بسلاحك وأكمل المهام، وعند المستوى 20 ستخوض امتحان الفئة الكبرى.',
    x: 4.5,
    z: 8.5,
    facing: -0.6,
    robeColor: 0x8f2d2d,
    trimColor: 0xe8b04a,
  },
};

export const QUESTS: QuestDef[] = [
  // ── Main Quests ──
  {
    id: 'm1_awakening',
    title: 'خطوات النجاة الأولى',
    description:
      'الجزيرة مليئة بالموارد. اجمع بعض الخشب والحجارة من الغابة والسهول لتبدأ رحلتك.',
    category: 'main',
    giverId: 'elder',
    objectives: [
      { id: 'wood', label: 'جمع خشب', kind: 'gather', target: 'wood', required: 4 },
      { id: 'stone', label: 'جمع حجر', kind: 'gather', target: 'stone', required: 3 },
    ],
    reward: { xp: 45, gold: 25, items: { s_lettuce: 3 } },
  },
  {
    id: 'm2_herbs_fire',
    title: 'إكسير البقاء',
    description:
      'الأعشاب اللامعة تنمو في أرجاء الجزيرة. اجمعها ثم ادخل البيت لتحضير جرعة شفاء في الفرن.',
    category: 'main',
    giverId: 'elder',
    prereqQuestId: 'm1_awakening',
    objectives: [
      { id: 'herb', label: 'جمع أعشاب', kind: 'gather', target: 'herb', required: 3 },
      { id: 'potion', label: 'طبخ جرعة شفاء', kind: 'cook', target: 'potion', required: 1 },
    ],
    reward: { xp: 65, gold: 40, items: { water: 2 } },
  },
  {
    id: 'm3_first_hunt',
    title: 'تطهير أطراف الغابة',
    description:
      'ذئاب الظل تجوب الغابة وتهدد المزرعة. اختبر سلاحك واهزم 3 ذئاب.',
    category: 'main',
    giverId: 'elder',
    prereqQuestId: 'm2_herbs_fire',
    objectives: [
      { id: 'wolves', label: 'هزيمة ذئاب الظل', kind: 'kill', target: 'wolf', required: 3 },
    ],
    reward: { xp: 100, gold: 55, items: { meat: 2 } },
  },
  {
    id: 'm4_forge_blade',
    title: 'نصل المغامر',
    description:
      'أثبت جدارتك أمام القائد آرثر بصناعة النصل النحاسي على طاولة التصنيع داخل البيت.',
    category: 'main',
    giverId: 'arthur',
    prereqQuestId: 'm3_first_hunt',
    objectives: [
      { id: 'sword', label: 'صناعة النصل النحاسي', kind: 'craft', target: 'sword', required: 1 },
    ],
    reward: { xp: 140, gold: 75, items: { potion: 1, mana_potion: 1 } },
  },
  {
    id: 'm5_volcano_scout',
    title: 'استطلاع أرض البركان',
    description:
      'اتجه إلى الشمال الشرقي نحو أرض البركان واستخرج معادنها الثمينة.',
    category: 'main',
    giverId: 'arthur',
    prereqQuestId: 'm4_forge_blade',
    objectives: [
      { id: 'visit_v', label: 'الوصول إلى أرض البركان', kind: 'visit', target: 'volcano', required: 1 },
      { id: 'ore', label: 'تعدين معادن بركانية', kind: 'gather', target: 'ore', required: 5 },
    ],
    reward: { xp: 190, gold: 100, items: { potion: 2 } },
  },
  {
    id: 'm6_class_trial',
    title: 'امتحان الفئة الكبرى',
    description:
      'وصلت إلى قمة تدريب المغامر (المستوى 20)! أكمل تحدي القائد آرثر لتفتح فئتك الدائمة ومهارتك النهائية الرابعة.',
    category: 'main',
    giverId: 'arthur',
    minLevel: 20,
    isClassTrial: true,
    objectives: [
      { id: 'wolves', label: 'هزيمة ذئاب الظل', kind: 'kill', target: 'wolf', required: 6 },
      { id: 'ore', label: 'جمع معدن بركاني', kind: 'gather', target: 'ore', required: 6 },
      { id: 'herb', label: 'جمع أعشاب شفاء', kind: 'gather', target: 'herb', required: 4 },
    ],
    reward: { xp: 0, gold: 300, items: { potion: 3, roast: 2 } },
  },

  // ── Side Quests ──
  {
    id: 's1_well_water',
    title: 'الماء حياة المزرعة',
    description:
      'اسقِ 3 أحواض زراعية في مزرعتك باستخدام مياه البئر.',
    category: 'side',
    giverId: 'salem',
    objectives: [
      { id: 'water_plot', label: 'سقي أحواض المزرعة', kind: 'water', target: 'any', required: 3 },
    ],
    reward: { xp: 50, gold: 35, items: { s_lettuce: 4 } },
  },
  {
    id: 's2_first_harvest',
    title: 'أولى الثمار',
    description:
      'اعتنِ بالمحاصيل حتى تنضج ثم احصد حوضين زراعيين.',
    category: 'side',
    giverId: 'salem',
    prereqQuestId: 's1_well_water',
    objectives: [
      { id: 'harvest', label: 'حصاد المحاصيل', kind: 'harvest', target: 'any', required: 2 },
    ],
    reward: { xp: 75, gold: 55, items: { s_carrot: 4 } },
  },
  {
    id: 's3_wolf_pelts',
    title: 'دروع من الفراء',
    description:
      'يحتاج سالم إلى جلود الذئاب لتدعيم المزرعة. اهزم ذئاباً في الغابة.',
    category: 'side',
    giverId: 'salem',
    objectives: [
      { id: 'wolves', label: 'صيد ذئاب الظل', kind: 'kill', target: 'wolf', required: 4 },
    ],
    reward: { xp: 95, gold: 70 },
  },
  {
    id: 's4_trial_lv5',
    title: 'تجربة الجسارة (مستوى 5)',
    description:
      'اختبار قتالي اختياري من القائد آرثر عند بلوغ المستوى 5.',
    category: 'side',
    giverId: 'arthur',
    minLevel: 5,
    objectives: [
      { id: 'wolves', label: 'هزيمة ذئاب الظل', kind: 'kill', target: 'wolf', required: 4 },
    ],
    reward: { xp: 140, gold: 85, items: { potion: 1, mana_potion: 1 } },
  },
  {
    id: 's5_trial_lv10',
    title: 'تجربة الصمود (مستوى 10)',
    description:
      'اختبار متقدم عند المستوى 10 يجمع بين الصيد واستخراج المعادن.',
    category: 'side',
    giverId: 'arthur',
    minLevel: 10,
    objectives: [
      { id: 'wolves', label: 'هزيمة ذئاب الظل', kind: 'kill', target: 'wolf', required: 6 },
      { id: 'ore', label: 'جمع معدن', kind: 'gather', target: 'ore', required: 4 },
    ],
    reward: { xp: 240, gold: 150, items: { roast: 1, potion: 2 } },
  },
  {
    id: 's6_plains_hunt',
    title: 'صيد غزلان السهول',
    description:
      'تتجول غزلان السهول في المراعي الشرقية. اصطد بعضها للحصول على اللحم والجلد.',
    category: 'side',
    giverId: 'salem',
    objectives: [
      { id: 'stags', label: 'صيد غزلان السهول', kind: 'kill', target: 'stag', required: 3 },
    ],
    reward: { xp: 85, gold: 65, items: { meat: 2, hide: 2 } },
  },
  {
    id: 's7_goblin_raiders',
    title: 'غارات الغوبلين',
    description:
      'تسللت عصابات الغوبلين إلى أعماق الغابة. اقضِ على 4 منها لحماية الطرق.',
    category: 'side',
    giverId: 'arthur',
    minLevel: 4,
    objectives: [
      { id: 'goblins', label: 'هزيمة غوبلين الغابة', kind: 'kill', target: 'goblin', required: 4 },
    ],
    reward: { xp: 150, gold: 110, items: { potion: 2 } },
  },
  {
    id: 's8_volcano_golems',
    title: 'عمالقة الحمم',
    description:
      'أيقظت حرارة البركان عمالقة الحمم الصخرية. احذر من برك الحمم واهزم 3 غوليم.',
    category: 'side',
    giverId: 'arthur',
    minLevel: 8,
    objectives: [
      { id: 'golems', label: 'هزيمة غوليم الحمم', kind: 'kill', target: 'golem', required: 3 },
    ],
    reward: { xp: 260, gold: 180, items: { roast: 1, mana_potion: 2 } },
  },
  {
    id: 's9_elder_golem',
    title: 'ملك الحمم البركانية',
    description:
      'زعيم عملاق (المستوى 15) بثلاثة أشرطة صحة يحرس أعماق البركان. جهّز عتادك واهزمه!',
    category: 'side',
    giverId: 'arthur',
    minLevel: 14,
    objectives: [
      { id: 'boss', label: 'هزيمة ملك الحمم', kind: 'kill', target: 'boss_golem', required: 1 },
    ],
    reward: { xp: 450, gold: 380, items: { roast: 2, potion: 3, mana_potion: 3 } },
  },

  // ── Daily Quests ──
  {
    id: 'd1_daily_hunt',
    title: 'دورية الغابة اليومية',
    description: 'قلّل خطر ذئاب الظل حول الطرق اليوم.',
    category: 'daily',
    giverId: 'arthur',
    objectives: [
      { id: 'wolves', label: 'هزيمة ذئاب الظل', kind: 'kill', target: 'wolf', required: 5 },
    ],
    reward: { xp: 120, gold: 75 },
  },
  {
    id: 'd2_daily_gather',
    title: 'تموين المخيم اليومي',
    description: 'اجمع أخشاباً ومعادن لإبقاء نار المخيم والورشة متقدة.',
    category: 'daily',
    giverId: 'elder',
    objectives: [
      { id: 'wood', label: 'جمع خشب', kind: 'gather', target: 'wood', required: 6 },
      { id: 'ore', label: 'جمع معدن', kind: 'gather', target: 'ore', required: 4 },
    ],
    reward: { xp: 95, gold: 60 },
  },
  {
    id: 'd3_daily_farm',
    title: 'بركة الأرض اليومية',
    description: 'اسقِ 3 أحواض في مزرعتك للحفاظ على نمو المحاصيل.',
    category: 'daily',
    giverId: 'salem',
    objectives: [
      { id: 'water', label: 'سقي الأحواض', kind: 'water', target: 'any', required: 3 },
    ],
    reward: { xp: 85, gold: 55 },
  },
];
