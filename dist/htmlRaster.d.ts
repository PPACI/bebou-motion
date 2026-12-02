import type { GpuParticleTarget, HtmlLayer, MotionScene, RenderAssets, RenderAssetSource } from './types.js';
/**
 * Loads `scene.fonts` into `document.fonts` (for Canvas 2D TextLayer) and returns an
 * inlined base64 `@font-face` CSS block (for sandboxed SVG `<foreignObject>` HtmlLayers).
 */
export declare function prepareSceneFonts(scene: MotionScene): Promise<string>;
export declare function htmlLayerCacheKey(layer: HtmlLayer): string;
export declare function gpuParticleHtmlCacheKey(layerId: string, target: GpuParticleTarget): string;
/**
 * Computes the optimal HiDPI rasterization DPR for an HtmlLayer from its peak timeline scale,
 * ancestor group scales, and peak camera zoom, clamped to `[2, 4]` and a `4096px` texture cap
 * unless `layer.dpr` is explicitly pinned.
 */
export declare function computeHtmlPeakDpr(scene: MotionScene, layer: HtmlLayer, ancestorPeakScale?: number, minDpr?: number): number;
/**
 * Rasterizes an inline HTML + CSS block at HiDPI via SVG `<foreignObject>` into an
 * offscreen HTMLCanvasElement / ImageBitmap. Uses data-URI encoding with system fonts so
 * the canvas remains completely untainted for WebGPU & WebCodecs export.
 */
export declare function rasterizeHtmlLayer(layer: HtmlLayer, minDpr?: number, extraCss?: string, defaultFontFamily?: string): Promise<RenderAssetSource>;
/**
 * Pre-rasterizes every `type: 'html'` layer in a scene (including nested group/stack children)
 * into `assets.images` so playback and WebGPU/WebCodecs export run at full 120-180+ fps.
 * Dynamically scales DPR up to 4x (capped at 4096px) for zoomed HTML layers unless `layer.dpr` is pinned.
 */
export declare function prepareSceneHtmlAssets(scene: MotionScene, assets?: RenderAssets, options?: {
    minDpr?: number;
}): Promise<RenderAssets>;
//# sourceMappingURL=htmlRaster.d.ts.map