# Asset Inventory — Fikit

**المصدر المفحوص:** `/home/elreec/Downloads/fikit`  
**نطاق الفحص:** جميع الملفات recursively، قراءة فقط، 2 ديسمبر 2026.  
**النتيجة:** لم يتم تعديل أو نقل أو حذف أي ملف داخل مجلد Fikit. التقرير محفوظ في هذا المشروع.

## المنهج والحدود

- تم تعداد كل الملفات وفحص رؤوس GLB وكتلة JSON داخل كل GLB لاستخراج المشاهد، meshes/accessors، skins، وعدد animation entries. عدد المثلثات هو مجموع أعداد index triangles (أو POSITION vertices ÷ 3) في mesh primitives؛ بيانات GLB لا تسجل polygon count الأصلي قبل التثليث، وهذه الأعداد لا تعني draw calls النهائي بعد الدمج أو استخدام instancing.
- تمت مراجعة رؤوس ملفات `.mjs` ووثائق كل kit وملفات `PARTS.json`/`LAYOUT.json` عند وجودها. أسماء Race/Class مستنتجة فقط عندما كانت ظاهرة صراحةً في اسم الملف؛ غير ذلك وُسمت كمعلومة غير محددة.
- “Animation clip” في العدّ يعني entry في `animations[]` داخل GLB. حركة `tick` موجودة كـentry أيضاً، لكنها ليست بالضرورة حركة شخصية skeletal. ملفات `clips.mjs` هي محمّل يطلب clips من Polyfork وقت التشغيل؛ بيانات clips تلك غير موجودة محلياً ضمن المكتبة.
- تصنيف الفئات هو تصنيف حصري لموديلات GLB المنفردة الـ192 حتى يكون مجموع الفئات واضحاً. ثلاث ملفات `scene.glb` مشاهد مركبة، لا تُحسب موديلات جديدة. بعض العناصر يمكن استخدامها في أكثر من سياق.

## الملخص الإجمالي

- **عدد الملفات الفعلية:** 443.
- **الصيغ:** `.glb`: 195, `.html`: 2, `.json`: 10, `.md`: 8, `.mjs`: 220, `.txt`: 8.
- ملفات GLB: **195**؛ منها **192 موديل منفرد** و**3 مشاهد مجمعة**. جميع 192 موديل منفرد لها ملف `.mjs` مطابق بالاسم في نفس المجلد؛ هذه صيغة ثانية لنفس الأصل وليست شخصية/موديل إضافياً.
- ملفات `.mjs`: 220؛ تشمل الموديلات القابلة للاستدعاء ومكتبات kit/merge/stage/clips وملفات أخرى.

### عدد الموديلات حسب الفئة (192 GLB منفرد)

| الفئة | العدد | ملاحظة |
|---|---:|---|
| Characters | 24 | نماذج شخصيات مسماة/فئات |
| Monsters | 12 | Goblin وMinotaur وAdult/Young Dragons |
| Animals | 8 | حيوانات المزرعة وIbex |
| NPCs | 6 | شخصيات NPC مسماة |
| Animations | 0 مستقلة | لا توجد ملفات clip منفصلة؛ الحركات مضمّنة في GLB؛ انظر قسم الحركات. |
| Weapons | 15 | سلاح وذخيرة وأداة قتال |
| Armor & Equipment | 10 | دروع/حمل/أدوات شخصية |
| Environment | 33 | أرض/صخور/عناصر كهف وبيئة |
| Buildings | 20 | مبانٍ/قطع بناء وساحة تدريب |
| Vegetation | 16 | نباتات ومحاصيل |
| VFX & Particles | 15 | مؤثرات وعناصر متحركة دلالياً |
| Other Assets | 33 | عناصر مزرعة/ديكور/أغراض غير مصنفة أعلاه |

- **مجموع موديلات الفئات (باستثناء Animation لأنها مضمّنة ومتداخلة):** 192 من 192.
- **مشاهد GLB المركبة:** 3.

## الشخصيات والوحوش والحيوانات وNPCs

