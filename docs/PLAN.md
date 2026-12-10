# خطة إعادة البناء — Avallon World / Shattered World

> **الهدف:** إعادة بناء نظام اللعبة من الصفر، مع الحفاظ على الجزيرة الحالية 100%.
> **الفكرة:** الخريطة ثابتة، اللعب جديد — فئات، قتال، أنيميشن، UI.
> **آخر تحديث للخطة الأصلية:** 2 دجنبر 2026
> **Status Note (2026-12-10):** This file is the original Phase 0–7 roadmap reference. For the live project snapshot, active constraints, and agent rules, treat [`AGENTS.md`](../AGENTS.md) and [`conversation.md`](../conversation.md) as authoritative. Notably, `IslandEngine.ts` modular splitting, class passives (`src/gameplay/passives.ts`), Island 2 boat-travel infrastructure (`src/world/islandRegistry.ts`), and Vite code splitting are now implemented; live `MAX_PLAYER_LEVEL` in `src/game/data.ts` is `20` while `MAX_CRAFT_LEVEL` is `50` (raising player cap to `50` remains an unapproved proposal).

---

## المبادئ

1. **الجزيرة مرجع ثابت.** `seed=11`، الـ outline، الـ terrain، والموارد ما كيتبدّلوش.
2. **البناء من الصفر للنظام، ماشي للعالم.** كنعاودو نكتبو الـ engine والـ gameplay، وكنستعملو بيانات الجزيرة كما هي.
3. **3 فئات كيتختارو عند الدخول.**
4. **خطوات صغيرة.** كل مرحلة = commits صغيرة + سطر فـ `conversation.md`.
5. **ملكية واضحة للملفات** بين opencode و codex (شوف آخر الوثيقة).
6. **ما كاينش دمج بلا validation.** أي تغيير فـ الجزيرة كيتقارن مع baseline.
7. الإضافات الجديدة ما كتبدلش RNG القديم أو مواضع v1؛ كتتسجل كإضافات معتمدة منفصلة فالمقارنة.

---

## المراحل

| # | المرحلة | المسؤول | المخرج | معيار القبول | الجهد |
|---|---|---|---|---|---|
| **0** | حفظ + قياس + refactor + Zones | codex | manifest + benchmarks + IslandDefinition + Zones | manifest مطابق + بلا regressions | كبير بزاف |
| **1** | قرارات التصميم | المستخدم + opencode | الفئات، القوس، شاشة الاختيار | موافقة صريحة | خفيف |
| **2** | الهيكل الجديد | opencode | Walking skeleton | اللاعب كيمشي فـ نفس الجزيرة بلا فرق | كبير |
| **3** | الفئات والشخصيات | opencode | 3 فئات كاملة | كل فئة عندها موديل + حركة + إحصائيات | كبير |
| **4** | القتال | opencode | Combat loop | قتال كامل مع عدو | كبير بزاف |
| **5** | المحتوى | opencode + codex | أعداء، NPCs، loot، مهام | حلقة لعب كاملة | كبير بزاف |
| **6** | UI / صوت / موبايل | opencode | HUD، حقيبة، خريطة، إعدادات | كلشي كيخدم فالموبايل | متوسط |
| **7** | أداء واختبار | الجميع | Build نهائي | 60fps هدف PC + frame budget واقعي لـAndroid + بلا أخطاء | متوسط |

---

## Phase 0 — خطة codex: حفظ → قياس → refactor → تحسين → Zones 🟡 جاري

### 1. إكمال حفظ الجزيرة
- تصدير placements الحقيقية ديال `seed 11` لـ `docs/island-runtime-manifest.json`.
- مقارنة الـ capture مع baseline، وحل أي فرق قبل المراحل الجاية.
- توثيق `IslandDefinition` versioned **كعقد** — بلا ما يولّي مصدر التوليد دابا.

