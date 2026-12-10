# Avallon World — مرجع الأصول والأنيميشن

> وثيقة مرجعية باش ما ننساوش شنو عندنا، منين جبنا، وكيفاش غادي نستعملوه.
> آخر تحديث: 2 دجنبر 2026

---

## 1. المصادر (Assets Sources)

| المصدر | المسار | الحجم | الترخيص | الاستعمال |
|---|---|---|---|---|
| **Mythic Character Vault** (Polyfork/fikit) | `/home/elreec/Downloads/fikit/` | ~87 MB | CC BY 4.0 أو Polyfork | شخصيات + أسلحة + props |
| **Cozy Farm** (Polyfork/fikit) | `/home/elreec/Downloads/fikit/kit-cozy-farm-cc979f/` | 54 MB | CC BY 4.0 أو Polyfork | جزيرة 2 (فلاحة) |
| **KayKit Resource Bits** | `/home/elreec/Downloads/fikit/KayKit_ResourceBits_1.0_FREE/` | 18 MB | KayKit (CC0) | خامات/موارد |
| **Quaternius UAL** (عبر polyfork CDN) | `https://polyfork.dev/anim/clips.json` | 3.8 MB | **CC0** | 95 أنيميشن |

### قاعدة مهمة
- استعمل **`.glb`** فقط. ملفات `.mjs` كتحتاج CDN ديال polyfork و three.js فـ runtime.
- `scene.glb` (36-37 MB) **ما كيتستعملش** — ثقيل بزاف.

---

## 2. الشخصيات (28)

كل الشخصيات عندهم **نفس الـ rig** (22 عظمة، أسماء Mixamo)، و **T-pose**، و **بلا textures** (vertex colors فقط).

```
Hips → Spine → Spine1 → Spine2 → Neck → Head
     → LeftShoulder → LeftArm → LeftForeArm → LeftHand
     → RightShoulder → RightArm → RightForeArm → RightHand
     → LeftUpLeg → LeftLeg → LeftFoot → LeftToeBase
     → RightUpLeg → RightLeg → RightFoot → RightToeBase
```

- 25 شخصية: 22 عظمة.
- 3 شخصيات (dragonborn): 25 عظمة (+ `Tail`, `Tail1`, `Tail2`).

| الجنس | الكلاسات |
|---|---|
| Human | warrior, knight, mage, priest, assassin |
| Elf | hunter, mage, assassin |
| Dwarf | berserker, knight, priest |
| Orc | warrior, berserker, hunter |
| Goblin | berserker, mage, assassin |
| Halfling | hunter, monk, assassin |
| Dragonborn | berserker, knight, monk |
| Dryad | hunter, priest |
| Gnome | warrior, mage |
| خاص | hooded-staff-acolyte |

**الأحجام:** 1.3–1.6 MB للشخصية، 4.6k–6.5k مثلث.

### التخصيص (knobs)
كل شخصية عندها خيارات فـ `PARTS.json`:
`height`, `build`, `headSize`, `beard`, `cape`, `grip`, `held` + 20-25 color zone (`skin`, `hair`, `tunic`, `mail`, `steel`...).

> ملاحظة: الـ `.glb` جاي بالخيارات الافتراضية. باش نغيّرو الألوان/الطول خاصنا نستعملو `.mjs` (ماشي مستقر offline) أو نعدّلو الـ vertex colors مباشرة.

### اليدين ونقاط الربط
| الشخصية | السلاح الافتراضي | عقد الربط |
|---|---|---|
| human-warrior | sword + round shield | `attach-held-arming-sword`, `attach-held-round-wooden-shield` |
| human-knight | sword + kite shield | `attach-held-arming-sword`, `attach-held-kite-shield` |
| elf-hunter | recurve bow + arrow | `attach-held-recurve-hunting-bow` |
| elf-mage | magic wand | `attach-held-magic-wand` |
| human-mage | wand / druid staff (knob) | `attach-held-magic-wand` |
| hooded-staff-acolyte | gnarled staff | (staff baked) |

---

## 3. الأنيميشن — 95 clip (CC0)

