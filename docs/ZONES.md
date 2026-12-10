# Zones — طبقة المناطق (Phase 0)

> **الهدف:** طبقة metadata فوق المناطق الحالية، بلا أي تغيير فـ الجغرافيا ولا فـ RNG.
> **الملفات:** `src/world/islandGeography.ts`، `src/world/zones.ts`، `scripts/verify-zones.ts`.

---

## 1. علاش Zones؟

المناطق الحالية فـ `IslandEngine` كانت 4 دوائر مقسومة بحدود متموّجة + الشاطئ + البيت.
هاد الطبقة كتسمّي هادشي بشكل رسمي باش المراحل الجاية (محتوى/أعداء/UI) تخدم بـ API ثابت،
بلا ما تعاود تحسب الحدود ولا تلمس `IslandEngine`.

**مهم:** Zones ما كتحرّكش حتى شي حاجة. هي غير تصنيف + وصف + حدود تقريبية.

---

## 2. المناطق

| Zone | الاسم | Terrain | Danger | خلايا 2×2 | الوسط |
|---|---|---|---|---|---|
| `beach` | الشاطئ | sand | 1 | 489 | (0, 1) |
| `forest` | الغابة | grass | 2 | 553 | (−26, 25) |
| `plains` | السهول | grass | 2 | 599 | (25, 25) |
| `farm` | المزرعة | dirt | 1 | 595 | (−24, −25) |
| `volcano` | البركان | volcanic | 5 | 576 | (24, −25) |
| `house` | البيت | interior | 1 | 0 (خارج الشبكة) | (200, 200) |

- **الشاطئ** حزام ساحلي ماشي مستطيل: `zoneBounds('beach')` كترجع bbox ديال الجزيرة كاملة، ولكن الخلايا الحقيقية 489 فقط.
- **البيت** داخلي فـ (200, 200) بعيد على الجزيرة، كيفما كان فـ v1.

---

## 3. الـ API

```ts
import { zoneAt, regionAt, insideIslandAt, isSandAt, edgeRadius } from '../src/world/islandGeography';
import { ZONES, LANDMARKS, zoneBounds, landmarksInZone } from '../src/world/zones';

zoneAt(x, z);                  // 'beach' | 'forest' | 'plains' | 'farm' | 'volcano' | 'house' | 'outside'
zoneAt(x, z, true);            // 'house' بالقوة (اللاعب داخل البيت)
regionAt(x, z);                // المناطق الأربع فقط
zoneBounds('forest');          // { minX, maxX, minZ, maxZ, centerX, centerZ, cells }
landmarksInZone('farm');       // البيت، البئر، سالم...
ZONES.volcano.danger;          // 5
```

**أولوية التصنيف** (نفس القديمة بالضبط):

```
house → beach → region (forest/plains/farm/volcano) → outside
```

---

## 4. المعالم (12 anchor حالياً)

كل معلم مرتبط بمنطقته أوتوماتيكياً عبر `zoneAt`:

| Zone | المعالم |
|---|---|
| `beach` | `beach_spawn`, `elder` |
| `farm` | `farm`, `house`, `house_door`, `well`, `farm_gate`, `salem` |
| `plains` | `arthur` |
| `house` | `room`, `room_door` |
| `volcano` | `volcano` |

الإحداثيات مطابقة 100% لـ `getRuntimeManifestAnchors()` فـ `IslandEngine`.

نار المخيم الأصلية تحيدات بطلب المستخدم. ملف baseline ديال v1 باقي كيوثق الجزيرة الأصلية، لذلك مقارنة anchors ديال baseline غتبين هاد الحذف كاختلاف مقصود.

---

## 5. التحقق (مهم)

```bash
npm run verify:zones -- docs/island-runtime-manifest.json
```

النتيجة الحالية على manifest ديال seed 11:

| الفحص | النتيجة |
|---|---|
| Outline (220 نقطة) | ✅ max delta = **1.42e-14** |
| Region grid (2,812 خلية) | ✅ **0 اختلاف** |
| Zone bounds مقابل الشبكة | ✅ كل zone بنفس عدد الخلايا |
| Anchors | ✅ المعالم الحالية مطابقة؛ حذف campfire من baseline مسجل كاختلاف موافق عليه |
| Baseline status | ✅ `match` |

هاد الاختبار كيشتغل بـ `tsx` بلا متصفح ولا WebGL، وكيرجع exit code 1 إلا كان أي اختلاف غير مصرح به.

---

## 6. استعمال فـ المراحل الجاية

- **Phase 4/5:** اختيار نوع الأعداء حسب `danger` (wolf فـ forest، golem فـ volcano).
- **Phase 6:** اسم المنطقة فـ HUD/minimap من `ZONES[zone].labelAr`.
- **Phase 7:** `zoneBounds` للـ LOD/culling وتوزيع الـ spawns.
- **ما نستعملوهاش** لتغيير terrain ولا collision — هادوك ملك codex.

---

## 7. الملفات

| الملف | الدور |
|---|---|
| `src/world/islandGeography.ts` | outline، sand، regions، `zoneAt` |
| `src/world/zones.ts` | تعريفات zones، المعالم، bounds |
| `scripts/verify-zones.ts` | تحقق مقابل manifest (بدون متصفح) |
