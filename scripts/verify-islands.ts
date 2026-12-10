/**
 * Deterministic verification checks for multi-island travel, boat repair gate,
 * Bag-Only Chest/Farm isolation on Island 2, and pluggable IslandWorldAdapter registry.
 *
 * Usage: npx tsx scripts/verify-islands.ts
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

const { GameStore, loadGameState } = await import('../src/game/store');
const {
  BOAT_REPAIR_COST,
  clearIslandAdapter,
  getIslandDescriptor,
  registerIslandAdapter,
  classifyIslandRegion,
} = await import('../src/world/islandRegistry');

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

// 1. Fresh state starts on Island 1 with boat unrepaired and travel locked.
const store = new GameStore('verify-islands-char');
check('starts on Island 1', store.state.currentIsland, 1);
check('boat initially unrepaired', store.state.boatRepaired, false);
check('isOnHomeIsland initially true', store.isOnHomeIsland(), true);
check('canTravelToIsland(2) blocked before repair', store.canTravelToIsland(2), false);
check('setCurrentIsland(2) blocked before repair', store.setCurrentIsland(2), false);
check('remains on Island 1 after blocked travel', store.state.currentIsland, 1);

// 2. Boat repair rejects partial resources and succeeds when full requirements are met (bag + chest).
check('canRepairBoat false when missing items', store.canRepairBoat(), false);
check('repairBoat false when missing items', store.repairBoat(), false);

store.state.gold = BOAT_REPAIR_COST.gold + 40;
store.state.items.wood = 12;
store.state.chest[0] = { id: 'wood', n: 10 }; // total wood = 22 (req 20)
store.state.items.oak_wood = BOAT_REPAIR_COST.cost.oak_wood || 0;
store.state.items.stone = BOAT_REPAIR_COST.cost.stone || 0;
store.state.items.ore = BOAT_REPAIR_COST.cost.ore || 0;
store.state.items.hide = BOAT_REPAIR_COST.cost.hide || 0;

check('canRepairBoat true with combined bag+chest+gold', store.canRepairBoat(), true);
check('repairBoat succeeds', store.repairBoat(), true);
check('boatRepaired becomes true', store.state.boatRepaired, true);
check('gold deducted accurately', store.state.gold, 40);
check('bag wood depleted first', store.state.items.wood, 0);
check('remaining wood pulled from chest accurately', store.state.chest[0]?.n, 2);
check('second repairBoat call returns false', store.repairBoat(), false);

// Verify persistence across reload.
const afterRepairSave = loadGameState('verify-islands-char');
check('repaired flag persisted', afterRepairSave.boatRepaired, true);
check('island 1 persisted after repair', afterRepairSave.currentIsland, 1);

// 3. Travel to Island 2 unlocks after repair and enforces Bag-Only Chest & Farm policy.
store.state.chest[1] = { id: 'meat', n: 12 }; // only in chest (bag meat = 0)
store.state.chest[2] = { id: 'hide', n: 10 }; // only in chest (bag hide = 0)
store.state.items.meat = 0;
store.state.items.hide = 0;
store.state.items.wood = 5;
store.state.items.s_lettuce = 3;

check('canTravelToIsland(2) true after repair', store.canTravelToIsland(2), true);
check('setCurrentIsland(2) succeeds', store.setCurrentIsland(2), true);
check('state.currentIsland is 2', store.state.currentIsland, 2);
check('isOnHomeIsland false on Island 2', store.isOnHomeIsland(), false);

// Persistence of currentIsland === 2.
const afterTravelSave = loadGameState('verify-islands-char');
check('currentIsland 2 persisted', afterTravelSave.currentIsland, 2);
check('boatRepaired stays true on reload', afterTravelSave.boatRepaired, true);

// Bag-only check: chest has meat=12 and hide=10, bag has 0 -> have() must report 0 on Island 2.
check('have(meat) on Island 2 ignores Island 1 chest', store.have('meat'), 0);
check('have(hide) on Island 2 ignores Island 1 chest', store.have('hide'), 0);
store.spend('meat', 5);
check('spend(meat) on Island 2 leaves chest meat untouched', store.state.chest[1]?.n, 12);
check('bag meat stays 0', store.state.items.meat, 0);

// Cooking on Island 2 requires bag items only (roast = 2 meat + 1 wood).
check('cook roast (index 0) fails when meat only in chest', store.cookItem(0), false);
store.state.items.meat = 2;
check('have(meat) equals bag amount on Island 2', store.have('meat'), 2);
check('cook roast succeeds from bag on Island 2', store.cookItem(0), true);
check('bag meat decremented by cooking', store.state.items.meat, 0);
check('bag wood decremented by cooking', store.state.items.wood, 4);
check('chest meat remains untouched at 12', store.state.chest[1]?.n, 12);

// Chest & Farm mutations strictly blocked on Island 2.
store.deposit('wood');
check('deposit blocked on Island 2 keeps bag wood unchanged', store.state.items.wood, 4);
store.withdraw(1);
check('withdraw blocked on Island 2 keeps chest slot 1 unchanged', store.state.chest[1]?.n, 12);
check('expandChest blocked on Island 2', store.expandChest(), false);
check('unlockPlots blocked on Island 2', store.unlockPlots(), false);
check('plantPlot blocked on Island 2', store.plantPlot(0, 'lettuce'), false);
store.plantAllEmpty('lettuce');
check('plantAllEmpty blocked on Island 2 keeps seeds unchanged', store.state.items.s_lettuce, 3);
check('waterPlot blocked on Island 2', store.waterPlot(0), false);
check('harvestPlot blocked on Island 2', store.harvestPlot(0), null);
check('plot 0 still empty while farm blocked', store.state.plots[0].c, null);

// 4. Return to Island 1 restores chest + farm access.
check('setCurrentIsland(1) succeeds', store.setCurrentIsland(1), true);
check('isOnHomeIsland true after return', store.isOnHomeIsland(), true);
check('have(meat) includes chest again on Island 1', store.have('meat'), 12);
check('plantPlot works again on Island 1', store.plantPlot(0, 'lettuce'), true);
check('plot 0 planted with lettuce on Island 1', store.state.plots[0].c, 'lettuce');
store.deposit('wood');
check('deposit works again on Island 1', store.state.items.wood, 0);
store.withdraw(1);
check('withdraw chest slot 1 works again on Island 1', store.state.items.meat, 12);

// 5. IslandRegistry descriptor & pluggable customAdapter verification.
const d1 = getIslandDescriptor(1);
const d2Default = getIslandDescriptor(2);
check('Island 1 hasFarmAndChest', d1.hasFarmAndChest, true);
check('Island 1 hasNpcs', d1.hasNpcs, true);
check('Island 2 hasFarmAndChest false', d2Default.hasFarmAndChest, false);
check('Island 2 maxResourceTier 5', d2Default.maxResourceTier, 5);
checkTrue('Island 2 insideIslandAt center true', d2Default.insideIslandAt(0, 0, 2));
check('classifyIslandRegion indoors', classifyIslandRegion(1, 0, 0, true), 'house');

registerIslandAdapter({
  id: 2,
  nameAr: 'جزيرة مخصصة تجريبية',
  nameEn: 'Custom Test Island',
  buildScene: () => ({}),
});
const d2Custom = getIslandDescriptor(2);
check('customAdapter overrides nameEn', d2Custom.nameEn, 'Custom Test Island');
checkTrue('customAdapter attached', Boolean(d2Custom.customAdapter));

clearIslandAdapter(2);
const d2Restored = getIslandDescriptor(2);
check('clearIslandAdapter restores default nameEn', d2Restored.nameEn, d2Default.nameEn);
check('clearIslandAdapter clears customAdapter', d2Restored.customAdapter, null);

if (failures.length > 0) {
  console.error(`verify-islands FAILED (${failures.length}/${checks} checks):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

console.log(`verify-islands PASSED (${checks}/${checks} checks).`);
