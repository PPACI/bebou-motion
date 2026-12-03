import type { Prop } from '../reactive.js';
import { type BaseStageLook } from './types.js';
export type DitherMode = 'bayer2' | 'bayer4' | 'bayer8' | 'blueNoise';
export type DitherPalettePreset = 'mac1bit' | 'nothingRed' | 'blueprint' | 'paperInk';
export declare const DITHER_PALETTES: Record<DitherPalettePreset, readonly string[]>;
export declare const DITHER_MODE_INDEX: Record<DitherMode, number>;
export interface DitherLookOptions {
    mode?: DitherMode;
    palette?: DitherPalettePreset | readonly string[];
    mix?: number | Prop<number>;
    cellSize?: number | Prop<number>;
    contrast?: number | Prop<number>;
}
/**
 * Design-Engineer Bayer / Blue-Noise Dither look (M3.2 part 1).
 *
 * Resolution-locked screen-space cell snapping eliminates shimmering on slow pans,
 * while smooth `mix` (0..1) blends cleanly from full-color HDR into crisp ordered dither.
 */
export declare class DitherLook implements BaseStageLook {
    readonly kind: "dither";
    readonly mode: DitherMode;
    readonly palette: string[];
    readonly mix: Prop<number>;
    readonly cellSize: Prop<number>;
    readonly contrast: Prop<number>;
    constructor(opts?: DitherLookOptions);
    getProps(): Prop<any>[];
}
export declare function ditherLook(opts?: DitherLookOptions): DitherLook;
/** Pure deterministic ordered-dither threshold in `[0, 1)` matching `DITHER_POST_WGSL`. */
export declare function evaluateDitherThreshold(x: number, y: number, mode: DitherMode): number;
/**
 * Pure TypeScript CPU reference matching `DITHER_POST_WGSL` for deterministic unit testing.
 * Maps input luminance `[0..1]` at cell `(x, y)` to one of the 2–4 palette hex colors.
 */
export declare function evaluateDitherPixel(lum: number, x: number, y: number, mode: DitherMode, palette: readonly string[]): string;
/**
 * Packs `DitherLook` uniforms into a 16-byte-aligned Float32Array (28 floats = 112 bytes).
 *
 * Layout:
 *  - d0: (width, height, cellSize, mix)
 *  - d1: (modeIndex, paletteCount, contrast, frameIndex)
 *  - d2: (timeSec, 0, 0, 0)
 *  - c0..c3: 4 sRGB palette colors `(r, g, b, 1)`
 */
export declare function packDitherUniforms(look: DitherLook, width: number, height: number, t: number, frameIndex?: number): Float32Array;
/**
 * Self-contained WebGPU post-process shader for `DitherLook`.
 * Supports `bayer2`, `bayer4`, `bayer8` (recursive bit-interleaved), and `blueNoise` (spatial IGN),
 * with resolution-locked screen-space cell snapping and smooth `mix` (0..1) blending.
 */
