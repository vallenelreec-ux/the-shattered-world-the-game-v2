import * as THREE from 'three';
import { SKILLS } from './data';
import { resolveMageSkillCast, PASSIVE_TUNING } from '../gameplay/passives';
import { makeId } from './ids';
import { tClass, tr } from './i18n';
import {
  createCompanionWolf,
  createMiniSkeleton,
  type WarriorRig,
} from './models';
import { playSfx } from './sfx';
import type { GameStore } from './store';
import type { ActiveSkillId } from './types';
import type { CombatVfxManager } from './vfx';
import type {
  HunterTrapEntity,
  PendingStrike,
  ProjectileEntity,
  SkyStrikeEntity,
  SummonEntity,
  WolfEntity,
} from './engineEntities';

/** Auto-aim range per skill (units) when no target is locked. */
const SKILL_AIM_RANGE: Partial<Record<string, number>> = {
  shield_bash: 4,
  blade_storm: 4,
  double_stab: 3.5,
  throwing_dagger: 10,
  arcane_bolt: 10,
  pyroblast: 8,
  meteor: 10,
  earth_cleave: 7,
};

export interface SkillExecutionContext {
  scene: THREE.Scene | undefined;
  store: GameStore;
  vfx: CombatVfxManager | undefined;
  hero: WarriorRig;
  wolves: WolfEntity[];
  hits: PendingStrike[];
  projectiles: ProjectileEntity[];
  skyStrikes: SkyStrikeEntity[];
  traps: HunterTrapEntity[];
  summons: SummonEntity[];
  skillCooldowns: Partial<Record<ActiveSkillId, number>>;
  getClock: () => number;
  isDead: () => boolean;
  isIndoors: () => boolean;
  getBusy: () => number;
  setBusy: (v: number) => void;
  getCasting: () => ActiveSkillId | 'ultimate' | 'basic' | null;
  setCasting: (v: ActiveSkillId | 'ultimate' | 'basic' | null) => void;
  getFacing: () => number;
  setFacing: (v: number) => void;
  getHp: () => number;
  setHp: (v: number) => void;
  getResource: () => number;
  setResource: (v: number) => void;
  getUltCharge: () => number;
  setUltCharge: (v: number) => void;
  getStealthUntil: () => number;
  setStealthUntil: (v: number) => void;
  setShield: (until: number, reduction: number) => void;
  getArcaneFlowCounter: () => number;
  setArcaneFlowCounter: (v: number) => void;
  setArcaneSurgeUntil: (v: number) => void;
  setNextShadowMoteAt: (v: number) => void;
  setLastCombatAt: (v: number) => void;
  setHintText: (text: string) => void;
  clearGoalAndJob: () => void;
  insideIsland: (x: number, z: number, margin: number) => boolean;
  nearestWolf: (max: number) => WolfEntity | undefined;
  /** Locked target if any, otherwise nearest within max. */
  aimTarget: (max: number) => WolfEntity | undefined;
  emitHud: () => void;
}

