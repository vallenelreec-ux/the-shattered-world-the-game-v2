# الحزم الجديدة فـ fikit — تحليل (2026-12-02)

> زاد المستخدم 3 حزم جداد فـ `/home/elreec/Downloads/fikit/`، ما كانوش فـ الكتالوج القديم (28 شخصية + props).
> هاد الوثيقة كتغطي **غير الجديد**، بالقياسات الحقيقية من الـGLB.

## 1. شنو الجديد

| الحزمة | النوع | الحجم | الترخيص |
|---|---|---|---|
| `alpine-ibex-base/` | وحش/حيوان (وعل) | 1.8 MB | mesh: CC BY 4.0 أو Polyfork |
| `minotaur-base/` | شخصية بشرية (وحشي) | 1.8 MB | mesh: CC BY 4.0 أو Polyfork |
| `kit-dragons-lair-dark-dragon-782570/` | kit كامل: 62 قطعة + terrain + layout | 58 MB | mesh: CC BY 4.0 أو Polyfork |

**الترخيص:** الـ`.glb` (الميش) كيقدر يكون CC BY 4.0 (خاصك تذكر Polyfork + رابط الأصل)، أو Polyfork license (بلا credit ولكن ممنوع تعاود تبيع الملفات كأصول). الـ`.mjs` ديما Polyfork فقط → **ما كنشحنوش الـ`.mjs`**، كنستعملو غير `.glb`.

---

## 2. الوعل — `alpine-ibex-base`

| | |
|---|---|
| الميش | 2,844 triangle، material واحد، **draw call واحد** |
| القياس | 0.59 × 1.45 × 1.29 م (real-world scale) |
| الريغ | **26 عظمة**: Hips, Spine, Chest, Neck, Head, Jaw, أذنين، ذيل + 4 أرجل بـ3 مفاصل |
| الأنيميشن المدمج | `Idle` · `Walk` · `Run` (in-place، loopable، 6s) |
| إضافي | `walk.mjs`: gait إجرائي بالمسافة (foot planting + ground raycast) — ولكن `.mjs` ماشي باش نشحنوه |
| الدور المقترح | حيوان بري فـ plains/forest: صيد → لحم/جلد، ولا companion بسيط |

**ملاحظة:** الـgait ديال `walk.mjs` أحسن من الـclip المدمج (ما كيتزحلقش)، ولكن خاصنا نعيدو نكتبوه (~30 سطر) إلا بغيناه. الـclip المدمج كافي للبداية.

---

## 3. المينوتور — `minotaur-base`

| | |
|---|---|
| الميش | 4,955 triangle، material واحد |
| القياس | 2.4م (2.2–2.6 قابل للضبط)، 3.33 × 2.61 × 0.68 م |
| الريغ | **22 عظمة — نفس أسماء Mixamo ديال شخصياتنا بالضبط**، T-pose، identity rotations، كيواجه +Z، الرجلين فـ y=0 |
| Hips rest | `y = 1.068` |
| الأنيميشن المدمج | `Idle` · `Walk` · `Run` |
| السلاح | فأس مزدوج مدمج تحت `attach-righthand` (+ `attach-righthand-mesh`) |
| الدور المقترح | **زعيم/عدو ثقيل** — كيقبل **كل الـ33 clip** ديال `combat.json` مباشرة |

**أهم اكتشاف:** المينوتور هو الوحيد من الجديد اللي عندو **نفس rig** ديال الفارس/القاتل/الساحر. `FikitAnimator` كيستعمل `hipsRest.y / 0.95` → الضربات غادي تتكبّر ~1.12× تلقائياً. ماشي ضروري أي تحويل.

**تحذير:** الرجلين أطول من الإنسان، فخطوة `Walk`/`Run` غادي تبان قصيرة شوية. الحل: `timeScale` أقل (0.8–0.85) ولا نكتبو locomotion خاص بيه من بعد.

---

## 4. Dragons Lair — 62 قطعة

### 4.1 التنانين (4 بالغين + 4 صغار)

| الموديل | العظام | Triangles | Clips | Breath |
|---|---|---|---|---|
| `red-fire-dragon` | 33 | 3,572 | Idle/Walk/Run + **FireBreath** | ✅ |
| `green-gas-dragon` | **82** (فيها 48 عظمة غاز!) | 3,940 | Idle/Walk/Run + **PoisonBreath** | ✅ |
| `crystal-dragon` | 32 | 3,844 | Idle/Walk/Run + **FireBreath** | ✅ |
| `purple-flame-dragon` | 32 | 4,000 | Idle/Walk/Run | ❌ |
| `red-fire-dragonling` | 31 | 2,974 | Idle/Walk/Run | — |
| `green-gas-dragonling` | 29 | 3,194 | Idle/Walk/Run | — |
| `crystal-dragonling` | 31 | 2,792 | Idle/Walk/Run | — |
| `purple-flame-dragonling` | 33 | 2,824 | Idle/Walk/Run | — |

- البالغين: **11–14م** من النخر للذيل، 4–5م فـ الكتف (حسب KIT.md).
- الصغار: ~1.1م طول / 0.6م علو.
- كل الـclips **in-place وloopable** (Hips x/z ثابتين، أول frame = آخر frame).
- rig رباعي (Chest, Jaw, Tail, أجنحة) — **ما كياخدش** clips ديال الإنسان.

**الأدوار المقترحة:**
- `red-fire-dragon` → زعيم منطقة البركان (volcano) — FireBreath.
- `green-gas-dragon` → زعيم المستنقع/الغابة — PoisonBreath (82 عظمة، أغلى واحد).
- `crystal-dragon` / `purple-flame-dragon` → زعماء جزيرة 2 / dungeon.
- الصغار → أعداء مستوى مبتدئ (4 عناصر) ولا pets.

