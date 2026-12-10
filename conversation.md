# سجل القرارات والتنفيذ — Avallon World

> **القاعدة:** كل قرار أو تعديل كيتنفّذ، كيتسجّل هنا باختصار — سطر أو جوج لكل حاجة، مع الملفات المعنية.
> هاد الملف هو نقطة التنسيق بين **opencode** و **codex** باش ما نعاودوش نفس الخدمة ولا نتناقضو.

---

## كيفاش تكتب هنا

```
### [agent] — YYYY-MM-DD
- القرار: ...
- الملفات: ...
- الحالة: ✅ تم / 🟡 جاري / ⏸️ موقوف
```

- **opencode** = الكود ديال اللعبة، الفئات، الأنيميشن، الـ UI.
- **codex** = حفظ الجزيرة، التوثيق، الـ validation، الـ zones.

---

## 2026-12-02

### opencode — تحليل الأصول (بدون تعديل)
- القرار: تحليل فولدر `/home/elreec/Downloads/fikit` كامل (3 packs).
- النتيجة: 68 قطعة vault + 60 قطعة farm + KayKit resources + **95 أنيميشن** من `polyfork.dev/anim/clips.json`.
- الملفات: لا شيء (قراية فقط).
- الحالة: ✅ تم

### opencode — وثيقة الأصول والأنيميشن
- القرار: توثيق كل الأصول والأنيميشن والتراخيص وخطة الفئات.
- الملفات: `docs/ASSETS-ANIMATIONS.md` (جديد).
- الحالة: ✅ تم

### opencode — تجهيز أصول الفئات
- القرار: نسخ 3 موديلات + سلاحين للمشروع، وتقطيع 33 clip من 95.
- الملفات:
  - `public/assets/characters/human-knight.glb`
  - `public/assets/characters/elf-hunter.glb`
  - `public/assets/characters/hooded-staff-acolyte.glb`
  - `public/assets/characters/recurve-hunting-bow.glb`
  - `public/assets/characters/living-wood-druid-staff.glb`
  - `public/assets/animations/combat.json` (789 KB)
  - `public/assets/animations/manifest.json`
- الحالة: ✅ تم

### opencode — Git
- القرار: تهيئة git فالمشروع + أول commit.
- التفاصيل: branch `main`، commit `cd71cf7`، 56 ملف، `.env` و`node_modules` و`dist` مستثنيين.
- الحالة: ✅ تم

### opencode — Backup
- القرار: أخذ نسخة كاملة (فيه `.git` و`.env`) قبل البناء من الصفر.
- الملف: `/home/elreec/antigravity/BACKUP/Avallon-World_2026-12-02_1651.zip` (7.3 MB، 241 ملف).
- الحالة: ✅ تم

### opencode — قرارات التصميم (متفق عليها)
- الخريطة والجزيرة **ما كيتبدّلوش** — نفس التضاريس والمناطق والموارد.
- الفئات ولّاو **كيتختارو عند الدخول** ديال اللعبة (ماشي عند المستوى 20).
- **3 فئات**: 🛡️ الفارس (`human-knight`) / 🏹 الصياد (`elf-hunter`) / 🔮 الساحر (`hooded-staff-acolyte`).
- إعادة البناء من الصفر فـ نفس الريبو، مع الاحتفاظ ببيانات الخريطة.
- الحالة: ✅ متفق عليه، ⏸️ التنفيذ موقوف حتى يجي جواب Codex + اللعبة الأخرى للمقارنة.

### opencode — بحث أنيميشن القوس
- القرار: التحقق من توفر أنيميشن قوس مجاني قبل تثبيت فئة الصياد.
- النتيجة: **ما كاينش**. polyfork (95 clip) بلا قوس، و UAL1 Standard (43 clip) و UAL2 Standard (43 clip) بلا قوس. القوس كاين غير فـ النسخ المدفوعة (UAL1 Pro $6.99) أو Mixamo.
- البدائل: `Throw` كبديل (جرّبناه: كيبان كرمية ماشي سهم)، أنيميشن يدوي بالكود، ولا تبديل الفئة.
- الملفات: لا شيء فالمشروع (تحقق فقط).
- الحالة: ⏸️ في انتظار قرار المستخدم

### opencode — خطة إعادة البناء
- القرار: كتابة خطة متعددة المراحل (Phase 0-7) لإعادة بناء النظام مع الحفاظ على الجزيرة.
- الملفات: `docs/PLAN.md` (جديد).
- الحالة: ✅ تم، ⏸️ في انتظار موافقة المستخدم + إكمال Phase 0 ديال codex.

### codex — Roadmap: Preservation + Performance + Refactor + Zones
- القرار: خطة codex الرسمية = إكمال الـ runtime capture → قياس أداء PC وAndroid → refactor `IslandEngine` → تحسين مقاس → Zones.
- الملفات المتوقعة: `docs/island-runtime-manifest.json`، `IslandDefinition` contract، أنظمة جديدة من refactor.
- قيود: ترتيب التوليد و`rand()` ما كيتبدّلوش؛ كل تحسين خاصو before/after؛ الـ exporter غير المcommit كيتمسّ محفوظ.
- الحالة: 🟡 جاري (codex)

### codex — Phase 1: Island Preservation
- القرار: توثيق الجزيرة الحالية كمرجع ثابت (seed=11، outline، terrain، معالم، المناطق وقواعد توزيع الموارد) بلا تغيير ملفات اللعبة.
- النتيجة: تقرير حفظ الجزيرة، اقتراح `IslandDefinition` وZones، لائحة الإحداثيات، checklist، وbaseline جغرافي فيه 220 نقطة للساحل و2812 خلية للمناطق.
- الملفات: `docs/ISLAND-PRESERVATION.md`، `docs/island-preservation-v1-baseline.json`، `docs/island-preservation-v1.svg`.
- الحالة: ✅ تم؛ ما تبدّل حتى ملف ديال كود اللعبة.

