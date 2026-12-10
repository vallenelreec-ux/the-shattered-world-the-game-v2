# Island Performance Benchmark

## Purpose

Capture a repeatable development baseline before changing rendering or engine structure. The collector is read-only: it samples the existing renderer after each frame and does not alter the scene, simulation, seed, or random stream.

## Run a baseline

1. Start the development build and load Avallon World on the target device.
2. Select/load the normal starting island, wait 30 seconds for startup work to settle, and leave the hero idle at the starting beach with menus closed.
3. Open the browser developer console. On Android Chrome, use Chrome remote inspection from a desktop connected to the physical phone.
4. Run a 60-second capture. Enter a clear device label so the output can be compared later:

   ```js
   await window.__AVALLON_RUN_ISLAND_BENCHMARK__({
     durationMs: 60000,
     deviceLabel: 'Desktop: <model and GPU>'
   });
   ```

   For Android, use the phone make/model and browser version as the label. The browser downloads `island-performance-benchmark.json` when the run finishes.

5. Save one report per device under `docs/performance/` and record the project revision and device/browser details. Repeat each run three times and keep all reports; compare the median results rather than selecting the best run.

## Collected values

- Average FPS and median, 95th percentile, and maximum frame time.
- Average draw calls and triangles per rendered frame.
- Three.js geometry and texture counts.
- Canvas size, pixel ratio, and shadow-map enabled state.
- JavaScript heap values when the browser exposes `performance.memory`.
- Browser, screen, device pixel ratio, hardware concurrency, device memory, and WebGL renderer information when exposed.

GPU memory bytes are not available consistently through WebGL, so geometry/texture counts are recorded as renderer memory indicators and are not reported as byte totals. Missing browser memory values are `null`.

## Comparison rules

- Keep the same scene, idle location, viewport, browser, graphics settings, and 30-second warm-up.
- Run the same three 60-second captures on PC and a representative mid-range physical Android phone.
- Compare each change to the matching device baseline. Do not accept a performance change if the runtime island manifest or gameplay smoke checks show a regression.
- This first collector measures the repeatable idle beach scene. Add a separate named scenario only when a representative traversal or combat path is defined and can be repeated consistently.

## Current status

The collector is wired for development runs. The PC baseline is recorded in [CAPTURE-PC-2026-12-02.md](./performance/CAPTURE-PC-2026-12-02.md), with raw reports under `docs/performance/`. Three complete 60-second captures are usable; the backgrounded-tab run timed out and is excluded.

Across the three valid PC runs, the median per-run averages were 43.83 FPS, 372 draw calls, and 403,335 triangles. The median frame-time p95 was 33.4 ms; the median of the runs' maximum frame times was 116.7 ms. The PC is a Linux desktop with Intel UHD Graphics (TGL GT2), Chromium 152, DPR 1.25, and a 1140×748 drawing buffer.

Draw calls and geometry counts changed substantially during runs, consistent with runtime entities and effects spawning and despawning. Treat these as a preliminary session baseline; reload and use the same warm-up before every comparison. Android still needs three valid foreground captures. Keep the refactor and optimization stages behind that cross-device baseline gate.
