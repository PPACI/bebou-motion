/**
 * v2 Stage hardware-accelerated MP4 exporter (`exportStageToMp4`).
 *
 * Renders any reactive `Stage` deterministically via `GpuStage3D` (`prepareFrame` + `render`),
 * forces deterministic mode on all `ParticleMorphField` nodes during export, and encodes
 * a faststart H.264 MP4 via WebCodecs + Mediabunny.
 */
import type { SoundtrackInput } from './exporter.js';
import { type StudioFloorOptions } from './gpuStage3d.js';
import type { Stage } from './stage.js';
import type { ToneMapMode } from './types.js';
export interface ExportStageToMp4Options {
    /** Output frame rate (default `stage.fps` or 60) */
    fps?: number;
    /** Start time in seconds (default 0) */
    from?: number;
    /** End time in seconds (default `stage.duration` or 5) */
    to?: number;
    /** Output resolution scale multiplier (default 1, clamped 0.5..4) */
    pixelScale?: number;
    /** Video bitrate preset (default 'high') */
    quality?: 'high' | 'very-high';
    /** Explicit bitrate in bits/sec (overrides `quality`) */
    bitrate?: number;
    /** External .mp3/.wav soundtrack to decode, slice to [from, to], and mux as AAC (pass `false` to disable stage soundtrack) */
    soundtrack?: SoundtrackInput | false;
    /** Prefer WebGPU hardware rendering when available (default true) */
    preferWebGPU?: boolean;
    /** Optional infinite studio floor config */
    floor?: boolean | StudioFloorOptions;
    /** Optional tone-mapping curve */
    toneMap?: ToneMapMode;
    /** Progress callback `(progress01, frameIndex, totalFrames)` */
    onProgress?: (progress: number, frameIndex: number, totalFrames: number) => void;
    /** Optional AbortSignal to cancel an in-flight export */
    signal?: AbortSignal;
}
export interface ExportStageToMp4Result {
    blob: Blob;
    bytes: number;
    frames: number;
    durationMs: number;
    usedWebGPU?: boolean;
    soundtrackMuxed?: boolean;
}
/**
 * Deterministically renders `stage` over `[from, to]` via `GpuStage3D` and encodes
 * a faststart H.264 MP4 via WebCodecs + Mediabunny `CanvasSource`.
 */
export declare function exportStageToMp4(stage: Stage, opts?: ExportStageToMp4Options): Promise<ExportStageToMp4Result>;
//# sourceMappingURL=stageExporter.d.ts.map