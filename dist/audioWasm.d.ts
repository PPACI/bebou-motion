import type { CompiledAudioScene } from './audioTimeline.js';
/**
 * Renders a compiled MotionScene audio timeline using the pure `#![no_std]` Rust WebAssembly
 * Audio Shader DSP backend (`audio-wasm`).
 */
export declare function renderAudioWasm(compiled: CompiledAudioScene): Promise<{
    left: Float32Array;
    right: Float32Array;
}>;
//# sourceMappingURL=audioWasm.d.ts.map