export declare const DITHER_POST_WGSL = "\nstruct DitherUniforms {\n  // d0: (width, height, cellSize, mix)\n  d0: vec4<f32>,\n  // d1: (modeIndex: 0=bayer2, 1=bayer4, 2=bayer8, 3=blueNoise; paletteCount; contrast; frameIndex)\n  d1: vec4<f32>,\n  // d2: (timeSec, 0, 0, 0)\n  d2: vec4<f32>,\n  // 4 sRGB palette colors\n  c0: vec4<f32>,\n  c1: vec4<f32>,\n  c2: vec4<f32>,\n  c3: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var hdrTex: texture_2d<f32>;\n@group(0) @binding(2) var<uniform> u: DitherUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_post(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn linToSrgb(c: vec3<f32>) -> vec3<f32> {\n  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));\n  return select(\n    x * 12.92,\n    1.055 * pow(x, vec3<f32>(1.0 / 2.4)) - vec3<f32>(0.055),\n    x > vec3<f32>(0.0031308)\n  );\n}\n\nfn bayer2Bit(x: u32, y: u32) -> u32 {\n  return (((x & 1u) ^ (y & 1u)) << 1u) | (y & 1u);\n}\n\nfn evalBayer2(cell: vec2<u32>) -> f32 {\n  let v = bayer2Bit(cell.x, cell.y);\n  return (f32(v) + 0.5) / 4.0;\n}\n\nfn evalBayer4(cell: vec2<u32>) -> f32 {\n  let v = bayer2Bit(cell.x >> 1u, cell.y >> 1u) + 4u * bayer2Bit(cell.x, cell.y);\n  return (f32(v) + 0.5) / 16.0;\n}\n\nfn evalBayer8(cell: vec2<u32>) -> f32 {\n  let v =\n    bayer2Bit(cell.x >> 2u, cell.y >> 2u) +\n    4u * bayer2Bit(cell.x >> 1u, cell.y >> 1u) +\n    16u * bayer2Bit(cell.x, cell.y);\n  return (f32(v) + 0.5) / 64.0;\n}\n\nfn evalBlueNoise(cellF: vec2<f32>) -> f32 {\n  return fract(52.9829189 * fract(dot(cellF, vec2<f32>(0.06711056, 0.00583715))));\n}\n\nfn paletteColor(idx: i32) -> vec3<f32> {\n  if (idx <= 0) { return u.c0.rgb; }\n  if (idx == 1) { return u.c1.rgb; }\n  if (idx == 2) { return u.c2.rgb; }\n  return u.c3.rgb;\n}\n\n@fragment\nfn fs_dither(inp: VsOut) -> @location(0) vec4<f32> {\n  let dims = max(u.d0.xy, vec2<f32>(1.0));\n  let cellSize = max(1.0, u.d0.z);\n  let mixAmt = clamp(u.d0.w, 0.0, 1.0);\n  let modeIdx = u.d1.x;\n  let palCount = clamp(u.d1.y, 2.0, 4.0);\n  let contrast = u.d1.z;\n\n  let origLin = max(textureSampleLevel(hdrTex, samp, inp.uv, 0.0).rgb, vec3<f32>(0.0));\n  let origSrgb = linToSrgb(origLin);\n\n  if (mixAmt <= 0.001) {\n    return vec4<f32>(origSrgb, 1.0);\n  }\n\n  // Resolution-locked screen-space cell snapping (zero shimmer on slow camera pans)\n  let cellF = floor(inp.pos.xy / cellSize);\n  let cellU = vec2<u32>(max(cellF, vec2<f32>(0.0)));\n  let sampleUv = clamp(((cellF + vec2<f32>(0.5)) * cellSize) / dims, vec2<f32>(0.0005), vec2<f32>(0.9995));\n  let cellLin = max(textureSampleLevel(hdrTex, samp, sampleUv, 0.0).rgb, vec3<f32>(0.0));\n  let cellSrgb = linToSrgb(cellLin);\n\n  let rawLum = dot(cellSrgb, vec3<f32>(0.2126, 0.7152, 0.0722));\n  let lum = clamp((rawLum - 0.5) * contrast + 0.5, 0.0, 1.0);\n\n  var threshold = 0.5;\n  if (modeIdx < 0.5) {\n    threshold = evalBayer2(cellU);\n  } else if (modeIdx < 1.5) {\n    threshold = evalBayer4(cellU);\n  } else if (modeIdx < 2.5) {\n    threshold = evalBayer8(cellU);\n  } else {\n    threshold = evalBlueNoise(cellF);\n  }\n\n  let levels = max(1.0, palCount - 1.0);\n  let ditheredLum = clamp(lum + (threshold - 0.5) / levels, 0.0, 1.0);\n  let idx = clamp(i32(floor(ditheredLum * levels + 0.5)), 0, i32(levels));\n  let ditherCol = paletteColor(idx);\n\n  return vec4<f32>(mix(origSrgb, ditherCol, mixAmt), 1.0);\n}\n";
//# sourceMappingURL=dither.d.ts.map