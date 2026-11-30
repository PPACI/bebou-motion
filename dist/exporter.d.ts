import type { AudioEnginePreference, AudioShaderConfig, ExportMetrics, MotionScene, RenderAssets, ShaderConfig } from './types.js';
export interface ExportOptions {
    fps?: number;
    from?: number;
    to?: number;
    shutterAngle?: number;
    shader?: ShaderConfig;
    audio?: boolean | AudioShaderConfig;
    audioShader?: AudioShaderConfig;
    audioEngine?: AudioEnginePreference;
    separateAudioWav?: boolean;
    pixelScale?: number;
    quality?: 'high' | 'very-high';
    bitrate?: number;
    preferWebGPU?: boolean;
    assets?: RenderAssets;
    onProgress?: (progress: number, frameIndex: number, totalFrames: number) => void;
    signal?: AbortSignal;
}
export interface ExportResult {
    buffer: ArrayBuffer;
    blob: Blob;
    metrics: ExportMetrics;
    audioWav?: {
        buffer: ArrayBuffer;
        blob: Blob;
        bytes: number;
        sampleRate: number;
    };
}
export interface AudioExportOptions {
    audio?: boolean | AudioShaderConfig;
    shader?: ShaderConfig;
    audioEngine?: AudioEnginePreference;
    from?: number;
    to?: number;
}
export interface AudioExportResult {
    buffer: ArrayBuffer;
    blob: Blob;
    metrics: {
        sampleRate: number;
        channels: 2;
        durationSec: number;
        frames: number;
        bytes: number;
        backend: 'webgpu' | 'wasm';
        renderMs: number;
        eventCount: number;
        bedCount: number;
        peak: number;
        rms: number;
        enabled: boolean;
    };
}
/**
 * Synthesizes a standalone lossless 48 kHz 16-bit stereo WAV SFX track for a MotionScene
 * using the WebGPU Compute or Rust WASM Audio Shader Engine (zero pre-recorded assets).
 */
export declare function exportSceneAudioToWav(scene: MotionScene, options?: AudioExportOptions): Promise<AudioExportResult>;
/**
 * Exports a MotionScene to a faststart H.264 MP4 directly in the browser using
 * WebGPU motion blur + WebCodecs hardware encoding + Mediabunny MP4 muxing.
 */
export declare function exportSceneToMp4(scene: MotionScene, options?: ExportOptions): Promise<ExportResult>;
/**
 * Low-level helper to encode any deterministic Canvas frame generator directly to
 * hardware-accelerated H.264 MP4 via WebCodecs + Mediabunny (used by `capture` scripts).
 */
export declare function encodeCanvasSequence(canvas: HTMLCanvasElement, opts: {
    fps: number;
    totalFrames: number;
    drawFrame: (frameIndex: number) => void | Promise<void>;
    bitrate?: number;
}): Promise<{
    buffer: ArrayBuffer;
    blob: Blob;
}>;
export interface DecodedVideoClip {
    frames: Array<{
        t: number;
        bitmap: ImageBitmap;
    }>;
    duration: number;
    frameAt(timeSec: number): ImageBitmap | null;
    dispose(): void;
}
/**
 * Hardware-accelerated WebCodecs video decoder using Mediabunny `CanvasSink`.
 * Decodes every frame in exact presentation order (no flaky HTMLVideoElement seeking).
 */
export declare function decodeVideoClip(source: string | Blob, opts?: {
    maxFrames?: number;
    sampleStep?: number;
}): Promise<DecodedVideoClip>;
/**
 * Renders a GPU-composited contact sheet PNG across arbitrary timestamps in a fraction
 * of a second (no video encoding or FFmpeg required) — built for fast agent QA loops.
 */
export declare function renderContactSheetPng(scene: MotionScene, timestamps: number[], options?: {
    cols?: number;
    tileWidth?: number;
    shutterAngle?: number;
    shader?: ShaderConfig;
    preferWebGPU?: boolean;
    assets?: RenderAssets;
}): Promise<{
    blob: Blob;
    buffer: ArrayBuffer;
    width: number;
    height: number;
    usedWebGPU: boolean;
}>;
//# sourceMappingURL=exporter.d.ts.map