import { rasterizeHtmlLayer } from '../htmlRaster.js';
import { clamp } from '../math.js';
import { Node3D } from '../stage.js';
function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}
function closeBitmapSafe(asset) {
    if (asset && typeof asset.close === 'function') {
        try {
            asset.close();
        }
        catch {
            // Ignore already-closed bitmaps
        }
    }
}
/**
 * 3D HTML/CSS surface node powered by `rasterizeHtmlLayer` with deterministic FNV-1a dirty
 * hashing, a bounded 16-entry LRU `ImageBitmap` cache, and clean `dispose()`.
 */
export class HtmlSurface extends Node3D {
    type = 'htmlSurface';
    html;
    css;
    maxCacheEntries;
    rasterizer;
    cache = new Map();
    inFlight = new Map();
    lastReady = null;
    disposed = false;
    constructor(opts) {
        const safeDpr = clamp(opts.dpr ?? 2, 1, 4);
        super({
            ...opts,
            width: opts.width ?? 640,
            height: opts.height ?? 360,
            castShadow: opts.castShadow ?? true,
            dpr: safeDpr,
        });
        this.html = opts.html;
        this.css = opts.css ?? '';
        this.maxCacheEntries = Math.max(1, Math.round(opts.maxCacheEntries ?? 16));
        this.rasterizer =
            opts.rasterizer ?? ((layer, dpr) => rasterizeHtmlLayer(layer, dpr));
    }
    /** Evaluates HTML + CSS at time `t` and returns a deterministic FNV-1a content hash. */
    evaluateHtml(t) {
        const html = typeof this.html === 'function' ? this.html(t) : this.html;
        const css = typeof this.css === 'function' ? this.css(t) : this.css;
        const w = Math.max(1, Math.round(this.width.at(t)));
        const h = Math.max(1, Math.round(this.height.at(t)));
        const dpr = clamp(this.dpr, 1, 4);
        const hash = `html:${w}x${h}@${dpr}:${fnv1a32(`${html}\0${css}`)}`;
        return { html, css, hash };
    }
    touchCache(hash) {
        const existing = this.cache.get(hash);
        if (existing !== undefined) {
            this.cache.delete(hash);
            this.cache.set(hash, existing);
        }
        return existing;
    }
    putCache(hash, asset) {
        if (this.disposed) {
            closeBitmapSafe(asset);
            return;
        }
        if (this.cache.has(hash)) {
            const prev = this.cache.get(hash);
            this.cache.delete(hash);
            if (prev !== asset)
                closeBitmapSafe(prev);
        }
        this.cache.set(hash, asset);
        this.lastReady = asset;
        while (this.cache.size > this.maxCacheEntries) {
            const oldestKey = this.cache.keys().next().value;
            if (oldestKey === undefined)
                break;
            const evicted = this.cache.get(oldestKey);
            this.cache.delete(oldestKey);
            if (evicted === this.lastReady) {
                this.lastReady = null;
            }
            closeBitmapSafe(evicted);
        }
    }
    getDirtyHash(t) {
        return this.evaluateHtml(t).hash;
    }
    async prepare(t) {
        if (this.disposed)
            return;
        const { html, css, hash } = this.evaluateHtml(t);
        const cached = this.touchCache(hash);
        if (cached) {
            this.lastReady = cached;
            return;
        }
        const existingJob = this.inFlight.get(hash);
        if (existingJob) {
            await existingJob;
            return;
        }
        const w = Math.max(1, Math.round(this.width.at(t)));
        const h = Math.max(1, Math.round(this.height.at(t)));
        const dpr = clamp(this.dpr, 1, 4);
        const layer = {
            id: this.id,
            type: 'html',
            html,
            css,
            width: w,
            height: h,
            dpr,
        };
        const job = (async () => {
            try {
                const asset = await this.rasterizer(layer, dpr);
                this.putCache(hash, asset);
            }
            finally {
                this.inFlight.delete(hash);
            }
        })();
        this.inFlight.set(hash, job);
        await job;
    }
    getTextureSource(t) {
        if (this.disposed)
            return null;
        const { hash } = this.evaluateHtml(t);
        const cached = this.touchCache(hash);
        if (cached) {
            this.lastReady = cached;
            return cached;
        }
        if (!this.inFlight.has(hash)) {
            void this.prepare(t).catch(() => { });
        }
        return this.lastReady;
    }
    dispose() {
        this.disposed = true;
        for (const asset of this.cache.values()) {
            closeBitmapSafe(asset);
        }
        this.cache.clear();
        this.inFlight.clear();
        this.lastReady = null;
    }
}
//# sourceMappingURL=htmlSurface.js.map