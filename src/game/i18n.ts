import {
  CLASSES,
  ITEM_META,
  ITEMS,
  NAMES,
  NPCS,
  PROFESSIONS,
  SKILLS,
  WEAPONS,
} from './data';
import { getClassPassive } from '../gameplay/passives';
import type {
  ActiveSkillId,
  ClassId,
  GameLanguage,
  ItemId,
  NpcId,
  ProfessionId,
  QuestDef,
  RegionId,
  WeaponId,
} from './types';

export const tr = (lang: GameLanguage | undefined, ar: string, en: string): string =>
  lang === 'en' ? en : ar;

export const NAMES_EN: Record<RegionId, string> = {
  forest: 'Forest',
  plains: 'Plains',
  farm: 'Farm',
  volcano: 'Volcano Lands',
  beach: 'Beach',
  house: 'House',
};

export const ITEMS_EN: Record<ItemId, string> = {
  wood: 'Wood',
  palm_wood: 'Palm Wood',
  oak_wood: 'Oak Wood',
  pine_wood: 'Pine Wood',
  cedar_wood: 'Cedar Wood',
  charred_wood: 'Charred Wood',
  avallon_wood: 'Avallon Wood',
  stone: 'Stone',
  ore: 'Ore',
  herb: 'Herbs',
  meat: 'Meat',
  hide: 'Hide',
  water: 'Water',
  s_lettuce: 'Lettuce Seeds',
  s_carrot: 'Carrot Seeds',
  s_wheat: 'Wheat Seeds',
  s_tomato: 'Tomato Seeds',
  lettuce: 'Lettuce',
  carrot: 'Carrot',
  wheat: 'Wheat',
  tomato: 'Tomato',
  roast: 'Roast Meat',
  bread: 'Bread',
  salad: 'Salad',
  soup: 'Carrot Soup',
  potion: 'Health Potion',
  mana_potion: 'Mana Potion',
};

export const ITEM_DESC_EN: Partial<Record<ItemId, string>> = {
  wood: 'Chopped forest timber used for crafting, cooking, and fueling the stove.',
  palm_wood: 'Light beach palm logs, gathered from beach palms and sold cheaply.',
  oak_wood: 'Hard oak wood from tier 2 forests, heavier and pricier than common wood.',
  pine_wood: 'Fragrant pine wood from tier 2 forests, great for light crafting and trade.',
  cedar_wood: 'Rare cedar wood from tier 3 forests, required for advanced crafting.',
  charred_wood: 'Tough charred wood from the volcano lands that withstands extreme heat.',
  avallon_wood: 'Legendary Avallon tree wood, the rarest and most valuable timber on the island.',
  stone: 'Solid stone used for building and upgrading survival gear.',
  ore: 'Volcanic ore for forging durable weapons and armor.',
  herb: 'Wild healing herbs used to brew health and mana potions.',
  meat: 'Fresh meat from hunting wolves and stags; roast it for +10% Max HP.',
  hide: 'Sturdy animal hide used for crafting boots and leather gear.',
  water: 'Fresh water from the farm well for watering crops and cooking.',
  s_lettuce: 'Fast-growing lettuce seeds (3 min), ideal for starting your farm.',
  s_carrot: 'Nutritious carrot seeds (5 min) used in carrot soup.',
  s_wheat: 'Golden wheat seeds (8 min) used to bake bread.',
  s_tomato: 'High-yield tomato seeds (12 min) for salads and trading.',
  lettuce: 'Fresh lettuce used in salads or sold at the market.',
  carrot: 'Crunchy carrots used to cook hearty carrot soup.',
  wheat: 'Harvested wheat used to bake bread.',
  tomato: 'Ripe tomatoes used for salads or market trade.',
  roast: 'Hearty roast meat that grants +10% Max HP for 15 min and heals +15.',
  bread: 'Warm bread that instantly restores 25 HP with no cooldown.',
  salad: 'Fresh salad that instantly restores 35 HP.',
  soup: 'Warm carrot soup that instantly restores 40 HP.',
  potion: 'Concentrated health potion restoring 50 HP (30s cooldown).',
  mana_potion: 'Blue elixir restoring 45 Mana for Staff and Mage users.',
};

export const WEAPONS_EN: Record<
  WeaponId,
  { name: string; resourceLabel: string; basicName: string; basicDesc: string; desc: string }
