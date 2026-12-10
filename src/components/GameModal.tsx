import React, { useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Crown,
  Eye,
  Gamepad2,
  Globe,
  Info,
  Lock,
  LogOut,
  Package,
  ScrollText,
  Ship,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
  ICON,
  ITEMS,
  MAX_CRAFT_LEVEL,
  MAX_PLAYER_LEVEL,
  NPCS,
  PROFESSIONS,
  QUESTS,
  SELL,
  SKILLS,
  TIER_GEAR_SPECS,
  WEAPONS,
} from '../game/data';
import { getLevelOneClassStats } from '../game/derivedStats';
import {
  tClass,
  tItem,
  tNpc,
  tPassive,
  tProfession,
  tQuest,
  tr,
  tSkill,
  tWeapon,
} from '../game/i18n';
import { CLASSES as PLAYABLE_CLASSES } from '../gameplay/classes';
import type { IslandEngine } from '../game/IslandEngine';
import type { GameStore } from '../game/store';
import type {
  ClassId,
  CropId,
  GearSlot,
  HudSnapshot,
  ItemId,
  ModalView,
  ProfessionId,
  QuestCategory,
  QuestDef,
  WeaponId,
} from '../game/types';
import { LdoeInventoryView } from './LdoeInventoryView';
import {
  BOAT_REPAIR_COST,
  getIslandDescriptor,
  getIslandDisplayName,
} from '../world/islandRegistry';

interface GameModalProps {
  modal: ModalView;
  hud: HudSnapshot;
  store: GameStore;
  engine: IslandEngine | null;
  onClose: () => void;
  onOpenModal: (m: ModalView) => void;
  onExitToCharacters: () => void;
}

