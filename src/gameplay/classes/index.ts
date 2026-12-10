import type { ClassDef, ClassId } from './ClassDef';
import { knight } from './knight';
import { assassin } from './assassin';
import { mage } from './mage';

/** Order shown on the class selection screen. */
export const CLASSES: ClassDef[] = [knight, assassin, mage];

export const CLASS_BY_ID: Record<ClassId, ClassDef> = {
  knight,
  assassin,
  mage,
};

export function getClass(id: ClassId): ClassDef {
  return CLASS_BY_ID[id];
}

export type { ClassDef, ClassId, ClassClips, ClassStats, ResourceKind } from './ClassDef';
