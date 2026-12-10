import type { ClassDef } from './ClassDef';

export const mage: ClassDef = {
  id: 'mage',
  name: 'الساحر',
  tagline: 'سحر بعيد المدى — ضرر مرتفع',
  description:
    'يهاجم بالسحر من مسافة بعيدة بأعلى ضرر سحري ودفاع منخفض. يستطيع تفعيل درع أثيري مؤقت وإطلاق تعاويذ مدمرة.',
  icon: '🔮',
  modelUrl: '/assets/characters/human-mage.glb',
  weaponNode: 'attach-held-magic-wand',
  scale: 1,
  resource: 'mana',
  accent: '#a78bfa',
  stats: {
    maxHp: 85,
    attack: 16,
    defense: 3,
    speed: 1,
    reach: 8,
  },
  clips: {
    idle: 'Idle',
    walk: 'Walk',
    run: 'Run',
    light: 'Spell cast',
    heavy: 'Spell raise',
    skill1: 'Spell cast',
    skill2: 'Spell raise',
    skill3: 'Spell lower',
    ultimate: 'Spell idle',
    hit: 'Hit chest',
    death: 'Death',
  },
};
