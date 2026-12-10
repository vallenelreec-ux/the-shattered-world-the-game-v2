import React, { Suspense, lazy, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LogOut,
  Plus,
  Shield,
  Swords,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import {
  addCharacterSlot,
  createLocalAccount,
  deleteCharacterSlot,
  loginLocalAccount,
} from '../game/accounts';
import type { CharacterSlot, LocalAccount } from '../game/accounts';
import { CLASSES as GAME_CLASSES, TIER_GEAR_SPECS, WEAPONS } from '../game/data';
import { getLevelOneClassStats } from '../game/derivedStats';
import { tClass, tPassive } from '../game/i18n';
import { CLASSES } from '../gameplay/classes';
import type { ClassId } from '../gameplay/classes';

const ClassModelPreview = lazy(() =>
  import('./ClassModelPreview').then((m) => ({ default: m.ClassModelPreview }))
);

interface StartScreenProps {
  onEnterCharacter: (character: CharacterSlot, language: 'ar' | 'en') => void;
  language?: 'ar' | 'en';
  onLanguageChange?: (language: 'ar' | 'en') => void;
  hidden?: boolean;
}

type Page = 'login' | 'register' | 'characters' | 'new-character';

const fieldClass =
  'w-full rounded-xl border border-white/15 bg-black/25 px-3.5 py-3 text-sm text-white outline-none placeholder:text-white/40 focus:border-[#e8b04a]';
const buttonClass =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#e8b04a] px-4 py-2.5 text-sm font-extrabold text-[#17130b] transition hover:bg-[#f3c360] disabled:cursor-not-allowed disabled:opacity-45';

function localizeError(message: string, isEn: boolean) {
  if (isEn) return message;
  if (message.includes('3 and 24')) return 'يجب أن يكون اسم الحساب بين 3 و24 حرفاً.';
  if (message.includes('at least 6')) return 'يجب أن تحتوي كلمة المرور على 6 أحرف على الأقل.';
  if (message.includes('at most 128')) return 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً).';
  if (message.includes('already exists')) return 'اسم الحساب مسجّل بالفعل على هذا الجهاز.';
  if (message.includes('incorrect')) return 'اسم الحساب أو كلمة المرور غير صحيحة.';
  if (message.includes('maximum of 3')) return 'وصلت إلى الحد الأقصى: 3 شخصيات في الحساب.';
  if (message.includes('Character name')) return 'يجب أن يكون اسم الشخصية بين حرف واحد و24 حرفاً.';
  if (message.includes('not found')) return 'تعذّر العثور على هذه الشخصية في الحساب.';
  if (message.includes('sign in again')) return 'يُرجى تسجيل الدخول مجدداً للمتابعة.';
  return 'تعذّر حفظ البيانات في هذا المتصفح.';
}

function classStatsAtLevelOne(id: ClassId) {
  const def = GAME_CLASSES.find((entry) => entry.id === id) || GAME_CLASSES[0];
  return getLevelOneClassStats(def, WEAPONS[def.preferredWeapon], TIER_GEAR_SPECS);
}

