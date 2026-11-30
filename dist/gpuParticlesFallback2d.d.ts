import type { GpuParticlesLayer, RenderAssets } from './types.js';
export declare const FALLBACK_2D_MAX_PARTICLES = 4000;
export declare function clearGpuParticlesFallback2DCache(): void;
/**
 * Deterministic Canvas 2D fallback renderer for `type: 'gpuParticles'` when WebGPU is unavailable.
 * Caps particle count at `Math.min(count, 4000)` and runs the identical 120 Hz fixed-step physics.
 */
export declare function renderGpuParticlesFallback2D(ctx: CanvasRenderingContext2D, layer: GpuParticlesLayer, tSec: number, sceneW: number, sceneH: number, assets?: RenderAssets): void;
//# sourceMappingURL=gpuParticlesFallback2d.d.ts.map