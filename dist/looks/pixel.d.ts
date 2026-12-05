import type { Prop } from '../reactive.js';
import { type BaseStageLook } from './types.js';
export type PixelPalettePreset = 'amberP3' | 'greenP1' | 'gameboy' | 'pico8' | 'snes' | 'none';
export type LuminancePaletteName = 'amberP3' | 'greenP1' | 'gameboy';
export declare const PIXEL_PALETTES: Record<LuminancePaletteName | 'pico8', readonly string[]>;
export declare const PIXEL_PALETTE_PRESET_INDEX: Record<PixelPalettePreset, number>;
export interface PixelCrtOptions {
    enabled?: boolean;
    scanlines?: number;
    mask?: number;
    curvature?: number;
    bloom?: number;
}
export interface ResolvedPixelCrt {
    enabled: boolean;
    scanlines: number;
    mask: number;
    curvature: number;
    bloom: number;
}
export interface PixelLookOptions {
    virtualHeight?: number;
    palette?: PixelPalettePreset;
    outline?: number | Prop<number>;
    dither?: number | Prop<number>;
    mix?: number | Prop<number>;
    crt?: boolean | PixelCrtOptions;
}
/**
 * Pre-Projected Crisp Low-Res Pixel & Physical Sony PVM CRT Look (M3.3).
 *
 * Computes exact integer-snapped virtual framebuffer dimensions (e.g. 480x270 for 16:9),
 * performs crisp nearest-neighbor virtual-pixel sampling, 1-texel silhouette outlines,
 * authentic luminance-mapped phosphor/handheld palettes (`amberP3`, `greenP1`, `gameboy`),
 * and optional post-upscale physical Sony PVM aperture grille + scanlines + curvature.
 */
export declare class PixelLook implements BaseStageLook {
    readonly kind: "pixel";
    readonly virtualHeight: number;
    readonly palette: PixelPalettePreset;
    readonly outline: Prop<number>;
    readonly dither: Prop<number>;
    readonly mix: Prop<number>;
    readonly crt: ResolvedPixelCrt;
    constructor(opts?: PixelLookOptions);
    /** Returns exact integer-snapped virtual framebuffer dimensions (e.g. 1920x1080 -> 480x270). */
    getVirtualDimensions(outputWidth: number, outputHeight: number): {
        width: number;
        height: number;
    };
    getProps(): Prop<any>[];
}
export declare function pixelLook(opts?: PixelLookOptions): PixelLook;
/**
 * Pure TypeScript CPU reference for authentic Rec.709 luminance-mapped 4-tone palettes
 * (`amberP3`, `greenP1`, `gameboy`) matching `PIXEL_POST_WGSL`.
 *
 * Maps RGB `[0..1]` via luminance to discrete phosphor/LCD stops (never naive RGB tinting).
 */
export declare function mapLuminancePalette(r: number, g: number, b: number, palette: LuminancePaletteName | readonly string[]): string;
/**
 * Packs `PixelLook` uniforms into a 16-byte-aligned Float32Array (16 floats = 64 bytes).
 *
 * Layout:
 *  - p0: (outWidth, outHeight, virtualW, virtualH)
 *  - p1: (paletteIndex, outline, dither, mix)
 *  - p2: (crtEnabled, scanlines, mask, curvature)
 *  - p3: (crtBloom, frameIndex, timeSec, 0)
 */
export declare function packPixelUniforms(look: PixelLook, outputWidth: number, outputHeight: number, t: number, frameIndex?: number): Float32Array;
/**
 * Self-contained WebGPU post-process shader for `PixelLook`.
 * Implements crisp nearest-neighbor virtual-pixel sampling, 1-texel silhouette outlines,
 * authentic luminance-mapped `amberP3` / `greenP1` / `gameboy` / `pico8` / `snes` palettes,
 * and optional post-upscale physical Sony PVM CRT aperture grille + scanlines + curvature.
 */
