import type * as THREE from 'three';
import { ENEMY_STATS } from '../gameplay/enemies/stats';
import { resolveKnightIncomingHit } from '../gameplay/passives';
import {
  applyDamageToEnemy,
  applyPassiveReflectDamage,
  executePendingStrike,
  type CombatContext,
} from './combatSystem';
import type {
  HunterTrapEntity,
  NodeObj,
  PendingStrike,
  ProjectileEntity,
  SkyStrikeEntity,
  SolidCircle,
  SummonEntity,
  WolfEntity,
} from './engineEntities';
import { tr } from './i18n';
import type { WarriorRig } from './models';
import { playSfx } from './sfx';
import type { GameStore } from './store';
import type { CombatVfxManager } from './vfx';

export interface EnemyAiContext {
  scene: THREE.Scene;
  store: GameStore;
  vfx: CombatVfxManager;
  combatContext: CombatContext;
  rand: () => number;
  hero: WarriorRig;
  nodes: NodeObj[];
  solids: SolidCircle[];
  wolves: WolfEntity[];
  hits: PendingStrike[];
  projectiles: ProjectileEntity[];
  skyStrikes: SkyStrikeEntity[];
  traps: HunterTrapEntity[];
  summons: SummonEntity[];
  getClock: () => number;
  isDead: () => boolean;
  isIndoors: () => boolean;
  isCrouching: () => boolean;
  getHp: () => number;
  setHp: (hp: number) => void;
  getResource: () => number;
  setResource: (res: number) => void;
  setHurt: (ms: number) => void;
  setLastCombatAt: (at: number) => void;
  getBloodRageUntil: () => number;
  getWarcryUntil: () => number;
  getStealthUntil: () => number;
  getShieldUntil: () => number;
  getShieldReduction: () => number;
  getKnightHitCounter: () => number;
  setKnightHitCounter: (v: number) => void;
  setBastionFlashUntil: (v: number) => void;
  raiseImpactShake: (v: number) => void;
  insideIsland: (x: number, z: number, margin: number) => boolean;
  isSand: (x: number, z: number) => boolean;
}

export function stepNodesRegrowth(ctx: EnemyAiContext, dt: number): void {
  const heroPos = ctx.hero.position;
  for (const n of ctx.nodes) {
    if (n.down) {
      n.down += dt;
      if (n.kind === 'ore') {
        n.m.scale.set(n.s * 0.7, n.s * 0.18, n.s * 0.7);
      } else {
        n.m.visible = false;
      }
      if (n.down > 35000 && Math.hypot(n.x - heroPos.x, n.z - heroPos.z) > 3) {
        n.down = 0;
        n.hp = n.kind === 'ore' ? 4 : 1;
        n.m.visible = true;
        n.m.scale.setScalar(n.s);
      }
    } else if (n.shake > 0) {
      n.shake -= dt;
      n.m.position.x =
        n.x + Math.sin(n.shake * 0.09) * 0.06 * Math.max(0, n.shake / 250);
    }
  }
}

