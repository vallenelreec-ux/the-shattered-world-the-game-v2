# اختيار الفئة عند الدخول — ربط الفئات باللعبة الحالية

> **الهدف:** اللاعب كيختار وحدة من 3 فئات (فارس/قاتل/ساحر) **أول ما يدخل**، والاختيار كيبدّل الموديل، السلاح، المهارات، والـ HUD — بلا ما نمسّو الجزيرة ولا الـ RNG.

---

## 0. الدخول — حساب محلي + شخصيات

قبل اختيار الفئة، اللعبة كتطلب **حساب محلي** (ماشي سيرفر):

1. **شاشة الدخول** (`src/components/StartScreen.tsx`): تسجيل الدخول أو إنشاء حساب.
2. الحساب كيتخزّن فـ `localStorage['shattered-world.local-accounts.v1']`؛ كلمة السر بـ PBKDF2 (مع fallback محلي إلا ما كانش `crypto.subtle`).
3. من بعد الدخول → **شاشة الشخصيات**: حد أقصى **3 شخصيات** لكل حساب، وكل شخصية عندها `saveKey` مستقل (`shattered-world.character-save.<accountId>.<characterId>`).
4. الحفظ القديم `island-farm` كيتنسخ مرة وحدة لشخصية **«الشخصية السابقة»** (legacy) باش ما يضيعش التقدم.
5. فـ «شخصية جديدة» كتختار الاسم + الفئة من 3 كاردات، ومن بعد كتدخل مباشرة للعالم.

الاختيار فـ شاشة الشخصيات نهائي فـ هاد الحفظ؛ ما كاينش تغيير فئة من داخل اللعبة.

---

## 1. التجربة داخل اللعبة

1. أي حفظ قديم عندو `playerClass: 'adventurer'` → كيتفتح مودال **«اختر فئتك»** (للحفظات اللي سبقو نظام الحسابات).
2. المودال فيه 3 كاردات: 🛡️ الفارس، 🗡️ القاتل، 🔮 الساحر.
3. الكارد كيعرض: الأيقونة، الاسم، الوصف، السلاح، المكافآت (+HP/+ATK/+DEF)، والـ Ultimate.
4. الاختيار **نهائي** فـ هاد الحفظ؛ المودال ما كيتسدّش بالخارج ولا بـ X.
5. بعد الاختيار: كيتحمّل `human-{class}.glb`، كيتخبّى الجسم الإجرائي، وكتتبدّل المهارات فوراً.

الحفظات القديمة اللي عندها فئة أصلاً (`knight`/`assassin`/`mage`) كتدخل مباشرة للموديل ديالها بلا مودال.

---

## 2. الربط التقني

| الطبقة | المصدر | الاستعمال |
|---|---|---|
| الموديل + السلاح + الأيقونة + accent | `src/gameplay/classes/*` | `ClassDef.modelUrl` / `weaponNode` / `icon` / `accent` |
| بونص الصحة/الهجوم/الدفاع + المهارات + الـ Ultimate | `src/game/data.ts` (`CLASSES`) | نفس نظام التقدم القديم — بلا تعديل فـ الأرقام |
| الحالة | `GameSaveState.playerClass` + `weaponType` + `weaponChosen` | `knight`/`assassin`/`mage` |

### التدفق

```
initScene()
  └─ playerClass === 'adventurer' → openModal({ view: 'classSelect' })
       └─ store.chooseStartingClass(id)
            ├─ playerClass = id
            ├─ weaponType = preferredWeapon (sword/sword/staff)
            ├─ weaponChosen = true ; eq.classGear = true
            ├─ respecSkills()
            └─ onWeaponChanged()
                 └─ IslandEngine.syncWeaponAndResource()
                      ├─ refreshClassAccent()
                      └─ syncHeroSkin()  → attachFikitHero(..., ClassDef)
```

`syncHeroSkin` محمي بـ `heroSkinKey` + `heroSkinToken`: إلا تبدّلت الفئة أثناء تحميل سابق، التحميل القديم كيتلغى بلا ما يخلّي موديلين.

---

## 3. الملفات

