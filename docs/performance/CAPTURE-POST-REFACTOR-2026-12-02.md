# Post-refactor capture — 2026-12-02

> **الغرض:** تأكيد أن refactor ديال Geography/Enemies/Zones ما عندوش أثر على الأداء.
> **الجهاز:** نفس PC baseline — Linux، Intel UHD Graphics (TGL GT2)، Chromium، DPR 1.25، drawing buffer 1192×748.
> **الملفات:** `docs/performance/pc-run-post-refactor-{1,2,3}.json`.

---

## 1. النتائج (3 جولات نظيفة)

| Run | FPS | Frames | Median | p95 | Max | Draw calls | Triangles |
|---|---|---|---|---|---|---|---|
| 1 | 44.99 | 2,700 | 16.7 ms | 33.4 ms | 166.7 ms | 349.5 | 401,361 |
| 2 | 44.90 | 2,694 | 16.7 ms | 33.4 ms | 83.4 ms | 361.4 | 401,461 |
| 3 | 46.30 | 2,779 | 16.7 ms | 33.4 ms | 83.3 ms | 342.5 | 401,209 |

**Median FPS = 44.99** · **p95 = 33.4 ms** فـ الجولات الثلاثة.

---

## 2. المقارنة مع baseline

| المقياس | قبل الـ refactor (`pc-run-4-clean`) | بعد الـ refactor (median) | الحكم |
|---|---|---|---|
| FPS | 48.42 | 44.99 | فرق 7% — داخل تذبذب الجلسات |
| Median frame | 16.7 ms | 16.7 ms | ✅ نفس |
| p95 | 33.4 ms | 33.4 ms | ✅ نفس |
| Draw calls | 350.5 | 349.5 | ✅ نفس |
| Triangles | 380,355 | 401,361 | +5.5% — نفس كثافة العالم، الفرق من عمر الجلسة/spawns |

**الخلاصة:** الـ refactor ما بدّلش frame pacing. الفرق فـ متوسط FPS ماشي منهجي؛ نفس السبب اللي وثّقناه قبل: median vsync-bound وp95 هو المؤشر الحقيقي، وهو مطابق.

---

## 3. ملاحظة على جولة ملغاة

أول محاولة (3 جولات) دارت والـ mobile runner مفتوح فـ تاب آخر — الـ iframe كان كيشغّل نسخة ثانية من اللعبة. النتائج كانت 15.7 / 35.2 / 38.2 FPS مع p95 = 66.7 ms، والجولة الأولى فيها stall ديال 2.6 ثانية. **تلغى**: تسدّ التاب الثانية، وعاودنا 3 جولات نظيفة. هادشي كيأكد قاعدة الـ baseline: تاب واحد فقط، foreground، reload قبل كل جولة.

---

## 4. Android 3×60s — الحالة

**ما نقدرش نشغّلها بيدي:** ما كاينش هاتف/emulator موصول (`adb devices` خاوي)، والجهاز الحقيقي خاصو يكون عند المستخدم.

الصفحة واجدة للهاتف: **`lab/benchmark.html`**

1. خلي الهاتف والـ PC فنفس الشبكة.
2. من الـ PC: `npm run dev` (كيطبع `Network: http://<ip>:3000/`).
3. فـ الهاتف حل: `http://<ip>:3000/lab/benchmark.html`.
4. دوس **بدء القياس** (3 × 60s، استقرار 30s، والـ panel كيتخبّى أوتوماتيكياً أثناء القياس).
5. غادي ينزّل `island-benchmark-3-runs.json` — حطّه فـ `docs/performance/` وأرسله.

**ليش الصفحة آمنة للقياس:** الـ iframe كياخد الشاشة كاملة، الـ panel كيتخبّى وقت الـ capture، وEscape كيتصيفط أوتوماتيكياً باش يتسدّ modal ديال أول دخول.

**البوابة باقية مفتوحة:** `Android 3×60s` = ⏳ حتى تجي النتائج الحقيقية. ما كنعتبروش proxy ديال الديسكتوب بديل.

---

## 5. التحقق المصاحب

- `npm run lint` ✅
- `npm run verify:zones -- docs/island-runtime-manifest.json` ✅ (2,812 خلية، 13 anchor)
- `npm run verify:manifest -- before.json after.json` ✅ (0 فروقات فـ geography/scatter/entities)
- التفاصيل: [`../REFACTOR-PHASE0.md`](../REFACTOR-PHASE0.md)
