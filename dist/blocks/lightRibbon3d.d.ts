import { Prop } from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
export type LightRibbonMode = 'silk' | 'flare' | 'aurora';
export declare const LIGHT_RIBBON_MODE_INDEX: Record<LightRibbonMode, number>;
/** 40 floats = 160 bytes (1x mat4x4 + 6x vec4, strictly 16-byte aligned). */
export declare const LIGHT_RIBBON_UNIFORM_FLOATS = 40;
export declare const LIGHT_RIBBON_UNIFORM_BYTES: number;
export interface LightRibbon3DOptions extends Node3DOptions {
    /** Analytical volumetric shader mode (default `'silk'`). */
    mode?: LightRibbonMode;
    /** Primary luminous silk/bloom color hex (default `'#1D4ED8'` electric cobalt). */
    primaryColor?: string;
    /** Deep volumetric halo/shadow color hex (default `'#091B4A'` deep midnight blue). */
    secondaryColor?: string;
    /** Specular Fresnel crest / highlight color hex (default `'#60A5FA'` bright icy blue). */
    accentColor?: string;
    /** Manual animation phase offset (default `0`). */
    phase?: number | Prop<number>;
    /** Overall optical radiance multiplier (default `1.0`). */
    intensity?: number | Prop<number>;
    /** Fold curvature / twist modulation (default `1.0`). */
    twist?: number | Prop<number>;
    /** Spatial ribbon width / bloom spread multiplier (default `1.0`). */
    spread?: number | Prop<number>;
    /** Continuous phase drift speed in rad/sec even when `phase` is static (default `0.45`). */
    speed?: number;
}
export interface PackLightRibbonUniformsParams {
    node: LightRibbon3D;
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
 * 100% analytical, banding-free WebGPU WGSL light ribbon & studio flare shader.
 *
 * Modes:
 *  - `0` (`silk`): 3 layered sweeping diagonal folded silky light ribbon sheets with
 *    soft volumetric navy halo, smooth cosine folds, and crisp blue/white Fresnel crests.
 *  - `1` (`flare`): Centered soft cobalt studio light bloom + subtle radial light rays
 *    + delicate horizontal studio streak for intro logo reveals on pitch black.
 *  - `2` (`aurora`): Broad sweeping multi-lobe volumetric ribbon wash for background depth.
 *
 * Includes Interleaved Gradient Noise (IGN) de-banding (`±0.5/255`) for 0-banding H.264 fades.
 */
export declare const LIGHT_RIBBON_3D_WGSL = "\nstruct LightRibbonUniforms {\n  currMVP: mat4x4<f32>,\n  // r0: (halfW, halfH, opacity, emissiveGain)\n  r0: vec4<f32>,\n  // r1: (modeIndex, phase, intensity, twist)\n  r1: vec4<f32>,\n  // r2: (spread, time, speed, frameIndex)\n  r2: vec4<f32>,\n  // primaryLin: (r, g, b, aspect)\n  primaryLin: vec4<f32>,\n  // secondaryLin: (r, g, b, 0)\n  secondaryLin: vec4<f32>,\n  // accentLin: (r, g, b, 0)\n  accentLin: vec4<f32>,\n};\n\n@group(0) @binding(0) var<uniform> u: LightRibbonUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_light_ribbon(@builtin(vertex_index) vid: u32) -> VsOut {\n  var corners = array<vec2<f32>, 6>(\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0,  1.0), vec2<f32>( 1.0, -1.0),\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0, -1.0), vec2<f32>(-1.0, -1.0)\n  );\n  let c = corners[vid];\n  let localPos = vec4<f32>(c.x * u.r0.x, c.y * u.r0.y, 0.0, 1.0);\n  var out: VsOut;\n  out.pos = u.currMVP * localPos;\n  out.uv = vec2<f32>(c.x * 0.5 + 0.5, 0.5 - c.y * 0.5);\n  return out;\n}\n\nfn ignRibbon(px: vec2<f32>, frame: f32) -> f32 {\n  let p = px + vec2<f32>(frame * 5.588238, frame * 2.138923);\n  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));\n}\n\nfn evalSilkSheet(\n  p: vec2<f32>,\n  phase: f32,\n  twist: f32,\n  spread: f32,\n  freq: f32,\n  amp: f32,\n  yShift: f32,\n  widthBase: f32,\n  phaseOffset: f32,\n  primary: vec3<f32>,\n  secondary: vec3<f32>,\n  accent: vec3<f32>\n) -> vec4<f32> {\n  let spine =\n    yShift +\n    amp * sin(p.x * freq + phase + phaseOffset) +\n    amp * 0.42 * cos(p.x * (freq * 1.65) - phase * 0.72 + phaseOffset * 1.7);\n\n  let dy = p.y - spine;\n  let foldCycle = cos(p.x * (1.25 * twist + 0.45) + phase * 0.65 + phaseOffset);\n  let foldPinch = 0.46 + 0.54 * abs(foldCycle);\n  let w = max(0.035, widthBase * foldPinch * spread);\n  let haloW = w * 2.95;\n\n  // Soft volumetric midnight halo\n  let halo = exp(-(dy * dy) / (haloW * haloW));\n  // Silky folded cobalt ribbon body with analytical cylindrical normal shading\n  let normY = clamp(dy / w, -1.0, 1.0);\n  let bodyEnv = exp(-(dy * dy) / (w * w));\n  let cylShade = 0.44 + 0.56 * sqrt(max(0.0, 1.0 - normY * normY));\n  let silkBody = bodyEnv * cylShade * (0.72 + 0.28 * (0.5 + 0.5 * foldCycle));\n\n  // Crisp specular icy-blue/white Fresnel crest shifted gently along the curved ribbon ridge\n  let crestShift = w * 0.24 * sin(p.x * 1.15 * twist + phase * 0.55 + phaseOffset);\n  let crestW = max(0.008, w * 0.16);\n  let crestDist = abs(dy - crestShift) / crestW;\n  let fresnelCrest = exp(-crestDist * crestDist * 1.35) * (0.55 + 0.45 * smoothstep(-0.3, 0.9, foldCycle));\n\n  // Taper slightly toward far left/right ends so ribbons feel suspended in dark space\n  let xTaper = 1.0 - smoothstep(0.68, 1.32, abs(p.x));\n\n  let hotCrestCol = mix(accent, vec3<f32>(0.96, 0.98, 1.0), 0.42);\n  let col =\n    (secondary * halo * 0.95 + primary * silkBody * 1.08 + hotCrestCol * fresnelCrest * 1.22) * xTaper;\n  let alpha = clamp((halo * 0.45 + silkBody * 0.65 + fresnelCrest * 0.50) * xTaper, 0.0, 1.0);\n  return vec4<f32>(col, alpha);\n}\n\n@fragment\nfn fs_light_ribbon(inp: VsOut) -> @location(0) vec4<f32> {\n  let nodeOpacity = u.r0.z;\n  let emissiveGain = u.r0.w;\n  if (nodeOpacity <= 1e-4) {\n    discard;\n  }\n\n  let modeIdx = u.r1.x;\n  let phase = u.r1.y + u.r2.y * u.r2.z;\n  let intensity = max(0.0, u.r1.z);\n  let twist = clamp(u.r1.w, 0.1, 4.0);\n  let spread = clamp(u.r2.x, 0.2, 3.0);\n  let frameIndex = u.r2.w;\n\n  let primary = u.primaryLin.rgb;\n  let secondary = u.secondaryLin.rgb;\n  let accent = u.accentLin.rgb;\n  let aspect = max(0.25, u.primaryLin.w);\n\n  // Seamless soft edge vignette so quad boundaries never show a hard edge in 3D\n  let edgeFade =\n    smoothstep(0.0, 0.14, inp.uv.x) *\n    (1.0 - smoothstep(0.86, 1.0, inp.uv.x)) *\n    smoothstep(0.0, 0.14, inp.uv.y) *\n    (1.0 - smoothstep(0.86, 1.0, inp.uv.y));\n\n  let centered = inp.uv - vec2<f32>(0.5, 0.5);\n  let st = vec2<f32>(centered.x * aspect, centered.y);\n\n  var col = vec3<f32>(0.0);\n  var rawAlpha = 0.0;\n\n  if (modeIdx < 0.5) {\n    // Mode 0: 'silk' \u2014 sweeping diagonal folded 3D-feeling silky light ribbons\n    let ang = -0.34 + 0.06 * sin(phase * 0.35);\n    let ca = cos(ang);\n    let sa = sin(ang);\n    let rot = vec2<f32>(st.x * ca - st.y * sa, st.x * sa + st.y * ca);\n\n    let s0 = evalSilkSheet(\n      rot, phase * 0.92, twist, spread,\n      2.15 * (0.65 + 0.35 * twist), 0.17, -0.04, 0.135, 0.0,\n      primary, secondary, accent\n    );\n    let s1 = evalSilkSheet(\n      rot + vec2<f32>(0.05, 0.02), phase * 1.15, twist * 1.12, spread * 0.88,\n      2.75 * (0.65 + 0.35 * twist), 0.13, 0.07, 0.095, 1.95,\n      mix(primary, accent, 0.25), secondary, accent\n    );\n    let s2 = evalSilkSheet(\n      rot + vec2<f32>(-0.08, -0.03), phase * 0.68, twist * 0.85, spread * 1.24,\n      1.65 * (0.65 + 0.35 * twist), 0.20, -0.10, 0.185, 3.85,\n      mix(secondary, primary, 0.58), secondary, mix(primary, accent, 0.55)\n    );\n\n    col = s0.rgb * 0.92 + s1.rgb * 0.72 + s2.rgb * 0.56;\n    rawAlpha = clamp(s0.a * 0.75 + s1.a * 0.55 + s2.a * 0.45, 0.0, 1.0);\n  } else if (modeIdx < 1.5) {\n    // Mode 1: 'flare' \u2014 centered soft cobalt studio bloom + subtle radial light rays\n    let scaled = vec2<f32>(st.x / (spread * 1.12), st.y / (spread * 0.88));\n    let r = length(scaled);\n    let angle = atan2(scaled.y, scaled.x);\n\n    let deepHalo = exp(-r * r * 4.2);\n    let midBloom = exp(-r * r * 12.0);\n    let hotCore = exp(-r * r * 36.0);\n\n    // Subtle analytical radial light rays drifting smoothly without center aliasing\n    let rayMask = smoothstep(0.03, 0.24, r) * exp(-r * 3.1);\n    let rays =\n      0.5 +\n      0.24 * cos(angle * 6.0 + phase * 0.45 * twist) +\n      0.16 * cos(angle * 10.0 - phase * 0.32 * twist + 1.2) +\n      0.10 * cos(angle * 14.0 + phase * 0.58);\n    let rayGlow = max(0.0, rays) * rayMask * 0.38;\n\n    // Delicate studio horizontal anamorphic streak\n    let streak =\n      exp(-abs(st.y) * (18.0 / spread)) *\n      exp(-abs(st.x) * (2.6 / spread)) *\n      (0.50 + 0.50 * exp(-r * r * 5.0));\n\n    let hotCol = mix(accent, vec3<f32>(0.96, 0.98, 1.0), 0.44);\n    col =\n      secondary * (deepHalo * 1.10 + rayGlow * 0.60) +\n      primary * (midBloom * 0.92 + rayGlow * 0.85 + streak * 0.44) +\n      hotCol * (hotCore * 0.96 + streak * 0.38);\n    rawAlpha = clamp(deepHalo * 0.62 + midBloom * 0.58 + hotCore * 0.62 + streak * 0.30, 0.0, 1.0);\n  } else {\n    // Mode 2: 'aurora' \u2014 broad sweeping multi-lobe volumetric ribbon wash for background depth\n    let sx = st.x / spread;\n    let sy = st.y / spread;\n\n    let w1 = sin(sx * (1.55 * twist) + phase * 0.72) * 0.20 + cos(sx * 0.85 - phase * 0.42) * 0.09;\n    let w2 = cos(sx * (1.20 * twist) - phase * 0.58 + 1.4) * 0.22 - 0.08;\n    let w3 = sin(sx * (2.10 * twist) + phase * 0.94 + 2.8) * 0.13 + 0.12;\n\n    let lobe1 = exp(-pow((sy - w1) / 0.26, 2.0)) * exp(-sx * sx * 0.85);\n    let lobe2 = exp(-pow((sy - w2) / 0.34, 2.0)) * exp(-pow(sx + 0.20, 2.0) * 0.78);\n    let lobe3 = exp(-pow((sy - w3) / 0.16, 2.0)) * exp(-pow(sx - 0.16, 2.0) * 1.15);\n\n    // Gentle volumetric shimmer modulation\n    let shimmer = 0.84 + 0.16 * sin(sx * 3.1 + sy * 2.4 - phase * 0.85);\n    col =\n      (secondary * (lobe1 * 0.78 + lobe2 * 1.05) +\n        primary * (lobe1 * 0.76 + lobe2 * 0.40 + lobe3 * 0.52) +\n        accent * (lobe3 * 0.56 + lobe1 * lobe3 * 0.38)) *\n      shimmer;\n    rawAlpha = clamp((lobe1 * 0.50 + lobe2 * 0.48 + lobe3 * 0.44), 0.0, 1.0);\n  }\n\n  col = col * intensity * edgeFade;\n  let luma = max(col.r, max(col.g, col.b));\n\n  // Interleaved Gradient Noise (IGN) de-banding dither (\u00B10.5/255) for zero 8-bit banding in H.264\n  let dither = (ignRibbon(inp.pos.xy, frameIndex) - 0.5) / 255.0;\n  let ditherMask = smoothstep(0.0, 0.015, luma);\n  let cleanCol = max(col + vec3<f32>(dither * ditherMask), vec3<f32>(0.0));\n\n  let effAlpha = clamp(max(rawAlpha * min(intensity, 1.35), 1.0 - exp(-luma * 2.3)) * edgeFade * nodeOpacity, 0.0, 1.0);\n  if (effAlpha <= 1e-4 && luma <= 1e-5) {\n    discard;\n  }\n\n  return vec4<f32>(cleanCol * nodeOpacity * emissiveGain, effAlpha);\n}\n";
/**
 * 100% analytical, banding-free WebGPU WGSL light ribbon & studio flare backdrop block (`extends Node3D`).
 *
 * Supports three modes:
 *  - `'silk'`: sweeping diagonal folded silky light ribbon curves with Fresnel crests
 *  - `'flare'`: centered soft cobalt studio light bloom + subtle radial light rays
 *  - `'aurora'`: broad sweeping multi-lobe volumetric wash for background depth
 */
export declare class LightRibbon3D extends Node3D {
    readonly type = "lightRibbon3d";
    mode: LightRibbonMode;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    speed: number;
    readonly phase: Prop<number>;
    readonly intensity: Prop<number>;
    readonly twist: Prop<number>;
    readonly spread: Prop<number>;
    constructor(opts?: LightRibbon3DOptions);
    getProps(): Prop<any>[];
    /**
     * Clean analytical Canvas 2D gradient fallback used by `GpuStage3D` when WebGPU is unavailable.
     */
    renderFallback2D(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, useLive?: boolean): void;
}
/**
 * Packs `LightRibbon3D` uniforms into a 160-byte (`40`-float) 16-byte-aligned `Float32Array`
 * matching `LIGHT_RIBBON_3D_WGSL`'s `LightRibbonUniforms` struct.
 */
export declare function packLightRibbonUniforms(params: PackLightRibbonUniformsParams): Float32Array;
//# sourceMappingURL=lightRibbon3d.d.ts.map