### 2. قياس الأداء (Baselines)
- جولات قابلة للتكرار على **PC** و **Android mid-range** (نفس المسار، نفس الحالة، warm-up).
- PC: ✅ 3 قياسات صالحة؛ Android: ⏳ 3 قياسات foreground × 60 ثانية باقيين.
- تسجيل: متوسط FPS، median/p95/max frame time، draw calls، triangles، renderer memory counts، وbrowser heap إلا توفر.
- تسجيل الجهاز، المتصفح، الدقة، والإعدادات مع كل نتيجة.

### 3. Refactor قبل التحسين
- تقسيم `IslandEngine` لأنظمة صغيرة مع الحفاظ على ترتيب التوليد ونداءات `rand()` والـ gameplay.
- مقارنة placements مع الـ manifest + smoke checks بعد كل خطوة.
- تحسين منطقة وحدة فكل مرة: instancing للأشجار/الصخور، الظلال، عمر الأصول، collision، disposal.
- إعادة القياس بعد كل تغيير. الـ instanced objects خاصهم يبقاو كيتفاعلو ويتصادمو.

### 4. Zones
- إضافة metadata وحدود للـ zones فوق المناطق الحالية (beach, forest, plains, volcano, farm + المعالم).
- إعادة استعمال التصنيف الحالي والـ outline. بلا streaming/regeneration دابا.

### معايير القبول (من codex)
- [ ] `seed 11` + outline + terrain + landmarks + placements = مطابقين للـ baseline.
- [ ] refactor: manifest diff + gameplay checks = بلا تغيير فالسلوك.
- [ ] تحسين: before/after على PC و Android، بلا regressions؛ frame pacing/p95 جزء من القبول ماشي FPS المتوسط بوحدو.
- [ ] Zones: كل منطقة حالية كتتmaps بلا تغيير فالجغرافيا.

### ملاحظات
- الـ exporter ديال Phase 1.5 (غير المcommit) = عمل مشترك، ما كيتمسّش.
- الترتيب المختار: **benchmark → refactor → optimize**.
- الـ Android = هاتف حقيقي mid-range، كيتسجّل الموديل والإعدادات.

**ممنوع نبداو Phase 2 قبل ما تدوز هاد البوابة.**

---

## Phase 1 — قرارات التصميم (المستخدم + opencode) ✅ محسوم

| القرار | القرار النهائي |
|---|---|
| الفئات الثلاث | 🛡️ فارس (`human-knight`) / 🗡️ قاتل (`human-assassin`) / 🔮 ساحر (`human-mage`) |
| القوس | ❌ تحيّد — القاتل كيستعمل `Throw` (خنجر مرمي) بدل القوس |
| موديل الساحر | `human-mage` |
| شاشة البداية | حساب محلي ثم اختيار/إنشاء حتى 3 شخصيات مستقلة للحساب؛ اختيار الفئة ضمن إنشاء الشخصية |
| اسم اللعبة | Shattered World (Avallon World هو الاسم السابق واسم الجزيرة/المشروع الأصلي) |

**المخرج:** ✅ تحديث `docs/ASSETS-ANIMATIONS.md` + `docs/CHARACTERS.md` + `conversation.md`.

---

## Phase 2 — الهيكل الجديد (opencode)

**بنية الملفات المقترحة:**

```
src/
  core/          # loop, time, input, camera, renderer, assets
    Engine.ts
    Input.ts
    CameraRig.ts
    AssetLoader.ts
  world/         # adapter للجزيرة الحالية
    IslandAdapter.ts   ← كيستعمل بيانات الجزيرة بلا ما يبدّلها
    regions.ts
  gameplay/      # اللاعب، الفئات، القتال
    Player.ts
    classes/
      ClassDef.ts
      knight.ts
      assassin.ts
      mage.ts
    Combat.ts
    Enemies.ts
    Inventory.ts
  anim/
    fikitAnim.ts
  ui/            # React components
    ClassSelect.tsx
    Hud.tsx
    ...
```

**المهام:**
1. Engine loop (fixed timestep + render).
2. Asset loader (GLB + clips + cache + progress).
3. Input (keyboard + mouse + touch joystick).
4. Isometric camera (follow + zoom).
5. IslandAdapter: كياخد `IslandDefinition` من codex وكيبني المشهد.
6. Save/load v2 (versioned schema + migration).