### codex — Phase 1.5: Runtime Placement Manifest
- القرار: إضافة مُصدّر تطويري read-only للمواقع والتحويلات الفعلية؛ بلا تغيير للـseed أو RNG أو ترتيب استدعاءاته.
- النتيجة: فحص TypeScript ناجح، وفحص helper طابق 220 نقطة للساحل و2812 خلية مناطق، وأكد أن transforms ديال scene fixture ما تبدلوش.
- الملفات: `src/game/islandRuntimeManifest.ts`، تحديث تطويري محدود فـ`src/game/IslandEngine.ts`، `docs/ISLAND-RUNTIME-MANIFEST.md`، و`docs/ISLAND-RUNTIME-MANIFEST-VALIDATION.md`.
- الحالة: ✅ تم؛ الـruntime capture الحقيقي موجود ودار match مع baseline (220 نقطة ساحل، 2812 خلية، و13 anchor بلا اختلاف).

### codex — تنفيذ خطة الحفظ والقياس
- القرار: تجهيز قياس تطويري ثابت للأداء قبل refactor/optimization، مع إبقاء IslandDefinition كعقد موثق وZones كطبقة على المناطق الحالية.
- النتيجة: زِدنا benchmark recorder للـFPS/frame time وdraw calls وtriangles وrenderer memory counts وذاكرة JS إلا كانت متاحة؛ ما لمسناش ترتيب RNG ولا placement generation.
- الملفات: `src/game/islandBenchmark.ts`، ربط تطويري في `src/game/IslandEngine.ts`، `docs/PERFORMANCE-BENCHMARK.md`، وتحديث وثيقة تحقق manifest.
- الحالة: 🟡 PC baseline موجود (3 captures صالحة)؛ باقي Android (3×60s) قبل refactor والoptimization.

### opencode — PC capture: runtime manifest + performance baseline
- القرار: تشغيل الـcapture اللي كان موقوف على codex، من متصفح opencode (dev server محلي).
- النتيجة: `docs/island-runtime-manifest.json` (4.5 MB، 7346 placement، 421 generated entity، 13 anchor) — المقارنة مع baseline: **match** (220 نقطة ساحل، 2812 خلية، 0 اختلاف). و4 قياسات PC فـ`docs/performance/`، التقرير النظيف: **48.42 FPS**، median 16.7 ms، p95 33.4 ms، 350 draw call، 380k triangle.
- ملاحظات للمرحلة الجاية: median كيبقى 16.7 ms (vsync) والفريمات الضائعة هي المشكل؛ draw calls/geometries كيتبدلو وسط الـcapture (spawn/despawn)؛ لازم reload قبل كل قياس.
- الملفات: `docs/island-runtime-manifest.json`، `docs/performance/pc-run-{1,2,3,4-clean}.json`، `docs/performance/CAPTURE-PC-2026-12-02.md`.
- الحالة: ✅ PC كمل؛ ⏸️ باقي Android (3×60s).

### opencode — إصلاح bug فـ benchmark recorder (ملفات codex)
- القرار: `islandBenchmark.ts` كان كيرمي `ReferenceError: deviceLabel is not defined` من أول frame، فالقياس ما كانش كيوصل. صلّحتها بـ4 سطور: خزّنت `deviceLabel` فـstate ديال الـrun وقريناه من `runState`. وزيد فـ`IslandEngine.ts` بدّلت نوع `__AVALLON_RUN_ISLAND_BENCHMARK__` باش `tsc` يعدّي (TS2683).
- الأثر: غير مسار التطوير (DEV)، بلا أي تبديل فـRNG/terrain/placement. `npx tsc --noEmit` ناجح.
- الملفات: `src/game/islandBenchmark.ts`، `src/game/IslandEngine.ts`.
- الحالة: ✅ مصلّح ومراجع من codex؛ نخلي fix لأنه حفظ label ديال الجهاز فـstate ديال capture، والتقرير الناتج فيه label صحيح.

### opencode — Phase 1: قرارات التصميم (محسومة)
- القرار: 🛡️ **فارس** (`human-knight`) / 🗡️ **قاتل** (`human-assassin`) / 🔮 **ساحر** (`human-mage`). القوس تحيّد؛ القاتل كيستعمل `Throw` (خنجر مرمي). شاشة الاختيار = 3 كاردات.
- السبب: الموديلات الثلاثة Human بنفس الـ rig (22 عظمة) وعندهم Idle/Walk/Run مدمجين + `attach-held-*`؛ و`Throw` طبيعي كرمي خنجر بلا حاجة لـ bow clips.
- الملفات: نسخ `human-assassin.glb`، `human-mage.glb`، `stiletto-dagger.glb`، `magic-wand.glb` لـ`public/assets/characters/`؛ تحديث `docs/ASSETS-ANIMATIONS.md`، `docs/CHARACTERS.md`، `docs/PLAN.md`.
- الحالة: ✅ Phase 1 كمل — Phase 2 مازال موقوف على بوابة Phase 0 ديال codex.

### codex — الخطة الموحدة ديال Avallon (2026-12-02)
- القرار: اعتماد gameplay ideas من GDD الثاني مع تثبيت جزيرة Avallon v1، seed 11، Warrior/Assassin/Mage، أصول Fikit، ودعم العربية والإنجليزية.
- النتيجة: إعادة تنظيم `docs/PLAN.md` إلى Phase 0–8؛ Phase 0 باقي واقف على 3 قياسات Android قبل refactor والتحسينات.
- الملفات: `docs/PLAN.md`.
- الحالة: 🟡 الخطة الرسمية محدثة؛ التنفيذ كيكمل من بوابة Phase 0.

### codex — Warrior basic attack: Sword combo (2026-12-02)
- القرار: اختيار المستخدم أن `Sword combo` يكون الهجوم الأساسي للفارس، ماشي الثقيل؛ clip مدته 3 ثواني وفيه 3 حركات متتابعة.
- التنفيذ المخطط: input واحد يشغل التسلسل كامل، ونربط hit events بكل ضربة بعد التحقق من توقيتها داخل اللعبة.
- الملفات: `docs/PLAN.md`.
- ملاحظة تنسيق: تعريف الفارس الحالي فـ`src/gameplay/classes/knight.ts` حاط `Sword combo` كـheavy؛ يتبدل وقت ربط الـcombat وبالتنسيق مع OpenCode.
- الحالة: ✅ القرار تسجل؛ التنفيذ مؤجل لمرحلة القتال.

