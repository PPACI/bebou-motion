import type { MotionScene, RenderAssets } from './types.js';
/**
 * Returns true if any screen-space `fixed` HUD/title layer is active at `tSec`.
 */
export declare function hasVisibleFixedLayers(scene: MotionScene, tSec: number): boolean;
/**
 * Renders a MotionScene deterministically at exact time `tSec` onto a Canvas 2D context.
 * `layerFilter`:
 *  - `'all'` (default): renders world + fixed HUD layers onto one surface
 *  - `'world'`: renders background + camera-transformed world layers only (fed into WebGPU pixel/blur shaders)
 *  - `'fixed'`: clears transparent + renders `fixed: true` screen-space HUD/title layers at native 4K resolution
 */
export declare function renderScene2D(ctx: CanvasRenderingContext2D, scene: MotionScene, tSec: number, assets?: RenderAssets, pixelScale?: number, layerFilter?: 'all' | 'world' | 'fixed'): import("./types.js").CameraState;
//# sourceMappingURL=renderer2d.d.ts.map