### 4.2 البشر — 4 NPCs

| الموديل | العظام | Triangles | Clips |
|---|---|---|---|
| `dragon-slayer` | 31 (22 + 9 Face_*) | 4,991 | Idle/Walk/Run |
| `dragon-keeper` | 31 | 4,983 | Idle/Walk/Run |
| `dragon-rider-apprentice` | 31 | 4,827 | Idle/Walk/Run |
| `egg-poacher` | 31 | 4,529 | Idle/Walk/Run |

- **22 عظمة أساسية بنفس الأسماء + 9 عظام وجه** (`Face_Jaw`, `Face_EyeL/R`, `Face_LidL/R`, `Face_BrowL/R`, `Face_MouthL/R`).
- معناها: **كل الـ33 clip ديالنا كتخدم على الجسم**، والوجه كيبقى جامد. إلا بغينا تعابير الوجه خاصنا نضيفو clips ديال الوجه (ما كايناش).
- أدوار: تاجر أسلحة (`dragon-slayer`)، حارس متحف/معلّم (`dragon-keeper`)، مرافق (`dragon-rider-apprentice`)، لص/مهمة (`egg-poacher`).

### 4.3 Props متحركة (12)

| Prop | مدة الـ`tick` | ملاحظة |
|---|---|---|
| `flame-brazier` | 2.4s | شعلة |
| `witchfire-bone-pyre` | 1.6s | نار بنفسجية |
| `witchfire-dragon-egg` | 1.6s | بيضة متوهجة |
| `bone-warning-totem` | 3.5s | توتيم كيتحرك |
| `miasma-bladder-fungus` | 3.5s | فقاعات غاز |
| `toxic-gas-vent` | 8s | دخان |
| `toxic-fog-bank` | 14s | ضباب |
| `scorched-grass-tuft` | 24.5s | عشب كيتحرك |
| `molted-dragon-skin` | 38.5s | جلد مطرح |
| `dragonsbane-thistle` | 168s | نبات |
| `miasma-dragon-egg` | 168s | بيضة |
| `tattered-warning-banner` | 168s | راية |

### 4.4 Props ثابتة (≈45)

عظام/جماجم (`ancient-dragon-skull` 1,366 tris، `dragon-skeleton` 2,382، `giant-dragon-rib`)، كنوز (`gold-hoard-mound`، `overflowing-treasure-chest`، `looted-gilded-throne`، `golden-ewer`، `gilded-harp`)، عمارة (`cave-overhang-arch` 25×14×10م، `coiled-dragon-pillar` 9م، `carved-roost-dais` 8×8م، `lair-stone-stair`)، بيض (5 أنواع)، نبات/صخور، آثار قتال (`breath-scorch-mark`، `claw-gouge-mark`، `scorched-knight-remains`).

### 4.5 اللي ما كنحتاجوهش

- `scene.glb` — **19 MB**، 1,313 node، 139,568 triangle، 453×40×706م: المشهد كامل مركّب. ما كنستعملوهش (الجزيرة ثابتة).
- `terrain.glb` — 2.9 MB، 25,328 triangle، 92×101م: أرضية خاصة بالـkit. **ممنوع** نبدّلو بيها أرضية الجزيرة.
- `kit.mjs` / `stage.mjs` / `clips.mjs` / `terrain.mjs` — كود three.js تحت Polyfork license (ماشي CC BY) + كيستعمل unpkg. كنستعملو غير الـ`.glb`.

**ملاحظة فنية:** `stage.mjs` كيوصي **بلا ACES tone mapping** (الألوان محضّرة لـhemisphere + key + rim). اللعبة دابا كتستعمل ACES، إلا خلّطنا props ديال الـkit مع أسلوب الجزيرة الحالي خاصنا نقارنو الألوان بصرياً.

---

## 5. الخلاصة — شنو كنقترح

| الأولوية | الأصل | علاش |
|---|---|---|
| 1 | `minotaur-base` | نفس rig → كل الـclips كتخدم؛ زعيم جاهز بلا شغل تقني |
| 2 | `alpine-ibex-base` | حيوان رخيص (draw call واحد) كيعمّر الغابة/السهول |
| 3 | تنين واحد بالغ (red-fire) + صغير | زعيم البركان + أعداء جداد |
| 4 | `dragon-keeper` + `egg-poacher` | NPCs بلا شغل rig |
| 5 | props مختارة (braziers, hoard, eggs, banner) | ديكور منطقة "عرين التنين" من بعد |

**ما نقترحش** ندخلو `scene.glb` ولا `terrain.glb` ولا الـ`.mjs`.

---

## 6. الحالة — شنو دخل للمشروع (2026-12-02)

تم النسخ والتحقق (اختيار المستخدم: "أخف حاجة"):

| الأصل | المسار | الحالة |
|---|---|---|
| المينوتور | `public/assets/creatures/minotaur-base.glb` | ✅ كيتحمّل، **33/33 clip** بلا أخطاء |
| الوعل | `public/assets/creatures/alpine-ibex-base.glb` | ✅ Idle/Walk/Run مدمجين |
| الترخيص | `public/assets/creatures/LICENSE-polyfork.txt` | ✅ credit lines |

**التحقق البصري:** `http://localhost:3000/lab/creatures.html` — المينوتور 22 عظمة / 4,955 مثلث / الفأس ظاهر ولا مخبّي؛ الوعل 26 عظمة / 2,844 مثلث.

**مازال موقوف (للمرحلة 5):** التنين الأحمر + الصغير، الـ4 NPCs، وprops ديال العرين.
