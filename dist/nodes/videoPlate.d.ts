import { Node3D, type Node3DOptions } from '../stage.js';
import type { RenderAssetSource } from '../types.js';
export interface VideoFrameProvider {
    width: number;
    height: number;
    duration: number;
    frameAt(t: number): RenderAssetSource | null;
}
export type VideoPlateSource = HTMLVideoElement | ImageBitmap | VideoFrameProvider | ((t: number) => RenderAssetSource | null);
export interface VideoPlateOptions extends Node3DOptions {
    source: VideoPlateSource;
    /** Start offset inside the media source in seconds (default 0) */
    trimStart?: number;
    /** Media playback speed multiplier (default 1) */
    playbackRate?: number;
    /** Loop media when duration is known (default true) */
    loop?: boolean;
    /** Corner radius in logical pixels (default 16; set 0 with borderWidth 0 for zero-copy GPU upload) */
    radius?: number;
    /** Border stroke color when borderWidth > 0 */
    borderColor?: string;
    /** Border width in logical pixels (default 0) */
    borderWidth?: number;
}
/**
 * 3D video/media plate supporting zero-copy GPU upload (`HTMLVideoElement`/`ImageBitmap`
 * when `radius === 0 && borderWidth === 0`), deterministic `trimStart`/`playbackRate`/`loop`,
 * and async `seeked` preparation for offline export.
 */
export declare class VideoPlate extends Node3D {
    readonly type = "videoPlate";
    source: VideoPlateSource;
    trimStart: number;
    playbackRate: number;
    loop: boolean;
    radius: number;
    borderColor: string;
    borderWidth: number;
    constructor(opts: VideoPlateOptions);
    private getSourceDuration;
    /** Computes mapped media timestamp for scene time `t` with trim, playbackRate, and looping. */
    getMediaTime(t: number): number;
    private resolveFrame;
    getDirtyHash(_t: number): string | null;
    getTextureSource(t: number): RenderAssetSource | null;
    prepare(t: number): Promise<void>;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=videoPlate.d.ts.map