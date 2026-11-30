import type { GpuParticleTarget, HtmlLayer, MotionScene, RenderAssets, RenderAssetSource } from './types.js';
export declare function htmlLayerCacheKey(layer: HtmlLayer): string;
export declare function gpuParticleHtmlCacheKey(layerId: string, target: GpuParticleTarget): string;
/**
 * Rasterizes an inline HTML + CSS block at 2x HiDPI via SVG `<foreignObject>` into an
 * offscreen HTMLCanvasElement / ImageBitmap. Uses data-URI encoding with system fonts so
 * the canvas remains completely untainted for WebGPU & WebCodecs export.
 */
export declare function rasterizeHtmlLayer(layer: HtmlLayer, minDpr?: number): Promise<RenderAssetSource>;
/**
 * Pre-rasterizes every `type: 'html'` layer in a scene (including nested group/stack children)
 * into `assets.images` so playback and WebGPU/WebCodecs export run at full 120-180+ fps.
 * Pass `options.minDpr` (e.g. `2` for 1080p, `4` for 4K) to upgrade cached bitmaps in place.
 */
export declare function prepareSceneHtmlAssets(scene: MotionScene, assets?: RenderAssets, options?: {
    minDpr?: number;
}): Promise<RenderAssets>;
//# sourceMappingURL=htmlRaster.d.ts.map