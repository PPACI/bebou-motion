import type { HtmlLayer, Layer, MotionScene, RenderAssets, RenderAssetSource } from './types.js';

const BASE_HTML_CSS = `
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: transparent; }
.bm-root {
  width: 100%;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  font-variant-numeric: tabular-nums;
  color: #18181B;
}
`;

export function htmlLayerCacheKey(layer: HtmlLayer): string {
  const dpr = layer.dpr ?? 2;
  return `__html__:${layer.id}:${layer.width}x${layer.height}@${dpr}:${layer.html.length}:${layer.css?.length ?? 0}`;
}

function collectHtmlLayers(layers: Layer[], out: HtmlLayer[] = []): HtmlLayer[] {
  for (const layer of layers) {
    if (layer.type === 'html') {
      out.push(layer);
    } else if (layer.type === 'group' || layer.type === 'stack') {
      collectHtmlLayers(layer.children, out);
    }
  }
  return out;
}

/**
 * Rasterizes an inline HTML + CSS block at 2x HiDPI via SVG `<foreignObject>` into an
 * offscreen HTMLCanvasElement / ImageBitmap. Uses data-URI encoding with system fonts so
 * the canvas remains completely untainted for WebGPU & WebCodecs export.
 */
export async function rasterizeHtmlLayer(
  layer: HtmlLayer,
  minDpr?: number
): Promise<RenderAssetSource> {
  const dpr = Math.min(4, Math.max(1, layer.dpr ?? 2, minDpr ?? 0));
  const w = Math.max(1, Math.round(layer.width));
  const h = Math.max(1, Math.round(layer.height));
  const css = `${BASE_HTML_CSS}\n${layer.css ?? ''}`.replaceAll(']]>', ']]]]><![CDATA[>');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * dpr}" height="${h * dpr}" viewBox="0 0 ${w} ${h}">
  <foreignObject x="0" y="0" width="${w}" height="${h}">
    <div xmlns="http://www.w3.org/1999/xhtml" class="bm-root">
      <style><![CDATA[${css}]]></style>
      ${layer.html}
    </div>
  </foreignObject>
</svg>`;

  const img = new Image();
  img.decoding = 'async';
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  // Blit once onto an offscreen canvas so repeated 60/120fps draws are zero-reparse GPU blits
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(canvas);
    } catch {
      return canvas;
    }
  }
  return canvas;
}

/**
 * Pre-rasterizes every `type: 'html'` layer in a scene (including nested group/stack children)
 * into `assets.images` so playback and WebGPU/WebCodecs export run at full 120-180+ fps.
 * Pass `options.minDpr` (e.g. `2` for 1080p, `4` for 4K) to upgrade cached bitmaps in place.
 */
export async function prepareSceneHtmlAssets(
  scene: MotionScene,
  assets?: RenderAssets,
  options?: { minDpr?: number }
): Promise<RenderAssets> {
  const resolved: RenderAssets = assets ?? { images: new Map() };
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return resolved;
  }

  const minDpr = options?.minDpr;
  const htmlLayers = collectHtmlLayers(scene.layers);
  const unique = new Map<string, HtmlLayer>();
  for (const l of htmlLayers) {
    const key = htmlLayerCacheKey(l);
    const targetDpr = Math.min(4, Math.max(1, l.dpr ?? 2, minDpr ?? 0));
    const minNeededW = Math.round(Math.max(1, Math.round(l.width)) * targetDpr) - 2;
    const existing = resolved.images.get(key);
    const existingW = existing && 'width' in existing ? existing.width : 0;
    if ((!existing || existingW < minNeededW) && !unique.has(key)) {
      unique.set(key, l);
    }
  }

  if (unique.size === 0) return resolved;

  const entries = [...unique.entries()];
  const bitmaps = await Promise.all(entries.map(([, l]) => rasterizeHtmlLayer(l, minDpr)));
  for (let i = 0; i < entries.length; i++) {
    const key = entries[i][0];
    const prev = resolved.images.get(key);
    resolved.images.set(key, bitmaps[i]);
    if (prev && typeof (prev as ImageBitmap).close === 'function') {
      try {
        (prev as ImageBitmap).close();
      } catch {
        // ignore if already closed
      }
    }
  }
  return resolved;
}
