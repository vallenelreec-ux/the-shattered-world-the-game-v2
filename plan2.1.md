## خطة مفصلة لتحسين اللعبة

### المرحلة 1: تثبيت أساسيات اللعب
1. **تحسين الانتقال والإدخال**
   - توحيد نظام الحركة بين لوحة المفاتيح، الماوس، الـjoystick، ومفاتيح الهاتف الافتراضية.
   - منع تكرار الأوامر أثناء فتح النوافذ أو المشاهد السريعة.
   - إضافة أوضاع تحكم قابلة للتخصيص واختبارها فعليًا على هاتف متوسط.

2. **فصل المحركات**
   - تقليل مسؤوليات `src/game/IslandEngine.ts` عبر إخراج الأنظمة إلى وحدات مستقلة: الحركة، التصادم، القتال، الجولات، جمع الموارد، والمنطقة.
   - الحفاظ على واجهات صغيرة ومحددة يمكن اختبارها دون تشغيل المشهد كاملًا.
   - الاحتفاظ بإصدارات مرحلية قابلة للتراجع.

3. **إنشاء ا��تبارات تلقائية**
   - اختبارات للإحصاءات والمشتقات من `derivedStats.ts`.
   - اختبارات للقدرات والمهلة والترقيات من `skillExecutor.ts`.
   - اختبارات للحفظ والتحميل والهجرة في `GameStore`.
   - اختبارات لمولد الجزيرة وزona IDs وتوفر الموارث.
   - ربطها بـ `npm run verify` وCI.

### المرحلة 2: إصلاح الاستقرار والحفظ
1. **حماية بيانات اللاعب**
   - إضافة backup تلقائي قبل الترقية ونسخة تصدير/استيراد يدويًا.
   - تحديد قواعد migration صريحة لكل schema قديمة.
   - اختبار حفظ العناصر، المعدات، المهارات، المزارع، الأراضي، الجزر وحالة quests.

2. **إزالة مخاطر حفظ غير المتسقة**
   - توحيد معرّفات العناصر والمهارات والمناطق والأزرار.
   - عدم إعادة بناء loadouts القديمة بصمت؛ إنشاء migration واضح أو رفض مع backup.
   - منع فقد مخزون الـchest أو plots عند السفر.

3. **اختبارات الموبايل**
   - تشغيل المشهد idle وcombat وtravel على عدة هواتف Android حقيقية.
   - قياس FPS وp95 frame time واستهلاك الذاكرة وعدد draw calls.
   - وضع قائمة “device-tested” بدل الادعاءات غير المؤكدة.

### المرحلة 3: تحسين القتال والتوازن
1. **توحيد مصدر الحقيقة للإحصاءات**
   - استخدام `src/game/data.ts` و`derivedStats.ts` حصريًا للأرقام الحية.
   - اعتبار ملفات `src/gameplay/classes/*.ts` إعدادات visual/clip فقط، لا مصادر للاقتصاد أو القتال.
   - تجميع جميع modifiers ضمن pipeline واحد قابل للتدقيق.

2. **إعادة مراجعة ثلاث فئات**
   - Knight: المتانة والدعم والتحكم.
   - Assassin: burst وstealth وmobility.
   - Mage: AoE وresource management والحماية.
   - قياس DPS, survivability, burst, clear speed ووقت إغلاق المحتوى بدل الاعتماد على الحدس.

3. **تحسين enemies والـboss**
   - فصل tuning من AI.
   - إضافة حالات واضحة: idle, detect, chase, attack, stunned, reset.
   - اختبار boss phases وتوازن elite enemies في مناطق مختلفة.

4. **إكمال الـpassives**
   - تأجيل `iron_bastion`, `shadow_instinct`, `arcane_flow` حتى اكتمال قاعدة unlock/storage/modifier.
   - وضع اختبار توازن يثبت أن passive له أثر واضح ولا يغير save schema.

### المرحلة 4: تحسين العالم والاستكشاف
1. **حماية الجزيرة الأولى**
   - الحفاظ على seed 11، حدود الجزيرة، 220 زاوية، 42 ring والـlandmarks الحالية.
   - تشغيل manifest verification قبل وبعد أي تعديل في geography أو scene construction.
   - منع استدعاءات `rand()` الإضافية في scene generation دون موافقة وتصميم إعادة توليد.

2. **إضافة نظام islands كاملًا**
   - توسيع `islandRegistry.ts` وربط travel وBoat repair بواجهة واضحة.
   - إبقاء Island 1 كـhome island وIsland 2 كـfallback حتى اكتمال adapter.
   - نقل المخزون وفق القواعد المعتمدة: bag يتحرك، chest وfarm يبقيان في Island 1.

3. **زيادة وضوح الاستكشاف**
   - تحسين الخريطة، labels، landmarks، NPC indicators وtrackable objectives.
   - إضافة route guidance وzone danger levels.
   - توحيد أسماء المناطق وعلاقاتها بين docs وruntime وHUD.

### المرحلة 5: تحسين الـUX والمحتوى
1. **تبسيط واجهات البداية والهندسة**
   - شاشة account واضحة: إنشاء، دخول، ترقية كائن قديم، إلخ.
   - تحسين أسماء العناصر والأزرار والإشعارات بالعربية والإنجليزية.
   - تقليل المعلومات المعروضة في HUD مع أول مرة onboarding مختصر.

2. **إضافة progression واضح**
   - أهداف قصيرة، منتصفية وطويلة المدى.
   - خط quests واضح من بدء Island إلى اختيار Class وصولًا إلى مستوى 20.
   - توحيد مكافآت quests، XP، gold وitems.

3. **تحسين المحتوى**
   - توسيع crafting وfarming دون مضاعفة الأنظمة.
   - ربط gear tiers، boss drops، profession levels وresources islands بقواعد واضحة.
   - تجنب إضافة packs خارجية أو أصول جديدة قبل الموافقة واختبار compatibility.

### المرحلة 6: الأداء والبناء البصري
1. **قياس قبل التحسين**
   - بناء benchmark ثابت مطابق لإعدادات PC والهواتف.
   - تسجيل FPS, p95, draw calls, triangle count، memory وعدادات entities.

2. **تحسين المشهد**
   - استخدام instancing بشكل أوسع للموارد والأشجار والتفاصيل المتكررة.
   - تجنب disposal غير الكامل للماتريال والتراكيب والgeometry.
   - إضافة culling وLOD فقط في الأماكن التي أثبت benchmark حاجتها.
   - مراجعة حجم GLB وtexture وanimation payload.

3. **إصلاح الأنيميشن**
   - التحقق بصريًا من كل clip وattach node لكل class.
   - استبدال Assassin `Slide` stale mapping بـ `Shadow Veil` clip المعتمد.
   - توحيد bone names ودعم fallback غير مشروط للـwarrior model.

### المرحلة 7: إطلاق عملية إنتاج آمنة
1. تشغيل كامل قبل الدمج:
   ```bash
   npm run verify
   npm run lint
   npm run build
   git diff --check
   ```
2. إنشاء فروع منفصلة لكل نظام رئيسي.
3. إجراء playtest مسجل لكل ميزة.
4. تحديث `conversation.md` فقط بالحقائق المنفذة، مع verification وlimitations واضحة.
5. عدم تطبيق مقترحات balance أو assets أو roadmap بدون موافقة Game Director.

## الأولويات المقترحة
1. حفظ آمن ومigrations موثوقة.
2. اختبارات للـstats والskills والisland generation.
3. فصل `IslandEngine` وتبسيط دورة اللعب.
4. تثبيت performance baseline على PC وAndroid.
5. تحسين combat/passives ثم فتح multi-island.
