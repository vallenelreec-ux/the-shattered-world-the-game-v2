import type * as THREE from 'three';
import { ENEMY_STATS } from '../gameplay/enemies/stats';
import { PASSIVE_TUNING } from '../gameplay/passives';
import type { PendingStrike, WolfEntity } from './engineEntities';
import { tItem, tr } from './i18n';
import { playSfx } from './sfx';
import type { GameStore } from './store';
import type { CombatVfxManager } from './vfx';

export interface DamageEnemyOptions {
  healOnHit?: boolean;
  isBasic?: boolean;
  stunMs?: number;
  slowMs?: number;
  vfxColor?: number;
  knockback?: number;
  heavy?: boolean;
  source?: 'player' | 'ally';
}

export interface CombatContext {
  store: GameStore;
  vfx: CombatVfxManager;
  rand: () => number;
  getClock: () => number;
  getHeroPosition: () => THREE.Vector3;
  getFacing: () => number;
  getWolves: () => readonly WolfEntity[];
  getStealthUntil: () => number;
  setStealthUntil: (v: number) => void;
  isCrouching: () => boolean;
  setCrouching: (v: boolean) => void;
  getWarcryUntil: () => number;
  getBloodRageUntil: () => number;
  getCritChanceBonus?: () => number;
  onCritStrike?: () => void;
  onEnemyKilled?: (enemy: WolfEntity) => void;
  setLastCombatAt: (v: number) => void;
  raiseImpactShake: (v: number) => void;
  setHintText: (msg: string) => void;
  healHero: (amount: number) => void;
  onBasicHitGain: (basicGain: number) => void;
  isTargetLocked: (id: string) => boolean;
  clearTargetLock: () => void;
  clearJobIfTarget: (wolf: WolfEntity) => void;
  insideIsland: (x: number, z: number, margin: number) => boolean;
  isSand: (x: number, z: number) => boolean;
  emitHud: () => void;
}

export function resolveMitigatedHitDamage(params: {
  rawDamage: number;
  enemyDefense: number;
  stealthed: boolean;
  crouching: boolean;
  critChance: number;
  critMultiplier: number;
  critRoll: number;
  heavy?: boolean;
  critChanceBonus?: number;
  critMultiplierBonus?: number;
}): {
  damage: number;
  isCrit: boolean;
  mode: 'stealth' | 'ambush' | 'crit' | 'normal';
} {
  const enemyMit = params.enemyDefense / (params.enemyDefense + 55);
  let finalDmg = Math.max(2, Math.round(params.rawDamage * (1 - enemyMit)));
  let isCrit = Boolean(params.heavy);
  let mode: 'stealth' | 'ambush' | 'crit' | 'normal' = 'normal';

  const effectiveCritChance = Math.min(
    0.65,
    params.critChance + (params.critChanceBonus ?? 0)
  );
  const critBonus = params.critMultiplierBonus ?? 0;

  if (params.stealthed) {
    finalDmg = Math.round(finalDmg * (2 + critBonus));
    isCrit = true;
    mode = 'stealth';
  } else if (params.crouching) {
    finalDmg = Math.round(finalDmg * (1.25 + critBonus));
    isCrit = true;
    mode = 'ambush';
  } else if (params.critRoll < effectiveCritChance) {
    finalDmg = Math.round(finalDmg * (params.critMultiplier + critBonus));
    isCrit = true;
    mode = 'crit';
  }

  return { damage: finalDmg, isCrit, mode };
}