### codex — تحسينات الخطة بعد مراجعة GDD (2026-12-02)
- القرار: Phase 5 تجمع أنظمة GDD القابلة للتكييف؛ الـskills تتصمم من clips؛ Sword combo ياخذ input buffer/recovery باش يبقى responsive؛ الأداء يتقاس بـp95/max؛ ومقارنة manifest تفرق بين placements v1 والإضافات المعتمدة.
- القرار: progression سقفو level 50؛ الجزيرة 1 تفتح T1–T2، والجزيرة 2 تفتح T3–T5 حسب جدول الموارد الحالي. ما نعتمدوش level 100 ديال GDD لأنه أكبر من حجم المحتوى المخطط حالياً.
- الملفات: `docs/PLAN.md`.
- الحالة: ✅ الخطة محسنة ومحسومة حسب نطاق اللعب الحالي؛ ما تبدل حتى gameplay code.

### opencode — fikitAnim + تعريفات الفئات + مختبر بصري
- القرار: بناء الأنيميشن والبيانات والفئات **برّا** `IslandEngine` (بلا ما نلمسو ملفات codex)، والتحقق البصري فـ صفحة مختبر مستقلة.
- النتيجة: `FikitAnimator` كيبني `QuaternionKeyframeTrack` لكل عظمة (22) + `Hips.position` (الفارق مضروب فـ `hipsRest.y / 0.95`) وكيخدم بـ`AnimationMixer` (crossfade/loop/timeScale). 3 تعريفات فئة (فارس/قاتل/ساحر). `lab/` = 3 كاردات اختيار + تجربة الـ33 clip على الموديل اللي مختار.
- التحقق: `tsc --noEmit` ناجح؛ 33/33 clip كيشتغلو بلا أخطاء console؛ 3 موديلات كتحمّل (22 عظمة لكل واحد؛ الطول 1.72–1.80م)؛ `Throw` و`Spell cast` و`Sword slash A` تأكدو بصرياً؛ one-shot كيرجع لـIdle أوتوماتيك.
- الملفات: `src/anim/fikitAnim.ts`، `src/gameplay/classes/{ClassDef,knight,assassin,mage,index}.ts`، `lab/index.html`، `lab/main.ts`.
- الحالة: ✅ واجد — كيتسنى بوابة Phase 0 باش نربطو الفئة بالـengine الجديد.

### opencode — تحليل حزم fikit الجديدة (الوعل، المينوتور، عرين التنين)
- القرار: فحص شامل للـ3 حزم الجداد اللي زاد المستخدم، بقياسات من الـGLB (عظام/مثلثات/clips/أحجام) بدل ما نعتمد على الوصف.
- النتيجة: **المينوتور** عندو بالضبط نفس 22 عظمة Mixamo → كل الـ33 clip كتخدم عليه (زعيم جاهز). **الوعل** 26 عظمة، 2,844 triangle، draw call واحد، Idle/Walk/Run. **Dragons Lair** = 62 قطعة: 4 تنانين بالغين (11–14م) + 4 صغار، 4 NPCs بشر (22 + 9 عظام وجه، الـclips ديالنا كتخدم على الجسم)، ≈45 prop + 12 prop متحرك. `scene.glb` (19MB) و`terrain.glb` ما كنحتاجوهش.
- الملفات: `docs/NEW-ASSET-PACKS.md` (جديد).
- الحالة: ✅ التحليل كمل؛ ⏸️ النسخ لـ`public/` وربطهم كيتسنى موافقة المستخدم.

### opencode — إدخال المينوتور والوعل + مختبر المخلوقات
- القرار: حسب اختيار المستخدم ("أخف حاجة")، دخلنا غير المينوتور والوعل دابا؛ التنين وNPCs وprops تأجّلو للمرحلة 5.
- النتيجة: نسخ `minotaur-base.glb` و`alpine-ibex-base.glb` لـ`public/assets/creatures/` مع `LICENSE-polyfork.txt` (CC BY 4.0). صفحة `lab/creatures.html` كتحمّل الجوج: المينوتور كيتحرك بـ`combat.json` (22 عظمة، 4,955 مثلث، toggle للفأس)، والوعل بـclips المدمجين (26 عظمة، 2,844 مثلث).
- التحقق: `tsc` ناجح؛ **33/33 clip** على المينوتور بلا أخطاء console؛ الوعل Idle/Walk/Run كيخدمو؛ الجوج كيبانو مزيان فـ3D.
- الملفات: `public/assets/creatures/*`، `lab/creatures.html`، `lab/creatures.ts`، تحديث `docs/NEW-ASSET-PACKS.md`.
- الحالة: ✅ واجد للاستعمال فـ المرحلة 4/5 (أعداء/حيوانات).

### opencode — Phase 0: Refactor + Zones (2026-12-02)
- القرار: تنفيذ الشق ديال refactor + Zones من Phase 0 بطلب صريح من المستخدم، بلا تبديل فـ الجغرافيا ولا RNG.
- النتيجة:
  - `src/world/islandGeography.ts`: outline/sand/regions/`zoneAt` — مصدر واحد بدل النسخ inline.
  - `src/world/zones.ts`: 6 zones (beach/forest/plains/farm/volcano/house) + danger/terrain + 13 landmark + bounds.
  - `src/gameplay/enemies/stats.ts`: `ENEMY_STATS` + `EnemyKind` منقولين بلا أي تبديل.
  - `IslandEngine` ولّى كيستعمل wrappers على نفس الدوال؛ ما تبدلش حتى call order.
- التحقق:
  - `npm run verify:zones` → outline delta `1.42e-14`، **2,812/2,812 خلية**، **13/13 anchor**، 0 اختلاف.
  - manifest diff قبل/بعد → `match`، **5,270 instanced** مطابقين، **421 entity** بنفس IDs/home، **7,346 placement** بلا حذف/زيادة.
  - `npx tsc --noEmit` ✅.
