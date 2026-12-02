import type { Layer, MotionScene, RenderAssets } from './types.js';
/**
 * Rasterizes a single layer in its local coordinate space onto an offscreen transparent canvas
 * for hardware WebGPU 2.5D/3D quad projection (`GpuLayerEngine`). Top-level transforms, opacity,
 * blur, motionBlur, blurMask, emissive, and blendMode are applied natively on the GPU.
 */
export declare function renderLayerLocalToCanvas(ctx: CanvasRenderingContext2D, scene: MotionScene, layer: Layer, tSec: number, assets: RenderAssets | undefined, originX: number, originY: number, scale: number, skipGpuParticles?: boolean): void;
/**
 * Returns true if any screen-space `fixed` HUD/title layer is active at `tSec`.
 */
export declare function hasVisibleFixedLayers(scene: MotionScene, tSec: number): boolean;
export interface RenderScene2DOptions {
    /** Optional slice `[startIdx, endIdxExclusive]` of `scene.layers` to draw */
    layerRange?: [number, number];
    /** Clear transparent instead of filling `scene.background` (used for foreground overlay pass) */
    clearTransparent?: boolean;
    /** Optional active background color override (e.g. interpolated from `shaderCues`) */
    backgroundOverride?: string;
    /** Skip `type: 'gpuParticles'` layers (rendered directly on WebGPU) */
    skipGpuParticles?: boolean;
    /** Skip Canvas 2D multi-stamp motionBlur loop (when GPU velocity blur handles the layer) */
    skipMotionBlur?: boolean;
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