import type { HtmlSurfaceRasterizer } from '../nodes/htmlSurface.js';
import { Prop, type Action, type EaseSpec } from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
import type { RenderAssetSource } from '../types.js';
export type DitherWaveOrigin = 'bottom' | 'top' | 'left' | 'right' | 'center' | readonly [number, number];
export type DitherWavePalettePreset = 'iridescent' | 'bebou' | 'cobalt' | 'nothing';
export type DitherWavePalette = DitherWavePalettePreset | readonly string[];
export declare const DITHER_WAVE_PALETTES: Record<DitherWavePalettePreset, readonly [string, string, string, string, string]>;
/** 52 floats = 208 bytes (1x mat4x4 + 9x vec4, strictly 16-byte aligned). */
export declare const DITHER_WAVE_UNIFORM_FLOATS = 52;
export declare const DITHER_WAVE_UNIFORM_BYTES: number;
export interface DitherWaveCardOptions extends Node3DOptions {
    beforeHtml: string | ((t: number) => string);
    beforeCss?: string | ((t: number) => string);
    afterHtml: string | ((t: number) => string);
    afterCss?: string | ((t: number) => string);
    /** HiDPI rasterization DPR clamped to [1, 4] (default `2`). */
    dpr?: number;
    /** Exact SDF rounded-rect corner radius in card-local pixels (default `24`). */
    cornerRadius?: number;
    /** Transition progress (`0..1` forward, `1..2` ping-pong return, modulo 2; default `0`). */
    progress?: number | Prop<number>;
    /** Normalized width of the sweeping dither wave band (default `0.38`). */
    waveWidth?: number | Prop<number>;
    /** Halftone dot-matrix cell pitch in card-local pixels (default `4.5`). */
    dotSize?: number | Prop<number>;
    /** RGB chromatic fringe & ripple intensity multiplier (default `1.0`). */
    chromatic?: number | Prop<number>;
    /** Border-hugging trailing iridescent rim sparkle multiplier (default `1.0`). */
    rimShimmer?: number | Prop<number>;
    /** Wave sweep origin preset or normalized `[u, v]` point (default `'bottom'`, i.e. `[0.5, 1.05]`). */
    origin?: DitherWaveOrigin;
    /** 5-stop iridescent spectrum preset or custom hex palette (default `'iridescent'`). */
    palette?: DitherWavePalette;
    /** Maximum cached ImageBitmaps per face in the bounded LRU cache (default `16`). */
    maxCacheEntries?: number;
    /** Optional custom rasterizer override (useful for headless tests). */
    rasterizer?: HtmlSurfaceRasterizer;
}
export interface DitherWaveOptions {
    from?: number;
    to?: number;
    duration?: number;
    ease?: EaseSpec;
    delay?: number;
}
export interface DitherWavePhaseState {
    /** Current outgoing face for the active half-cycle (`'before'` on even cycles, `'after'` on odd). */
    curFace: 'before' | 'after';
    /** Incoming destination face for the active half-cycle. */
    nextFace: 'before' | 'after';
    /** Fractional sweep progress within the active half-cycle (`0..1`). */
    frac: number;
    /** True at exact integer rest states (`0, 1, 2, ...` within `±0.001`). */
    atRest: boolean;
    /** Face displayed cleanly when `atRest === true`. */
    restFace: 'before' | 'after';
}
export interface PackDitherWaveUniformsParams {
    node: DitherWaveCard;
    currMVP: Mat4;
    time: number;
    width?: number;
    height?: number;
    opacity?: number;
    emissiveGain?: number;
    frameIndex?: number;
    useLive?: boolean;
}
/**
 * Resolves modulo-2 ping-pong wave phase so `0 -> 1` sweeps `before -> after`
 * and `1 -> 2` sweeps `after -> before` cleanly from the same origin with zero-artifact rest states.
 */