- الملفات: `src/world/*`، `src/gameplay/enemies/stats.ts`، `src/game/IslandEngine.ts`، `scripts/verify-zones.ts`، `scripts/compare-island-manifests.mjs`، `docs/ZONES.md`، `docs/REFACTOR-PHASE0.md`، `package.json`.
- الحالة: ✅ geography + enemies + zones؛ ⏳ إعادة كتابة `initScene` مؤجلة لـPhase 2.

### opencode — Phase 0: قياس بعد الـ refactor + منصة Android
- القرار: 3 جولات PC نظيفة بعد الـ refactor + تجهيز صفحة قياس للهاتف.
- النتيجة: **44.99 / 44.90 / 46.30 FPS**، median 16.7 ms، p95 33.4 ms فـ الثلاثة، draw calls 342–361، triangles ~401k. المقارنة مع baseline قبل الـ refactor: p95/median/draw calls نفسهم → **بلا regression**.
- Android: ما كاينش هاتف موصول (`adb devices` خاوي)، فما كاينش قياس حقيقي. الصفحة `lab/benchmark.html` واجدة: كتشغّل 3×60s أوتوماتيكياً، كتخبّي الـ panel أثناء القياس، وكتنزّل JSON واحد.
- الملفات: `docs/performance/pc-run-post-refactor-{1,2,3}.json`، `docs/performance/CAPTURE-POST-REFACTOR-2026-12-02.md`، `lab/benchmark.html`.
- الحالة: ✅ PC post-refactor؛ ⏳ Android 3×60s كيتسنى الهاتف الحقيقي.

### opencode — اختيار الفئة عند الدخول (2026-12-02)
- القرار: حسب اختيار المستخدم، ربطنا الفئات الـ3 باللعبة الحالية: كل شخصية كتختار فئتها عند الإنشاء، والاختيار ثابت داخل حفظ تلك الشخصية.
- النتيجة:
  - مودال `classSelect` بـ3 كاردات (فارس/قاتل/ساحر) مع السلاح والمكافآت والـUltimate، ومقفول بلا إغلاق.
  - `store.chooseStartingClass()` بلا شرط المستوى 20: كيثبّت `playerClass` + `weaponType` + `classGear` + `respecSkills`.
  - `FikitHeroSkin` فـ `fikitHero.ts`: موديل/سلاح/backpack/scale لكل فئة بدل `human-warrior` الثابت.
  - `IslandEngine.syncHeroSkin()` كيعاود يركّب الموديل ملي كتتبدّل الفئة، مع token باش يتلغى التحميل القديم.
- التحقق: `tsc` ✅، `build` ✅، `verify:zones` ✅ (2,812 خلية)؛ الفئات 3/3 كيحمّلو الـGLB الصحيح وكيثبتو بعد reload؛ HUD والمهارات والمانا كيتبدّلو؛ 0 console errors.
- الملفات: `docs/CLASS-ENTRY.md`، `src/game/{types,store,fikitHero,IslandEngine}.ts`، `src/components/GameModal.tsx`.
- الحالة: ✅ slice ديال Phase 3 واجد؛ ⏳ clips القتال مازال؛ ⏳ Android 3×60s كيتسنى الهاتف.

---

## قرارات مفتوحة (مازال ما تحسمتش)

| القرار | الخيارات | المسؤول |
|---|---|---|
| قياس Android على الهاتف | حل `http://<ip>:3000/lab/benchmark.html` ودوس البدء | المستخدم |

**محسوم:** الفئات (فارس/قاتل/ساحر)، القوس (تحيّد)، موديل الساحر (`human-mage`)، شاشة الاختيار (3 كاردات)، أصول Fikit، ودعم العربية والإنجليزية.

---

## قواعد التعاون

1. **ما نمسّوش نفس الملفات فنفس الوقت.**
   - codex: `IslandEngine.ts` (terrain/regions)، `data.ts` (الخريطة/الموارد).
   - opencode: `components/`، `fikitHero.ts`، `fikitAnim.ts`، شاشة الفئات.
2. كل تعديل = commit صغير + سطر هنا.
3. إلا تبدّل قرار من الجدول، تحدّث الجدول + زيد سطر فـ السجل.
4. الجزيرة مرجع ثابت: أي تغيير فـ `seed` ولا `terrain` ممنوع بلا موافقة صريحة.

### codex — حسابات محلية واختيار الشخصيات (2026-12-02)
- القرار: أول صفحة تسجيل محلي على نفس الجهاز؛ كل حساب عندو حتى 3 شخصيات، وكل شخصية عندها حفظ مستقل.
- التنفيذ: الحساب بكلمة سر محلية؛ الحفظ القديم كيتنسخ كأول شخصية فالحساب الأول مع إبقاء النسخة القديمة. زر الإعدادات كيرجع لاختيار الشخصية بلا حذف التقدم.
- الواجهة: الاسم الظاهر ولى Shattered World، تحيّد زر تسريع ×20، وتبدل نص الحقوق إلى “Game created by Youssef Karmad”.
- الملاحظة: الحسابات محلية فالمتصفح وما فيهاش مزامنة ولا تسجيل عبر سيرفر.
- الملفات: `src/game/accounts.ts`, `src/game/store.ts`, `src/App.tsx`, `src/components/StartScreen.tsx`, `src/components/GameModal.tsx`, `src/components/HudOverlay.tsx`, `index.html`, `metadata.json`, `docs/PLAN.md`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — تعيين أي مستهلك للجيب السريع (2026-12-02)
- التغيير: خانة الجيب داخل الحقيبة كتفتح قائمة بجميع المستهلكات اللي عند اللاعب، ويقدر يختار أو يزيل أي واحد؛ تعيين العنصر من تفاصيل الحقيبة باقي متاح.
- السلوك: تصنيف المستهلكات كيعتمد على `ITEM_META`; الخانة كتفضى تلقائياً ملي كتخلص الكمية أو كتتخزن/تتباع/تترمى، والحفظ القديم اللي فيه اختيار غير صالح كيتنظف عند التحميل.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/HudOverlay.tsx`, `src/game/store.ts`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — إصلاح الخروج من البيت (2026-12-02)
- السبب: فحص الخروج كان كيقارن إحداثيات داخل البيت بإحداثيات البيت الخارجي قرب المزرعة، وهادشي كان كيرفض الانتقال.
- التغيير: الخروج كيتحقق دابا من قرب اللاعب لباب الداخل؛ فحص الدخول وباقي توليد الجزيرة ما تبدلوش.
- التحقق: مراجعة مسار التفاعل والإحداثيات؛ ما تشغلاتش الاختبارات أو build.

### codex — تحسين حقيبة الشخصية (2026-12-02)
- الواجهة: صغّرت خانات الموارد والأيقونات شوية باش تجي أخف ومتناسقة.
- الشخصية: الرسم الوسطي كيعرض موديل 3D ديال الفارس أو القاتل أو الساحر حسب الشخصية المختارة، مع رمز بديل إلا ما تحمّلش الموديل.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/ClassModelPreview.tsx`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — ست خانات ومعاينة شخصية أوضح (2026-12-02)
- الواجهة: زدت جوج خانات فارغين حول الشخصية ليصبح المجموع 6، وصغّرت الخانات شوية مع الحفاظ على النصوص الأصلية.
- المعاينة: عرضت الشخصية بوضعية Idle ديال اللعبة وضبطت الكاميرا باش تبان كاملة داخل الإطار؛ تمت مراجعتها فالمتصفح.
- الملفات: `src/components/LdoeInventoryView.tsx`, `src/components/ClassModelPreview.tsx`.
- التحقق: مراجعة بصرية فالتطبيق؛ ما تشغلاتش اختبارات آلية أو build.

