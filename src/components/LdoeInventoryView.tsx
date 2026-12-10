import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Backpack,
  Footprints,
  Shield,
  Sparkles,
  Swords,
  Trash2,
} from 'lucide-react';
import {
  farmXpNeeded,
  HEAL,
  ICON,
  ITEM_META,
  ITEMS,
  MAX_PLAYER_LEVEL,
  SELL,
  TIER_GEAR_SPECS,
} from '../game/data';
import {
  tClass,
  tItem,
  tItemDesc,
  tr,
  tWeapon,
} from '../game/i18n';
import type { IslandEngine } from '../game/IslandEngine';
import type { GameStore } from '../game/store';
import type {
  HudSnapshot,
  ItemCategory,
  ItemId,
  ModalView,
} from '../game/types';
import { CLASS_BY_ID } from '../gameplay/classes';

const ClassModelPreview = lazy(() =>
  import('./ClassModelPreview').then((m) => ({ default: m.ClassModelPreview }))
);

interface LdoeInventoryViewProps {
  hud: HudSnapshot;
  store: GameStore;
  engine: IslandEngine | null;
  onOpenModal: (m: ModalView) => void;
}

interface BagSlotData {
  id: ItemId;
  count: number;
}

const BACKPACK_SLOTS = 20;

const CATEGORY_LABELS: Record<ItemCategory, string> = {
  resource: 'مورد خام',
  consumable: 'طعام وعلاج',
  seed: 'بذور زراعية',
};

