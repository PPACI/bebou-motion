import type { MotionScene, RenderAssets } from './types.js';
/**
 * Returns true if any screen-space `fixed` HUD/title layer is active at `tSec`.
 */
export declare function hasVisibleFixedLayers(scene: MotionScene, tSec: number): boolean;
export interface RenderScene2DOptions {
    /** Optional slice `[startIdx, endIdxExclusive]` of `scene.layers` to draw */
    layerRange?: [number, number];
    /** Clear transparent instead of filling `scene.background` (used for foreground overlay pass) */
    clearTransparent?: boolean;
    /** Skip `type: 'gpuParticles'` layers (rendered directly on WebGPU) */
    skipGpuParticles?: boolean;
}
/**
 * Renders a MotionScene deterministically at exact time `tSec` onto a Canvas 2D context.
 * `layerFilter`:
 *  - `'all'` (default): renders world + fixed HUD layers onto one surface
 *  - `'world'`: renders background + camera-transformed world layers only (fed into WebGPU pixel/blur shaders)
 *  - `'fixed'`: clears transparent + renders `fixed: true` screen-space HUD/title layers at native 4K resolution
 */
export declare function renderScene2D(ctx: CanvasRenderingContext2D, scene: MotionScene, tSec: number, assets?: RenderAssets, pixelScale?: number, layerFilter?: 'all' | 'world' | 'fixed', options?: RenderScene2DOptions): import("./types.js").CameraState;
//# sourceMappingURL=renderer2d.d.ts.map