# Avallon World — كتالوج الشخصيات

> 28 موديل من **Mythic Character Vault** (fikit) واجدين فـ `/home/elreec/Downloads/fikit/`.
> كلهم نفس الـ rig (22 عظمة، T-pose)، vertex colors، و Idle/Walk/Run مدمجين.

## معاينات

![sheet 1](./characters/sheet-1.jpg)
![sheet 2](./characters/sheet-2.jpg)
![sheet 3](./characters/sheet-3.jpg)
![sheet 4](./characters/sheet-4.jpg)

---

## الكتالوج الكامل

| # | الموديل | الجنس | الكلاس | السلاح الافتراضي | الدور المقترح |
|---|---|---|---|---|---|
| 1 | `dragonborn-berserker` | Dragonborn | Berserker | فأس مزدوج | زعيم/نخبة (جزيرة 2) |
| 2 | `dragonborn-knight` | Dragonborn | Knight | سيف + درع | زعيم/نخبة |
| 3 | `dragonborn-monk` | Dragonborn | Monk | عصا | نخبة |
| 4 | `dryad-hunter` | Dryad | Hunter | قوس | حارس الغابة |
| 5 | `dryad-priest` | Dryad | Priest | عصا | حكيم/معالج الغابة |
| 6 | `dwarf-berserker` | Dwarf | Berserker | فأس | عدو جبلي |
| 7 | `dwarf-knight` | Dwarf | Knight | درع + مطرقة | عدو/حليف ثقيل |
| 8 | `dwarf-priest` | Dwarf | Priest | مبخرة | NPC معالج |
| 9 | `elf-assassin` | Elf | Assassin | خناجر | عدو/NPC رشيق |
| 10 | **`elf-hunter`** | Elf | Hunter | **قوس** | **🏹 فئة قابلة للعب** |
| 11 | `elf-mage` | Elf | Mage | عصا صغيرة | NPC ساحر |
| 12 | `gnome-mage` | Gnome | Mage | عصا صغيرة | تاجر/NPC |
| 13 | `gnome-warrior` | Gnome | Warrior | سيف + درع | NPC |
| 14 | `goblin-assassin` | Goblin | Assassin | خناجر | عدو مبتدئ |
| 15 | `goblin-berserker` | Goblin | Berserker | فؤوس | عدو مبتدئ |
| 16 | `goblin-mage` | Goblin | Mage | عصا | عدو ساحر مبتدئ |
| 17 | `halfling-assassin` | Halfling | Assassin | خناجر | NPC/لص |
| 18 | `halfling-hunter` | Halfling | Hunter | قوس | NPC صياد |
| 19 | `halfling-monk` | Halfling | Monk | عصا | NPC راهب |
| 20 | **`hooded-staff-acolyte`** | Human | Acolyte | **عصا** | **🔮 فئة قابلة للعب** |
| 21 | `human-assassin` | Human | Assassin | خناجر | NPC/عدو |
| 22 | **`human-knight`** | Human | Knight | **سيف + درع** | **🛡️ فئة قابلة للعب** |
| 23 | `human-mage` | Human | Mage | عصا صغيرة | بديل للساحر |
| 24 | `human-priest` | Human | Priest | مبخرة | الشيخ/معالج |
| 25 | `human-warrior` | Human | Warrior | سيف + درع | المغامر الحالي |
| 26 | `orc-berserker` | Orc | Berserker | فأس | عدو متوسط |
| 27 | `orc-hunter` | Orc | Hunter | قوس | عدو متوسط |
| 28 | `orc-warrior` | Orc | Warrior | فأس | عدو متوسط |

---

## التوزيع المقترح

### الفئات الثلاث (قابلة للعب — معتمد)
| الفئة | الموديل | لماذا |
|---|---|---|
| 🛡️ الفارس | `human-knight` | مدرّع، سيف + درع، هوية دفاعية واضحة |
| 🗡️ القاتل | `human-assassin` | خنجر + خناجر رمي، رشيق وسريع، كيحل مشكل أنيميشن القوس |
| 🔮 الساحر | `human-mage` | عصا صغيرة + `magic-wand`، هوية سحرية، ونفس الـ rig البشري |

### NPCs الجزيرة
- **الشيخ/المعلم** → `human-priest` (بديل بصري لو بغيتي نبدّلو، ولكن دابا ماشي مطلوب)
- **تاجر** → `gnome-mage`
- **حكيم الغابة** → `dryad-priest`
- **راهب/مدرب** → `halfling-monk`

### أعداء الجزيرة 1 (مبتدئين)
- `goblin-berserker` + `goblin-assassin` + `goblin-mage`

### أعداء الجزيرة 2 (متوسطين)
- `orc-warrior` + `orc-berserker` + `orc-hunter`

### زعماء/نخبة (لاحقاً)
- `dragonborn-knight` + `dragonborn-berserker` + `dragonborn-monk`
- `dryad-hunter` + `dryad-priest`
- `dwarf-knight` + `dwarf-berserker`

---

## ملاحظات تقنية

- **الأسلحة مدمجة** فالموديل: باش نبدّلو السلاح، كنخبّيو العقدة `attach-held-*`.
- **dragonborn** عندهم 3 عظام زيادة (`Tail*`) — الأنيميشن كيخدم عادي، غير كيتجاهلهم.
- **الأحجام مختلفة** (dwarf ~1.3، orc ~2.0) — خاصنا نعيّرو الـ scale فـ الكود.
- **الألوان** قابلة للتغيير عبر vertex colors (knobs فـ `PARTS.json`).

---

## إضافات 2026-12-02 (حزم جديدة)

| الموديل | العظام | Triangles | Clips | الدور |
|---|---|---|---|---|
| `minotaur-base` | **22 (نفس rig)** | 4,955 | Idle/Walk/Run | زعيم/عدو ثقيل — كيقبل الـ33 clip |
| `alpine-ibex-base` | 26 (رباعي) | 2,844 | Idle/Walk/Run | حيوان بري/صيد |
| `dragon-*` (8) | 29–82 (رباعي) | 2,792–4,000 | Idle/Walk/Run (+Breath) | زعماء/أعداء |
| `dragon-slayer` وغيرهم (4) | 31 (22 + 9 وجه) | 4,529–4,991 | Idle/Walk/Run | NPCs |

التفاصيل الكاملة والترخيص: [`NEW-ASSET-PACKS.md`](./NEW-ASSET-PACKS.md).