الجداول أدناه تعرض ملفات GLB الفعلية. الأحجام مقربة لأقرب KiB؛ عدد المثلثات وskeleton مستخرجان من GLB. صيغة `.mjs` المقابلة موجودة لكل صف بالاسم نفسه. Animation compatibility مع ملفات خارجية لا يُفترض من تشابه أسماء العظام وحده.

### الشخصيات (24)

| الاسم / النوع / الفئة | ملف GLB | Format | الحجم | Triangles | Joints بالـskin | Clips داخل GLB |
|---|---|---|---:|---:|---:|---|
| Dragonborn / Berserker | `dragonborn-berserker.glb` | GLB | 1553 KiB | 5,624 | 25 | Idle, Walk, Run |
| Dragonborn / Knight | `dragonborn-knight.glb` | GLB | 1624 KiB | 6,290 | 25 | Idle, Walk, Run |
| Dragonborn / Monk | `dragonborn-monk.glb` | GLB | 1449 KiB | 4,988 | 25 | Idle, Walk, Run |
| Dryad / Hunter | `dryad-hunter.glb` | GLB | 1477 KiB | 5,559 | 22 | Idle, Walk, Run |
| Dryad / Priest | `dryad-priest.glb` | GLB | 1501 KiB | 5,800 | 22 | Idle, Walk, Run |
| Dwarf / Berserker | `dwarf-berserker.glb` | GLB | 1488 KiB | 5,646 | 22 | Idle, Walk, Run |
| Dwarf / Knight | `dwarf-knight.glb` | GLB | 1563 KiB | 6,341 | 22 | Idle, Walk, Run |
| Dwarf / Priest | `dwarf-priest.glb` | GLB | 1560 KiB | 6,366 | 22 | Idle, Walk, Run |
| Elf / Assassin | `elf-assassin.glb` | GLB | 1569 KiB | 6,340 | 22 | Idle, Walk, Run |
| Elf / Hunter | `elf-hunter.glb` | GLB | 1488 KiB | 5,544 | 22 | Idle, Walk, Run |
| Elf / Mage | `elf-mage.glb` | GLB | 1482 KiB | 5,626 | 22 | Idle, Walk, Run |
| Gnome / Mage | `gnome-mage.glb` | GLB | 1491 KiB | 5,618 | 22 | Idle, Walk, Run |
| Gnome / Warrior | `gnome-warrior.glb` | GLB | 1529 KiB | 6,067 | 22 | Idle, Walk, Run |
| Halfling / Assassin | `halfling-assassin.glb` | GLB | 1544 KiB | 6,186 | 22 | Idle, Walk, Run |
| Halfling / Hunter | `halfling-hunter.glb` | GLB | 1504 KiB | 5,792 | 22 | Idle, Walk, Run |
| Halfling / Monk | `halfling-monk.glb` | GLB | 1468 KiB | 5,476 | 22 | Idle, Walk, Run |
| Human / Assassin | `human-assassin.glb` | GLB | 1490 KiB | 5,485 | 22 | Idle, Walk, Run |
| Human / Knight | `human-knight.glb` | GLB | 1569 KiB | 6,374 | 22 | Idle, Walk, Run |
| Human / Mage | `human-mage.glb` | GLB | 1474 KiB | 5,480 | 22 | Idle, Walk, Run |
| Human / Priest | `human-priest.glb` | GLB | 1574 KiB | 6,455 | 22 | Idle, Walk, Run |
| Human / Warrior | `human-warrior.glb` | GLB | 1563 KiB | 6,331 | 22 | Idle, Walk, Run |
| Orc / Berserker | `orc-berserker.glb` | GLB | 1475 KiB | 5,575 | 22 | Idle, Walk, Run |
| Orc / Hunter | `orc-hunter.glb` | GLB | 1526 KiB | 5,892 | 22 | Idle, Walk, Run |
| Orc / Warrior | `orc-warrior.glb` | GLB | 1481 KiB | 5,552 | 22 | Idle, Walk, Run |

### الوحوش (12)