**المصدر:** `https://polyfork.dev/anim/clips.json` (3.8 MB، كلهم Quaternius UAL، CC0).

**الصيغة:** JSON فيه `times[]` + `tracks{ boneName: [quaternions...] }` + `hips[]` + `cc0: true`.

### التحميل
```bash
curl -s https://polyfork.dev/anim/clips.json -o clips.json
```
أو clip واحد:
```
https://polyfork.dev/cdn/anim-<slug>.json     # مثال: anim-sword-attack.json
```

### المجموعات

**قتال السيف**
`Sword attack` (1.53s) · `Sword slash A` (0.43s) · `Sword slash B` (0.53s) · `Sword slash C` (2.0s) · `Sword combo` (3.0s) · `Sword heavy combo` (4.33s) · `Sword block` (1.23s) · `Sword dash` (1.57s) · `Sword idle` (1.67s)

**الدرع**
`Shield bash` (0.83s) · `Shield break` (1.07s) · `Shield dash` (1.1s) · `Shield idle` (2.5s)

**السحر**
`Spell cast` (0.5s) · `Spell idle` (2.1s) · `Spell raise` (0.53s) · `Spell lower` (0.43s)

**اليدين**
`Punch` · `Punch jab` · `Punch cross` · `Hook punch` · `Kick` · `Throw` (1.33s) · `Swing` (2.47s)

**ضرر وموت**
`Hit chest` (0.33s) · `Hit head` (0.43s) · `Knockback` (0.83s) · `Death` (2.4s) · `Get up` (1.53s)

**حركة**
`Idle` · `Walk` · `Run` · `Jog` · `Sprint` · `Crouch` · `Crouch walk` · `Roll` · `Slide` (+ start/end) · `Jump start/in air` · `Flip jump` (start/in air/land) · `Climb up` · `Hard landing`

**أخرى**
`Agree` · `Head shake` · `Dance` · `Hip hop` · `Thriller` · `Laughing` · `Sitting` · `Sit down` · `Stand up` · `Eating` · `Drinking` · `Drunk idle` · `Harvesting` · `Planting` · `Watering` · `Chopping wood` · `Fixing` · `Pick up` · `Interact` · `Opening` · `Holding torch` · `Holding lantern` · `Swimming` · `Treading water` · `Ride` · `Driving` · `Phone call` · `Pistol *` · `Zombie attack/idle/walk` · `Twist` · `Arms folded` · `Leaning on rail` · `Calling from rail` · `Walk formal` · `Walk carrying` · `Pushing`

### ⚠️ القوس — محسوم: ما كاينش فئة قوس دابا
ما كاينش `Bow shoot` / `Bow notch` فـ `clips.json`، وتجربة `Throw` على `elf-hunter` طلعات بحال رمي ماشي سحب قوس.
**القرار (2026-12-02):** الفئة الثانية ولّات **القاتل** بـ`Throw` (خنجر مرمي) — طبيعي وما كيحتاجش clips جداد.
إلا رجعنا للقوس من بعد: الخيار الأنظف هو UAL1 (`Bow_Notch` + `Bow_Shoot`) ولا UAL Pro.

---

## 4. الأسلحة والـ Props (38)

**أسلحة:** arming-sword, falchion, rapier, stiletto-dagger, recurve-hunting-bow, hand-crossbow, double-bit-greataxe, monk-quarterstaff, stone-headed-maul, orcish-cleaver, magic-wand, living-wood-druid-staff, gnarled-staff (مدمج)

**دروع:** kite-shield, round-wooden-shield, tower-shield

**معدات:** adventurer-backpack, leather-belt-satchel, waterskin, grappling-hook, rope-ladder, rustic-wooden-ladder

**تدريب/ديكور:** straw-training-dummy, archery-target, weapon-rack, training-bench, sparring-mat, iron-standing-brazier, pitch-torch, swinging-censer, iron-banded-chest, corked-potion-vial, healing-herb-bundle, smoke-bomb, magnifying-lens, prayer-bead-strand, crypt-flagstone-floor

**بنايات:** ruined-nave-wall, climbable-stone-wall

---