export function spawnProjectile(
  ctx: Pick<SkillExecutionContext, 'scene' | 'vfx' | 'projectiles'>,
  opts: {
    kind: ProjectileEntity['kind'];
    x: number;
    z: number;
    angle: number;
    speed: number;
    dmg: number;
    radius?: number;
    pierce?: boolean;
    aoeRadius?: number;
    slowMs?: number;
    life?: number;
    isBasic?: boolean;
  }
): void {
  if (!ctx.scene) return;
  const g = new THREE.Group();
  if (opts.kind === 'arrow' || opts.kind === 'pierce_arrow' || opts.kind === 'slow_arrow') {
    const col =
      opts.kind === 'pierce_arrow'
        ? 0xffd45e
        : opts.kind === 'slow_arrow'
        ? 0x63cf77
        : 0xffe4b8;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5),
      new THREE.MeshBasicMaterial({ color: col })
    );
    shaft.rotation.x = Math.PI / 2;
    g.add(shaft);
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.24, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.55;
    g.add(tip);
  } else if (opts.kind === 'bone_spear') {
    const spear = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 1.2, 5),
      new THREE.MeshBasicMaterial({ color: 0xd8f5e6 })
    );
    spear.rotation.x = Math.PI / 2;
    g.add(spear);
  } else if (opts.kind === 'throwing_dagger') {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.07, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xc9a3ff })
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.2, 4),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.34;
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.05, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x9b6bff })
    );
    guard.position.z = -0.12;
    g.add(blade, tip, guard);
  } else {
    const isFire = opts.kind === 'fireball';
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(isFire ? 0.28 : 0.22),
      new THREE.MeshBasicMaterial({
        color: isFire ? 0xff6a1f : 0x43b9f5,
      })
    );
    g.add(orb);
  }
  g.position.set(opts.x, 1.15, opts.z);
  g.rotation.y = opts.angle;
  ctx.scene.add(g);

  const muzzleColor =
    opts.kind === 'fireball'
      ? 0xff6a1f
      : opts.kind === 'pierce_arrow'
      ? 0xffd45e
      : opts.kind === 'slow_arrow'
      ? 0x63cf77
      : opts.kind === 'bone_spear'
      ? 0x9cf0d1
      : opts.kind === 'throwing_dagger'
      ? 0xb788ff
      : opts.kind === 'arcane_bolt' || opts.kind === 'staff_bolt'
      ? 0x43b9f5
      : 0xffe4b8;
  if (ctx.vfx) {
    ctx.vfx.spawnShockwave(opts.x, opts.z, muzzleColor, {
      y: 1.1,
      startScale: 0.16,
      endScale: 0.85,
      duration: 190,
      opacity: 0.8,
      thin: true,
    });
    ctx.vfx.spawnSparks(opts.x, 1.15, opts.z, muzzleColor, 4, {
      speed: 0.005,
      upBias: 0.001,
      gravity: 0.000008,
      scale: 0.7,
      duration: 210,
    });
  }

  ctx.projectiles.push({
    id: makeId('projectile'),
    mesh: g,
    kind: opts.kind,
    x: opts.x,
    z: opts.z,
    vx: Math.sin(opts.angle) * opts.speed,
    vz: Math.cos(opts.angle) * opts.speed,
    dmg: opts.dmg,
    radius: opts.radius ?? 0.9,
    pierce: Boolean(opts.pierce),
    aoeRadius: opts.aoeRadius ?? 0,
    slowMs: opts.slowMs ?? 0,
    hitWolves: new Set(),
    life: opts.life ?? 1100,
    isBasic: Boolean(opts.isBasic),
    trailTimer: 0,
  });
}

export function spawnSkyStrike(
  ctx: Pick<SkillExecutionContext, 'scene' | 'skyStrikes'>,
  opts: {
    tx: number;
    tz: number;
    delay: number;
    radius: number;
    dmg: number;
    isMeteor?: boolean;
    healOnHit?: boolean;
  }
): void {
  if (!ctx.scene) return;
  const color = opts.isMeteor ? 0xff5a14 : 0x63cf77;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(opts.radius * 0.78, opts.radius, 28),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(opts.tx, 0.08, opts.tz);
  ctx.scene.add(ring);

  const mesh = new THREE.Mesh(
    opts.isMeteor
      ? new THREE.DodecahedronGeometry(0.95, 0)
      : new THREE.ConeGeometry(0.22, 1.4, 5),
    new THREE.MeshBasicMaterial({ color: opts.isMeteor ? 0xff8a24 : 0xd2ff7a })
  );
  if (!opts.isMeteor) mesh.rotation.x = Math.PI;
  mesh.position.set(opts.tx, 14, opts.tz);
  ctx.scene.add(mesh);

  ctx.skyStrikes.push({
    id: makeId('strike'),
    mesh,
    ring,
    tx: opts.tx,
    tz: opts.tz,
    delay: opts.delay,
    totalDelay: opts.delay,
    radius: opts.radius,
    dmg: opts.dmg,
    healOnHit: Boolean(opts.healOnHit),
  });
}