export declare function resolveDitherWavePhase(rawProgress: number): DitherWavePhaseState;
/** Resolves wave origin preset or custom `[u, v]` tuple to shader coordinates & mode index. */
export declare function resolveDitherWaveOrigin(origin?: DitherWaveOrigin): {
    x: number;
    y: number;
    mode: number;
};
/** Resolves a named preset or custom hex array into an exact 5-stop hex palette. */
export declare function resolveDitherWavePalette(palette?: DitherWavePalette): [string, string, string, string, string];
/**
 * Analytical WebGPU WGSL shader for `DitherWaveCard`.
 *
 * Features:
 *  - Exact SDF rounded-rect clip with smooth screen-space 1px AA
 *  - Modulo-2 ping-pong phase (`0 -> 1` before->after, `1 -> 2` after->before, razor-sharp at integers)
 *  - Sweeping arched/radial wave front with spatial ripple UV warp & RGB chromatic fringe separation
 *  - Circular 4×4 Bayer ordered dot-matrix halftone grid in 5-stop iridescent Linear HDR colors
 *  - Border-hugging trailing iridescent rim sparkle around the inner ~14–32px perimeter & corners
 *  - Exact sRGB-to-Linear conversion matching `GpuStage3D`'s `quadPipeline`
 */
export declare const DITHER_WAVE_CARD_WGSL = "\nstruct DitherWaveUniforms {\n  currMVP: mat4x4<f32>,\n  // p0: (halfW, halfH, cornerRadius, opacity)\n  p0: vec4<f32>,\n  // p1: (progress, waveWidth, dotSize, chromatic)\n  p1: vec4<f32>,\n  // p2: (rimShimmer, originX, originY, originMode)\n  p2: vec4<f32>,\n  // p3: (time, emissiveGain, frameIndex, cardAspect)\n  p3: vec4<f32>,\n  // 5-stop iridescent palette in Linear RGB\n  pal0: vec4<f32>,\n  pal1: vec4<f32>,\n  pal2: vec4<f32>,\n  pal3: vec4<f32>,\n  pal4: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var beforeTex: texture_2d<f32>;\n@group(0) @binding(2) var afterTex: texture_2d<f32>;\n@group(0) @binding(3) var<uniform> u: DitherWaveUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n  @location(1) localPx: vec2<f32>,\n};\n\n@vertex\nfn vs_dither_wave(@builtin(vertex_index) vid: u32) -> VsOut {\n  var corners = array<vec2<f32>, 6>(\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0,  1.0), vec2<f32>( 1.0, -1.0),\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0, -1.0), vec2<f32>(-1.0, -1.0)\n  );\n  let c = corners[vid];\n  let localPos = vec4<f32>(c.x * u.p0.x, c.y * u.p0.y, 0.0, 1.0);\n  var out: VsOut;\n  out.pos = u.currMVP * localPos;\n  out.uv = vec2<f32>(c.x * 0.5 + 0.5, 0.5 - c.y * 0.5);\n  out.localPx = vec2<f32>(c.x * u.p0.x, -c.y * u.p0.y);\n  return out;\n}\n\nfn srgbToLinDW(c: vec3<f32>) -> vec3<f32> {\n  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));\n  return select(x / 12.92, pow((x + vec3<f32>(0.055)) / 1.055, vec3<f32>(2.4)), x > vec3<f32>(0.04045));\n}\n\nfn sdRoundedBoxDW(p: vec2<f32>, halfSize: vec2<f32>, radius: f32) -> f32 {\n  let r = clamp(radius, 0.0, min(halfSize.x, halfSize.y));\n  let q = abs(p) - (halfSize - vec2<f32>(r));\n  return length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0) - r;\n}\n\nfn hash21DW(p: vec2<f32>) -> f32 {\n  let h = dot(p, vec2<f32>(127.1, 311.7));\n  return fract(sin(h) * 43758.5453123);\n}\n\nfn bayer4DW(cell: vec2<f32>) -> f32 {\n  let ix = i32(cell.x) & 3;\n  let iy = i32(cell.y) & 3;\n  let idx = iy * 4 + ix;\n  var m = array<f32, 16>(\n     0.0,  8.0,  2.0, 10.0,\n    12.0,  4.0, 14.0,  6.0,\n     3.0, 11.0,  1.0,  9.0,\n    15.0,  7.0, 13.0,  5.0\n  );\n  return (m[idx] + 0.5) / 16.0;\n}\n\nfn samplePaletteDW(tIn: f32) -> vec3<f32> {\n  let t = fract(tIn) * 5.0;\n  let seg = i32(floor(t));\n  let f = smoothstep(0.0, 1.0, fract(t));\n  if (seg == 0) { return mix(u.pal0.rgb, u.pal1.rgb, f); }\n  if (seg == 1) { return mix(u.pal1.rgb, u.pal2.rgb, f); }\n  if (seg == 2) { return mix(u.pal2.rgb, u.pal3.rgb, f); }\n  if (seg == 3) { return mix(u.pal3.rgb, u.pal4.rgb, f); }\n  return mix(u.pal4.rgb, u.pal0.rgb, f);\n}\n\n@fragment\nfn fs_dither_wave(inp: VsOut) -> @location(0) vec4<f32> {\n  // Evaluate screen-space derivative in uniform control flow for razor-sharp 1px corner AA\n  let aaWidth = max(0.75, length(fwidth(inp.localPx)) * 0.72);\n\n  let halfW = max(2.0, u.p0.x);\n  let halfH = max(2.0, u.p0.y);\n  let cornerR = u.p0.z;\n  let nodeOpacity = u.p0.w;\n\n  let rawProg = max(0.0, u.p1.x);\n  let waveW = clamp(u.p1.y, 0.08, 1.2);\n  let dotSize = max(1.5, u.p1.z);\n  let chromatic = max(0.0, u.p1.w);\n\n  let rimShimmer = max(0.0, u.p2.x);\n  let ox = u.p2.y;\n  let oy = u.p2.z;\n  let originMode = u.p2.w;\n\n  let timeSec = u.p3.x;\n  let emissiveGain = u.p3.y;\n\n  let sd = sdRoundedBoxDW(inp.localPx, vec2<f32>(halfW, halfH), cornerR);\n  let clipAlpha = 1.0 - smoothstep(-aaWidth * 0.5, aaWidth * 0.5, sd);\n  if (clipAlpha <= 1e-4 || nodeOpacity <= 1e-4) {\n    discard;\n  }\n\n  // Modulo-2 ping-pong phase: [0, 1) before->after, [1, 2) after->before; integers = 100% sharp rest\n  let phase2 = rawProg - floor(rawProg * 0.5) * 2.0;\n\n  if (phase2 <= 0.001 || phase2 >= 1.999) {\n    let s = textureSampleLevel(beforeTex, samp, inp.uv, 0.0);\n    let a = s.a * clipAlpha * nodeOpacity;\n    if (a <= 1e-4) { discard; }\n    let lin = srgbToLinDW(s.rgb);\n    return vec4<f32>(lin * a * emissiveGain, a);\n  }\n\n  if (abs(phase2 - 1.0) <= 0.001) {\n    let s = textureSampleLevel(afterTex, samp, inp.uv, 0.0);\n    let a = s.a * clipAlpha * nodeOpacity;\n    if (a <= 1e-4) { discard; }\n    let lin = srgbToLinDW(s.rgb);\n    return vec4<f32>(lin * a * emissiveGain, a);\n  }\n\n  let isOdd = phase2 > 1.0;\n  let prog = select(phase2, phase2 - 1.0, isOdd);\n\n  // Compute normalized wave travel coordinate d in [0, 1] and wave propagation normal\n  var d = 0.0;\n  var waveDir = vec2<f32>(0.0, -1.0);\n  if (originMode < 0.5) {\n    // Bottom origin: convex upward arch rising fluidly from bottom CTA pill\n    let arch = (inp.uv.x - ox) * (inp.uv.x - ox);\n    d = ((1.0 - inp.uv.y) + arch * 0.55) / (1.0 + 0.25 * 0.55);\n    let rawDir = vec2<f32>((inp.uv.x - ox) * 1.1, -1.0);\n    waveDir = rawDir / max(length(rawDir), 1e-5);\n  } else if (originMode < 1.5) {\n    // Top origin: arched downward sweep\n    let arch = (inp.uv.x - ox) * (inp.uv.x - ox);\n    d = (inp.uv.y + arch * 0.55) / (1.0 + 0.25 * 0.55);\n    let rawDir = vec2<f32>((inp.uv.x - ox) * 1.1, 1.0);\n    waveDir = rawDir / max(length(rawDir), 1e-5);\n  } else if (originMode < 2.5) {\n    // Left origin: arched rightward sweep\n    let arch = (inp.uv.y - oy) * (inp.uv.y - oy);\n    d = (inp.uv.x + arch * 0.55) / (1.0 + 0.25 * 0.55);\n    let rawDir = vec2<f32>(1.0, (inp.uv.y - oy) * 1.1);\n    waveDir = rawDir / max(length(rawDir), 1e-5);\n  } else if (originMode < 3.5) {\n    // Right origin: arched leftward sweep\n    let arch = (inp.uv.y - oy) * (inp.uv.y - oy);\n    d = ((1.0 - inp.uv.x) + arch * 0.55) / (1.0 + 0.25 * 0.55);\n    let rawDir = vec2<f32>(-1.0, (inp.uv.y - oy) * 1.1);\n    waveDir = rawDir / max(length(rawDir), 1e-5);\n  } else {\n    // Center or custom radial origin normalized by furthest card corner\n    let originPt = vec2<f32>(ox, oy);\n    let r00 = length(vec2<f32>(0.0, 0.0) - originPt);\n    let r10 = length(vec2<f32>(1.0, 0.0) - originPt);\n    let r01 = length(vec2<f32>(0.0, 1.0) - originPt);\n    let r11 = length(vec2<f32>(1.0, 1.0) - originPt);\n    let maxR = max(max(r00, r10), max(r01, r11));\n    let delta = inp.uv - originPt;\n    let dist = length(delta);\n    d = dist / max(maxR, 1e-4);\n    waveDir = select(vec2<f32>(0.0, -1.0), delta / max(dist, 1e-5), dist > 1e-4);\n  }\n\n  // Main wave completes its sweep by prog ~ 0.84, leaving 0.84..1.0 for the trailing rim sparkle exit\n  let mainProg = clamp(prog / 0.84, 0.0, 1.0);\n  let front = mix(-waveW * 0.65, 1.0 + waveW * 0.55, mainProg);\n  let signedDist = d - front;\n\n  // Smooth cross-morph factor: 0 ahead of wave (cur), 1 behind wave (nxt)\n  let morphT = 1.0 - smoothstep(-waveW * 0.42, waveW * 0.28, signedDist);\n\n  // Main sweeping wave band envelope\n  let normD = signedDist / max(waveW * 0.52, 0.04);\n  let mainBand = exp(-normD * normD * 2.35);\n  let mainEnv = smoothstep(0.0, 0.07, prog) * (1.0 - smoothstep(0.84, 0.99, prog));\n  let waveEnergy = mainBand * mainEnv;\n\n  // Border-hugging chromatic rim sparkle exit using exact inner SDF distance (14-32px perimeter & corners)\n  let innerEdgeDist = max(0.0, -sd);\n  let rimBandPx = 1.0 - smoothstep(10.0, 32.0, innerEdgeDist);\n  let cornerBias =\n    smoothstep(0.55, 0.95, abs(inp.localPx.x) / halfW) *\n    smoothstep(0.55, 0.95, abs(inp.localPx.y) / halfH);\n  let rimZone = clamp(rimBandPx * (0.80 + cornerBias * 0.45), 0.0, 1.25) * rimShimmer;\n  let rimBehind = 1.0 - smoothstep(-waveW * 0.35, waveW * 0.18, signedDist - 0.06);\n  let rimWake = exp(-pow(max(0.0, -signedDist - 0.04) / max(waveW * 1.25, 0.20), 2.0) * 1.35);\n  let rimEnv = smoothstep(0.05, 0.18, prog) * (1.0 - smoothstep(0.74, 0.995, prog));\n  let rimEnergy = rimZone * rimEnv * rimBehind * (0.42 + 0.58 * rimWake);\n\n  let totalField = clamp(waveEnergy + rimEnergy * 0.94, 0.0, 1.35);\n\n  // Spatial ripple UV warp + chromatic RGB fringe separation (pixel-consistent across card aspect ratios)\n  let invSize = vec2<f32>(1.0 / max(halfW * 2.0, 1.0), 1.0 / max(halfH * 2.0, 1.0));\n  let ripplePx = sin(signedDist * 26.0 - timeSec * 6.5) * waveEnergy * 5.2 * (0.4 + 0.6 * chromatic);\n  let warpUv = clamp(inp.uv + waveDir * ripplePx * invSize, vec2<f32>(0.0), vec2<f32>(1.0));\n  let caPx = (waveEnergy * 9.5 + rimEnergy * 3.2) * chromatic;\n  let caShift = waveDir * caPx * invSize;\n  let uvR = clamp(warpUv - caShift, vec2<f32>(0.0), vec2<f32>(1.0));\n  let uvG = warpUv;\n  let uvB = clamp(warpUv + caShift, vec2<f32>(0.0), vec2<f32>(1.0));\n\n  // Sample unwarped center so CSS rounded-corner transparent padding never notches inward during UV warp\n  let bC = textureSampleLevel(beforeTex, samp, inp.uv, 0.0);\n  let aC = textureSampleLevel(afterTex, samp, inp.uv, 0.0);\n  let bR = textureSampleLevel(beforeTex, samp, uvR, 0.0);\n  let bG = textureSampleLevel(beforeTex, samp, uvG, 0.0);\n  let bB = textureSampleLevel(beforeTex, samp, uvB, 0.0);\n  let aR = textureSampleLevel(afterTex, samp, uvR, 0.0);\n  let aG = textureSampleLevel(afterTex, samp, uvG, 0.0);\n  let aB = textureSampleLevel(afterTex, samp, uvB, 0.0);\n\n  let bRgb = vec3<f32>(\n    mix(bC.r, bR.r, step(0.95, bR.a)),\n    mix(bC.g, bG.g, step(0.95, bG.a)),\n    mix(bC.b, bB.b, step(0.95, bB.a)),\n  );\n  let aRgb = vec3<f32>(\n    mix(aC.r, aR.r, step(0.95, aR.a)),\n    mix(aC.g, aG.g, step(0.95, aG.a)),\n    mix(aC.b, aB.b, step(0.95, aB.a)),\n  );\n\n  let beforeLin = srgbToLinDW(bRgb);\n  let afterLin = srgbToLinDW(aRgb);\n\n  let curLin = select(beforeLin, afterLin, isOdd);\n  let nxtLin = select(afterLin, beforeLin, isOdd);\n  let curAlpha = select(bC.a, aC.a, isOdd);\n  let nxtAlpha = select(aC.a, bC.a, isOdd);\n\n  var baseLin = mix(curLin, nxtLin, morphT);\n  let baseAlpha = mix(curAlpha, nxtAlpha, morphT);\n\n  // Circular 4x4 Bayer ordered dot-matrix halftone grid in card-local pixels\n  let cardPx = inp.localPx + vec2<f32>(halfW, halfH);\n  let cellCoord = floor(cardPx / dotSize);\n  let cellUv = fract(cardPx / dotSize) - vec2<f32>(0.5);\n  let bayerVal = bayer4DW(cellCoord);\n  let cellHash = hash21DW(cellCoord);\n  let shimmer = 0.5 + 0.5 * sin(cellHash * 6.2831853 + timeSec * 5.2 + d * 8.5);\n\n  let cardLuma = dot(baseLin, vec3<f32>(0.2126, 0.7152, 0.0722));\n  let lumaMod = 0.76 + 0.34 * (1.0 - abs(cardLuma - 0.52));\n  let threshold = mix(bayerVal, cellHash, 0.22);\n  let dotDrive = clamp(totalField * lumaMod + (shimmer - 0.5) * 0.18 * totalField, 0.0, 1.38);\n  let dotRadius = clamp((dotDrive - threshold * 0.54) * 0.80, 0.0, 0.48);\n\n  let distCell = length(cellUv);\n  let dotAa = max(0.06, 1.15 / dotSize);\n  let dotMask =\n    (1.0 - smoothstep(dotRadius - dotAa, dotRadius + dotAa, distCell)) *\n    smoothstep(0.04, 0.14, dotRadius);\n\n  // Iridescent 5-stop Linear HDR dot spectrum sweeping across wave front & card space\n  let hueT = inp.uv.x * 0.68 + (1.0 - inp.uv.y) * 0.42 + signedDist * 1.15 + cellHash * 0.07 + timeSec * 0.16;\n  let iridLin = samplePaletteDW(hueT);\n  let hdrBoost = 1.24 + 0.58 * waveEnergy + 0.42 * rimEnergy;\n  let dotColor = iridLin * hdrBoost;\n\n  // Subtle contrast bed so iridescent halftone dots stay vivid on both bright white & dark cards\n  let contrastBed = 1.0 - dotMask * clamp(totalField * 0.24, 0.0, 0.28);\n  let dotBlend = clamp(dotMask * clamp(totalField * 1.18, 0.0, 1.0), 0.0, 0.96);\n  baseLin = mix(baseLin * contrastBed, dotColor, dotBlend);\n\n  // Delicate chromatic inner hairline glint along the card bezel while rim shimmer is active\n  let bezelHairline = (1.0 - smoothstep(0.0, 3.0, innerEdgeDist)) * rimEnergy;\n  baseLin = baseLin + iridLin * bezelHairline * 0.55;\n\n  let finalAlpha = clamp(baseAlpha * clipAlpha * nodeOpacity, 0.0, 1.0);\n  if (finalAlpha <= 1e-4) {\n    discard;\n  }\n  return vec4<f32>(baseLin * finalAlpha * emissiveGain, finalAlpha);\n}\n";
/**
 * 3D-transformable UI card (`extends Node3D`) holding two HiDPI HTML/CSS faces (`before` & `after`)
 * with a localized, rounded-rect-clipped RGB chromatic + iridescent dot-matrix dither wave transition
 * rendered directly in WebGPU WGSL (plus a clean Canvas 2D fallback).
 */
