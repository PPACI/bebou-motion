/**
 * Framework-free `<video>` replacement embed runtime (`mountBebouStage`) for Bebou Motion v2.
 *
 * Mounts any reactive `Stage` scene onto a `<canvas>` or container `HTMLElement` with:
 *  - Automatic WebGPU -> Canvas 2D fallback via `GpuStage3D`
 *  - Real-time rAF playback with `IntersectionObserver` off-screen GPU pause
 *  - Normalized pointer & scroll bindings (forwarded to `stage.pointer`, `stage.scroll`, and `ParticleMorphField`)
 *  - Sub-15ms `hotSwap()` that preserves playhead `t`, `GpuStage3D`, `GPUDevice`, and `<canvas>`.
 */
import { type StudioFloorOptions } from './gpuStage3d.js';
import { Stage } from './stage.js';
import type { ToneMapMode } from './types.js';
export type BebouStageSceneFn = (stage: Stage) => Record<string, unknown> | void;
export interface MountBebouStageOptions {
    /** Logical stage width in pixels (default 1280) */
    width?: number;
    /** Logical stage height in pixels (default 720) */
    height?: number;
    /** Target frame rate for timeline evaluation (default 60) */
    fps?: number;
    /** Explicit loop/timeline duration in seconds (default: compiled stage duration or 8) */
    duration?: number;
    /** Initial stage background color (default '#F5F5F7') */
    background?: string;
    /** Start playback immediately after mounting (default true) */
    autoplay?: boolean;
    /** Loop playback at end of duration (default true) */
    loop?: boolean;
    /** Bind pointer & scroll events to `stage.pointer`, `stage.scroll`, and `ParticleMorphField` (default true) */
    interactive?: boolean;
    /** Pause rAF loop automatically when scrolled off-screen via `IntersectionObserver` (default true) */
    pauseWhenHidden?: boolean;
    /** Optional infinite analytical studio floor */
    floor?: boolean | StudioFloorOptions;
    /** Tone-mapping curve for WebGPU HDR output */
    toneMap?: ToneMapMode;
    /** Prefer WebGPU when available (default true; set false to force Canvas 2D fallback) */
    preferWebGPU?: boolean;
    /** Fired once the initial frame is ready and rendered */
    onReady?: (handles: Record<string, unknown>, controller: BebouStageController) => void;
    /** Fired after each rendered frame */
    onFrame?: (info: {
        timeSec: number;
        fps: number;
        usedWebGPU: boolean;
    }) => void;
    /** Fired when a runtime or render error occurs */
    onError?: (err: Error) => void;
    /** Optional abort signal to cancel async mounting cleanly without leaking GPU resources */
    signal?: AbortSignal;
}
export interface HotSwapOptions extends Partial<MountBebouStageOptions> {
    /** Optional hook run on the newly built Stage before the immediate hot-swap render (e.g. Look override). */
    beforeRender?: (stage: Stage) => void;
}
export interface HotSwapResult {
    ok: boolean;
    error?: string;
    handles: Record<string, unknown>;
    swapMs: number;
}
export interface BebouStageController {
    readonly canvas: HTMLCanvasElement;
    readonly stage: Stage;
    readonly handles: Record<string, unknown>;
    readonly usedWebGPU: boolean;
    play(): void;
    pause(): void;
    isPlaying(): boolean;
    seek(t: number): void;
    /** Renders the current frame immediately and runs a settle loop if any live springs are active while paused. */
    renderNow(): void;
    getTime(): number;
    getDuration(): number;
    hotSwap(nextSceneFn: BebouStageSceneFn, nextOpts?: HotSwapOptions): HotSwapResult;
    dispose(): void;
}
/**
 * Mounts a reactive Bebou Motion v2 scene onto a `<canvas>` or container `HTMLElement`.
 */
export declare function mountBebouStage(target: HTMLElement | HTMLCanvasElement, sceneFn: BebouStageSceneFn, opts?: MountBebouStageOptions): Promise<BebouStageController>;
//# sourceMappingURL=embed.d.ts.map