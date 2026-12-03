import type { Prop } from '../reactive.js';
import { type BaseStageLook } from './types.js';
export type AsciiColorMode = 'mono' | 'tinted' | 'source';
export declare const ASCII_COLOR_MODE_INDEX: Record<AsciiColorMode, number>;
export interface AsciiLookOptions {
    cellSize?: number | Prop<number>;
    mix?: number | Prop<number>;
    edgeThreshold?: number | Prop<number>;
    colorMode?: AsciiColorMode;
    fgColor?: string | Prop<string>;
    bgColor?: string | Prop<string>;
}
/**
 * Edge-Aligned ASCII Look (M3.2 part 2a).
 *
 * Procedural 5x7 bitmap glyph renderer with 8 luminance density levels (` .:-=+*%@`)
 * and Sobel edge-orientation detection switching to crisp directional `/`, `\`, `|`, `-` glyphs.
 */
export declare class AsciiLook implements BaseStageLook {
    readonly kind: "ascii";
    readonly cellSize: Prop<number>;
    readonly mix: Prop<number>;
    readonly edgeThreshold: Prop<number>;
    readonly colorMode: AsciiColorMode;
    readonly fgColor: Prop<string>;
    readonly bgColor: Prop<string>;
    constructor(opts?: AsciiLookOptions);
    getProps(): Prop<any>[];
}
export declare function asciiLook(opts?: AsciiLookOptions): AsciiLook;
/**
 * Packs `AsciiLook` uniforms into a 16-byte-aligned Float32Array (16 floats = 64 bytes).
 *
 * Layout:
 *  - a0: (width, height, cellSize, mix)
 *  - a1: (edgeThreshold, colorModeIndex, frameIndex, timeSec)
 *  - a2: (fgR, fgG, fgB, 1)
 *  - a3: (bgR, bgG, bgB, 1)
 */
export declare function packAsciiUniforms(look: AsciiLook, width: number, height: number, t: number, frameIndex?: number): Float32Array;
/**
 * Self-contained WebGPU post-process shader for `AsciiLook`.
 * Renders crisp 5x7 procedural bitmap glyphs with Sobel edge-orientation switching (`/`, `\`, `|`, `-`).
 */
