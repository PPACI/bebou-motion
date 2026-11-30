import type { CompiledAudioScene } from './audioTimeline.js';
/**
 * Renders a compiled MotionScene audio timeline (or sample slice) using the pure `#![no_std]`
 * Rust WebAssembly Audio Shader DSP backend (`audio-wasm`).
 */
export declare function renderAudioWasm(compiled: CompiledAudioScene, slice?: {
    startSample: number;
    sampleCount: number;
}): Promise<{
    left: Float32Array;
    right: Float32Array;
}>;
//# sourceMappingURL=audioWasm.d.ts.map