function handleEnemyDefeated(ctx: CombatContext, o: WolfEntity): void {
  const lang = ctx.store.state.settings?.language;
  o.dead = 1;
  if (ctx.isTargetLocked(o.id)) ctx.clearTargetLock();
  o.plate.sprite.visible = false;
  ctx.vfx.spawnDeathBurst(o.m.position.x, o.m.position.z);
  ctx.raiseImpactShake(
    o.kind === 'boss_golem' ? 7.2 : o.kind === 'golem' ? 5.6 : 4.4
  );
  ctx.clearJobIfTarget(o);

  const rand = ctx.rand;
  const stat = ENEMY_STATS[o.kind];
  const eName = tr(lang, stat.name, stat.nameEn);
  let lootSummary = '';
  if (o.kind === 'goblin') {
    const gold = 16 + ((rand() * 12) | 0) + o.level * 2;
    const wood = 1 + ((rand() * 2) | 0);
    ctx.store.state.gold += gold;
    ctx.store.state.items.wood = (ctx.store.state.items.wood || 0) + wood;
    ctx.store.state.items.ore = (ctx.store.state.items.ore || 0) + 1;
    lootSummary = `+${gold} ${tr(lang, 'ذهبية', 'G')}, +${wood} ${tItem(lang, 'wood')}, +1 ${tItem(lang, 'ore')}`;
  } else if (o.kind === 'boss_golem') {
    const gold = 95 + ((rand() * 45) | 0);
    const stone = 5 + ((rand() * 4) | 0);
    const ore = 6 + ((rand() * 4) | 0) + ctx.store.getCraftBonusYield('mining');
    ctx.store.state.gold += gold;
    ctx.store.state.items.stone = (ctx.store.state.items.stone || 0) + stone;
    ctx.store.state.items.ore = (ctx.store.state.items.ore || 0) + ore;
    ctx.store.gainCraftXp('mining', 55);
    lootSummary = `+${gold} ${tr(lang, 'ذهبية', 'G')}, +${stone} ${tItem(lang, 'stone')}, +${ore} ${tItem(lang, 'ore')}`;
  } else if (o.kind === 'golem') {
    const gold = 28 + ((rand() * 16) | 0);
    const stone = 2 + ((rand() * 2) | 0);
    const bonusOre = ctx.store.getCraftBonusYield('mining');
    const ore = 2 + ((rand() * 2) | 0) + bonusOre;
    ctx.store.state.gold += gold;
    ctx.store.state.items.stone = (ctx.store.state.items.stone || 0) + stone;
    ctx.store.state.items.ore = (ctx.store.state.items.ore || 0) + ore;
    ctx.store.gainCraftXp('mining', 22);
    lootSummary = `+${gold} ${tr(lang, 'ذهبية', 'G')}, +${stone} ${tItem(lang, 'stone')}, +${ore} ${tItem(lang, 'ore')}`;
  } else if (o.kind === 'stag') {
    const gold = 4 + ((rand() * 5) | 0);
    const meat = 2 + ((rand() * 2) | 0);
    const bonusHide = ctx.store.getCraftBonusYield('skinning');
    const hide = 2 + bonusHide;
    ctx.store.state.gold += gold;
    ctx.store.state.items.meat = (ctx.store.state.items.meat || 0) + meat;
    ctx.store.state.items.hide = (ctx.store.state.items.hide || 0) + hide;
    ctx.store.gainCraftXp('skinning', 16);
    lootSummary = `+${gold} ${tr(lang, 'ذهبية', 'G')}, +${meat} ${tItem(lang, 'meat')}, +${hide} ${tItem(lang, 'hide')}`;
  } else {
    const gold = 8 + ((rand() * 7) | 0) + o.level * 2;
    const meat = 1 + ((rand() * 2) | 0);
    const bonusHide = ctx.store.getCraftBonusYield('skinning');
    const hide = 1 + bonusHide;
    ctx.store.state.gold += gold;
    ctx.store.state.items.meat = (ctx.store.state.items.meat || 0) + meat;
    ctx.store.state.items.hide = (ctx.store.state.items.hide || 0) + hide;
    ctx.store.gainCraftXp('skinning', 14);
    lootSummary = `+${gold} ${tr(lang, 'ذهبية', 'G')}, +${meat} ${tItem(lang, 'meat')}, +${hide} ${tItem(lang, 'hide')}`;
  }
  ctx.store.recordEvent('kill', o.kind, 1);
  const xpLogs = ctx.store.gainPlayerXp(o.xpReward);
  ctx.setHintText(
    `${tr(lang, 'سقط', 'Defeated')} ${eName} (Lv ${o.level}): ${lootSummary}${
      ctx.store.isXpLockedAt20() ? '' : ` · +${o.xpReward} XP`
    }${xpLogs.length ? ` · ${xpLogs[0]}` : ''}`
  );
  ctx.onEnemyKilled?.(o);
  ctx.store.save();
  ctx.store.notify();
  ctx.emitHud();
}

export function applyPassiveReflectDamage(
  ctx: CombatContext,
  o: WolfEntity,
  reflectDamage: number
): void {
  if (o.dead || reflectDamage <= 0) return;
  const clock = ctx.getClock();
  const lang = ctx.store.state.settings?.language;

  o.hp -= reflectDamage;
  o.flash = 160;
  o.angry = true;
  o.lastCombatAt = clock;

  if (o.kind === 'boss_golem' && o.hp > 0) {
    const curPhase = o.hp > (o.maxHp * 2) / 3 ? 2 : o.hp > o.maxHp / 3 ? 1 : 0;
    if (curPhase < o.bossPhase) {
      o.bossPhase = curPhase;
      ctx.vfx.spawnShockwave(o.m.position.x, o.m.position.z, 0xff6a1f, {
        y: 0.25,
        startScale: 0.6,
        endScale: 4.5,
        duration: 500,
        opacity: 0.95,
        thin: true,
      });
      ctx.raiseImpactShake(5.2);
      ctx.setHintText(
        tr(lang, 'غضب ملك الحمم! انكسر شريط صحة!', 'Elder Golem Enraged! HP bar broken!')
      );
    }
  }

  ctx.vfx.spawnSparks(o.m.position.x, 1.0, o.m.position.z, 0xffd45e, 6, {
    speed: 0.006,
    upBias: 0.004,
    scale: 0.85,
    duration: 280,
  });
  ctx.vfx.spawnFloatingTextAt(
    o.m.position.x,
    2.25,
    o.m.position.z,
    `-${reflectDamage} 🛡️`,
    '#ffd45e',
    0.92
  );

  if (o.hp <= 0) {
    handleEnemyDefeated(ctx, o);
  }
}

