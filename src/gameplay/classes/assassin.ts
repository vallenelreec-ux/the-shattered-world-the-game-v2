import type { ClassDef } from './ClassDef';

export const assassin: ClassDef = {
  id: 'assassin',
  name: 'القاتل',
  tagline: 'خناجر وسرعة — يضرب وينسحب',
  description:
    'مقاتل خفيف وسريع، يهاجم بالخنجر عن قرب ويرمي الخناجر عن بُعد. صحته محدودة لكنه يعتمد على التفادي والتخفي.',
  icon: '🗡️',
  modelUrl: '/assets/characters/human-assassin.glb',
  weaponNode: 'attach-held-stiletto-dagger',
  scale: 1,
  resource: 'aura',
  accent: '#6ee7b7',
  stats: {
    maxHp: 95,
    attack: 15,
    defense: 4,
    speed: 1.2,
    reach: 1.5,
  },
  clips: {
    idle: 'Idle',
    walk: 'Walk',
    run: 'Run',
    light: 'Sword slash B',
    heavy: 'Throw',
    skill1: 'Sword slash A',
    skill2: 'Roll',
    skill3: 'Throw',
    ultimate: 'Spell idle',
    hit: 'Hit head',
    death: 'Death',
  },
};
