# أنيميشن الفئات — من المهارة إلى الـ clip

> **الهدف:** كل حركة قتال ديال الهيرو (خفيف، ثقيل، 3 مهارات، Ultimate) كتجي من clip فـ `public/assets/animations/combat.json`، بلا أي transform مكتوب بالكود.
> آخر تحديث: 3 دجنبر 2026

---

## 1. المبدأ

- الجسم الإجرائي (`createWarrior`) كيبقى موجود ولكن **مخبّي**؛ هو اللي كيحمل الحركة، التصادم، توقيت الضربات، والكاميرا.
- الجسم المرئي هو GLB ديال الفئة (`human-knight/assassin/mage.glb`).
- `FikitAnimator` (`src/anim/fikitAnim.ts`) كيقرا `combat.json` ويركّب الـ quaternions على العظام (نفس أسماء Mixamo).
- الـ clips كلها **in-place**؛ الـ Hips كيرجع لمكانه، والحركة فـ العالم كتبقى مسؤولية `IslandEngine`.

```
IslandEngine.triggerSkill(id)
  └─ this.hero.userData.attack('skill1' | 'skill2' | 'skill3')
       └─ FikitHeroSkin.attack()          (src/game/fikitHero.ts)
            └─ clipFor(type) → clips.skillN
                 └─ FikitAnimator.play(clip, { loop: false, fadeMs: 90 })
                      └─ على finish: رجوع تلقائي للـ locomotion
```

نفس المسار للهجوم العادي (`slash`/`cast` → `light`، `whirl` → `heavy`) وللـ Ultimate (`ultimate`).

---

## 2. جدول الربط (المصدر: `src/gameplay/classes/*.ts`)

| الحركة | 🛡️ الفارس | 🗡️ القاتل | 🔮 الساحر |
|---|---|---|---|
| Idle | `Idle` | `Idle` | `Idle` |
| Walk | `Walk` | `Walk` | `Walk` |
| Run | `Run` | `Run` | `Run` |
| خفيف (`light`) | `Sword slash A` | `Sword slash B` | `Spell cast` |
| ثقيل (`heavy`) | `Sword combo` | `Throw` | `Spell raise` |
| مهارة 1 (`skill1`) | `Shield bash` | `Sword slash A` | `Spell cast` |
| مهارة 2 (`skill2`) | `Sword block` | `Roll` | `Spell raise` |
| مهارة 3 (`skill3`) | `Sword combo` | `Throw` | `Spell lower` |
| Ultimate | `Shield break` | `Slide` | `Spell idle` |
| إصابة | `Hit chest` | `Hit head` | `Hit chest` |
| موت | `Death` | `Death` | `Death` |

> ملاحظة: الـ mapping ديال القاتل كيبقى `Slide`، ولكن Ultimate «حجاب الظل» حالياً buff فوري (5 ثوانٍ اختفاء) وما كيشغّلش `Slide` ولا كيدير ضرر.

### المهارات المرتبطة بكل clip

| الفئة | `skill1` | `skill2` | `skill3` | Ultimate |
|---|---|---|---|---|
| الفارس | `shield_bash` | `fortress` | `blade_storm` | `earth_cleave` |
| القاتل | `double_stab` | `shadow_step` | `throwing_dagger` | `shadow_veil` |
| الساحر | `arcane_bolt` | `pyroblast` | `aether_barrier` | `meteor` |

> ترتيب `classSkills` فـ `data.ts` هو اللي كيحدد `skill1/2/3`. أي تبديل فـ الترتيب كيبدّل الـ clip تلقائياً.

---

## 3. التوقيتات فـ `IslandEngine`

