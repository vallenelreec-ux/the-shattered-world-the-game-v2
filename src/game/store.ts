import {
  CHEST_COST,
  CLASSES,
  COOK,
  CRAFT,
  craftXpNeeded,
  CROPS,
  farmXpNeeded,
  getResourceTierForLevel,
  getTierCraftCost,
  HEAL,
  ITEM_META,
  ITEMS,
  MAX_CRAFT_LEVEL,
  MAX_FARM_LEVEL,
  MAX_PLAYER_LEVEL,
  NPCS,
  playerXpNeeded,
  PLOT_COST,
  QUESTS,
  SELL,
  SKILLS,
  TIER_GEAR_SPECS,
  WEAPONS,
} from './data';
import { tClass, tItem, tNpc, tProfession, tQuest, tr, tWeapon } from './i18n';
import {
  calculateDerivedStats,
  createClassCombatProfile,
} from './derivedStats';
import type { ClassCombatProfile, DerivedPlayerStats, StatModifier } from './derivedStats';
import type { ClassId as PlayableClassId } from '../gameplay/classes';
import type {
  ActiveSkillId,
  ClassId,
  CraftId,
  CraftState,
  CropId,
  GameSaveState,
  GameSettings,
  GearLine,
  GearSlot,
  IslandId,
  ItemId,
  NpcId,
  ObjectiveKind,
  QuestDef,
  RegionId,
  ResourceKind,
  WeaponId,
} from './types';
import { BOAT_REPAIR_COST, getIslandDescriptor, getIslandDisplayName } from '../world/islandRegistry';

const SAVE_KEY = 'island-farm';

const todayKey = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

function createFreshState(): GameSaveState {
  const items = {} as Record<ItemId, number>;
  (Object.keys(ITEMS) as ItemId[]).forEach((k) => {
    items[k] = 0;
  });
  items.s_lettuce = 9;
  items.bread = 2;

  return {
    gold: 60,
    items,
    chest: Array.from({ length: 20 }, () => null),
    cap: 20,
    open: 9,
    plots: Array.from({ length: 24 }, (_, i) => ({
      id: `plot-${i}`,
      c: null,
      g: 0,
      w: false,
    })),
    well: 30,
    xp: 0,
    level: 1,
    crafts: {
      woodcutting: { level: 1, xp: 0 },
      mining: { level: 1, xp: 0 },
      herbalism: { level: 1, xp: 0 },
      skinning: { level: 1, xp: 0 },
      crafting: { level: 1, xp: 0 },
      cooking: { level: 1, xp: 0 },
    },
    gear: {
      weaponTier: 0,
      helmetTier: 0,
      armorTier: 0,
      bootsTier: 0,
      line: 'physical',
    },
    eq: {},
    buff: 0,
    t: Date.now(),
    currentIsland: 1,
    boatRepaired: false,

    playerLevel: 1,
    playerXp: 0,
    playerClass: 'adventurer',
    weaponType: 'sword',
    weaponChosen: false,
    quickPocketItem: 'bread',
    skillPoints: 1,
    skillRanks: {
      shield_bash: 1,
      fortress: 1,
      blade_storm: 1,
    },
    equippedSkills: ['shield_bash', 'fortress', 'blade_storm'],

    activeQuests: {},
    completedQuests: [],
    dailyDate: todayKey(),
    dailyCompleted: [],
    trackedQuestId: null,
    visitedRegions: ['beach'],
    settings: {
      viewMode: 'close',
      soundEnabled: true,
      language: 'ar',
      showJoystick: true,
      targetPriority: 'nearest',
    },
  };
}

