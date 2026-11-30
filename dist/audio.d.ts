import type { AudioEnginePreference, AudioShaderConfig, MotionScene, ShaderConfig } from './types.js';
export interface AudioRenderOptions {
    audio?: boolean | AudioShaderConfig;
    shader?: ShaderConfig;
    engine?: AudioEnginePreference;
    /** When true, emits pure zeroed silence unless audio is explicitly enabled in scene or options. */
    onlyWhenEnabled?: boolean;
    /** Optional start time in seconds to slice audio output from. */
    from?: number;
    /** Optional end time in seconds to slice audio output to. */
    to?: number;
}
export interface AudioRenderResult {
    left: Float32Array;
    right: Float32Array;
    sampleRate: number;
    durationSec: number;
    backend: 'webgpu' | 'wasm';
    renderMs: number;
    eventCount: number;
    bedCount: number;
    peak: number;
    rms: number;
    enabled: boolean;
}
/**
 * Synthesizes 100% procedural zero-asset stereo foley SFX for a MotionScene via
 * WebGPU WGSL Compute Shader (primary GPU engine) or compiled Rust WebAssembly DSP.
 */
export declare function renderSceneAudio(scene: MotionScene, options?: AudioRenderOptions): Promise<AudioRenderResult>;
/**
 * Lightweight Web Audio API playback controller for Motion Studio live preview,
 * keeping procedural GPU/WASM SFX locked to timeline play, pause, scrub, and loop.
 */
export declare class MotionAudioPlayer {
    private ctx;
    private gainNode;
    private sourceNode;
    private buffer;
    private lastResult;
    private volume;
    private playing;
    private startCtxTime;
    private startOffsetSec;
    private prepareSeq;
    private ensureContext;
    prepare(scene: MotionScene, opts?: AudioRenderOptions): Promise<AudioRenderResult>;
    getMetrics(): AudioRenderResult | null;
    getCurrentOffset(): number;
    private stopSource;
    private startBuffer;
    /** Synchronously creates and resumes AudioContext inside a user click gesture (Safari/Chrome autoplay safe). */
    unlock(): void;
    play(offsetSec?: number): void;
    pause(): void;
    seek(offsetSec: number): void;
    syncToTime(visualTimeSec: number, maxDriftSec?: number): void;
    setVolume(v: number): void;
    dispose(): void;
}
//# sourceMappingURL=audio.d.ts.map