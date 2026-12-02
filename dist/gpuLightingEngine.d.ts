/**
 * Pure WebGPU WGSL Analytical Lighting Shader for bebou-motion.
 *
 * Evaluates up to 32 continuous elliptical rotated Gaussian / super-Gaussian light lobes
 * per pixel at native output resolution (720p / 1080p / 4K) in linear rgba16float HDR space
 * (with clean fallback to rgba8unorm sRGB), supporting both C-infinity multi-harmonic and
 * 3-octave divergence-free Curl-FBM organic domain warping, optional directional optical
 * light-leak streaks, perceptual-parity SDR skirts, and unbounded linear HDR emissive peaks.
 * Zero low-resolution grids, zero bitmap upscaling, zero 8-bit banding.
 */
import type { CameraState, GradientLayer, Layer, MotionScene } from './types.js';
export declare const MAX_GPU_LIGHT_LOBES = 32;
/**
 * Returns true if `layer` is a full-frame analytical lighting gradient that can run natively
 * on the WebGPU analytical lighting shader with zero bitmap grids or Canvas 2D overhead.
 */
export declare function isAnalyticalGpuLightingLayer(layer: Layer, scene: MotionScene): layer is GradientLayer;
/**
 * Counts leading contiguous world layers that qualify for the WebGPU analytical lighting backdrop pass.
 */
export declare function countLeadingGpuLightingLayers(scene: MotionScene): number;
export declare class GpuLightingEngine {
    private readonly device;
    private readonly shaderModule;
    private readonly pipelines;
    private readonly uniformBuffer;
    private readonly bindGroups;
    private readonly data;
    constructor(device: any);
    private getPipeline;
    encodeBackdrop(encoder: any, targetView: any, scene: MotionScene, lightingEndIdx: number, tSec: number, cam: CameraState, bgColorHex: string, frameIndex: number, targetFormat?: 'rgba16float' | 'rgba8unorm', hdrLinear?: boolean): void;
    dispose(): void;
}
//# sourceMappingURL=gpuLightingEngine.d.ts.map