export function loadGameState(saveKey = SAVE_KEY): GameSaveState {
  const fresh = createFreshState();
  try {
    const raw = localStorage.getItem(saveKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSaveState>;
      Object.assign(fresh, parsed);
      fresh.items = { ...createFreshState().items, ...(parsed.items || {}) };
      // Legacy prototype saves kept every item under its own island-* key.
      // Only keys absent from the parsed save import the legacy value.
      (Object.keys(ITEMS) as ItemId[]).forEach((k) => {
        if (parsed.items?.[k] === undefined) {
          let legacy = 0;
          try {
            legacy = Number(localStorage.getItem(`island-${k}`) || 0) || 0;
          } catch {
            legacy = 0;
          }
          fresh.items[k] = legacy;
        }
      });
      const defaultCrafts = createFreshState().crafts;
      fresh.crafts = {
        woodcutting: { ...defaultCrafts.woodcutting, ...(parsed.crafts?.woodcutting || {}) },
        mining: { ...defaultCrafts.mining, ...(parsed.crafts?.mining || {}) },
        herbalism: { ...defaultCrafts.herbalism, ...(parsed.crafts?.herbalism || {}) },
        skinning: { ...defaultCrafts.skinning, ...(parsed.crafts?.skinning || {}) },
        crafting: { ...defaultCrafts.crafting, ...(parsed.crafts?.crafting || {}) },
        cooking: { ...defaultCrafts.cooking, ...(parsed.crafts?.cooking || {}) },
      };
      fresh.eq = { ...(parsed.eq || {}) };
      const defaultGear = createFreshState().gear;
      fresh.gear = {
        ...defaultGear,
        ...(parsed.gear || {}),
      };
      if (!parsed.gear) {
        if (fresh.eq.sword) fresh.gear.weaponTier = 1;
        if (fresh.eq.boots) fresh.gear.bootsTier = 1;
      }
      fresh.settings = {
        ...createFreshState().settings,
        ...(parsed.settings || {}),
      };
      if (parsed.weaponType && WEAPONS[parsed.weaponType]) {
        fresh.weaponType = parsed.weaponType;
      } else {
        fresh.weaponType = 'sword';
      }
      if (parsed.weaponChosen === undefined) {
        fresh.weaponChosen =
          (parsed.playerLevel || 1) > 1 ||
          (parsed.completedQuests?.length || 0) > 0;
      }
      const classKit =
        fresh.playerClass !== 'adventurer'
          ? CLASSES.find((c) => c.id === fresh.playerClass)?.classSkills
          : undefined;
      const kit = classKit ?? WEAPONS[fresh.weaponType].starterSkills;
      const totalPoints = 1 + Math.floor((fresh.playerLevel || 1) / 3);
      const parsedRanks = parsed.skillRanks;
      const hasValidKitRanks =
        Boolean(parsedRanks) &&
        kit.some((id) => (parsedRanks?.[id] || 0) >= 1);

      if (hasValidKitRanks && parsedRanks) {
        const preservedRanks: Partial<Record<ActiveSkillId, number>> = {};
        let spentPoints = 0;
        kit.forEach((id, idx) => {
          const maxRank = SKILLS[id]?.maxRank ?? 3;
          const rawRank = parsedRanks[id];
          const normalized =
            typeof rawRank === 'number' && Number.isFinite(rawRank)
              ? Math.max(idx === 0 ? 1 : 0, Math.min(maxRank, Math.floor(rawRank)))
              : 1;
          preservedRanks[id] = normalized;
          spentPoints += Math.max(0, normalized - 1);
        });
        fresh.skillRanks = preservedRanks;
        const validEquipped =
          Array.isArray(parsed.equippedSkills) &&
          parsed.equippedSkills.length === 3 &&
          new Set(parsed.equippedSkills).size === 3 &&
          parsed.equippedSkills.every((id) => kit.includes(id));
        fresh.equippedSkills =
          validEquipped && parsed.equippedSkills
            ? ([...parsed.equippedSkills] as [
                ActiveSkillId,
                ActiveSkillId,
                ActiveSkillId,
              ])
            : ([...kit] as [ActiveSkillId, ActiveSkillId, ActiveSkillId]);
        fresh.skillPoints = Math.max(0, totalPoints - spentPoints);
      } else {
        fresh.skillRanks = { [kit[0]]: 1, [kit[1]]: 1, [kit[2]]: 1 };
        fresh.equippedSkills = [...kit] as [
          ActiveSkillId,
          ActiveSkillId,
          ActiveSkillId,
        ];
        fresh.skillPoints = totalPoints;
      }
      fresh.activeQuests = parsed.activeQuests || {};
      fresh.completedQuests = parsed.completedQuests || [];
      fresh.dailyCompleted = parsed.dailyCompleted || [];
      fresh.visitedRegions = parsed.visitedRegions || ['beach'];
      fresh.currentIsland = parsed.currentIsland === 2 ? 2 : 1;
      fresh.boatRepaired = Boolean(parsed.boatRepaired || fresh.currentIsland === 2);
    }
  } catch {
    // fallback cleanly to fresh state
  }

  if (!Array.isArray(fresh.chest)) fresh.chest = [];
  while (fresh.chest.length < fresh.cap) fresh.chest.push(null);

  if (!Array.isArray(fresh.plots)) fresh.plots = [];
  while (fresh.plots.length < 24) {
    fresh.plots.push({
      id: `plot-${fresh.plots.length}`,
      c: null,
      g: 0,
      w: false,
    });
  }
  // Backfill ids on saves created before plots had ids.
  fresh.plots = fresh.plots.map((p, i) =>
    p.id ? p : { ...p, id: `plot-${i}` }
  );

  const today = todayKey();
  if (fresh.dailyDate !== today) {
    fresh.dailyDate = today;
    fresh.dailyCompleted = [];
    for (const qId of Object.keys(fresh.activeQuests)) {
      const def = QUESTS.find((q) => q.id === qId);
      if (def?.category === 'daily') {
        delete fresh.activeQuests[qId];
      }
    }
  }

  // Ensure at least primary equipped skill has rank >= 1
  const primary = fresh.equippedSkills[0];
  if (!fresh.skillRanks[primary] || (fresh.skillRanks[primary] || 0) < 1) {
    fresh.skillRanks[primary] = 1;
  }
  if (
    fresh.quickPocketItem &&
    (ITEM_META[fresh.quickPocketItem]?.category !== 'consumable' ||
      (fresh.items[fresh.quickPocketItem] || 0) <= 0)
  ) {
    fresh.quickPocketItem = null;
  }

  return fresh;
}

export class GameStore {
  public state: GameSaveState;
  private readonly saveKey: string;
  private listeners = new Set<() => void>();
  public onSay?: (msg: string) => void;
  public onQuestBurst?: (msg: string) => void;
  public onPlayerHeal?: (amount: number, isBuff?: boolean) => void;
  public onRestoreMana?: (amount: number) => void;
  public onOpenClassTrial?: () => void;
  public onWeaponChanged?: () => void;