export function applyDamageToEnemy(
  ctx: CombatContext,
  o: WolfEntity,
  dmgAmount: number,
  opts: DamageEnemyOptions = {}
): void {
  if (o.dead) return;
  const clock = ctx.getClock();
  const lang = ctx.store.state.settings?.language;
  const heroPos = ctx.getHeroPosition();
  const isAssassinPlayer =
    opts.source !== 'ally' && ctx.store.state.playerClass === 'assassin';

  const resolved = resolveMitigatedHitDamage({
    rawDamage: dmgAmount,
    enemyDefense: o.def,
    stealthed: opts.source !== 'ally' && clock < ctx.getStealthUntil(),
    crouching: ctx.isCrouching(),
    critChance: ctx.store.getCritChance(),
    critMultiplier: ctx.store.getCritDamageMultiplier(),
    critRoll: Math.random(),
    heavy: opts.heavy,
    critChanceBonus: isAssassinPlayer ? (ctx.getCritChanceBonus?.() ?? 0) : 0,
    critMultiplierBonus: isAssassinPlayer
      ? PASSIVE_TUNING.assassin.critDamageBonus
      : 0,
  });

  const finalDmg = resolved.damage;
  const isCrit = resolved.isCrit;
  let critPrefix = '';
  if (resolved.mode === 'stealth') {
    ctx.setStealthUntil(0);
    critPrefix = tr(lang, 'تخفٍّ ', 'Stealth ');
    ctx.setHintText(tr(lang, 'ضربة تخفٍّ مضاعفة!', 'Double Stealth Strike!'));
  } else if (resolved.mode === 'ambush') {
    ctx.setCrouching(false);
    critPrefix = tr(lang, 'مباغتة ', 'Ambush ');
    ctx.setHintText(tr(lang, 'ضربة تسلل مباغتة (+25%)!', 'Ambush Strike (+25%)!'));
  } else if (resolved.mode === 'crit') {
    critPrefix = tr(lang, 'حرجة ', 'CRIT ');
  }

  o.hp -= finalDmg;
  o.flash = 180;
  o.angry = true;
  o.lastCombatAt = clock;
  ctx.setLastCombatAt(clock);

  // Boss Golem Phase Shockwave on crossing 2/3 or 1/3 HP
  if (o.kind === 'boss_golem' && o.hp > 0) {
    const curPhase = o.hp > (o.maxHp * 2) / 3 ? 2 : o.hp > o.maxHp / 3 ? 1 : 0;
    if (curPhase < o.bossPhase) {
      o.bossPhase = curPhase;
      ctx.vfx.spawnShockwave(o.m.position.x, o.m.position.z, 0xff6a1f, {
        y: 0.25,
        startScale: 0.6,
        endScale: 4.5,
        duration: 500,
        opacity: 0.95,
        thin: true,
      });
      ctx.raiseImpactShake(5.2);
      ctx.setHintText(
        tr(lang, 'غضب ملك الحمم! انكسر شريط صحة!', 'Elder Golem Enraged! HP bar broken!')
      );
    }
  }

  // Knockback push away from hero
  const wx = o.m.position.x;
  const wz = o.m.position.z;
  const kdx = wx - heroPos.x;
  const kdz = wz - heroPos.z;
  const kd = Math.hypot(kdx, kdz) || 1;
  const kb = opts.knockback ?? 0.3;
  const nx = wx + (kdx / kd) * kb;
  const nz = wz + (kdz / kd) * kb;
  if (ctx.insideIsland(nx, nz, 1) && !ctx.isSand(nx, nz)) {
    o.m.position.x = nx;
    o.m.position.z = nz;
  }

  // Hit VFX (sparks + shockwave + floating damage number + micro camera shake)
  const hitColor =
    opts.vfxColor ??
    (isCrit
      ? 0xffd45e
      : opts.healOnHit
        ? 0x3ce0a3
        : opts.stunMs
          ? 0xffe066
          : opts.slowMs
            ? 0x7fd8ff
            : 0xff5a36);
  ctx.vfx.spawnHitImpact(o.m.position.x, o.m.position.z, hitColor, {
    heavy: Boolean(opts.heavy || opts.stunMs || opts.healOnHit),
    isCrit,
  });
  playSfx(isCrit ? 'crit' : 'hit', ctx.store.state.settings?.soundEnabled ?? true);
  const dmgTextColor = isCrit
    ? '#ffd45e'
    : opts.healOnHit
      ? '#45e696'
      : opts.slowMs
        ? '#7fd8ff'
        : '#ffffff';
  ctx.vfx.spawnFloatingTextAt(
    o.m.position.x,
    2.35,
    o.m.position.z,
    `${critPrefix}-${finalDmg}${isCrit ? '!' : ''}`,
    dmgTextColor,
    isCrit ? 1.22 : 1.0
  );
  ctx.raiseImpactShake(isCrit ? 3.8 : 1.9);

  if (opts.stunMs) {
    o.stunUntil = Math.max(o.stunUntil, clock + opts.stunMs);
    ctx.vfx.spawnShockwave(o.m.position.x, o.m.position.z, 0xffe066, {
      y: 1.5,
      startScale: 0.25,
      endScale: 1.3,
      duration: 360,
      opacity: 0.9,
      thin: true,
    });
    ctx.vfx.spawnFloatingTextAt(
      o.m.position.x,
      2.85,
      o.m.position.z,
      tr(lang, 'إغماء!', 'Stun!'),
      '#ffe066',
      0.92
    );
  }
  if (opts.slowMs) {
    o.slowUntil = Math.max(o.slowUntil, clock + opts.slowMs);
    ctx.vfx.spawnFloatingTextAt(
      o.m.position.x,
      2.85,
      o.m.position.z,
      tr(lang, 'إبطاء', 'Slow'),
      '#7fd8ff',
      0.9
    );
  }
  if (opts.isBasic) {
    const wDef = ctx.store.getWeaponDef();
    ctx.onBasicHitGain(wDef.basicGain);
  }
  if (isCrit && opts.source !== 'ally') {
    ctx.onCritStrike?.();
  }
  if (opts.healOnHit) {
    const healed = Math.round(finalDmg * 0.4);
    ctx.healHero(healed);
    ctx.vfx.spawnHomingOrbs(o.m.position.x, o.m.position.z, 0x3ce0a3, 5);
    ctx.vfx.spawnFloatingTextAt(heroPos.x, 2.55, heroPos.z, `+${healed}`, '#45e696', 1.05);
  }
  if (o.hp <= 0) {
    handleEnemyDefeated(ctx, o);
  }
}

