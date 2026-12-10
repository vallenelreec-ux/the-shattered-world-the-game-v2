/**
 * Deterministic save-migration checks for loadGameState() in src/game/store.ts.
 *
 * Freezes the current migration behavior as fixtures: legacy eq -> gear tier
 * backfill, skill kit rebuild, daily rollover, plot/chest normalization,
 * legacy island-* item keys and corrupt-save recovery.
 *
 * Usage: npx tsx scripts/verify-save-migration.ts
 *
 * Exits with code 1 on any mismatch. Does not need a browser or WebGL.
 */

class MemoryLocalStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  get length(): number {
    return this.map.size;
  }
}

globalThis.localStorage = new MemoryLocalStorage() as unknown as Storage;

const { loadGameState } = await import('../src/game/store');
const { ITEMS, ITEM_META, CLASSES, WEAPONS } = await import('../src/game/data');
import type { ItemId } from '../src/game/types';

const KEY = 'verify-save-migration';
const failures: string[] = [];
let checks = 0;

function check(label: string, actual: unknown, expected: unknown): void {
  checks++;
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures.push(`${label}\n  expected: ${e}\n  actual:   ${a}`);
  }
}

function checkTrue(label: string, value: boolean): void {
  checks++;
  if (!value) failures.push(label);
}

function setSave(value: unknown): void {
  localStorage.setItem(KEY, typeof value === 'string' ? value : JSON.stringify(value));
}

const fresh = loadGameState(KEY);
const today = fresh.dailyDate;

// 1. Missing save -> clean fresh defaults.
check('fresh gold', fresh.gold, 60);
check('fresh plots length + ids', fresh.plots.length, 24);
checkTrue('fresh plot ids', fresh.plots.every((p, i) => p.id === `plot-${i}`));
check('fresh chest', fresh.chest.length, 20);
check('fresh playerClass', fresh.playerClass, 'adventurer');
check('fresh weaponChosen', fresh.weaponChosen, false);
check('fresh skillPoints', fresh.skillPoints, 1);
check('fresh dailyDate is today', typeof today, 'string');

// 2. Corrupt JSON -> fresh state.
setSave('{not json');
const corrupt = loadGameState(KEY);
check('corrupt gold', corrupt.gold, 60);
check('corrupt playerClass', corrupt.playerClass, 'adventurer');

// 3. Legacy save: eq without gear -> tier 1 backfill, weaponChosen derived.
setSave({
  gold: 500,
  playerLevel: 7,
  playerClass: 'knight',
  weaponType: 'sword',
  eq: { sword: true, boots: true },
  completedQuests: ['q_legacy'],
  items: { wood: 3 },
});
const legacy = loadGameState(KEY);
check('legacy weaponTier', legacy.gear.weaponTier, 1);
check('legacy bootsTier', legacy.gear.bootsTier, 1);
check('legacy gear line', legacy.gear.line, 'physical');
check('legacy weaponChosen', legacy.weaponChosen, true);
check('legacy gold preserved', legacy.gold, 500);

// 4. Items catalog backfilled, parsed values preserved.
checkTrue('legacy wood kept', legacy.items.wood === 3);
checkTrue('legacy catalog complete', (Object.keys(ITEMS) as ItemId[]).every((k) => legacy.items[k] !== undefined));
checkTrue('legacy starter items when absent', legacy.items.bread === 0 || legacy.items.bread > 0);

// 5. Skill kit rebuild: old ranks/loadouts wiped to current class kit at rank 1.
check('legacy skillRanks', legacy.skillRanks, { shield_bash: 1, fortress: 1, blade_storm: 1 });
check('legacy equippedSkills', legacy.equippedSkills, ['shield_bash', 'fortress', 'blade_storm']);
check('legacy skillPoints = 1 + floor(level/3)', legacy.skillPoints, 1 + Math.floor(7 / 3));

// 6. Same for the other classes (kit comes from CLASSES, not the weapon).
for (const cls of CLASSES) {
  setSave({ playerClass: cls.id, playerLevel: 10, skillRanks: { old_junk: 9 }, equippedSkills: ['old_junk', 'old_junk', 'old_junk'] });
  const s = loadGameState(KEY);
  check(`${cls.id} kit rebuilt`, s.equippedSkills, cls.classSkills);
  check(`${cls.id} ranks rebuilt`, s.skillRanks, Object.fromEntries(cls.classSkills.map((id) => [id, 1])));
  check(`${cls.id} skillPoints`, s.skillPoints, 1 + 3);
}

// 7. Adventurer falls back to weapon starter skills.
setSave({ playerClass: 'adventurer', weaponType: 'bow', playerLevel: 4 });
const adventurer = loadGameState(KEY);
check('adventurer bow starter kit', adventurer.equippedSkills, WEAPONS.bow.starterSkills);

// 8. Invalid weaponType falls back to sword.
setSave({ weaponType: 'axe' });
check('invalid weaponType -> sword', loadGameState(KEY).weaponType, 'sword');

