# Phase 0 — Refactor + Zones (2026-12-02)

> **القاعدة:** refactor بلا أي تغيير فـ السلوك. التحقق = manifest diff + zone checks.
> **الحالة:** ✅ Geography + Enemy stats + Zones. باقي `initScene` الكبير كيتبدّل فـ Phase 2.

---

## 1. شنو تحرك

| قبل | بعد | النوع |
|---|---|---|
| `IslandEngine.edge/insideIsland/isSand/regionOf/insideBuilding` | `src/world/islandGeography.ts` | دوال نقية |
| تصنيف المناطق inline (جوج بلايص) | `zoneAt()` فـ `islandGeography.ts` | مصدر واحد |
| `ENEMY_STATS` + `EnemyKind` | `src/gameplay/enemies/stats.ts` | بيانات نقية |
| — (جديد) | `src/world/zones.ts` | metadata + bounds + landmarks |

`IslandEngine` بقا كيستدعي نفس الأسماء (wrappers) → كل call sites ما تبدلوش.

**ما تبدلش:**
- `seed = 11`، Park–Miller (`16807`/`2147483647`)، ترتيب نداءات `rand()`.
- معادلة الـ outline، `regionOf`، `isSand`، `insideBuilding`.
- أي ملف ديال terrain/placement/rendering.

---

## 2. التحقق — Island manifest

قبل الـ refactor وبعدو، خدينا manifest جديد من **نفس المتصفح ونفس الجلسة** (hard reload + 6s settle):

```bash
node scripts/compare-island-manifests.mjs before.json after.json
```

| الفحص | النتيجة |
|---|---|
| `preservationBaseline.comparison.status` | ✅ `match` → `match` |
| Outline (220 نقطة) | ✅ مطابق |
| Region grid (2,812 خلية) | ✅ مطابق |
| Anchors (13) | ✅ مطابق |
| Generated entities (421) | ✅ نفس IDs، نفس `home`، نفس الخصائص (بلا HP/time) |
| Instanced placements (5,270) | ✅ مطابق 100% |
| Tree/resource mesh positions | ✅ مطابقة |
| Scene structure (7,346 placement) | ✅ بلا إضافة/حذف |
| Exit code | ✅ `0` |

**ملاحظة على المقارنة:** الدوران/القياس ديال الشجر والـ NPCs والهيرو كيتبدّل بين الجلستين (ريح/أنيميشن/AI)، والـ enemy `runtimePosition` كذلك. لهذا السكريبت كيقارن:
- instanced scatter + tree/resource positions بالكامل،
- structure (IDs/types) لكل الـ scene،
- enemies بالـ `home` ماشي بالموقع الحالي.

هادشي موثّق فـ السكريبت، و`--strict` كيقارن كلشي (غادي يطلع فروقات أنيميشن متوقعة).

---

## 3. التحقق — Zones

```bash
npm run verify:zones -- docs/island-runtime-manifest.json
```

| الفحص | النتيجة |
|---|---|
| Outline delta | ✅ `1.42e-14` |
| 2,812 خلية | ✅ 0 اختلاف |
| 13 anchor | ✅ 0 اختلاف |
| Bounds vs grid | ✅ 5/5 |
| Exit code | ✅ `0` |

التفاصيل: [`ZONES.md`](./ZONES.md).

---

## 4. الأوامر

```bash
npm run lint                              # tsc --noEmit
npm run verify:zones -- <manifest.json>   # جغرافيا + zones
npm run verify:manifest -- before.json after.json
```

السكريبتات ما كتحتاجش WebGL. الـ manifest كيتصدّر من المتصفح عبر:

```js
await window.__AVALLON_EXPORT_ISLAND_MANIFEST__();
```

---

## 5. شنو باقي فـ Phase 0

| البند | الحالة |
|---|---|
| Manifest + baseline | ✅ (PC) |
| PC benchmarks | ✅ 3 runs قبل الـ refactor |
| Android 3×60s | ⏳ كيتسنى هاتف حقيقي — الصفحة واجدة: `lab/benchmark.html` |
| Refactor (هذه الخطوة) | ✅ geography + enemies + zones |
| Refactor ديال `initScene` (5,700 سطر) | ⏳ مؤجل لـ Phase 2 (engine جديد) |
| Zones | ✅ |
| Optimization (instancing/DPR/shadows) | ⏳ بعد baseline Android |

**رأي تقني:** تقسيم `initScene` كامل دابا = خطر كبير بلا فائدة، حيت Phase 2 غادي تبني engine جديد فوق `IslandDefinition`. الأفضل نخلّيو `IslandEngine` كمرجع ثابت، وننقلو غير القطع النقية اللي كتستعمل فـ الجديد (اللي دار دابا).

---

## 6. الملفات الجديدة/المعدلة

| الملف | التغيير |
|---|---|
| `src/world/islandGeography.ts` | جديد |
| `src/world/zones.ts` | جديد |
| `src/gameplay/enemies/stats.ts` | جديد (منقول) |
| `src/game/IslandEngine.ts` | استيراد + wrappers + `zoneAt` |
| `scripts/verify-zones.ts` | جديد |
| `scripts/compare-island-manifests.mjs` | جديد |
| `docs/ZONES.md` | جديد |
| `package.json` | scripts `verify:zones` / `verify:manifest` |