export function spawnHunterTrap(
  ctx: Pick<SkillExecutionContext, 'scene' | 'traps' | 'vfx'>,
  x: number,
  z: number,
  dmg: number
): void {
  if (!ctx.scene) return;
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.58, 12),
    new THREE.MeshBasicMaterial({
      color: 0x63cf77,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.18),
    new THREE.MeshBasicMaterial({ color: 0xffd45e })
  );
  core.position.y = 0.14;
  g.add(core);
  g.position.set(x, 0, z);
  ctx.scene.add(g);
  ctx.traps.push({ id: makeId('trap'), mesh: g, x, z, dmg, life: 22000 });
  ctx.vfx?.spawnShockwave(x, z, 0x63cf77, {
    y: 0.1,
    startScale: 0.3,
    endScale: 1.35,
    duration: 340,
    opacity: 0.85,
  });
}

export function spawnSummon(
  ctx: Pick<SkillExecutionContext, 'scene' | 'summons' | 'hero' | 'getFacing' | 'vfx'>,
  kind: 'skeleton' | 'wolf',
  dmg: number,
  durationMs: number
): void {
  if (!ctx.scene) return;
  if (kind === 'wolf') {
    for (let i = ctx.summons.length - 1; i >= 0; i--) {
      if (ctx.summons[i].kind === 'wolf') {
        ctx.scene.remove(ctx.summons[i].rig);
        ctx.summons.splice(i, 1);
      }
    }
  } else {
    const existing = ctx.summons.filter((s) => s.kind === 'skeleton');
    if (existing.length >= 3) {
      const oldestIdx = ctx.summons.findIndex((s) => s.kind === 'skeleton');
      if (oldestIdx >= 0) {
        ctx.scene.remove(ctx.summons[oldestIdx].rig);
        ctx.summons.splice(oldestIdx, 1);
      }
    }
  }

  const rig = kind === 'wolf' ? createCompanionWolf() : createMiniSkeleton();
  const a = ctx.getFacing() + (Math.random() - 0.5) * 1.4;
  const sx = ctx.hero.position.x + Math.sin(a) * 1.5;
  const sz = ctx.hero.position.z + Math.cos(a) * 1.5;
  rig.position.set(sx, 0, sz);
  ctx.scene.add(rig);
  ctx.summons.push({
    id: makeId('summon'),
    kind,
    rig,
    life: durationMs,
    cool: 400,
    dmg,
  });

  const sumColor = kind === 'wolf' ? 0x63cf77 : 0x3ce0a3;
  ctx.vfx?.spawnShockwave(sx, sz, sumColor, {
    y: 0.12,
    startScale: 0.3,
    endScale: 1.9,
    duration: 450,
    opacity: 0.9,
  });
  ctx.vfx?.spawnAuraPillar(sx, sz, sumColor, {
    scale: 0.45,
    endScale: 1.0,
    duration: 480,
    opacity: 0.6,
  });
}

export function spawnBurstColor(
  ctx: Pick<SkillExecutionContext, 'scene' | 'vfx'>,
  x: number,
  z: number,
  colorHex: number,
  count = 8
): void {
  if (!ctx.scene) return;
  ctx.vfx?.spawnSparks(x, 0.9, z, colorHex, count, {
    speed: 0.0085,
    upBias: 0.0045,
    scale: 1.05,
    duration: 440,
  });
}

export function executeBasicAttack(
  ctx: SkillExecutionContext,
  explicitTarget?: WolfEntity
): void {
  if (ctx.isDead() || ctx.isIndoors()) return;
  if (ctx.getBusy() > 0) return;

  const wDef = ctx.store.getWeaponDef();
  const target = explicitTarget || ctx.aimTarget(Math.max(4.5, wDef.range + 1.5));
  if (target) {
    ctx.setFacing(
      Math.atan2(
        target.m.position.x - ctx.hero.position.x,
        target.m.position.z - ctx.hero.position.z
      )
    );
  }

  const clock = ctx.getClock();
  const facing = ctx.getFacing();
  ctx.setCasting('basic');
  ctx.hero.userData.cancel();
  ctx.hits.length = 0;
  ctx.setLastCombatAt(clock);

  const baseDmg = ctx.store.getBasicAttackBaseDamage();

  if (wDef.id === 'sword') {
    ctx.hero.userData.attack('slash');
    ctx.setBusy(640);
    ctx.hits.push({
      id: makeId('hit'),
      at: clock + 260,
      r: 2.4,
      arc: 1.45,
      n: baseDmg,
      ahead: 0.2,
      isBasic: true,
      vfxColor: 0xffc864,
      vfxSlash: { color: 0xffe4a8, tilt: 0.28, scale: 0.85 },
      knockback: 0.26,
    });
  } else if (wDef.id === 'bow') {
    ctx.hero.userData.attack('shoot');
    ctx.setBusy(520);
    spawnProjectile(ctx, {
      kind: 'arrow',
      x: ctx.hero.position.x + Math.sin(facing) * 0.6,
      z: ctx.hero.position.z + Math.cos(facing) * 0.6,
      angle: facing,
      speed: 0.023,
      dmg: baseDmg,
      isBasic: true,
    });
  } else {
    ctx.hero.userData.attack('cast');
    ctx.setBusy(540);
    spawnProjectile(ctx, {
      kind: 'staff_bolt',
      x: ctx.hero.position.x + Math.sin(facing) * 0.6,
      z: ctx.hero.position.z + Math.cos(facing) * 0.6,
      angle: facing,
      speed: 0.02,
      dmg: baseDmg,
      isBasic: true,
    });
  }
  ctx.emitHud();
}

