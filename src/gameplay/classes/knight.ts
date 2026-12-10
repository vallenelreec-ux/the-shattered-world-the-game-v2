import type { ClassDef } from './ClassDef';

export const knight: ClassDef = {
  id: 'knight',
  name: 'الفارس',
  tagline: 'درع وسيف — قدرة تحمل عالية',
  description:
    'مقاتل مدرّع يشتبك عن قرب، يمتلك أعلى صحة وأقوى دفاع. يستخدم الضربة الدرعية لإرباك الخصوم وحماية موقعه.',
  icon: '🛡️',
  modelUrl: '/assets/characters/human-knight.glb',
  weaponNode: 'attach-held-arming-sword',
  scale: 1,
  resource: 'aura',
  accent: '#e8b04a',
  stats: {
    maxHp: 140,
    attack: 12,
    defense: 8,
    speed: 0.9,
    reach: 1.7,
  },
  clips: {
    idle: 'Idle',
    walk: 'Walk',
    run: 'Run',
    light: 'Sword slash A',
    heavy: 'Sword combo',
    skill1: 'Shield bash',
    skill2: 'Sword block',
    skill3: 'Sword combo',
    ultimate: 'Shield break',
    hit: 'Hit chest',
    death: 'Death',
  },
};