export declare const ASCII_POST_WGSL = "\nstruct AsciiUniforms {\n  // a0: (width, height, cellSize, mix)\n  a0: vec4<f32>,\n  // a1: (edgeThreshold, colorModeIndex: 0=mono, 1=tinted, 2=source, frameIndex, timeSec)\n  a1: vec4<f32>,\n  // a2: (fgR, fgG, fgB, 1)\n  a2: vec4<f32>,\n  // a3: (bgR, bgG, bgB, 1)\n  a3: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var hdrTex: texture_2d<f32>;\n@group(0) @binding(2) var<uniform> u: AsciiUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_post(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn linToSrgb(c: vec3<f32>) -> vec3<f32> {\n  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));\n  return select(\n    x * 12.92,\n    1.055 * pow(x, vec3<f32>(1.0 / 2.4)) - vec3<f32>(0.055),\n    x > vec3<f32>(0.0031308)\n  );\n}\n\nfn sampleLum(uv: vec2<f32>) -> f32 {\n  let clamped = clamp(uv, vec2<f32>(0.0005), vec2<f32>(0.9995));\n  let srgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, clamped, 0.0).rgb, vec3<f32>(0.0)));\n  return dot(srgb, vec3<f32>(0.2126, 0.7152, 0.0722));\n}\n\n// 5x7 bitmap glyphs packed as (lo: rows 0..3 in bits 0..19, hi: rows 4..6 in bits 0..14).\n// Row r, col c (0..4 from left) maps to bit (r * 5 + (4 - c)).\nfn glyphBits(glyphId: i32) -> vec2<u32> {\n  switch (glyphId) {\n    case 0:  { return vec2<u32>(0x00000u, 0x0000u); } // ' '\n    case 1:  { return vec2<u32>(0x00000u, 0x0198u); } // '.'\n    case 2:  { return vec2<u32>(0x018C0u, 0x018Cu); } // ':'\n    case 3:  { return vec2<u32>(0x70000u, 0x0000u); } // '-'\n    case 4:  { return vec2<u32>(0x07C00u, 0x003Eu); } // '='\n    case 5:  { return vec2<u32>(0xF9100u, 0x0084u); } // '+'\n    case 6:  { return vec2<u32>(0x57540u, 0x0451u); } // '*'\n    case 7:  { return vec2<u32>(0xFD6B5u, 0x2B5Fu); } // '@'\n    case 8:  { return vec2<u32>(0x21084u, 0x0842u); } // '|' (vertical edge)\n    case 9:  { return vec2<u32>(0xF8000u, 0x0000u); } // '-' (horizontal edge)\n    case 10: { return vec2<u32>(0x22201u, 0x4220u); } // '/' (slash edge)\n    case 11: { return vec2<u32>(0x20850u, 0x0421u); } // '\\' (backslash edge)\n    default: { return vec2<u32>(0x00000u, 0x0000u); }\n  }\n}\n\nfn evalGlyphMask(glyphId: i32, localUv: vec2<f32>) -> f32 {\n  // Leave subtle 1-unit padding around the 5x7 glyph inside the cell\n  let gx = i32(floor(localUv.x * 6.0)) - 0;\n  let gy = i32(floor(localUv.y * 8.0)) - 0;\n  if (gx < 0 || gx >= 5 || gy < 0 || gy >= 7) {\n    return 0.0;\n  }\n  let bits = glyphBits(glyphId);\n  let colBit = u32(4 - gx);\n  if (gy < 4) {\n    let shift = u32(gy * 5) + colBit;\n    return f32((bits.x >> shift) & 1u);\n  }\n  let shift = u32((gy - 4) * 5) + colBit;\n  return f32((bits.y >> shift) & 1u);\n}\n\n@fragment\nfn fs_ascii(inp: VsOut) -> @location(0) vec4<f32> {\n  let dims = max(u.a0.xy, vec2<f32>(1.0));\n  let cellSize = max(4.0, u.a0.z);\n  let mixAmt = clamp(u.a0.w, 0.0, 1.0);\n  let edgeThr = u.a1.x;\n  let colorMode = u.a1.y;\n  let fgCol = u.a2.rgb;\n  let bgCol = u.a3.rgb;\n\n  let origSrgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, inp.uv, 0.0).rgb, vec3<f32>(0.0)));\n  if (mixAmt <= 0.001) {\n    return vec4<f32>(origSrgb, 1.0);\n  }\n\n  let cellCoord = floor(inp.pos.xy / cellSize);\n  let localUv = fract(inp.pos.xy / cellSize);\n  let cellUv = clamp(((cellCoord + vec2<f32>(0.5)) * cellSize) / dims, vec2<f32>(0.0005), vec2<f32>(0.9995));\n  let stepUv = vec2<f32>(cellSize) / dims;\n\n  let cellSrgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, cellUv, 0.0).rgb, vec3<f32>(0.0)));\n  let lum = dot(cellSrgb, vec3<f32>(0.2126, 0.7152, 0.0722));\n\n  // 3x3 Sobel edge detection at cell scale for crisp directional edge glyphs\n  let tl = sampleLum(cellUv + vec2<f32>(-stepUv.x, -stepUv.y));\n  let tc = sampleLum(cellUv + vec2<f32>( 0.0,      -stepUv.y));\n  let tr = sampleLum(cellUv + vec2<f32>( stepUv.x, -stepUv.y));\n  let ml = sampleLum(cellUv + vec2<f32>(-stepUv.x,  0.0));\n  let mr = sampleLum(cellUv + vec2<f32>( stepUv.x,  0.0));\n  let bl = sampleLum(cellUv + vec2<f32>(-stepUv.x,  stepUv.y));\n  let bc = sampleLum(cellUv + vec2<f32>( 0.0,       stepUv.y));\n  let br = sampleLum(cellUv + vec2<f32>( stepUv.x,  stepUv.y));\n\n  let gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;\n  let gy = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;\n  let edgeMag = sqrt(gx * gx + gy * gy) * 0.25;\n\n  var glyphId = clamp(i32(floor(lum * 7.999)), 0, 7);\n  if (edgeMag > edgeThr) {\n    // Tangent direction is perpendicular to gradient (gx, gy)\n    let angle = atan2(gy, gx);\n    let absDeg = abs(angle) * 57.2957795;\n    if (absDeg < 22.5 || absDeg > 157.5) {\n      glyphId = 8; // '|' vertical edge for horizontal gradient\n    } else if (absDeg > 67.5 && absDeg < 112.5) {\n      glyphId = 9; // '-' horizontal edge for vertical gradient\n    } else if ((gx * gy) > 0.0) {\n      glyphId = 10; // '/' diagonal edge\n    } else {\n      glyphId = 11; // '\\' diagonal edge\n    }\n  }\n\n  let mask = evalGlyphMask(glyphId, localUv);\n\n  var inkCol = fgCol;\n  if (colorMode > 1.5) {\n    inkCol = cellSrgb;\n  } else if (colorMode > 0.5) {\n    inkCol = mix(fgCol, cellSrgb, 0.65);\n  }\n\n  let asciiCol = mix(bgCol, inkCol, mask);\n  return vec4<f32>(mix(origSrgb, asciiCol, mixAmt), 1.0);\n}\n";
export type HalftoneColorMode = 'duotone' | 'source';
export declare const HALFTONE_COLOR_MODE_INDEX: Record<HalftoneColorMode, number>;
export interface HalftoneLookOptions {
    cellSize?: number | Prop<number>;
    angle?: number | Prop<number>;
    mix?: number | Prop<number>;
    fgColor?: string | Prop<string>;
    bgColor?: string | Prop<string>;
    colorMode?: HalftoneColorMode;
}
/**
 * Analytical Rotated Halftone Dot-Matrix Look (M3.2 part 2b).
 *
 * Uses rotated screen-space SDF circles with `fwidth`-anti-aliased edges and smooth `mix` blending.
 */