export function executeActiveSkill(
  ctx: SkillExecutionContext,
  skillId: ActiveSkillId
): void {
  const clock = ctx.getClock();
  if (ctx.isDead() || ctx.isIndoors()) return;
  if (skillId === 'shadow_step' && clock < ctx.getStealthUntil()) return;
  const lang = ctx.store.state.settings?.language;
  const rank = ctx.store.state.skillRanks[skillId] || 0;
  if (rank <= 0) {
    ctx.setHintText(
      tr(
        lang,
        'افتح هذه المهارة أولاً من صفحة المهارات',
        'Unlock this skill first in the Skills menu'
      )
    );
    ctx.emitHud();
    return;
  }
  if (ctx.getBusy() > 0 && ctx.getCasting() === skillId) return;
  if ((ctx.skillCooldowns[skillId] || 0) > 0) return;

  const def = SKILLS[skillId];
  const currentRes = ctx.getResource();
  if (currentRes < def.cost) {
    ctx.setHintText(
      ctx.store.getResourceKind() === 'aura'
        ? tr(
            lang,
            `تحتاج ${def.cost} هالة (هاجم الذئاب لشحن الهالة)`,
            `Requires ${def.cost} Aura (attack enemies to charge Aura)`
          )
        : tr(
            lang,
            `المانا غير كافية (تحتاج ${def.cost} مانا)`,
            `Not enough Mana (requires ${def.cost} Mana)`
          )
    );
    ctx.emitHud();
    return;
  }

  let resource = Math.max(0, currentRes - def.cost);
  ctx.setResource(resource);
  ctx.setUltCharge(Math.min(100, ctx.getUltCharge() + 18));
  ctx.setLastCombatAt(clock);
  playSfx('skill', ctx.store.state.settings?.soundEnabled ?? true);
  if (def.cooldownMs > 0) {
    const cdr = ctx.store.getCooldownReduction();
    ctx.skillCooldowns[skillId] = Math.round(def.cooldownMs * (1 - cdr));
  }

  let mageDamageMultiplier = 1;
  let mageSurgeActive = false;
  if (ctx.store.state.playerClass === 'mage') {
    const flow = resolveMageSkillCast({
      skillCost: def.cost,
      castCount: ctx.getArcaneFlowCounter(),
    });
    ctx.setArcaneFlowCounter(flow.nextCastCount);
    mageDamageMultiplier = flow.damageMultiplier;
    mageSurgeActive = flow.surgeTriggered;
    resource = Math.min(ctx.store.getMaxResource(), resource + flow.totalManaRestored);
    ctx.setResource(resource);
    for (const k of Object.keys(ctx.skillCooldowns) as ActiveSkillId[]) {
      if (k === skillId) continue;
      const val = ctx.skillCooldowns[k] || 0;
      if (val > 0) {
        ctx.skillCooldowns[k] = Math.max(0, val - flow.cooldownShaveMs);
      }
    }
    if (flow.surgeTriggered) {
      ctx.setArcaneSurgeUntil(clock + 1600);
      ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, 0x56ccf2, {
        y: 0.2,
        startScale: 0.35,
        endScale: 2.3,
        duration: 380,
        opacity: 0.85,
        thin: true,
      });
      ctx.vfx?.spawnFloatingTextAt(
        ctx.hero.position.x,
        2.8,
        ctx.hero.position.z,
        tr(lang, 'تدفق الأثير! +15 مانا', 'Arcane Surge! +15 Mana'),
        '#56ccf2',
        1.05
      );
    }
  }

  ctx.hero.userData.cancel();
  ctx.hits.length = 0;
  ctx.setCasting(skillId);
  const near = ctx.aimTarget(SKILL_AIM_RANGE[skillId] ?? 9.5);
  if (near) {
    ctx.setFacing(
      Math.atan2(
        near.m.position.x - ctx.hero.position.x,
        near.m.position.z - ctx.hero.position.z
      )
    );
  }
  const facing = ctx.getFacing();

  ctx.clearGoalAndJob();

  const rankScale = def.baseValue + (rank - 1) * def.perRankValue;
  const spellPowerScale = Math.round(rankScale * mageDamageMultiplier);

  const dashForward = (dist: number) => {
    const tx = ctx.hero.position.x + Math.sin(facing) * dist;
    const tz = ctx.hero.position.z + Math.cos(facing) * dist;
    if (ctx.insideIsland(tx, tz, 1)) {
      ctx.hero.position.x = tx;
      ctx.hero.position.z = tz;
    }
  };

  switch (skillId) {
    // ── Knight ──
    case 'shield_bash':
      ctx.hero.userData.attack('skill1');
      ctx.setBusy(760);
      {
        const bx = ctx.hero.position.x + Math.sin(facing) * 0.9;
        const bz = ctx.hero.position.z + Math.cos(facing) * 0.9;
        ctx.vfx?.spawnSparks(bx, 1.05, bz, 0xffe066, 6, {
          orb: true,
          speed: 0.004,
          upBias: 0.002,
          duration: 260,
          scale: 0.8,
        });
      }
      ctx.hits.push({
        id: makeId('hit'),
        at: clock + 260,
        r: 2.6,
        arc: 1.7,
        n: rankScale,
        ahead: 0.2,
        stunMs: 2000,
        vfxColor: 0xffe066,
        vfxRing: 0xffd45e,
        vfxSpikes: 0xffe066,
        vfxShake: 3.2,
        knockback: 0.55,
      });
      break;
    case 'fortress':
      ctx.hero.userData.attack('skill2');
      ctx.setBusy(1150);
      ctx.setShield(clock + rankScale * 1000, 0.6);
      ctx.setResource(Math.min(ctx.store.getMaxResource(), resource + 15));
      ctx.setHintText(
        tr(
          lang,
          'حصن النصل! تقليل الضرر 60% واستعادة هالة',
          'Blade Fortress! 60% damage reduction & Aura restored'
        )
      );
      ctx.vfx?.spawnAuraPillar(ctx.hero.position.x, ctx.hero.position.z, 0xffd45e, {
        scale: 0.85,
        endScale: 1.55,
        duration: 580,
        opacity: 0.7,
      });
      ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, 0xffe49e, {
        y: 0.2,
        startScale: 0.4,
        endScale: 2.8,
        duration: 420,
        opacity: 0.9,
        thin: true,
      });
      ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, 0xffd45e, {
        y: 0.16,
        startScale: 0.9,
        endScale: 3.6,
        duration: 640,
        opacity: 0.5,
      });
      ctx.vfx?.spawnSparks(ctx.hero.position.x, 0.5, ctx.hero.position.z, 0xffe49e, 12, {
        orb: true,
        speed: 0.0045,
        upBias: 0.007,
        gravity: 0,
        duration: 680,
        scale: 0.85,
      });
      ctx.vfx?.spawnFloatingTextAt(
        ctx.hero.position.x,
        2.6,
        ctx.hero.position.z,
        tr(lang, 'حصن 60%', 'Fortress 60%'),
        '#ffd45e',
        1.05
      );
      break;
    case 'blade_storm':
      ctx.hero.userData.attack('skill3');
      ctx.setBusy(2900);
      for (const [idx, at] of [70, 850, 1750].entries()) {
        const finisher = idx === 2;
        ctx.hits.push({
          id: makeId('hit'),
          at: clock + at,
          r: 3.0,
          arc: 3.2,
          n: rankScale,
          ahead: 0.3,
          vfxColor: 0xffd45e,
          vfxSlash: {
            color: idx === 1 ? 0xfff2b0 : 0xffd45e,
            wide: finisher,
            tilt: idx === 1 ? -0.22 : 0.22,
            scale: finisher ? 0.85 : idx === 1 ? 0.98 : 0.9,
            spinSign: idx === 1 ? -1 : 1,
          },
          vfxRing: finisher ? 0xffd45e : undefined,
          vfxSpikes: finisher ? 0xffe066 : undefined,
          vfxShake: finisher ? 4.0 : 2.4,
          knockback: finisher ? 0.6 : 0.25,
        });
      }
      spawnBurstColor(ctx, ctx.hero.position.x, ctx.hero.position.z, 0xffd45e, 10);
      break;

    // ── Assassin ──
    case 'double_stab':
      ctx.hero.userData.attack('skill1');
      ctx.setBusy(560);
      ctx.hits.push({
        id: makeId('hit'),
        at: clock + 170,
        r: 2.4,
        arc: 1.5,
        n: Math.round(rankScale * 1.55),
        ahead: 0.2,
        vfxColor: 0xb788ff,
        vfxSlash: { color: 0xd0adff, tilt: 0.48, scale: 1.0, spinSign: 1 },
        vfxShake: 2.6,
        knockback: 0.3,
      });
      break;
    case 'shadow_step':
      ctx.hero.userData.attack('skill2');
      ctx.setBusy(1450);
      dashForward(4.2);
      ctx.setStealthUntil(clock + 1200 + rank * 500);
      ctx.wolves.forEach((w) => {
        w.angry = false;
      });
      ctx.setHintText(
        tr(
          lang,
          'دحرجة الظل! تفادٍ واختفاء قصير',
          'Shadow Roll! Evade & brief stealth'
        )
      );
      ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, 0x9b6bff, {
        y: 0.2,
        startScale: 0.4,
        endScale: 2.2,
        duration: 340,
        opacity: 0.85,
      });
      ctx.vfx?.spawnAuraPillar(ctx.hero.position.x, ctx.hero.position.z, 0x8656eb, {
        scale: 0.65,
        endScale: 1.4,
        duration: 460,
        opacity: 0.6,
      });
      ctx.vfx?.spawnSparks(ctx.hero.position.x, 1.0, ctx.hero.position.z, 0xb788ff, 10, {
        orb: true,
        duration: 420,
      });
      break;
    case 'throwing_dagger':
      ctx.hero.userData.attack('skill3');
      ctx.setBusy(1250);
      spawnProjectile(ctx, {
        kind: 'throwing_dagger',
        x: ctx.hero.position.x + Math.sin(facing) * 0.5,
        z: ctx.hero.position.z + Math.cos(facing) * 0.5,
        angle: facing,
        speed: 0.032,
        dmg: rankScale,
        pierce: true,
        slowMs: 2500,
      });
      break;

    // ── Mage ──
    case 'arcane_bolt':
      ctx.hero.userData.attack('skill1');
      ctx.setBusy(520);
      spawnProjectile(ctx, {
        kind: 'arcane_bolt',
        x: ctx.hero.position.x + Math.sin(facing) * 0.6,
        z: ctx.hero.position.z + Math.cos(facing) * 0.6,
        angle: facing,
        speed: 0.025,
        dmg: spellPowerScale,
        aoeRadius: mageSurgeActive ? 2.8 : 2.2,
      });
      break;
    case 'pyroblast':
      ctx.hero.userData.attack('skill2');
      ctx.setBusy(700);
      ctx.hits.push({
        id: makeId('hit'),
        at: clock + 240,
        r: mageSurgeActive ? 4.8 : 4.2,
        arc: 4,
        n: spellPowerScale,
        ahead: 0,
        vfxColor: 0xff6a1f,
        vfxRing: 0xff5a14,
        vfxSpikes: 0xff8a24,
        vfxShake: mageSurgeActive ? 5.2 : 4.5,
        knockback: 0.65,
      });
      ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, 0xff6a1f, {
        y: 0.22,
        startScale: 0.4,
        endScale: mageSurgeActive ? 4.9 : 4.3,
        duration: 440,
        opacity: 0.95,
        thin: true,
      });
      spawnBurstColor(ctx, ctx.hero.position.x, ctx.hero.position.z, 0xff6a1f, 16);
      break;
    case 'aether_barrier': {
      ctx.hero.userData.attack('skill3');
      ctx.setBusy(620);
      const barrierBonusMs = mageSurgeActive
        ? PASSIVE_TUNING.mage.surgeBarrierDurationBonusMs
        : 0;
      const barrierHeal =
        25 + (mageSurgeActive ? PASSIVE_TUNING.mage.surgeBarrierHealBonus : 0);
      ctx.setShield(clock + rankScale * 1000 + barrierBonusMs, 0.5);
      ctx.setHp(Math.min(ctx.store.getMaxHp(), ctx.getHp() + barrierHeal));
      ctx.setHintText(
        tr(
          lang,
          `درع الأثير: حماية 50% وشفاء +${barrierHeal} صحة`,
          `Aether Barrier: 50% shield & +${barrierHeal} HP healed`
        )
      );
      ctx.vfx?.spawnAuraPillar(ctx.hero.position.x, ctx.hero.position.z, 0x43b9f5, {
        scale: 0.75,
        endScale: 1.45,
        duration: 560,
        opacity: 0.7,
      });
      ctx.vfx?.spawnSparks(ctx.hero.position.x, 0.8, ctx.hero.position.z, 0x45e696, 10, {
        orb: true,
        upBias: 0.0065,
        gravity: 0.000003,
      });
      ctx.vfx?.spawnFloatingTextAt(
        ctx.hero.position.x,
        2.6,
        ctx.hero.position.z,
        tr(lang, `+${barrierHeal} درع`, `+${barrierHeal} Shield`),
        '#45e696',
        1.1
      );
      break;
    }
  }

  ctx.emitHud();
}

