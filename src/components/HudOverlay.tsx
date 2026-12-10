import React, { useEffect, useRef, useState } from 'react';
import {
  Backpack,
  Compass,
  EyeOff,
  Flame,
  Footprints,
  Hand,
  RotateCw,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import {
  MAX_PLAYER_LEVEL,
  playerXpNeeded,
} from '../game/data';
import {
  tClass,
  tItem,
  tName,
  tPassive,
  tQuest,
  tr,
  tSkill,
  tWeapon,
} from '../game/i18n';
import { ICON } from '../game/data';
import type { IslandEngine } from '../game/IslandEngine';
import type { GameStore } from '../game/store';
import type { ActiveSkillId, HudSnapshot, ModalView } from '../game/types';
import { LdoeJoystick } from './LdoeJoystick';

interface HudOverlayProps {
  hud: HudSnapshot;
  engine: IslandEngine | null;
  store: GameStore;
  characterName: string;
  onOpenModal: (modal: ModalView) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  engine,
  store,
  characterName,
  onOpenModal,
}) => {
  const mapRef = useRef<HTMLCanvasElement | null>(null);
  const [trackerOpen, setTrackerOpen] = useState(true);

  useEffect(() => {
    engine?.setMinimapCanvas(mapRef.current);
    return () => {
      engine?.setMinimapCanvas(null);
    };
  }, [engine]);

  const { save } = hud;
  const lang = save.settings?.language || 'ar';
  const isEn = lang === 'en';
  const classDef =
    save.playerClass !== 'adventurer' ? tClass(lang, save.playerClass) : null;
  const weaponDef = tWeapon(lang, save.weaponType || 'sword');
  const xpLocked = store.isXpLockedAt20();
  const xpReq = playerXpNeeded(save.playerLevel);
  const xpPct = xpLocked
    ? 100
    : Math.min(100, Math.round((save.playerXp / xpReq) * 100));

  const ultReady = hud.ultCharge >= 100;
  const ultTitle = classDef
    ? classDef.ultimateName
    : tr(lang, 'ضربة قاضية', 'Finishing Blow');
  const isMana = hud.resourceKind === 'mana';
  const resPct = Math.min(
    100,
    Math.round((hud.resource / Math.max(1, hud.maxResource)) * 100)
  );

  const rawTrackedDef = store.getTrackedQuestDef();
  const trackedDef = rawTrackedDef ? tQuest(lang, rawTrackedDef) : null;
  const trackedProg = trackedDef ? save.activeQuests[trackedDef.id] : null;
  const trackedReady = trackedDef
    ? store.isQuestReadyToTurnIn(trackedDef.id)
    : false;
  const questBadgeCount = hud.readyTurnInCount + hud.availableQuestCount;

  const pocketId = save.quickPocketItem;
  const pocketCount = pocketId ? save.items[pocketId] || 0 : 0;
  const showJoystick = save.settings?.showJoystick ?? true;
  const targetPriority = save.settings?.targetPriority ?? 'nearest';
  const priorityLabel =
    targetPriority === 'lowestHp'
      ? tr(lang, 'أقل صحة', 'Lowest HP')
      : targetPriority === 'threat'
      ? tr(lang, 'الأخطر', 'Danger')
      : tr(lang, 'الأقرب', 'Nearest');

  useEffect(() => {
    if (!showJoystick) engine?.setAnalogInput(0, 0);
  }, [engine, showJoystick]);

  return (
    <div
      dir={isEn ? 'ltr' : 'rtl'}
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    >
      {/* Hurt Vignette */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-75"
        style={{
          opacity: hud.hurtOpacity,
          boxShadow: 'inset 0 0 90px rgba(224, 32, 28, 0.9)',
        }}
      />

      {/* TOP RIGHT: Resources, Minimap, Quick Farm & Speed Controls */}
      <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-[#0d1720]/90 px-3 py-2 text-xs shadow-lg sm:text-[13px]">
          <span className="text-white/75">{tr(lang, 'ذهب', 'Gold')}</span>
          <b className="font-bold text-[#ffd45e] tabular-nums">{save.gold}</b>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <div className="overflow-hidden rounded-xl border border-white/20 bg-[#0d1720]/95 p-1.5 shadow-lg">
            <canvas
              ref={mapRef}
              width={208}
              height={208}
              aria-label={tr(lang, hud.indoors ? 'خريطة البيت' : 'خريطة الجزيرة', hud.indoors ? 'House Minimap' : 'Island Minimap')}
              className="block h-[112px] w-[112px] rounded-lg sm:h-[128px] sm:w-[128px]"
            />
            <div className="mt-1 flex max-w-[116px] items-center justify-center gap-1 text-[10px] font-semibold text-white/90 sm:max-w-[132px] sm:text-[11px]">
              <Compass className="h-3 w-3 shrink-0 text-[#e8b04a]" />
              <span className="truncate">
                {hud.islandName} · {tName(lang, hud.region)}
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex w-[120px] flex-col gap-1 sm:w-[136px]">
            {!hud.indoors && hud.islandId === 1 && (
              <button
                type="button"
                onClick={() => engine?.teleportToFarm()}
                className="rounded-lg border border-white/25 bg-[#0d1720]/90 px-2 py-1 text-[11px] font-semibold text-white/90 transition hover:border-[#e8b04a] hover:text-[#e8b04a] active:scale-95"
              >
                {isEn ? 'To Farm' : 'إلى المزرعة'}
              </button>
            )}
            {hud.islandId === 2 && (
              <div className="rounded-lg border border-[#e8b04a]/35 bg-[#0d1720]/90 px-2 py-1 text-center text-[10px] font-semibold leading-tight text-[#ffd45e]">
                {isEn ? 'Bag Only · Chest on Is. 1' : 'الحقيبة فقط · الصندوق بالأولى'}
              </div>
            )}
            <button
              type="button"
              onClick={() => onOpenModal({ view: 'settings' })}
              className="flex items-center justify-center gap-1 rounded-lg border border-white/25 bg-[#0d1720]/90 px-2 py-1 text-[11px] font-semibold text-white/90 transition hover:border-[#e8b04a] hover:text-[#e8b04a] active:scale-95"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{isEn ? 'Settings' : 'الإعدادات'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* TOP LEFT: Hero Status, Navigation & Quest Tracker */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-col items-start gap-2">
        <div className="pointer-events-auto w-[198px] rounded-xl border border-white/15 bg-[#0d1720]/90 px-3 py-2.5 shadow-lg sm:w-[224px]">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <UserRound className="h-3.5 w-3.5 shrink-0 text-white/70" />
              <span className="truncate text-xs font-bold text-white">
                {characterName || tr(lang, 'شخصيتي', 'My Character')}
              </span>
            </div>
            <span className="text-[11px] font-bold text-[#e8b04a] tabular-nums">
              {tr(lang, 'مستوى', 'Lv')} {save.playerLevel}/{MAX_PLAYER_LEVEL}
            </span>
          </div>

          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-black/30 px-2 py-1 text-[11px]">
            <span className="font-semibold text-white/90">
              {classDef?.icon || '🧭'} {classDef?.name || tr(lang, 'مغامر', 'Adventurer')}
            </span>
            {save.playerClass === 'adventurer' ? (
              <button
                type="button"
                onClick={() => onOpenModal({ view: 'weaponPicker' })}
                className="rounded bg-[#e8b04a]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#ffd45e] transition hover:bg-[#e8b04a]/35"
              >
                {tr(lang, 'تبديل السلاح', 'Switch')}
              </button>
            ) : (
              <span className="text-[10px] text-white/60">
                {classDef?.weaponName}
              </span>
            )}
          </div>

          {/* HP Bar */}
          <div className="mb-1.5">
            <div className="mb-0.5 flex items-center justify-between text-[11px] text-white/85">
              <span>{tr(lang, 'الصحة', 'HP')}</span>
              <span className="font-bold tabular-nums">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full bg-[#e0463c] transition-all duration-150"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          {/* Aura / Mana Bar */}
          <div className="mb-1.5">
            <div className="mb-0.5 flex items-center justify-between text-[11px] text-white/85">
              <span>{isMana ? tr(lang, 'المانا', 'Mana') : tr(lang, 'الهالة', 'Aura')}</span>
              <span
                className={`font-bold tabular-nums ${
                  isMana ? 'text-[#43b9f5]' : 'text-[#ffb340]'
                }`}
              >
                {hud.resource}/{hud.maxResource}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className={`h-full transition-all duration-150 ${
                  isMana ? 'bg-[#43b9f5]' : 'bg-[#e89a1c]'
                }`}
                style={{ width: `${resPct}%` }}
              />
            </div>
          </div>

          {/* Player XP */}
          <div>
            <div className="mb-0.5 flex items-center justify-between text-[10px] text-white/75">
              <span>
                {xpLocked
                  ? tr(lang, 'جاهز لامتحان الفئة', 'Class Trial Ready')
                  : tr(lang, 'الخبرة', 'XP')}
              </span>
              <span className="tabular-nums">
                {xpLocked ? '20/20' : `${save.playerXp}/${xpReq}`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className={`h-full transition-all duration-200 ${
                  xpLocked ? 'bg-[#45e696]' : 'bg-[#7c6bff]'
                }`}
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* Active States (plain unboxed text) */}
          {(hud.warcryBuffMs > 0 ||
            hud.shieldMs > 0 ||
            hud.stealthMs > 0 ||
            hud.passiveBuffMs > 0 ||
            hud.passiveStacks > 0 ||
            hud.crouching ||
            hud.summonCount > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-white/10 pt-1.5 text-[10px] font-bold">
              {hud.crouching && (
                <span className="flex items-center gap-1 text-[#ffd45e]">
                  <Footprints className="h-3 w-3" /> {tr(lang, 'تسلل', 'Sneak')}
                </span>
              )}
              {hud.warcryBuffMs > 0 && (
                <span className="flex items-center gap-1 text-[#ffd45e]">
                  <Flame className="h-3 w-3" /> {tr(lang, 'هجوم معزز', 'ATK Up')}
                </span>
              )}
              {hud.shieldMs > 0 && (
                <span className="flex items-center gap-1 text-[#43b9f5]">
                  <Shield className="h-3 w-3" /> {tr(lang, 'درع', 'Shield')}
                </span>
              )}
              {hud.stealthMs > 0 && (
                <span className="flex items-center gap-1 text-[#c7a8ff]">
                  <EyeOff className="h-3 w-3" /> {tr(lang, 'تخفٍّ', 'Stealth')}
                </span>
              )}
              {(hud.passiveBuffMs > 0 || hud.passiveStacks > 0) &&
                save.playerClass !== 'adventurer' && (() => {
                  const p = tPassive(lang, save.playerClass);
                  const secs = Math.ceil(hud.passiveBuffMs / 1000);
                  return (
                    <span
                      className="flex items-center gap-1 tabular-nums"
                      style={{ color: p.accentHex }}
                    >
                      <span>{p.icon}</span>
                      <span>
                        {hud.passiveBuffMs > 0
                          ? save.playerClass === 'assassin'
                            ? `${p.name} ${secs}${tr(lang, 'ث', 's')}`
                            : p.name
                          : `${p.name} ${hud.passiveStacks}/${hud.passiveStacksMax}`}
                      </span>
                    </span>
                  );
                })()}
              {hud.summonCount > 0 && (
                <span className="flex items-center gap-1 text-[#3ce0a3] tabular-nums">
                  <Users className="h-3 w-3" /> ×{hud.summonCount}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Locked Target Frame (kept below the player status bars) */}
        {hud.target && (
          <div className="pointer-events-auto w-[198px] rounded-xl border border-[#ff6a5a]/55 bg-[#1a0f0f]/92 px-3 py-2 shadow-lg sm:w-[224px]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-[#ffd0c8]">
                  {hud.target.name}
                </div>
                <div className="text-[10px] text-white/60 tabular-nums">
                  {tr(lang, 'مستوى', 'Lv')} {hud.target.level}
                  {hud.target.boss
                    ? ` · ${tr(lang, 'زعيم', 'Boss')}`
                    : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => engine?.cycleTargetPriority()}
                title={tr(
                  lang,
                  'تغيير أولوية الهدف',
                  'Change target priority'
                )}
                className="shrink-0 rounded-md border border-[#ff6a5a]/45 bg-black/30 px-1.5 py-0.5 text-[9px] font-bold text-[#ffd0c8] transition hover:border-[#ff8a7a] active:scale-95"
              >
                🎯 {priorityLabel}
              </button>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
              <div
                className="h-full bg-[#ff5a4a] transition-all duration-150"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(
                      100,
                      (hud.target.hp / Math.max(1, hud.target.maxHp)) * 100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="mt-0.5 text-right text-[10px] font-semibold text-white/75 tabular-nums">
              {hud.target.hp}/{hud.target.maxHp}
            </div>
          </div>
        )}

        {/* Navigation Strip */}
        <div className="pointer-events-auto flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onOpenModal({ view: 'quests' })}
            className="relative flex items-center gap-1.5 rounded-lg border border-[#e8b04a]/45 bg-[#0d1720]/90 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#e8b04a] hover:bg-[#152432] active:scale-95"
          >
            <ScrollText className="h-3.5 w-3.5 text-[#ffd45e]" />
            <span>{tr(lang, 'المهام', 'Quests')}</span>
            {questBadgeCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e8b04a] px-1 text-[10px] font-extrabold text-[#141008] tabular-nums">
                {questBadgeCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenModal({ view: 'skills' })}
            className="relative flex items-center gap-1.5 rounded-lg border border-[#e8b04a]/45 bg-[#0d1720]/90 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-[#e8b04a] hover:bg-[#152432] active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#58c8ff]" />
            <span>{tr(lang, 'المهارات', 'Skills')}</span>
            {save.skillPoints > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#45e696] px-1 text-[10px] font-extrabold text-[#0b1812] tabular-nums">
                {save.skillPoints}
              </span>
            )}
          </button>
        </div>

        {/* Pinned Quest Tracker */}
        {trackedDef && trackedProg && (
          <div className="pointer-events-auto w-[198px] rounded-xl border border-white/12 bg-[#0d1720]/85 px-3 py-2 shadow-md sm:w-[224px]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenModal({ view: 'quests' })}
                className="truncate text-right text-xs font-bold text-[#ffd45e] hover:underline"
              >
                {trackedDef.title}
              </button>
              <button
                type="button"
                onClick={() => setTrackerOpen((v) => !v)}
                className="text-[10px] text-white/60 hover:text-white"
              >
                {trackerOpen ? tr(lang, 'إخفاء', 'Hide') : tr(lang, 'عرض', 'Show')}
              </button>
            </div>
            {trackerOpen && (
              <div className="mt-1.5 space-y-1">
                {trackedDef.objectives.map((obj) => {
                  const cur = trackedProg.counts[obj.id] || 0;
                  const done = cur >= obj.required;
                  return (
                    <div
                      key={obj.id}
                      className={`flex items-center justify-between text-[11px] ${
                        done ? 'text-[#7fd08a]' : 'text-white/85'
                      }`}
                    >
                      <span className="truncate">{obj.label}</span>
                      <span className="font-bold tabular-nums">
                        {cur}/{obj.required}
                      </span>
                    </div>
                  );
                })}
                {trackedReady && (
                  <div className="pt-0.5 text-[10px] font-bold text-[#45e696]">
                    {tr(lang, 'جاهزة للتسليم! عُد لصاحب المهمة', 'Ready! Return to quest giver')}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM LEFT: Optional LDOE Analog Joystick + AUTO + Crouch */}
      <div className="pointer-events-none absolute bottom-4 left-4 flex items-end gap-2.5 sm:bottom-5 sm:left-5">
        {showJoystick && (
          <div className="pointer-events-auto flex flex-col items-center gap-1">
            <LdoeJoystick
              disabled={hud.dead}
              onMove={(sx, sy) => engine?.setAnalogInput(sx, sy)}
            />
            <span className="hidden text-[10px] font-medium text-white/60 sm:block">
              {tr(lang, 'اسحب أو WASD', 'Drag or WASD')}
            </span>
          </div>
        )}

        <div className="pointer-events-auto mb-2 flex flex-col gap-2">
          {!hud.indoors && (
            <button
              type="button"
              disabled={hud.dead}
              onClick={() => engine?.toggleAutoMode()}
              title={tr(lang, 'تفعيل/إيقاف الجمع والقتال التلقائي (T)', 'Toggle Auto Gather & Combat (T)')}
              className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-[10px] font-extrabold transition active:scale-95 disabled:opacity-40 ${
                hud.autoMode
                  ? 'border-[#45e696] bg-[#143326] text-[#45e696] shadow-[0_0_16px_rgba(69,230,150,0.4)]'
                  : 'border-white/25 bg-[#0d1720]/90 text-white/85 hover:border-[#e8b04a]'
              }`}
            >
              <RotateCw
                className={`h-4 w-4 ${hud.autoMode ? 'animate-spin' : ''}`}
              />
              <span className="leading-tight">AUTO</span>
              <span className="absolute -bottom-1 rounded bg-[#0d1720] px-1 text-[8px] font-bold text-white/70 ring-1 ring-white/20">
                T
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={hud.dead}
            onClick={() => engine?.toggleCrouch()}
            title={tr(lang, 'التسلل: سرعة 45%، مدى اكتشاف الأعداء 20%، وضربة مباغتة +25% (C)', 'Sneak: 45% speed, 20% enemy detection range, +25% ambush damage (C)')}
            className={`relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold transition active:scale-95 disabled:opacity-40 ${
              hud.crouching
                ? 'border-[#ffd45e] bg-[#2a1f0b] text-[#ffd45e]'
                : 'border-white/25 bg-[#0d1720]/90 text-white/85 hover:border-[#ffd45e]'
            }`}
          >
            <Footprints className="h-4 w-4" />
            <span className="leading-tight">{tr(lang, 'تسلل', 'Sneak')}</span>
            <span className="absolute -bottom-1 rounded bg-[#0d1720] px-1 text-[8px] font-bold text-white/70 ring-1 ring-white/20">
              C
            </span>
          </button>
        </div>
      </div>

      {/* BOTTOM RIGHT: LDOE Combat & Survival Cluster (Skills + Quick Pocket + Bag + Interact + Primary Attack) */}
      <div className="pointer-events-none absolute right-4 bottom-4 flex flex-col items-end gap-2 sm:right-5 sm:bottom-5">
        {/* Upper Row: Ultimate + 3 Active Skills (Outdoors) + Interact Hand */}
        <div className="pointer-events-auto flex items-end gap-2">
          {!hud.indoors && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => engine?.triggerUltimate()}
                disabled={!ultReady || hud.dead}
                title={`${ultTitle} (4 / R)`}
                className={`relative flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 transition active:scale-95 sm:h-14 sm:w-14 ${
                  ultReady && !hud.dead
                    ? 'border-[#ffd45e] bg-[#2a1d0b]/95 text-[#ffd45e] shadow-[0_0_18px_rgba(255,212,94,0.45)]'
                    : 'border-white/25 bg-[#0d1720]/90 text-white/65 opacity-80'
                }`}
              >
                <Zap className="h-4 w-4" />
                <span className="max-w-[46px] truncate text-[9px] font-bold leading-tight">
                  {ultTitle}
                </span>
                {!ultReady && (
                  <span className="text-[8px] font-bold text-[#ffd45e] tabular-nums">
                    {hud.ultCharge}%
                  </span>
                )}
                <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1 text-[9px] font-bold text-[#ffd45e] ring-1 ring-white/20">
                  4
                </span>
              </button>

              {save.equippedSkills.map((skillId: ActiveSkillId, idx) => {
                const def = tSkill(lang, skillId);
                if (!def) return null;
                const rank = save.skillRanks[skillId] || 0;
                const cdMs = hud.skillCooldowns[skillId] || 0;
                const lowResource = hud.resource < def.cost;
                const disabled = hud.dead || rank <= 0 || cdMs > 0 || lowResource;
                return (
                  <button
                    key={`${skillId}-${idx}`}
                    type="button"
                    onClick={() => engine?.triggerSkill(skillId)}
                    disabled={disabled}
                    title={`${def.name} (${def.cost} ${isMana ? tr(lang, 'مانا', 'Mana') : tr(lang, 'هالة', 'Aura')})`}
                    className="relative flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 border-[#e8b04a]/80 bg-[#0d1720]/90 text-white transition hover:bg-[#172736] active:scale-95 disabled:opacity-45 sm:h-13 sm:w-13"
                  >
                    <span className="text-sm leading-none">{def.icon}</span>
                    <span className="mt-0.5 max-w-[42px] truncate text-[9px] font-bold">
                      {def.name}
                    </span>
                    <span
                      className={`text-[8px] font-bold tabular-nums ${
                        lowResource
                          ? 'text-[#ff786e]'
                          : isMana
                          ? 'text-[#43b9f5]'
                          : 'text-[#ffb340]'
                      }`}
                    >
                      {def.cost}
                    </span>
                    {cdMs > 0 && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/75 text-[11px] font-extrabold text-[#ffd45e] tabular-nums">
                        {Math.ceil(cdMs / 1000)}{tr(lang, 'ث', 's')}
                      </span>
                    )}
                    <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1 text-[9px] font-bold text-white/75 ring-1 ring-white/20">
                      {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Contextual Interact / Smart Gather Hand Button (LDOE Hand icon) */}
          <button
            type="button"
            disabled={hud.dead}
            onClick={() => engine?.triggerContextAction()}
            title={hud.interactPrompt || tr(lang, 'تفاعل أو جمع أقرب مورد (E / Space)', 'Interact or gather nearest resource (E / Space)')}
            className={`relative flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 transition active:scale-95 disabled:opacity-40 sm:h-15 sm:w-15 ${
              hud.interactPrompt
                ? 'border-[#ffd45e] bg-[#2a1f0b] text-[#ffd45e] shadow-[0_0_16px_rgba(255,212,94,0.35)]'
                : 'border-[#7fd08a]/75 bg-[#0d1720]/90 text-[#7fd08a] hover:border-[#7fd08a]'
            }`}
          >
            <Hand className="h-5 w-5" />
            <span className="text-[9px] font-bold">{tr(lang, 'تفاعل', 'Interact')}</span>
            <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1 text-[9px] font-bold text-white/80 ring-1 ring-white/20">
              E
            </span>
          </button>
        </div>

        {/* Lower Row: Backpack + Quick-Pocket + Large Primary Attack */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* LDOE Backpack Button (B) */}
          <button
            type="button"
            onClick={() => onOpenModal({ view: 'bag' })}
            title={tr(lang, 'الحقيبة والشخصية (B)', 'Backpack & Gear (B)')}
            className="relative flex h-13 w-13 flex-col items-center justify-center rounded-2xl border-2 border-[#e8b04a]/75 bg-[#0d1720]/95 text-white transition hover:border-[#ffd45e] hover:bg-[#172736] active:scale-95 sm:h-14 sm:w-14"
          >
            <Backpack className="h-5 w-5 text-[#e8b04a]" />
            <span className="text-[9px] font-bold text-white/90">{tr(lang, 'الحقيبة', 'Bag')}</span>
            <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1 text-[9px] font-bold text-white/75 ring-1 ring-white/20">
              B
            </span>
          </button>

          {/* LDOE Quick-Pocket Consumable Slot (F) */}
          <button
            type="button"
            disabled={hud.dead}
            onClick={() => {
              if (!pocketId || pocketCount <= 0) {
                onOpenModal({ view: 'bag' });
              } else {
                engine?.triggerQuickPocket();
              }
            }}
            title={
              pocketId
                ? `${tr(lang, 'الجيب السريع', 'Quick Pocket')}: ${tItem(lang, pocketId)} (F)`
                : tr(lang, 'اضغط لاختيار أي مستهلك من الحقيبة', 'Choose any consumable from Bag')
            }
            className={`relative flex h-13 w-13 flex-col items-center justify-center rounded-2xl border-2 transition active:scale-95 disabled:opacity-40 sm:h-14 sm:w-14 ${
              pocketId && pocketCount > 0
                ? 'border-[#45e696]/75 bg-[#0d1720]/95 text-white hover:border-[#45e696]'
                : 'border-dashed border-white/25 bg-[#0d1720]/80 text-white/50 hover:border-white/50'
            }`}
          >
            {pocketId ? (
              <>
                <span className="text-lg leading-none">{ICON[pocketId]}</span>
                <span className="mt-0.5 text-[10px] font-extrabold text-[#ffd45e] tabular-nums">
                  ×{pocketCount}
                </span>
              </>
            ) : (
              <span className="text-[9px] font-semibold">{tr(lang, 'جيب فارغ', 'Empty')}</span>
            )}
            <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1 text-[9px] font-bold text-white/75 ring-1 ring-white/20">
              F
            </span>
          </button>

          {/* Large Primary Attack Button (Q) */}
          {!hud.indoors && (
            <button
              type="button"
              onClick={() => engine?.triggerBasicAttack()}
              disabled={hud.dead}
              title={`${weaponDef.basicName} (Q)`}
              className="relative flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-[#ffd45e] bg-[#241b0e]/95 text-white shadow-[0_0_20px_rgba(232,176,74,0.3)] transition hover:bg-[#312412] active:scale-95 disabled:opacity-45 sm:h-18 sm:w-18"
            >
              <span className="text-xl leading-none">{weaponDef.icon}</span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[10px] font-extrabold text-[#ffd45e]">
                <Swords className="h-3 w-3" />
                {tr(lang, 'هجوم', 'Attack')}
              </span>
              <span className="absolute -bottom-1.5 rounded bg-[#0d1720] px-1.5 text-[9px] font-extrabold text-[#ffd45e] ring-1 ring-[#ffd45e]/40">
                Q
              </span>
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM CENTER: Contextual Interact Banner & Hint Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-1.5 px-4">
        {hud.interactPrompt && (
          <button
            type="button"
            onClick={() => engine?.triggerContextAction()}
            className="pointer-events-auto rounded-2xl border-2 border-[#ffd45e] bg-[#0d1720]/95 px-4 py-2 text-xs font-bold text-white shadow-xl transition hover:bg-[#182838] active:scale-95 sm:text-sm"
          >
            {hud.interactPrompt}
          </button>
        )}

        <div className="max-w-[44vw] truncate rounded-xl border border-white/12 bg-[#0d1720]/90 px-3.5 py-1.5 text-center text-[11px] font-medium text-white/95 shadow-md sm:max-w-[460px] sm:text-xs">
          {hud.hint}
        </div>
      </div>
    </div>
  );
};