| الاسم / النوع / الفئة | ملف GLB | Format | الحجم | Triangles | Joints بالـskin | Clips داخل GLB |
|---|---|---|---:|---:|---:|---|
| Goblin / Assassin | `goblin-assassin.glb` | GLB | 1477 KiB | 5,522 | 22 | Idle, Walk, Run |
| Goblin / Berserker | `goblin-berserker.glb` | GLB | 1568 KiB | 6,334 | 22 | Idle, Walk, Run |
| Goblin / Mage | `goblin-mage.glb` | GLB | 1551 KiB | 6,282 | 22 | Idle, Walk, Run |
| Dragon / Crystal Dragon | `kit-dragons-lair-dark-dragon-782570/crystal-dragon.glb` | GLB | 2406 KiB | 3,844 | 32 | Walk, Idle, Run, FireBreath |
| Dragonling / Crystal Dragonling | `kit-dragons-lair-dark-dragon-782570/crystal-dragonling.glb` | GLB | 1682 KiB | 2,792 | 31 | Walk, Idle, Run |
| Dragon / Green Gas Dragon | `kit-dragons-lair-dark-dragon-782570/green-gas-dragon.glb` | GLB | 5345 KiB | 3,940 | 82 | Walk, Idle, Run, PoisonBreath |
| Dragonling / Green Gas Dragonling | `kit-dragons-lair-dark-dragon-782570/green-gas-dragonling.glb` | GLB | 1551 KiB | 3,194 | 29 | Idle, Walk, Run |
| Dragon / Purple Flame Dragon | `kit-dragons-lair-dark-dragon-782570/purple-flame-dragon.glb` | GLB | 1940 KiB | 4,000 | 32 | Idle, Walk, Run |
| Dragonling / Purple Flame Dragonling | `kit-dragons-lair-dark-dragon-782570/purple-flame-dragonling.glb` | GLB | 1644 KiB | 2,824 | 33 | Walk, Idle, Run |
| Dragon / Red Fire Dragon | `kit-dragons-lair-dark-dragon-782570/red-fire-dragon.glb` | GLB | 2454 KiB | 3,572 | 33 | Walk, Idle, Run, FireBreath |
| Dragonling / Red Fire Dragonling | `kit-dragons-lair-dark-dragon-782570/red-fire-dragonling.glb` | GLB | 1758 KiB | 2,974 | 31 | Walk, Idle, Run |
| Minotaur / class unspecified | `minotaur-base/minotaur-base.glb` | GLB | 1413 KiB | 4,955 | 22 | Idle, Walk, Run |

### الحيوانات (8)

| الاسم / النوع / الفئة | ملف GLB | Format | الحجم | Triangles | Joints بالـskin | Clips داخل GLB |
|---|---|---|---:|---:|---:|---|
| Alpine Ibex | `alpine-ibex-base/alpine-ibex-base.glb` | GLB | 1454 KiB | 2,844 | 26 | Walk, Idle, Run |
| Chicken | `kit-cozy-farm-cc979f/chicken.glb` | GLB | 1157 KiB | 2,836 | 19 | Idle, Walk, Run |
| Cow | `kit-cozy-farm-cc979f/cow.glb` | GLB | 1455 KiB | 2,538 | 26 | Walk, Idle, Run |
| Dog | `kit-cozy-farm-cc979f/farm-dog.glb` | GLB | 1354 KiB | 2,204 | 26 | Walk, Idle, Run |
| Duck | `kit-cozy-farm-cc979f/farm-duck.glb` | GLB | 1075 KiB | 2,958 | 19 | Walk, Idle, Run |
| Goat | `kit-cozy-farm-cc979f/farm-goat.glb` | GLB | 1408 KiB | 2,446 | 26 | Walk, Idle, Run |
| Pig | `kit-cozy-farm-cc979f/farm-pig.glb` | GLB | 1489 KiB | 2,890 | 26 | Walk, Idle, Run |
| Sheep | `kit-cozy-farm-cc979f/sheep.glb` | GLB | 1509 KiB | 2,460 | 26 | Walk, Idle, Run |

### NPCs (6)