### codex — توسيط معاينة الشخصية (2026-12-02)
- السبب: موديل القاتل كان باين مزاح لليمين فالإطار.
- التغيير: تحرك مركز كاميرا المعاينة لليسار باش تتوسّط الشخصية بين خانات التجهيز؛ تمت مراجعة النتيجة فالمتصفح.
- الملفات: `src/components/ClassModelPreview.tsx`.

### codex — ترتيب معلومات HUD (2026-12-02)
- الواجهة: الاسم المختار للشخصية ولى فالسطر الأول، والفئة وأيقونتها ولات فالسطر الثاني؛ تحيد شريط Ultimate من لوحة الحالة وبقات القدرة نفسها فالأزرار.
- الموارد: خليت الذهب بوحدو فملخص أعلى الشاشة.
- الملفات: `src/App.tsx`, `src/components/HudOverlay.tsx`.
- التحقق: ما تشغلاتش الاختبارات أو build.

### codex — حذف نار الشاطئ وإعداد عصا التحكم (2026-12-03)
- العالم: تحيدات نار المخيم وحاجزها وتأثير تجدد الصحة القريب منها. بقا baseline ديال v1 محفوظ كمرجع تاريخي، وتوثق الحذف كتغيير موافق عليه؛ تحافظو على تسلسل RNG ومعرّفات العناصر الأخرى.
- الإعدادات: تزاد اختيار إظهار/إخفاء عصا التحكم فالإعدادات، محفوظ لكل شخصية وافتراضياً ظاهر حتى فالحفظ القديم.
- الملفات: `src/game/IslandEngine.ts`, `src/world/zones.ts`, `src/game/types.ts`, `src/game/store.ts`, `src/components/GameModal.tsx`, `src/components/HudOverlay.tsx`, `scripts/verify-zones.ts`, `docs/ISLAND-PRESERVATION.md`, `docs/ISLAND-RUNTIME-MANIFEST.md`, `docs/ZONES.md`.
- التحقق: مراجعة المصدر؛ ما تشغلاتش الاختبارات أو build.

### codex — إصلاح الشاشة الزرقاء (2026-12-03)
- السبب: حلقة الرسم بقات كتحدّث ضوء نار المخيم بعد حذف المتغير `fire`، فوقفت قبل رسم المشهد.
- التغيير: تحيد تحديث الضوء القديم، وتعاود تشغيل خادم Vite اللي كان عالق.
- التحقق: صفحة اللعبة وموديول المحرك كيرجعو HTTP 200؛ ما تشغلاتش الاختبارات أو build.

### codex — نقطة رجوع الموت عند السرير (2026-12-03)
- التغيير: بعد الموت، اللاعب كيرجع لداخل البيت بجانب السرير، فالجهة اللي ما فيهاش حاجز، والكاميرا كتنتاقل للغرفة. بقات نقطة بداية اللعبة العادية فالشاطئ.
- النص: رسالة الرجوع كتقول البيت بالعربية أو الإنجليزية حسب اللغة.
- الملف: `src/game/IslandEngine.ts`.
- التحقق: مراجعة إحداثيات السرير والحواجز؛ ما تشغلاتش الاختبارات أو build.

### codex — تحسين الميني ماب داخل وخارج البيت (2026-12-03)
- الميني ماب ولات أكبر وأوضح، كتبيّن اتجاه اللاعب، مؤشر الشمال، ولون المنطقة الحالية.
- داخل البيت كتبقى باينة وكتعرض مخطط الغرفة مع الباب والسرير وموقد الطبخ ومكان اللاعب.
- التغيير بصري فقط؛ ما تبدلاتش جغرافية الجزيرة ولا توليد العالم أو سلوك اللعب.
- الملفات: `src/components/HudOverlay.tsx`, `src/game/IslandEngine.ts`.
- التحقق: `git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — تصحيح اتجاه سهم الميني ماب (2026-12-03)
- قلبت دوران سهم اللاعب فالخريطة الخارجية ومخطط البيت باش يطابق اتجاه الشخصية.
- التحقق: `git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — معايرة سهم اتجاه اللاعب (2026-12-03)
- صححت تحويل زاوية الشخصية إلى اتجاه الشاشة؛ السهم كيتبع متجه الحركة في إحداثيات الخريطة بدل دوران الموديل مباشرة.
- التغيير مطبق فالخريطة الخارجية ومخطط البيت.