  constructor(saveKey = SAVE_KEY) {
    this.saveKey = saveKey;
    this.state = loadGameState(saveKey);
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public save(): void {
    try {
      localStorage.setItem(this.saveKey, JSON.stringify(this.state));
    } catch {
      // ignore storage quota errors
    }
  }

  public say(msg: string): void {
    if (this.onSay) this.onSay(msg);
  }

  // ── Multi-Island & Travel Boat Gate ──

  public isOnHomeIsland(): boolean {
    return this.state.currentIsland !== 2;
  }

  public canRepairBoat(): boolean {
    if (this.state.boatRepaired || !this.isOnHomeIsland()) return false;
    if (this.state.gold < BOAT_REPAIR_COST.gold) return false;
    return Object.entries(BOAT_REPAIR_COST.cost).every(
      ([k, n]) => this.have(k as ItemId) >= (n || 0)
    );
  }

  public repairBoat(): boolean {
    const lang = this.state.settings?.language;
    if (this.state.boatRepaired) return false;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'إصلاح القارب يتم على شاطئ الجزيرة الأولى فقط',
          'The travel boat can only be repaired on Starter Island'
        )
      );
      return false;
    }
    if (!this.canRepairBoat()) {
      this.say(
        tr(
          lang,
          'تحتاج إلى كامل موارد الإصلاح والذهب أولاً',
          'Missing required repair materials or gold'
        )
      );
      return false;
    }
    this.state.gold -= BOAT_REPAIR_COST.gold;
    for (const [k, n] of Object.entries(BOAT_REPAIR_COST.cost)) {
      if (n) this.spend(k as ItemId, n);
    }
    this.state.boatRepaired = true;
    this.say(
      tr(
        lang,
        'تم إصلاح قارب السفر! يمكنك الآن الإبحار إلى الجزيرة الثانية',
        'Travel boat repaired! You can now sail to Island 2'
      )
    );
    this.save();
    this.notify();
    return true;
  }

  public canTravelToIsland(target: IslandId): boolean {
    if (!this.state.boatRepaired) return false;
    return target !== this.state.currentIsland;
  }

  public setCurrentIsland(target: IslandId): boolean {
    const lang = this.state.settings?.language;
    if (!this.state.boatRepaired) {
      this.say(
        tr(
          lang,
          'أصلح قارب السفر على الشاطئ أولاً',
          'Repair the beach travel boat first'
        )
      );
      return false;
    }
    if (target === this.state.currentIsland) return false;
    const desc = getIslandDescriptor(target);
    this.state.currentIsland = desc.id;
    this.say(
      tr(
        lang,
        `وصلت إلى ${getIslandDisplayName('ar', desc.id)}`,
        `Arrived at ${getIslandDisplayName('en', desc.id)}`
      )
    );
    this.save();
    this.notify();
    return true;
  }

  // ── Weapon, Resource & Class ──

  public isXpLockedAt20(): boolean {
    return (
      this.state.playerLevel >= MAX_PLAYER_LEVEL &&
      this.state.playerClass === 'adventurer'
    );
  }

  public getClassDef() {
    if (this.state.playerClass === 'adventurer') return null;
    return CLASSES.find((c) => c.id === this.state.playerClass) || null;
  }

  public getWeaponDef() {
    return WEAPONS[this.state.weaponType] || WEAPONS.sword;
  }

  public getResourceKind(): ResourceKind {
    return this.getDerivedStats().resourceKind;
  }

  public getSetBonus(): {
    activeTier: number;
    count: number;
    line: GearLine;
    hpPct: number;
    atkPct: number;
    cdrPct: number;
  } {
    const g = this.state.gear;
    const armorTiers = [g.helmetTier, g.armorTier, g.bootsTier].filter(
      (t) => t > 0
    );
    let activeTier = 0;
    let count = 0;
    for (let t = 5; t >= 1; t--) {
      const c = armorTiers.filter((x) => x >= t).length;
      if (c >= 2) {
        activeTier = t;
        count = c;
        break;
      }
    }
    if (g.line === 'magic') {
      return {
        activeTier,
        count,
        line: g.line,
        hpPct: 0,
        atkPct: count >= 2 ? 0.1 : 0,
        cdrPct: count >= 3 ? 0.1 : 0,
      };
    }
    return {
      activeTier,
      count,
      line: g.line,
      hpPct: count >= 2 ? 0.1 : 0,
      atkPct: count >= 3 ? 0.1 : 0,
      cdrPct: 0,
    };
  }

  /** Build the gameplay profile from legacy save-compatible class data.
   * Model and animation ClassDef values are intentionally not consulted.
   */
  public getClassCombatProfile(): ClassCombatProfile {
    return createClassCombatProfile(this.getClassDef(), this.getWeaponDef());
  }

  /** Single source for current derived player stats. Legacy getters below
   * remain as stable APIs for UI and combat callers.
   */
  public getDerivedStats(
    additionalModifiers: readonly StatModifier[] = []
  ): DerivedPlayerStats {
    const modifiers: StatModifier[] = [];
    if (this.state.buff > Date.now()) {
      modifiers.push({ stat: 'maxHp', operation: 'percent', value: 0.1 });
    }
    modifiers.push(...additionalModifiers);
    return calculateDerivedStats({
      level: this.state.playerLevel,
      profile: this.getClassCombatProfile(),
      gear: this.state.gear,
      setBonus: this.getSetBonus(),
      starterEquipment: {
        sword: Boolean(this.state.eq.sword),
        boots: Boolean(this.state.eq.boots),
      },
      gearSpecs: TIER_GEAR_SPECS,
      modifiers,
    });
  }

  public getMaxResource(): number {
    return this.getDerivedStats().maxResource;
  }

  public getMaxHp(): number {
    return this.getDerivedStats().maxHp;
  }

  public getAttackBonus(): number {
    return this.getDerivedStats().attackBonus;
  }

  public getBasicAttackBaseDamage(): number {
    return this.getDerivedStats().basicAttackBaseDamage;
  }

  public getBasicAttackDamage(): number {
    const stats = this.getDerivedStats();
    return stats.basicAttackBaseDamage + stats.attackBonus;
  }

  public getDefense(): number {
    return this.getDerivedStats().defense;
  }

  public getDamageReduction(): number {
    return this.getDerivedStats().damageReduction;
  }

  public getCritChance(): number {
    return this.getDerivedStats().critChance;
  }

  public getCritDamageMultiplier(): number {
    return this.getDerivedStats().critDamageMultiplier;
  }

  public getCooldownReduction(): number {
    return this.getDerivedStats().cooldownReduction;
  }

  public getSpeedMultiplier(): number {
    return this.getDerivedStats().speedMultiplier;
  }

  public setGearLine(line: GearLine): void {
    this.state.gear.line = line;
    this.save();
    this.notify();
  }

  public craftTierGear(slot: GearSlot, tier: number): boolean {
    const spec = TIER_GEAR_SPECS[tier - 1];
    if (!spec) return false;
    const craftLvl = this.state.crafts.crafting?.level || 1;
    if (craftLvl < spec.minCraftLevel) return false;
    const curTier =
      slot === 'weapon'
        ? this.state.gear.weaponTier
        : slot === 'helmet'
        ? this.state.gear.helmetTier
        : slot === 'armor'
        ? this.state.gear.armorTier
        : this.state.gear.bootsTier;
    if (curTier >= tier) return false;

    const { gold, cost } = getTierCraftCost(slot, tier);
    if (this.state.gold < gold) return false;
    const canAfford = Object.entries(cost).every(
      ([k, n]) => this.have(k as ItemId) >= (n || 0)
    );
    if (!canAfford) return false;

    this.state.gold -= gold;
    for (const [k, n] of Object.entries(cost)) {
      if (n) this.spend(k as ItemId, n);
    }
    if (slot === 'weapon') {
      this.state.gear.weaponTier = tier;
      this.state.eq.sword = true;
      this.recordEvent('craft', 'sword', 1);
    } else if (slot === 'helmet') {
      this.state.gear.helmetTier = tier;
    } else if (slot === 'armor') {
      this.state.gear.armorTier = tier;
    } else {
      this.state.gear.bootsTier = tier;
      this.state.eq.boots = true;
      this.recordEvent('craft', 'boots', 1);
    }
    const lang = this.state.settings?.language;
    const craftMsg = this.gainCraftXp('crafting', 28 * tier);
    const slotLabel =
      slot === 'weapon'
        ? tr(lang, 'سلاح', 'Weapon')
        : slot === 'helmet'
        ? tr(lang, 'خوذة', 'Helmet')
        : slot === 'armor'
        ? tr(lang, 'درع', 'Armor')
        : tr(lang, 'حذاء', 'Boots');
    this.say(
      craftMsg
        ? `${tr(lang, 'صنعت', 'Forged')} ${slotLabel} T${tier} · ${craftMsg}`
        : `${tr(lang, 'صنعت', 'Forged')} ${slotLabel} T${tier}`
    );
    this.save();
    return true;
  }

  public removeGear(slot: GearSlot): void {
    const lang = this.state.settings?.language;
    if (slot === 'weapon') {
      this.state.gear.weaponTier = 0;
      this.state.eq.sword = false;
      this.recordEvent('craft', 'weapon', 1);
    } else if (slot === 'helmet') {
      this.state.gear.helmetTier = 0;
    } else if (slot === 'armor') {
      this.state.gear.armorTier = 0;
    } else if (slot === 'boots') {
      this.state.gear.bootsTier = 0;
      this.state.eq.boots = false;
      this.recordEvent('craft', 'boots', 1);
    }
    this.save();
    this.notify();
    const slotLabel =
      slot === 'weapon'
        ? tr(lang, 'سلاح', 'Weapon')
        : slot === 'helmet'
        ? tr(lang, 'خوذة', 'Helmet')
        : slot === 'armor'
        ? tr(lang, 'درع', 'Armor')
        : tr(lang, 'حذاء', 'Boots');
    this.say(tr(lang, `تم خلع ${slotLabel}.`, `Unequipped ${slotLabel}.`));
  }

  public totalPointsForLevel(lvl: number): number {
    return 1 + Math.floor(lvl / 3);
  }

  public getAvailableSkillIds(): ActiveSkillId[] {
    const cls = this.getClassDef();
    if (cls) {
      return [...cls.classSkills];
    }
    return [...this.getWeaponDef().starterSkills];
  }

  public chooseWeapon(weaponId: WeaponId, quiet = false): boolean {
    const lang = this.state.settings?.language;
    if (this.state.playerClass !== 'adventurer') {
      this.say(
        tr(
          lang,
          'لا يمكن تغيير سلاح البداية بعد التخصص في الفئة',
          'Starter weapon cannot be changed after choosing a class'
        )
      );
      return false;
    }
    const wDef = tWeapon(lang, weaponId);
    this.state.weaponType = weaponId;
    this.state.weaponChosen = true;
    this.respecSkills();
    if (!quiet) {
      this.say(
        tr(
          lang,
          `اخترت ${wDef.name} (${wDef.resourceLabel}) وتمت إعادة ضبط نقاط المهارات`,
          `Equipped ${wDef.name} (${wDef.resourceLabel}) and refunded skill points`
        )
      );
    }
    this.onWeaponChanged?.();
    this.save();
    this.notify();
    return true;
  }

  public gainPlayerXp(amount: number): string[] {
    if (amount <= 0 || this.isXpLockedAt20()) return [];
    const logs: string[] = [];
    const lang = this.state.settings?.language;
    this.state.playerXp += amount;

    while (
      this.state.playerLevel < MAX_PLAYER_LEVEL &&
      this.state.playerXp >= playerXpNeeded(this.state.playerLevel)
    ) {
      const req = playerXpNeeded(this.state.playerLevel);
      const prevTotalPts = this.totalPointsForLevel(this.state.playerLevel);
      this.state.playerXp -= req;
      this.state.playerLevel++;
      const nextTotalPts = this.totalPointsForLevel(this.state.playerLevel);
      if (nextTotalPts > prevTotalPts) {
        this.state.skillPoints += nextTotalPts - prevTotalPts;
      }
      logs.push(
        tr(
          lang,
          `ارتفع مستواك إلى ${this.state.playerLevel}!`,
          `Level Up! Reached Lv ${this.state.playerLevel}!`
        )
      );
    }

    if (this.state.playerLevel >= MAX_PLAYER_LEVEL) {
      this.state.playerLevel = MAX_PLAYER_LEVEL;
      if (this.state.playerClass === 'adventurer') {
        this.state.playerXp = 0;
        logs.push(
          tr(
            lang,
            'بلغت المستوى 20! تحدّث مع القائد آرثر لامتحان الفئة',
            'Reached Lv 20! Speak with Commander Arthur for your Class Trial'
          )
        );
      } else {
        this.state.playerXp = Math.min(
          this.state.playerXp,
          playerXpNeeded(MAX_PLAYER_LEVEL)
        );
      }
    }

    this.save();
    this.notify();
    return logs;
  }

  // ── Skills & Class Advancement ──

  public upgradeSkill(skillId: ActiveSkillId): boolean {
    const def = SKILLS[skillId];
    const currentRank = this.state.skillRanks[skillId] || 0;
    if (this.state.skillPoints <= 0 || currentRank >= def.maxRank) return false;
    this.state.skillPoints--;
    this.state.skillRanks[skillId] = currentRank + 1;
    if (!this.state.equippedSkills.includes(skillId)) {
      const emptyIdx = this.state.equippedSkills.findIndex(
        (id) => (this.state.skillRanks[id] || 0) === 0
      );
      if (emptyIdx >= 0) {
        const next = [...this.state.equippedSkills] as [
          ActiveSkillId,
          ActiveSkillId,
          ActiveSkillId,
        ];
        next[emptyIdx] = skillId;
        this.state.equippedSkills = next;
      }
    }
    this.save();
    this.notify();
    return true;
  }

  public equipSkillInSlot(skillId: ActiveSkillId, slotIndex: 0 | 1 | 2): boolean {
    if ((this.state.skillRanks[skillId] || 0) <= 0) return false;
    const next = [...this.state.equippedSkills] as [
      ActiveSkillId,
      ActiveSkillId,
      ActiveSkillId,
    ];
    const existingIdx = next.indexOf(skillId);
    if (existingIdx !== -1) {
      const displaced = next[slotIndex];
      next[slotIndex] = skillId;
      next[existingIdx] = displaced;
    } else {
      next[slotIndex] = skillId;
    }
    this.state.equippedSkills = next;
    this.save();
    this.notify();
    return true;
  }

  public respecSkills(): void {
    const total = this.totalPointsForLevel(this.state.playerLevel);
    const cls = this.getClassDef();
    const baseKit = cls ? cls.classSkills : this.getWeaponDef().starterSkills;
    this.state.skillRanks = {
      [baseKit[0]]: 1,
      [baseKit[1]]: 1,
      [baseKit[2]]: 1,
    };
    this.state.skillPoints = total;
    this.state.equippedSkills = [...baseKit];
    this.save();
    this.notify();
  }

  /**
   * Picks the permanent class at game entry (before any combat progression).
   * Unlike `chooseClass`, this has no level requirement: a fresh adventurer
   * must choose one of the three playable classes when the island loads.
   */
  public chooseStartingClass(classId: PlayableClassId): boolean {
    if (this.state.playerClass !== 'adventurer') return false;

    const cls = CLASSES.find((c) => c.id === classId);
    if (!cls) return false;

    this.state.playerClass = classId;
    this.state.weaponType = cls.preferredWeapon;
    this.state.weaponChosen = true;
    this.state.eq.classGear = true;
    this.respecSkills();

    const lang = this.state.settings?.language;
    const tCls = tClass(lang, classId);
    this.onWeaponChanged?.();
    this.say(
      tr(
        lang,
        `اخترت فئة ${tCls.name} (${tCls.resourceLabel}) — ${tCls.weaponName} ومهارات الفئة جاهزة.`,
        `Selected ${tCls.name} (${tCls.resourceLabel}) — ${tCls.weaponName} and class skills ready.`
      )
    );
    this.save();
    this.notify();
    return true;
  }

  public chooseClass(classId: Exclude<ClassId, 'adventurer'>): boolean {
    if (this.state.playerLevel < MAX_PLAYER_LEVEL) return false;
    if (this.state.playerClass !== 'adventurer') return false;

    const cls = CLASSES.find((c) => c.id === classId);
    if (!cls) return false;

    this.state.playerClass = classId;
    this.state.weaponType = cls.preferredWeapon;
    this.state.weaponChosen = true;
    this.state.eq.classGear = true;
    this.respecSkills();

    if (
      this.state.activeQuests['m6_class_trial'] &&
      this.isQuestReadyToTurnIn('m6_class_trial')
    ) {
      this.completeQuest('m6_class_trial', true);
    }

    const lang = this.state.settings?.language;
    const tCls = tClass(lang, classId);
    this.onWeaponChanged?.();
    this.say(
      tr(
        lang,
        `مبارك! أصبحت الآن ${tCls.name} (${tCls.resourceLabel}) — فتحت مهارات الفئة والنهائية: ${tCls.ultimateName}`,
        `Congratulations! You are now a ${tCls.name} (${tCls.resourceLabel}) — Ultimate unlocked: ${tCls.ultimateName}`
      )
    );
    this.save();
    this.notify();
    return true;
  }

  // ── Items, Chest, Craft, Cook, Shop ──

  public gainItem(k: ItemId, n: number): void {
    this.state.items[k] = (this.state.items[k] || 0) + n;
    this.save();
    this.notify();
  }

  public haveInBag(k: ItemId): number {
    return this.state.items[k] || 0;
  }

  public have(k: ItemId): number {
    const bag = this.state.items[k] || 0;
    if (!this.isOnHomeIsland()) return bag;
    return (
      bag +
      this.state.chest.reduce((acc, s) => acc + (s && s.id === k ? s.n : 0), 0)
    );
  }

  private clearEmptyQuickPocket(itemId: ItemId): void {
    if (
      this.state.quickPocketItem === itemId &&
      (this.state.items[itemId] || 0) <= 0
    ) {
      this.state.quickPocketItem = null;
    }
  }

  public spend(k: ItemId, n: number): void {
    const fromBag = Math.min(this.state.items[k] || 0, n);
    this.state.items[k] -= fromBag;
    this.clearEmptyQuickPocket(k);
    n -= fromBag;
    if (!this.isOnHomeIsland()) return;
    for (let i = 0; i < this.state.chest.length && n > 0; i++) {
      const s = this.state.chest[i];
      if (!s || s.id !== k) continue;
      const take = Math.min(s.n, n);
      s.n -= take;
      n -= take;
      if (s.n <= 0) this.state.chest[i] = null;
    }
  }

  public deposit(k: ItemId): void {
    const lang = this.state.settings?.language;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'الصندوق في الجزيرة الأولى فقط — عد بالقارب لاستخدامه',
          'Storage chest is on Island 1 only — sail back by boat'
        )
      );
      return;
    }
    let n = this.state.items[k] || 0;
    if (n <= 0) return;
    for (const s of this.state.chest) {
      if (s && s.id === k && n > 0) {
        const take = Math.min(99 - s.n, n);
        s.n += take;
        n -= take;
      }
    }
    for (let i = 0; i < this.state.chest.length && n > 0; i++) {
      if (!this.state.chest[i]) {
        const take = Math.min(99, n);
        this.state.chest[i] = { id: k, n: take };
        n -= take;
      }
    }
    if (n === this.state.items[k]) {
      this.say(tr(lang, 'الصندوق ممتلئ', 'Storage chest is full'));
    }
    this.state.items[k] = n;
    this.clearEmptyQuickPocket(k);
    this.save();
    this.notify();
  }

  public withdraw(idx: number): void {
    const lang = this.state.settings?.language;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'الصندوق في الجزيرة الأولى فقط — عد بالقارب لاستخدامه',
          'Storage chest is on Island 1 only — sail back by boat'
        )
      );
      return;
    }
    const s = this.state.chest[idx];
    if (!s) return;
    this.state.chest[idx] = null;
    this.state.items[s.id] = (this.state.items[s.id] || 0) + s.n;
    this.save();
    this.notify();
  }

  public expandChest(): boolean {
    const lang = this.state.settings?.language;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'الصندوق في الجزيرة الأولى فقط — عد بالقارب لاستخدامه',
          'Storage chest is on Island 1 only — sail back by boat'
        )
      );
      return false;
    }
    const costIdx = (this.state.cap - 20) / 10;
    const cost = CHEST_COST[costIdx];
    if (this.state.cap >= 80 || cost === undefined || this.state.gold < cost) {
      return false;
    }
    this.state.gold -= cost;
    this.state.cap += 10;
    while (this.state.chest.length < this.state.cap) {
      this.state.chest.push(null);
    }
    this.say(
      tr(
        lang,
        'تم توسيع صندوق التخزين +10 خانات',
        'Expanded storage chest by +10 slots'
      )
    );
    this.save();
    this.notify();
    return true;
  }

  public craftItem(idx: number): boolean {
    const recipe = CRAFT[idx];
    if (!recipe || this.state.eq[recipe.eq]) return false;
    const canAfford = Object.entries(recipe.cost).every(
      ([k, n]) => this.have(k as ItemId) >= (n || 0)
    );
    if (!canAfford) return false;
    for (const [k, n] of Object.entries(recipe.cost)) {
      if (n) this.spend(k as ItemId, n);
    }
    const lang = this.state.settings?.language;
    this.state.eq[recipe.eq] = true;
    const craftMsg = this.gainCraftXp('crafting', 25);
    const rName =
      recipe.id === 'sword'
        ? tr(lang, 'نصل نحاسي', 'Copper Blade')
        : tr(lang, 'حذاء جلدي', 'Leather Boots');
    this.say(
      craftMsg
        ? `${tr(lang, 'صنعت', 'Crafted')} ${rName} · ${craftMsg}`
        : `${tr(lang, 'صنعت', 'Crafted')} ${rName}`
    );
    this.recordEvent('craft', recipe.id, 1);
    this.save();
    this.notify();
    return true;
  }

  public cookItem(idx: number): boolean {
    const recipe = COOK[idx];
    if (!recipe) return false;
    const canAfford = Object.entries(recipe.cost).every(
      ([k, n]) => this.have(k as ItemId) >= (n || 0)
    );
    if (!canAfford) return false;
    for (const [k, n] of Object.entries(recipe.cost)) {
      if (n) this.spend(k as ItemId, n);
    }
    this.state.items[recipe.out] = (this.state.items[recipe.out] || 0) + 1;
    const lang = this.state.settings?.language;
    const cookMsg = this.gainCraftXp('cooking', 18);
    const outName = tItem(lang, recipe.out);
    this.say(
      cookMsg
        ? `${tr(lang, 'طبخت', 'Cooked')} ${outName} · ${cookMsg}`
        : `${tr(lang, 'طبخت', 'Cooked')} ${outName}`
    );
    this.recordEvent('cook', recipe.out, 1);
    this.save();
    this.notify();
    return true;
  }

  public gainCraftXp(craftId: CraftId, amount: number): string | null {
    const st: CraftState = this.state.crafts[craftId] || { level: 1, xp: 0 };
    this.state.crafts[craftId] = st;
    if (st.level >= MAX_CRAFT_LEVEL) return null;
    st.xp += amount;
    let leveledUp = false;
    const prevTier = getResourceTierForLevel(st.level).tier;
    while (st.level < MAX_CRAFT_LEVEL && st.xp >= craftXpNeeded(st.level)) {
      st.xp -= craftXpNeeded(st.level);
      st.level += 1;
      leveledUp = true;
    }
    if (st.level >= MAX_CRAFT_LEVEL) st.xp = 0;
    if (!leveledUp) return null;
    const newTier = getResourceTierForLevel(st.level);
    const lang = this.state.settings?.language;
    const prof = tProfession(lang, craftId);
    if (newTier.tier > prevTier) {
      if (
        newTier.tier >= 3 &&
        craftId !== 'crafting' &&
        craftId !== 'cooking'
      ) {
        return tr(
          lang,
          `ترقت حرفة ${prof.name} إلى ${st.level} — موارد الطبقة ${newTier.tier} تُفتح في الجزيرة الثانية!`,
          `${prof.name} reached Lv ${st.level} — tier ${newTier.tier} resources unlock on Island 2!`
        );
      }
      return tr(
        lang,
        `ترقت حرفة ${prof.name} إلى ${st.level} وفتحت ${prof.tiers[newTier.tier - 1]}!`,
        `${prof.name} reached Lv ${st.level} and unlocked ${prof.tiers[newTier.tier - 1]}!`
      );
    }
    return tr(
      lang,
      `حرفة ${prof.name} وصلت للمستوى ${st.level}`,
      `${prof.name} reached Lv ${st.level}`
    );
  }

  public getCraftBonusYield(craftId: CraftId): number {
    const lvl = this.state.crafts[craftId]?.level || 1;
    const tier = getResourceTierForLevel(lvl);
    return Math.random() < tier.bonusChance ? 1 : 0;
  }

  public buySeeds(cropId: CropId): boolean {
    const crop = CROPS[cropId];
    if (this.state.level < crop.level) return false;
    const cost = crop.seed * 5;
    if (this.state.gold < cost) return false;
    this.state.gold -= cost;
    const key = (`s_${cropId}`) as ItemId;
    this.state.items[key] = (this.state.items[key] || 0) + 5;
    this.save();
    this.notify();
    return true;
  }

  public sellAll(itemId: ItemId): boolean {
    const price = SELL[itemId];
    const count = this.state.items[itemId] || 0;
    if (!price || count <= 0) return false;
    this.state.gold += count * price;
    this.state.items[itemId] = 0;
    this.clearEmptyQuickPocket(itemId);
    this.save();
    this.notify();
    return true;
  }

  public isConsumable(itemId: ItemId): boolean {
    return ITEM_META[itemId]?.category === 'consumable';
  }

  public setQuickPocket(itemId: ItemId | null): void {
    if (
      itemId &&
      (!this.isConsumable(itemId) || (this.state.items[itemId] || 0) <= 0)
    ) return;
    this.state.quickPocketItem = itemId;
    if (itemId) {
      const lang = this.state.settings?.language;
      this.say(
        tr(
          lang,
          `تم تعيين ${tItem(lang, itemId)} في الجيب السريع`,
          `Assigned ${tItem(lang, itemId)} to Quick Pocket`
        )
      );
    }
    this.save();
    this.notify();
  }

  public discardItem(itemId: ItemId, count = 1): boolean {
    const cur = this.state.items[itemId] || 0;
    if (cur <= 0) return false;
    const dropN = Math.min(cur, count);
    this.state.items[itemId] = cur - dropN;
    this.clearEmptyQuickPocket(itemId);
    const lang = this.state.settings?.language;
    this.say(
      tr(
        lang,
        `تم التخلص من ${dropN} ${tItem(lang, itemId)}`,
        `Discarded ${dropN} ${tItem(lang, itemId)}`
      )
    );
    this.save();
    this.notify();
    return true;
  }

  public eatItem(itemId: ItemId, canUsePotion: boolean): boolean {
    if ((this.state.items[itemId] || 0) <= 0) return false;
    const lang = this.state.settings?.language;
    if (
      (itemId === 'potion' || itemId === 'mana_potion') &&
      !canUsePotion
    ) {
      this.say(tr(lang, 'انتظر قليلاً قبل جرعة أخرى', 'Wait before using another potion'));
      return false;
    }
    if (itemId === 'mana_potion') {
      if (this.getResourceKind() !== 'mana') {
        this.say(
          tr(
            lang,
            'الهالة تتراكم بالقتال فقط ولا تستخدم جرعات مانا',
            'Aura builds in combat only and does not use Mana Potions'
          )
        );
        return false;
      }
      this.state.items[itemId]--;
      this.clearEmptyQuickPocket(itemId);
      this.onRestoreMana?.(45);
      this.say(tr(lang, 'استعدت +45 مانا', 'Restored +45 Mana'));
      this.save();
      this.notify();
      return true;
    }
    if (itemId === 'roast') {
      this.state.items[itemId]--;
      this.clearEmptyQuickPocket(itemId);
      this.state.buff = Date.now() + 900_000;
      this.onPlayerHeal?.(15, true);
      this.say(`${tr(lang, 'تناولت', 'Ate')} ${tItem(lang, itemId)}`);
      this.save();
      this.notify();
      return true;
    }
    const healAmt = HEAL[itemId];
    if (!healAmt) return false;
    this.state.items[itemId]--;
    this.clearEmptyQuickPocket(itemId);
    this.onPlayerHeal?.(healAmt, false);
    this.say(`${tr(lang, 'تناولت', 'Used')} ${tItem(lang, itemId)}`);
    this.save();
    this.notify();
    return true;
  }

  // ── Farm & Plots ──

  public advanceFarmTime(seconds: number): void {
    if (seconds <= 0) return;
    this.state.well = Math.min(30, this.state.well + seconds / 60);
    for (const s of this.state.plots) {
      if (s.c && s.w) {
        s.g = Math.min(CROPS[s.c].min * 60, s.g + seconds);
      }
    }
  }

  public unlockPlots(): boolean {
    const lang = this.state.settings?.language;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'المزرعة في الجزيرة الأولى فقط — عد بالقارب لزيارتها',
          'Your farm is on Island 1 only — sail back by boat'
        )
      );
      return false;
    }
    const idx = (this.state.open - 9) / 3;
    const cost = PLOT_COST[idx];
    if (cost === undefined || this.state.open >= 24) return false;
    if (this.state.gold < cost) {
      this.say(tr(lang, `تحتاج ${cost} ذهبية`, `Requires ${cost} Gold`));
      return false;
    }
    this.state.gold -= cost;
    this.state.open += 3;
    this.say(tr(lang, 'فتحت 3 أحواض جديدة', 'Unlocked 3 new farm plots'));
    this.save();
    this.notify();
    return true;
  }

  public plantPlot(plotIdx: number, cropId: CropId): boolean {
    if (!this.isOnHomeIsland()) return false;
    const p = this.state.plots[plotIdx];
    const seedKey = (`s_${cropId}`) as ItemId;
    if (!p || p.c || (this.state.items[seedKey] || 0) <= 0) return false;
    if (this.state.level < CROPS[cropId].level) return false;
    this.state.items[seedKey]--;
    p.c = cropId;
    p.g = 0;
    p.w = false;
    this.save();
    this.notify();
    return true;
  }

  public plantAllEmpty(cropId: CropId): void {
    if (!this.isOnHomeIsland()) return;
    const seedKey = (`s_${cropId}`) as ItemId;
    for (let i = 0; i < this.state.open; i++) {
      if (!this.state.plots[i].c && (this.state.items[seedKey] || 0) > 0) {
        this.plantPlot(i, cropId);
      }
    }
  }

  public waterPlot(plotIdx: number): boolean {
    const lang = this.state.settings?.language;
    if (!this.isOnHomeIsland()) {
      this.say(
        tr(
          lang,
          'المزرعة في الجزيرة الأولى فقط — عد بالقارب لزيارتها',
          'Your farm is on Island 1 only — sail back by boat'
        )
      );
      return false;
    }
    const p = this.state.plots[plotIdx];
    if (!p || !p.c || p.w) return false;
    if ((this.state.items.water || 0) <= 0) {
      this.say(
        tr(
          lang,
          'لا ماء معك. اجلبه من البئر',
          'No water left. Fetch water from the well'
        )
      );
      return false;
    }
    this.state.items.water--;
    p.w = true;
    this.say(tr(lang, 'سقيت الحوض', 'Watered the plot'));
    this.recordEvent('water', 'any', 1);
    this.save();
    this.notify();
    return true;
  }

  public harvestPlot(plotIdx: number): { crop: CropId } | null {
    if (!this.isOnHomeIsland()) return null;
    const p = this.state.plots[plotIdx];
    if (!p || !p.c) return null;
    const crop = CROPS[p.c];
    if (p.g < crop.min * 60) return null;
    const k = p.c;
    const lang = this.state.settings?.language;
    this.state.items[k] = (this.state.items[k] || 0) + crop.yield;
    let msg = `+${crop.yield} ${tItem(lang, k)}`;
    if (Math.random() < 0.4) {
      const seedKey = (`s_${k}`) as ItemId;
      this.state.items[seedKey] = (this.state.items[seedKey] || 0) + 1;
      msg += tr(lang, ' وبذرة', ' & +1 Seed');
    }
    this.state.xp += crop.xp;
    while (
      this.state.xp >= farmXpNeeded(this.state.level) &&
      this.state.level < MAX_FARM_LEVEL
    ) {
      this.state.xp -= farmXpNeeded(this.state.level);
      this.state.level++;
      msg += ` · ${tr(lang, 'مستوى الزراعة', 'Farming Lv')} ${this.state.level}`;
    }
    p.c = null;
    p.g = 0;
    p.w = false;
    this.say(msg);
    this.recordEvent('harvest', 'any', 1);
    this.save();
    this.notify();
    return { crop: k };
  }

  // ── Quest System ──

  public isQuestCompleted(questId: string): boolean {
    const def = QUESTS.find((q) => q.id === questId);
    if (!def) return false;
    if (def.category === 'daily') {
      return this.state.dailyCompleted.includes(questId);
    }
    return this.state.completedQuests.includes(questId);
  }

  public isQuestAvailable(questId: string): boolean {
    const def = QUESTS.find((q) => q.id === questId);
    if (!def) return false;
    if (this.state.activeQuests[questId]) return false;
    if (this.isQuestCompleted(questId)) return false;
    if (def.minLevel && this.state.playerLevel < def.minLevel) return false;
    if (def.prereqQuestId && !this.isQuestCompleted(def.prereqQuestId)) {
      return false;
    }
    if (def.isClassTrial && this.state.playerClass !== 'adventurer') {
      return false;
    }
    return true;
  }

  public isQuestReadyToTurnIn(questId: string): boolean {
    const def = QUESTS.find((q) => q.id === questId);
    const prog = this.state.activeQuests[questId];
    if (!def || !prog) return false;
    return def.objectives.every(
      (obj) => (prog.counts[obj.id] || 0) >= obj.required
    );
  }

  public acceptQuest(questId: string): boolean {
    if (!this.isQuestAvailable(questId)) return false;
    const def = QUESTS.find((q) => q.id === questId)!;
    const counts: Record<string, number> = {};
    for (const obj of def.objectives) {
      if (
        obj.kind === 'visit' &&
        this.state.visitedRegions.includes(obj.target as RegionId)
      ) {
        counts[obj.id] = 1;
      } else if (
        obj.kind === 'craft' &&
        obj.target === 'sword' &&
        this.state.eq.sword
      ) {
        counts[obj.id] = 1;
      } else {
        counts[obj.id] = 0;
      }
    }
    this.state.activeQuests[questId] = { counts };
    if (!this.state.trackedQuestId || def.category === 'main') {
      this.state.trackedQuestId = questId;
    }
    const lang = this.state.settings?.language;
    const tq = tQuest(lang, def);
    this.say(tr(lang, `تم قبول المهمة: ${tq.title}`, `Quest Accepted: ${tq.title}`));
    this.save();
    this.notify();
    return true;
  }

  public completeQuest(questId: string, bypassClassTrialLock = false): boolean {
    const def = QUESTS.find((q) => q.id === questId);
    if (!def || !this.isQuestReadyToTurnIn(questId)) return false;

    if (
      def.isClassTrial &&
      !bypassClassTrialLock &&
      this.state.playerClass === 'adventurer'
    ) {
      this.onOpenClassTrial?.();
      return false;
    }

    delete this.state.activeQuests[questId];
    if (def.category === 'daily') {
      if (!this.state.dailyCompleted.includes(questId)) {
        this.state.dailyCompleted.push(questId);
      }
    } else if (!this.state.completedQuests.includes(questId)) {
      this.state.completedQuests.push(questId);
    }

    this.state.gold += def.reward.gold;
    if (def.reward.items) {
      for (const [k, v] of Object.entries(def.reward.items)) {
        if (v) {
          this.state.items[k as ItemId] =
            (this.state.items[k as ItemId] || 0) + v;
        }
      }
    }

    const levelMsgs = this.gainPlayerXp(def.reward.xp);
    if (this.state.trackedQuestId === questId) {
      const remaining = Object.keys(this.state.activeQuests);
      this.state.trackedQuestId = remaining[0] || null;
    }

    const lang = this.state.settings?.language;
    const tq = tQuest(lang, def);
    const summary = tr(
      lang,
      `أُنجزت "${tq.title}"! +${def.reward.gold} ذهبية${
        def.reward.xp ? ` · +${def.reward.xp} خبرة` : ''
      }`,
      `Completed "${tq.title}"! +${def.reward.gold}G${
        def.reward.xp ? ` · +${def.reward.xp} XP` : ''
      }`
    );
    this.say(levelMsgs.length ? `${summary} · ${levelMsgs[0]}` : summary);
    this.save();
    this.notify();
    return true;
  }

  public recordEvent(kind: ObjectiveKind, target: string, amount = 1): void {
    if (kind === 'visit') {
      const reg = target as RegionId;
      if (!this.state.visitedRegions.includes(reg)) {
        this.state.visitedRegions.push(reg);
      }
    }

    let changed = false;
    for (const [qId, prog] of Object.entries(this.state.activeQuests)) {
      const def = QUESTS.find((q) => q.id === qId);
      if (!def) continue;
      const wasReady = this.isQuestReadyToTurnIn(qId);

      for (const obj of def.objectives) {
        if (obj.kind !== kind) continue;
        if (obj.target !== 'any' && obj.target !== target) continue;
        const cur = prog.counts[obj.id] || 0;
        if (cur < obj.required) {
          prog.counts[obj.id] = Math.min(obj.required, cur + amount);
          changed = true;
        }
      }

      if (!wasReady && this.isQuestReadyToTurnIn(qId)) {
        const lang = this.state.settings?.language;
        const tq = tQuest(lang, def);
        const giverName = tNpc(lang, def.giverId).name;
        this.onQuestBurst?.(
          tr(
            lang,
            `اكتملت أهداف "${tq.title}" — عُد إلى ${giverName}`,
            `Objectives complete for "${tq.title}" — Return to ${giverName}`
          )
        );
      }
    }

    if (changed) {
      this.save();
      this.notify();
    }
  }

  public getNpcIndicator(npcId: NpcId): 'turnin' | 'available' | 'progress' | null {
    const related = QUESTS.filter((q) => q.giverId === npcId);
    if (
      related.some(
        (q) =>
          this.state.activeQuests[q.id] && this.isQuestReadyToTurnIn(q.id)
      )
    ) {
      return 'turnin';
    }
    if (related.some((q) => this.isQuestAvailable(q.id))) {
      return 'available';
    }
    if (related.some((q) => Boolean(this.state.activeQuests[q.id]))) {
      return 'progress';
    }
    return null;
  }

  public getQuestSummaryCounts(): {
    readyTurnInCount: number;
    availableQuestCount: number;
  } {
    let readyTurnInCount = 0;
    let availableQuestCount = 0;
    for (const q of QUESTS) {
      if (this.state.activeQuests[q.id] && this.isQuestReadyToTurnIn(q.id)) {
        readyTurnInCount++;
      } else if (this.isQuestAvailable(q.id)) {
        availableQuestCount++;
      }
    }
    return { readyTurnInCount, availableQuestCount };
  }

  public setTrackedQuest(questId: string | null): void {
    this.state.trackedQuestId = questId;
    this.save();
    this.notify();
  }

  public getTrackedQuestDef(): QuestDef | null {
    if (
      this.state.trackedQuestId &&
      this.state.activeQuests[this.state.trackedQuestId]
    ) {
      return QUESTS.find((q) => q.id === this.state.trackedQuestId) || null;
    }
    const firstId = Object.keys(this.state.activeQuests)[0];
    return firstId ? QUESTS.find((q) => q.id === firstId) || null : null;
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.state.settings = {
      ...this.state.settings,
      ...patch,
    };
    if (typeof document !== 'undefined') {
      const lang = this.state.settings.language;
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    }
    this.save();
    this.notify();
  }
}