| الاسم / النوع / الفئة | ملف GLB | Format | الحجم | Triangles | Joints بالـskin | Clips داخل GLB |
|---|---|---|---:|---:|---:|---|
| Acolyte (species unspecified) | `hooded-staff-acolyte.glb` | GLB | 1358 KiB | 4,674 | 22 | Idle, Walk, Run |
| Farmer (species unspecified) | `kit-cozy-farm-cc979f/farmer.glb` | GLB | 1005 KiB | 4,875 | 31 | Idle, Walk, Run |
| Dragon keeper | `kit-dragons-lair-dark-dragon-782570/dragon-keeper.glb` | GLB | 1026 KiB | 4,983 | 31 | Idle, Walk, Run |
| Dragon rider apprentice | `kit-dragons-lair-dark-dragon-782570/dragon-rider-apprentice.glb` | GLB | 1003 KiB | 4,827 | 31 | Idle, Walk, Run |
| Dragon slayer | `kit-dragons-lair-dark-dragon-782570/dragon-slayer.glb` | GLB | 1053 KiB | 4,991 | 31 | Idle, Walk, Run |
| Egg poacher | `kit-dragons-lair-dark-dragon-782570/egg-poacher.glb` | GLB | 942 KiB | 4,529 | 31 | Idle, Walk, Run |

### Rigging وAnimation compatibility

- كل الموديلات الخمسين أعلاه تحتوي skin skeleton داخل GLB، مع عدد joints المبيّن لكل ملف. هذا يثبت rigging، ولا يثبت وحده التوافق مع أي clip خارجي.
- الموديلات البشرية المعتادة تظهر غالباً 22 joints و`Idle/Walk/Run` بـ44 channels؛ Dragonborn تظهر 25 joints و50 channels. NPCs والحيوانات والتنانين تختلف في skeleton وعدد channels.
- ملفات `clips.mjs` توثق API لتحريك humanoids باستخدام أسماء clips، لكنها تجلب ملفات animation JSON من CDN وقت التشغيل؛ التوافق المباشر لكل rig لم يتم التحقق منه بإعادة تشغيل/retargeting داخل المشروع. تعامل معاه كتوافق محتمل فقط إلى أن يتجرب كل rig فعلياً. كإضافة منفصلة للعبة، تم تضمين `Crouch` و`Crouch walk` في `public/assets/animations/sneak.json`.

## Animation inventory

- **GLB files التي تحتوي `animations[]`:** 68 ملفاً من 195 GLB.
- **إجمالي animation entries/clip occurrences داخل GLBs:** 176.
- **أسماء clips الفريدة داخل GLBs:** 7: `FireBreath` (2), `Idle` (52), `PoisonBreath` (1), `Run` (52), `Talking` (1), `Walk` (52), `tick` (16).
- **مكتبة clips الخارجية المعرّفة في `_internal/clips.mjs`:** 36 اسم حركة؛ ملفات الحركة نفسها غير موجودة محلياً، والـAPI يجلبها وقت التشغيل. الأسماء: `Idle`, `Walk`, `Run`, `Agree`, `Head shake`, `Hard landing`, `Swimming`, `Treading water`, `Sitting`, `Sitting talking`, `Sit down`, `Stand up`, `Driving`, `Ride`, `Phone call`, `Talking`, `Arms folded`, `Leaning on rail`, `Calling from rail`, `Interact`, `Pick up`, `Fixing`, `Crouch`, `Eating`, `Opening`, `Holding torch`, `Holding lantern`, `Harvesting`, `Planting`, `Watering`, `Chopping wood`, `Walk formal`, `Walk carrying`, `Jog`, `Pushing`, `Dance`.

### الملفات والـclips الموجودة داخل GLB

