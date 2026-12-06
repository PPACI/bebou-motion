/**
 * First-class 150k GPU Particle & Voxel Morph Transitions (`ParticleMorphField`) for Bebou Motion v2.
 *
 * Provides:
 *  - Deterministic Sobel-weighted surface sampling (`sampleNodeParticles`) with headless geometric fallback
 *  - Pure deterministic `ParticleMorphField` (`0.000` RMSE seek parity, zero-velocity boundary lock)
 *  - Zero-pop opacity crossfade choreography (`createMorphAction`)
 *  - Single-draw-call WebGPU instanced analytical SDF shader (`PARTICLE_MORPH_WGSL`) for up to 150k particles
 *  - Deterministic Canvas 2D fallback (`renderSurface`) capped at 4,000 particles.
 */
import { GPU_PARTICLE_TARGET_FLOATS, hash01, sampleImageDataImportance, } from '../gpuParticlesSampler.js';
import { clamp, lerp, mulberry32 } from '../math.js';
import { createDeferredAction } from '../reactive.js';
import { mat4TransformPoint, Node3D, registerMorphActionFactory, } from '../stage.js';
import { parseHexRgb01, srgbChannelToLinear } from '../webgpu.js';
export const PARTICLE_MORPH_MIN_COUNT = 1_000;
export const PARTICLE_MORPH_MAX_COUNT = 150_000;
export const PARTICLE_MORPH_DEFAULT_COUNT = 120_000;
/** 16 floats = 64 bytes per GPU particle instance (`srcPos`, `dstPos`, `colorSeed`, `misc`). */
export const PARTICLE_MORPH_INSTANCE_FLOATS = 16;
export const PARTICLE_MORPH_INSTANCE_BYTES = PARTICLE_MORPH_INSTANCE_FLOATS * 4;
/** 32 floats = 128 bytes O(1) per-frame uniform payload (`vp` + 4x `vec4<f32>`). */
export const PARTICLE_MORPH_UNIFORM_FLOATS = 32;
export const PARTICLE_MORPH_UNIFORM_BYTES = PARTICLE_MORPH_UNIFORM_FLOATS * 4;
export const MORPH_STYLE_INDEX = {
    vortex: 0,
    shatter: 1,
    swirl: 2,
    pixelDust: 3,
    silkWave: 4,
    crystalShards: 5,
    magneticGrid: 6,
    orbitalBloom: 7,
    glassNeon: 8,
    neonFilaments: 9,
};
export const MORPH_SHAPE_INDEX = {
    spark: 0,
    dot: 1,
    square: 2,
    tri: 3,
    ring: 4,
};
export const MORPH_INTERACTIVE_MODE_INDEX = {
    repel: 0,
    vortex: 1,
    attract: 2,
};
const CANVAS2D_FALLBACK_MAX_PARTICLES = 4_000;
const TAU = Math.PI * 2;
let morphFieldSeq = 0;
export function smoothstep(edge0, edge1, x) {
    const span = edge1 - edge0;
    if (Math.abs(span) < 1e-8)
        return x >= edge1 ? 1 : 0;
    const t = clamp((x - edge0) / span, 0, 1);
    return t * t * (3 - 2 * t);
}
/** Zero-pop crossfade: source fades out smoothly over p in [0.00, 0.16]. */
export function sourceFadeOut(p) {
    return 1 - smoothstep(0.0, 0.16, clamp(p, 0, 1));
}
/** Zero-pop crossfade: target fades in smoothly over p in [0.84, 1.00]. */
export function targetFadeIn(p) {
    return smoothstep(0.84, 1.0, clamp(p, 0, 1));
}
/** Zero-pop crossfade: particle cloud ramps in over [0.00, 0.08] and out over [0.92, 1.00]. */
export function particleAlpha(p) {
    const c = clamp(p, 0, 1);
    return smoothstep(0.0, 0.08, c) * (1 - smoothstep(0.92, 1.0, c));
}
export function clampParticleCount(count) {
    if (count === undefined || !Number.isFinite(count)) {
        return PARTICLE_MORPH_DEFAULT_COUNT;
    }
    return clamp(Math.round(count), PARTICLE_MORPH_MIN_COUNT, PARTICLE_MORPH_MAX_COUNT);
}
function quinticEase(p) {
    const c = clamp(p, 0, 1);
    return c * c * c * (c * (6 * c - 15) + 10);
}
/**
 * Pure deterministic Sobel-weighted surface sampler for any `Node3D`.
 *
 * Returns a packed `Float32Array` of `count * 8` floats matching `sampleImageDataImportance`:
 * `[localX, localY, edgeWeight, 1.0, r, g, b, a]` in `+Y`-up local node coordinates
 * spanning `[-w/2..+w/2, -h/2..+h/2]`.
 *
 * Uses an offscreen canvas (up to 512px) + 3x3 Sobel CDF importance sampling in browser
 * environments, and a deterministic edge-boosted geometric fallback in headless Node.
 */
export function sampleNodeParticles(node, count, t, seed, contourOnly = false) {
    const safeCount = Math.max(1, Math.floor(count));
    const w = Math.max(1, node.width.at(t) || node.width.initial || 320);
    const h = Math.max(1, node.height.at(t) || node.height.initial || 200);
    const uSeed = seed >>> 0;
    if (typeof document !== 'undefined' &&
        (typeof node.renderSurface === 'function' || typeof node.getTextureSource === 'function')) {
        try {
            const maxDim = 512;
            const scale = Math.min(1, maxDim / Math.max(w, h));
            const cw = Math.max(16, Math.round(w * scale));
            const ch = Math.max(16, Math.round(h * scale));
            const canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                let drew = false;
                if (typeof node.getTextureSource === 'function') {
                    const texSrc = node.getTextureSource(t);
                    if (texSrc) {
                        ctx.drawImage(texSrc, 0, 0, cw, ch);
                        drew = true;
                    }
                }
                if (!drew && typeof node.renderSurface === 'function') {
                    ctx.save();
                    ctx.scale(cw / w, ch / h);
                    node.renderSurface(ctx, w, h, t);
                    ctx.restore();
                    drew = true;
                }
                if (drew) {
                    const imgData = ctx.getImageData(0, 0, cw, ch);
                    const sampled = sampleImageDataImportance(imgData.data, cw, ch, safeCount, {
                        seed: uSeed,
                        targetX: -w * 0.5,
                        targetY: h * 0.5,
                        targetW: w,
                        targetH: -h,
                        edgeWeight: contourOnly ? 14.0 : 3.5,
                        baseWeight: contourOnly ? 0.02 : 0.35,
                        sampleThreshold: contourOnly ? 0.16 : 0.04,
                        keepBackground: false,
                        stripBackground: true,
                        sortCoherent: true,
                    });
                    if (sampled) {
                        return sampled;
                    }
                }
            }
        }
        catch {
            // Fall through cleanly to deterministic geometric sampler
        }
    }
    return sampleNodeGeometryFallback(w, h, safeCount, uSeed);
}
/**
 * Deterministic edge-boosted geometric fallback over `[-w/2..+w/2, -h/2..+h/2]`
 * using `mulberry32(seed)` so headless unit tests and non-DOM runs are 100% deterministic.
 */
