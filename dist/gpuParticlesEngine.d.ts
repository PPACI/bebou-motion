import type { CameraState, GpuParticlesLayer, MotionScene, PointerInteractionState, RenderAssets } from './types.js';
export interface GpuParticleRenderArgs {
    scene: MotionScene;
    layer: GpuParticlesLayer;
    tSec: number;
    cam: CameraState;
    srcTextureView: any;
    srcW: number;
    srcH: number;
    assets?: RenderAssets;
    pointer?: PointerInteractionState | null;
    deterministic: boolean;
    /** Target stage color attachment format ('rgba16float' HDR or 'rgba8unorm' SDR) */
    targetFormat?: 'rgba16float' | 'rgba8unorm';
    /** True when target stage is in linear light HDR */
    hdrLinear?: boolean;
}
/**
 * Shared-device WebGPU Compute + Instanced SDF Particle Engine.
 * Zero CPU readback: renders directly onto WebGPUPostProcessor's `srcTexture` (with reusable
 * `rgba16float` HDR accumulation + soft-shoulder composite for additive layers).
 */
export declare class GpuParticlesEngine {
    private readonly device;
    private readonly pipelines;
    private readonly layers;
    private hdrTexture;
    private hdrView;
    private hdrW;
    private hdrH;
    private compositeBindGroups;
    constructor(device: any);
    static create(): Promise<GpuParticlesEngine | null>;
    private ensureHdrTexture;
    private getCompositeBindGroup;
    private disposeLayerState;
    private getOrCreateLayerState;
    private getTargetGpuBuffer;
    private getStepBindGroup;
    private captureSnapshot;
    private fillStepUniforms;
    /**
     * Advances simulation to `tSec` (using deterministic fixed 120 Hz steps and 1 s GPU snapshots)
     * and encodes the instanced SDF render (+ HDR soft-shoulder composite for additive) directly
     * onto `srcTextureView` inside `frameEncoder` with zero CPU readback.
     */
    encodeLayer(frameEncoder: any, args: GpuParticleRenderArgs): void;
    dispose(): void;
}
//# sourceMappingURL=gpuParticlesEngine.d.ts.map