export declare class HalftoneLook implements BaseStageLook {
    readonly kind: "halftone";
    readonly cellSize: Prop<number>;
    readonly angle: Prop<number>;
    readonly mix: Prop<number>;
    readonly fgColor: Prop<string>;
    readonly bgColor: Prop<string>;
    readonly colorMode: HalftoneColorMode;
    constructor(opts?: HalftoneLookOptions);
    getProps(): Prop<any>[];
}
export declare function halftoneLook(opts?: HalftoneLookOptions): HalftoneLook;
/**
 * Packs `HalftoneLook` uniforms into a 16-byte-aligned Float32Array (16 floats = 64 bytes).
 *
 * Layout:
 *  - h0: (width, height, cellSize, angleRad)
 *  - h1: (mix, colorModeIndex, frameIndex, timeSec)
 *  - h2: (fgR, fgG, fgB, 1)
 *  - h3: (bgR, bgG, bgB, 1)
 */
export declare function packHalftoneUniforms(look: HalftoneLook, width: number, height: number, t: number, frameIndex?: number): Float32Array;
/**
 * Self-contained WebGPU post-process shader for `HalftoneLook`.
 * Rotated analytical SDF dot-matrix screen with smooth `fwidth` anti-aliasing.
 */
export declare const HALFTONE_POST_WGSL = "\nstruct HalftoneUniforms {\n  // h0: (width, height, cellSize, angleRad)\n  h0: vec4<f32>,\n  // h1: (mix, colorModeIndex: 0=duotone, 1=source, frameIndex, timeSec)\n  h1: vec4<f32>,\n  // h2: (fgR, fgG, fgB, 1)\n  h2: vec4<f32>,\n  // h3: (bgR, bgG, bgB, 1)\n  h3: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var hdrTex: texture_2d<f32>;\n@group(0) @binding(2) var<uniform> u: HalftoneUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_post(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn linToSrgb(c: vec3<f32>) -> vec3<f32> {\n  let x = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));\n  return select(\n    x * 12.92,\n    1.055 * pow(x, vec3<f32>(1.0 / 2.4)) - vec3<f32>(0.055),\n    x > vec3<f32>(0.0031308)\n  );\n}\n\n@fragment\nfn fs_halftone(inp: VsOut) -> @location(0) vec4<f32> {\n  let dims = max(u.h0.xy, vec2<f32>(1.0));\n  let cellSize = max(2.0, u.h0.z);\n  let angle = u.h0.w;\n  let mixAmt = clamp(u.h1.x, 0.0, 1.0);\n  let colorMode = u.h1.y;\n  let fgCol = u.h2.rgb;\n  let bgCol = u.h3.rgb;\n\n  let origSrgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, inp.uv, 0.0).rgb, vec3<f32>(0.0)));\n  if (mixAmt <= 0.001) {\n    return vec4<f32>(origSrgb, 1.0);\n  }\n\n  let c = cos(angle);\n  let s = sin(angle);\n  let px = inp.pos.xy - dims * 0.5;\n  let rotPx = vec2<f32>(px.x * c - px.y * s, px.x * s + px.y * c);\n  let gridCoord = rotPx / cellSize;\n  let cellIdx = floor(gridCoord);\n  let cellCenterRot = (cellIdx + vec2<f32>(0.5)) * cellSize;\n  let cellCenterPx = vec2<f32>(\n    cellCenterRot.x * c + cellCenterRot.y * s,\n    -cellCenterRot.x * s + cellCenterRot.y * c\n  ) + dims * 0.5;\n  let sampleUv = clamp(cellCenterPx / dims, vec2<f32>(0.0005), vec2<f32>(0.9995));\n\n  let cellSrgb = linToSrgb(max(textureSampleLevel(hdrTex, samp, sampleUv, 0.0).rgb, vec3<f32>(0.0)));\n  let lum = dot(cellSrgb, vec3<f32>(0.2126, 0.7152, 0.0722));\n\n  let local = fract(gridCoord) - vec2<f32>(0.5);\n  let dist = length(local);\n  // Larger ink dot for darker regions (print halftone convention)\n  let radius = sqrt(clamp(1.0 - lum, 0.0, 1.0)) * 0.62;\n  let aa = max(fwidth(dist), 0.025);\n  let dotMask = 1.0 - smoothstep(radius - aa, radius + aa, dist);\n\n  let dotCol = select(fgCol, cellSrgb, colorMode > 0.5);\n  let halftoneCol = mix(bgCol, dotCol, dotMask);\n  return vec4<f32>(mix(origSrgb, halftoneCol, mixAmt), 1.0);\n}\n";
//# sourceMappingURL=glyph.d.ts.map