## 5. الموارد (KayKit)

10 عائلات، كل واحدة بـ nugget / bar / stack / small-medium-large:
`Copper` (9) · `Iron` (9) · `Silver` (9) · `Gold` (9) · `Wood` (9) · `Fuel` (12) · `Stone` (6) · `Textiles` (6) · `Parts` (4) · `Pallet` (3)

الصيغ: `.gltf` + `.bin` + texture واحدة (25 KB)، وزيادة `.fbx` و `.obj`.
**الاستعمال:** أيقونات الموارد، الـ drops، الديكور فالمخيم/الورشة.

---

## 6. الترخيص (مهم)

**Polyfork / fikit:**
- ملفات الـ mesh: **CC BY 4.0** (credit: `<Model> by Polyfork (https://polyfork.dev/asset/<id>), CC BY 4.0`) **أو** Polyfork licence (بلا credit، ولكن ممنوع تعاود توزّع الملفات كأصول).
- ملفات `.mjs` والـ HD: Polyfork licence فقط.
- القرار: نستعملو **Polyfork licence** (بلا credit فـ اللعبة)، ولكن **ما نوزّعوش** ملفات الـ glb كـ asset pack.

**Quaternius UAL:** CC0 — بلا credit، بلا قيود.

**KayKit:** CC0 (شوف `License.txt`).

---

## 7. التكامل التقني

### كيفاش كيتطبّق أنيميشن على أي شخصية
1. حمّل الـ clip (JSON) مرة وحدة.
2. دير mapping: `Hips`, `Spine`, ... → العظام ديال الشخصية (نفس الأسماء).
3. `THREE.AnimationMixer` + `QuaternionKeyframeTrack` لكل عظمة + `VectorKeyframeTrack` للـ Hips.
4. `crossFadeTo` بين الحالات.

### الـ Hips
- كل clip فيه `hips[]` (positions).
- `clips.mjs` كيقيس: `ratio = restHips.y / 0.95`، وكيستعمل `inPlace: true` (بلا root motion).
- خاصنا نفس المعالجة باش الشخصيات بأطوال مختلفة ما يطفروش ولا يغرقو.

### الأسلحة
- السيف/الدرع/القوس مربوطين بـ `attach-held-*` (أبناء اليد).
- فاش نبدّلو السلاح: نخبّيو العقدة `attach-held-*` ونبيّنو اللي بغينا.
- القوس فـ elf-hunter مربوط فاليد اليسرى أوتوماتيك.

### الأداء
- الشخصية ~1.5 MB + 6k مثلث → 3 شخصيات = ~4.5 MB، مقبول.
- الأنيميشن: 43 clip = 1.34 MB خام (~300 KB gzip). نخزّنو غير اللي محتاجين.
- ما كاينش textures → draw calls قليلة.

---

## 8. الفئات الثلاث (المعتمد — 2026-12-02)

| | 🛡️ الفارس | 🗡️ القاتل | 🔮 الساحر |
|---|---|---|---|
| **الموديل** | `human-knight.glb` | `human-assassin.glb` | `human-mage.glb` |
| **السلاح** | سيف + درع طائرة ورقية | خنجر (`stiletto-dagger`) + خناجر رمي | عصا (`magic-wand` / `living-wood-druid-staff`) |
| **المورد** | هالة (Aura) | هالة (Aura) | مانا (Mana 140) |
| **HP** | 140 | 95 | 85 |
| **ATK** | 12 | 15 | 16 (سحري) |
| **DEF** | 8 | 4 | 3 |
| **السرعة** | 0.90× | 1.20× | 1.00× |
| **الهجوم الأساسي** | `Sword slash A` | `Sword slash B` (خنجر) | `Spell cast` |
| **الثقيل** | `Sword combo` | `Throw` (خنجر مرمي) | `Spell raise` |
| **مهارة 1** | `Shield bash` | `Sword slash A` | `Spell cast` |
| **مهارة 2** | `Sword block` | `Roll` (تفادي) | `Spell raise` |
| **مهارة 3** | `Sword slash B` | `Throw` (خنجر) | `Spell lower` |
| **Ultimate** | `Shield break` | `Slide` | `Spell idle` |
| **الموت** | `Death` | `Death` | `Death` |
| **الإصابة** | `Hit chest` | `Hit head` | `Hit chest` |