export declare class DitherWaveCard extends Node3D {
    readonly type = "ditherWaveCard";
    beforeHtml: string | ((t: number) => string);
    beforeCss: string | ((t: number) => string);
    afterHtml: string | ((t: number) => string);
    afterCss: string | ((t: number) => string);
    cornerRadius: number;
    origin: DitherWaveOrigin;
    palette: DitherWavePalette;
    readonly maxCacheEntries: number;
    readonly progress: Prop<number>;
    readonly waveWidth: Prop<number>;
    readonly dotSize: Prop<number>;
    readonly chromatic: Prop<number>;
    readonly rimShimmer: Prop<number>;
    private readonly rasterizer;
    private readonly beforeState;
    private readonly afterState;
    private disposed;
    constructor(opts: DitherWaveCardOptions);
    getProps(): Prop<any>[];
    /** Animates `progress` from `from` (default `0`) to `to` (default `1`) across a sweeping dither wave. */
    wave(opts?: DitherWaveOptions): Action;
    /** Animates `progress` smoothly to a target value (e.g. `1` then `2` for seamless ping-pong loops). */
    waveTo(to: number, opts?: Omit<DitherWaveOptions, 'from' | 'to'>): Action;
    private evaluateFace;
    private touchCache;
    private putCache;
    private prepareFace;
    private getFaceTextureSource;
    getBeforeDirtyHash(t: number): string;
    getAfterDirtyHash(t: number): string;
    getBeforeTextureSource(t: number): RenderAssetSource | null;
    getAfterTextureSource(t: number): RenderAssetSource | null;
    getDirtyHash(t: number): string | null;
    /** Pre-rasterizes BOTH `before` and `after` HTML/CSS faces so frame 0 is never blank. */
    prepare(t: number): Promise<void>;
    getTextureSource(t: number): RenderAssetSource | null;
    /**
     * Clean Canvas 2D fallback used by `GpuStage3D` when WebGPU is unavailable.
     * Draws rounded-rect-clipped `before`/`after` faces with a sweeping iridescent dot-matrix wave.
     */
    renderFallback2D(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, useLive?: boolean): void;
    dispose(): void;
}
/**
 * Packs `DitherWaveCard` uniforms into a 208-byte (`52`-float) 16-byte-aligned `Float32Array`
 * matching `DITHER_WAVE_CARD_WGSL`'s `DitherWaveUniforms` struct.
 */
export declare function packDitherWaveUniforms(params: PackDitherWaveUniformsParams): Float32Array;
//# sourceMappingURL=ditherWaveCard.d.ts.map