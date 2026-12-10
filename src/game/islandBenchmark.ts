import * as THREE from 'three';

export interface IslandBenchmarkOptions {
  durationMs?: number;
  deviceLabel?: string;
}

interface FrameSample {
  elapsedMs: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

function percentile(values: number[], percent: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * percent))];
}

function downloadReport(report: unknown): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'island-performance-benchmark.json';
  link.click();
  URL.revokeObjectURL(url);
}

/** Development-only, read-only renderer sampling. Recording does not touch scene state. */
export function createIslandBenchmarkRecorder(renderer: THREE.WebGLRenderer) {
  let active: {
    startedAt: number;
    durationMs: number;
    previousFrameAt: number | null;
    samples: FrameSample[];
    resolve: (report: unknown) => void;
    timeoutId: number;
    deviceLabel?: string;
  } | null = null;

  const run = ({ durationMs = 60_000, deviceLabel }: IslandBenchmarkOptions = {}) => {
    if (active) throw new Error('An island benchmark is already running.');
    if (!Number.isFinite(durationMs) || durationMs < 5_000 || durationMs > 120_000) {
      throw new Error('Benchmark duration must be between 5,000 and 120,000 ms.');
    }

    return new Promise<unknown>((resolve) => {
      const startedAt = performance.now();
      const state = {
        startedAt,
        durationMs,
        previousFrameAt: null as number | null,
        samples: [] as FrameSample[],
        resolve,
        timeoutId: window.setTimeout(() => finish('timeout'), durationMs + 5_000),
        deviceLabel,
      };
      active = state;
    });
  };

  const finish = (status: 'complete' | 'timeout') => {
    if (!active) return;
    const runState = active;
    active = null;
    window.clearTimeout(runState.timeoutId);

    const frameTimes = runState.samples.map((sample) => sample.frameMs);
    const elapsedMs = runState.samples.at(-1)?.elapsedMs ?? 0;
    const jsMemory = (performance as Performance & {
      memory?: { usedJSHeapSize?: number; totalJSHeapSize?: number; jsHeapSizeLimit?: number };
    }).memory;
    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const report = {
      schemaVersion: 1,
      benchmarkId: 'avallon-island-idle-v1',
      generatedAt: new Date().toISOString(),
      status,
      scenario: 'Load the game, wait for the island to settle, then record without player input or open menus.',
      durationMs: elapsedMs,
      frames: runState.samples.length,
      fps: elapsedMs > 0 ? (runState.samples.length * 1000) / elapsedMs : null,
      frameTimeMs: {
        median: percentile(frameTimes, 0.5),
        p95: percentile(frameTimes, 0.95),
        max: frameTimes.length ? Math.max(...frameTimes) : null,
      },
      rendering: {
        width: renderer.domElement.width,
        height: renderer.domElement.height,
        cssWidth: renderer.domElement.clientWidth,
        cssHeight: renderer.domElement.clientHeight,
        pixelRatio: renderer.getPixelRatio(),
        shadowMapEnabled: renderer.shadowMap.enabled,
        averages: {
          drawCalls: average(runState.samples.map((sample) => sample.drawCalls)),
          triangles: average(runState.samples.map((sample) => sample.triangles)),
        },
        rendererMemoryCounts: {
          geometries: renderer.info.memory.geometries,
          textures: renderer.info.memory.textures,
        },
      },
      device: {
        label: runState.deviceLabel ?? null,
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        devicePixelRatio: window.devicePixelRatio,
        screen: { width: screen.width, height: screen.height },
        language: navigator.language,
        hardwareConcurrency: navigator.hardwareConcurrency || null,
        deviceMemoryGiB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
        webglVendor: debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : null,
        webglRenderer: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : null,
        userAgentData: (navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } })
          .userAgentData ?? null,
      },
      memory: {
        usedJSHeapBytes: jsMemory?.usedJSHeapSize ?? null,
        totalJSHeapBytes: jsMemory?.totalJSHeapSize ?? null,
        jsHeapLimitBytes: jsMemory?.jsHeapSizeLimit ?? null,
      },
      samples: runState.samples,
      notes: [
        'Renderer memory values are Three.js geometry and texture counts, not GPU bytes.',
        'JavaScript heap values are browser-specific and are null where performance.memory is unavailable.',
        'Record the device model and browser version separately if the browser does not expose them here.',
      ],
    };
    downloadReport(report);
    runState.resolve(report);
  };

  const recordFrame = (timestamp: number) => {
    if (!active) return;
    const elapsedMs = timestamp - active.startedAt;
    if (active.previousFrameAt !== null) {
      active.samples.push({
        elapsedMs,
        frameMs: timestamp - active.previousFrameAt,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
      });
    }
    active.previousFrameAt = timestamp;
    if (elapsedMs >= active.durationMs) finish('complete');
  };

  return {
    run,
    recordFrame,
    dispose() {
      if (active) finish('timeout');
    },
  };
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