export const GameModal: React.FC<GameModalProps> = ({
  modal,
  hud,
  store,
  engine,
  onClose,
  onOpenModal,
  onExitToCharacters,
}) => {
  const [questTab, setQuestTab] = useState<QuestCategory | 'completed'>('main');
  const [skillsTab, setSkillsTab] = useState<'combat' | 'crafts'>('combat');
  const [craftTab, setCraftTab] = useState<'forge' | 'tiers'>('forge');
  const [selectedClass, setSelectedClass] = useState<
    Exclude<ClassId, 'adventurer'>
  >('knight');

  if (!modal) return null;

  const { save } = hud;
  const lang = save.settings?.language || 'ar';
  const isEn = lang === 'en';
  const ownedItems = (Object.keys(ITEMS) as ItemId[]).filter(
    (k) => (save.items[k] || 0) > 0
  );

  const renderCostLine = (cost: Partial<Record<ItemId, number>>) =>
    Object.entries(cost).map(([k, req], i, arr) => {
      const id = k as ItemId;
      const haveN = store.have(id);
      const ok = haveN >= (req || 0);
      return (
        <span key={id} className={ok ? 'text-white/80' : 'text-[#ff9a8a]'}>
          {tItem(lang, id)} {req} ({tr(lang, 'لديك', 'have')} {haveN})
          {i < arr.length - 1 ? ', ' : ''}
        </span>
      );
    });

  const renderRewardLine = (q: QuestDef) => {
    const parts: string[] = [];
    if (q.reward.xp) parts.push(`+${q.reward.xp} ${tr(lang, 'خبرة', 'XP')}`);
    if (q.reward.gold) parts.push(`+${q.reward.gold} ${tr(lang, 'ذهبية', 'Gold')}`);
    if (q.reward.items) {
      for (const [k, v] of Object.entries(q.reward.items)) {
        if (v) parts.push(`+${v} ${tItem(lang, k as ItemId)}`);
      }
    }
    return parts.join(' · ');
  };

  let title = '';
  let wideModal = false;

  if (modal.view === 'bag') {
    title = tr(lang, 'الحقيبة والشخصية', 'Backpack & Character');
    wideModal = true;
  } else if (modal.view === 'chest') title = tr(lang, 'صندوق التخزين', 'Storage Chest');
  else if (modal.view === 'craft') title = tr(lang, 'طاولة التصنيع', 'Crafting Bench');
  else if (modal.view === 'cook') title = tr(lang, 'فرن الطبخ', 'Cooking Stove');
  else if (modal.view === 'shop') title = tr(lang, 'كشك السوق', 'Market Stall');
  else if (modal.view === 'seed') title = tr(lang, 'ماذا تزرع؟', 'Plant Seeds');
  else if (modal.view === 'quests') title = tr(lang, 'سجل المهام', 'Quest Log');
  else if (modal.view === 'skills')
    title = tr(lang, 'المهارات ونقاط التطوير', 'Skills & Professions');
  else if (modal.view === 'settings')
    title = tr(lang, 'الإعدادات', 'Settings');
  else if (modal.view === 'classSelect') {
    title = tr(lang, 'اختر فئتك', 'Choose Your Class');
    wideModal = true;
  } else if (modal.view === 'weaponPicker') {
    title = tr(lang, 'اختيار سلاح البداية', 'Choose Starter Weapon');
    wideModal = true;
  } else if (modal.view === 'npc') title = tNpc(lang, modal.arg).name;
  else if (modal.view === 'boat') {
    title = !save.boatRepaired
      ? tr(lang, 'إصلاح قارب السفر', 'Repair Travel Boat')
      : tr(lang, 'ميناء السفر البحري', 'Travel Harbor');
  } else if (modal.view === 'classTrial') {
    title = tr(lang, 'اختبار الفئة الكبرى — اختر مصيرك', 'Class Trial — Choose Your Destiny');
    wideModal = true;
  }

  const classDef =
    save.playerClass !== 'adventurer' ? tClass(lang, save.playerClass) : null;
  const weaponDef = tWeapon(lang, save.weaponType || 'sword');
  const resourceLabel =
    hud.resourceKind === 'mana' ? tr(lang, 'مانا', 'Mana') : tr(lang, 'هالة', 'Aura');
  // The entry class pick is permanent, so the modal cannot be dismissed.
  const lockedModal = modal.view === 'classSelect';

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !lockedModal) onClose();
      }}
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/75 sm:items-center sm:p-4"
    >
      <div
        className={`flex max-h-[84vh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/15 bg-[#13202a] text-[#f2f6f4] shadow-2xl sm:rounded-2xl ${
          wideModal ? 'max-w-3xl' : 'max-w-[490px]'
        }`}
      >
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/12 bg-[#0e1820]/80 px-4 py-3">
          <h2 className="text-base font-bold text-[#ffd45e]">{title}</h2>
          {!lockedModal && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
              aria-label={tr(lang, 'إغلاق', 'Close')}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </header>

        {/* Body */}
        <div className="avallon-scroll overflow-y-auto px-4 py-3.5 text-sm">
          {/* BAG (Last Day on Earth: Survival style Equipment + 5x4 Grid + Inspector) */}
          {modal.view === 'bag' && (
            <LdoeInventoryView
              hud={hud}
              store={store}
              engine={engine}
              onOpenModal={onOpenModal}
            />
          )}

          {/* CHEST */}
          {modal.view === 'chest' && save.currentIsland !== 1 && (
            <div className="space-y-4 py-2">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#e8b04a]/45 bg-[#241b0d]/80 p-3.5 text-xs leading-relaxed text-white/90">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffd45e]" />
                <span>
                  {tr(
                    lang,
                    'صندوق التخزين والمزرعة ثابتان في الجزيرة الأولى فقط. أثناء وجودك في الجزيرة الثانية يمكنك استخدام حقيبتك فقط.',
                    'Your Storage Chest and Farm remain anchored on Island 1 only. While on Island 2, only your Bag is available.'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenModal({ view: 'bag' })}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e8b04a] py-2.5 text-xs font-extrabold text-[#141008]"
              >
                <Package className="h-4 w-4" />
                <span>{tr(lang, 'فتح الحقيبة', 'Open Backpack')}</span>
              </button>
            </div>
          )}

          {modal.view === 'chest' && save.currentIsland === 1 && (
            <div className="space-y-4">
              <p className="text-xs text-white/75">
                {tr(lang, 'الخانات المستخدمة:', 'Used Slots:')}{' '}
                <strong className="text-[#ffd45e] tabular-nums">
                  {save.chest.filter(Boolean).length}/{save.cap}
                </strong>{' '}
                {tr(lang, '(التكديس حتى 99)', '(Stack up to 99)')}
              </p>

              <div className="grid grid-cols-5 gap-1.5">
                {save.chest.map((s, j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => s && store.withdraw(j)}
                    title={s ? tItem(lang, s.id) : ''}
                    className="relative flex aspect-square flex-col items-center justify-center rounded-lg border border-white/15 bg-black/30 p-1 text-center transition hover:border-[#e8b04a]"
                  >
                    {s && (
                      <>
                        <span className="text-lg leading-none">
                          {ICON[s.id]}
                        </span>
                        <small className="mt-1 truncate max-w-full text-[9px] text-white/85">
                          {tItem(lang, s.id)}
                        </small>
                        <b className="absolute top-0.5 left-1 text-[10px] text-[#e8b04a] tabular-nums">
                          {s.n}
                        </b>
                      </>
                    )}
                  </button>
                ))}
              </div>

              {save.cap < 80 ? (
                <button
                  type="button"
                  disabled={save.gold < CHEST_COST[(save.cap - 20) / 10]}
                  onClick={() => store.expandChest()}
                  className="w-full rounded-xl border border-[#e8b04a] bg-[#e8b04a]/15 py-2 text-xs font-bold text-white transition hover:bg-[#e8b04a]/30 disabled:opacity-40"
                >
                  {tr(
                    lang,
                    `توسيع +10 خانات (${CHEST_COST[(save.cap - 20) / 10]} ذهبية)`,
                    `Expand +10 Slots (${CHEST_COST[(save.cap - 20) / 10]} Gold)`
                  )}
                </button>
              ) : (
                <p className="text-center text-xs text-[#7fd08a]">
                  {tr(lang, 'وصل الصندوق إلى أقصى سعة', 'Chest reached maximum capacity')}
                </p>
              )}

              <div>
                <h3 className="mb-2 text-xs font-bold text-white/85">
                  {tr(lang, 'حقيبتك (اضغط للتخزين)', 'Your Bag (Click to Store)')}
                </h3>
                {ownedItems.length === 0 ? (
                  <p className="text-xs text-white/50">{tr(lang, 'الحقيبة فارغة', 'Bag is empty')}</p>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {ownedItems.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => store.deposit(k)}
                        className="relative flex aspect-square flex-col items-center justify-center rounded-lg border border-white/15 bg-black/30 p-1 transition hover:border-[#7fd08a]"
                      >
                        <span className="text-lg leading-none">{ICON[k]}</span>
                        <small className="mt-1 truncate max-w-full text-[9px] text-white/85">
                          {tItem(lang, k)}
                        </small>
                        <b className="absolute top-0.5 left-1 text-[10px] text-[#e8b04a] tabular-nums">
                          {save.items[k]}
                        </b>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CRAFT & TIER INFO */}
          {modal.view === 'craft' && (() => {
            const gear = save.gear || {
              weaponTier: 0,
              helmetTier: 0,
              armorTier: 0,
              bootsTier: 0,
              line: 'physical' as const,
            };
            const craftLvl = save.crafts?.crafting?.level || 1;
            const setBonus = store.getSetBonus();
            const slotList: {
              slot: GearSlot;
              curTier: number;
              nameAr: string;
              nameEn: string;
              statFn: (s: (typeof TIER_GEAR_SPECS)[number]) => string;
            }[] = [
              {
                slot: 'weapon',
                curTier: gear.weaponTier,
                nameAr: 'السلاح',
                nameEn: 'Weapon',
                statFn: (s) => `+${s.weaponAtk} ATK`,
              },
              {
                slot: 'helmet',
                curTier: gear.helmetTier,
                nameAr: 'الخوذة',
                nameEn: 'Helmet',
                statFn: (s) => `+${s.helmetHp} HP · +${s.helmetDef} DEF`,
              },
              {
                slot: 'armor',
                curTier: gear.armorTier,
                nameAr: 'الدرع',
                nameEn: 'Armor',
                statFn: (s) => `+${s.armorHp} HP · +${s.armorDef} DEF`,
              },
              {
                slot: 'boots',
                curTier: gear.bootsTier,
                nameAr: 'الحذاء',
                nameEn: 'Boots',
                statFn: (s) => `+${Math.round(s.bootsSpd * 100)}% SPD · +${s.bootsDef} DEF`,
              },
            ];

            return (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCraftTab('forge')}
                    className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                      craftTab === 'forge'
                        ? 'border-[#e8b04a] bg-[#e8b04a]/20 text-[#ffd45e]'
                        : 'border-white/10 bg-black/25 text-white/70 hover:text-white'
                    }`}
                  >
                    ⚒️ {tr(lang, 'تصنيع العتاد', 'Forge Gear')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCraftTab('tiers')}
                    className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                      craftTab === 'tiers'
                        ? 'border-[#56ccf2] bg-[#56ccf2]/20 text-[#8ce0ff]'
                        : 'border-white/10 bg-black/25 text-white/70 hover:text-white'
                    }`}
                  >
                    📖 {tr(lang, 'دليل الطبقات (1–5)', 'Tier Info (1–5)')}
                  </button>
                </div>

                {craftTab === 'tiers' ? (
                  <div className="space-y-2.5">
                    <div className="rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs text-white/75">
                      {tr(
                        lang,
                        'مكافأة المجموعة: الجسدية (2 قطع +10% صحة · 3 قطع +10% هجوم) | السحرية (2 قطع +10% ضرر · 3 قطع -10% تبريد).',
                        'Set Bonus: Physical (2pc +10% HP · 3pc +10% ATK) | Magic (2pc +10% DMG · 3pc -10% CDR).'
                      )}
                    </div>
                    {TIER_GEAR_SPECS.map((sp) => (
                      <div
                        key={sp.tier}
                        className="rounded-xl border border-white/10 bg-white/[0.04] p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-xs" style={{ color: sp.colorHex }}>
                            {tr(lang, sp.nameAr, sp.nameEn)}
                          </strong>
                          <span className="rounded bg-black/40 px-2 py-0.5 text-[10px] font-bold text-white/80 tabular-nums">
                            {tr(lang, `حرفة Lv ${sp.minCraftLevel}+`, `Craft Lv ${sp.minCraftLevel}+`)}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/65">
                          {tr(lang, 'المواد:', 'Materials:')}{' '}
                          {tr(lang, sp.materialsAr, sp.materialsEn)}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] text-white/85 tabular-nums">
                          <span>⚔️ {tr(lang, 'السلاح', 'Weapon')}: +{sp.weaponAtk} ATK</span>
                          <span>🪖 {tr(lang, 'الخوذة', 'Helmet')}: +{sp.helmetHp} HP / +{sp.helmetDef} DEF</span>
                          <span>🛡️ {tr(lang, 'الدرع', 'Armor')}: +{sp.armorHp} HP / +{sp.armorDef} DEF</span>
                          <span>🥾 {tr(lang, 'الحذاء', 'Boots')}: +{Math.round(sp.bootsSpd * 100)}% SPD / +{sp.bootsDef} DEF</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs">
                      <span>
                        {tr(lang, 'مستوى الصناعة:', 'Crafting Lv:')}{' '}
                        <strong className="text-[#ffd45e] tabular-nums">{craftLvl}/50</strong>
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => store.setGearLine('physical')}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            gear.line === 'physical'
                              ? 'bg-[#e8b04a] text-[#141008]'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {tr(lang, 'مسار جسدي', 'Physical')}
                        </button>
                        <button
                          type="button"
                          onClick={() => store.setGearLine('magic')}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            gear.line === 'magic'
                              ? 'bg-[#43b9f5] text-[#071c26]'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {tr(lang, 'مسار سحري', 'Magic')}
                        </button>
                      </div>
                    </div>

                    {save.currentIsland === 2 && (
                      <div className="flex items-start gap-2 rounded-lg border border-[#e8b04a]/40 bg-[#241b0d]/70 px-3 py-2 text-[11px] text-[#ffd45e]">
                        <Package className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          {tr(
                            lang,
                            'في الجزيرة الثانية تُسحب مواد التصنيع من حقيبتك فقط (الصندوق يبقى في الجزيرة الأولى).',
                            'On Island 2, crafting uses Bag items only (your Chest stays on Island 1).'
                          )}
                        </span>
                      </div>
                    )}

                    {setBonus.activeTier > 0 && (
                      <div className="rounded-lg border border-[#45e696]/40 bg-[#102920]/70 px-3 py-1.5 text-[11px] font-bold text-[#45e696]">
                        {tr(lang, 'مكافأة المجموعة النشطة:', 'Active Set Bonus:')} T{setBonus.activeTier} ({setBonus.count}/3)
                      </div>
                    )}

                    <div className="divide-y divide-white/10">
                      {slotList.map((item) => {
                        const nextTier = item.curTier + 1;
                        const nextSpec =
                          nextTier <= 5 ? TIER_GEAR_SPECS[nextTier - 1] : null;
                        const recipe = nextSpec
                          ? getTierCraftCost(item.slot, nextTier)
                          : null;
                        const hasCraftLvl = nextSpec
                          ? craftLvl >= nextSpec.minCraftLevel
                          : false;
                        const canAfford =
                          nextSpec &&
                          recipe &&
                          hasCraftLvl &&
                          save.gold >= recipe.gold &&
                          Object.entries(recipe.cost).every(
                            ([k, n]) => store.have(k as ItemId) >= (n || 0)
                          );

                        return (
                          <div
                            key={item.slot}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <strong className="block text-sm">
                                {tr(lang, item.nameAr, item.nameEn)}{' '}
                                <span className="text-xs text-[#ffd45e]">
                                  {item.curTier > 0
                                    ? `(T${item.curTier})`
                                    : tr(lang, '(غير مصنوع)', '(None)')}
                                </span>
                              </strong>
                              {nextSpec && recipe ? (
                                <small className="block text-xs text-white/80">
                                  T{nextTier}: {item.statFn(nextSpec)} · {recipe.gold}{' '}
                                  {tr(lang, 'ذ', 'G')} · {renderCostLine(recipe.cost)}
                                  {!hasCraftLvl && (
                                    <span className="text-[#ff9a8a]">
                                      {' '}
                                      · {tr(lang, `يتطلب صناعة ${nextSpec.minCraftLevel}`, `Req Craft Lv ${nextSpec.minCraftLevel}`)}
                                    </span>
                                  )}
                                </small>
                              ) : (
                                <small className="text-xs text-[#45e696]">
                                  {tr(lang, 'وصل للطبقة الأسطورية القصوى T5!', 'Max Tier T5 Reached!')}
                                </small>
                              )}
                            </div>
                            {nextSpec && (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => store.craftTierGear(item.slot, nextTier)}
                                className="shrink-0 rounded-lg border border-[#e8b04a] bg-[#e8b04a]/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#e8b04a]/30 disabled:opacity-40"
                              >
                                {tr(lang, "ترقية T" + nextTier, "Forge T" + nextTier)}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* COOK */}
          {modal.view === 'cook' && (
            <div className="space-y-2">
              <p className="text-xs text-white/75">
                {save.currentIsland === 2
                  ? tr(
                      lang,
                      'في الجزيرة الثانية تُسحب المكونات من حقيبتك فقط (الصندوق يبقى في الجزيرة الأولى).',
                      'On Island 2, cooking uses Bag items only (your Chest stays on Island 1).'
                    )
                  : tr(
                      lang,
                      'تسحب المكونات من الحقيبة ثم من الصندوق تلقائياً.',
                      'Ingredients are pulled from your bag and chest automatically.'
                    )}
              </p>
              <div className="divide-y divide-white/10">
                {COOK.map((r, i) => {
                  const can = Object.entries(r.cost).every(
                    ([k, n]) => store.have(k as ItemId) >= (n || 0)
                  );
                  const cookFx =
                    r.out === 'roast'
                      ? tr(lang, 'أقصى صحة +10% لمدة 15 دقيقة', '+10% Max HP for 15 min')
                      : r.out === 'bread'
                      ? tr(lang, 'يستعيد 25 صحة', 'Restores 25 HP')
                      : r.out === 'salad'
                      ? tr(lang, 'يستعيد 35 صحة', 'Restores 35 HP')
                      : r.out === 'soup'
                      ? tr(lang, 'يستعيد 40 صحة', 'Restores 40 HP')
                      : r.out === 'potion'
                      ? tr(lang, 'يستعيد 50 صحة', 'Restores 50 HP')
                      : tr(lang, 'يستعيد 45 مانا', 'Restores 45 Mana');
                  return (
                    <div
                      key={r.out}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <strong className="block text-sm">
                          {ICON[r.out]} {tItem(lang, r.out)}
                        </strong>
                        <small className="text-xs text-white/80">
                          {cookFx} · {renderCostLine(r.cost)}
                        </small>
                      </div>
                      <button
                        type="button"
                        disabled={!can}
                        onClick={() => store.cookItem(i)}
                        className="shrink-0 rounded-lg border border-[#e8b04a] bg-[#e8b04a]/15 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#e8b04a]/30 disabled:opacity-40"
                      >
                        {tr(lang, 'اطبخ', 'Cook')}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SHOP */}
          {modal.view === 'shop' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-black/25 px-3 py-2 text-xs">
                {tr(lang, 'ذهبك الحالي:', 'Your Gold:')}{' '}
                <strong className="text-[#ffd45e] tabular-nums">
                  {save.gold} {tr(lang, 'ذهبية', 'Gold')}
                </strong>
              </div>

              <div>
                <h3 className="mb-1 text-xs font-bold text-[#7fd08a]">
                  {tr(lang, 'شراء البذور', 'Buy Seeds')}
                </h3>
                <div className="divide-y divide-white/10">
                  {(Object.keys(CROPS) as CropId[]).map((cropId) => {
                    const c = CROPS[cropId];
                    const seedKey = (`s_${cropId}`) as ItemId;
                    const locked = save.level < c.level;
                    const cantAfford = save.gold < c.seed * 5;
                    return (
                      <div
                        key={cropId}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div>
                          <strong className="block text-sm">
                            {ICON[cropId]} {tItem(lang, seedKey)}
                          </strong>
                          <small className="text-xs text-white/75">
                            {locked
                              ? tr(lang, `تحتاج مستوى زراعة ${c.level}`, `Requires Farming Lv ${c.level}`)
                              : tr(
                                  lang,
                                  `${c.seed} ذهبية للبذرة · لديك ${save.items[seedKey]}`,
                                  `${c.seed}G each · You have ${save.items[seedKey]}`
                                )}
                          </small>
                        </div>
                        <button
                          type="button"
                          disabled={locked || cantAfford}
                          onClick={() => store.buySeeds(cropId)}
                          className="shrink-0 rounded-lg border border-[#e8b04a] bg-[#e8b04a]/15 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                        >
                          {tr(lang, `5 بذور (${c.seed * 5})`, `5 Seeds (${c.seed * 5}G)`)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-1 text-xs font-bold text-[#ffd45e]">
                  {tr(lang, 'بيع المحاصيل والموارد', 'Sell Crops & Resources')}
                </h3>
                {ownedItems.filter((k) => SELL[k]).length === 0 ? (
                  <p className="text-xs text-white/55">
                    {tr(lang, 'لا يوجد ما تبيعه حالياً', 'Nothing to sell right now')}
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {ownedItems
                      .filter((k) => SELL[k])
                      .map((k) => {
                        const total = save.items[k] * (SELL[k] || 0);
                        return (
                          <div
                            key={k}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div>
                              <strong className="block text-sm">
                                {ICON[k]} {tItem(lang, k)}
                              </strong>
                              <small className="text-xs text-white/75 tabular-nums">
                                {tr(
                                  lang,
                                  `لديك ${save.items[k]} · ${SELL[k]} ذهبية للواحدة`,
                                  `Have ${save.items[k]} · ${SELL[k]}G each`
                                )}
                              </small>
                            </div>
                            <button
                              type="button"
                              onClick={() => store.sellAll(k)}
                              className="shrink-0 rounded-lg border border-[#e8b04a] bg-[#e8b04a]/15 px-3 py-1.5 text-xs font-bold text-white"
                            >
                              {tr(lang, `بع الكل (${total})`, `Sell All (${total}G)`)}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SEED PICKER */}
          {modal.view === 'seed' && (
            <div className="space-y-3">
              <div className="divide-y divide-white/10">
                {(Object.keys(CROPS) as CropId[]).map((cropId) => {
                  const c = CROPS[cropId];
                  const seedKey = (`s_${cropId}`) as ItemId;
                  const count = save.items[seedKey] || 0;
                  const locked = save.level < c.level;
                  return (
                    <div key={cropId} className="py-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <strong className="block text-sm">
                            {ICON[cropId]} {tItem(lang, cropId)}
                          </strong>
                          <small className="text-xs text-white/75">
                            {locked
                              ? tr(lang, `تحتاج مستوى زراعة ${c.level}`, `Requires Farming Lv ${c.level}`)
                              : tr(
                                  lang,
                                  `ينمو في ${c.min} دقائق · لديك ${count} بذور`,
                                  `Grows in ${c.min} min · ${count} seeds`
                                )}
                          </small>
                        </div>
                        <button
                          type="button"
                          disabled={locked || count <= 0}
                          onClick={() => {
                            store.plantPlot(modal.arg, cropId);
                            onClose();
                          }}
                          className="shrink-0 rounded-lg border border-[#7fd08a] bg-[#7fd08a]/15 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                        >
                          {tr(lang, 'ازرع', 'Plant')}
                        </button>
                      </div>
                      {!locked && count > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            store.plantAllEmpty(cropId);
                            onClose();
                          }}
                          className="w-full rounded-lg border border-[#e8b04a]/60 bg-[#e8b04a]/10 py-1.5 text-xs font-semibold text-[#ffd45e]"
                        >
                          {tr(
                            lang,
                            `ازرع ${tItem(lang, cropId)} في كل الأحواض الفارغة`,
                            `Plant ${tItem(lang, cropId)} in all empty plots`
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="text-xs text-white/65">
                {tr(
                  lang,
                  'البذور تُشترى من كشك السوق قرب بوابة المزرعة.',
                  'Seeds can be bought at the Market Stall near the farm gate.'
                )}
              </p>
            </div>
          )}

          {/* QUEST LOG */}
          {modal.view === 'quests' && (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-black/30 p-1 text-xs font-bold">
                {(
                  [
                    ['main', tr(lang, 'رئيسية', 'Main')],
                    ['side', tr(lang, 'جانبية', 'Side')],
                    ['daily', tr(lang, 'يومية', 'Daily')],
                    ['completed', tr(lang, 'مكتملة', 'Done')],
                  ] as const
                ).map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    onClick={() => setQuestTab(tabId)}
                    className={`rounded-lg py-1.5 transition ${
                      questTab === tabId
                        ? 'bg-[#e8b04a] text-[#141008]'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {(() => {
                const list = QUESTS.filter((q) => {
                  const done = store.isQuestCompleted(q.id);
                  if (questTab === 'completed') return done;
                  return q.category === questTab && !done;
                });

                if (list.length === 0) {
                  return (
                    <p className="py-8 text-center text-xs text-white/55">
                      {tr(lang, 'لا توجد مهام في هذا القسم حالياً', 'No quests in this category')}
                    </p>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {list.map((rawQ) => {
                      const q = tQuest(lang, rawQ);
                      const active = save.activeQuests[q.id];
                      const ready = store.isQuestReadyToTurnIn(q.id);
                      const available = store.isQuestAvailable(q.id);
                      const completed = store.isQuestCompleted(q.id);
                      const tracked = save.trackedQuestId === q.id;
                      const giver = tNpc(lang, q.giverId);
                      const lockedByLevel =
                        !active &&
                        !completed &&
                        q.minLevel &&
                        save.playerLevel < q.minLevel;

                      return (
                        <div
                          key={q.id}
                          className={`rounded-xl border p-3 space-y-2 ${
                            ready
                              ? 'border-[#45e696]/70 bg-[#102920]/70'
                              : active
                              ? 'border-[#e8b04a]/60 bg-black/25'
                              : 'border-white/10 bg-black/20'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-bold text-white flex items-center gap-1.5">
                                <ScrollText className="h-3.5 w-3.5 text-[#ffd45e]" />
                                <span>{q.title}</span>
                              </h3>
                              <p className="mt-0.5 text-[11px] text-white/65">
                                {tr(lang, 'صاحب المهمة', 'Quest Giver')}: {giver.name}
                                {q.minLevel ? ` · ${tr(lang, `يتطلب مستوى ${q.minLevel}`, `Requires Lv ${q.minLevel}`)}` : ''}
                              </p>
                            </div>
                            {ready && (
                              <span className="rounded bg-[#45e696]/20 px-2 py-0.5 text-[10px] font-bold text-[#45e696]">
                                {tr(lang, 'جاهزة للتسليم', 'Ready')}
                              </span>
                            )}
                            {completed && (
                              <CheckCircle2 className="h-4 w-4 text-[#7fd08a]" />
                            )}
                          </div>

                          <p className="text-xs text-white/80 leading-relaxed">
                            {q.description}
                          </p>

                          <div className="space-y-1 rounded-lg bg-black/25 p-2 text-xs">
                            {q.objectives.map((obj) => {
                              const cur = completed
                                ? obj.required
                                : active?.counts[obj.id] || 0;
                              const done = cur >= obj.required;
                              return (
                                <div
                                  key={obj.id}
                                  className={`flex justify-between ${
                                    done ? 'text-[#7fd08a]' : 'text-white/85'
                                  }`}
                                >
                                  <span>• {obj.label}</span>
                                  <span className="font-bold tabular-nums">
                                    {cur}/{obj.required}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                            <span className="text-[#ffd45e]">
                              {tr(lang, 'المكافأة', 'Reward')}: {renderRewardLine(q)}
                            </span>

                            {active && !completed && (
                              <button
                                type="button"
                                onClick={() =>
                                  store.setTrackedQuest(tracked ? null : q.id)
                                }
                                className={`rounded-lg border px-2.5 py-1 font-bold ${
                                  tracked
                                    ? 'border-[#ffd45e] bg-[#ffd45e] text-[#141008]'
                                    : 'border-white/25 text-white/80'
                                }`}
                              >
                                {tracked ? tr(lang, 'متتبعة', 'Tracked') : tr(lang, 'تتبّع', 'Track')}
                              </button>
                            )}

                            {!active && !completed && (
                              <span className="text-[11px] text-white/60">
                                {lockedByLevel
                                  ? tr(lang, `تُفتح عند المستوى ${q.minLevel}`, `Unlocks at Lv ${q.minLevel}`)
                                  : available
                                  ? tr(lang, `تحدّث مع ${giver.name}`, `Talk to ${giver.name}`)
                                  : tr(lang, 'أكمل المهمة السابقة', 'Complete previous quest')}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* CLASS SELECT (GAME ENTRY — PERMANENT) */}
          {modal.view === 'classSelect' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#ffd45e]/35 bg-black/25 p-3 text-xs leading-relaxed text-white/85">
                {tr(
                  lang,
                  'اختر فئة هذه الشخصية قبل بدء المغامرة. لكل شخصية تقدمها وحفظها المستقل، وتحدد الفئة المظهر والسلاح والمهارات.',
                  'Choose this character’s class before the adventure. Each character has independent progress and a separate save; class sets the model, weapon, and skills.'
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {PLAYABLE_CLASSES.map((meta) => {
                  const cls = tClass(lang, meta.id);
                  const passive = tPassive(lang, meta.id);
                  const gameClass =
                    CLASSES.find((entry) => entry.id === meta.id) || CLASSES[0];
                  const stats = getLevelOneClassStats(
                    gameClass,
                    WEAPONS[gameClass.preferredWeapon],
                    TIER_GEAR_SPECS
                  );
                  const description =
                    lang === 'en' ? cls.identity : meta.description;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      onClick={() => {
                        if (store.chooseStartingClass(meta.id)) {
                          engine?.refreshClassAccent();
                          onClose();
                        }
                      }}
                      className="group flex flex-col items-start rounded-xl border border-white/15 bg-black/30 p-3.5 text-start transition hover:-translate-y-0.5 hover:border-white/40 hover:bg-black/45"
                      style={{ boxShadow: `inset 0 -2px 0 0 ${meta.accent}55` }}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-base font-extrabold text-white">
                          <span className="text-2xl">{meta.icon}</span>
                          <span style={{ color: meta.accent }}>{cls.name}</span>
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            meta.resource === 'mana'
                              ? 'bg-[#43b9f5]/20 text-[#43b9f5]'
                              : 'bg-[#ffb340]/20 text-[#ffb340]'
                          }`}
                        >
                          {cls.resourceLabel}
                        </span>
                      </div>

                      <p className="mt-2 text-xs font-semibold text-white/85">
                        {lang === 'en' ? cls.identity : meta.tagline}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-white/65">
                        {description}
                      </p>

                      <div className="mt-2.5 w-full space-y-1 border-t border-white/10 pt-2 text-[11px]">
                        <div className="flex items-center gap-1 text-[#ffd45e]">
                          <Swords className="h-3 w-3 shrink-0" />
                          <span>{cls.weaponName}</span>
                        </div>
                        <div className="text-white/80 tabular-nums">
                          {stats.maxHp} {tr(lang, 'صحة', 'HP')} ·{' '}
                          {stats.basicAttackBaseDamage + stats.attackBonus}{' '}
                          {tr(lang, 'هجوم', 'ATK')} · {stats.defense}{' '}
                          {tr(lang, 'دفاع', 'DEF')}
                          {cls.speedBonus > 0
                            ? ` · +${Math.round(cls.speedBonus * 100)}% ${tr(lang, 'سرعة', 'SPD')}`
                            : ''}
                        </div>
                        <div className="text-white/60">
                          {tr(lang, 'النهائية', 'Ultimate')}: {cls.ultimateName}
                        </div>
                        <div className="text-[10px] text-[#7fd08a]">
                          {passive.icon} {tr(lang, 'السلبية', 'Passive')}: {passive.name} — {passive.shortDesc}
                        </div>
                      </div>

                      <div
                        className="mt-3 w-full rounded-lg py-1.5 text-center text-xs font-extrabold text-[#141008]"
                        style={{ background: meta.accent }}
                      >
                        {tr(lang, `اختيار ${cls.name}`, `Choose ${cls.name}`)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* WEAPON PICKER (ADVENTURER PRE-LV20 FREE SWITCH) */}
          {modal.view === 'weaponPicker' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#ffd45e]/35 bg-black/25 p-3 text-xs leading-relaxed text-white/85">
                {tr(
                  lang,
                  'اختر سلاح البداية لمغامرتك! يحدد السلاح هجومك الأساسي وموردك (الهالة أو المانا) ومهاراتك الثلاث. يمكنك التبديل مجاناً في أي وقت قبل التخصص عند المستوى 20 مع استعادة نقاط مهاراتك.',
                  'Choose your starter weapon! It determines your basic attack, resource (Aura or Mana), and 3 starter skills. You can switch freely anytime before Lv 20 Class Advancement.'
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {(['sword', 'bow', 'staff'] as WeaponId[]).map((wId) => {
                  const w = tWeapon(lang, wId);
                  const isCurrent = save.weaponType === wId && save.weaponChosen;
                  return (
                    <button
                      key={wId}
                      type="button"
                      onClick={() => {
                        store.chooseWeapon(wId);
                        onClose();
                      }}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-start transition hover:border-[#ffd45e] ${
                        isCurrent
                          ? 'border-[#ffd45e] bg-[#241c10]'
                          : 'border-white/15 bg-black/30 hover:bg-black/45'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-base font-extrabold text-white">
                          {w.icon} {w.name}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            w.resource === 'mana'
                              ? 'bg-[#43b9f5]/20 text-[#43b9f5]'
                              : 'bg-[#ffb340]/20 text-[#ffb340]'
                          }`}
                        >
                          {w.resourceLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-white/80 leading-snug">
                        {w.desc}
                      </p>
                      <div className="mt-2 w-full rounded-lg bg-black/30 p-2 text-[11px] text-white/75">
                        <div className="font-bold text-[#ffd45e]">
                          {tr(lang, 'الأساسي', 'Basic')}: {w.basicName}
                        </div>
                        <div>{w.basicDesc}</div>
                      </div>
                      <div className="mt-2.5 flex w-full flex-wrap gap-1">
                        {w.starterSkills.map((skId) => {
                          const sk = tSkill(lang, skId);
                          return (
                            <span
                              key={skId}
                              className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/90"
                            >
                              {sk.icon} {sk.name}
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-3 w-full rounded-lg bg-[#e8b04a] py-1.5 text-center text-xs font-extrabold text-[#141008]">
                        {isCurrent
                          ? tr(lang, 'السلاح الحالي (إعادة تعيين)', 'Equipped (Reset)')
                          : tr(lang, `اختيار ${w.name}`, `Choose ${w.name}`)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SKILLS & 4TH ULTIMATE SLOT + CRAFTS */}
          {modal.view === 'skills' && (
            <div className="space-y-4">
              {/* Sub-tabs: Combat Skills vs Crafts (1-50) */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSkillsTab('combat')}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                    skillsTab === 'combat'
                      ? 'border-[#e8b04a] bg-[#e8b04a]/20 text-[#ffd45e]'
                      : 'border-white/10 bg-black/25 text-white/70 hover:text-white'
                  }`}
                >
                  ⚔️ {tr(lang, 'مهارات القتال', 'Combat Skills')}
                </button>
                <button
                  type="button"
                  onClick={() => setSkillsTab('crafts')}
                  className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${
                    skillsTab === 'crafts'
                      ? 'border-[#63cf77] bg-[#63cf77]/20 text-[#8ef0a0]'
                      : 'border-white/10 bg-black/25 text-white/70 hover:text-white'
                  }`}
                >
                  ⚒️ {tr(lang, 'الحرف وطبقات الموارد (1–50)', 'Professions & Tiers (1–50)')}
                </button>
              </div>

              {skillsTab === 'crafts' ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white/75">
                    {tr(
                      lang,
                      `كل 10 مستويات في أي حرفة تفتح طبقة موارد أعلى وتزيد فرصة الحصاد المضاعف حتى المستوى ${MAX_CRAFT_LEVEL}.`,
                      `Every 10 profession levels unlock a higher resource tier and increase bonus yield chance up to Lv ${MAX_CRAFT_LEVEL}.`
                    )}
                    <div className="mt-2 flex items-start gap-1.5 border-t border-white/10 pt-2 text-[11px] font-bold text-[#ffd45e]">
                      <span>🔒</span>
                      <span>
                        {tr(
                          lang,
                          'الطبقات 3-5 (الأرز، الخشب المحترق، خشب Avallon) تُفتح في الجزيرة الثانية.',
                          'Tiers 3-5 (Cedar, Charred Wood, Avallon Wood) unlock on Island 2.'
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(Object.keys(PROFESSIONS) as ProfessionId[]).map((pid) => {
                      const prof = tProfession(lang, pid);
                      const st =
                        pid === 'farming'
                          ? { level: save.level, xp: save.xp }
                          : save.crafts[pid] || { level: 1, xp: 0 };
                      const need =
                        pid === 'farming'
                          ? farmXpNeeded(st.level)
                          : craftXpNeeded(st.level);
                      const pct =
                        st.level >= MAX_CRAFT_LEVEL
                          ? 100
                          : Math.min(100, Math.round((st.xp / Math.max(1, need)) * 100));
                      const tierInfo = getResourceTierForLevel(st.level);
                      const tierName = prof.tiers[tierInfo.tier - 1];
                      const island2Tier =
                        tierInfo.tier >= 3 &&
                        pid !== 'farming' &&
                        pid !== 'crafting' &&
                        pid !== 'cooking';

                      return (
                        <div
                          key={pid}
                          className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xl">{prof.icon}</span>
                              <div>
                                <div className="text-sm font-bold text-white">
                                  {prof.name}
                                </div>
                                <div className="text-[10px] text-white/55">
                                  {tr(lang, `حرفة ${prof.category}`, prof.category)}
                                </div>
                              </div>
                            </div>
                            <span
                              className="rounded-lg border px-2 py-0.5 text-xs font-extrabold tabular-nums"
                              style={{
                                borderColor: tierInfo.colorHex,
                                color: tierInfo.colorHex,
                              }}
                            >
                              Lv {st.level}/{MAX_CRAFT_LEVEL}
                            </span>
                          </div>

                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/50">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: tierInfo.colorHex,
                              }}
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-white/65 tabular-nums">
                            <span>
                              {st.level >= MAX_CRAFT_LEVEL
                                ? tr(lang, 'الحد الأقصى', 'MAX')
                                : `${st.xp} / ${need} XP`}
                            </span>
                            <span>
                              {tr(lang, 'طبقة', 'Tier')} {tierInfo.tier}:{' '}
                              <strong className="text-white/90">{tierName}</strong>
                            </span>
                          </div>
                          {tierInfo.bonusChance > 0 && (
                            <div className="mt-1 text-[10px] font-bold text-[#45e696]">
                              {tr(
                                lang,
                                `مكافأة الطبقة: +${Math.round(tierInfo.bonusChance * 100)}% فرصة حصاد إضافي`,
                                `Tier Bonus: +${Math.round(tierInfo.bonusChance * 100)}% bonus yield`
                              )}
                            </div>
                          )}
                          {island2Tier && (
                            <div className="mt-1 flex items-start gap-1 text-[10px] font-bold text-[#ffd45e]">
                              <span>🔒</span>
                              <span>
                                {tr(
                                  lang,
                                  'موارد هذه الطبقة تُفتح في الجزيرة الثانية',
                                  "This tier's resources unlock on Island 2"
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 p-3 text-xs">
                <div>
                  <span className="text-white/75">
                    {tr(lang, 'نقاط المهارة المتاحة:', 'Available Skill Points:')}{' '}
                  </span>
                  <strong className="text-base text-[#45e696] tabular-nums">
                    {save.skillPoints}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-white/60">
                    {tr(lang, 'السلاح', 'Weapon')}: {weaponDef.icon} {weaponDef.name} ({resourceLabel}) ·{' '}
                    {tr(lang, '3 مهارات + النهائية', '3 Skills + Ultimate')}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {save.playerClass === 'adventurer' && (
                    <button
                      type="button"
                      onClick={() => onOpenModal({ view: 'weaponPicker' })}
                      className="rounded-lg border border-[#e8b04a]/60 bg-[#e8b04a]/15 px-2.5 py-1 text-[11px] font-bold text-[#ffd45e] hover:bg-[#e8b04a]/25"
                    >
                      {tr(lang, 'تغيير السلاح', 'Switch Weapon')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => store.respecSkills()}
                    className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] text-white/80 hover:border-[#e8b04a]"
                  >
                    {tr(lang, 'إعادة توزيع', 'Reset Points')}
                  </button>
                </div>
              </div>

              {/* 4th Ultimate Preview Card */}
              <div className="rounded-xl border border-[#ffd45e]/50 bg-[#251b0c]/75 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#ffd45e]" />
                    <strong className="text-sm text-[#ffd45e]">
                      {tr(lang, 'الخانة الرابعة — النهائية:', '4th Slot — Ultimate:')}{' '}
                      {classDef ? classDef.ultimateName : tr(lang, 'ضربة قاضية', 'Finishing Blow')}
                    </strong>
                  </div>
                  <span className="rounded bg-[#ffd45e]/20 px-2 py-0.5 text-[10px] font-bold text-[#ffd45e]">
                    {classDef ? classDef.name : tr(lang, 'مغامر', 'Adventurer')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-white/80">
                  {classDef
                    ? classDef.ultimateDesc
                    : tr(
                        lang,
                        'تُشحن بالضربات والمهارات (0–100%) وتُحدث انفجاراً أرضياً حولك. تترقى لمهارة فئتك عند المستوى 20.',
                        'Charges with attacks & skills (0–100%) to unleash an area blast. Upgrades to your Class Ultimate at Lv 20.'
                      )}
                </p>
              </div>

              {/* Class Passive Skill Card */}
              {(() => {
                const passive =
                  save.playerClass !== 'adventurer'
                    ? tPassive(lang, save.playerClass)
                    : null;
                return (
                  <div
                    className="rounded-xl border p-3"
                    style={
                      passive
                        ? {
                            borderColor: `${passive.accentHex}66`,
                            backgroundColor: 'rgba(13, 25, 34, 0.8)',
                          }
                        : {
                            borderColor: 'rgba(255, 255, 255, 0.12)',
                            backgroundColor: 'rgba(0, 0, 0, 0.25)',
                          }
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong
                        className="text-sm"
                        style={{ color: passive ? passive.accentHex : '#ffffffcc' }}
                      >
                        {passive ? passive.icon : '🔒'}{' '}
                        {tr(lang, 'المهارة السلبية:', 'Class Passive:')}{' '}
                        {passive
                          ? passive.name
                          : tr(lang, 'تُفتح مع الفئة', 'Unlocks with Class')}
                      </strong>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          passive
                            ? 'bg-[#45e696]/20 text-[#45e696]'
                            : 'bg-white/10 text-white/60'
                        }`}
                      >
                        {passive
                          ? tr(lang, 'مفعّلة تلقائياً', 'Always Active')
                          : tr(lang, 'مغلقة', 'Locked')}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-white/80">
                      {passive
                        ? passive.desc
                        : tr(
                            lang,
                            'اختر إحدى الفئات الثلاث (الفارس، القاتل، الساحر) لتفعيل قدرتها السلبية الدائمة في القتال.',
                            'Choose one of the three classes (Knight, Assassin, Mage) to activate its permanent combat passive.'
                          )}
                    </p>
                  </div>
                );
              })()}

              {/* Available Active Skills List */}
              <div className="space-y-2">
                {store.getAvailableSkillIds().map((skillId) => {
                  const def = tSkill(lang, skillId);
                  const rank = save.skillRanks[skillId] || 0;
                  const equippedIdx = save.equippedSkills.indexOf(skillId);
                  return (
                    <div
                      key={skillId}
                      className="rounded-xl border border-white/10 bg-black/25 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <strong className="text-sm">
                            {def.icon} {def.name}{' '}
                            <span className="text-xs text-[#ffd45e] tabular-nums">
                              ({tr(lang, 'رتبة', 'Rank')} {rank}/{def.maxRank})
                            </span>
                          </strong>
                          <p className="text-xs text-white/75">{def.desc}</p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-white/60 tabular-nums">
                            <span
                              className={
                                hud.resourceKind === 'mana'
                                  ? 'text-[#43b9f5]'
                                  : 'text-[#ffb340]'
                              }
                            >
                              {tr(lang, 'التكلفة', 'Cost')}: {def.cost} {resourceLabel}
                            </span>
                            <span>·</span>
                            <span>
                              {tr(lang, 'التهدئة', 'Cooldown')}: {def.cooldownMs / 1000}
                              {tr(lang, 'ث', 's')}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={
                            save.skillPoints <= 0 || rank >= def.maxRank
                          }
                          onClick={() => store.upgradeSkill(skillId)}
                          className="shrink-0 rounded-lg border border-[#45e696]/70 bg-[#45e696]/15 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-35"
                        >
                          {rank === 0
                            ? tr(lang, 'فتح (1 نقطة)', 'Unlock (1 pt)')
                            : rank >= def.maxRank
                            ? tr(lang, 'أقصى رتبة', 'Max Rank')
                            : tr(lang, 'ترقية (+1)', 'Upgrade (+1)')}
                        </button>
                      </div>

                      {rank > 0 && (
                        <div className="flex items-center gap-1.5 pt-1 text-[11px]">
                          <span className="text-white/65">
                            {tr(lang, 'الخانة النشطة:', 'Active Slot:')}
                          </span>
                          {([0, 1, 2] as const).map((slotIdx) => (
                            <button
                              key={slotIdx}
                              type="button"
                              onClick={() =>
                                store.equipSkillInSlot(skillId, slotIdx)
                              }
                              className={`rounded px-2 py-0.5 font-bold transition ${
                                equippedIdx === slotIdx
                                  ? 'bg-[#e8b04a] text-[#141008]'
                                  : 'bg-white/10 text-white/80 hover:bg-white/20'
                              }`}
                            >
                              {tr(lang, 'خانة', 'Slot')} {slotIdx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
                </>
              )}
            </div>
          )}

          {/* SETTINGS */}
          {modal.view === 'settings' && (() => {
            const st = save.settings || {
              viewMode: 'close' as const,
              soundEnabled: true,
              language: 'ar' as const,
              showJoystick: true,
            };
            return (
              <div className="space-y-4">
                {/* 1. Game View: Close / Wide */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
                    <Eye className="h-4 w-4 text-[#e8b04a]" />
                    <span>{isEn ? 'Game View' : 'منظور اللعب'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ viewMode: 'close' })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.viewMode === 'close'
                          ? 'border-[#e8b04a] bg-[#e8b04a] text-[#141008]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#e8b04a]/60'
                      }`}
                    >
                      {isEn ? 'Close' : 'قريب'}
                    </button>
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ viewMode: 'wide' })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.viewMode === 'wide'
                          ? 'border-[#e8b04a] bg-[#e8b04a] text-[#141008]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#e8b04a]/60'
                      }`}
                    >
                      {isEn ? 'Wide' : 'واسع'}
                    </button>
                  </div>
                </div>

                {/* 2. Movement joystick: Show / Hide */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
                    <Gamepad2 className="h-4 w-4 text-[#56ccf2]" />
                    <span>{isEn ? 'Movement Joystick' : 'عصا التحكم'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ showJoystick: true })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.showJoystick
                          ? 'border-[#45e696] bg-[#45e696] text-[#092014]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#45e696]/60'
                      }`}
                    >
                      {isEn ? 'Show' : 'إظهار'}
                    </button>
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ showJoystick: false })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        !st.showJoystick
                          ? 'border-[#ff6b5f] bg-[#ff6b5f] text-[#220705]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#ff6b5f]/60'
                      }`}
                    >
                      {isEn ? 'Hide' : 'إخفاء'}
                    </button>
                  </div>
                </div>

                {/* 3. Sound: On / Off */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
                    {st.soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#45e696]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#ff6b5f]" />
                    )}
                    <span>{isEn ? 'Sound Effects' : 'الصوت'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ soundEnabled: true })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.soundEnabled
                          ? 'border-[#45e696] bg-[#45e696] text-[#092014]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#45e696]/60'
                      }`}
                    >
                      {isEn ? 'On' : 'تشغيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ soundEnabled: false })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        !st.soundEnabled
                          ? 'border-[#ff6b5f] bg-[#ff6b5f] text-[#220705]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#ff6b5f]/60'
                      }`}
                    >
                      {isEn ? 'Off' : 'إيقاف'}
                    </button>
                  </div>
                </div>

                {/* 4. Language: Arabic / English */}
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
                    <Globe className="h-4 w-4 text-[#56ccf2]" />
                    <span>{isEn ? 'Language' : 'اللغة'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ language: 'ar' })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.language === 'ar'
                          ? 'border-[#56ccf2] bg-[#56ccf2] text-[#071c26]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#56ccf2]/60'
                      }`}
                    >
                      العربية
                    </button>
                    <button
                      type="button"
                      onClick={() => store.updateSettings({ language: 'en' })}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        st.language === 'en'
                          ? 'border-[#56ccf2] bg-[#56ccf2] text-[#071c26]'
                          : 'border-white/15 bg-black/30 text-white/80 hover:border-[#56ccf2]/60'
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                {/* Return to the account's character list without clearing this save. */}
                <button
                  type="button"
                  onClick={onExitToCharacters}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#e8b04a]/40 bg-[#e8b04a]/10 px-4 py-3 text-sm font-bold text-[#ffd45e] transition hover:bg-[#e8b04a]/20"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isEn ? 'Exit to Character Selection' : 'الخروج لاختيار الشخصية'}</span>
                </button>

                {/* 5. Credits */}
                <div className="rounded-xl border border-[#e8b04a]/35 bg-[#1a140a]/70 p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#ffd45e]">
                    <Info className="h-4 w-4" />
                    <span>{isEn ? 'Credits' : 'الحقوق'}</span>
                  </div>
                  <div className="space-y-1 text-xs leading-relaxed text-white/80">
                    <p>
                      <strong className="text-white">Shattered World</strong>
                    </p>
                    <p>
                      {isEn
                        ? 'Game created by Youssef Karmad'
                        : 'اللعبة من إنجاز يوسف كرمد'}
                    </p>
                    <p className="text-[11px] text-white/55">
                      {isEn
                        ? 'Built with Three.js, React, TypeScript, Tailwind CSS & Lucide Icons.'
                        : 'مبنية باستخدام Three.js وReact وTypeScript وTailwind CSS.'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* NPC DIALOGUE */}
          {modal.view === 'npc' && (() => {
            const npc = tNpc(lang, modal.arg);
            const related = QUESTS.filter((q) => q.giverId === npc.id).map((q) =>
              tQuest(lang, q)
            );
            const readyList = related.filter(
              (q) => save.activeQuests[q.id] && store.isQuestReadyToTurnIn(q.id)
            );
            const availList = related.filter((q) => store.isQuestAvailable(q.id));
            const progList = related.filter(
              (q) =>
                save.activeQuests[q.id] && !store.isQuestReadyToTurnIn(q.id)
            );
            const lockedTrial =
              npc.id === 'arthur' &&
              save.playerLevel < MAX_PLAYER_LEVEL &&
              save.playerClass === 'adventurer';

            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#e8b04a]/30 bg-black/30 p-3">
                  <div className="text-xs font-bold text-[#e8b04a]">
                    {npc.title}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-white/90">
                    «{npc.greeting}»
                  </p>
                </div>

                {/* Ready to Turn In */}
                {readyList.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#45e696]/70 bg-[#102920]/75 p-3 space-y-2"
                  >
                    <div className="font-bold text-[#45e696]">
                      {tr(lang, 'مهمة جاهزة للتسليم', 'Quest Ready')}: {q.title}
                    </div>
                    <p className="text-xs text-white/80">
                      {tr(lang, 'المكافأة', 'Reward')}: {renderRewardLine(q)}
                    </p>
                    {q.isClassTrial && save.playerClass === 'adventurer' ? (
                      <button
                        type="button"
                        onClick={() => onOpenModal({ view: 'classTrial' })}
                        className="w-full rounded-xl border border-[#ffd45e] bg-[#ffd45e] py-2 text-xs font-extrabold text-[#141008]"
                      >
                        {tr(lang, 'دخول غرفة اختيار الفئة (المستوى 20)', 'Enter Class Trial Chamber (Lv 20)')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => store.completeQuest(q.id)}
                        className="w-full rounded-xl bg-[#45e696] py-2 text-xs font-extrabold text-[#0b1812]"
                      >
                        {tr(lang, 'تسليم المهمة واستلام المكافأة', 'Turn In & Claim Reward')}
                      </button>
                    )}
                  </div>
                ))}

                {/* Available Quests */}
                {availList.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#ffd45e]/60 bg-black/25 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <strong className="text-[#ffd45e]">{q.title}</strong>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px]">
                        {q.category === 'main'
                          ? tr(lang, 'رئيسية', 'Main')
                          : q.category === 'daily'
                          ? tr(lang, 'يومية', 'Daily')
                          : tr(lang, 'جانبية', 'Side')}
                      </span>
                    </div>
                    <p className="text-xs text-white/80">{q.description}</p>
                    <div className="space-y-1 text-xs text-white/85">
                      {q.objectives.map((o) => (
                        <div key={o.id}>
                          • {o.label} ({o.required})
                        </div>
                      ))}
                    </div>
                    <div className="text-[11px] text-[#ffd45e]">
                      {tr(lang, 'المكافأة', 'Reward')}: {renderRewardLine(q)}
                    </div>
                    <button
                      type="button"
                      onClick={() => store.acceptQuest(q.id)}
                      className="w-full rounded-xl bg-[#e8b04a] py-2 text-xs font-extrabold text-[#141008]"
                    >
                      {tr(lang, 'قبول المهمة', 'Accept Quest')}
                    </button>
                  </div>
                ))}

                {/* In Progress */}
                {progList.map((q) => {
                  const prog = save.activeQuests[q.id];
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-white/15 bg-black/20 p-3 space-y-1.5"
                    >
                      <div className="text-xs font-bold text-white/90">
                        {tr(lang, 'قيد التنفيذ', 'In Progress')}: {q.title}
                      </div>
                      {q.objectives.map((o) => (
                        <div
                          key={o.id}
                          className="flex justify-between text-xs text-white/75"
                        >
                          <span>• {o.label}</span>
                          <span className="tabular-nums">
                            {prog?.counts[o.id] || 0}/{o.required}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })}

                {lockedTrial && (
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 p-3 text-xs text-white/70">
                    <Lock className="h-4 w-4 shrink-0 text-[#e8b04a]" />
                    <span>
                      {tr(
                        lang,
                        `امتحان الفئة الكبرى يُفتح عند بلوغ المستوى 20 (مستواك الحالي ${save.playerLevel}).`,
                        `The Grand Class Trial unlocks at Level 20 (Current Lv ${save.playerLevel}).`
                      )}
                    </span>
                  </div>
                )}

                {readyList.length === 0 &&
                  availList.length === 0 &&
                  progList.length === 0 && (
                    <p className="py-3 text-center text-xs text-white/60">
                      {tr(
                        lang,
                        `لا توجد مهام جديدة من ${npc.name} حالياً.`,
                        `No new quests from ${npc.name} right now.`
                      )}
                    </p>
                  )}
              </div>
            );
          })()}

          {/* LEVEL 20 CLASS ADVANCEMENT TRIAL (6 CLASSES) */}
          {modal.view === 'classTrial' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#ffd45e]/40 bg-[#22190c]/80 p-3 text-xs leading-relaxed text-white/90">
                {tr(
                  lang,
                  'أتممت امتحان المستوى 20 بنجاح! اختر الآن فئتك الدائمة لفتح سلاح الفئة ومهارتك النهائية الرابعة وإعادة توزيع نقاط مهاراتك.',
                  'You passed the Level 20 Trial! Choose your permanent Class to unlock your Class Weapon, 4th Ultimate skill, and a free skill respec.'
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {CLASSES.map((rawCls) => {
                  const cls = tClass(lang, rawCls.id);
                  const passive = tPassive(lang, rawCls.id);
                  const chosen = selectedClass === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => setSelectedClass(cls.id)}
                      className={`flex flex-col items-start rounded-xl border p-3 text-start transition ${
                        chosen
                          ? 'bg-[#1c2b38] shadow-lg'
                          : 'border-white/15 bg-black/25 hover:border-white/35'
                      }`}
                      style={
                        chosen
                          ? {
                              borderColor: cls.accentHex,
                              boxShadow: `0 0 18px ${cls.accentHex}33`,
                            }
                          : undefined
                      }
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span
                          className="text-sm font-extrabold"
                          style={{ color: cls.accentHex }}
                        >
                          {cls.name}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/85">
                          {cls.resourceLabel}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-white/80 leading-snug">
                        {cls.identity}
                      </p>
                      <div className="mt-2 w-full space-y-1 border-t border-white/10 pt-2 text-[11px]">
                        <div className="flex items-center gap-1 text-[#ffd45e]">
                          <Swords className="h-3 w-3 shrink-0" />
                          <span>{cls.weaponName}</span>
                        </div>
                        <div className="flex items-center gap-1 text-white/90">
                          <Crown className="h-3 w-3 shrink-0 text-[#ffd45e]" />
                          <span>
                            {tr(lang, 'النهائية', 'Ultimate')}: {cls.ultimateName}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#7fd08a]">
                          {passive.icon} {tr(lang, 'السلبية', 'Passive')}: {passive.name}
                        </div>
                        <div className="text-[10px] text-[#7fd08a] tabular-nums">
                          +{cls.hpBonus} {tr(lang, 'صحة', 'HP')} · +{cls.atkBonus}{' '}
                          {tr(lang, 'هجوم', 'ATK')}
                          {cls.speedBonus > 0
                            ? ` · +${Math.round(cls.speedBonus * 100)}% ${tr(lang, 'سرعة', 'SPD')}`
                            : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (store.chooseClass(selectedClass)) {
                    engine?.refreshClassAccent();
                    onClose();
                  }
                }}
                className="w-full rounded-xl bg-[#e8b04a] py-3 text-sm font-extrabold text-[#141008] transition hover:bg-[#f0bd5e]"
              >
                {tr(lang, 'تأكيد اختيار فئة', 'Confirm Class:')}{' '}
                {tClass(lang, selectedClass).name}
              </button>
            </div>
          )}

          {/* TRAVEL BOAT REPAIR & ISLAND NAVIGATION */}
          {modal.view === 'boat' && (() => {
            if (!save.boatRepaired) {
              const entries = Object.entries(BOAT_REPAIR_COST.cost) as [
                ItemId,
                number,
              ][];
              const hasGold = save.gold >= BOAT_REPAIR_COST.gold;
              const canRepair = store.canRepairBoat();
              return (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#e8b04a]/40 bg-black/30 p-3.5 space-y-1.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#ffd45e]">
                      <Anchor className="h-4 w-4 shrink-0" />
                      <span>
                        {tr(
                          lang,
                          'قارب متضرر على الشاطئ الغربي',
                          'Damaged Boat on the Western Beach'
                        )}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/80">
                      {tr(
                        lang,
                        'أصلح هذا القارب بموارد الجزيرة الأولى لفتح الإبحار ذهاباً وإياباً إلى الجزيرة الثانية (موارد الطبقات 3–5 وأعداء أقوى).',
                        'Repair this boat with Island 1 resources to unlock round-trip travel to Island 2 (Tier 3–5 resources and stronger foes).'
                      )}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white/75">
                      <span className="font-bold text-white">
                        {tr(lang, 'متطلبات الإصلاح', 'Repair Requirements')}
                      </span>
                      <span>
                        {tr(
                          lang,
                          'تُسحب من الحقيبة والصندوق تلقائياً',
                          'Pulled from Bag & Chest automatically'
                        )}
                      </span>
                    </div>

                    <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/25 px-3">
                      <div className="flex items-center justify-between py-2.5 text-xs">
                        <span className="flex items-center gap-2 font-semibold text-white">
                          <span>🪙</span>
                          <span>{tr(lang, 'ذهب', 'Gold')}</span>
                        </span>
                        <span
                          className={`flex items-center gap-1.5 font-bold tabular-nums ${
                            hasGold ? 'text-[#7fd08a]' : 'text-[#ff9a8a]'
                          }`}
                        >
                          <span>
                            {save.gold}/{BOAT_REPAIR_COST.gold}
                          </span>
                          {hasGold ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <span>
                              ({tr(lang, 'ينقص', 'Need')} {BOAT_REPAIR_COST.gold - save.gold})
                            </span>
                          )}
                        </span>
                      </div>

                      {entries.map(([itemId, req]) => {
                        const haveN = store.have(itemId);
                        const ok = haveN >= req;
                        return (
                          <div
                            key={itemId}
                            className="flex items-center justify-between py-2.5 text-xs"
                          >
                            <span className="flex items-center gap-2 font-semibold text-white">
                              <span>{ICON[itemId]}</span>
                              <span>{tItem(lang, itemId)}</span>
                            </span>
                            <span
                              className={`flex items-center gap-1.5 font-bold tabular-nums ${
                                ok ? 'text-[#7fd08a]' : 'text-[#ff9a8a]'
                              }`}
                            >
                              <span>
                                {haveN}/{req}
                              </span>
                              {ok ? (
                                <CheckCircle2 className="h-3.5 w-3.5" />
                              ) : (
                                <span>
                                  ({tr(lang, 'ينقص', 'Need')} {req - haveN})
                                </span>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canRepair}
                    onClick={() => {
                      if (store.repairBoat()) {
                        engine?.syncTravelBoatState();
                      }
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e8b04a] py-3 text-sm font-extrabold text-[#141008] transition hover:bg-[#f0bd5e] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Ship className="h-4 w-4 shrink-0" />
                    <span>
                      {tr(lang, 'إصلاح قارب السفر', 'Repair Travel Boat')}
                    </span>
                  </button>
                </div>
              );
            }

            const targetIsland = save.currentIsland === 1 ? 2 : 1;
            const currentName = getIslandDisplayName(lang, save.currentIsland);
            const targetDesc = getIslandDescriptor(targetIsland);
            const targetName = getIslandDisplayName(lang, targetIsland);

            return (
              <div className="space-y-4">
                <div className="rounded-xl border border-[#45e696]/40 bg-[#102920]/60 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-white/75">
                      {tr(lang, 'الموقع الحالي:', 'Current Island:')}
                    </span>
                    <strong className="text-[#45e696]">{currentName}</strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-white/75">
                      {tr(lang, 'الوجهة القادمة:', 'Next Destination:')}
                    </span>
                    <strong className="text-[#ffd45e]">{targetName}</strong>
                  </div>
                  <p className="pt-1 text-xs leading-relaxed text-white/80">
                    {tr(lang, targetDesc.subtitleAr, targetDesc.subtitleEn)} ·{' '}
                    <span className="font-bold text-white tabular-nums">
                      {tr(
                        lang,
                        `موارد حتى الطبقة T${targetDesc.maxResourceTier}`,
                        `Resources up to Tier T${targetDesc.maxResourceTier}`
                      )}
                    </span>
                  </p>
                </div>

                {targetIsland === 2 ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#e8b04a]/45 bg-[#241b0d]/85 p-3 text-xs leading-relaxed text-[#ffd45e]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {tr(
                        lang,
                        'تنتقل حقيبتك وعتادك ومستوياتك ومهاراتك فقط؛ صندوق التخزين والمزرعة يبقيان ثابتين في الجزيرة الأولى.',
                        'Only your Bag, Gear, Levels, and Skills travel to Island 2; your Storage Chest and Farm stay anchored on Island 1.'
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 rounded-xl border border-[#56ccf2]/40 bg-[#0d202b]/80 p-3 text-xs leading-relaxed text-[#a8e6ff]">
                    <Package className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {tr(
                        lang,
                        'العودة إلى الجزيرة الأولى تتيح لك الوصول مجدداً إلى صندوق التخزين والمزرعة وسكان القرية.',
                        'Returning to Island 1 restores access to your Storage Chest, Farm, and Village NPCs.'
                      )}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => engine?.switchIsland(targetIsland)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#e8b04a] py-3 text-sm font-extrabold text-[#141008] transition hover:bg-[#f0bd5e]"
                >
                  <Ship className="h-4 w-4 shrink-0" />
                  <span>
                    {targetIsland === 2
                      ? tr(lang, 'الإبحار إلى الجزيرة الثانية', 'Sail to Island 2')
                      : tr(lang, 'العودة إلى الجزيرة الأولى', 'Return to Island 1')}
                  </span>
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