> = {
  sword: {
    name: 'Sword',
    resourceLabel: 'Aura',
    basicName: 'Sword Strike',
    basicDesc: 'Melee strike that generates +8 Aura and charges your Ultimate.',
    desc: 'Balanced melee combat powered by Aura and whirlwind strikes.',
  },
  bow: {
    name: 'Bow',
    resourceLabel: 'Aura',
    basicName: 'Arrow Shot',
    basicDesc: 'Fast ranged arrow that generates +8 Aura and charges your Ultimate.',
    desc: 'Ranged combat with rapid arrows and evasive backsteps.',
  },
  staff: {
    name: 'Staff',
    resourceLabel: 'Mana',
    basicName: 'Arcane Bolt',
    basicDesc: 'Ranged magic bolt that grants +2 Mana and charges your Ultimate.',
    desc: 'Elemental spells fueled by regenerating Mana.',
  },
};

export const CLASSES_EN: Record<
  Exclude<ClassId, 'adventurer'>,
  {
    name: string;
    resourceLabel: string;
    identity: string;
    weaponName: string;
    ultimateName: string;
    ultimateDesc: string;
  }
> = {
  knight: {
    name: 'Knight',
    resourceLabel: 'Aura',
    identity: 'Defense & Resilience',
    weaponName: 'Shield & Greatsword',
    ultimateName: 'Earthshatter',
    ultimateDesc: 'Massive ground slam that stuns enemies and shields you for 6s.',
  },

  assassin: {
    name: 'Assassin',
    resourceLabel: 'Aura',
    identity: 'Speed & Critical Strikes',
    weaponName: 'Twin Daggers',
    ultimateName: 'Shadow Veil',
    ultimateDesc: 'Become invisible for 5s; your next damage instance deals ×2 damage.',
  },

  mage: {
    name: 'Mage',
    resourceLabel: 'Mana',
    identity: 'Area Element Damage',
    weaponName: 'Arcane Staff',
    ultimateName: 'Meteor',
    ultimateDesc: 'Summons a blazing meteor crashing down for massive AOE damage.',
  },

};

export const SKILLS_EN: Record<ActiveSkillId, { name: string; desc: string }> = {
  shield_bash: { name: 'Shield Slam', desc: 'A forward shield bash that damages and stuns the target for 2s.' },
  fortress: { name: 'Blade Bulwark', desc: 'Sword-block stance: reduces incoming damage by 60% and restores 15 Aura.' },
  blade_storm: { name: 'Blade Storm', desc: 'Three-hit sword combo that cuts every enemy in front of you.' },
  double_stab: { name: 'Lightning Stab', desc: 'A lightning-fast dagger stab with a high critical chance.' },
  shadow_step: { name: 'Shadow Roll', desc: 'A quick roll that dodges attacks and grants brief stealth.' },
  throwing_dagger: { name: 'Phantom Dagger', desc: 'Hurls a piercing dagger that slows the target.' },
  arcane_bolt: { name: 'Aether Ray', desc: 'A magic ray that explodes in a small area.' },
  pyroblast: { name: 'Skyfire', desc: 'Raises the staff and erupts in a ring of fire around you.' },
  aether_barrier: { name: 'Aether Ward', desc: 'Lowers the staff to form a ward: 50% damage reduction and a heal.' },
};

export const PROFESSIONS_EN: Record<
  ProfessionId,
  { name: string; category: string; desc: string; tiers: [string, string, string, string, string] }
> = {
  woodcutting: {
    name: 'Woodcutting',
    category: 'Gathering',
    desc: 'Chopping trees and unlocking higher timber tiers.',
    tiers: ['Common / Palm', 'Oak / Pine', 'Cedar', 'Charred Wood', 'Avallon Tree'],
  },
  mining: {
    name: 'Mining',
    category: 'Gathering',
    desc: 'Mining ores and stones with bonus yield chance.',
    tiers: ['Copper / Stone', 'Iron / Granite', 'Silver / Marble', 'Mithril / Volcanic', 'Avallon Ore / Soulstone'],
  },
  herbalism: {
    name: 'Herbalism',
    category: 'Gathering',
    desc: 'Picking wild herbs for healing and mana potions.',
    tiers: ['Green Herb', 'Blue Herb', 'Purple Herb', 'Fireflower', 'Avallon Bloom'],
  },
  skinning: {
    name: 'Skinning',
    category: 'Gathering',
    desc: 'Harvesting hides from wolves and stags.',
    tiers: ['Light Hide', 'Tough Hide', 'Thick Hide', 'Savage Hide', 'Avallon Hide'],
  },
  farming: {
    name: 'Farming',
    category: 'Gathering',
    desc: 'Growing crops on your farm to unlock higher seeds.',
    tiers: ['Lettuce (1+)', 'Carrot (3+)', 'Wheat (6+)', 'Tomato (10+)', 'Avallon Crops'],
  },
  crafting: {
    name: 'Crafting',
    category: 'Production',
    desc: 'Forging weapons, armor, and boots at the workbench.',
    tiers: ['Copper', 'Iron', 'Silver', 'Mithril', 'Avallon Gear'],
  },
  cooking: {
    name: 'Cooking',
    category: 'Production',
    desc: 'Cooking food and brewing potions at the stove.',
    tiers: ['Simple Meals', 'Roasted Dishes', 'Spiced Cuisine', 'Concentrated Elixirs', 'Avallon Feast'],
  },
};