**معيار القبول:**
- [ ] اللاعب كيمشي فـ نفس الجزيرة، نفس المعالم، نفس الموارد.
- [ ] ما كاينش تراجع على baseline ديال الجهاز؛ الأداء المستهدف النهائي كيتحدد من بعد Android benchmark.
- [ ] بلا أخطاء console.
- [ ] validation ضد baseline = 0 فروقات.

---

## Phase 3 — الفئات والشخصيات (opencode)

**المهام:**
1. `ClassDef`: id, name, model, weapon, stats, resource, skills, clips.
2. Character factory:
   - تحميل GLB + scale + attach weapons.
   - إخفاء/إظهار `attach-held-*`.
3. شاشة الاختيار: 3 فئات عند إنشاء كل شخصية (أيقونة + وصف + ستات)؛ الحساب المحلي يدير حتى 3 شخصيات بحفظ مستقل لكل وحدة.
4. `fikitAnim.ts`:
   - تحميل `combat.json`.
   - mapping بالعظام.
   - locomotion (Idle/Walk/Run) + actions + crossfade.
   - hips in-place scaling.
5. ربط الإحصائيات والمهارات، وتصميم skill kits حسب clips المناسبة لكل فئة، ماشي نقل مهارات Archer من GDD.
6. progression ديال اللعبة سقفو level 50، متوافق مع جدول الموارد الحالي: T1 (1–9)، T2 (10–19)، T3 (20–29)، T4 (30–39)، T5 (40–50). الجزيرة 1 كتبقى T1–T2؛ الجزيرة 2 كتفتح التدرج T3–T5. نعيد توازن XP curve عشان يوصل اللاعب لهاد المحطات مع المهام والمحتوى؛ ما نستوردوش level 100 ديال GDD.

**معيار القبول:**
- [ ] 3 فئات كيتختارو وكيبانو فـ 3D.
- [ ] كل فئة عندها موديل صحيح وسلاح.
- [ ] Idle/Walk/Run كيخدمو بلا طفران.

---

## Phase 4 — القتال (opencode)

**المهام:**
1. هجوم أساسي وثقيل لكل فئة (توقيت + VFX + صوت). هجوم الفارس الأساسي هو clip `Sword combo`: input واحد كيشغل الحركات الثلاثة بالتتابع، وhit events كتتزامن مع الضربات بعد التحقق من توقيتها داخل اللعبة. نضيف input buffer/recovery responsive حتى ما تحسش ضربة الـ3 ثواني ثقيلة فالاستخدام. mapping الحالي حاطه كـheavy؛ يتبدل وقت تنفيذ combat وبالتنسيق مع OpenCode.
2. Melee arc hit detection / projectile.
3. إصابة، knockback، موت، respawn.
4. مهارات لكل فئة مبنية على clips المتوفرة والمناسبة لسلاحها؛ كل skill كتحدد range، targets، damage، cooldown، VFX، وhit timing. ما نستعملوش kit قديم غير حيث كان مكتوب فالـGDD.
5. عدو أساسي (goblin) بـ AI: idle → chase → attack → death.

**معيار القبول:**
- [ ] قتال كامل: 3 فئات × 3 أنواع أعداء.
- [ ] الأنيميشن كيتزامن مع الضرر.
- [ ] بلا مشاكل فـ الـ hitbox.

---

## Phase 5 — المحتوى (opencode + codex)

- أعداء الجزيرة 1: goblins.
- أعداء الجزيرة 2: orcs + dragonborn (لاحقاً).
- NPCs: تاجر، معالج، مدرب.
- جمع الموارد من المواقع الحالية؛ Backpack منفصلة على صندوق Farm آمن، والموت يخسر نسبة من موارد الحقيبة فقط.
- Farm loop فوق farm/cabin/well/plots الحالية: زراعة، ري، حصاد، cooking buffs، وfarm upgrades.
- Crafting للـ5 gear slots، بوصفات وتدرج tiers المتفق عليها فـPhase 3.
- Loot + موارد KayKit (أيقونات)، ومهام/NPCs؛ cave وموضعها كيتحددو بعد manifest review بلا نقل landmark أو resource.
- نربط المهام بالـNPCs الحاليين بلا نقلهم أو استبدالهم؛ أي NPC إنقاذ جديد ياخذ هوية وموقع إضافي معتمد.
- Boat والجزيرة الثانية كيبقاو فـPhase 7، والجزيرة الثانية كتكون definition مستقلة.

