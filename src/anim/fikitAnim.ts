import * as THREE from 'three';

/**
 * Plays the Polyfork animation clips (`public/assets/animations/combat.json`)
 * on any fikit character rig.
 *
 * The clips store, for every bone, an absolute local quaternion per keyframe,
 * plus a hips translation that is a **delta** from the rest pose. We rebuild
 * them as regular Three.js keyframe tracks so `AnimationMixer` handles
 * crossfades, looping and time scaling for us.
 *
 * In-place is inherent: hips values are offsets, not cumulative motion, so the
 * character never drifts away from the transform the game code sets.
 */

export interface FikitRawClip {
  times: number[];
  /** Flat quaternion components (x, y, z, w) per keyframe, for each bone. */
  tracks: Record<string, number[]>;
  /** Flat hips translation deltas (x, y, z) per keyframe. */
  hips: number[];
  cc0?: boolean;
}

export type FikitClipSet = Record<string, FikitRawClip>;

/** Hips height of the rig the clips were authored on. */
const SOURCE_HIPS_Y = 0.95;

const clipCache = new Map<string, Promise<FikitClipSet>>();

/** Loads (and caches) the extracted clip set. */
export function loadFikitClips(
  url = '/assets/animations/combat.json'
): Promise<FikitClipSet> {
  let pending = clipCache.get(url);
  if (!pending) {
    const loadSet = (assetUrl: string) =>
      fetch(assetUrl).then((res) => {
        if (!res.ok) {
          throw new Error(`[fikitAnim] failed to load ${assetUrl}: ${res.status}`);
        }
        return res.json() as Promise<FikitClipSet>;
      });
    pending =
      url === '/assets/animations/combat.json'
        ? Promise.all([loadSet(url), loadSet('/assets/animations/sneak.json')]).then(
            ([combat, sneak]) => ({ ...combat, ...sneak })
          )
        : loadSet(url);
    clipCache.set(url, pending);
  }
  return pending;
}

export interface FikitPlayOptions {
  /** Repeat forever (locomotion). Defaults to a one-shot action. */
  loop?: boolean;
  /** Crossfade duration in ms. Defaults to 160. */
  fadeMs?: number;
  /** Playback speed multiplier. Defaults to 1. */
  timeScale?: number;
  /** Rewind before playing. Defaults to true. */
  restart?: boolean;
}

export interface FikitAnimatorOptions {
  /**
   * Multiplier for the hips translation deltas. Defaults to the model's
   * rest hips height divided by the source rig height, so tall and short
   * characters keep the same silhouette.
   */
  hipsScale?: number;
  /** Name of the root bone. Defaults to `Hips`. */
  hipsBone?: string;
}

export class FikitAnimator {
  readonly clips: FikitClipSet;
  /** Called when a one-shot clip reaches its last frame. */
  onFinished: ((clipName: string) => void) | null = null;

  private readonly root: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly hipsBone: string;
  private readonly hipsRest = new THREE.Vector3();
  private readonly hipsScale: number;
  private current: THREE.AnimationAction | null = null;
  private currentName: string | null = null;

  constructor(
    root: THREE.Object3D,
    clips: FikitClipSet,
    options: FikitAnimatorOptions = {}
  ) {
    this.root = root;
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.hipsBone = options.hipsBone ?? 'Hips';

    const hips = root.getObjectByName(this.hipsBone);
    if (hips) this.hipsRest.copy(hips.position);
    this.hipsScale =
      options.hipsScale ??
      (this.hipsRest.y > 0 ? this.hipsRest.y / SOURCE_HIPS_Y : 1);

    this.mixer.addEventListener('finished', (event) => {
      const action = (event as unknown as { action: THREE.AnimationAction }).action;
      this.onFinished?.(action.getClip().name);
    });
  }

  /** Every clip name available in the set. */
  get names(): string[] {
    return Object.keys(this.clips);
  }

  get playing(): string | null {
    return this.currentName;
  }

  has(name: string): boolean {
    return name in this.clips;
  }

  play(name: string, options: FikitPlayOptions = {}): THREE.AnimationAction | null {
    const raw = this.clips[name];
    if (!raw) {
      console.warn(`[fikitAnim] unknown clip "${name}"`);
      return null;
    }

    const action = this.getAction(name);
    const loop = options.loop ?? false;
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.setEffectiveTimeScale(options.timeScale ?? 1);
    if (options.restart !== false) action.reset();
    action.setEffectiveWeight(1);
    action.play();

    const fade = (options.fadeMs ?? 160) / 1000;
    if (this.current && this.current !== action) {
      if (fade > 0) {
        action.crossFadeFrom(this.current, fade, true);
      } else {
        this.current.stop();
      }
    }

    this.current = action;
    this.currentName = name;
    return action;
  }

  /** Stops every action and clears the current clip. */
  stop(): void {
    this.mixer.stopAllAction();
    this.current = null;
    this.currentName = null;
  }

  update(deltaSeconds: number): void {
    if (deltaSeconds > 0) this.mixer.update(deltaSeconds);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
    this.current = null;
    this.currentName = null;
  }

  private getAction(name: string): THREE.AnimationAction {
    const cached = this.actions.get(name);
    if (cached) return cached;

    const clip = this.buildClip(name, this.clips[name]);
    const action = this.mixer.clipAction(clip);
    this.actions.set(name, action);
    return action;
  }

  private buildClip(name: string, raw: FikitRawClip): THREE.AnimationClip {
    const tracks: THREE.KeyframeTrack[] = [];

    for (const [bone, flat] of Object.entries(raw.tracks)) {
      const values = new Float32Array(flat.length);
      values.set(flat);
      tracks.push(
        new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, raw.times, values)
      );
    }

    if (raw.hips.length) {
      const values = new Float32Array(raw.hips.length);
      for (let i = 0; i < raw.hips.length; i += 3) {
        values[i] = this.hipsRest.x + raw.hips[i] * this.hipsScale;
        values[i + 1] = this.hipsRest.y + raw.hips[i + 1] * this.hipsScale;
        values[i + 2] = this.hipsRest.z + raw.hips[i + 2] * this.hipsScale;
      }
      tracks.push(
        new THREE.VectorKeyframeTrack(`${this.hipsBone}.position`, raw.times, values)
      );
    }

    return new THREE.AnimationClip(name, -1, tracks);
  }
}
