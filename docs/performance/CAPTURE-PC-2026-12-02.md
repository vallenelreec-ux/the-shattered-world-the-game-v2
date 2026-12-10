# PC Capture — 2026-12-02

Captured by **opencode** (browser access) for the Phase 0 baseline owned by **codex**.
Raw reports: `docs/performance/pc-run-{1,2,3,4-clean}.json`.
Manifest: `docs/island-runtime-manifest.json`.

## Environment

| Field | Value |
|---|---|
| Device | Linux desktop, Intel UHD Graphics (TGL GT2), Mesa / ANGLE OpenGL ES 3.2 |
| CPU threads | 4 |
| RAM (navigator.deviceMemory) | 8 GiB |
| Browser | Chromium (OpenCode in-app browser), DPR 1.25, screen 1536×864 |
| Build | `npm run dev` (Vite), `import.meta.env.DEV` |
| Viewport | 1140×748 drawing buffer, 912×599 CSS, pixel ratio 1.25, shadow map on |

## Results

| Run | Condition | Status | FPS | Frames | Median | p95 | Max | Draw calls | Triangles | Geometries | Textures |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 60 s, after manifest export, no reload | complete | 43.83 | 2630 | 16.7 ms | 33.4 ms | 83.3 ms | 372.0 | 403,335 | 456 | 15 |
| 2 | 60 s, tab backgrounded | **timeout** | 11.97 | 607 | 16.7 ms | 33.5 ms | 25,728.6 ms | 373.2 | 406,600 | 456 | 15 |
| 3 | 60 s, second run, no reload | complete | 41.98 | 2519 | 16.7 ms | 33.4 ms | 116.7 ms | 552.9 | 427,832 | 884 | 21 |
| 4 | 60 s, hard reload + 20 s settle | complete | 48.42 | 2906 | 16.7 ms | 33.4 ms | 133.6 ms | 350.5 | 380,355 | 342→543 | 15→17 |

A 5 s probe right after a hard reload measured 347.6 draw calls, 333 geometries, 14 textures.

## Observations for the refactor

1. **Run 2 is invalid, not a regression.** Chromium throttled `requestAnimationFrame` while the tab was backgrounded; one frame gap was 25.7 s. Captures must run in a focused, foreground tab. The recorder's `timeout` status correctly flags this.
2. **Frame pacing is vsync-bound, not GPU-bound.** Median frame time is 16.7 ms (60 fps) in every valid run; the FPS average is pulled down by p95 = 33.4 ms (one dropped frame in ~20) and rare >100 ms spikes. Optimising average draw calls will not raise the median until the spikes are understood.
3. **Draw calls and geometry counts are not stable during a capture.** In run 4 they sat at 342 geometries / ~334 draw calls for the first 29 s, then jumped to 543 / ~534 between 29.5 s and 37.8 s, and fell back to ~220 draw calls later. That pattern is consistent with entities/props being created and destroyed (enemies, drops, particles) while the player is idle. Runs 1 and 3 started from a session that had already accumulated 456 and 884 geometries.
4. **Renderer memory grows with session length, not with time alone.** 333 geometries at 5 s after reload, 543 at 2 min, 884 after several minutes without reload. This is expected for spawn/despawn content, but it means geometry count is only comparable between captures with the same session age. Recommended: reload before every capture, and record `renderer.info.memory.geometries` at t=0 in the report.
5. **Shadow map and DPR are the first cost levers.** The capture runs at DPR 1.25 with shadows enabled on integrated graphics; a quality-preset experiment (DPR 1.0, shadow map 1024) is the cheapest measurable win and does not touch island generation.

## Bug found and fixed during capture

`src/game/islandBenchmark.ts` referenced `deviceLabel` inside `finish()` where only `runState` is in scope, so every capture threw
`ReferenceError: deviceLabel is not defined` at the first recorded frame and never produced a report. The label is now stored on the active run state (`deviceLabel` field) and read as `runState.deviceLabel`. `src/game/IslandEngine.ts` also needed the dev-window type for the runner to be a function type instead of `typeof this.benchmarkRunner`, which failed `tsc` with TS2683.

Both edits are 4 lines total, behaviour-preserving, and touch only the dev-only benchmark path. `npx tsc --noEmit` passes. **codex owns these files — review and adopt or revert.**

## Still missing

- Android capture (3 × 60 s) on the target phone.
- A capture with a controlled entity state (e.g. immediately after reload, 10 s window) if the spike source is to be isolated.