function sampleNodeGeometryFallback(w, h, count, seed) {
    const out = new Float32Array(count * GPU_PARTICLE_TARGET_FLOATS);
    const rng = mulberry32(seed >>> 0);
    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const edgeRatio = 0.35;
    for (let i = 0; i < count; i++) {
        const u0 = rng();
        const u1 = rng();
        const u2 = rng();
        let lx;
        let ly;
        let edge;
        if (u0 < edgeRatio) {
            // Concentrate 35% of particles near the perimeter for crisp silhouette readability
            const side = Math.floor(u1 * 4) & 3;
            const along = (u2 - 0.5) * 2;
            const inset = (rng() - 0.5) * 0.04;
            if (side === 0) {
                lx = along * halfW;
                ly = halfH * (1 - Math.abs(inset));
            }
            else if (side === 1) {
                lx = along * halfW;
                ly = -halfH * (1 - Math.abs(inset));
            }
            else if (side === 2) {
                lx = -halfW * (1 - Math.abs(inset));
                ly = along * halfH;
            }
            else {
                lx = halfW * (1 - Math.abs(inset));
                ly = along * halfH;
            }
            edge = 0.85 + 0.15 * rng();
        }
        else {
            lx = (u1 - 0.5) * w;
            ly = (u2 - 0.5) * h;
            const nx = Math.abs(lx) / Math.max(halfW, 1e-4);
            const ny = Math.abs(ly) / Math.max(halfH, 1e-4);
            edge = clamp(Math.max(nx, ny) * 0.5, 0, 1);
        }
        const base = i * GPU_PARTICLE_TARGET_FLOATS;
        // Neutral crisp white-silver fallback tinted slightly by position
        const grad = clamp((lx / Math.max(w, 1) + 0.5) * 0.5 + (ly / Math.max(h, 1) + 0.5) * 0.5, 0, 1);
        out[base] = lx;
        out[base + 1] = ly;
        out[base + 2] = edge;
        out[base + 3] = 1.0;
        out[base + 4] = lerp(0.86, 0.98, grad);
        out[base + 5] = lerp(0.89, 0.98, grad);
        out[base + 6] = lerp(0.95, 1.0, grad);
        out[base + 7] = 1.0;
    }
    return out;
}
function evaluateMorphPosition3D(sx, sy, sz, dx, dy, dz, rank, rand, pRaw, style) {
    const p = clamp(pRaw, 0, 1);
    if (p <= 0)
        return [sx, sy, sz];
    if (p >= 1)
        return [dx, dy, dz];
    const e = quinticEase(p);
    const sinP = Math.sin(Math.PI * p);
    // sin^2(pi * p) has zero value and zero derivative at both p = 0 and p = 1
    const env = sinP * sinP;
    if (style === 'glassNeon') {
        // Element-to-element magnetic glass-neon streams reacting to a sweeping 3D energy vortex core
        const xNorm = clamp((sx + 520) / 1040, 0, 1);
        const staggerSpan = 0.34;
        const pLocal = clamp((p - xNorm * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const coreX = Math.sin((p - 0.5) * Math.PI * 1.4) * 320;
        const coreY = Math.cos(p * Math.PI * 2.0) * 110;
        const rx = bx0 - coreX;
        const ry = by0 - coreY;
        const dist = Math.hypot(rx, ry) + 1e-4;
        const influence = Math.exp(-(dist * dist) / (240 * 240)) * envLocal;
        const swirlX = (-ry / dist) * 145 * influence + (rx / dist) * 75 * influence;
        const swirlY = (rx / dist) * 145 * influence + (ry / dist) * 75 * influence;
        const ribbonZ = (Math.sin(sy * 0.012 + pLocal * Math.PI * 2.5) * 95 + 140 * influence) * envLocal;
        return [bx0 + swirlX, by0 + swirlY, bz0 + ribbonZ];
    }
    if (style === 'neonFilaments') {
        // High-velocity element-to-element glass-neon light filaments weaving cleanly across 3D space
        const bandNorm = clamp((sy + 320) / 640, 0, 1);
        const staggerSpan = 0.38;
        const pLocal = clamp((p - (1 - bandNorm) * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const arcY = Math.sin(sx * 0.008 + pLocal * Math.PI * 2.0) * 72 * envLocal;
        const arcX = Math.cos(sy * 0.01 - pLocal * Math.PI * 1.6) * 44 * envLocal;
        const arcZ = (110 + 95 * Math.cos(sx * 0.006 - sy * 0.006)) * envLocal;
        return [bx0 + arcX, by0 + arcY, bz0 + arcZ];
    }
    if (style === 'silkWave') {
        // Coherent left-to-right laminar silk ribbon wave (Apple / Refik Anadol aesthetic)
        const xNorm = clamp((sx + 520) / 1040, 0, 1);
        const staggerSpan = 0.44;
        const pLocal = clamp((p - xNorm * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const ribbonPhase = sy * 0.011 + pLocal * Math.PI * 2.2;
        const flowY = Math.sin(ribbonPhase) * (46 + 18 * rand) * envLocal;
        const flowX = Math.cos(sy * 0.008 - pLocal * Math.PI * 1.5) * 28 * envLocal;
        const crestZ = (90 + 75 * Math.sin(sx * 0.008 + sy * 0.006)) * envLocal;
        return [bx0 + flowX, by0 + flowY, bz0 + crestZ];
    }
    if (style === 'crystalShards') {
        // Spatial Voronoi-like faceted glass shards tumbling coherently in 3D
        const cellX = Math.floor((sx + 1000) / 92);
        const cellY = Math.floor((sy + 1000) / 92);
        const cid = ((cellX * 73856093) ^ (cellY * 19349663)) >>> 0;
        const h0 = hash01(0x51a7d101, cid);
        const h1 = hash01(0x51a7d202, cid);
        const h2 = hash01(0x51a7d303, cid);
        const staggerSpan = 0.32;
        const pLocal = clamp((p - h0 * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const ang = h1 * TAU;
        const dist = (65 + 150 * h2) * envLocal;
        const localCx = cellX * 92 - 1000 + 46;
        const localCy = cellY * 92 - 1000 + 46;
        const spin = (h2 - 0.5) * 1.6 * envLocal;
        const relX = sx - localCx;
        const relY = sy - localCy;
        const rotDx = (relX * Math.cos(spin) - relY * Math.sin(spin) - relX) * envLocal;
        const rotDy = (relX * Math.sin(spin) + relY * Math.cos(spin) - relY) * envLocal;
        return [
            bx0 + Math.cos(ang) * dist + rotDx,
            by0 + Math.sin(ang) * dist + rotDy,
            bz0 + (40 + 185 * (h0 - 0.35)) * envLocal,
        ];
    }
    if (style === 'magneticGrid') {
        // Swiss precision kinetic matrix: crisp 20px architectural grid with diagonal Z ripple
        const diagNorm = clamp((sx * 0.72 - sy * 0.48 + 520) / 1040, 0, 1);
        const staggerSpan = 0.42;
        const pLocal = clamp((p - diagNorm * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const grid = 22;
        const gx = Math.round(bx0 / grid) * grid;
        const gy = Math.round(by0 / grid) * grid;
        const snap = Math.min(1, envLocal * 1.45);
        const liftZ = (115 + 32 * Math.sin(gx * 0.025 + gy * 0.025)) * envLocal;
        return [lerp(bx0, gx, snap), lerp(by0, gy, snap), bz0 + liftZ];
    }
    if (style === 'orbitalBloom') {
        // Minimalist radial peel into a sleek 3D elliptical Saturn-like luminous arc
        const rNorm = clamp(Math.hypot(sx, sy) / 420, 0, 1);
        const staggerSpan = 0.36;
        const pLocal = clamp((p - rNorm * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx0 = lerp(sx, dx, eLocal);
        const by0 = lerp(sy, dy, eLocal);
        const bz0 = lerp(sz, dz, eLocal);
        const baseAng = Math.atan2(sy, sx);
        const sweepAng = baseAng + eLocal * Math.PI * 1.35;
        const ringR = lerp(Math.hypot(sx, sy), 340 + 70 * (rand - 0.5), envLocal);
        const arcX = Math.cos(sweepAng) * ringR;
        const arcY = Math.sin(sweepAng) * ringR * 0.36;
        const arcZ = Math.sin(sweepAng) * ringR * 0.55;
        return [lerp(bx0, arcX, envLocal * 0.78), lerp(by0, arcY, envLocal * 0.78), bz0 + arcZ * envLocal];
    }
    if (style === 'pixelDust') {
        const staggerSpan = 0.35;
        const pLocal = clamp((p - rank * staggerSpan) / (1 - staggerSpan), 0, 1);
        const eLocal = quinticEase(pLocal);
        const sLocal = Math.sin(Math.PI * pLocal);
        const envLocal = sLocal * sLocal;
        const bx = lerp(sx, dx, eLocal);
        const by = lerp(sy, dy, eLocal);
        const bz = lerp(sz, dz, eLocal);
        const grid = 16;
        const qx = Math.round(bx / grid) * grid - bx;
        const qy = Math.round(by / grid) * grid - by;
        const liftZ = (35 + 110 * rand) * envLocal;
        return [
            bx + qx * envLocal * 0.85,
            by + qy * envLocal * 0.85 + 24 * envLocal * (rand - 0.5),
            bz + liftZ,
        ];
    }
    const bx = lerp(sx, dx, e);
    const by = lerp(sy, dy, e);
    const bz = lerp(sz, dz, e);
    if (style === 'vortex') {
        const phi = rand * TAU + rank * 4.0;
        const ang = phi + e * Math.PI * 2.5;
        const radius = (40 + 180 * (0.35 + 0.65 * rand)) * env;
        return [
            bx + Math.cos(ang) * radius,
            by + Math.sin(ang) * radius,
            bz + Math.sin(ang * 1.5 + rank * TAU) * radius * 0.65,
        ];
    }
    if (style === 'shatter') {
        const az = rand * TAU + rank * 12.56637;
        const el = (hash01(0x9e3779b9, Math.floor(rank * 1_000_000)) - 0.5) * Math.PI;
        const cosEl = Math.cos(el);
        const dirX = Math.cos(az) * cosEl;
        const dirY = Math.sin(az) * cosEl;
        const dirZ = Math.sin(el);
        // Early-peaking ballistic curve with zero value & zero velocity at p=0 and p=1
        const blast = (70 + 220 * (0.25 + 0.75 * rand)) * env * (1.25 - 0.5 * p);
        const springPull = clamp(e + 0.06 * Math.sin(p * Math.PI * 3.0) * env, 0, 1);
        return [
            lerp(sx, dx, springPull) + dirX * blast,
            lerp(sy, dy, springPull) + dirY * blast,
            lerp(sz, dz, springPull) + dirZ * blast * 1.15,
        ];
    }
    // 'swirl': 2D curl-harmonic wave + gentle Z undulation
    const freq = 0.0045;
    const phase = p * TAU + rank * TAU;
    const amp = (95 + 85 * rand) * env;
    const curlX = Math.sin(by * freq + phase) * amp;
    const curlY = -Math.cos(bx * freq + phase * 0.85) * amp;
    const curlZ = Math.sin((bx + by) * freq * 0.7 + phase) * (60 + 50 * rand) * env;
    return [bx + curlX, by + curlY, bz + curlZ];
}
/**
 * WebGPU Instanced Analytical SDF Shader (`PARTICLE_MORPH_WGSL`).
 *
 * Renders up to 150,000 3D morphing particles in a single instanced draw call directly into
 * the Linear `rgba16float` HDR stage using an O(1) 128-byte per-frame uniform buffer.
 */
export const PARTICLE_MORPH_WGSL = /* wgsl */ `
struct MorphUniforms {
  vp: mat4x4<f32>,
  // u0: (progress, particleAlpha, styleIndex, shapeIndex)
  u0: vec4<f32>,
  // u1: (viewportW, viewportH, pointScale, emissiveGain)
  u1: vec4<f32>,
  // u2: (pointerX, pointerY, pointerRadius, pointerStrength)
  u2: vec4<f32>,
  // u3: (pointerMode, deterministic, seed, timeSec)
  u3: vec4<f32>,
};

struct MorphParticle {
  // xyz = world source position at startTime, w = normalized rank [0..1]
  srcPos: vec4<f32>,
  // xyz = world target position at endTime, w = base size in px
  dstPos: vec4<f32>,
  // rgb = source linear RGB, a = deterministic rand01 [0..1]
  colorSeed: vec4<f32>,
  // rgb = target linear RGB, w = Sobel edge weight [0..1]
  misc: vec4<f32>,
};

@group(0) @binding(0) var<uniform> u: MorphUniforms;
@group(0) @binding(1) var<storage, read> particles: array<MorphParticle>;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) localUv: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) shapeAndStretch: vec2<f32>,
};

const PI_F: f32 = 3.14159265359;
const TAU_F: f32 = 6.28318530718;

fn quinticEase(p: f32) -> f32 {
  let c = clamp(p, 0.0, 1.0);
  return c * c * c * (c * (6.0 * c - 15.0) + 10.0);
}

fn hash01_u(n: u32) -> f32 {
  var x = n ^ 0x9e3779b9u;
  x = x ^ (x >> 16u);
  x = x * 0x7feb352du;
  x = x ^ (x >> 15u);
  x = x * 0x846ca68bu;
  x = x ^ (x >> 16u);
  return f32(x) / 4294967296.0;
}

fn evalMorphWorldPos(pt: MorphParticle, pRaw: f32, styleIdx: u32) -> vec3<f32> {
  let p = clamp(pRaw, 0.0, 1.0);
  let src = pt.srcPos.xyz;
  let dst = pt.dstPos.xyz;
  if (p <= 0.0) { return src; }
  if (p >= 1.0) { return dst; }

  let rank = pt.srcPos.w;
  let rand = pt.colorSeed.w;
  let e = quinticEase(p);
  let sinP = sin(PI_F * p);
  let env = sinP * sinP;

  if (styleIdx == 8u) {
    // glassNeon: element-to-element magnetic glass-neon streams reacting to a sweeping 3D energy core
    let xNorm = clamp((src.x + 520.0) / 1040.0, 0.0, 1.0);
    let staggerSpan = 0.34;
    let pLocal = clamp((p - xNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let coreX = sin((p - 0.5) * PI_F * 1.4) * 320.0;
    let coreY = cos(p * PI_F * 2.0) * 110.0;
    let rel = base.xy - vec2<f32>(coreX, coreY);
    let dist = length(rel) + 1e-4;
    let influence = exp(-(dist * dist) / (240.0 * 240.0)) * envLocal;
    let tang = vec2<f32>(-rel.y / dist, rel.x / dist);
    let rad = rel / dist;
    let disp = (tang * 145.0 + rad * 75.0) * influence;
    let ribbonZ = (sin(src.y * 0.012 + pLocal * PI_F * 2.5) * 95.0 + 140.0 * influence) * envLocal;
    return vec3<f32>(base.x + disp.x, base.y + disp.y, base.z + ribbonZ);
  }

  if (styleIdx == 9u) {
    // neonFilaments: razor-sharp element-to-element light-emissive glass-neon weaving
    let bandNorm = clamp((src.y + 320.0) / 640.0, 0.0, 1.0);
    let staggerSpan = 0.38;
    let pLocal = clamp((p - (1.0 - bandNorm) * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let arcY = sin(src.x * 0.008 + pLocal * PI_F * 2.0) * 72.0 * envLocal;
    let arcX = cos(src.y * 0.010 - pLocal * PI_F * 1.6) * 44.0 * envLocal;
    let arcZ = (110.0 + 95.0 * cos(src.x * 0.006 - src.y * 0.006)) * envLocal;
    return vec3<f32>(base.x + arcX, base.y + arcY, base.z + arcZ);
  }

  if (styleIdx == 4u) {
    // silkWave: coherent left-to-right laminar fluid-silk ribbon wave
    let xNorm = clamp((src.x + 520.0) / 1040.0, 0.0, 1.0);
    let staggerSpan = 0.44;
    let pLocal = clamp((p - xNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let ribbonPhase = src.y * 0.011 + pLocal * PI_F * 2.2;
    let flowY = sin(ribbonPhase) * (46.0 + 18.0 * rand) * envLocal;
    let flowX = cos(src.y * 0.008 - pLocal * PI_F * 1.5) * 28.0 * envLocal;
    let crestZ = (90.0 + 75.0 * sin(src.x * 0.008 + src.y * 0.006)) * envLocal;
    return vec3<f32>(base.x + flowX, base.y + flowY, base.z + crestZ);
  }

  if (styleIdx == 5u) {
    // crystalShards: coherent 3D Voronoi-like faceted glass chunks tumbling in space
    let cellX = i32(floor((src.x + 1000.0) / 92.0));
    let cellY = i32(floor((src.y + 1000.0) / 92.0));
    let cid = u32((cellX * 73856093) ^ (cellY * 19349663));
    let h0 = hash01_u(cid ^ 0x51a7d101u);
    let h1 = hash01_u(cid ^ 0x51a7d202u);
    let h2 = hash01_u(cid ^ 0x51a7d303u);
    let staggerSpan = 0.32;
    let pLocal = clamp((p - h0 * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let ang = h1 * TAU_F;
    let dist = (65.0 + 150.0 * h2) * envLocal;
    let localCx = f32(cellX) * 92.0 - 1000.0 + 46.0;
    let localCy = f32(cellY) * 92.0 - 1000.0 + 46.0;
    let spin = (h2 - 0.5) * 1.6 * envLocal;
    let cs = cos(spin);
    let sn = sin(spin);
    let relX = src.x - localCx;
    let relY = src.y - localCy;
    let rotDx = (relX * cs - relY * sn - relX) * envLocal;
    let rotDy = (relX * sn + relY * cs - relY) * envLocal;
    return vec3<f32>(
      base.x + cos(ang) * dist + rotDx,
      base.y + sin(ang) * dist + rotDy,
      base.z + (40.0 + 185.0 * (h0 - 0.35)) * envLocal
    );
  }

  if (styleIdx == 6u) {
    // magneticGrid: Swiss architectural 22px 3D matrix with diagonal Z wave
    let diagNorm = clamp((src.x * 0.72 - src.y * 0.48 + 520.0) / 1040.0, 0.0, 1.0);
    let staggerSpan = 0.42;
    let pLocal = clamp((p - diagNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let grid = 22.0;
    let gx = round(base.x / grid) * grid;
    let gy = round(base.y / grid) * grid;
    let snap = min(1.0, envLocal * 1.45);
    let liftZ = (115.0 + 32.0 * sin(gx * 0.025 + gy * 0.025)) * envLocal;
    return vec3<f32>(mix(base.x, gx, snap), mix(base.y, gy, snap), base.z + liftZ);
  }

  if (styleIdx == 7u) {
    // orbitalBloom: minimalist radial peel into sleek 3D elliptical light arc
    let rNorm = clamp(length(src.xy) / 420.0, 0.0, 1.0);
    let staggerSpan = 0.36;
    let pLocal = clamp((p - rNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let baseAng = atan2(src.y, src.x);
    let sweepAng = baseAng + eLocal * PI_F * 1.35;
    let ringR = mix(length(src.xy), 340.0 + 70.0 * (rand - 0.5), envLocal);
    let arcX = cos(sweepAng) * ringR;
    let arcY = sin(sweepAng) * ringR * 0.36;
    let arcZ = sin(sweepAng) * ringR * 0.55;
    return vec3<f32>(
      mix(base.x, arcX, envLocal * 0.78),
      mix(base.y, arcY, envLocal * 0.78),
      base.z + arcZ * envLocal
    );
  }

  if (styleIdx == 3u) {
    // pixelDust: quantized grid lift + staggered wave by particle rank
    let staggerSpan = 0.35;
    let pLocal = clamp((p - rank * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);
    let eLocal = quinticEase(pLocal);
    let sLocal = sin(PI_F * pLocal);
    let envLocal = sLocal * sLocal;
    let base = mix(src, dst, eLocal);
    let grid = 16.0;
    let qx = round(base.x / grid) * grid - base.x;
    let qy = round(base.y / grid) * grid - base.y;
    let liftZ = (35.0 + 110.0 * rand) * envLocal;
    return vec3<f32>(
      base.x + qx * envLocal * 0.85,
      base.y + qy * envLocal * 0.85 + 24.0 * envLocal * (rand - 0.5),
      base.z + liftZ
    );
  }

  let base = mix(src, dst, e);

  if (styleIdx == 0u) {
    // vortex: tangential helical orbit + radial expansion peak at p = 0.5
    let phi = rand * TAU_F + rank * 4.0;
    let ang = phi + e * PI_F * 2.5;
    let radius = (40.0 + 180.0 * (0.35 + 0.65 * rand)) * env;
    return base + vec3<f32>(
      cos(ang) * radius,
      sin(ang) * radius,
      sin(ang * 1.5 + rank * TAU_F) * radius * 0.65
    );
  }

  if (styleIdx == 1u) {
    // shatter: ballistic radial explosion + Z scatter + spring pull
    let az = rand * TAU_F + rank * 12.56637;
    let el = (hash01_u(u32(rank * 1000000.0)) - 0.5) * PI_F;
    let cosEl = cos(el);
    let dir = vec3<f32>(cos(az) * cosEl, sin(az) * cosEl, sin(el));
    let blast = (70.0 + 220.0 * (0.25 + 0.75 * rand)) * env * (1.25 - 0.5 * p);
    let springPull = clamp(e + 0.06 * sin(p * PI_F * 3.0) * env, 0.0, 1.0);
    return mix(src, dst, springPull) + vec3<f32>(dir.x * blast, dir.y * blast, dir.z * blast * 1.15);
  }

  // swirl: 2D curl-harmonic wave
  let freq = 0.0045;
  let phase = p * TAU_F + rank * TAU_F;
  let amp = (95.0 + 85.0 * rand) * env;
  let curlX = sin(base.y * freq + phase) * amp;
  let curlY = -cos(base.x * freq + phase * 0.85) * amp;
  let curlZ = sin((base.x + base.y) * freq * 0.7 + phase) * (60.0 + 50.0 * rand) * env;
  return base + vec3<f32>(curlX, curlY, curlZ);
}

fn applyInteractiveForce(worldPos: vec3<f32>, p: f32) -> vec3<f32> {
  // Strictly disabled when deterministic == 1.0 or pointerStrength <= 0
  if (u.u3.y >= 0.5 || u.u2.w <= 1e-4) {
    return worldPos;
  }
  let sinP = sin(PI_F * clamp(p, 0.0, 1.0));
  let env = sinP * sinP;
  let delta = worldPos.xy - u.u2.xy;
  let dist = length(delta);
  let radius = max(u.u2.z, 1.0);
  let falloff = (1.0 - smoothstep(0.0, radius, dist)) * env;
  if (falloff <= 1e-4) {
    return worldPos;
  }
  let dir = delta / max(dist, 1e-4);
  let strength = u.u2.w * falloff;
  let mode = u32(u.u3.x + 0.5);
  var disp = vec2<f32>(0.0);
  if (mode == 0u) {
    disp = dir * strength;
  } else if (mode == 1u) {
    disp = vec2<f32>(-dir.y, dir.x) * strength;
  } else {
    disp = -dir * strength;
  }
  return vec3<f32>(worldPos.x + disp.x, worldPos.y + disp.y, worldPos.z);
}

@vertex
fn vs_morph(
  @builtin(vertex_index) vid: u32,
  @builtin(instance_index) iid: u32
) -> VsOut {
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0,  1.0), vec2<f32>( 1.0, -1.0),
    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0, -1.0), vec2<f32>(-1.0, -1.0)
  );
  let corner = corners[vid];
  let pt = particles[iid];

  let p = clamp(u.u0.x, 0.0, 1.0);
  let pAlpha = clamp(u.u0.y, 0.0, 1.0);
  let styleIdx = u32(u.u0.z + 0.5);
  let shapeIdx = u32(u.u0.w + 0.5);

  let worldCurr = applyInteractiveForce(evalMorphWorldPos(pt, p, styleIdx), p);
  let pPrev = clamp(p - 0.012, 0.0, 1.0);
  let worldPrev = applyInteractiveForce(evalMorphWorldPos(pt, pPrev, styleIdx), pPrev);

  let clipCurr = u.vp * vec4<f32>(worldCurr, 1.0);
  let clipPrev = u.vp * vec4<f32>(worldPrev, 1.0);

  let viewport = max(u.u1.xy, vec2<f32>(1.0));
  let ndcCurr = clipCurr.xy / max(clipCurr.w, 1e-3);
  let ndcPrev = clipPrev.xy / max(clipPrev.w, 1e-3);
  let velPx = (ndcCurr - ndcPrev) * 0.5 * viewport;
  let speedPx = length(velPx);

  let edgeBoost = 1.0 + pt.misc.w * 0.35;
  let baseSize = max(1.0, pt.dstPos.w * u.u1.z * edgeBoost);

  // Align spark streaks along projected screen-space velocity
  var axisX = vec2<f32>(1.0, 0.0);
  var axisY = vec2<f32>(0.0, 1.0);
  var stretch = 1.0;
  let isNeon = styleIdx == 8u || styleIdx == 9u;
  if ((shapeIdx == 0u || isNeon) && speedPx > 0.2) {
    axisX = velPx / speedPx;
    axisY = vec2<f32>(-axisX.y, axisX.x);
    let maxStretch = select(4.5, select(5.5, 8.2, styleIdx == 9u), isNeon);
    let stretchGain = select(0.14, select(0.24, 0.38, styleIdx == 9u), isNeon);
    stretch = clamp(1.0 + speedPx * stretchGain, 1.0, maxStretch);
  }

  let offsetPx = axisX * (corner.x * baseSize * stretch) + axisY * (corner.y * baseSize);

  let rgbBase = mix(pt.colorSeed.rgb, pt.misc.rgb, quinticEase(p));
  // Mutual velocity-driven plasma flare + iridescent glass shift for additive glass-neon modes
  let glint = select(0.0, clamp(speedPx * 0.055, 0.0, 1.25), styleIdx >= 4u);
  let neonEnergy = select(1.0, select(0.24 + glint * 0.38, 0.28 + glint * 0.45, styleIdx == 9u), isNeon);
  let rgb = select(
    rgbBase * (1.0 + glint * 0.65) + vec3<f32>(glint * 0.22),
    (rgbBase * 1.15 + vec3<f32>(0.18, 0.24, 0.32) * glint) * neonEnergy,
    isNeon
  );
  let emissive = max(1.0, u.u1.w);
  let sizeScale = select(
    1.0,
    select(
      select(0.72, 0.92, styleIdx == 5u || styleIdx == 6u),
      select(1.65, 1.25, styleIdx == 9u),
      isNeon
    ),
    styleIdx >= 4u
  );
  let adjOffsetPx = offsetPx * sizeScale;
  let adjNdcOffset = (adjOffsetPx / (0.5 * viewport)) * max(clipCurr.w, 1e-3);

  var out: VsOut;
  out.pos = vec4<f32>(clipCurr.x + adjNdcOffset.x, clipCurr.y + adjNdcOffset.y, clipCurr.z, clipCurr.w);
  out.localUv = corner;
  out.color = vec4<f32>(rgb * emissive, pAlpha * select(1.0, 0.86, styleIdx == 7u));
  out.shapeAndStretch = vec2<f32>(select(f32(shapeIdx), select(8.0, 9.0, styleIdx == 9u), isNeon), stretch);
  return out;
}

fn sdRoundedBox(p: vec2<f32>, b: vec2<f32>, r: f32) -> f32 {
  let q = abs(p) - b + vec2<f32>(r);
  return length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

fn sdEquilateralTriangle(pIn: vec2<f32>, r: f32) -> f32 {
  let k = 1.7320508;
  var p = pIn;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) {
    p = vec2<f32>(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  }
  p.x = p.x - clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

@fragment
fn fs_morph(inp: VsOut) -> @location(0) vec4<f32> {
  let uv = inp.localUv;
  let shapeIdx = u32(inp.shapeAndStretch.x + 0.5);
  let aa = 0.14;
  var cov = 0.0;

  if (shapeIdx == 8u || shapeIdx == 9u) {
    // Optical HDR additive glass-neon bead/filament: soft outer glass corona + hot neon core + specular bead glint
    let r2 = dot(uv, uv);
    if (r2 >= 1.0) { discard; }
    let corona = exp(-r2 * 4.2) * 0.28;
    let core = exp(-r2 * 22.0) * 0.85;
    let glassGlint = (1.0 - smoothstep(0.0, 0.32, length(uv - vec2<f32>(-0.22, 0.22)))) * 0.45;
    let energy = (corona + core) * inp.color.a;
    let outRgb = inp.color.rgb * energy + vec3<f32>(glassGlint * inp.color.a * 0.35);
    return vec4<f32>(outRgb, clamp(energy, 0.0, 1.0));
  } else if (shapeIdx == 0u) {
    // spark: velocity-elongated luminous streak with hot core
    let d = length(vec2<f32>(uv.x * 0.85, uv.y * 1.25));
    let outer = 1.0 - smoothstep(0.25, 1.0, d);
    let core = 1.0 - smoothstep(0.0, 0.45, d);
    cov = clamp(outer * 0.85 + core * 0.55, 0.0, 1.0);
  } else if (shapeIdx == 1u) {
    // dot: crisp circular disc
    let d = length(uv) - 0.82;
    cov = 1.0 - smoothstep(-aa, aa, d);
  } else if (shapeIdx == 2u) {
    // square: crisp rounded voxel square
    let d = sdRoundedBox(uv, vec2<f32>(0.76, 0.76), 0.16);
    cov = 1.0 - smoothstep(-aa, aa, d);
  } else if (shapeIdx == 3u) {
    // tri: equilateral triangle shard
    let d = sdEquilateralTriangle(uv * vec2<f32>(1.0, -1.0), 0.72);
    cov = 1.0 - smoothstep(-aa, aa, d);
  } else {
    // ring: crisp hollow ring
    let d = abs(length(uv) - 0.62) - 0.16;
    cov = 1.0 - smoothstep(-aa, aa, d);
  }

  let alpha = cov * inp.color.a;
  if (alpha <= 1e-4) {
    discard;
  }
  return vec4<f32>(inp.color.rgb * alpha, alpha);
}
`;
/**
 * First-class 3D scene-graph node representing a deterministic 150k GPU particle/voxel morph
 * transition between `sourceNode` and `targetNode`.
 */
export class ParticleMorphField extends Node3D {
    type = 'particleMorph';
    sourceNode;
    targetNode;
    startTime;
    endTime;
    count;
    style;
    shape;
    blend;
    contourOnly;
    palette;
    seed;
    interactive;
    deterministic = true;
    pointerX = 0;
    pointerY = 0;
    pointerActive = false;
    cachedSrcSamples = null;
    cachedDstSamples = null;
    cachedGpuBuffer = null;
    cachedWindowKey = '';
    constructor(sourceNode, targetNode, opts = {}) {
        super({
            ...opts,
            id: opts.id ?? `particle-morph-${sourceNode.id}-to-${targetNode.id}-${++morphFieldSeq}`,
            renderOrder: opts.renderOrder ?? 50,
            castShadow: false,
        });
        this.sourceNode = sourceNode;
        this.targetNode = targetNode;
        const dur = Math.max(0.05, opts.duration ?? 1.2);
        this.startTime = opts.startTime ?? 0;
        this.endTime = opts.endTime ?? this.startTime + dur;
        this.count = clampParticleCount(opts.particles);
        this.style = opts.style ?? 'vortex';
        this.shape = opts.shape ?? 'spark';
        const isNeonDefault = this.style === 'glassNeon' || this.style === 'neonFilaments';
        this.blend = opts.blend ?? (isNeonDefault ? 'additive' : 'alpha');
        this.contourOnly = opts.contourOnly ?? isNeonDefault;
        this.palette = opts.palette ? [...opts.palette] : [];
        this.seed = (opts.seed ?? 1337) >>> 0;
        this.interactive = {
            enabled: opts.interactive?.enabled ?? false,
            mode: opts.interactive?.mode ?? 'repel',
            radius: Math.max(1, opts.interactive?.radius ?? 140),
            strength: Math.max(0, opts.interactive?.strength ?? 120),
        };
    }
    /** Updates the compiled `[startTime, endTime]` morph window and invalidates cached GPU buffers. */
    setWindow(startTime, endTime) {
        this.startTime = startTime;
        this.endTime = Math.max(startTime + 1e-4, endTime);
        this.invalidateCache();
    }
    /** Updates live interactive pointer coordinates (ignored when `deterministic === true`). */
    setPointer(x, y, active = true) {
        this.pointerX = x;
        this.pointerY = y;
        this.pointerActive = active;
    }
    /** Clears cached surface samples and GPU instance buffers. */
    invalidateCache() {
        this.cachedSrcSamples = null;
        this.cachedDstSamples = null;
        this.cachedGpuBuffer = null;
        this.cachedWindowKey = '';
    }
    /** Pure normalized progress `p` in `[0, 1]` as a function of time `t`. */
    getProgress(t) {
        return clamp((t - this.startTime) / Math.max(1e-4, this.endTime - this.startTime), 0, 1);
    }
    /** Returns true when `t` lies inside the active `[startTime, endTime]` morph window. */
    isActiveAt(t) {
        return t >= this.startTime && t <= this.endTime;
    }
    /** Zero-pop crossfade curve for source node opacity. */
    sourceFadeOut(p) {
        return sourceFadeOut(p);
    }
    /** Zero-pop crossfade curve for target node opacity. */
    targetFadeIn(p) {
        return targetFadeIn(p);
    }
    /** Zero-pop crossfade curve for particle cloud alpha. */
    particleAlpha(p) {
        return particleAlpha(p);
    }
    ensureSamples() {
        const key = `${this.startTime.toFixed(6)}:${this.endTime.toFixed(6)}`;
        if (this.cachedSrcSamples && this.cachedDstSamples && this.cachedWindowKey === key) {
            return { src: this.cachedSrcSamples, dst: this.cachedDstSamples };
        }
        this.cachedSrcSamples = sampleNodeParticles(this.sourceNode, this.count, this.startTime, this.seed, this.contourOnly);
        this.cachedDstSamples = sampleNodeParticles(this.targetNode, this.count, this.endTime, (this.seed ^ 0x9e3779b9) >>> 0, this.contourOnly);
        this.cachedWindowKey = key;
        this.cachedGpuBuffer = null;
        return { src: this.cachedSrcSamples, dst: this.cachedDstSamples };
    }
    /**
     * Pure deterministic analytical 3D particle state evaluator at normalized progress `p`.
     * Zero mutable state: identical inputs always produce bit-for-bit identical outputs.
     */
    evaluateParticleAt(index, p, srcWorld, dstWorld) {
        const idx = clamp(Math.floor(index), 0, this.count - 1);
        const { src, dst } = this.ensureSamples();
        const sMat = srcWorld ?? this.sourceNode.getWorldMatrix(this.startTime);
        const dMat = dstWorld ?? this.targetNode.getWorldMatrix(this.endTime);
        const base = idx * GPU_PARTICLE_TARGET_FLOATS;
        const [sx, sy, sz] = mat4TransformPoint(sMat, src[base], src[base + 1], 0);
        const [dx, dy, dz] = mat4TransformPoint(dMat, dst[base], dst[base + 1], 0);
        const rank = (idx + 0.5) / this.count;
        const rand = hash01(this.seed ^ 0x517cc1b7, idx);
        const cP = clamp(p, 0, 1);
        const [x, y, z] = evaluateMorphPosition3D(sx, sy, sz, dx, dy, dz, rank, rand, cP, this.style);
        // Finite-difference velocity for streak elongation (zero at p=0 and p=1)
        const eps = 1e-3;
        let vx = 0;
        let vy = 0;
        let vz = 0;
        if (cP > 0 && cP < 1) {
            const p0 = clamp(cP - eps, 0, 1);
            const p1 = clamp(cP + eps, 0, 1);
            const [x0, y0, z0] = evaluateMorphPosition3D(sx, sy, sz, dx, dy, dz, rank, rand, p0, this.style);
            const [x1, y1, z1] = evaluateMorphPosition3D(sx, sy, sz, dx, dy, dz, rank, rand, p1, this.style);
            const invSpan = 1 / Math.max(1e-6, p1 - p0);
            vx = (x1 - x0) * invSpan;
            vy = (y1 - y0) * invSpan;
            vz = (z1 - z0) * invSpan;
        }
        const e = quinticEase(cP);
        let r = lerp(src[base + 4], dst[base + 4], e);
        let g = lerp(src[base + 5], dst[base + 5], e);
        let b = lerp(src[base + 6], dst[base + 6], e);
        if (this.palette.length > 0) {
            const palHex = this.palette[idx % this.palette.length];
            const [pr, pg, pb] = parseHexRgb01(palHex);
            r = lerp(r, pr, 0.72);
            g = lerp(g, pg, 0.72);
            b = lerp(b, pb, 0.72);
        }
        const edge = Math.max(src[base + 2], dst[base + 2]);
        const size = lerp(1.6, 3.4, rand) * (1 + edge * 0.35);
        return {
            x,
            y,
            z,
            vx,
            vy,
            vz,
            r,
            g,
            b,
            a: particleAlpha(cP),
            size,
        };
    }
    /**
     * Builds (and caches) the per-instance GPU storage buffer (`count * 16` floats = 64 bytes/particle):
     * - `srcPos`: `(worldSrcX, worldSrcY, worldSrcZ, rank)`
     * - `dstPos`: `(worldDstX, worldDstY, worldDstZ, baseSizePx)`
     * - `colorSeed`: `(srcLinR, srcLinG, srcLinB, rand01)`
     * - `misc`: `(dstLinR, dstLinG, dstLinB, edgeWeight)`
     *
     * Built once per morph pair and cached so per-frame GPU rendering is O(1) uniform write.
     */
    buildGpuInstanceBuffer(_t) {
        const { src, dst } = this.ensureSamples();
        if (this.cachedGpuBuffer) {
            return this.cachedGpuBuffer;
        }
        const srcWorld = this.sourceNode.getWorldMatrix(this.startTime);
        const dstWorld = this.targetNode.getWorldMatrix(this.endTime);
        const out = new Float32Array(this.count * PARTICLE_MORPH_INSTANCE_FLOATS);
        const parsedPalette = this.palette.map((hex) => {
            const [r, g, b] = parseHexRgb01(hex);
            return [srgbChannelToLinear(r), srgbChannelToLinear(g), srgbChannelToLinear(b)];
        });
        const hasPalette = parsedPalette.length > 0;
        for (let i = 0; i < this.count; i++) {
            const sb = i * GPU_PARTICLE_TARGET_FLOATS;
            const ob = i * PARTICLE_MORPH_INSTANCE_FLOATS;
            const [sx, sy, sz] = mat4TransformPoint(srcWorld, src[sb], src[sb + 1], 0);
            const [dx, dy, dz] = mat4TransformPoint(dstWorld, dst[sb], dst[sb + 1], 0);
            const rank = (i + 0.5) / this.count;
            const rand = hash01(this.seed ^ 0x517cc1b7, i);
            const edge = clamp(Math.max(src[sb + 2], dst[sb + 2]), 0, 1);
            const sizePx = lerp(1.6, 3.4, rand);
            let sr = srgbChannelToLinear(src[sb + 4]);
            let sg = srgbChannelToLinear(src[sb + 5]);
            let sbl = srgbChannelToLinear(src[sb + 6]);
            let dr = srgbChannelToLinear(dst[sb + 4]);
            let dg = srgbChannelToLinear(dst[sb + 5]);
            let dbl = srgbChannelToLinear(dst[sb + 6]);
            if (hasPalette) {
                const isSpatialStyle = this.style === 'silkWave' ||
                    this.style === 'crystalShards' ||
                    this.style === 'magneticGrid' ||
                    this.style === 'orbitalBloom' ||
                    this.style === 'glassNeon' ||
                    this.style === 'neonFilaments';
                let pr;
                let pg;
                let pb;
                if (isSpatialStyle && parsedPalette.length > 1) {
                    // Smooth spatial gradient across the object instead of per-index rainbow confetti
                    const uSpatial = clamp((sx + 480) / 960 + (sy * 0.00035), 0, 1);
                    const scaled = uSpatial * (parsedPalette.length - 1);
                    const i0 = Math.min(parsedPalette.length - 1, Math.floor(scaled));
                    const i1 = Math.min(parsedPalette.length - 1, i0 + 1);
                    const f = scaled - i0;
                    pr = lerp(parsedPalette[i0][0], parsedPalette[i1][0], f);
                    pg = lerp(parsedPalette[i0][1], parsedPalette[i1][1], f);
                    pb = lerp(parsedPalette[i0][2], parsedPalette[i1][2], f);
                }
                else {
                    const pal = parsedPalette[i % parsedPalette.length];
                    pr = pal[0];
                    pg = pal[1];
                    pb = pal[2];
                }
                sr = lerp(sr, pr, 0.72);
                sg = lerp(sg, pg, 0.72);
                sbl = lerp(sbl, pb, 0.72);
                dr = lerp(dr, pr, 0.72);
                dg = lerp(dg, pg, 0.72);
                dbl = lerp(dbl, pb, 0.72);
            }
            // srcPos: vec4<f32>
            out[ob] = sx;
            out[ob + 1] = sy;
            out[ob + 2] = sz;
            out[ob + 3] = rank;
            // dstPos: vec4<f32>
            out[ob + 4] = dx;
            out[ob + 5] = dy;
            out[ob + 6] = dz;
            out[ob + 7] = sizePx;
            // colorSeed: vec4<f32>
            out[ob + 8] = sr;
            out[ob + 9] = sg;
            out[ob + 10] = sbl;
            out[ob + 11] = rand;
            // misc: vec4<f32>
            out[ob + 12] = dr;
            out[ob + 13] = dg;
            out[ob + 14] = dbl;
            out[ob + 15] = edge;
        }
        this.cachedGpuBuffer = out;
        return out;
    }
    /** Packs the O(1) per-frame 128-byte uniform buffer for `PARTICLE_MORPH_WGSL`. */
    buildGpuUniformData(vpMatrix, t, viewportW, viewportH, pointScale = 1.0, worldOpacity, emissiveOverride) {
        const out = new Float32Array(PARTICLE_MORPH_UNIFORM_FLOATS);
        out.set(vpMatrix, 0);
        const p = this.getProgress(t);
        const effOp = worldOpacity ?? (this.opacity.isLive ? this.opacity.value : this.opacity.at(t));
        const effEmissive = emissiveOverride ?? (this.emissive.isLive ? this.emissive.value : this.emissive.at(t));
        const alpha = this.isActiveAt(t) ? particleAlpha(p) * clamp(effOp, 0, 1) : 0;
        const allowPointer = !this.deterministic && this.interactive.enabled && this.pointerActive;
        // u0: (progress, particleAlpha, styleIndex, shapeIndex)
        out[16] = p;
        out[17] = alpha;
        out[18] = MORPH_STYLE_INDEX[this.style];
        out[19] = MORPH_SHAPE_INDEX[this.shape];
        // u1: (viewportW, viewportH, pointScale, emissiveGain)
        out[20] = Math.max(1, viewportW);
        out[21] = Math.max(1, viewportH);
        out[22] = Math.max(0.25, pointScale);
        out[23] = 1 + Math.max(0, effEmissive);
        // u2: (pointerX, pointerY, pointerRadius, pointerStrength)
        out[24] = this.pointerX;
        out[25] = this.pointerY;
        out[26] = this.interactive.radius;
        out[27] = allowPointer ? this.interactive.strength : 0;
        // u3: (pointerMode, deterministic, seed, timeSec)
        out[28] = MORPH_INTERACTIVE_MODE_INDEX[this.interactive.mode];
        out[29] = this.deterministic ? 1 : 0;
        out[30] = this.seed;
        out[31] = t;
        return out;
    }
    /** Deterministic Canvas 2D fallback (capped at 4,000 particles) when WebGPU is unavailable. */
    renderSurface(ctx, width, height, t) {
        if (!this.isActiveAt(t))
            return;
        const p = this.getProgress(t);
        const alpha = particleAlpha(p) * this.opacity.at(t);
        if (alpha <= 1e-4)
            return;
        const srcWorld = this.sourceNode.getWorldMatrix(this.startTime);
        const dstWorld = this.targetNode.getWorldMatrix(this.endTime);
        const drawCount = Math.min(this.count, CANVAS2D_FALLBACK_MAX_PARTICLES);
        const step = this.count / drawCount;
        const cx = width * 0.5;
        const cy = height * 0.5;
        ctx.save();
        for (let k = 0; k < drawCount; k++) {
            const idx = Math.min(this.count - 1, Math.floor(k * step));
            const pt = this.evaluateParticleAt(idx, p, srcWorld, dstWorld);
            const sx = cx + pt.x;
            const sy = cy - pt.y;
            if (sx < -24 || sx > width + 24 || sy < -24 || sy > height + 24)
                continue;
            const r = Math.round(clamp(pt.r, 0, 1) * 255);
            const g = Math.round(clamp(pt.g, 0, 1) * 255);
            const b = Math.round(clamp(pt.b, 0, 1) * 255);
            const a = clamp(alpha, 0, 1);
            const rad = Math.max(0.8, pt.size * 0.65);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
            if (this.shape === 'square') {
                ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
            }
            else if (this.shape === 'ring') {
                ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a.toFixed(3)})`;
                ctx.lineWidth = Math.max(1, rad * 0.45);
                ctx.beginPath();
                ctx.arc(sx, sy, rad, 0, TAU);
                ctx.stroke();
            }
            else if (this.shape === 'tri') {
                ctx.beginPath();
                ctx.moveTo(sx, sy - rad * 1.2);
                ctx.lineTo(sx + rad * 1.05, sy + rad * 0.85);
                ctx.lineTo(sx - rad * 1.05, sy + rad * 0.85);
                ctx.closePath();
                ctx.fill();
            }
            else if (this.shape === 'spark') {
                const speed = Math.hypot(pt.vx, pt.vy);
                const angle = speed > 1e-3 ? Math.atan2(-pt.vy, pt.vx) : 0;
                const len = clamp(rad * (1 + speed * 0.002), rad, rad * 4.5);
                ctx.save();
                ctx.translate(sx, sy);
                ctx.rotate(angle);
                ctx.fillRect(-len, -rad * 0.45, len * 2, rad * 0.9);
                ctx.restore();
            }
            else {
                ctx.beginPath();
                ctx.arc(sx, sy, rad, 0, TAU);
                ctx.fill();
            }
        }
        ctx.restore();
    }
    dispose() {
        this.invalidateCache();
    }
}
function findStageRoot(node) {
    let curr = node;
    while (curr.parent) {
        curr = curr.parent;
    }
    return curr !== node ? curr : null;
}
/**
 * Compiles a zero-pop particle morph transition from `source` to `target`:
 *  - Records `[startTime, endTime]` on `field`
 *  - Crossfades `source.opacity` (`1 -> 0` over the first 16%) and `target.opacity` (`0 -> 1` over the last 16%)
 *  - Attaches `field` to `source`'s stage root if not already attached.
 */
export function createMorphAction(source, target, opts = {}) {
    const field = new ParticleMorphField(source, target, opts);
    const delay = Math.max(0, opts.delay ?? 0);
    const duration = Math.max(0.05, opts.duration ?? 1.2);
    const action = createDeferredAction((resolvedStart) => {
        const startTime = resolvedStart + delay;
        const endTime = startTime + duration;
        field.setWindow(startTime, endTime);
        if (!field.parent) {
            const root = findStageRoot(source) ?? findStageRoot(target);
            if (root) {
                root.add(field);
            }
        }
        // Prevent target from popping 1 -> 0 at startTime when caller left default opacity=1
        if (target.opacity.getCompiledEnd() === 0 && target.opacity.initial === 1) {
            target.opacity.setInitial(0);
        }
        const fadeOutDur = duration * 0.16;
        const fadeInStartOffset = duration * 0.84;
        const fadeInDur = duration * 0.16;
        const sourceFadeAction = {
            kind: 'clip',
            prop: source.opacity,
            from: 1,
            to: 0,
            delay,
            duration: fadeOutDur,
            ease: 'easeInOutSine',
        };
        const targetHoldZero = {
            kind: 'clip',
            prop: target.opacity,
            from: 0,
            to: 0,
            delay,
            duration: fadeInStartOffset,
            ease: 'linear',
        };
        const targetFadeInAction = {
            kind: 'clip',
            prop: target.opacity,
            from: 0,
            to: 1,
            duration: fadeInDur,
            ease: 'easeInOutSine',
        };
        const targetSequence = {
            kind: 'chain',
            actions: [targetHoldZero, targetFadeInAction],
        };
        return {
            kind: 'all',
            actions: [sourceFadeAction, targetSequence],
        };
    });
    return { action, field };
}
registerMorphActionFactory((source, target, opts) => createMorphAction(source, target, opts).action);
//# sourceMappingURL=particleMorph.js.map