| الحركة | `busy` | لحظة الإصابة | ملاحظة |
|---|---|---|---|
| خفيف | 320–420ms | فوري/حسب السلاح | `slash`/`cast` |
| ثقيل | 620–700ms | ~240ms | `whirl` |
| `shield_bash` | 760ms | 260ms | ضرر + stun + knockback |
| `fortress` | 1150ms | — | درع 60% + هالة |
| `blade_storm` | 2900ms | 70/850/1750ms | 3 ضربات (Sword combo) |
| `double_stab` | 560ms | 170ms | طعنة سريعة + crit |
| `shadow_step` | 1450ms | — | دحرجة + اختفاء |
| `throwing_dagger` | 1250ms | projectile | خنجر طائر + slow |
| `arcane_bolt` | 520ms | projectile | AoE صغير |
| `pyroblast` | 700ms | 240ms | AoE نار |
| `aether_barrier` | 620ms | — | حماية 50% + شفاء |
| Ultimate فارس | 1300ms | 620ms | درع 6s + stun |
| Ultimate قاتل | فوري | — | حجاب الظل: اختفاء + stealth 5s؛ بلا `Slide` وبلا ضرر |
| Ultimate ساحر | 1900ms | 900ms | نيزك |

هاد الجدول وصفي؛ المصدر هو `switch` فـ `triggerSkill` و`triggerUltimate`.

---

## 4. أفعال بدون clip خاص

`GENERIC_CLIPS` فـ `fikitHero.ts` كتعطي بدائل للأفعال اللي ماشي مهارات فئة:

| الفعل | الـ clip |
|---|---|
| `dash` / `backstep` | `Roll` |
| `chop` / `mine` / `pick` | `Sword attack` |

هادشي كيمنع أي رجوع للـ tilt/spin القديم.

> ملاحظة: `dash`/`backstep` بقاو غير كأفعال داخلية محتملة؛ ما بقاتش عندهم مهارة `ActiveSkillId`.

---

## 5. إضافة مهارة جديدة

1. زيد الـ id فـ `ActiveSkillId` (`src/game/types.ts`).
2. زيد التعريف فـ `SKILLS` (`src/game/data.ts`): resource, cooldown, damage, description.
3. زيد الحالة فـ `triggerSkill` (`IslandEngine`) مع `hero.userData.attack('skillN')`.
4. إلا كانت المهارة فـ kit ديال فئة، بدّل `classSkills` — الـ clip كيتبع الترتيب.
5. إلا بغيتي clip مختلف، بدّل `clips.skillN` فـ `src/gameplay/classes/<class>.ts`.

ما كاينش حاجة تربط الـ VFX بالـ clip؛ الـ VFX كيتطلق من نفس الـ `case` فـ `triggerSkill`.

---

## 6. التحقق (3 دجنبر 2026)

| الفحص | النتيجة |
|---|---|
| `npx tsc --noEmit` | ✅ 0 أخطاء |
| `npm run build` | ✅ |
| الفارس: `shield_bash` / `fortress` / `blade_storm` / Ultimate | ✅ الـ Hips كيتبدّل فـ كل clip، والدرع كيتفعّل |
| القاتل: `double_stab` / `shadow_step` / `throwing_dagger` / Ultimate | ✅ + projectile `throwing_dagger` كيتخلق |
| الساحر: `arcane_bolt` / `pyroblast` / `aether_barrier` / Ultimate | ✅ + projectile/نيزك |
| حفظ قديم (level 7) | ✅ كيتصفّر القتال، الكيت الجديد Rank 1، والنقاط كتعاود تت calculer (3) |
| console errors | ✅ 0 |

القياس كان على quaternion ديال `Hips` قبل/بعد كل مهارة: كل clip كيعطي دوران مختلف، ماشي نفس الوضعية.

---

## 7. حدود معروفة

- الـ clips ما فيهاش root motion؛ إلا بغينا حركة كتحرّك الشخصية خاصنا نضيفوها بالكود (كما هو دابا).
- موديلات الفئات عندها السلاح مدمج؛ ما كنبدلوش الـ mesh ديال السلاح فـ الوقت الحقيقي.
- NPCs (elder/Salem/Arthur) مازال على الـ rig الإجرائي — ماشي جزء من هاد الربط.
- القوس ما كاينش ليه clip فـ `combat.json`؛ القاتل كيستعمل `Throw` بدلاً منه.