export function executeUltimate(ctx: SkillExecutionContext): void {
  const clock = ctx.getClock();
  if (ctx.isDead() || ctx.isIndoors()) return;
  const cls = ctx.store.getClassDef();
  if (cls?.id === 'assassin' && clock < ctx.getStealthUntil()) return;
  if (ctx.getUltCharge() < 100) return;
  if (ctx.getBusy() > 0 && ctx.getCasting() === 'ultimate') return;

  ctx.setUltCharge(0);
  ctx.setLastCombatAt(clock);
  playSfx('ult', ctx.store.state.settings?.soundEnabled ?? true);
  ctx.hero.userData.cancel();
  ctx.hits.length = 0;
  ctx.setCasting('ultimate');
  const near = cls?.id === 'assassin' ? null : ctx.aimTarget(9);
  if (near) {
    ctx.setFacing(
      Math.atan2(
        near.m.position.x - ctx.hero.position.x,
        near.m.position.z - ctx.hero.position.z
      )
    );
  }
  const facing = ctx.getFacing();

  ctx.clearGoalAndJob();

  const lvlDamage = (ctx.store.state.playerLevel - 1) * 3;
  const baseUlt = cls ? 92 + lvlDamage : 70 + lvlDamage;
  const ultColor = cls ? cls.accentColor : 0xff8a1f;

  const lang = ctx.store.state.settings?.language;
  const knightUlt = cls?.id === 'knight';
  if (cls?.id === 'assassin') {
    ctx.hero.userData.attack('ultimate');
    ctx.setStealthUntil(clock + 5000);
    ctx.setNextShadowMoteAt(0);
    const hx = ctx.hero.position.x;
    const hz = ctx.hero.position.z;
    ctx.vfx?.spawnShockwave(hx, hz, 0x9b6bff, {
      y: 0.2,
      startScale: 0.4,
      endScale: 2.6,
      duration: 420,
      opacity: 0.85,
      thin: true,
    });
    spawnBurstColor(ctx, hx, hz, 0x9b6bff, 14);
    ctx.vfx?.spawnShadowMotes(hx, hz);
    ctx.vfx?.spawnFloatingTextAt(
      hx,
      2.5,
      hz,
      tr(lang, 'حجاب الظل!', 'Shadow Veil!'),
      '#c9a8ff',
      1.15
    );
    ctx.setHintText(
      tr(
        lang,
        'تخفٍّ! ضربتك القادمة مضاعفة لمدة 5 ثوانٍ',
        'Stealthed! Your next hit deals double damage for 5 seconds'
      )
    );
    ctx.setCasting(null);
    ctx.emitHud();
    return;
  }

  if (!knightUlt) {
    ctx.vfx?.spawnShockwave(ctx.hero.position.x, ctx.hero.position.z, ultColor, {
      y: 0.2,
      startScale: 0.5,
      endScale: 3.4,
      duration: 500,
      opacity: 0.9,
      thin: true,
    });
    ctx.vfx?.spawnAuraPillar(ctx.hero.position.x, ctx.hero.position.z, ultColor, {
      scale: 0.75,
      endScale: 1.75,
      duration: 620,
      opacity: 0.72,
    });
  }

  if (cls?.ultimateId === 'meteor') {
    ctx.hero.userData.attack('ultimate');
    ctx.setBusy(1900);
    const tx = near ? near.m.position.x : ctx.hero.position.x + Math.sin(facing) * 4;
    const tz = near ? near.m.position.z : ctx.hero.position.z + Math.cos(facing) * 4;
    spawnSkyStrike(ctx, {
      tx,
      tz,
      delay: 900,
      radius: 4.8,
      dmg: baseUlt + 25,
      isMeteor: true,
    });
  } else {
    ctx.hero.userData.attack('ultimate');
    ctx.setBusy(knightUlt ? 1300 : 1500);
    if (knightUlt) {
      ctx.setShield(clock + 6000, 0.6);
      const hx = ctx.hero.position.x;
      const hz = ctx.hero.position.z;
      ctx.vfx?.spawnShockwave(hx, hz, 0xffd45e, {
        y: 0.18,
        startScale: 0.5,
        endScale: 5.2,
        duration: 620,
        opacity: 0.95,
        thin: true,
      });
      ctx.vfx?.spawnShockwave(hx, hz, 0xfff2b0, {
        y: 0.15,
        startScale: 0.8,
        endScale: 3.9,
        duration: 470,
        opacity: 0.7,
      });
      ctx.vfx?.spawnShockwave(hx, hz, 0xffe066, {
        y: 0.21,
        startScale: 1.0,
        endScale: 6.4,
        duration: 780,
        opacity: 0.5,
        thin: true,
      });
      ctx.vfx?.spawnAuraPillar(hx, hz, 0xffe066, {
        scale: 0.7,
        endScale: 2.05,
        duration: 540,
        opacity: 0.55,
      });
      ctx.vfx?.spawnSparks(hx, 0.35, hz, 0xffd45e, 18, {
        spike: true,
        speed: 0.009,
        upBias: 0.012,
        gravity: 0.000028,
        scale: 1.55,
        duration: 620,
      });
      spawnBurstColor(ctx, hx, hz, 0xffd45e, 14);
    }

    ctx.hits.push({
      id: makeId('hit'),
      at: clock + (knightUlt ? 620 : 1000),
      r: cls ? 4.6 : 3.8,
      arc: 4,
      n: baseUlt,
      ahead: 1.2,
      stunMs: knightUlt ? 2500 : undefined,
      vfxColor: ultColor,
      vfxRing: ultColor,
      vfxSlash: knightUlt
        ? undefined
        : { color: ultColor, wide: true, tilt: 0.08, scale: 1.55 },
      vfxSpikes: ultColor,
      vfxShake: 6.5,
      knockback: 0.85,
    });
  }

  if (cls) {
    const ultName = tClass(lang, cls.id).ultimateName;
    ctx.setHintText(
      tr(lang, `المهارة النهائية: ${ultName}!`, `Ultimate: ${ultName}!`)
    );
    ctx.vfx?.spawnFloatingTextAt(
      ctx.hero.position.x,
      2.9,
      ctx.hero.position.z,
      `${ultName}!`,
      '#ffd45e',
      1.25
    );
  }
  ctx.emitHud();
}