export const LdoeInventoryView: React.FC<LdoeInventoryViewProps> = ({
  hud,
  store,
  engine,
  onOpenModal,
}) => {
  const { save } = hud;
  const lang = save.settings?.language || 'ar';
  const [filter, setFilter] = useState<'all' | ItemCategory>('all');
  const [pocketPickerOpen, setPocketPickerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<ItemId | null>(() => {
    const first = (Object.keys(ITEMS) as ItemId[]).find(
      (k) => (save.items[k] || 0) > 0
    );
    return first || null;
  });

  const classDef =
    save.playerClass !== 'adventurer' ? tClass(lang, save.playerClass) : null;
  const modelClass =
    save.playerClass === 'knight' ||
    save.playerClass === 'assassin' ||
    save.playerClass === 'mage'
      ? CLASS_BY_ID[save.playerClass]
      : null;
  const weaponDef = tWeapon(lang, save.weaponType || 'sword');
  const resourceLabel =
    hud.resourceKind === 'mana' ? tr(lang, 'مانا', 'Mana') : tr(lang, 'هالة', 'Aura');

  // Expand owned items into 99-max stacks like LDOE slots
  const allOccupiedSlots = useMemo(() => {
    const slots: BagSlotData[] = [];
    for (const id of Object.keys(ITEMS) as ItemId[]) {
      let rem = save.items[id] || 0;
      const maxStack = ITEM_META[id].stackMax;
      while (rem > 0 && slots.length < BACKPACK_SLOTS) {
        const take = Math.min(maxStack, rem);
        slots.push({ id, count: take });
        rem -= take;
      }
    }
    return slots;
  }, [save.items]);

  const filteredSlots = useMemo(() => {
    if (filter === 'all') return allOccupiedSlots;
    return allOccupiedSlots.filter(
      (slot) => ITEM_META[slot.id].category === filter
    );
  }, [allOccupiedSlots, filter]);

  const paddedSlots: (BagSlotData | null)[] = useMemo(() => {
    const cells: (BagSlotData | null)[] = [...filteredSlots];
    while (cells.length < BACKPACK_SLOTS) cells.push(null);
    return cells.slice(0, BACKPACK_SLOTS);
  }, [filteredSlots]);

  const activeSelection =
    selectedId && (save.items[selectedId] || 0) > 0
      ? selectedId
      : filteredSlots[0]?.id || null;

  const selectedMeta = activeSelection ? ITEM_META[activeSelection] : null;
  const selectedConsumable = activeSelection
    ? store.isConsumable(activeSelection)
    : false;
  const isEquippedInPocket =
    Boolean(activeSelection) && save.quickPocketItem === activeSelection;
  const pocketId = save.quickPocketItem;
  const pocketCount = pocketId ? save.items[pocketId] || 0 : 0;
  const ownedConsumables = (Object.keys(ITEMS) as ItemId[]).filter(
    (id) => ITEM_META[id].category === 'consumable' && (save.items[id] || 0) > 0
  );

  return (
    <div className="grid gap-4 md:grid-cols-[260px_1fr] items-stretch">
      {/* LEFT PANEL: Survivor Paper-Doll, Gear Slots & Quick Pocket */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/12 bg-[#0b131b] p-3.5">
        <div>
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2 text-xs">
            <span className="font-bold text-[#ffd45e]">
              {classDef ? tClass(lang, classDef.id).name : tr(lang, 'مغامر', 'Adventurer')}
            </span>
            <span className="text-white/75 tabular-nums">
              {tr(lang, 'مستوى', 'Lv')} {save.playerLevel}/{MAX_PLAYER_LEVEL}
            </span>
          </div>

          {/* Six equipment positions surrounding the selected class model. */}
          <div className="grid grid-cols-[1fr_84px_1fr] items-center gap-1.5">
            {/* Right-side slots in RTL (Column 1) */}
            <div className="space-y-1.5">
              <button
                type="button"
                disabled={save.playerClass !== 'adventurer'}
                onClick={() => onOpenModal({ view: 'weaponPicker' })}
                title={
                  save.playerClass === 'adventurer'
                    ? tr(lang, 'اضغط لتبديل سلاح البداية', 'Click to switch starter weapon')
                    : tWeapon(lang, weaponDef.id).name
                }
                className="flex h-14 w-full flex-col items-center justify-center rounded-lg border border-[#e8b04a]/60 bg-[#142230] p-1 text-center transition hover:border-[#ffd45e] disabled:cursor-default disabled:hover:border-[#e8b04a]/60"
              >
                <span className="text-base leading-none">{weaponDef.icon}</span>
                <span className="mt-1 max-w-full truncate text-[10px] font-bold text-white">
                  {tWeapon(lang, weaponDef.id).name}
                </span>
                <span className="text-[9px] text-[#ffd45e]">{tr(lang, 'السلاح', 'Weapon')}</span>
              </button>

              <div className="flex h-14 w-full flex-col items-center justify-center rounded-lg border border-white/15 bg-[#101c28] p-1 text-center">
                <Shield className="h-4 w-4 text-[#43b9f5]" />
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-white/90">
                  {save.gear?.armorTier > 0
                    ? `${tr(lang, 'درع', 'Armor')} T${save.gear.armorTier}`
                    : save.eq.classGear && classDef
                    ? tClass(lang, classDef.id).name
                    : tr(lang, 'سترة النجاة', 'Survivor Vest')}
                </span>
                <span className="text-[9px] text-white/50">
                  {save.gear?.armorTier > 0
                    ? `+${TIER_GEAR_SPECS[save.gear.armorTier - 1]?.armorHp || 0} HP`
                    : tr(lang, 'الدرع', 'Armor')}
                </span>
              </div>

              <div className="flex h-14 w-full flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0e1822] p-1 text-center">
                <Sparkles className="h-4 w-4 text-white/30" />
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-white/90">
                  {tr(lang, 'فارغ', 'Empty')}
                </span>
                <span className="text-[9px] text-white/50">
                  {tr(lang, 'خانة إضافية', 'Extra slot')}
                </span>
              </div>
            </div>

            {/* Center preview uses the same 3D model as the selected class. */}
            <div className="flex h-[178px] min-w-0 items-center justify-center rounded-xl border border-white/10 bg-[#081018] p-1">
              {modelClass ? (
                <Suspense
                  fallback={
                    <div className="grid h-full w-full place-items-center text-[11px] text-white/40">
                      ...
                    </div>
                  }
                >
                  <ClassModelPreview
                    modelUrl={modelClass.modelUrl}
                    weaponNode={modelClass.weaponNode}
                    className="h-full w-full"
                  />
                </Suspense>
              ) : (
                <svg viewBox="0 0 64 112" className="h-full w-full" aria-hidden="true">
                  {/* Head */}
                  <circle
                    cx="32"
                    cy="16"
                    r="9"
                    fill="#192a3a"
                    stroke={classDef ? classDef.accentHex : '#e8b04a'}
                    strokeWidth="1.5"
                  />
                  {/* Shoulders & Torso */}
                  <path
                    d="M14 34 C14 28 22 27 32 27 C42 27 50 28 50 34 L46 62 L18 62 Z"
                    fill="#172736"
                    stroke="#5b748a"
                    strokeWidth="1.5"
                  />
                  {/* Core Emblem */}
                  <polygon
                    points="32,35 37,43 32,51 27,43"
                    fill={classDef ? classDef.accentHex : '#e8b04a'}
                    opacity="0.85"
                  />
                  {/* Arms */}
                  <path
                    d="M14 34 L9 60 M50 34 L55 60"
                    stroke="#5b748a"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                  {/* Legs */}
                  <path
                    d="M24 62 L21 102 M40 62 L43 102"
                    stroke="#496176"
                    strokeWidth="5"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </div>

            {/* Left-side slots in RTL (Column 3) */}
            <div className="space-y-1.5">
              <div
                className={`flex h-14 w-full flex-col items-center justify-center rounded-lg border p-1 text-center ${
                  save.gear?.helmetTier > 0
                    ? 'border-[#e8b04a]/60 bg-[#142230]'
                    : 'border-dashed border-white/15 bg-[#0e1822]'
                }`}
              >
                <Swords
                  className={`h-4 w-4 ${
                    save.gear?.helmetTier > 0 ? 'text-[#ffd45e]' : 'text-white/30'
                  }`}
                />
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-white/90">
                  {save.gear?.helmetTier > 0
                    ? `${tr(lang, 'خوذة', 'Helm')} T${save.gear.helmetTier}`
                    : tr(lang, 'فارغ', 'Empty')}
                </span>
                <span className="text-[9px] text-white/50">
                  {save.gear?.helmetTier > 0
                    ? `+${TIER_GEAR_SPECS[save.gear.helmetTier - 1]?.helmetDef || 0} DEF`
                    : tr(lang, 'الخوذة', 'Helmet')}
                </span>
              </div>

              <div
                className={`flex h-14 w-full flex-col items-center justify-center rounded-lg border p-1 text-center ${
                  save.gear?.bootsTier > 0 || save.eq.boots
                    ? 'border-[#7fd08a]/60 bg-[#132620]'
                    : 'border-dashed border-white/15 bg-[#0e1822]'
                }`}
              >
                <Footprints
                  className={`h-4 w-4 ${
                    save.gear?.bootsTier > 0 || save.eq.boots
                      ? 'text-[#7fd08a]'
                      : 'text-white/30'
                  }`}
                />
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-white/90">
                  {save.gear?.bootsTier > 0
                    ? `${tr(lang, 'حذاء', 'Boots')} T${save.gear.bootsTier}`
                    : save.eq.boots
                    ? tr(lang, 'حذاء جلدي', 'Leather Boots')
                    : tr(lang, 'فارغ', 'Empty')}
                </span>
                <span className="text-[9px] text-white/50">
                  {save.gear?.bootsTier > 0
                    ? `+${Math.round((TIER_GEAR_SPECS[save.gear.bootsTier - 1]?.bootsSpd || 0) * 100)}% SPD`
                    : save.eq.boots
                    ? tr(lang, '+5% سرعة', '+5% SPD')
                    : tr(lang, 'الحذاء', 'Boots')}
                </span>
              </div>

              <div className="flex h-14 w-full flex-col items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0e1822] p-1 text-center">
                <Sparkles className="h-4 w-4 text-white/30" />
                <span className="mt-1 max-w-full truncate text-[10px] font-semibold text-white/90">
                  {tr(lang, 'فارغ', 'Empty')}
                </span>
                <span className="text-[9px] text-white/50">
                  {tr(lang, 'خانة إضافية', 'Extra slot')}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Pocket & Backpack Capacity Row */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-expanded={pocketPickerOpen}
              onClick={() => setPocketPickerOpen((open) => !open)}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-start transition ${
                pocketId && pocketCount > 0
                  ? 'border-[#45e696]/55 bg-[#112620] hover:border-[#45e696]'
                  : 'border-dashed border-white/20 bg-[#101a24]'
              }`}
            >
              <span className="text-lg leading-none">
                {pocketId ? ICON[pocketId] : '➕'}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[10px] font-bold text-white">
                  {pocketId ? tItem(lang, pocketId) : tr(lang, 'جيب فارغ', 'Empty Pocket')}
                </div>
                <div className="text-[9px] text-white/60 tabular-nums">
                  {pocketId && pocketCount > 0
                    ? `${tr(lang, 'خانة الاستهلاك', 'Consumable Slot')} (F) · ×${pocketCount}`
                    : tr(lang, 'اختار مستهلكاً', 'Choose consumable')}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#101c28] px-2.5 py-2">
              <Backpack className="h-4 w-4 shrink-0 text-[#e8b04a]" />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold text-white">
                  {tr(lang, 'حقيبة النجاة', 'Survival Bag')}
                </div>
                <div className="text-[10px] text-[#ffd45e] tabular-nums">
                  {allOccupiedSlots.length}/{BACKPACK_SLOTS} {tr(lang, 'خانة', 'slots')}
                </div>
              </div>
            </div>
          </div>
          {pocketPickerOpen && (
            <div className="mt-2 rounded-lg border border-[#45e696]/25 bg-[#0d1820] p-2">
              <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-bold text-white/75">
                <span>{tr(lang, 'اختار أي مستهلك عندك', 'Choose an owned consumable')}</span>
                {pocketId && (
                  <button
                    type="button"
                    onClick={() => {
                      store.setQuickPocket(null);
                      setPocketPickerOpen(false);
                    }}
                    className="text-[#ff9a8a] hover:text-white"
                  >
                    {tr(lang, 'إزالة', 'Clear')}
                  </button>
                )}
              </div>
              {ownedConsumables.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {ownedConsumables.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        store.setQuickPocket(id);
                        setPocketPickerOpen(false);
                      }}
                      className={`flex min-w-0 items-center gap-1.5 rounded-md border px-2 py-1.5 text-start text-[10px] transition ${
                        pocketId === id
                          ? 'border-[#45e696]/70 bg-[#143326] text-white'
                          : 'border-white/10 bg-black/20 text-white/75 hover:border-[#45e696]/50'
                      }`}
                    >
                      <span className="text-sm">{ICON[id]}</span>
                      <span className="min-w-0 flex-1 truncate">{tItem(lang, id)}</span>
                      <span className="tabular-nums text-[#ffd45e]">×{save.items[id]}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="py-2 text-center text-[10px] text-white/50">
                  {tr(lang, 'ما عندك حتى مستهلك فالحقيبة.', 'No consumables in your backpack.')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Full Attribute System Summary */}
        <div className="space-y-1.5 border-t border-white/10 pt-2.5 text-[11px] tabular-nums">
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <div className="flex justify-between">
              <span className="text-white/60">HP</span>
              <span className="font-bold text-[#45e696]">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">{resourceLabel}</span>
              <span className="font-bold text-[#58c8ff]">
                {hud.resource}/{hud.maxResource}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">{tr(lang, 'الهجوم', 'ATK')}</span>
              <span className="font-bold text-[#ffd45e]">
                {store.getBasicAttackDamage()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">{tr(lang, 'الدفاع', 'DEF')}</span>
              <span className="font-bold text-[#7fd8ff]">
                {store.getDefense()} ({Math.round(store.getDamageReduction() * 100)}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">{tr(lang, 'الحرج', 'CRIT')}</span>
              <span className="font-bold text-[#ff9a52]">
                {Math.round(store.getCritChance() * 100)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">{tr(lang, 'السرعة', 'SPD')}</span>
              <span className="font-bold text-white">
                {Math.round(store.getSpeedMultiplier() * 100)}%
              </span>
            </div>
          </div>
          {(() => {
            const sb = store.getSetBonus();
            if (sb.activeTier === 0) return null;
            return (
              <div className="rounded bg-[#142a1e] px-2 py-0.5 text-center text-[10px] font-bold text-[#45e696]">
                {tr(lang, 'مجموعة طبقة', 'Tier')} {sb.activeTier} ({sb.count}/3):{' '}
                {sb.line === 'magic'
                  ? `${sb.atkPct > 0 ? '+10% Magic' : ''}${sb.cdrPct > 0 ? ' · -10% CDR' : ''}`
                  : `${sb.hpPct > 0 ? '+10% HP' : ''}${sb.atkPct > 0 ? ' · +10% ATK' : ''}`}
              </div>
            );
          })()}
          <div className="flex justify-between">
            <span className="text-white/65">{tr(lang, 'الزراعة والذهب', 'Farm & Gold')}</span>
            <span className="font-bold text-[#7fd08a]">
              Lv.{save.level} ({save.xp}/{farmXpNeeded(save.level)}) · {save.gold} {tr(lang, 'ذ', 'G')}
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: LDOE 5x4 Tactical Grid + Category Tabs + Item Inspector */}
      <div className="flex flex-col justify-between gap-3">
        <div className="space-y-2.5">
          {/* Interactive Category Filter Bar */}
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-black/35 p-1 text-xs font-bold">
            {(
              [
                ['all', tr(lang, 'الكل', 'All')],
                ['resource', tr(lang, 'موارد', 'Resources')],
                ['consumable', tr(lang, 'طعام وعلاج', 'Consumables')],
                ['seed', tr(lang, 'بذور', 'Seeds')],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`rounded-lg py-1.5 transition ${
                  filter === cat
                    ? 'bg-[#e8b04a] text-[#141008]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 5x4 Backpack Grid */}
          <div className="mx-auto grid w-full max-w-[440px] grid-cols-5 gap-1 rounded-xl border border-white/12 bg-[#0b131b] p-1.5">
            {paddedSlots.map((slot, idx) => {
              const isSelected = slot !== null && slot.id === activeSelection;
              const isPocket =
                slot !== null && save.quickPocketItem === slot.id;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!slot}
                  onClick={() => slot && setSelectedId(slot.id)}
                  title={slot ? tItem(lang, slot.id) : tr(lang, 'خانة فارغة', 'Empty slot')}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-lg border p-0.5 text-center transition ${
                    slot
                      ? isSelected
                        ? 'border-[#ffd45e] bg-[#241c10] ring-1 ring-[#ffd45e]/60'
                        : isPocket
                        ? 'border-[#45e696]/70 bg-[#12241f] hover:border-[#ffd45e]'
                        : 'border-white/15 bg-[#121f2b] hover:border-[#e8b04a]/70'
                      : 'border-dashed border-white/10 bg-[#080f16]/70 cursor-default'
                  }`}
                >
                  {slot && (
                    <>
                      <span className="text-lg leading-none">
                        {ICON[slot.id]}
                      </span>
                      <span className="mt-0.5 max-w-full truncate text-[8px] font-medium text-white/85">
                        {tItem(lang, slot.id)}
                      </span>
                      <span className="absolute top-0.5 left-1 text-[10px] font-extrabold text-[#ffd45e] tabular-nums">
                        {slot.count}
                      </span>
                      {isPocket && (
                        <span className="absolute top-0.5 right-1 text-[9px] font-extrabold text-[#45e696]">
                          F
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Item Inspector Bar */}
        <div className="rounded-xl border border-white/12 bg-[#0b131b] p-3">
          {activeSelection && selectedMeta ? (
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-[#142230] text-2xl">
                    {ICON[activeSelection]}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {tItem(lang, activeSelection)}
                    </h3>
                    <div className="text-[11px] text-white/65 tabular-nums">
                      {tr(lang, CATEGORY_LABELS[selectedMeta.category], selectedMeta.category.toUpperCase())} · {tr(lang, 'الكمية', 'Qty')}:{' '}
                      <b className="text-[#ffd45e]">
                        {save.items[activeSelection]}
                      </b>
                      {SELL[activeSelection]
                        ? ` · ${tr(lang, 'القيمة', 'Value')}: ${SELL[activeSelection]} ${tr(lang, 'ذ', 'G')}`
                        : ''}
                      {activeSelection in HEAL
                        ? ` · +${HEAL[activeSelection]} ${tr(lang, 'صحة', 'HP')}`
                        : ''}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => store.discardItem(activeSelection, 1)}
                  title={tr(lang, 'التخلص من وحدة واحدة', 'Discard 1')}
                  className="rounded-lg border border-white/15 bg-black/30 p-2 text-white/60 transition hover:border-[#e0463c]/70 hover:text-[#ff786e]"
                  aria-label={tr(lang, 'التخلص من عنصر', 'Discard item')}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-white/75">
                {tItemDesc(lang, activeSelection)}
              </p>

              {selectedConsumable && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      const ok = store.eatItem(
                        activeSelection,
                        engine ? engine.canUsePotion() : true
                      );
                      if (
                        ok &&
                        (activeSelection === 'potion' ||
                          activeSelection === 'mana_potion')
                      ) {
                        engine?.markPotionUsed();
                      }
                    }}
                    className="flex items-center gap-1.5 rounded-lg bg-[#e8b04a] px-4 py-1.5 text-xs font-extrabold text-[#141008] transition hover:bg-[#ffd45e] active:scale-95"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{tr(lang, 'استخدام الآن', 'Use Now')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      store.setQuickPocket(
                        isEquippedInPocket ? null : activeSelection
                      )
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                      isEquippedInPocket
                        ? 'border-[#45e696] bg-[#143326] text-[#45e696]'
                        : 'border-white/25 bg-black/30 text-white/90 hover:border-[#45e696]'
                    }`}
                  >
                    {isEquippedInPocket
                      ? tr(lang, 'إزالة من الجيب السريع', 'Remove from Pocket')
                      : tr(lang, 'تعيين مستهلك في الخانة (F)', 'Equip Consumable (F)')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="py-3 text-center text-xs text-white/55">
              {tr(
                lang,
                'اختر أي عنصر في الحقيبة لعرض تفاصيله أو استخدامه أو تثبيته في الجيب السريع.',
                'Select any item in your backpack to inspect, use, or assign it to Quick Pocket.'
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
