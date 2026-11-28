import type { CameraState, MotionScene, RenderAssets, ShaderConfig } from './types.js';
export interface RenderFrameOverrides {
    shutterAngle?: number;
    shader?: ShaderConfig;
    frameIndex?: number;
}
/**
 * Unified Compositor: renders the deterministic scene via Canvas 2D (with layered shadows
 * & 2x HiDPI cached HTML/CSS textures) and runs the V3 WebGPU optical pipeline
 * (3D tilt + analytical shadows + 25-tap IGN shutter blur + DoF + clarity + dither).
 */
export declare class MotionCompositor {
    readonly outputCanvas: HTMLCanvasElement;
    private readonly stageCanvas;
    private readonly stageCtx;
    private hudCanvas;
    private hudCtx;
    private readonly outCtx;
    private gpu;
    private pixelScale;
    private frameCounter;
    private constructor();
    static create(outputCanvas: HTMLCanvasElement, options?: {
        preferWebGPU?: boolean;
        pixelScale?: number;
    }): Promise<MotionCompositor>;
    get usingWebGPU(): boolean;
    getPixelScale(): number;
    setPixelScale(scale: number): void;
    renderFrame(scene: MotionScene, tSec: number, assets?: RenderAssets, shutterOrOpts?: number | RenderFrameOverrides): CameraState;
    dispose(): void;
}
//# sourceMappingURL=compositor.d.ts.map