export declare const PIXEL_POST_WGSL = "\nstruct PixelUniforms {\n  // p0: (outWidth, outHeight, virtualW, virtualH)\n  p0: vec4<f32>,\n  // p1: (paletteIndex: 0=none, 1=snes, 2=pico8, 3=gameboy, 4=amberP3, 5=greenP1; outline; dither; mix)\n  p1: vec4<f32>,\n  // p2: (crtEnabled, scanlines, mask, curvature)\n  p2: vec4<f32>,\n  // p3: (crtBloom, frameIndex, timeSec, 0)\n  p3: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var hdrTex: texture_2d<f32>;\n@group(0) @binding(2) var<uniform> u: PixelUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_post(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn linToSrgb(c: vec3<f32>) -> vec3<f32> {\n  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));\n  return select(\n    x * 12.92,\n    1.055 * pow(x, vec3<f32>(1.0 / 2.4)) - vec3<f32>(0.055),\n    x > vec3<f32>(0.0031308)\n  );\n}\n\nfn bayer2Bit(x: u32, y: u32) -> u32 {\n  return (((x & 1u) ^ (y & 1u)) << 1u) | (y & 1u);\n}\n\nfn bayer4Centered(cell: vec2<u32>) -> f32 {\n  let v = bayer2Bit(cell.x >> 1u, cell.y >> 1u) + 4u * bayer2Bit(cell.x, cell.y);\n  return (f32(v) + 0.5) / 16.0 - 0.5;\n}\n\nfn crispPixelSample(uv: vec2<f32>, vDims: vec2<f32>) -> vec3<f32> {\n  let cell = floor(clamp(uv, vec2<f32>(0.0), vec2<f32>(0.99999)) * vDims);\n  let snappedUv = clamp((cell + vec2<f32>(0.5)) / vDims, vec2<f32>(0.0005), vec2<f32>(0.9995));\n  let lin = max(textureSampleLevel(hdrTex, samp, snappedUv, 0.0).rgb, vec3<f32>(0.0));\n  return linToSrgb(lin);\n}\n\nfn mapAmberP3(col: vec3<f32>, ditherOff: f32) -> vec3<f32> {\n  let lum = clamp(dot(col, vec3<f32>(0.2126, 0.7152, 0.0722)) + ditherOff * 0.22, 0.0, 1.0);\n  let idx = clamp(i32(floor(lum * 4.0)), 0, 3);\n  if (idx == 0) { return vec3<f32>(0.102, 0.039, 0.000); } // #1A0A00\n  if (idx == 1) { return vec3<f32>(0.561, 0.259, 0.000); } // #8F4200\n  if (idx == 2) { return vec3<f32>(1.000, 0.690, 0.000); } // #FFB000\n  return vec3<f32>(1.000, 0.941, 0.659);                   // #FFF0A8\n}\n\nfn mapGreenP1(col: vec3<f32>, ditherOff: f32) -> vec3<f32> {\n  let lum = clamp(dot(col, vec3<f32>(0.2126, 0.7152, 0.0722)) + ditherOff * 0.22, 0.0, 1.0);\n  let idx = clamp(i32(floor(lum * 4.0)), 0, 3);\n  if (idx == 0) { return vec3<f32>(0.016, 0.102, 0.031); } // #041A08\n  if (idx == 1) { return vec3<f32>(0.078, 0.431, 0.141); } // #146E24\n  if (idx == 2) { return vec3<f32>(0.200, 1.000, 0.333); } // #33FF55\n  return vec3<f32>(0.784, 1.000, 0.816);                   // #C8FFD0\n}\n\nfn mapGameboy(col: vec3<f32>, ditherOff: f32) -> vec3<f32> {\n  let lum = clamp(dot(col, vec3<f32>(0.2126, 0.7152, 0.0722)) + ditherOff * 0.22, 0.0, 1.0);\n  let idx = clamp(i32(floor(lum * 4.0)), 0, 3);\n  if (idx == 0) { return vec3<f32>(0.059, 0.220, 0.059); } // #0F380F\n  if (idx == 1) { return vec3<f32>(0.188, 0.384, 0.188); } // #306230\n  if (idx == 2) { return vec3<f32>(0.545, 0.675, 0.059); } // #8BAC0F\n  return vec3<f32>(0.608, 0.737, 0.059);                   // #9BBC0F\n}\n\nfn mapPico8(col: vec3<f32>) -> vec3<f32> {\n  var pal = array<vec3<f32>, 16>(\n    vec3<f32>(0.000, 0.000, 0.000), vec3<f32>(0.114, 0.169, 0.325),\n    vec3<f32>(0.494, 0.145, 0.325), vec3<f32>(0.000, 0.529, 0.318),\n    vec3<f32>(0.671, 0.322, 0.212), vec3<f32>(0.373, 0.341, 0.310),\n    vec3<f32>(0.761, 0.765, 0.780), vec3<f32>(1.000, 0.945, 0.910),\n    vec3<f32>(1.000, 0.000, 0.302), vec3<f32>(1.000, 0.639, 0.000),\n    vec3<f32>(1.000, 0.925, 0.153), vec3<f32>(0.000, 0.894, 0.212),\n    vec3<f32>(0.161, 0.678, 1.000), vec3<f32>(0.514, 0.463, 0.612),\n    vec3<f32>(1.000, 0.467, 0.659), vec3<f32>(1.000, 0.800, 0.667)\n  );\n  var best = pal[0];\n  var bestDist = 1e9;\n  for (var i: i32 = 0; i < 16; i = i + 1) {\n    let d = col - pal[i];\n    let dist = dot(d, d);\n    if (dist < bestDist) {\n      bestDist = dist;\n      best = pal[i];\n    }\n  }\n  return best;\n}\n\nfn applyBarrelCurvature(uv: vec2<f32>, k: f32) -> vec2<f32> {\n  if (k <= 0.001) { return uv; }\n  let c = uv * 2.0 - vec2<f32>(1.0);\n  let r2 = dot(c, c);\n  let warped = c * (1.0 + k * 0.22 * r2);\n  return warped * 0.5 + vec2<f32>(0.5);\n}\n\n@fragment\nfn fs_pixel(inp: VsOut) -> @location(0) vec4<f32> {\n  let outDims = max(u.p0.xy, vec2<f32>(1.0));\n  let vDims = max(u.p0.zw, vec2<f32>(16.0));\n  let palIdx = u.p1.x;\n  let outlineAmt = clamp(u.p1.y, 0.0, 1.0);\n  let ditherAmt = clamp(u.p1.z, 0.0, 1.0);\n  let mixAmt = clamp(u.p1.w, 0.0, 1.0);\n\n  let crtEnabled = u.p2.x > 0.5;\n  let scanlineAmt = clamp(u.p2.y, 0.0, 1.0);\n  let maskAmt = clamp(u.p2.z, 0.0, 1.0);\n  let curvature = clamp(u.p2.w, 0.0, 0.5);\n  let crtBloom = clamp(u.p3.x, 0.0, 1.5);\n\n  let origSrgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, inp.uv, 0.0).rgb, vec3<f32>(0.0)));\n  if (mixAmt <= 0.001) {\n    return vec4<f32>(origSrgb, 1.0);\n  }\n\n  let sampleUv = select(inp.uv, applyBarrelCurvature(inp.uv, curvature), crtEnabled);\n  let inBounds = sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0;\n  if (!inBounds) {\n    return vec4<f32>(mix(origSrgb, vec3<f32>(0.012, 0.012, 0.016), mixAmt), 1.0);\n  }\n\n  let cellF = floor(sampleUv * vDims);\n  let cellU = vec2<u32>(max(cellF, vec2<f32>(0.0)));\n  let stepUv = vec2<f32>(1.0) / vDims;\n\n  let raw = crispPixelSample(sampleUv, vDims);\n  let b = bayer4Centered(cellU) * ditherAmt;\n\n  var col = raw;\n  if (palIdx > 4.5) {\n    col = mapGreenP1(raw, b);\n  } else if (palIdx > 3.5) {\n    col = mapAmberP3(raw, b);\n  } else if (palIdx > 2.5) {\n    col = mapGameboy(raw, b);\n  } else if (palIdx > 1.5) {\n    col = mapPico8(clamp(raw + vec3<f32>(b * 0.16), vec3<f32>(0.0), vec3<f32>(1.0)));\n  } else if (palIdx > 0.5) {\n    // Authentic 15-bit SNES RGB555 quantization (31 steps per channel)\n    let q = clamp(raw + vec3<f32>(b / 31.0), vec3<f32>(0.0), vec3<f32>(1.0));\n    col = floor(q * 31.0 + 0.5) / 31.0;\n  }\n\n  // 1-texel virtual-grid silhouette outline detection\n  if (outlineAmt > 0.01) {\n    let cL = crispPixelSample(sampleUv + vec2<f32>(-stepUv.x, 0.0), vDims);\n    let cR = crispPixelSample(sampleUv + vec2<f32>( stepUv.x, 0.0), vDims);\n    let cU = crispPixelSample(sampleUv + vec2<f32>(0.0, -stepUv.y), vDims);\n    let cD = crispPixelSample(sampleUv + vec2<f32>(0.0,  stepUv.y), vDims);\n    let diff = max(max(length(raw - cL), length(raw - cR)), max(length(raw - cU), length(raw - cD)));\n    let edge = smoothstep(0.22, 0.48, diff);\n    var inkCol = vec3<f32>(0.04, 0.03, 0.06);\n    if (palIdx > 4.5) {\n      inkCol = vec3<f32>(0.016, 0.102, 0.031);\n    } else if (palIdx > 3.5) {\n      inkCol = vec3<f32>(0.102, 0.039, 0.000);\n    } else if (palIdx > 2.5) {\n      inkCol = vec3<f32>(0.059, 0.220, 0.059);\n    }\n    col = mix(col, inkCol, edge * outlineAmt * 0.78);\n  }\n\n  // Optional post-upscale physical Sony PVM CRT stage\n  if (crtEnabled) {\n    // Beam-modulated scanlines (brighter phosphors widen the electron beam)\n    let vFrac = fract(sampleUv.y * vDims.y);\n    let scanDist = abs(vFrac - 0.5) * 2.0;\n    let lum = dot(col, vec3<f32>(0.2126, 0.7152, 0.0722));\n    let beamWidth = mix(0.62, 0.96, lum);\n    let scanMask = 1.0 - smoothstep(beamWidth * 0.45, beamWidth, scanDist);\n    col = col * mix(1.0, 0.42 + 0.68 * scanMask, scanlineAmt);\n\n    // Sony PVM RGB phosphor aperture grille triad mask\n    let triad = i32(floor(inp.pos.x)) % 3;\n    var grille = vec3<f32>(1.0);\n    if (triad == 0) {\n      grille = vec3<f32>(1.14, 0.86, 0.86);\n    } else if (triad == 1) {\n      grille = vec3<f32>(0.86, 1.14, 0.86);\n    } else {\n      grille = vec3<f32>(0.86, 0.86, 1.14);\n    }\n    col = col * mix(vec3<f32>(1.0), grille, maskAmt);\n\n    // Subtle phosphor bloom halo\n    if (crtBloom > 0.01) {\n      let bL = crispPixelSample(sampleUv + vec2<f32>(-stepUv.x, 0.0), vDims);\n      let bR = crispPixelSample(sampleUv + vec2<f32>( stepUv.x, 0.0), vDims);\n      let bU = crispPixelSample(sampleUv + vec2<f32>(0.0, -stepUv.y), vDims);\n      let bD = crispPixelSample(sampleUv + vec2<f32>(0.0,  stepUv.y), vDims);\n      let halo = (bL + bR + bU + bD) * 0.25;\n      col = clamp(col + halo * halo * crtBloom * 0.35, vec3<f32>(0.0), vec3<f32>(1.0));\n    }\n\n    // Subtle CRT glass reflection sheen + corner bezel vignette\n    let centered = sampleUv - vec2<f32>(0.5);\n    let vig = 1.0 - smoothstep(0.42, 0.76, length(centered));\n    let sheen = smoothstep(0.55, 1.0, 1.0 - length(sampleUv - vec2<f32>(0.24, 0.16))) * 0.035;\n    col = clamp(col * (0.88 + 0.12 * vig) + vec3<f32>(sheen), vec3<f32>(0.0), vec3<f32>(1.0));\n  }\n\n  return vec4<f32>(mix(origSrgb, col, mixAmt), 1.0);\n}\n";
//# sourceMappingURL=pixel.d.ts.map