| الملف | Animation entries داخل الملف |
|---|---|
| `alpine-ibex-base/alpine-ibex-base.glb` | `Walk`, `Idle`, `Run` |
| `dragonborn-berserker.glb` | `Idle`, `Walk`, `Run` |
| `dragonborn-knight.glb` | `Idle`, `Walk`, `Run` |
| `dragonborn-monk.glb` | `Idle`, `Walk`, `Run` |
| `dryad-hunter.glb` | `Idle`, `Walk`, `Run` |
| `dryad-priest.glb` | `Idle`, `Walk`, `Run` |
| `dwarf-berserker.glb` | `Idle`, `Walk`, `Run` |
| `dwarf-knight.glb` | `Idle`, `Walk`, `Run` |
| `dwarf-priest.glb` | `Idle`, `Walk`, `Run` |
| `elf-assassin.glb` | `Idle`, `Walk`, `Run` |
| `elf-hunter.glb` | `Idle`, `Walk`, `Run` |
| `elf-mage.glb` | `Idle`, `Walk`, `Run` |
| `gnome-mage.glb` | `Idle`, `Walk`, `Run` |
| `gnome-warrior.glb` | `Idle`, `Walk`, `Run` |
| `goblin-assassin.glb` | `Idle`, `Walk`, `Run` |
| `goblin-berserker.glb` | `Idle`, `Walk`, `Run` |
| `goblin-mage.glb` | `Idle`, `Walk`, `Run` |
| `halfling-assassin.glb` | `Idle`, `Walk`, `Run` |
| `halfling-hunter.glb` | `Idle`, `Walk`, `Run` |
| `halfling-monk.glb` | `Idle`, `Walk`, `Run` |
| `hooded-staff-acolyte.glb` | `Idle`, `Walk`, `Run` |
| `human-assassin.glb` | `Idle`, `Walk`, `Run` |
| `human-knight.glb` | `Idle`, `Walk`, `Run` |
| `human-mage.glb` | `Idle`, `Walk`, `Run` |
| `human-priest.glb` | `Idle`, `Walk`, `Run` |
| `human-warrior.glb` | `Idle`, `Walk`, `Run` |
| `iron-standing-brazier.glb` | `tick` |
| `kit-cozy-farm-cc979f/chicken.glb` | `Idle`, `Walk`, `Run` |
| `kit-cozy-farm-cc979f/clothes-line.glb` | `tick` |
| `kit-cozy-farm-cc979f/cow.glb` | `Walk`, `Idle`, `Run` |
| `kit-cozy-farm-cc979f/farm-dog.glb` | `Walk`, `Idle`, `Run` |
| `kit-cozy-farm-cc979f/farm-duck.glb` | `Walk`, `Idle`, `Run` |
| `kit-cozy-farm-cc979f/farm-goat.glb` | `Walk`, `Idle`, `Run` |
| `kit-cozy-farm-cc979f/farm-pig.glb` | `Walk`, `Idle`, `Run` |
| `kit-cozy-farm-cc979f/farmer.glb` | `Idle`, `Walk`, `Run` |
| `kit-cozy-farm-cc979f/sheep.glb` | `Walk`, `Idle`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/bone-warning-totem.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/crystal-dragon.glb` | `Walk`, `Idle`, `Run`, `FireBreath` |
| `kit-dragons-lair-dark-dragon-782570/crystal-dragonling.glb` | `Walk`, `Idle`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/dragon-keeper.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/dragon-rider-apprentice.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/dragon-slayer.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/dragonsbane-thistle.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/egg-poacher.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/flame-brazier.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/green-gas-dragon.glb` | `Walk`, `Idle`, `Run`, `PoisonBreath` |
| `kit-dragons-lair-dark-dragon-782570/green-gas-dragonling.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/miasma-bladder-fungus.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/miasma-dragon-egg.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/molted-dragon-skin.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/purple-flame-dragon.glb` | `Idle`, `Walk`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/purple-flame-dragonling.glb` | `Walk`, `Idle`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/red-fire-dragon.glb` | `Walk`, `Idle`, `Run`, `FireBreath` |
| `kit-dragons-lair-dark-dragon-782570/red-fire-dragonling.glb` | `Walk`, `Idle`, `Run` |
| `kit-dragons-lair-dark-dragon-782570/scene.glb` | `Idle`, `Walk`, `Run`, `Talking` |
| `kit-dragons-lair-dark-dragon-782570/scorched-grass-tuft.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/tattered-warning-banner.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/toxic-fog-bank.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/toxic-gas-vent.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/witchfire-bone-pyre.glb` | `tick` |
| `kit-dragons-lair-dark-dragon-782570/witchfire-dragon-egg.glb` | `tick` |
| `minotaur-base/minotaur-base.glb` | `Idle`, `Walk`, `Run` |
| `orc-berserker.glb` | `Idle`, `Walk`, `Run` |
| `orc-hunter.glb` | `Idle`, `Walk`, `Run` |
| `orc-warrior.glb` | `Idle`, `Walk`, `Run` |
| `pitch-torch.glb` | `tick` |
| `scene.glb` | `Idle`, `Walk`, `Run` |
| `swinging-censer.glb` | `tick` |

