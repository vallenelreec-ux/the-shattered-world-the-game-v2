import * as THREE from 'three';
import {
  GLTFLoader,
  type GLTF,
} from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FikitAnimator, loadFikitClips } from '../anim/fikitAnim';
import type { WarriorActionType, WarriorRig } from './models';
import type { WeaponId } from './types';

/**
 * Replaces the playable hero's procedural body with a Polyfork character and
 * drives combat clips from `combat.json` and sneak locomotion from `sneak.json`.
 *
 * The gameplay rig (`createWarrior`) stays alive but hidden: it still owns
 * movement, hit windows, camera shake and the weapon/nameplate contracts. Only
 * the visual layer changes. One-shot clips cross-fade back to locomotion, so
 * the game never has to wait for an animation to finish.
 */

const HERO_URL = '/assets/characters/human-warrior.glb';
const BACKPACK_URL = '/assets/characters/adventurer-backpack.glb';

/** Combat clip names taken from `combat.json`, one set per playable class. */
export interface FikitHeroClips {
  idle: string;
  walk: string;
  run: string;
  light: string;
  heavy: string;
  skill1: string;
  skill2: string;
  skill3: string;
  ultimate: string;
  hit: string;
  death: string;
}

/** Visual configuration for one of the playable classes. */
export interface FikitHeroSkin {
  modelUrl: string;
  /** Node that holds the baked class weapon; it is shown as-is. */
  weaponNode?: string;
  /** Attach the adventurer backpack (legacy hero only). */
  backpack?: boolean;
  /** Uniform scale on top of the model's native size. */
  scale?: number;
  /** Per-class animation table. Defaults to the sword kit. */
  clips?: FikitHeroClips;
}

const DEFAULT_CLIPS: FikitHeroClips = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  light: 'Sword slash A',
  heavy: 'Sword combo',
  skill1: 'Shield bash',
  skill2: 'Sword block',
  skill3: 'Sword slash B',
  ultimate: 'Shield break',
  hit: 'Hit chest',
  death: 'Death',
};

const DEFAULT_SKIN: FikitHeroSkin = {
  modelUrl: HERO_URL,
  backpack: true,
  scale: 1,
  clips: DEFAULT_CLIPS,
};

/**
 * Actions that are not class skills still need a clip. These picks reuse the
 * closest authored motion instead of inventing a procedural tilt.
 */
const GENERIC_CLIPS: Partial<Record<WarriorActionType, string>> = {
  dash: 'Roll',
  backstep: 'Roll',
  warcry: 'Shield break',
  selfheal: 'Spell idle',
  chop: 'Sword attack',
  mine: 'Sword attack',
  pick: 'Sword attack',
};

const loader = new GLTFLoader();

function load(url: string): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}

function prepare(model: THREE.Object3D): void {
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    }
  });
}

type Locomotion = 'idle' | 'walk' | 'run' | 'crouch' | 'crouchWalk';

/**
 * Adds the animated class model as a sibling of the invisible procedural hero.
 * Returns a cleanup function, or null if the model or clip set could not load.
 */
