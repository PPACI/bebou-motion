import type { MotionScene, RenderAssets } from './types.js';
/**
 * Renders a MotionScene deterministically at exact time `tSec` onto a Canvas 2D context.
 * Returns the evaluated camera state so the WebGPU post-processor can compute motion blur.
 */
export declare function renderScene2D(ctx: CanvasRenderingContext2D, scene: MotionScene, tSec: number, assets?: RenderAssets, pixelScale?: number): import("./types.js").CameraState;
//# sourceMappingURL=renderer2d.d.ts.map