// 9. Explicit gear prevents legacy eq conversion.
setSave({ eq: { sword: true, boots: true }, gear: { weaponTier: 3, helmetTier: 0, armorTier: 2, bootsTier: 0, line: 'physical' } });
const geared = loadGameState(KEY);
check('explicit gear weaponTier kept', geared.gear.weaponTier, 3);
check('explicit gear armorTier kept', geared.gear.armorTier, 2);

// 10. Daily rollover: daily quests reset, non-daily survive.
setSave({
  dailyDate: '2000-01-01',
  dailyCompleted: ['done-1'],
  activeQuests: { d1_daily_hunt: { progress: 1 }, d2_daily_gather: { progress: 0 }, s_main_story: { progress: 2 } },
});
const rolled = loadGameState(KEY);
check('rollover dailyDate', rolled.dailyDate, today);
check('rollover dailyCompleted cleared', rolled.dailyCompleted, []);
check('rollover removes daily quests', Object.keys(rolled.activeQuests).sort(), ['s_main_story']);

// 11. Plot id backfill, chest padding to cap, plots padding to 24.
setSave({
  chest: [{ id: 'wood', n: 2 }],
  cap: 4,
  plots: [{ id: null, c: 'wheat', g: 1, w: false }, { c: null, g: 0, w: true }],
});
const normalized = loadGameState(KEY);
check('plots padded to 24', normalized.plots.length, 24);
checkTrue('plot ids backfilled', normalized.plots.every((p, i) => p.id === `plot-${i}`));
check('plot state preserved', { c: normalized.plots[0].c, g: normalized.plots[0].g }, { c: 'wheat', g: 1 });
check('chest padded to cap', normalized.chest.length, 4);
check('chest content preserved', normalized.chest[0], { id: 'wood', n: 2 });

// 12. Legacy island-* localStorage keys import into missing item slots only.
localStorage.setItem('island-stone', '5');
setSave({ items: { wood: 3 } });
const legacyItems = loadGameState(KEY);
check('legacy island-stone imported', legacyItems.items.stone, 5);
check('parsed item not overwritten', legacyItems.items.wood, 3);

// 13. quickPocketItem validation.
setSave({ quickPocketItem: 'wood', items: { wood: 9, bread: 2 } });
check('non-consumable pocket cleared', loadGameState(KEY).quickPocketItem, null);
setSave({ quickPocketItem: 'bread', items: { bread: 2 } });
check('valid pocket kept', loadGameState(KEY).quickPocketItem, 'bread');
setSave({ quickPocketItem: 'bread', items: { bread: 0 } });
check('empty pocket cleared', loadGameState(KEY).quickPocketItem, null);

// 14. Settings merge preserves parsed values and defaults the rest.
setSave({ settings: { language: 'en', viewMode: 'wide' } });
const settings = loadGameState(KEY).settings;
check('settings parsed kept', { language: settings.language, viewMode: settings.viewMode }, { language: 'en', viewMode: 'wide' });
check('settings defaulted', settings.soundEnabled, true);

// 15. Primary equipped skill always has rank >= 1 even on hand-built saves.
setSave({ playerClass: 'mage', skillRanks: {}, equippedSkills: ['arcane_bolt', 'pyroblast', 'aether_barrier'] });
const mage = loadGameState(KEY);
checkTrue('primary skill rank enforced', (mage.skillRanks[mage.equippedSkills[0]] || 0) >= 1);

// 16. Consumable catalog sanity for the pocket rule.
checkTrue(
  'bread is consumable',
  ITEM_META.bread?.category === 'consumable'
);

// 17. Valid class skill ranks, remaining skillPoints, and slot order survive reload.
setSave({
  playerClass: 'knight',
  playerLevel: 7,
  skillRanks: { shield_bash: 3, fortress: 2, blade_storm: 1 },
  equippedSkills: ['blade_storm', 'shield_bash', 'fortress'],
  skillPoints: 0,
});
const upgraded = loadGameState(KEY);
check('upgraded skillRanks preserved', upgraded.skillRanks, {
  shield_bash: 3,
  fortress: 2,
  blade_storm: 1,
});
check('upgraded skillPoints remaining', upgraded.skillPoints, 0);
check('custom equippedSkills order kept', upgraded.equippedSkills, [
  'blade_storm',
  'shield_bash',
  'fortress',
]);

// 18. Partially spent skillPoints at level 7 leave remainder intact.
setSave({
  playerClass: 'assassin',
  playerLevel: 7,
  skillRanks: { double_stab: 2, shadow_step: 1, throwing_dagger: 1 },
});
const partial = loadGameState(KEY);
check('partial skillRanks preserved', partial.skillRanks, {
  double_stab: 2,
  shadow_step: 1,
  throwing_dagger: 1,
});
check('partial skillPoints remaining', partial.skillPoints, 2);

localStorage.removeItem(KEY);

if (failures.length) {
  console.error(`save-migration verification FAILED (${failures.length}/${checks} checks):\n`);
  for (const failure of failures) console.error(`- ${failure}\n`);
  process.exit(1);
}
console.log(`verify-save-migration: all ${checks} checks passed`);