### الحركات المتكررة

- `Idle`: 52 occurrence، `Walk`: 52، `Run`: 52. تتكرر كأسماء عبر rigs/الشخصيات والمشاهد؛ هذا لا يعني أن بيانات الحركة أو skeletons نسخ متطابقة.
- `tick`: 16 occurrence لمؤثرات/prop animation.
- `FireBreath`: مرتان؛ `PoisonBreath`: مرة؛ `Talking`: مرة.
- أسماء الحركة تتكرر بين موديلات منفصلة، وهذا متوقع لإعادة استخدام نوع الحركة. مقارنة البايتات أو motion curves عبر جميع GLB لم تُجرَ.
- ثلاث ملفات scene GLB تعيد تضمين شخصيات/حركات موجودة في ملفات الموديلات المنفردة؛ اعتبرها تكراراً تجميعياً عند اختيار ملفات اللعبة.

## الملفات الكبيرة (1 MiB فأكثر)

عددها **56**؛ قد تزيد وقت التحميل/الذاكرة، خصوصاً ملفات المشهد المجمعة. الحجم وحده لا يحسم أثر الأداء أثناء اللعب.

| الملف | الحجم | النوع |
|---|---:|---|
| `scene.glb` | 36.46 MiB | مشهد مركب |
| `kit-cozy-farm-cc979f/scene.glb` | 35.43 MiB | مشهد مركب |
| `kit-dragons-lair-dark-dragon-782570/scene.glb` | 18.59 MiB | مشهد مركب |
| `kit-dragons-lair-dark-dragon-782570/green-gas-dragon.glb` | 5.22 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/terrain.glb` | 2.90 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/red-fire-dragon.glb` | 2.40 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/crystal-dragon.glb` | 2.35 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/purple-flame-dragon.glb` | 1.89 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/red-fire-dragonling.glb` | 1.72 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/crystal-dragonling.glb` | 1.64 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/purple-flame-dragonling.glb` | 1.61 MiB | موديل GLB |
| `dragonborn-knight.glb` | 1.59 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/dragon-slayer.mjs` | 1.58 MiB | موديول Three.js |
| `kit-dragons-lair-dark-dragon-782570/egg-poacher.mjs` | 1.57 MiB | موديول Three.js |
| `kit-dragons-lair-dark-dragon-782570/dragon-rider-apprentice.mjs` | 1.55 MiB | موديول Three.js |
| `kit-dragons-lair-dark-dragon-782570/dragon-keeper.mjs` | 1.55 MiB | موديول Three.js |
| `human-priest.glb` | 1.54 MiB | موديل GLB |
| `elf-assassin.glb` | 1.53 MiB | موديل GLB |
| `human-knight.glb` | 1.53 MiB | موديل GLB |
| `goblin-berserker.glb` | 1.53 MiB | موديل GLB |
| `dwarf-knight.glb` | 1.53 MiB | موديل GLB |
| `human-warrior.glb` | 1.53 MiB | موديل GLB |
| `dwarf-priest.glb` | 1.52 MiB | موديل GLB |
| `dragonborn-berserker.glb` | 1.52 MiB | موديل GLB |
| `goblin-mage.glb` | 1.51 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/green-gas-dragonling.glb` | 1.51 MiB | موديل GLB |
| `halfling-assassin.glb` | 1.51 MiB | موديل GLB |
| `gnome-warrior.glb` | 1.49 MiB | موديل GLB |
| `orc-hunter.glb` | 1.49 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/sheep.glb` | 1.47 MiB | موديل GLB |
| `halfling-hunter.glb` | 1.47 MiB | موديل GLB |
| `dryad-priest.glb` | 1.47 MiB | موديل GLB |
| `gnome-mage.glb` | 1.46 MiB | موديل GLB |
| `human-assassin.glb` | 1.45 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/farm-pig.glb` | 1.45 MiB | موديل GLB |
| `elf-hunter.glb` | 1.45 MiB | موديل GLB |
| `dwarf-berserker.glb` | 1.45 MiB | موديل GLB |
| `elf-mage.glb` | 1.45 MiB | موديل GLB |
| `orc-warrior.glb` | 1.45 MiB | موديل GLB |
| `dryad-hunter.glb` | 1.44 MiB | موديل GLB |
| `goblin-assassin.glb` | 1.44 MiB | موديل GLB |
| `orc-berserker.glb` | 1.44 MiB | موديل GLB |
| `human-mage.glb` | 1.44 MiB | موديل GLB |
| `halfling-monk.glb` | 1.43 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/cow.glb` | 1.42 MiB | موديل GLB |
| `alpine-ibex-base/alpine-ibex-base.glb` | 1.42 MiB | موديل GLB |
| `dragonborn-monk.glb` | 1.41 MiB | موديل GLB |
| `minotaur-base/minotaur-base.glb` | 1.38 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/farm-goat.glb` | 1.37 MiB | موديل GLB |
| `hooded-staff-acolyte.glb` | 1.33 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/farm-dog.glb` | 1.32 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/farmer.mjs` | 1.32 MiB | موديول Three.js |
| `kit-cozy-farm-cc979f/chicken.glb` | 1.13 MiB | موديل GLB |
| `kit-cozy-farm-cc979f/farm-duck.glb` | 1.05 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/dragon-slayer.glb` | 1.03 MiB | موديل GLB |
| `kit-dragons-lair-dark-dragon-782570/dragon-keeper.glb` | 1.00 MiB | موديل GLB |