**معيار القبول:** حلقة لعب كاملة (مهمة → جمع → صناعة → قتال → ترقية).

---

## Phase 6 — UI / صوت / موبايل

- HUD جديد (HP، مورد، مهارات، cooldowns).
- حقيبة + crafting + خريطة.
- إعدادات (لغة، صوت، حساسية).
- Joystick + أزرار للموبايل.
- موسيقى + SFX.

---

## Phase 7 — أداء واختبار

- Profiling (draw calls, triangles, GC).
- Instancing للأشجار/الصخور.
- LOD + culling.
- Save migration + bug bash.
- قياس FPS وp95/max frame time على PC وAndroid ومقارنة before/after مع نفس السيناريو.
- 60fps هدف PC النهائي؛ قبول Android كيتحدد على الهاتف المرجعي بعد baseline، مع مراقبة التقطيع والذاكرة.
- Build + deploy.

---

## مستوى الجهد (بلا وقت محدد)

ما كاينش deadline. كنخدمو حتى يكمّل كلشي، والترتيب هو اللي مهم.

| المستوى | المعنى |
|---|---|
| **خفيف** | جلسة وحدة، قرارات/توثيق |
| **متوسط** | 2-3 جلسات |
| **كبير** | عدة جلسات، نظام كامل |
| **كبير بزاف** | مرحلة كاملة، أعلى تعقيد |

**قاعدة:** ما كنتخطاوش مرحلة حتى تدوز البوابة ديالها. الجودة قبل السرعة.

---

## المخاطر والخطط البديلة

| الخطر | الاحتمال | الحل |
|---|---|---|
| فقدان مواقع الموارد بعد refactor | مرتفع | runtime manifest + diff (Phase 0) |
| تعارض الملفات مع codex | متوسط | ملكية واضحة + branches |
| أنيميشن ما كيتناسبش مع الـ rig | متوسط | اختبار مبكر (Phase 3) |
| القوس بلا أنيميشن | مؤكد | تأجيله أو UAL Pro |
| الأداء فالموبايل | متوسط | instancing + LOD |

---

## ملكية الملفات (تجنّب التعارض)

| الملف / المجال | المالك |
|---|---|
| `src/game/IslandEngine.ts` (terrain/regions) | **codex** |
| `src/game/data.ts` (الخريطة/الموارد) | **codex** |
| `islandRuntimeManifest.ts` + validation | **codex** |
| `src/core/`, `src/gameplay/`, `src/anim/` | **opencode** |
| `src/ui/`, `components/` | **opencode** |
| `docs/ASSETS-ANIMATIONS.md`, `CHARACTERS.md` | **opencode** |
| `conversation.md` | الاثنين (كل واحد كيزيد السطر ديالو) |

**قاعدة:** ما نمسّوش ملفات بعضنا بلا اتفاق مسبق.

---

## أول 5 مهام بعد ما يكمّل codex

1. **إنشاء branch** `feat/shattered-world`.
2. **تثبيت القرارات** (الفئات الثلاث + القوس) فـ `conversation.md`.
3. **`AssetLoader` + `Engine` loop** — skeleton كيخدم.
4. **`IslandAdapter`** — الجزيرة كترجع بنفس الشكل من البيانات الجديدة.
5. **`fikitAnim`** — الهيرو كيمشي ويتحرّك بالأنيميشن الجديد.

---

## المراجع

- `docs/ASSETS-ANIMATIONS.md` — الأصول والأنيميشن.
- `docs/CHARACTERS.md` — 28 موديل والأدوار.
- `docs/ISLAND-PRESERVATION.md` — الجزيرة والـ baseline.
- `conversation.md` — سجل القرارات.