export const StartScreen: React.FC<StartScreenProps> = ({
  onEnterCharacter,
  language,
  onLanguageChange,
  hidden = false,
}) => {
  const [page, setPage] = useState<Page>('login');
  const [account, setAccount] = useState<LocalAccount | null>(null);
  const [localLanguage, setLocalLanguage] = useState<'ar' | 'en'>('ar');
  const activeLanguage = language ?? localLanguage;
  const isEn = activeLanguage === 'en';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [classId, setClassId] = useState<ClassId>('knight');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const tr = (ar: string, en: string) => (isEn ? en : ar);
  const navigate = (next: Page) => {
    setError('');
    setConfirmDeleteId(null);
    setPage(next);
  };

  const submitAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (page === 'register' && password !== confirmPassword) {
      setError(tr('كلمتا المرور غير متطابقتين.', 'Passwords do not match.'));
      return;
    }
    setBusy(true);
    const result =
      page === 'register'
        ? await createLocalAccount(username, password)
        : await loginLocalAccount(username, password);
    setBusy(false);
    if ('error' in result) {
      setError(localizeError(result.error, isEn));
      return;
    }
    setAccount(result.account);
    setPassword('');
    setConfirmPassword('');
    navigate('characters');
  };

  const createCharacter = (event: React.FormEvent) => {
    event.preventDefault();
    if (!account) return;
    const result = addCharacterSlot(account.id, characterName, classId);
    if ('error' in result) {
      setError(localizeError(result.error, isEn));
      return;
    }
    const slot = result.account.characters[result.account.characters.length - 1];
    setAccount(result.account);
    onEnterCharacter(slot, activeLanguage);
  };

  const confirmDeleteCharacter = (characterId: string) => {
    if (!account) return;
    const result = deleteCharacterSlot(account.id, characterId);
    if ('error' in result) {
      setError(localizeError(result.error, isEn));
      return;
    }
    setAccount(result.account);
    setConfirmDeleteId(null);
    setError('');
  };

  const signOut = () => {
    setAccount(null);
    setUsername('');
    setPassword('');
    setCharacterName('');
    navigate('login');
  };

  const currentClassName = (id: ClassId | null) =>
    id ? tClass(isEn ? 'en' : 'ar', id).name : tr('مغامر', 'Adventurer');

  const savedCharacterInfo = (
    character: CharacterSlot
  ): { classId: ClassId | null; level: number } => {
    let resolvedClass: ClassId | null = character.classId;
    let level = 1;
    try {
      const saved = JSON.parse(localStorage.getItem(character.saveKey) || '{}') as {
        playerClass?: string;
        playerLevel?: number;
      };
      if (!resolvedClass && ['knight', 'assassin', 'mage'].includes(saved.playerClass || '')) {
        resolvedClass = saved.playerClass as ClassId;
      }
      if (typeof saved.playerLevel === 'number' && Number.isFinite(saved.playerLevel)) {
        level = Math.max(1, Math.floor(saved.playerLevel));
      }
    } catch {
      // Ignore malformed local save previews.
    }
    return { classId: resolvedClass, level };
  };

  const selectedMeta = CLASSES.find((entry) => entry.id === classId) || CLASSES[0];
  const selectedI18n = tClass(isEn ? 'en' : 'ar', selectedMeta.id);
  const selectedPassive = tPassive(isEn ? 'en' : 'ar', selectedMeta.id);
  const selectedStats = classStatsAtLevelOne(selectedMeta.id);

  return (
    <section
      dir={isEn ? 'ltr' : 'rtl'}
      className={`fixed inset-0 z-50 flex min-h-screen items-center justify-center overflow-y-auto bg-[#0b141b] px-4 py-8 text-[#f2f6f4] ${hidden ? 'hidden' : ''}`}
      style={{
        display: hidden ? 'none' : undefined,
        backgroundImage:
          'radial-gradient(ellipse at 50% 0%, rgba(232,176,74,.16), transparent 50%), radial-gradient(ellipse at 100% 100%, rgba(49,139,119,.12), transparent 44%)',
      }}
    >
      <div className="w-full max-w-4xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#e8b04a]/45 bg-[#e8b04a]/10 text-[#ffd45e]">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-black tracking-wide text-white">Shattered World</p>
              <p className="text-xs text-white/55">
                {tr('اختر شخصيتك وابدأ المغامرة', 'Choose a character and begin')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextLanguage = isEn ? 'ar' : 'en';
              if (onLanguageChange) onLanguageChange(nextLanguage);
              else setLocalLanguage(nextLanguage);
            }}
            className="min-h-[44px] rounded-lg border border-white/15 px-3.5 py-2 text-xs font-bold text-white/75 hover:border-white/35"
          >
            {isEn ? 'العربية' : 'English'}
          </button>
        </div>

        <div className="rounded-2xl border border-white/12 bg-[#13202a]/95 p-5 shadow-2xl sm:p-7">
          {(page === 'login' || page === 'register') && (
            <form className="mx-auto max-w-md space-y-4" onSubmit={submitAccount}>
              <div className="mb-5 text-center">
                <UserRound className="mx-auto mb-2 h-8 w-8 text-[#e8b04a]" />
                <h1 className="text-xl font-extrabold text-white">
                  {page === 'register'
                    ? tr('إنشاء حساب محلي', 'Create a Local Account')
                    : tr('تسجيل الدخول', 'Log In')}
                </h1>
                <p className="mt-2 text-xs leading-relaxed text-white/55">
                  {tr(
                    'هذا حساب محلي لتنظيم الحفظ في هذا الجهاز والمتصفح فقط؛ لا يوجد خادم ولا مزامنة بين الأجهزة.',
                    'This is a local profile for organizing saves in this browser. There is no server account or cross-device sync.'
                  )}
                </p>
              </div>
              <label className="block space-y-1.5 text-xs font-semibold text-white/75">
                <span>{tr('اسم الحساب', 'Account Name')}</span>
                <input
                  className={fieldClass}
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  minLength={3}
                  maxLength={24}
                  required
                />
              </label>
              <label className="block space-y-1.5 text-xs font-semibold text-white/75">
                <span>{tr('كلمة المرور', 'Password')}</span>
                <input
                  className={fieldClass}
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete={page === 'register' ? 'new-password' : 'current-password'}
                  minLength={6}
                  maxLength={128}
                  required
                />
              </label>
              {page === 'register' && (
                <label className="block space-y-1.5 text-xs font-semibold text-white/75">
                  <span>{tr('تأكيد كلمة المرور', 'Confirm Password')}</span>
                  <input
                    className={fieldClass}
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    maxLength={128}
                    required
                  />
                </label>
              )}
              {error && (
                <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>
              )}
              <button type="submit" disabled={busy} className={`${buttonClass} w-full`}>
                {busy
                  ? tr('يرجى الانتظار...', 'Please wait...')
                  : page === 'register'
                    ? tr('إنشاء الحساب', 'Create Account')
                    : tr('دخول', 'Log In')}
              </button>
              <button
                type="button"
                onClick={() => navigate(page === 'register' ? 'login' : 'register')}
                className="min-h-[44px] w-full rounded-xl border border-white/12 px-4 py-3 text-sm font-bold text-white/75 hover:bg-white/5"
              >
                {page === 'register'
                  ? tr('لديّ حساب — تسجيل الدخول', 'I have an account — Log In')
                  : tr('إنشاء حساب جديد', 'Create a new account')}
              </button>
            </form>
          )}

          {page === 'characters' && account && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#e8b04a]">
                    {tr('الحساب', 'Account')}
                  </p>
                  <h1 className="mt-1 text-xl font-extrabold text-white">{account.username}</h1>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-bold text-white/70 hover:border-white/35"
                >
                  <LogOut className="h-4 w-4" /> {tr('تسجيل الخروج', 'Log Out')}
                </button>
              </div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="flex items-center gap-2 font-bold text-white">
                  <Users className="h-4 w-4 text-[#e8b04a]" />
                  {tr('اختر الشخصية', 'Choose a Character')}
                </h2>
                <span className="text-xs font-bold text-white/55 tabular-nums">
                  {account.characters.length}/3
                </span>
              </div>
              {account.characters.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/20 p-6 text-center text-sm text-white/60">
                  {tr('لا توجد شخصيات بعد. أنشئ أول شخصية لك.', 'No characters yet. Create your first character.')}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {account.characters.map((character) => {
                    const { classId: selectedClass, level } = savedCharacterInfo(character);
                    const meta = selectedClass
                      ? CLASSES.find((entry) => entry.id === selectedClass)
                      : null;
                    const confirming = confirmDeleteId === character.id;
                    return (
                      <article
                        key={character.id}
                        className="flex min-h-52 flex-col rounded-xl border border-white/12 bg-black/20 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <span className="text-3xl">{meta?.icon || '🧭'}</span>
                          <div className="flex items-center gap-2">
                            {character.legacy && (
                              <span className="rounded-md border border-[#e8b04a]/35 bg-[#e8b04a]/10 px-2 py-0.5 text-[10px] font-bold text-[#ffd45e]">
                                {tr('الحفظ السابق', 'Previous Save')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId(confirming ? null : character.id)
                              }
                              aria-label={tr('حذف الشخصية', 'Delete character')}
                              title={tr('حذف الشخصية', 'Delete character')}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-black/25 text-white/55 transition hover:border-red-400/50 hover:text-red-300"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <h3 className="font-extrabold text-white">
                          {character.legacy
                            ? tr('الشخصية السابقة', 'Previous Character')
                            : character.name}
                        </h3>
                        <p className="mt-1 text-xs text-white/65 tabular-nums">
                          {currentClassName(selectedClass)} · Lv {level}
                        </p>

                        {confirming ? (
                          <div className="mt-auto space-y-2 rounded-lg border border-red-400/35 bg-red-950/35 p-2.5">
                            <p className="text-[11px] leading-snug text-red-200">
                              {tr(
                                'حذف هذه الشخصية وحفظها نهائياً؟',
                                'Delete this character and its save permanently?'
                              )}
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => confirmDeleteCharacter(character.id)}
                                className="min-h-[38px] flex-1 rounded-lg border border-red-400/50 bg-red-500/25 px-2 py-1.5 text-xs font-bold text-red-100 hover:bg-red-500/35"
                              >
                                {tr('تأكيد الحذف', 'Delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[38px] flex-1 rounded-lg border border-white/15 bg-black/30 px-2 py-1.5 text-xs font-bold text-white/75 hover:bg-white/10"
                              >
                                {tr('إلغاء', 'Cancel')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onEnterCharacter(character, activeLanguage)}
                            className={`${buttonClass} mt-auto w-full py-2.5`}
                          >
                            {tr('دخول للعالم', 'Enter World')}
                            {isEn ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
              {error && (
                <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <p className="text-xs text-white/55">
                  {tr(
                    'كل شخصية تملك تقدماً وحفظاً مستقلاً.',
                    'Every character has an independent save and progression.'
                  )}
                </p>
                <button
                  type="button"
                  disabled={account.characters.length >= 3}
                  onClick={() => {
                    setCharacterName('');
                    setError('');
                    navigate('new-character');
                  }}
                  className={buttonClass}
                >
                  <Plus className="h-4 w-4" />
                  {tr('شخصية جديدة', 'New Character')}
                  <span className="text-xs opacity-75 tabular-nums">
                    ({account.characters.length}/3)
                  </span>
                </button>
              </div>
              {account.characters.length >= 3 && (
                <p className="text-end text-xs text-[#ffd45e]/80">
                  {tr(
                    'وصل هذا الحساب إلى الحد الأقصى (3 شخصيات).',
                    'This account has reached the 3-character limit.'
                  )}
                </p>
              )}
            </div>
          )}

          {page === 'new-character' && account && (
            <form className="space-y-5" onSubmit={createCharacter}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('characters')}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 text-white/75 hover:bg-white/5"
                  aria-label={tr('رجوع', 'Back')}
                >
                  {isEn ? <ArrowLeft className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                </button>
                <div>
                  <h1 className="text-xl font-extrabold text-white">
                    {tr('إنشاء شخصية جديدة', 'Create a New Character')}
                  </h1>
                  <p className="mt-1 text-xs text-white/55 tabular-nums">
                    {tr(
                      `الخانات المتوفرة: ${3 - account.characters.length}`,
                      `Slots available: ${3 - account.characters.length}`
                    )}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
                {/* Single featured 3D preview + selected class summary */}
                <div className="flex flex-col rounded-xl border border-white/12 bg-[#0c161e] p-3">
                  <div
                    className="relative overflow-hidden rounded-lg border border-white/10 bg-[#091118]"
                    style={{
                      backgroundImage: `radial-gradient(circle at 50% 42%, ${selectedMeta.accent}24, transparent 70%)`,
                    }}
                  >
                    <Suspense
                      fallback={
                        <div className="grid h-52 w-full place-items-center text-xs text-white/45">
                          {tr('جارٍ تحميل العرض ثلاثي الأبعاد...', 'Loading 3D preview...')}
                        </div>
                      }
                    >
                      <ClassModelPreview
                        modelUrl={selectedMeta.modelUrl}
                        weaponNode={selectedMeta.weaponNode}
                        className="h-52 w-full"
                      />
                    </Suspense>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-base font-extrabold"
                        style={{ color: selectedMeta.accent }}
                      >
                        {selectedI18n.name}
                      </span>
                      <span className="text-[11px] font-bold text-white/65">
                        {selectedI18n.resourceLabel}
                      </span>
                    </div>
                    <p className="text-xs leading-snug text-white/70">
                      {isEn ? selectedI18n.identity : selectedMeta.description}
                    </p>
                    <div className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-[#ffd45e]">
                      <Swords className="h-3.5 w-3.5 shrink-0" />
                      <span>{selectedI18n.weaponName}</span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#7fd08a]">
                      {selectedPassive.icon} {selectedPassive.name}: {selectedPassive.shortDesc}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2 text-[11px] tabular-nums">
                      <div>
                        <span className="block text-[10px] text-white/45">HP</span>
                        <span className="font-bold text-white/95">{selectedStats.maxHp}</span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-white/45">{tr('هجوم', 'ATK')}</span>
                        <span className="font-bold text-white/95">
                          {selectedStats.basicAttackBaseDamage + selectedStats.attackBonus}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-white/45">{tr('دفاع', 'DEF')}</span>
                        <span className="font-bold text-white/95">{selectedStats.defense}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="block space-y-1.5 text-xs font-semibold text-white/75">
                    <span>{tr('اسم الشخصية', 'Character Name')}</span>
                    <input
                      className={fieldClass}
                      value={characterName}
                      onChange={(event) => setCharacterName(event.target.value)}
                      maxLength={24}
                      required
                      autoFocus
                    />
                  </label>

                  <div>
                    <p className="mb-2.5 text-xs font-bold text-white/75">
                      {tr('اختر الفئة', 'Choose a Class')}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {CLASSES.map((meta) => {
                        const cls = tClass(isEn ? 'en' : 'ar', meta.id);
                        const stats = classStatsAtLevelOne(meta.id);
                        const selected = classId === meta.id;
                        return (
                          <button
                            key={meta.id}
                            type="button"
                            onClick={() => setClassId(meta.id)}
                            className={`flex flex-col rounded-xl border p-3.5 text-start transition ${
                              selected
                                ? 'border-[#e8b04a] bg-[#e8b04a]/10'
                                : 'border-white/12 bg-black/20 hover:border-white/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-2xl">{meta.icon}</span>
                              <span className="rounded-md border border-white/12 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/75">
                                {cls.resourceLabel}
                              </span>
                            </div>
                            <span
                              className="mt-2 block font-extrabold"
                              style={{ color: meta.accent }}
                            >
                              {cls.name}
                            </span>
                            <span className="mt-1 block text-xs text-white/60">
                              {isEn ? cls.identity : meta.tagline}
                            </span>
                            <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5 text-[11px] tabular-nums">
                              <div className="rounded-lg bg-black/25 px-2 py-1">
                                <span className="block text-[10px] text-white/45">HP</span>
                                <span className="font-bold text-white/90">{stats.maxHp}</span>
                              </div>
                              <div className="rounded-lg bg-black/25 px-2 py-1">
                                <span className="block text-[10px] text-white/45">
                                  {tr('هجوم', 'ATK')}
                                </span>
                                <span className="font-bold text-white/90">
                                  {stats.basicAttackBaseDamage + stats.attackBonus}
                                </span>
                              </div>
                              <div className="rounded-lg bg-black/25 px-2 py-1">
                                <span className="block text-[10px] text-white/45">
                                  {tr('دفاع', 'DEF')}
                                </span>
                                <span className="font-bold text-white/90">{stats.defense}</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-200">{error}</p>
              )}
              <button
                type="submit"
                disabled={account.characters.length >= 3}
                className={buttonClass}
              >
                <Plus className="h-4 w-4" />
                {tr('إنشاء الشخصية وبدء اللعب', 'Create Character & Play')}
              </button>
            </form>
          )}
        </div>
        <p className="mt-4 text-center text-[11px] text-white/35">
          {tr('اللعبة من إنجاز يوسف كرمد', 'Game created by Youssef Karmad')}
        </p>
      </div>
    </section>
  );
};