export async function attachFikitHero(
  hero: WarriorRig,
  scene: THREE.Scene,
  getWeapon: () => WeaponId,
  skin: FikitHeroSkin = DEFAULT_SKIN
): Promise<(() => void) | null> {
  try {
    const clips = skin.clips ?? DEFAULT_CLIPS;
    const [gltf, clipSet] = await Promise.all([
      load(skin.modelUrl),
      loadFikitClips(),
    ]);

    const model = gltf.scene;
    prepare(model);
    model.scale.setScalar(skin.scale ?? 1);

    // The pack is cosmetic; a load failure must not block the hero skin.
    if (skin.backpack) {
      try {
        const packGltf = await load(BACKPACK_URL);
        const pack = packGltf.scene;
        pack.position.set(0, 0.92, -0.34);
        // Pack flap faces +Z; a character's back faces -Z.
        pack.rotation.y = Math.PI;
        prepare(pack);
        model.add(pack);
      } catch {
        /* keep the adventurer without the backpack */
      }
    }

    const heldSword = model.getObjectByName('attach-held-arming-sword');
    const heldShield = model.getObjectByName('attach-held-round-wooden-shield');
    const applyWeapon = (weapon: WeaponId) => {
      // A class model ships its own permanently anchored weapon.
      if (skin.weaponNode) {
        const classWeapon = model.getObjectByName(skin.weaponNode);
        if (classWeapon) classWeapon.visible = true;
        return;
      }
      const sword = weapon === 'sword';
      if (heldSword) heldSword.visible = sword;
      if (heldShield) heldShield.visible = sword;
    };
    applyWeapon(getWeapon());

    const visual = new THREE.Group();
    visual.name = 'fikit-hero';
    visual.add(model);
    scene.add(visual);

    // Hide the procedural body only after the replacement is ready.
    hero.visible = false;

    const animator = new FikitAnimator(model, clipSet);
    let locomotion: Locomotion = 'idle';
    let oneShot: string | null = null;

    const clipFor = (type: WarriorActionType): string | null => {
      switch (type) {
        case 'slash':
        case 'shoot':
        case 'cast':
          return clips.light;
        case 'whirl':
          return clips.heavy;
        case 'skill1':
          return clips.skill1;
        case 'skill2':
          return clips.skill2;
        case 'skill3':
          return clips.skill3;
        case 'ultimate':
          return clips.ultimate;
        default:
          return GENERIC_CLIPS[type] ?? null;
      }
    };

    const playLocomotion = (next: Locomotion, fadeMs = 160) => {
      if (oneShot) return;
      locomotion = next;
      const name =
        next === 'crouch'
          ? 'Crouch'
          : next === 'crouchWalk'
          ? 'Crouch walk'
          : clips[next];
      if (animator.playing === name && animator.has(name)) return;
      if (!animator.has(name)) return;
      animator.play(name, { loop: true, fadeMs });
    };

    animator.onFinished = (name) => {
      if (name !== oneShot) return;
      oneShot = null;
      playLocomotion(locomotion, 180);
    };

    if (animator.has(clips.idle)) {
      animator.play(clips.idle, { loop: true, fadeMs: 0 });
    } else {
      // Fall back to whatever locomotion clip the file actually has.
      const first = animator.names.find((n) => n.toLowerCase() === 'idle');
      if (first) animator.play(first, { loop: true, fadeMs: 0 });
    }

    const baseUpdate = hero.userData.update;
    const baseAttack = hero.userData.attack;
    const baseCancel = hero.userData.cancel;
    const baseSetWeapon = hero.userData.setWeaponType;
    const baseSetVisualBuffs = hero.userData.setVisualBuffs;

    let lastT = -1;

    hero.userData.setWeaponType = (weapon: WeaponId) => {
      baseSetWeapon(weapon);
      applyWeapon(weapon);
    };

    hero.userData.setVisualBuffs = (buffs) => {
      baseSetVisualBuffs(buffs);
      // The gameplay rig stays hidden; only the visible class model toggles.
      hero.visible = false;
      visual.visible = !buffs.stealthed;
    };

    hero.userData.attack = (type: WarriorActionType) => {
      baseAttack(type);
      const name = clipFor(type);
      if (!name || !animator.has(name)) return;
      oneShot = name;
      animator.play(name, { loop: false, fadeMs: 90, restart: true });
    };

    hero.userData.cancel = () => {
      baseCancel();
      oneShot = null;
      // The next `update` returns to locomotion; this avoids restarting the
      // walk cycle between a cancel and the attack that immediately follows.
    };

    hero.userData.update = (t: number, walking: boolean, crouching = false) => {
      baseUpdate(t, walking, crouching);

      const dt = lastT < 0 ? 0 : Math.min(0.05, Math.max(0, (t - lastT) / 1000));
      lastT = t;
      animator.update(dt);

      if (!oneShot) {
        const nextLocomotion: Locomotion = crouching
          ? walking
            ? 'crouchWalk'
            : 'crouch'
          : walking
          ? 'run'
          : 'idle';
        playLocomotion(nextLocomotion);
      }

      visual.position.copy(hero.position);
      visual.quaternion.copy(hero.quaternion);
    };

    return () => {
      hero.userData.update = baseUpdate;
      hero.userData.attack = baseAttack;
      hero.userData.cancel = baseCancel;
      hero.userData.setWeaponType = baseSetWeapon;
      hero.userData.setVisualBuffs = baseSetVisualBuffs;
      hero.visible = true;
      scene.remove(visual);
      animator.dispose();
    };
  } catch (err) {
    console.warn('[fikitHero] could not load the hero model or clips', err);
    return null;
  }
}
