import type * as THREE from 'three';
import type { CompanionRig, NpcRig, WolfRig } from './models';
import type { MobaNameplate } from './nameplates';
import type { EnemyKind } from '../gameplay/enemies/stats';
import type { NpcId, TreeTypeId } from './types';

export const TARGET_LOCK_RANGE = 16;

export interface SolidCircle {
  id: string;
  x: number;
  z: number;
  r: number;
  down?: number;
}

export interface TreeObj extends SolidCircle {
  type: TreeTypeId;
  g: THREE.Group;
  m: THREE.Mesh;
  stump: THREE.Mesh;
  hp: number;
  down: number;
  shake: number;
  pending?: boolean;
  faded?: boolean;
}

export interface NodeObj extends SolidCircle {
  kind: 'ore' | 'herb';
  res: 'ore' | 'stone' | 'herb';
  m: THREE.Mesh;
  hp: number;
  down: number;
  shake: number;
  s: number;
  pending?: boolean;
}

export interface UsableTarget {
  id: string;
  x: number;
  z: number;
  reach: number;
  label: () => string;
  act: () => void;
  indoor: boolean;
}

export interface NpcEntity {
  id: NpcId;
  rig: NpcRig;
  usable: UsableTarget;
}

export interface LavaPool {
  id: string;
  x: number;
  z: number;
  r: number;
}


export interface WolfEntity {
  id: string;
  kind: EnemyKind;
  level: number;
  def: number;
  baseDmg: number;
  heavyDmg: number;
  xpReward: number;
  m: WolfRig;
  mats: Set<THREE.MeshStandardMaterial>;
  plate: MobaNameplate;
  home: { x: number; z: number };
  hp: number;
  maxHp: number;
  bossPhase: number;
  dead: number;
  flash: number;
  cool: number;
  hitIn: number;
  dmg: number;
  wander: { x: number; z: number } | null;
  wait: number;
  angry: boolean;
  slowUntil: number;
  stunUntil: number;
  lastCombatAt: number;
  lastEmissiveHex?: number;
}

export interface ChipParticle {
  id: string;
  m: THREE.Mesh;
  v: THREE.Vector3;
  life: number;
}

export interface ProjectileEntity {
  id: string;
  mesh: THREE.Object3D;
  kind:
    | 'arrow'
    | 'pierce_arrow'
    | 'slow_arrow'
    | 'staff_bolt'
    | 'fireball'
    | 'arcane_bolt'
    | 'bone_spear'
    | 'throwing_dagger';
  x: number;
  z: number;
  vx: number;
  vz: number;
  dmg: number;
  radius: number;
  pierce: boolean;
  aoeRadius: number;
  slowMs: number;
  hitWolves: Set<WolfEntity>;
  life: number;
  isBasic: boolean;
  trailTimer?: number;
}

export interface SkyStrikeEntity {
  id: string;
  mesh: THREE.Object3D;
  ring: THREE.Mesh;
  tx: number;
  tz: number;
  delay: number;
  totalDelay: number;
  radius: number;
  dmg: number;
  healOnHit: boolean;
}

export interface HunterTrapEntity {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  dmg: number;
  life: number;
}

export interface SummonEntity {
  id: string;
  kind: 'skeleton' | 'wolf';
  rig: CompanionRig;
  life: number;
  cool: number;
  dmg: number;
}

export interface PendingStrike {
  id: string;
  at: number;
  r: number;
  arc: number;
  n: number;
  ahead: number;
  healOnHit?: boolean;
  isBasic?: boolean;
  stunMs?: number;
  slowMs?: number;
  vfxColor?: number;
  vfxSlash?: {
    color: number;
    wide?: boolean;
    tilt?: number;
    scale?: number;
    spinSign?: number;
  };
  vfxRing?: number;
  vfxSpikes?: number;
  vfxShake?: number;
  knockback?: number;
}