### لماذا هاد التلاثة؟
- **القاتل كيحل مشكل القوس:** `Throw` ولا أنيميشن رمي خنجر طبيعي، بلا ما نستعملو قوس بلا clips.
- كل فئة عندها **أنيميشن كامل** من الـ35 clip المحليين: سيف/درع، خنجر/رمي/تفادي، سحر.
- ستايل بصري متمايز: مدرّع / رشيق خفيف / غامض.
- الموديلات كلها Human بنفس الـ rig (22 عظمة) → نفس الـ mapping ونفس الـ scale.

### الأصول المحلية
`public/assets/characters/`: `human-knight.glb`، `human-assassin.glb`، `human-mage.glb`، `stiletto-dagger.glb`، `magic-wand.glb`، `living-wood-druid-staff.glb`.

---

## 9. خطة التنفيذ

### المرحلة 1 — الأساس
- [x] نسخ الموديلات: `human-knight.glb`, `human-assassin.glb`, `human-mage.glb` + الأسلحة.
- [x] تحميل `clips.json` وتقطيع الـ clips المحتاجين → `public/assets/animations/combat.json`.
- [x] إضافة `Crouch` و`Crouch walk` محلياً في `public/assets/animations/sneak.json` وربطهما بزر C.
- [x] `src/anim/fikitAnim.ts`: تحميل + mapping بالعظام + crossFade + hips in-place.

### المرحلة 2 — الفئات
- [x] `ClassDef` فـ `src/gameplay/classes/`: id, name, model, weapon, stats, clips.
- [x] 3 تعريفات: `knight.ts` / `assassin.ts` / `mage.ts`.
- [x] شاشة اختيار الفئة عند الدخول (3 كاردات) + حساب محلي وشخصيات (`StartScreen`).
- [x] ربط الفئة بالهيرو (الموديل + الإحصائيات + المهارات).

### المرحلة 3 — القتال
- [x] هجوم خفيف/ثقيل لكل فئة مع توقيت الـ VFX.
- [x] إصابة (`Hit`) + موت (`Death`).
- [x] مهارات الفئة: 3 مهارات + Ultimate لكل فئة، مربوطة بـ clips من `combat.json`.
- [x] القاتل: `throwing_dagger` بـ`Throw` + projectile.
- [ ] إحياء (`Get up`) — مازال.

### المرحلة 4 — الجزيرة
- [ ] الحفاظ على الخريطة والموارد والمهام كيما هي.
- [ ] إضافة أعداء بالأنيميشن (`Zombie attack`, إلخ).

---

## 10. الثغرات المعروفة

1. **القوس**: ما كاينش bow clips فـ polyfork → خاصنا UAL1 أو بديل.
2. **ما كاينش attack animations مدمجة** فـ GLB — كنجيبوهم من `clips.json`.
3. **الـ Hips scaling**: خاص يتعالج باش الشخصيات القصيرة/الطويلة ما يطفروش.
4. **الـ CDN**: ما نخليوهش dependency — نحمّلو محلياً.
5. **الألوان**: باش نبدّلو palette خاصنا نعدّلو vertex colors (أو `.mjs`).
6. **الـ root motion**: نخدّمو `inPlace` ونحرّكو الشخصية بالكود.

---

## 11. مراجع سريعة

- `https://polyfork.dev/asset/<id>` — صفحة الأصل (فيه Customize + animations).
- `https://polyfork.dev/anim/clips.json` — 95 clip.
- `/home/elreec/Downloads/fikit/PARTS.json` — knobs + colors لكل قطعة.
- `/home/elreec/Downloads/fikit/LAYOUT.json` — 159 placement ديال الـ vault.
- `/home/elreec/Downloads/fikit/kit-cozy-farm-cc979f/LAYOUT.json` — 617 placement ديال الفارم.
- `/home/elreec/Downloads/fikit/LICENSE.txt` — الترخيص.
