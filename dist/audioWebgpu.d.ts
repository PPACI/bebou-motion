import { type CompiledAudioScene } from './audioTimeline.js';
/**
 * Renders a compiled MotionScene audio timeline (or sample slice) on the GPU via a 2-pass WebGPU WGSL Compute Shader
 * (`@compute @workgroup_size(256)`). Returns `null` cleanly if WebGPU compute is unavailable.
 */
export declare function renderAudioWebGPU(compiled: CompiledAudioScene, slice?: {
    startSample: number;
    sampleCount: number;
}): Promise<{
    left: Float32Array;
    right: Float32Array;
} | null>;
//# sourceMappingURL=audioWebgpu.d.ts.map