/**
 * Native WebGPU 3D Instanced FieldLayer Sphere Engine for bebou-motion.
 *
 * Renders `FieldLayer` (`layout = "sphere"`, `sphereStyle = "ribbon" | "dots"`) natively
 * into the linear `rgba16float` HDR stage texture (with `rgba8unorm` fallback) as analytical
 * instanced SDF capsules & discs — ZERO low-res bitmap grids, ZERO Canvas 2D offscreen stalls.
 *
 * Features:
 *  - Pole-free screen-aligned hemisphere vertical-column ribbon geometry with continuous `rotY`
 *    longitudinal gliding (zero side-pole ear-loops) + smooth 3D harmonic & 1D audio-band motion
 *  - Clean pitch-black hollow center cavity (perceptually calibrated in linear HDR) + soft outer halo
 *  - Continuous per-particle optical Circle-of-Confusion bokeh (`depthBokeh` + `layer.blur` +
 *    camera `focusDistance` / `aperture` focal-plane DoF)
 *  - Physical Fresnel rim glow + HDR `emissive` boost feeding the Dual-Kawase bloom pyramid
 *  - Continuous 2-pass HDR `screen` blend (clamped SDR screen + additive HDR excess, zero flash pop)
 */
import type { CameraState, FieldLayer, Layer, MotionScene } from './types.js';
import { type StageTextureFormat } from './webgpu.js';
/**
 * Returns true if `layer` is a standalone top-level 3D `FieldLayer` sphere that should run natively
 * on the WebGPU instanced SDF sphere renderer.
 */
export declare function isGpuFieldLayer(layer: Layer): layer is FieldLayer;
export declare class GpuFieldEngine {
    private readonly device;
    private readonly shaderModule;
    private readonly bindGroupLayout;
    private readonly pipelineLayout;
    private readonly pipelines;
    private readonly slots;
    constructor(device: any);
    private getPipeline;
    private ensureSlot;
    private buildSphereInstances;
    encodeLayer(slotIdx: number, encoder: any, targetView: any, targetFormat: StageTextureFormat, hdrLinear: boolean, scene: MotionScene, layer: FieldLayer, tSec: number, cam: CameraState, srcW: number, srcH: number): void;
    dispose(): void;
}
//# sourceMappingURL=gpuFieldEngine.d.ts.map