## الملفات المكررة / التكرار المنطقي

- **تطابق SHA-256 كامل بين الملفات:** 11 مجموعة (تكرار في وثائق ومكتبات مساعدة، وليس في الموديلات): `API.md`, `kit-cozy-farm-cc979f/API.md`, `kit-dragons-lair-dark-dragon-782570/API.md`; `LICENSE.txt`, `kit-cozy-farm-cc979f/LICENSE.txt`, `kit-dragons-lair-dark-dragon-782570/LICENSE.txt`; `_internal/city.mjs`, `kit-cozy-farm-cc979f/_internal/city.mjs`, `kit-dragons-lair-dark-dragon-782570/_internal/city.mjs`; `_internal/clips.mjs`, `kit-cozy-farm-cc979f/_internal/clips.mjs`, `kit-dragons-lair-dark-dragon-782570/_internal/clips.mjs`; `_internal/kit.mjs`, `kit-cozy-farm-cc979f/_internal/kit.mjs`, `kit-dragons-lair-dark-dragon-782570/_internal/kit.mjs`; `_internal/merge.mjs`, `kit-cozy-farm-cc979f/_internal/merge.mjs`, `kit-dragons-lair-dark-dragon-782570/_internal/merge.mjs`; `_internal/stage.mjs`, `kit-cozy-farm-cc979f/_internal/stage.mjs`, `kit-dragons-lair-dark-dragon-782570/_internal/stage.mjs`; `clips.mjs`, `kit-cozy-farm-cc979f/clips.mjs`, `kit-dragons-lair-dark-dragon-782570/clips.mjs`; `kit-cozy-farm-cc979f/kit.mjs`, `kit-dragons-lair-dark-dragon-782570/kit.mjs`, `kit.mjs`; `kit-cozy-farm-cc979f/merge.mjs`, `kit-dragons-lair-dark-dragon-782570/merge.mjs`, `merge.mjs`; `kit-cozy-farm-cc979f/stage.mjs`, `kit-dragons-lair-dark-dragon-782570/stage.mjs`, `stage.mjs`.
- **نفس الأصل بصيغتين:** كل GLB منفرد وعددها 192 لديه `.mjs` مقابل في المجلد نفسه. هذه نسخ تمثيل مختلفة وليست duplicate bytes.
- **تكرار مشاهد:** `scene.glb` في جذر Fikit ومشهد Cozy Farm ومشهد Dragon Lair هي compositions، وتضم أصولاً موجودة منفردة. تجنب تحميل المشهد المركب ثم تحميل أجزائه نفسها مرة أخرى بلا حاجة.
- لا يمكن استنتاج تكرار بصري متقارب من الأسماء/metadata وحدها؛ يلزم مقارنة صور أو هندسة/بصمات meshes.