| الملف | التغيير |
|---|---|
| `src/game/types.ts` | `ModalView` زاد `classSelect` + `ClassDef.icon` |
| `src/game/store.ts` | `chooseStartingClass()` — بلا شرط المستوى 20؛ `loadGameState(saveKey)` |
| `src/game/accounts.ts` | حسابات محلية (PBKDF2)، 3 شخصيات لكل حساب، `saveKey` مستقل، ونسخ `island-farm` القديم |
| `src/components/StartScreen.tsx` | شاشة الدخول / التسجيل / قائمة الشخصيات / إنشاء شخصية + اختيار الفئة |
| `src/components/ClassModelPreview.tsx` | معاينة 3D للموديل — مربوطة ومحمّلة كسولاً فـ `StartScreen.tsx` (إنشاء شخصية جديدة) و`LdoeInventoryView.tsx` |
| `src/game/fikitHero.ts` | `FikitHeroSkin` (modelUrl/weaponNode/backpack/scale/clips) + تشغيل clips من `combat.json` |
| `src/game/IslandEngine.ts` | `resolveHeroSkin()` + `syncHeroSkin()` + فتح المودال عند الدخول + ربط `skill1/2/3` و`ultimate` بالـ clips |
| `src/components/GameModal.tsx` | 3 كاردات + قفل الإغلاق + عنوان المودال + زر الخروج للشخصيات |
| `src/components/HudOverlay.tsx` | اسم الشخصية + أيقونة الفئة فـ الـ HUD |

### ملاحظات

- `attachFikitHero` بقا كيقبل `WeaponId` للتوافق، ولكن موديلات الفئات كتستعمل `weaponNode` ثابت (السلاح مركّب فـ الـGLB).
- الـ backpack كيتحمّل غير مع الموديل القديم `human-warrior` (fallback)، ماشي مع الفئات.
- فئة `adventurer` ما كتحمّلش الموديل ديالها فـ البداية باش ما نطلبوش `human-warrior.glb` بلا فائدة؛ المودال كيتحمّل بعد الاختيار.
- نظام «اختبار الفئة» القديم (المستوى 20، 6 فئات) بقا فـ الكود كمرجع، ولكن ما بقاش كيتفتح حيت الفئة كتختار قبل.

---

## 4. التحقق

| الفحص | النتيجة |
|---|---|
| `npx tsc --noEmit` | ✅ 0 أخطاء |
| `npm run build` | ✅ |
| `npm run verify:zones -- docs/island-runtime-manifest.json` | ✅ 2,812 خلية، 0 اختلاف |
| شاشة الدخول | ✅ حساب محلي، 0 أخطاء console |
| شاشة الشخصيات | ✅ 3/3، أيقونات وكلاسات صحيحة، الحد الأقصى مفعّل |
| الفارس | ✅ `knight` + `human-knight.glb` + `shield_bash/fortress/blade_storm` + clips |
| القاتل | ✅ `assassin` + `human-assassin.glb` + `double_stab/shadow_step/throwing_dagger` + clips |
| الساحر | ✅ `mage` + `human-mage.glb` + `arcane_bolt/pyroblast/aether_barrier` + مانا 140 + clips |
| إعادة التحميل | ✅ الشخصيات والحفظ كيثبتو، الموديل الصحيح كيتحمّل، ما كايرجعش المودال |
| console errors | ✅ 0 |

**تحقق بصري:** الثلاثة كيبانو فـ الجزيرة بموديلاتهم وأسلحتهم الصحيحة (فارس بدرع، قاتل بخنجر، ساحر بروب وعصا)، والـ HUD كيبين الاسم والفئة والمورد المناسب.

**تحقق الأنيميشن:** كل مهارة كيتبدّل فيها quaternion ديال `Hips` (ماشي نفس الوضعية)، و`throwing_dagger` كيخلق projectile. التفاصيل فـ [`CLASS-ANIMATIONS.md`](./CLASS-ANIMATIONS.md).

---

## 5. حدود معروفة

- تم لاحقاً ربط معاينة 3D (`ClassModelPreview`) بشكل كسول فـ شاشة إنشاء الشخصية (`StartScreen.tsx`) والحقيبة (`LdoeInventoryView.tsx`)؛ كاردات الاختيار السريعة تبقى خفيفة مع معاينة واحدة مميزة.
- الاختيار ما كيتغيّرش من داخل اللعبة؛ إلا بغينا respec/تغيير فئة من بعد، خاصنا نضيفو واجهة + قاعدة حفظ جديدة.
- الموديلات الثلاثة عندها Idle/Walk/Run مدمجين، وclips القتال (33) مربوطين دابا بـ`IslandEngine` عبر `FikitAnimator`.
- موازنة الأرقام كتستعمل بونص `data.ts` القديم، ماشي `ClassDef.stats` (اللي كتوصف القيم المطلقة فـ المختبر). هادشي مقصود باش ما نبدلوش توازن اللعبة الحالي.
- الحساب محلي فقط (localStorage)؛ ما كاينش سيرفر ولا مزامنة بين الأجهزة.

---

## 6. الخطوة الجاية

- إضافة preview 3D اختياري فـ الكاردات من بعد.
- اختبار الهاتف الحقيقي (Android 3×60s) باقي بوابة Phase 0 المفتوحة.
- NPCs (elder/Salem/Arthur) مازال على الـ rig الإجرائي؛ يخصهم نفس المعالجة فـ مرحلة لاحقة.