export const NPCS_EN: Record<NpcId, { name: string; title: string; greeting: string }> = {
  elder: {
    name: 'Elder Edric',
    title: 'Island Elder',
    greeting: 'Welcome to Starter Island, adventurer. Gather resources and grow stronger!',
  },
  salem: {
    name: 'Farmer Salem',
    title: 'Farm Keeper',
    greeting: 'The soil is fertile and the well is deep. Tend your crops and hunt safely!',
  },
  arthur: {
    name: 'Commander Arthur',
    title: 'Trial Master',
    greeting: 'Prove your courage in combat. Reach Level 20 to take the Class Trial!',
  },
};

export function tName(lang: GameLanguage | undefined, id: RegionId): string {
  return lang === 'en' ? NAMES_EN[id] : NAMES[id];
}

export function tItem(lang: GameLanguage | undefined, id: ItemId): string {
  return lang === 'en' ? ITEMS_EN[id] : ITEMS[id];
}

export function tItemDesc(lang: GameLanguage | undefined, id: ItemId): string {
  if (lang === 'en' && ITEM_DESC_EN[id]) return ITEM_DESC_EN[id]!;
  return ITEM_META[id].desc;
}

export function tWeapon(lang: GameLanguage | undefined, id: WeaponId) {
  const base = WEAPONS[id];
  if (lang !== 'en') return base;
  return { ...base, ...WEAPONS_EN[id] };
}

export function tClass(
  lang: GameLanguage | undefined,
  id: Exclude<ClassId, 'adventurer'>
) {
  const base = CLASSES.find((c) => c.id === id)!;
  if (lang !== 'en') return base;
  return { ...base, ...CLASSES_EN[id] };
}

export function tPassive(
  lang: GameLanguage | undefined,
  id: Exclude<ClassId, 'adventurer'>
) {
  const passive = getClassPassive(id)!;
  const isEn = lang === 'en';
  return {
    id: passive.id,
    classId: passive.classId,
    icon: passive.icon,
    accentHex: passive.accentHex,
    name: isEn ? passive.nameEn : passive.nameAr,
    shortDesc: isEn ? passive.shortEn : passive.shortAr,
    desc: isEn ? passive.descEn : passive.descAr,
  };
}

export function tSkill(lang: GameLanguage | undefined, id: ActiveSkillId) {
  const base = SKILLS[id];
  if (lang !== 'en') return base;
  return { ...base, ...SKILLS_EN[id] };
}

export function tProfession(lang: GameLanguage | undefined, id: ProfessionId) {
  const base = PROFESSIONS[id];
  if (lang !== 'en') return base;
  return { ...base, ...PROFESSIONS_EN[id] };
}

export function tNpc(lang: GameLanguage | undefined, id: NpcId) {
  const base = NPCS[id];
  if (lang !== 'en') return base;
  return { ...base, ...NPCS_EN[id] };
}

export const QUESTS_EN: Record<
  string,
  { title: string; description: string; objectives: Record<string, string> }