## الجاهز لـThree.js وما يحتاج معالجة

### جاهز للتحميل

- ملفات `.glb` يمكن تحميلها بـ`GLTFLoader` في Three.js؛ الموديلات والـscene nodes والمواد/الـanimations المضمّنة قابلة للقراءة مباشرة من GLB. اختبر scale/material/shadows عند الدمج داخل اللعبة.
- ملفات `.mjs` الخاصة بالأصول توفر `createAsset()` وتحتاج مشروعاً يحل `three` كـmodule، مثل Vite. هي كود مولّد وليس ملفاً مستقلاً صالحاً للعرض بلا import/bundler.
- الشخصيات/الحيوانات ذات GLB animation tracks جاهزة لعرض tracks المضمّنة عبر `AnimationMixer`، بعد التحقق من السلوك والـscale.

### يحتاج انتباهاً أو إعداداً إضافياً

- الحركات الـ36 في clip loader ليست مرفقة كملفات محلية؛ تشغيلها يعتمد على CDN/شبكة أو توفير ملفات animation JSON محلياً.
- تحقق من توافق كل clip مع skeleton المستهدف؛ وجود `Idle/Walk/Run` في GLB لا يجعل rigين مختلفين interchangeable.
- مشاهد `scene.glb` كبيرة جداً وتحتوي على تجميعة جاهزة؛ للعبة، اختَر موديلات/مشاهد مطلوبة فقط، وقيّم التحميل والذاكرة والتفاصيل على الأجهزة المستهدفة. لا توجد هنا توصية بتحسين أو تحويل الأصول قبل قياسها.
- بعض `.mjs` تصف الموديل بأنه low-poly/no-texture/draw-call واحد، لكن GLB نفسه يضم أعداد meshes/materials غير مستنتجة من وصف الاسم وحده؛ افحص scene graph وقت الدمج.

## المشاهد المجمعة (لا تُعد موديلات إضافية)

| الملف | الحجم | Triangles في mesh definitions | Joints | Animations |
|---|---:|---:|---:|---|
| `kit-cozy-farm-cc979f/scene.glb` | 35.43 MiB | مشهد مركب | 31 | — |
| `kit-dragons-lair-dark-dragon-782570/scene.glb` | 18.59 MiB | مشهد مركب | 29 | Idle, Walk, Run, Talking |
| `scene.glb` | 36.46 MiB | مشهد مركب | 22 | Idle, Walk, Run |

## ملاحظات تدقيق

- الأعداد الهندسية محسوبة من GLB accessors. لا تمثل بالضرورة triangles المعروضة بعد تكرار mesh عبر nodes، ولا draw calls بعد optimizations.
- العدد الإجمالي 443 يشمل وثائق الترخيص والتعريف والـsource modules وملفات JSON/HTML؛ لذلك لا يساوي عدد الموديلات.
- أسماء الشخصيات وتصنيف الفئات لا تستبدل مراجعة فنية/فنية بصرية داخل المحرر. لم تُخمن race أو class عندما لا يدعمها اسم الأصل أو metadata الظاهرة.
