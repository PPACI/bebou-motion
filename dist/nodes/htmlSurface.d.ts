import { Node3D, type Node3DOptions } from '../stage.js';
import type { HtmlLayer, RenderAssetSource } from '../types.js';
export type HtmlSurfaceRasterizer = (layer: HtmlLayer, dpr: number) => Promise<RenderAssetSource>;
export interface HtmlSurfaceOptions extends Node3DOptions {
    html: string | ((t: number) => string);
    css?: string | ((t: number) => string);
    /** Rasterization DPR clamped to [1, 4] (default 2) */
    dpr?: number;
    /** Maximum cached ImageBitmaps in the bounded LRU cache (default 16) */
    maxCacheEntries?: number;
    /** Optional custom rasterizer override (useful for headless tests) */
    rasterizer?: HtmlSurfaceRasterizer;
}
export interface EvaluatedHtmlSurface {
    html: string;
    css: string;
    hash: string;
}
/**
 * 3D HTML/CSS surface node powered by `rasterizeHtmlLayer` with deterministic FNV-1a dirty
 * hashing, a bounded 16-entry LRU `ImageBitmap` cache, and clean `dispose()`.
 */
export declare class HtmlSurface extends Node3D {
    readonly type = "htmlSurface";
    html: string | ((t: number) => string);
    css: string | ((t: number) => string);
    readonly maxCacheEntries: number;
    private readonly rasterizer;
    private readonly cache;
    private readonly inFlight;
    private lastReady;
    private disposed;
    constructor(opts: HtmlSurfaceOptions);
    /** Evaluates HTML + CSS at time `t` and returns a deterministic FNV-1a content hash. */
    evaluateHtml(t: number): EvaluatedHtmlSurface;
    private touchCache;
    private putCache;
    getDirtyHash(t: number): string | null;
    prepare(t: number): Promise<void>;
    getTextureSource(t: number): RenderAssetSource | null;
    dispose(): void;
}
//# sourceMappingURL=htmlSurface.d.ts.map