export function stepCombatEntities(
  ctx: EnemyAiContext,
  t: number,
  dt: number
): void {
  const clock = ctx.getClock();
  const dead = ctx.isDead();

  for (let i = ctx.hits.length - 1; i >= 0; i--) {
    if (clock >= ctx.hits[i].at) {
      const h = ctx.hits.splice(i, 1)[0];
      if (!dead) executePendingStrike(ctx.combatContext, h);
    }
  }

  const atkMult =
    ctx.getBloodRageUntil() > clock
      ? 1.35
      : ctx.getWarcryUntil() > clock
        ? 1.25
        : 1;

  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const p = ctx.projectiles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.mesh.position.set(p.x, 1.15, p.z);
    if (p.kind === 'fireball' || p.kind === 'arcane_bolt' || p.kind === 'staff_bolt') {
      p.mesh.rotation.x += dt * 0.01;
      p.mesh.rotation.y += dt * 0.012;
    }
    p.trailTimer = (p.trailTimer || 0) + dt;
    if (p.trailTimer >= 36) {
      p.trailTimer = 0;
      const trailCol =
        p.kind === 'fireball'
          ? 0xff7c29
          : p.kind === 'pierce_arrow'
            ? 0xffd45e
            : p.kind === 'slow_arrow'
              ? 0x63cf77
              : p.kind === 'bone_spear'
                ? 0x9cf0d1
                : p.kind === 'throwing_dagger'
                  ? 0xb788ff
                  : p.kind === 'arcane_bolt' || p.kind === 'staff_bolt'
                    ? 0x56ccf2
                    : 0xffe8c2;
      ctx.vfx.spawnProjectileTrail(
        p.x,
        1.15,
        p.z,
        trailCol,
        p.kind === 'fireball' ? 1.15 : 0.72
      );
    }

    let remove = p.life <= 0;
    for (const o of ctx.wolves) {
      if (o.dead || p.hitWolves.has(o)) continue;
      if (Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < p.radius + 0.45) {
        p.hitWolves.add(o);
        const finalDmg = Math.round((p.dmg + ctx.store.getAttackBonus()) * atkMult);
        if (p.aoeRadius > 0) {
          const aoeColor = p.kind === 'fireball' ? 0xff6a1f : 0x43b9f5;
          for (const nearW of ctx.wolves) {
            if (
              !nearW.dead &&
              Math.hypot(nearW.m.position.x - p.x, nearW.m.position.z - p.z) <=
                p.aoeRadius
            ) {
              applyDamageToEnemy(ctx.combatContext, nearW, finalDmg, {
                slowMs: p.slowMs,
                vfxColor: aoeColor,
                heavy: true,
                knockback: 0.45,
              });
            }
          }
          ctx.vfx.spawnShockwave(p.x, p.z, aoeColor, {
            y: 0.25,
            startScale: 0.4,
            endScale: p.aoeRadius * 1.15,
            duration: 380,
            opacity: 0.95,
            thin: true,
          });
          ctx.vfx.spawnSparks(p.x, 1.0, p.z, aoeColor, 14, {
            speed: 0.011,
            upBias: 0.006,
            scale: 1.3,
          });
          ctx.raiseImpactShake(3.8);
          remove = true;
          break;
        } else {
          const hitCol =
            p.kind === 'pierce_arrow'
              ? 0xffd45e
              : p.kind === 'slow_arrow'
                ? 0x63cf77
                : p.kind === 'bone_spear'
                  ? 0x9cf0d1
                  : p.kind === 'throwing_dagger'
                    ? 0xb788ff
                    : p.kind === 'staff_bolt'
                      ? 0x43b9f5
                      : 0xffe4b8;
          applyDamageToEnemy(ctx.combatContext, o, finalDmg, {
            isBasic: p.isBasic,
            slowMs: p.slowMs,
            vfxColor: hitCol,
            heavy: p.pierce,
            knockback: p.pierce ? 0.4 : 0.22,
          });
          if (!p.pierce) {
            remove = true;
            break;
          }
        }
      }
    }
    if (remove) {
      ctx.scene.remove(p.mesh);
      ctx.projectiles.splice(i, 1);
    }
  }

  for (let i = ctx.skyStrikes.length - 1; i >= 0; i--) {
    const s = ctx.skyStrikes[i];
    s.delay -= dt;
    const frac = Math.max(0, s.delay / Math.max(1, s.totalDelay));
    s.mesh.position.y = 0.5 + frac * 13.5;
    s.ring.scale.setScalar(0.6 + (1 - frac) * 0.4);
    if (s.delay <= 0) {
      const isMeteor = s.radius > 3;
      const skyCol = isMeteor ? 0xff6a1f : 0x63cf77;
      const finalDmg = Math.round((s.dmg + ctx.store.getAttackBonus()) * atkMult);
      for (const o of ctx.wolves) {
        if (
          !o.dead &&
          Math.hypot(o.m.position.x - s.tx, o.m.position.z - s.tz) <= s.radius
        ) {
          applyDamageToEnemy(ctx.combatContext, o, finalDmg, {
            healOnHit: s.healOnHit,
            vfxColor: skyCol,
            heavy: true,
            knockback: isMeteor ? 0.9 : 0.45,
          });
        }
      }
      ctx.vfx.spawnShockwave(s.tx, s.tz, skyCol, {
        y: 0.22,
        startScale: 0.4,
        endScale: s.radius * 1.2,
        duration: isMeteor ? 560 : 380,
        opacity: 0.95,
        thin: true,
      });
      if (isMeteor) {
        ctx.vfx.spawnAuraPillar(s.tx, s.tz, 0xff5a14, {
          scale: 1.0,
          endScale: 2.6,
          duration: 540,
          opacity: 0.72,
        });
      }
      ctx.vfx.spawnSparks(s.tx, 0.8, s.tz, skyCol, isMeteor ? 20 : 10, {
        speed: isMeteor ? 0.014 : 0.009,
        upBias: isMeteor ? 0.009 : 0.005,
        scale: isMeteor ? 1.55 : 1.05,
        duration: isMeteor ? 560 : 380,
      });
      ctx.raiseImpactShake(isMeteor ? 8.5 : 3.2);
      ctx.scene.remove(s.mesh);
      ctx.scene.remove(s.ring);
      ctx.skyStrikes.splice(i, 1);
    }
  }

  for (let i = ctx.traps.length - 1; i >= 0; i--) {
    const trap = ctx.traps[i];
    trap.life -= dt;
    let triggered = trap.life <= 0;
    for (const o of ctx.wolves) {
      if (!o.dead && Math.hypot(o.m.position.x - trap.x, o.m.position.z - trap.z) < 1.3) {
        const finalDmg = Math.round((trap.dmg + ctx.store.getAttackBonus()) * atkMult);
        applyDamageToEnemy(ctx.combatContext, o, finalDmg, {
          stunMs: 2800,
          vfxColor: 0x63cf77,
          heavy: true,
          knockback: 0.1,
        });
        ctx.vfx.spawnShockwave(trap.x, trap.z, 0x63cf77, {
          y: 0.2,
          startScale: 0.4,
          endScale: 2.3,
          duration: 380,
          opacity: 0.92,
          thin: true,
        });
        ctx.vfx.spawnSparks(trap.x, 0.5, trap.z, 0xffd45e, 10, {
          spike: true,
          upBias: 0.008,
        });
        triggered = true;
        break;
      }
    }
    if (triggered) {
      ctx.scene.remove(trap.mesh);
      ctx.traps.splice(i, 1);
    }
  }

  const indoors = ctx.isIndoors();
  for (let i = ctx.summons.length - 1; i >= 0; i--) {
    const sum = ctx.summons[i];
    sum.life -= dt;
    sum.cool -= dt;
    if (sum.life <= 0 || indoors) {
      ctx.scene.remove(sum.rig);
      ctx.summons.splice(i, 1);
      continue;
    }
    let targetWolf: WolfEntity | null = null;
    let bestD = 12;
    for (const o of ctx.wolves) {
      if (o.dead) continue;
      const dw = o.m.position.distanceTo(sum.rig.position);
      if (dw < bestD) {
        bestD = dw;
        targetWolf = o;
      }
    }
    let walkingAlly = false;
    let attackingAlly = false;
    const pos = sum.rig.position;
    if (targetWolf) {
      const dx = targetWolf.m.position.x - pos.x;
      const dz = targetWolf.m.position.z - pos.z;
      const dist = Math.hypot(dx, dz);
      sum.rig.rotation.y = Math.atan2(dx, dz);
      if (dist > 1.35) {
        const sp = (sum.kind === 'wolf' ? 0.0052 : 0.004) * dt;
        pos.x += (dx / dist) * sp;
        pos.z += (dz / dist) * sp;
        walkingAlly = true;
      } else if (sum.cool <= 0) {
        attackingAlly = true;
        sum.cool = sum.kind === 'wolf' ? 1100 : 1400;
        applyDamageToEnemy(
          ctx.combatContext,
          targetWolf,
          sum.dmg + Math.floor(ctx.store.getAttackBonus() * 0.4),
          {
            vfxColor: sum.kind === 'wolf' ? 0x63cf77 : 0x3ce0a3,
            knockback: 0.2,
            source: 'ally',
          }
        );
      }
    } else {
      const angle = i * 2.1 + 1.2;
      const followX = ctx.hero.position.x + Math.sin(angle) * 1.9;
      const followZ = ctx.hero.position.z + Math.cos(angle) * 1.9;
      const dx = followX - pos.x;
      const dz = followZ - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.6) {
        sum.rig.rotation.y = Math.atan2(dx, dz);
        const sp = 0.0046 * dt;
        pos.x += (dx / dist) * Math.min(sp, dist);
        pos.z += (dz / dist) * Math.min(sp, dist);
        walkingAlly = true;
      }
    }
    sum.rig.userData.update(t, walkingAlly, attackingAlly);
  }
}