> = {
  m1_awakening: {
    title: 'First Steps of Survival',
    description: 'The island is rich in resources. Gather wood and stone from the forest and plains to begin your journey.',
    objectives: { wood: 'Gather Wood', stone: 'Gather Stone' },
  },
  m2_herbs_fire: {
    title: 'Elixir of Survival',
    description: 'Glowing herbs grow across the island. Gather them and brew a Health Potion at the stove inside your house.',
    objectives: { herb: 'Gather Herbs', potion: 'Brew Health Potion' },
  },
  m3_first_hunt: {
    title: 'Clearing the Forest Edge',
    description: 'Shadow Wolves prowl the forest and threaten the farm. Test your weapon and defeat 3 wolves.',
    objectives: { wolves: 'Defeat Shadow Wolves' },
  },
  m4_forge_blade: {
    title: "Adventurer's Blade",
    description: 'Prove your skill to Commander Arthur by crafting the Copper Blade at the workbench inside your house.',
    objectives: { sword: 'Craft Copper Blade' },
  },
  m5_volcano_scout: {
    title: 'Scouting the Volcano Lands',
    description: 'Head northeast to the Volcano Lands and mine its valuable volcanic ore.',
    objectives: { visit_v: 'Reach Volcano Lands', ore: 'Mine Volcanic Ore' },
  },
  m6_class_trial: {
    title: 'The Grand Class Trial',
    description: "You've reached the peak of Adventurer training (Lv 20)! Complete Arthur's trial to unlock your permanent Class & 4th Ultimate.",
    objectives: { wolves: 'Defeat Shadow Wolves', ore: 'Gather Volcanic Ore', herb: 'Gather Healing Herbs' },
  },
  s1_well_water: {
    title: 'Water Is Farm Life',
    description: 'Water 3 farm plots using water drawn from your farm well.',
    objectives: { water_plot: 'Water Farm Plots' },
  },
  s2_first_harvest: {
    title: 'First Harvest',
    description: 'Tend your crops until they ripen, then harvest 2 farm plots.',
    objectives: { harvest: 'Harvest Crops' },
  },
  s3_wolf_pelts: {
    title: 'Fur Armor',
    description: 'Salem needs wolf pelts to reinforce the farm. Hunt Shadow Wolves in the forest.',
    objectives: { wolves: 'Hunt Shadow Wolves' },
  },
  s4_trial_lv5: {
    title: 'Trial of Bravery (Lv 5)',
    description: 'An optional combat test from Commander Arthur upon reaching Level 5.',
    objectives: { wolves: 'Defeat Shadow Wolves' },
  },
  s5_trial_lv10: {
    title: 'Trial of Endurance (Lv 10)',
    description: 'An advanced Level 10 trial combining hunting and mining.',
    objectives: { wolves: 'Defeat Shadow Wolves', ore: 'Gather Ore' },
  },
  s6_plains_hunt: {
    title: 'Plains Stag Hunt',
    description: 'Plains Stags roam the eastern grasslands. Hunt some for fresh meat and hide.',
    objectives: { stags: 'Hunt Plains Stags' },
  },
  s7_goblin_raiders: {
    title: 'Goblin Raiders',
    description: 'Goblin bands have infiltrated the deep forest. Defeat 4 of them to secure the roads.',
    objectives: { goblins: 'Defeat Forest Goblins' },
  },
  s8_volcano_golems: {
    title: 'Lava Giants',
    description: 'The volcanic heat awakened rocky Lava Golems. Watch out for lava pools and defeat 3 golems.',
    objectives: { golems: 'Defeat Lava Golems' },
  },
  s9_elder_golem: {
    title: 'The Elder Lava Golem',
    description: 'A colossal Lv 15 boss with a 3× segmented HP bar guards the deep volcano. Forge your gear and defeat it!',
    objectives: { boss: 'Defeat Elder Lava Golem' },
  },
  d1_daily_hunt: {
    title: 'Daily Forest Patrol',
    description: 'Reduce the Shadow Wolf threat around the roads today.',
    objectives: { wolves: 'Defeat Shadow Wolves' },
  },
  d2_daily_gather: {
    title: 'Daily Camp Supplies',
    description: 'Gather wood and ore to keep the campfire and workbench running.',
    objectives: { wood: 'Gather Wood', ore: 'Gather Ore' },
  },
  d3_daily_farm: {
    title: 'Daily Farm Blessing',
    description: 'Water 3 plots on your farm to keep your crops growing.',
    objectives: { water: 'Water Plots' },
  },
};

export function tQuest(lang: GameLanguage | undefined, q: QuestDef): QuestDef {
  if (lang !== 'en') return q;
  const en = QUESTS_EN[q.id];
  if (!en) return q;
  return {
    ...q,
    title: en.title,
    description: en.description,
    objectives: q.objectives.map((o) => ({
      ...o,
      label: en.objectives[o.id] || o.label,
    })),
  };
}
