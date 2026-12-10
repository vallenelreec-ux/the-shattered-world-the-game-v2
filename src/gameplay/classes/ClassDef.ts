/**
 * Data contract for a playable class. The class is picked once, at game
 * entry, and drives the model, the weapon, the stats and the clip set used by
 * `FikitAnimator`.
 */

export type ClassId = 'knight' | 'assassin' | 'mage';

export type ResourceKind = 'aura' | 'mana';

export interface ClassStats {
  maxHp: number;
  attack: number;
  defense: number;
  /** Movement speed multiplier over the shared base speed. */
  speed: number;
  /** Preferred attack distance in world units. */
  reach: number;
}

/** Clip names in `public/assets/animations/combat.json`. */
export interface ClassClips {
  idle: string;
  walk: string;
  run: string;
  /** Basic attack. */
  light: string;
  /** Charged / finisher attack. */
  heavy: string;
  /** First, second and third class skill. */
  skill1: string;
  skill2: string;
  skill3: string;
  /** Dedicated Ultimate (gauge) clip. */
  ultimate: string;
  hit: string;
  death: string;
}

export interface ClassDef {
  id: ClassId;
  /** Arabic display name. */
  name: string;
  /** One line shown on the selection card. */
  tagline: string;
  description: string;
  /** Emoji used until the card has a rendered portrait. */
  icon: string;
  /** Local GLB, already copied into `public/assets/characters/`. */
  modelUrl: string;
  /** Bone/prop node that holds the baked weapon. */
  weaponNode: string;
  /** Uniform scale applied on top of the model's native size. */
  scale: number;
  resource: ResourceKind;
  /** UI accent colour. */
  accent: string;
  stats: ClassStats;
  clips: ClassClips;
}
