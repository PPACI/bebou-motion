import type { CameraState, MotionScene, RenderAssets, RenderFrameOverrides } from './types.js';
export type { RenderFrameOverrides } from './types.js';
/**
 * Unified Ordered HDR Compositor:
 *  - Batches contiguous standard 2D layers onto minimal Canvas 2D surfaces (zero overhead on pure 2D scenes)
 *  - Interleaves native WebGPU analytical lighting (with Curl-FBM & light leaks), native 3D instanced
 *    FieldLayer spheres (continuous bokeh + Fresnel rim), hardware 2.5D/3D quads (per-pixel focal-plane DoF,
 *    13-tap GPU velocity motion blur, blurMask, emissive, blend modes), and WebGPU compute particles in
 *    strict scene painter order directly on a linear `rgba16float` HDR stage
 *  - Runs the 5-level Dual-Kawase bloom pyramid + midtone-preserving AgX/ACES highlight rolloff + optical pipeline.
 */
export declare class MotionCompositor {
    readonly outputCanvas: HTMLCanvasElement;
    private readonly stageCanvas;
    private readonly stageCtx;
    private chunkCanvases;
    private hudCanvas;
    private hudCtx;
    private readonly outCtx;
    private gpu;
    private gpuLighting;
    private gpuField;
    private gpuLayer;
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
    private getPooledChunkCanvas;
    renderFrame(scene: MotionScene, tSec: number, assets?: RenderAssets, shutterOrOpts?: number | RenderFrameOverrides): CameraState;
    dispose(): void;
}
//# sourceMappingURL=compositor.d.ts.map