export function executePendingStrike(ctx: CombatContext, h: PendingStrike): void {
  const heroPos = ctx.getHeroPosition();
  const facing = ctx.getFacing();
  const clock = ctx.getClock();

  const x = heroPos.x + Math.sin(facing) * h.ahead;
  const z = heroPos.z + Math.cos(facing) * h.ahead;
  if (h.vfxSlash) {
    ctx.vfx.spawnSlashArc(heroPos.x, heroPos.z, facing, h.vfxSlash.color, {
      wide: h.vfxSlash.wide,
      tilt: h.vfxSlash.tilt,
      scale: h.vfxSlash.scale,
      spinSign: h.vfxSlash.spinSign,
    });
  }
  if (h.vfxRing) {
    ctx.vfx.spawnShockwave(x, z, h.vfxRing, {
      y: 0.2,
      startScale: 0.5,
      endScale: h.r * 1.05,
      duration: 380,
      opacity: 0.9,
      thin: true,
    });
  }
  if (h.vfxSpikes) {
    ctx.vfx.spawnSparks(x, 0.35, z, h.vfxSpikes, 10, {
      spike: true,
      speed: 0.007,
      upBias: 0.0085,
      gravity: 0.000024,
      scale: 1.35,
      duration: 440,
    });
  }
  if (h.vfxShake) {
    ctx.raiseImpactShake(h.vfxShake);
  }

  const buffMult =
    ctx.getBloodRageUntil() > clock
      ? 1.35
      : ctx.getWarcryUntil() > clock
        ? 1.25
        : 1;
  const dmg = Math.round((h.n + ctx.store.getAttackBonus()) * buffMult);
  let hitOnce = false;
  for (const o of ctx.getWolves()) {
    const dx = o.m.position.x - x;
    const dz = o.m.position.z - z;
    const d = Math.hypot(dx, dz);
    let a = Math.atan2(dx, dz) - facing;
    a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (d < h.r && (d < 0.9 || a < h.arc)) {
      applyDamageToEnemy(ctx, o, dmg, {
        healOnHit: h.healOnHit,
        isBasic: h.isBasic && !hitOnce,
        stunMs: h.stunMs,
        slowMs: h.slowMs,
        vfxColor: h.vfxColor,
        knockback: h.knockback,
        heavy: Boolean(h.vfxShake && h.vfxShake >= 3.0),
      });
      hitOnce = true;
    }
  }
}