export function stepEnemies(
  ctx: EnemyAiContext,
  t: number,
  dt: number
): void {
  const hero = ctx.hero;
  const rand = ctx.rand;
  const clock = ctx.getClock();
  const dead = ctx.isDead();
  const indoors = ctx.isIndoors();
  const crouching = ctx.isCrouching();
  const safe = ctx.isSand(hero.position.x, hero.position.z);
  const isStealthed = clock < ctx.getStealthUntil();
  const curLang = ctx.store.state.settings?.language;

  for (const o of ctx.wolves) {
    const stat = ENEMY_STATS[o.kind];
    const w = o.m.position;
    if (o.dead) {
      o.dead += dt;
      o.m.rotation.z = Math.min(1, o.dead / 500) * 1.5;
      if (o.dead > 2500) o.m.visible = false;
      o.plate.sprite.visible = false;
      if (
        o.dead > stat.respawnMs &&
        Math.hypot(o.home.x - hero.position.x, o.home.z - hero.position.z) > 9
      ) {
        o.dead = 0;
        o.hp = o.maxHp;
        o.bossPhase = 2;
        o.angry = false;
        o.slowUntil = 0;
        o.stunUntil = 0;
        o.m.visible = true;
        o.m.rotation.z = 0;
        w.set(o.home.x, 0, o.home.z);
      }
      if (o.lastEmissiveHex !== 0) {
        o.lastEmissiveHex = 0;
        o.mats.forEach((m) => m.emissive.setHex(0));
      }
      continue;
    }

    const dx = hero.position.x - w.x;
    const dz = hero.position.z - w.z;
    const d = Math.hypot(dx, dz);
    const leash = Math.hypot(w.x - o.home.x, w.z - o.home.z);
    const detectRadius = crouching
      ? stat.aggroRadius * 0.2
      : stat.aggroRadius;
    if (!stat.passive && !dead && !safe && !isStealthed && d < detectRadius) {
      o.angry = true;
    }
    if (dead || safe || isStealthed || leash > 15 || d > 13) {
      o.angry = false;
    }
    o.cool -= dt;
    o.wait -= dt;

    let to: { x: number; z: number } | null = null;
    let speed = 0;
    let run = false;
    const stunned = clock < o.stunUntil;
    const slowed = clock < o.slowUntil;

    if (stunned) {
      o.hitIn = -1;
    } else if (o.hitIn > 0) {
      o.hitIn -= dt;
      if (o.hitIn <= 0 && d < stat.reach + 0.7 && !dead) {
        const shielded = clock < ctx.getShieldUntil();
        const shieldMult = shielded ? 1 - ctx.getShieldReduction() : 1;
        const defMult = 1 - ctx.store.getDamageReduction();
        const baseTaken = Math.max(1, Math.round(o.dmg * shieldMult * defMult));
        let taken = baseTaken;
        let thornsDamage = 0;
        let bastionProcced = false;
        if (ctx.store.state.playerClass === 'knight') {
          const maxHp = ctx.store.getMaxHp();
          const knightRes = resolveKnightIncomingHit({
            baseTakenDamage: baseTaken,
            hitCount: ctx.getKnightHitCounter(),
            maxHp,
          });
          ctx.setKnightHitCounter(knightRes.nextHitCount);
          taken = knightRes.finalDamage;
          thornsDamage = knightRes.thornsDamage;
          bastionProcced = knightRes.bastionTriggered;
          if (knightRes.bastionTriggered) {
            ctx.setBastionFlashUntil(clock + 1600);
            ctx.setHp(Math.min(maxHp, ctx.getHp() + knightRes.healAmount));
            ctx.setResource(
              Math.min(
                ctx.store.getMaxResource(),
                ctx.getResource() + knightRes.auraGain
              )
            );
            ctx.vfx.spawnShockwave(hero.position.x, hero.position.z, 0xffd45e, {
              y: 0.85,
              startScale: 0.45,
              endScale: 2.2,
              duration: 360,
              opacity: 0.92,
              thin: true,
            });
            ctx.vfx.spawnFloatingTextAt(
              hero.position.x,
              2.85,
              hero.position.z,
              tr(
                curLang,
                `درع الصمود! +${knightRes.healAmount}`,
                `Iron Bastion! +${knightRes.healAmount}`
              ),
              '#ffd45e',
              1.05
            );
          }
        }
        ctx.setHp(ctx.getHp() - taken);
        ctx.setHurt(350);
        ctx.setLastCombatAt(clock);
        playSfx('hurt', ctx.store.state.settings?.soundEnabled ?? true);
        if (o.kind === 'golem' || o.kind === 'boss_golem') {
          ctx.vfx.spawnShockwave(w.x, w.z, 0xff6a1f, {
            y: 0.16,
            startScale: 0.4,
            endScale: o.kind === 'boss_golem' ? 3.5 : 2.5,
            duration: 380,
            opacity: 0.88,
            thin: true,
          });
          ctx.raiseImpactShake(o.kind === 'boss_golem' ? 5.5 : 4.2);
        }
        if (shielded || bastionProcced) {
          ctx.vfx.spawnShockwave(
            hero.position.x,
            hero.position.z,
            bastionProcced ? 0xffd45e : 0x56ccf2,
            {
              y: 0.9,
              startScale: 0.45,
              endScale: 1.7,
              duration: 280,
              opacity: 0.9,
              thin: true,
            }
          );
          ctx.vfx.spawnFloatingTextAt(
            hero.position.x,
            2.5,
            hero.position.z,
            `${tr(curLang, 'صد', 'Block')} -${taken}`,
            bastionProcced ? '#ffd45e' : '#6bd6ff',
            0.95
          );
          ctx.raiseImpactShake(1.5);
        } else {
          ctx.vfx.spawnHitImpact(hero.position.x, hero.position.z, 0xff4238, {});
          ctx.vfx.spawnFloatingTextAt(
            hero.position.x,
            2.5,
            hero.position.z,
            `-${taken}`,
            '#ff5a4f',
            1.05
          );
          ctx.raiseImpactShake(3.2);
        }
        if (thornsDamage > 0 && !o.dead) {
          applyPassiveReflectDamage(ctx.combatContext, o, thornsDamage);
        }
      }
    } else if (
      stat.passive &&
      (o.angry || (!crouching && !isStealthed && d < 3.0))
    ) {
      const fd = d || 1;
      to = {
        x: w.x - (dx / fd) * 6,
        z: w.z - (dz / fd) * 6,
      };
      speed = slowed ? stat.speed * 0.55 : stat.speed;
      run = !slowed;
    } else if (o.angry) {
      o.lastCombatAt = clock;
      if (d > stat.reach) {
        to = hero.position;
        speed = slowed ? stat.speed * 0.5 : stat.speed;
        run = !slowed;
      } else if (o.cool <= 0) {
        const leap = rand() < 0.35;
        o.m.userData.attack(leap ? 'pounce' : 'bite');
        o.hitIn = leap ? 700 : 380;
        o.dmg = leap ? o.heavyDmg : o.baseDmg;
        o.cool = leap ? 2400 : 1650;
      }
      o.m.rotation.y = Math.atan2(dx, dz);
    } else {
      if (o.hp < o.maxHp && clock - o.lastCombatAt >= 6000) {
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.02 * (dt / 1000));
        if (o.kind === 'boss_golem') {
          o.bossPhase = o.hp > (o.maxHp * 2) / 3 ? 2 : o.hp > o.maxHp / 3 ? 1 : 0;
        }
      }
      if (leash > 3.5) {
        to = o.home;
        speed = 0.0022;
      } else if (o.wait <= 0) {
        o.wander = {
          x: o.home.x + (rand() - 0.5) * 5,
          z: o.home.z + (rand() - 0.5) * 5,
        };
        o.wait = 3000 + rand() * 4000;
      }
      if (!to && o.wander) {
        to = o.wander;
        speed = 0.0013;
      }
    }

    let wolfWalk = false;
    if (to && !stunned) {
      const mx = to.x - w.x;
      const mz = to.z - w.z;
      const md = Math.hypot(mx, mz);
      if (md > 0.2) {
        let x = w.x + (mx / md) * speed * dt;
        let z = w.z + (mz / md) * speed * dt;
        for (const q of ctx.solids) {
          if (q.down) continue;
          const ox = x - q.x;
          const oz = z - q.z;
          const l = Math.hypot(ox, oz);
          const min = q.r + 0.45;
          if (l < min && l > 0.001) {
            x = q.x + (ox / l) * min;
            z = q.z + (oz / l) * min;
          }
        }
        if (ctx.insideIsland(x, z, 1) && !ctx.isSand(x, z)) {
          w.x = x;
          w.z = z;
          wolfWalk = !run;
        } else {
          run = false;
        }
        o.m.rotation.y = Math.atan2(mx, mz);
      } else {
        o.wander = null;
      }
    }
    if (!indoors && (d < 28 || o.angry)) {
      o.m.userData.update(t, wolfWalk, false, run && Boolean(to));
    }
    o.flash -= dt;
    const nextEmissiveHex =
      o.flash > 0 ? 0x882018 : stunned ? 0x6b5610 : slowed ? 0x164258 : 0;
    if (o.lastEmissiveHex !== nextEmissiveHex) {
      o.lastEmissiveHex = nextEmissiveHex;
      o.mats.forEach((m) => m.emissive.setHex(nextEmissiveHex));
    }
    const showPlate = !indoors && (d < 18 || o.hp < o.maxHp);
    o.plate.sprite.visible = showPlate;
    if (showPlate) {
      o.plate.sprite.position.set(w.x, stat.barY, w.z);
      o.plate.update({
        level: o.level,
        name: tr(curLang, stat.name, stat.nameEn),
        hp: o.hp,
        maxHp: o.maxHp,
        isBoss: Boolean(stat.isBoss),
        isPassive: Boolean(stat.passive),
      });
    }
  }
}
