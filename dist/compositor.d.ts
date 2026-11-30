import type { CameraState, MotionScene, RenderAssets, RenderFrameOverrides } from './types.js';
export type { RenderFrameOverrides } from './types.js';
/**
 * Unified Compositor: renders the deterministic scene via Canvas 2D (with layered shadows
 * & 2x HiDPI cached HTML/CSS textures), executes physical WebGPU compute particle layers
 * directly onto the GPU stage texture with zero CPU readback, and runs the V7 WebGPU optical
 * pipeline (3D tilt + analytical shadows + 25-tap IGN shutter blur + DoF + clarity + dither).
 */
export declare class MotionCompositor {
    readonly outputCanvas: HTMLCanvasElement;
    private readonly stageCanvas;
    private readonly stageCtx;
    private fgCanvas;
    private fgCtx;
    private hudCanvas;
    private hudCtx;
    private readonly outCtx;
    private gpu;
    private gpuParticles;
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