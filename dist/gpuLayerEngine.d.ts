/**
 * Hardware WebGPU 2.5D/3D Layer Quad Engine for bebou-motion.
 *
 * Composites any world layer that uses:
 *  - Real 2.5D/3D layer space (`z`, `rotateX`, `rotateY`, `perspective`)
 *  - Per-pixel focal-plane Depth-of-Field (`camera.focusDistance`, `camera.aperture`)
 *  - Mipmap-prefiltered 32-tap Vogel circular optical bokeh (zero corduroy striping at any radius)
 *  - Mipmap-prefiltered adaptive 17–33-tap directional velocity motion blur with smooth zero-taper shutter
 *  - Spatial directional optical blur masks (`blurMask = { left, right, top, bottom, blur }`)
 *  - Per-layer HDR `emissive` boost (`0..8.0`) feeding the Dual-Kawase bloom pyramid
 *  - Continuous 2-pass HDR `screen` blend + luminance-weighted perceptual alpha parity
 *
 * Renders the layer onto a pooled offscreen alpha canvas at up to 4K (`4096px`), uploads it to a
 * pooled RGBA8 staging texture, optionally converts + builds a linear HDR mipmap chain on the GPU
 * when blurred/moving, and projects it as a hardware perspective-correct 3D quad directly into the
 * stage texture in strict painter layer order.
 */
import type { CameraState, Layer, MotionScene } from './types.js';
import type { StageTextureFormat } from './webgpu.js';
export interface LayerBounds2D {
    x: number;
    y: number;
    w: number;
    h: number;
}
/**
 * Returns true if a top-level world layer should be promoted to a hardware WebGPU 3D/optical quad.
 * Photoshop-style blend modes without native hardware equations (`overlay`, `soft-light`) remain on
 * Canvas 2D so exact compositing parity is preserved.
 */
export declare function needsGpuLayerPass(layer: Layer, t: number, cam: CameraState): boolean;
/**
 * Computes conservative local content bounds `(x, y, w, h)` for any layer in its own local space.
 * Uses real Canvas 2D font metrics when available and transforms all 4 corners of rotated/anchored
 * children inside `group` and `stack` containers so nothing clips during GPU quad rasterization.
 */
export declare function measureLayerLocalBounds(layer: Layer, t: number, sceneW: number, sceneH: number, sceneFontFamily?: string): LayerBounds2D;
export interface QuadSlot {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    uploadTex: any;
    uploadView: any;
    uniformBuffer: any;
    uniformBufferExcess: any;
    rawBindGroup: any;
    rawBindGroupExcess: any;
    texW: number;
    texH: number;
    mipTex: any | null;
    mipFormat: StageTextureFormat | null;
    mipCount: number;
    mipFullView: any | null;
    mipLevelViews: any[];
    convertUniformBuffer: any | null;
    convertBindGroup: any | null;
    downBindGroups: any[];
    mipBindGroup: any | null;
    mipBindGroupExcess: any | null;
}
export interface PreparedGpuQuad {
    slotIdx: number;
    blendMode: string;
    emissive: number;
    hdrLinear: boolean;
    useMips: boolean;
    mipFormat: StageTextureFormat;
}
export declare class GpuLayerEngine {
    private readonly device;
    private readonly quadShaderModule;
    private readonly convertShaderModule;
    private readonly downShaderModule;
    private readonly quadBindGroupLayout;
    private readonly quadPipelineLayout;
    private readonly convertBindGroupLayout;
    private readonly convertPipelineLayout;
    private readonly downBindGroupLayout;
    private readonly downPipelineLayout;
    private readonly sampler;
    private readonly quadPipelines;
    private readonly convertPipelines;
    private readonly downPipelines;
    private readonly slots;
    constructor(device: any);
    private getQuadPipeline;
    private getConvertPipeline;
    private getDownPipeline;
    private destroySlotMips;
    private ensureSlot;
    private ensureSlotMips;
    /**
     * Rasterizes a single world layer into pooled offscreen slot `slotIdx`, uploads its RGBA8
     * staging texture, and writes its 3D/optical uniforms before command buffer submission.
     */
    prepareQuad(slotIdx: number, scene: MotionScene, layer: Layer, tSec: number, cam: CameraState, stageScale: number, frameIndex: number, hdrLinear: boolean, rasterizeLocal: (ctx: CanvasRenderingContext2D, originX: number, originY: number, scale: number) => void): PreparedGpuQuad | null;
    encodeQuad(encoder: any, targetView: any, targetFormat: StageTextureFormat, prepared: PreparedGpuQuad): void;
    dispose(): void;
}
//# sourceMappingURL=gpuLayerEngine.d.ts.map