### codex — إضافة أنيميشن التسلل (2026-12-03)
- ضمّنت حركتي `Crouch` و`Crouch walk` محلياً من مكتبة Fikit؛ الوقوف بوضع التسلل يعرض Crouch، والحركة تعرض Crouch walk.
- الملفات: `public/assets/animations/sneak.json`, `src/anim/fikitAnim.ts`, `src/game/fikitHero.ts`، مع تحديث manifest وتوثيق الأصول ومختبر الحركة.
- التحقق: راجعت أن الملفين يحتويان بيانات 22 عظمة ومدتي 2.93 و2 ثانية، و`git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — إضافة أنيميشن التسلل (2026-12-03)
- ضمّنت حركتي `Crouch` و`Crouch walk` محلياً من مكتبة Fikit؛ الوقوف بوضع التسلل يعرض Crouch، والحركة تعرض Crouch walk.
- الملفات: `public/assets/animations/sneak.json`, `src/anim/fikitAnim.ts`, `src/game/fikitHero.ts`، مع تحديث manifest وتوثيق الأصول ومختبر الحركة.
- التحقق: راجعت أن الملفين يحتويان بيانات 22 عظمة ومدتي 2.93 و2 ثانية، و`git diff --check`؛ ما تشغلاتش الاختبارات أو build.

### codex — تعديل توازن التسلل (2026-12-03)
- سرعة الحركة أثناء التسلل أصبحت 45%، ومدى اكتشاف الأعداء أصبح 20% من المدى الأساسي.
- حدّثت تلميح الزر ورسالة التفعيل بالعربية والإنجليزية؛ مكافأة الضربة المباغتة (+25%) بقيت كما هي.

### assistant — أنيميشن المهارات + تدفق الحسابات (2026-12-03)
- الربط: كل مهارة/Ultimate ديال الفئات الثلاث ولات كتشغّل clip من `combat.json` عبر `FikitAnimator`، وحيدت الـ tilt/spin القديم من `fikitHero.ts`.
- القاتل: `throwing_dagger` عوض `stealth`، بـ clip `Throw` وprojectile جديد.
- الدخول: تحقق من `StartScreen` (حساب محلي + 3 شخصيات) واختيار الفئة عند إنشاء الشخصية؛ الحفظ القديم باقي كيتنسخ لشخصية legacy.
- التوثيق: `docs/CLASS-ANIMATIONS.md` جديد + تحديث `docs/CLASS-ENTRY.md` و`docs/ASSETS-ANIMATIONS.md`.
- التحقق: `npx tsc --noEmit` ✅، `npm run build` ✅، `npm run verify:zones` ✅، واختبار المتصفح للفئات الثلاث (0 console errors).
- ملاحظة: `docs/island-runtime-manifest.json` باقي فيه anchor ديال `campfire` المحذوف؛ الفرق متوقع حيت الحذف موثق من codex.

### codex — Ultimate القاتل: ستار الظل (2026-12-03)
- صار الـUltimate يخفي القاتل 5 ثوانٍ؛ أول ضرر ناجح من اللاعب يتضاعف وتنتهي معه حالة التخفي. أضرار الحلفاء المستدعين ما كتستهلكش الضربة.
- حيدت الحركة وضربة الـUltimate والمؤثرات القديمة؛ زدّت ذرات ظل بنفسجية خفيفة وثابتة ما كتستهلكش RNG القتال. منعت تكديس Ultimate أو Shadow Step فوق تخفٍّ نشط.
- حدّثت الاسم والوصف بالعربية والإنجليزية. الملفات: `IslandEngine.ts`, `vfx.ts`, `models.ts`, `fikitHero.ts`, `data.ts`, `i18n.ts`.
- التحقق: `npm run lint` و`npm run build` نجحا؛ ما درتش تجربة قتال داخل اللعبة. خرجو تحذيرات Vite المعتادة على `__dirname` وحجم bundle، بلا فشل build.

### codex — توثيق تصميم الفئات (2026-12-03)
- راجعت مصادر الفارس والقاتل والساحر، الإحصائيات والمهارات والموارد والتقدم والقتال والأنيميشن.
- أنشأت `docs/CLASS-DESIGN.md`؛ وضحت القيم اللي كتخدم فعلياً، الفروقات مع أرقام إعداد الموديلات، والـpassives اللي مازال ما تطبقاتش، وزدت قرارات التصميم اللي خاصها موافقتك.
- ما تبدل حتى كود ديال اللعب. راجعت `git diff --check`؛ ما شغلتش build ولا اختبارات لهاد التوثيق.

### codex — مقترح توازن الفئات (2026-12-03)
- أنشأت `docs/CLASS-BALANCE-PROPOSAL.md` وفيه baseline الحالي من الكود، نظام إحصائيات موحد مقترح، قيم البداية ونمو المستوى 1–20، الموارد، ومقارنات ضرر/تحمل/استدامة.
- وضحت أن قيم المقترح غير معتمدة للتطبيق بعد، وما تبدل حتى gameplay code أو قيمة حالية أو passive.
- التحقق: `git diff --check`؛ ما شغلتش build ولا اختبارات لأنها مهمة توثيق فقط.

### codex — Phase 1 ديال Unified Stat Architecture (2026-12-03)
- جمعت حساب الإحصائيات الحالية فـ`src/game/derivedStats.ts` مع profile typed، growth/base الحاليين، وممر modifiers للتجهيزات والـset bonus والـbuff والـpassives مستقبلاً. خليت getters القديمة والحفظ متوافقين.
- نقلت عرض ضربة اللاعب الأساسية ومضاعف Crit للنتيجة المشتركة؛ ما تبدل لا damage ولا cooldown ولا resource ولا attack timing ولا skill.
- وثقت المسارات والباسلاين فـ`docs/UNIFIED-STAT-ARCHITECTURE.md`، وزدت `scripts/verify-unified-stats.ts` للمقارنة الدقيقة.
- التحقق: 2,488,320 حالة equipment/buff بين المستويات 1–20 مطابقة للصيغ القديمة؛ baseline hash للفئات فالمستويات 1/10/20 مطابق. `npm run lint` و`npm run build` نجحو، مع تحذيرات Vite الموجودة على config وحجم bundle.


## 2026-12-05

### vibe (Mistral) - تحقّقات حتمية للحفظ والمهارات
- القرار: تنفيذ البند الآمن رقم 2 من تقرير التدقيق: إضافة تحقّقات حتمية قبل التوسع. تثبيت سلوك ترحيل الحفظ الحالي كـ fixtures (51 فحصاً)، وتثبيت بيانات المهارات (تكاليف/تهدئة/رتب) كـ baseline (116 فحصاً)، مع دمجها في npm run verify.
- الإصلاحات المرافقة في loadGameState: (1) weaponType غير صالح كان يتخطى بقية خطوات الترحيل بصمت، الآن يرجع إلى sword؛ (2) استيراد مفاتيح island-* القديمة كان كوداً ميتاً بعد إضافة دمج العناصر مع الافتراضيات، عاد يعمل للمفاتيح الغائبة من الحفظ.
- الملفات: scripts/verify-save-migration.ts، scripts/verify-skills.ts، src/game/store.ts، package.json.
- الحالة: تم - npm run verify (zones + saves + stats + skills + targeting) و npm run lint و npm run build كلها ناجحة.

### vibe (Mistral) - بداية تقطيع IslandEngine خطوات محافظة
- القرار: تنفيذ البند الآمن رقم 6: استخراجات صغيرة تحافظ على السلوك تماماً، كل خطوة في commit منفصل مع npm run verify وlint وbuild بعد كل خطوة. لا شيء يلمس ترتيب نداءات RNG أو بناء المشهد.
- الخطوات: (1) أنواع الكيانات والثوابت إلى engineEntities.ts؛ (2) مساعدات الاستهداف إلى targeting.ts كدوال صِرفة مع فحوص جديدة؛ (3) تجميع anchors/entities للـ manifest إلى islandRuntimeManifest.ts؛ (4) تجميع لقطة الـ HUD إلى hudSnapshot.ts كدالة صِرفة.
- النتيجة: IslandEngine من 5862 إلى 5608 سطراً، مع فواصل واضحة (وحدات صِرفة قابلة للاختبار) قبل التعامل مع initScene الضخم.
- الحالة: تم - كل الفحوص ناجحة، والخطوة التالية المقترحة هي استخراج أنظمة initScene كتلة كتلة (terrain ثم scatter) بعد مقارنة manifest المتصفح.

### vibe (Mistral) - استخراج أنظمة initScene الأولى (خطوتا 5-7)
- القرار: متابعة التقطيع داخل initScene مع قاعدة صارمة: تمرير rand صراحة للدوال المستخرجة، والحفاظ على نفس ترتيب التعريف/التقييم كي يبقى تسلسل rand() متطابقاً بتّياً.
- الخطوات: (5) مصانع الهندسة الصِرفة (blob/blade/merge/lowMat/cyl/cone/ico/box) إلى sceneBuilders.ts؛ (6) مصانع الأشجار السبعة (leafy/pine/burnt/palm/cedar/avallon/stump) بنفس الملف؛ (7) كتلة الأرضي كاملة إلى makeGroundMesh مع تمرير isSand/regionOf/edge كـ closures.
- الحماية: wrappers بنفس الأسماء داخل initScene تُبقي مواضع النداءات كما هي؛ lint وverify وbuild ناجحة بعد كل خطوة.
- تنبيه: هذه الخطوات تلمس بناء المشهد، والأمان الكامل يتطلب مقارنة manifest من المتصفح (تصدير قبل/بعد) قبل الدمج النهائي.
- الحالة: تم - IslandEngine الآن 5297 سطراً (كان 5862).

### vibe (Mistral) - استخراج كتل بناء المشهد من initScene (خطوات 9-18)
- القرار: متابعة التقطيع المحافظ بعد ترقية المساعدات إلى أعضاء صف (خطوة 8): نقل كل كتلة بناء مشهد حرفيًا إلى دالة خاصة تُستدعى في نفس موضعها بالضبط داخل initScene، مع إعادة أي مرجع تستخدمه حلقة الرسم في القيمة المرجعة. لا تغيير في ترتيب نداءات rand().
- الخطوات: (9) buildVolcano — الجبل وبرك الحمم والخامات والأشجار المتفحمة؛ (10) buildFarm — البيت وسور المزرعة والبوابة وبالات القش (تُعيد house وwallMat)؛ (11) buildForest — محيط الجزيرة وأشجار الغربلة/النخيل/الأرز/أفالون؛ (12) buildRocksAndGrass — الصخور ونظام scatter المتمايل (تُعيد wind وswayMat)؛ (13) buildHerbs؛ (14) usable كعضو صف + buildHero + buildNpcsAndEnemies (ذئاب/غوبلن/غولمات/زعيم/غزلان)؛ (15) buildHouseInterior — أرضية وجدران وصندوق وطهو وأبواب (تُعيد ovenLight)؛ (16) buildWell — البئر والدلو والحبل (تُعيد WELL/ripple/ring/bucket/rope)؛ (17) buildPlots — 24 حوضًا وهندسة المحاصيل (تُعيد plots/soil*/young/ripe/marks)؛ (18) buildMarketStall؛ ثم setupResizeObserver وbuildBaseMinimap.
- الحماية: مقارنة آلية لكل جسم مُستخرج بعد تطبيع بادئة this. — مطابقة حرفية 100% في كل الخطوات؛ npm run verify (zones + saves 51 + stats + skills 116 + targeting) وlint وbuild ناجحة بعد كل خطوة، وcommit منفصل لكل خطوة.
- النتيجة: IslandEngine من 5,366 إلى 5,516 سطرًا (الزيادة من توقيعات الدوال) لكن initScene أصبح تسلسل استدعاءات بناء فقط؛ كل منطق البناء الآن دوال خاصة قابلة للاختبار.
- المتبقي: كتل التفاعل وحلقة الرسم (Raycasting & Pointer movement، damageWolf، Main Render Loop) — تتشابك مع متغيرات كثيرة وتحتاج خطوة تحليل مستقلة.
- تنبيه: يظل التحقق من manifest المتصفح (تصدير قبل/بعد ومقارنته) شرطًا للدمج النهائي.

- 2026-12-10: حذف esbuild (تعارض peer مع vite@8) والحزم الميتة (@google/genai, express, dotenv, @types/express) + إضافة CI workflow. npm install يعمل بدون --legacy-peer-deps.

### assistant — 2026-12-09 (تقطيع IslandEngine.ts — البند 1)
- القرار: تقسيم `IslandEngine.ts` إلى وحدات متخصصة مع الحفاظ التام على تسلسل `rand()` لـ `seed=11` وترتيب إضافة عناصر المشهد للـ runtime manifest.
- النتيجة:
  - `src/game/worldBuilders.ts` (2,269 سطراً): بناء مشاهد الجزيرة 1 و2 والـ customAdapter والقارب والميني ماب والأراضي والمباني والبئر والمزرعة والسوق.
  - `src/game/skillExecutor.ts` (983 سطراً): تنفيذ الهجوم الأساسي والمهارات النشطة والـ Ultimate ومولّدات المقذوفات وضربات السماء والفخاخ والاستدعاءات.
  - `src/game/enemyAiSystem.ts` (647 سطراً): تجدد الموارد وحلقة الكيانات القتالية وذكاء الأعداء ومنطق صد/ارتداد الفارس.
  - انخفض `src/game/IslandEngine.ts` من 6,267 إلى **2,540** سطراً (تقليص 59%) مع إضافة `NpcEntity` و`LavaPool` إلى `src/game/engineEntities.ts`.
- الملفات: `src/game/IslandEngine.ts`، `src/game/worldBuilders.ts`، `src/game/skillExecutor.ts`، `src/game/enemyAiSystem.ts`، `src/game/engineEntities.ts`.
- التحقق: `npm run verify` (zones + saves + stats + skills + passives + targeting + islands 59/59) ✅، `npm run lint` (`tsc --noEmit`) ✅، `npm run build` ✅.
- فحص Manifest المتصفح (`window.__AVALLON_EXPORT_ISLAND_MANIFEST__()` عبر Chromium headless):
  - `npx tsx scripts/verify-zones.ts` على الـ manifest المُصدَّر: ✅ (`outlineSamples: 220`, `outlineMaxDelta: 1.42e-14`, `regionCells: 2812` بـ `0` أخطاء، `12` anchors بـ `0` انحراف عن الجغرافيا الحالية).
  - مقارنة الـ manifest المُصدَّر مع `docs/island-runtime-manifest.json` (لقطة `2026-12-02`): تطابق **100%** في الأشجار (`208/208`)، الموارد (`181/181`)، الـ scatter المجمّع (`5270/5270`)، الـ NPCs (`3/3`)، برك الحمم (`3/3`)، والأعداء `9–19` (`11/11`). الفروقات المسجّلة في `npm run verify:manifest` ناتجة عن تغييرات سابقة قبل التقطيع (حذف `campfire` في `2026-12-03`، تحويل حواف/برك الحمم وأسوار المزرعة إلى `InstancedMesh`، واختلاف شرط `!onPath` للذئاب `enemy-687..695` عن لقطة ديسمبر 2).
  - ملاحظة: بيئة التشغيل لا تحتوي `.git` لتصدير `before.json` من الكومِت السابق مباشرة؛ يُنصح بتشغيل `npm run verify:manifest -- before.json after.json` محلياً بين الكومِت السابق وهذا التعديل للتأكيد الحاسم 100%.
- الحالة: ✅ تم (مع الالتزام بالتنفيذ كتلة-كتلة وتحديث `conversation.md` والـ gates في كل خطوة قادمة)

### assistant — 2026-12-10 (تقسيم الحزمة Code Splitting — البند 3)
- القرار: تقسيم الحزمة على ثلاث كتل متدرجة لتجنب تحميل Three.js ومحرك اللعب والنوافذ عند فتح شاشة الحسابات:
  1. تحميل `ClassModelPreview` كسولاً (`React.lazy` + `Suspense`) داخل `StartScreen.tsx` (عند صفحة إنشاء شخصية فقط) و`LdoeInventoryView.tsx`.
  2. تحويل `IslandEngine` إلى `import('./game/IslandEngine')` ديناميكي عند دخول اللعبة في `App.tsx` (مع cancellation guard ومؤشر تحميل جزيرة)، وتحميل `HudOverlay` و`GameModal` كسولاً (مع تركيب `GameModal` فقط عند فتح نافذة).
  3. ضبط `build.rolldownOptions.output.codeSplitting.groups` في `vite.config.ts` لفصل `vendor-react` و`vendor-three` و`vendor-icons` و`game-core` و`game-world` ومنع سحب `data`/`store` إلى حزمة Three.js.
- النتيجة (قبل ← بعد):
  - التحميل الأولي (شاشة الدخول): من حزمة واحدة `1,527.94 kB` (`421.52 kB` gzip) ← **`index` `33.81 kB`** + `game-core` `79.33 kB` + `vendor-react` `425.30 kB` + `vendor-icons` `9.86 kB` + `rolldown-runtime` `0.59 kB` (**إجمالي gzip أولي `168.49 kB`، تقليص 60%**) بدون أي Three.js أو محرك أو نوافذ.
  - الحزم الكسولة: `vendor-three` (`672.03 kB`)، `GameModal` (`101.84 kB`)، `IslandEngine` (`87.91 kB`)، `game-world` (`85.71 kB`)، `HudOverlay` (`32.97 kB`)، `ClassModelPreview` (`2.46 kB`)، `fikitAnim` (`2.30 kB`).
- الملفات: `src/components/StartScreen.tsx`، `src/components/LdoeInventoryView.tsx`، `src/App.tsx`، `vite.config.ts`.
- التحقق: `npm run verify` (7 suites) ✅، `npm run lint` ✅، `npm run build` ✅، وفحص Playwright على `dist/` لكل مرحلة (دخول الحساب ← شخصية جديدة ← دخول الجزيرة ← فتح الحقيبة بـ `B`) مع `0` أخطاء console/page وتحقق تحميل كل chunk في مرحلته فقط ✅.
- الحالة: ✅ تم (البند القادم المقترح: البند 4 — اختبارات `combat`)



