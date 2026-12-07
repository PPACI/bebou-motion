import { Prop, type Action, type EaseSpec, type TweenOptions } from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
export type LegacyLiquidGlassMaterial = 'liquidGlass' | 'frostedCrystal' | 'obsidianGlass' | 'titaniumGlass';
export type CuratedLiquidGlassMaterial = 'clear' | 'frosted' | 'liquid' | 'satin' | 'smoked' | 'amber' | 'pearl' | 'obsidian' | 'chrome' | 'aluminium';
export type LiquidGlassMaterial = LegacyLiquidGlassMaterial | CuratedLiquidGlassMaterial;
export type LiquidGlassLayout = 'die' | 'card' | 'specimen' | 'none';
export declare const LIQUID_GLASS_MATERIAL_INDEX: Record<LiquidGlassMaterial, number>;
export interface LiquidGlassMaterialDefaults {
    frost: number;
    tint: string;
    tintStrength: number;
    saturation: number;
    ior: number;
    dispersion: number;
    refractionStrength: number;
    theme: 'dark' | 'light';
}
export interface LiquidGlassMaterialPreset extends LiquidGlassMaterialDefaults {
    id: CuratedLiquidGlassMaterial;
    index: number;
    indexLabel: string;
    name: string;
    category: 'glass' | 'metal';
    specSummary: string;
    cssSnippet: string;
}
export declare const LIQUID_GLASS_MATERIAL_PRESETS: readonly LiquidGlassMaterialPreset[];
export declare function getLiquidGlassMaterialDefaults(material: LiquidGlassMaterial): LiquidGlassMaterialDefaults;
export declare function getLiquidGlassMaterialByIndex(index: number): LiquidGlassMaterial;
/** 76 floats = 304 bytes (3x mat4x4 + 7x vec4, strictly 16-byte aligned). */
export declare const LIQUID_GLASS_UNIFORM_FLOATS = 76;
export declare const LIQUID_GLASS_UNIFORM_BYTES: number;
export interface LiquidGlassFaceContent {
    kicker?: string;
    title?: string;
    subtitle?: string;
    pills?: string[];
    accent?: string;
    layout?: LiquidGlassLayout;
    indexLabel?: string;
    theme?: 'dark' | 'light';
}
export interface LiquidGlassFlipTarget extends LiquidGlassFaceContent {
    material?: LiquidGlassMaterial;
    width?: number;
    height?: number;
    depth?: number;
    rotY?: number;
    rotX?: number;
    x?: number;
    y?: number;
    z?: number;
    /** Number of full 360-degree spin turns around Y during the physical flip (default `1`) */
    turns?: number;
}
export interface LiquidGlass3DOptions extends Node3DOptions {
    /** Optical slab material preset (default `'liquidGlass'`). */
    material?: LiquidGlassMaterial;
    /** Physical 3D slab thickness in world units (default `88`). */
    depth?: number;
    /** Outer rounded-square corner radius in world units (default `92`). */
    cornerRadius?: number;
    /** 3D chamfer/edge fillet radius in world units (default `24`). */
    bevel?: number;
    /** Index of refraction `1.05..2.2` (defaults to material preset). */
    ior?: number;
    /** RGB chromatic dispersion `0..1` (defaults to material preset). */
    dispersion?: number;
    /** Frosted center blur `0..1` (defaults to material preset). */
    frost?: number;
    /** Background Snell bend multiplier `0..2` (defaults to material preset). */
    refractionStrength?: number;
    /** Backdrop saturation multiplier `0.2..2.5` applied before tint blending (defaults to material preset). */
    saturation?: number;
    /** Body tint/veil opacity strength `0..1` (defaults to material preset). */
    tintStrength?: number;
    /** Subtle optical glass body tint hex (defaults to material preset). */
    tint?: string;
    /** Accent color hex for die core, etched kicker, and edge bounce (default `'#F97316'`). */
    accent?: string;
    /** Etched front-face layout (`'die'`, `'card'`, `'specimen'`, or `'none'`). */
    layout?: LiquidGlassLayout;
    /** Optional bottom-right monospace index label for `'specimen'` layout (e.g. `'01'`). */
    indexLabel?: string;
    /** Optional uppercase tracked kicker text above title. */
    kicker?: string;
    /** Optional hero title etched on the front face. */
    title?: string;
    /** Optional subtitle etched below title. */
    subtitle?: string;
    /** Optional pills rendered along the bottom edge in card layout. */
    pills?: string[];
    /** Optional alternate etched face revealed seamlessly via `flipTo()`. */
    backFace?: LiquidGlassFaceContent;
    /** Etched ink theme on front face (`'light'` = bright white ink, `'dark'` = deep dark ink). */
    theme?: 'dark' | 'light';
}
export interface LiquidGlassRevealOptions {
    duration?: number;
    fromZ?: number;
    fromRotY?: number;
    fromRotX?: number;
    fromScale?: number;
    ease?: EaseSpec;
    delay?: number;
}
export interface PackLiquidGlassUniformsParams {
    node: LiquidGlass3D;
    invVP: Mat4;
    invModel: Mat4;
    model: Mat4;
    cameraPos: readonly [number, number, number];
    time: number;
    width?: number;
    height?: number;
    opacity?: number;
    emissiveGain?: number;
    frameIndex?: number;
    viewportAspect?: number;
    useLive?: boolean;
}
/**
 * Analytical WebGPU raymarched 3D Liquid Glass, Frosted Crystal, & Machined Metal Slab shader.
 *
 * Strictly uses `textureSampleLevel(..., 0.0)` everywhere (zero implicit derivatives)
 * and monotonic `smoothstep(low, high, x)` ranges for cross-platform WGSL spec compliance.
 */
export declare const LIQUID_GLASS_3D_WGSL = "\nstruct LiquidGlassUniforms {\n  invVP: mat4x4<f32>,\n  invModel: mat4x4<f32>,\n  model: mat4x4<f32>,\n  // (camX, camY, camZ, timeSec)\n  camPosTime: vec4<f32>,\n  // (halfW, halfH, halfD, cornerRadius)\n  boxDims: vec4<f32>,\n  // (bevel, ior, dispersion, frost)\n  optics0: vec4<f32>,\n  // (refractionStrength, opacity, emissiveGain, materialIndex)\n  optics1: vec4<f32>,\n  // (tintLinR, tintLinG, tintLinB, frameIndex)\n  tintRgba: vec4<f32>,\n  // (accentLinR, accentLinG, accentLinB, viewportAspect)\n  accentRgba: vec4<f32>,\n  // (saturation, tintStrength, specimenMode, 0.0)\n  optics2: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var refractTex: texture_2d<f32>;\n@group(0) @binding(2) var labelTex: texture_2d<f32>;\n@group(0) @binding(3) var<uniform> u: LiquidGlassUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_glass(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn ignGlass(px: vec2<f32>, frame: f32) -> f32 {\n  let p = px + vec2<f32>(frame * 5.588238, frame * 2.138923);\n  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));\n}\n\nfn hash11(x: f32) -> f32 {\n  return fract(sin(x * 127.1 + 311.7) * 43758.5453123);\n}\n\nfn brushNoise1D(x: f32) -> f32 {\n  let i = floor(x);\n  let f = fract(x);\n  let uSmooth = f * f * (3.0 - 2.0 * f);\n  return mix(hash11(i), hash11(i + 1.0), uSmooth);\n}\n\nfn applySaturation(col: vec3<f32>, sat: f32) -> vec3<f32> {\n  let luma = dot(col, vec3<f32>(0.2126, 0.7152, 0.0722));\n  let boosted = max(mix(vec3<f32>(luma), col, sat), vec3<f32>(0.0));\n  // Preserve chroma cleanly without blowing primary channels >1.0 into tone-mapped pastel shifts\n  let peak = max(max(boosted.r, boosted.g), boosted.b);\n  let origPeak = max(max(col.r, col.g), col.b);\n  let cap = max(origPeak, 0.96);\n  return select(boosted, boosted * (cap / max(peak, 1e-4)), peak > cap);\n}\n\nfn chromeHorizonEnv(h: f32) -> vec3<f32> {\n  // 5-band architectural cylindrical chrome horizon in linear RGB:\n  // #F7F7F5 (0%) -> #9C9B97 (36%) -> #E0E0EA (50%) -> #55544F (64%) -> #B4B3CF (100%)\n  let c0 = vec3<f32>(0.930, 0.930, 0.913);\n  let c1 = vec3<f32>(0.332, 0.328, 0.309);\n  let c2 = vec3<f32>(0.745, 0.745, 0.823);\n  let c3 = vec3<f32>(0.091, 0.089, 0.078);\n  let c4 = vec3<f32>(0.456, 0.451, 0.624);\n  if (h < 0.36) {\n    return mix(c0, c1, smoothstep(0.0, 0.36, h));\n  } else if (h < 0.50) {\n    return mix(c1, c2, smoothstep(0.36, 0.50, h));\n  } else if (h < 0.64) {\n    return mix(c2, c3, smoothstep(0.50, 0.64, h));\n  }\n  return mix(c3, c4, smoothstep(0.64, 1.0, h));\n}\n\n/**\n * Exact C1-continuous 3D sculpted rounded hardware slab SDF with 3D Euclidean fillet\n * and subtle convex Liquid Glass cushion dome across front/back faces.\n */\nfn sdLiquidSlab(\n  p: vec3<f32>,\n  halfW: f32,\n  halfH: f32,\n  halfD: f32,\n  cornerR: f32,\n  bevel: f32\n) -> f32 {\n  let bev = clamp(bevel, 1.0, min(min(halfW, halfH) * 0.45, halfD * 0.92));\n  let rInner = clamp(cornerR - bev, 1.0, max(1.0, min(halfW, halfH) - bev - 1.0));\n  let innerXY = max(vec2<f32>(halfW - bev, halfH - bev) - vec2<f32>(rInner), vec2<f32>(1.0));\n  let q2 = abs(p.xy) - innerXY;\n  let d2 = length(max(q2, vec2<f32>(0.0))) + min(max(q2.x, q2.y), 0.0) - rInner;\n\n  // Subtle organic convex cushion (~4 world units) so reflections curve like sculpted glass\n  let uNorm = p.xy / max(vec2<f32>(halfW, halfH), vec2<f32>(1.0));\n  let rSq = clamp(dot(uNorm, uNorm), 0.0, 1.5);\n  let dome = (1.0 - smoothstep(0.0, 1.15, rSq)) * min(4.2, halfD * 0.14);\n\n  let dz = abs(p.z) - max(1.0, halfD - bev + dome);\n  let w2 = vec2<f32>(d2, dz);\n  return length(max(w2, vec2<f32>(0.0))) + min(max(w2.x, w2.y), 0.0) - bev;\n}\n\nfn calcSlabNormal(\n  p: vec3<f32>,\n  halfW: f32,\n  halfH: f32,\n  halfD: f32,\n  cornerR: f32,\n  bevel: f32\n) -> vec3<f32> {\n  let e = 0.6;\n  let k0 = vec3<f32>( 1.0, -1.0, -1.0);\n  let k1 = vec3<f32>(-1.0, -1.0,  1.0);\n  let k2 = vec3<f32>(-1.0,  1.0, -1.0);\n  let k3 = vec3<f32>( 1.0,  1.0,  1.0);\n  let g =\n    k0 * sdLiquidSlab(p + k0 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k1 * sdLiquidSlab(p + k1 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k2 * sdLiquidSlab(p + k2 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k3 * sdLiquidSlab(p + k3 * e, halfW, halfH, halfD, cornerR, bevel);\n  return g / max(length(g), 1e-6);\n}\n\nfn studioEnvReflection(R: vec3<f32>, accent: vec3<f32>) -> vec3<f32> {\n  // Overhead architectural studio softbox\n  let topStrip = smoothstep(0.32, 0.86, R.y) * (1.0 - smoothstep(0.45, 0.95, abs(R.x)));\n  // Crisp side rim softboxes\n  let sideStrip = smoothstep(0.48, 0.92, abs(R.x)) * (1.0 - smoothstep(0.55, 0.95, abs(R.y)));\n  // Warm lower floor/accent bounce\n  let floorBounce = smoothstep(-0.85, -0.25, R.y) * (1.0 - smoothstep(0.0, 0.35, R.y));\n  let skyGrad = mix(vec3<f32>(0.06, 0.07, 0.10), vec3<f32>(0.24, 0.28, 0.35), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));\n  return skyGrad\n    + vec3<f32>(1.15, 1.12, 1.08) * topStrip * 0.72\n    + vec3<f32>(0.78, 0.92, 1.14) * sideStrip * 0.52\n    + mix(vec3<f32>(0.22, 0.24, 0.28), accent, 0.42) * floorBounce * 0.28;\n}\n\n@fragment\nfn fs_glass(inp: VsOut) -> @location(0) vec4<f32> {\n  let halfW = max(2.0, u.boxDims.x);\n  let halfH = max(2.0, u.boxDims.y);\n  let halfD = max(2.0, u.boxDims.z);\n  let cornerR = u.boxDims.w;\n  let bevel = u.optics0.x;\n  let ior = u.optics0.y;\n  let dispersion = u.optics0.z;\n  let frost = u.optics0.w;\n  let refrStrength = u.optics1.x;\n  let nodeOpacity = u.optics1.y;\n  let emissiveGain = u.optics1.z;\n  let matIdx = u.optics1.w;\n  let tintCol = u.tintRgba.rgb;\n  let frameIndex = u.tintRgba.w;\n  let accentCol = u.accentRgba.rgb;\n  let aspect = max(u.accentRgba.w, 0.5);\n  let saturation = u.optics2.x;\n  let tintStrength = u.optics2.y;\n  let specimenMode = u.optics2.z;\n\n  if (nodeOpacity <= 1e-4) {\n    discard;\n  }\n\n  // Unproject screen pixel into world-space camera ray\n  let ndc = vec2<f32>(inp.uv.x * 2.0 - 1.0, 1.0 - inp.uv.y * 2.0);\n  let nearW = u.invVP * vec4<f32>(ndc, 0.0, 1.0);\n  let farW = u.invVP * vec4<f32>(ndc, 1.0, 1.0);\n  let nearSign = select(1.0, -1.0, nearW.w < 0.0);\n  let farSign = select(1.0, -1.0, farW.w < 0.0);\n  let pNear = nearW.xyz / (max(abs(nearW.w), 1e-6) * nearSign);\n  let pFar = farW.xyz / (max(abs(farW.w), 1e-6) * farSign);\n  let roWorld = pNear;\n  let rayDelta = pFar - pNear;\n  let rdWorld = rayDelta / max(length(rayDelta), 1e-6);\n\n  // Transform world ray into slab-local 3D coordinates\n  let ro = (u.invModel * vec4<f32>(roWorld, 1.0)).xyz;\n  let rdRaw = (u.invModel * vec4<f32>(rdWorld, 0.0)).xyz;\n  let rd = rdRaw / max(length(rdRaw), 1e-6);\n\n  // Fast exact ray-AABB rejection against padded slab bounds\n  let aabbHalf = vec3<f32>(halfW + 6.0, halfH + 6.0, halfD + 10.0);\n  let rdSafe = vec3<f32>(\n    select(rd.x, 1e-6, abs(rd.x) < 1e-6),\n    select(rd.y, 1e-6, abs(rd.y) < 1e-6),\n    select(rd.z, 1e-6, abs(rd.z) < 1e-6)\n  );\n  let invRd = vec3<f32>(1.0) / rdSafe;\n  let t0 = (-aabbHalf - ro) * invRd;\n  let t1 = ( aabbHalf - ro) * invRd;\n  let tMinV = min(t0, t1);\n  let tMaxV = max(t0, t1);\n  let tEnter = max(max(tMinV.x, tMinV.y), tMinV.z);\n  let tExit = min(min(tMaxV.x, tMaxV.y), tMaxV.z);\n\n  if (tExit < 0.0 || tEnter > tExit) {\n    discard;\n  }\n\n  // Analytical sphere trace (max 40 steps, hit threshold 0.15 world units)\n  var t = max(0.0, tEnter);\n  var hit = false;\n  var minDist = 1e6;\n  var tClosest = t;\n\n  for (var i: i32 = 0; i < 40; i = i + 1) {\n    if (t > tExit) {\n      break;\n    }\n    let p = ro + rd * t;\n    let d = sdLiquidSlab(p, halfW, halfH, halfD, cornerR, bevel);\n    if (d < minDist) {\n      minDist = d;\n      tClosest = t;\n    }\n    if (d < 0.15) {\n      hit = true;\n      break;\n    }\n    t = t + d * 0.92;\n  }\n\n  if (!hit && minDist > 1.35) {\n    discard;\n  }\n\n  let edgeAA = select(1.0 - smoothstep(0.0, 1.35, minDist), 1.0, hit);\n  if (edgeAA <= 1e-4) {\n    discard;\n  }\n\n  let pLocal = ro + rd * select(tClosest, t, hit);\n  let nLocal = calcSlabNormal(pLocal, halfW, halfH, halfD, cornerR, bevel);\n\n  // Transform local normal to world space via inverse-transpose of model matrix\n  let nWorldRaw = vec3<f32>(\n    dot(u.invModel[0].xyz, nLocal),\n    dot(u.invModel[1].xyz, nLocal),\n    dot(u.invModel[2].xyz, nLocal)\n  );\n  let N = nWorldRaw / max(length(nWorldRaw), 1e-6);\n  let V = -rdWorld;\n  let ndv = clamp(dot(N, V), 0.0, 1.0);\n  let fresnel = pow(max(1.0 - ndv, 0.0), 3.8);\n  let fresnelSoft = pow(max(1.0 - ndv, 0.0), 2.1);\n\n  // Curved 3D bevel perimeter and thick side-wall masks (monotonic smoothstep)\n  let bevelMask = 1.0 - smoothstep(0.25, 0.96, abs(nLocal.z));\n  let sideWallMask = 1.0 - smoothstep(0.05, 0.35, abs(nLocal.z));\n  let isCurated = matIdx >= 3.5;\n  let isMetal = matIdx >= 11.5;\n\n  // Real-time Snell's law screen-space refraction with bevel magnification & RGB prism dispersion\n  var refrCol = vec3<f32>(0.0);\n  let uvMin = vec2<f32>(0.002);\n  let uvMax = vec2<f32>(0.998);\n  let bevelFrostAtten = select(\n    0.72,\n    select(0.32, 0.78, matIdx >= 5.5 && matIdx < 6.5),\n    isCurated\n  );\n  let frostBlur = frost * (1.0 - bevelMask * bevelFrostAtten);\n\n  if (!isMetal) {\n    let baseShift = vec2<f32>(-N.x, N.y) * (ior - 1.0) * refrStrength * (0.045 + bevelMask * 0.125);\n    let disp = dispersion * (0.35 + bevelMask * 1.25);\n    let uvR = clamp(inp.uv + baseShift * (1.0 - disp * 0.42), uvMin, uvMax);\n    let uvG = clamp(inp.uv + baseShift, uvMin, uvMax);\n    let uvB = clamp(inp.uv + baseShift * (1.0 + disp * 0.42), uvMin, uvMax);\n\n    // Smooth 16-tap Vogel circular disk frost blur with IGN angular jitter\n    if (frostBlur > 0.005) {\n      let n = ignGlass(inp.pos.xy, frameIndex);\n      let baseAngle = n * 6.2831853;\n      let maxRad = select(0.020, 0.036, isCurated);\n      let radUv = vec2<f32>(frostBlur * maxRad / aspect, frostBlur * maxRad);\n      var acc = vec3<f32>(0.0);\n      var wSum = 0.0;\n      for (var k: i32 = 0; k < 16; k = k + 1) {\n        let fk = f32(k);\n        let r = sqrt((fk + 0.5) / 16.0);\n        let theta = fk * 2.3999632 + baseAngle;\n        let off = vec2<f32>(cos(theta), sin(theta)) * r * radUv;\n        let w = select(1.0, exp(-r * r * 1.45), isCurated);\n        let sr = textureSampleLevel(refractTex, samp, clamp(uvR + off, uvMin, uvMax), 0.0).r;\n        let sg = textureSampleLevel(refractTex, samp, clamp(uvG + off, uvMin, uvMax), 0.0).g;\n        let sb = textureSampleLevel(refractTex, samp, clamp(uvB + off, uvMin, uvMax), 0.0).b;\n        acc = acc + vec3<f32>(sr, sg, sb) * w;\n        wSum = wSum + w;\n      }\n      refrCol = acc / max(wSum, 1e-4);\n    } else {\n      let sr = textureSampleLevel(refractTex, samp, uvR, 0.0).r;\n      let sg = textureSampleLevel(refractTex, samp, uvG, 0.0).g;\n      let sb = textureSampleLevel(refractTex, samp, uvB, 0.0).b;\n      refrCol = vec3<f32>(sr, sg, sb);\n    }\n  }\n\n  let envR = reflect(-V, N);\n  var finalCol = vec3<f32>(0.0);\n\n  if (!isCurated) {\n    // Legacy material paths (0..3): preserved verbatim for full backwards compatibility\n    let envCol = studioEnvReflection(envR, accentCol);\n    var bodyCol = mix(refrCol, refrCol * tintCol, 0.22 + bevelMask * 0.35);\n\n    if (matIdx >= 0.5 && matIdx < 1.5) {\n      // frostedCrystal: luminous frosted milky crystal core with crystal-clear beveled edges\n      let scatter = tintCol * (0.10 + frostBlur * 0.22) * (1.0 - bevelMask * 0.65);\n      bodyCol = mix(refrCol, refrCol * tintCol * 0.94 + scatter, 0.32 + (1.0 - bevelMask) * 0.22);\n    } else if (matIdx >= 1.5 && matIdx < 2.5) {\n      // obsidianGlass: deep dark smoked glass with anodized metallic reflection & bright edges\n      let smoked = refrCol * 0.30 * mix(vec3<f32>(1.0), tintCol, 0.45) + tintCol * 0.14;\n      let metalMix = 0.56 * (1.0 - bevelMask * 0.35);\n      bodyCol = mix(smoked, envCol * (tintCol * 0.75 + vec3<f32>(0.18)), metalMix);\n    } else if (matIdx >= 2.5) {\n      // titaniumGlass: brushed silver anodized titanium core + liquid crystal chamfered edges\n      let brush = 0.96 + 0.04 * sin(pLocal.y * 0.75 + pLocal.x * 0.04);\n      let metalBase = (tintCol * 0.46 + envCol * 0.58) * brush;\n      let glassEdge = mix(refrCol * tintCol, envCol * 1.15, 0.45);\n      bodyCol = mix(metalBase, glassEdge, bevelMask * 0.62);\n    }\n\n    // Internal glass wall bounce & caustic rim sheen along thick 3D bevels/sides\n    let internalBounce = smoothstep(0.12, 0.88, bevelMask);\n    let zBand = 1.0 - smoothstep(0.0, 0.75, abs(pLocal.z) / max(halfD, 1.0));\n    let sideCaustic = sideWallMask * (0.26 + 0.34 * zBand);\n    let phase = (1.0 - ndv) * 4.4 + N.x * 0.75 + N.y * 0.55 + u.camPosTime.w * 0.35;\n    let irid = vec3<f32>(\n      0.5 + 0.5 * cos(phase),\n      0.5 + 0.5 * cos(phase + 2.094395),\n      0.5 + 0.5 * cos(phase + 4.18879)\n    );\n    let rimTint = mix(vec3<f32>(1.0), irid, clamp(dispersion * 0.45, 0.0, 0.45));\n    bodyCol = bodyCol + (envCol * 0.42 + tintCol * 0.18) * (internalBounce * 0.48 + sideCaustic * 0.55);\n\n    // Floating etched front-face artwork suspended slightly recessed inside the liquid glass\n    if (nLocal.z > 0.15) {\n      let recess = select(10.0, 2.0, specimenMode > 0.5);\n      let pInner = pLocal - rd * recess;\n      let lu = pInner.x / (2.0 * halfW) + 0.5;\n      let lv = 0.5 - pInner.y / (2.0 * halfH);\n      if (lu >= 0.0 && lu <= 1.0 && lv >= 0.0 && lv <= 1.0) {\n        let lbl = textureSampleLevel(labelTex, samp, vec2<f32>(lu, lv), 0.0);\n        let frontMask = smoothstep(0.15, 0.55, nLocal.z);\n        let lblA = clamp(lbl.a * frontMask, 0.0, 1.0);\n        bodyCol = bodyCol * (1.0 - lblA * 0.90) + lbl.rgb * frontMask;\n      }\n    }\n\n    // Studio 3-point PBR lighting (key overhead-left, cool right rim, accent bottom-left bounce)\n    let L1 = normalize(vec3<f32>(-0.45, 0.72, 0.55));\n    let L2 = normalize(vec3<f32>( 0.75, 0.25, 0.45));\n    let L3 = normalize(vec3<f32>(-0.50, -0.65, 0.40));\n    let H1 = normalize(L1 + V);\n    let H2 = normalize(L2 + V);\n    let H3 = normalize(L3 + V);\n\n    let specSharp1 = pow(max(dot(N, H1), 0.0), 140.0);\n    let specSharp2 = pow(max(dot(N, H2), 0.0), 110.0);\n    let specSharp3 = pow(max(dot(N, H3), 0.0), 72.0);\n    let specBroad1 = pow(max(dot(N, H1), 0.0), 22.0);\n    let specBroad2 = pow(max(dot(N, H2), 0.0), 20.0);\n\n    let clearCoat =\n      vec3<f32>(1.08, 1.03, 0.96) * (specSharp1 * (0.42 + bevelMask * 1.45) + specBroad1 * (0.035 + bevelMask * 0.22)) +\n      vec3<f32>(0.78, 0.92, 1.14) * (specSharp2 * (0.38 + bevelMask * 1.15) + specBroad2 * (0.025 + bevelMask * 0.18)) +\n      mix(vec3<f32>(1.0), accentCol, 0.65) * (specSharp3 * (0.35 + bevelMask * 0.65) + max(dot(N, L3), 0.0) * bevelMask * 0.30);\n\n    // Physical Schlick Fresnel studio glaze: crystal-clear flat center, blazing luminous 3D glass rims\n    let f0 = select(0.04, 0.16, matIdx >= 1.5);\n    let schlick = f0 + (1.0 - f0) * fresnel;\n    let fresnelGlaze =\n      envCol * (schlick * (0.42 + bevelMask * 0.68)) +\n      rimTint * (0.64 * fresnel + 0.30 * fresnelSoft * bevelMask);\n\n    finalCol = bodyCol + clearCoat + fresnelGlaze;\n  } else {\n    // Curated architectural specimen materials (4..13): studio-calibrated for both light & dark backdrops\n    let uNorm = pLocal.xy / max(vec2<f32>(halfW, halfH), vec2<f32>(1.0));\n    let satRefr = applySaturation(refrCol, saturation);\n\n    let L1 = normalize(vec3<f32>(-0.35, 0.78, 0.55));\n    let L2 = normalize(vec3<f32>( 0.68, 0.28, 0.58));\n    let H1 = normalize(L1 + V);\n    let H2 = normalize(L2 + V);\n    let ndl1 = dot(N, L1);\n    let topLightBevel = smoothstep(0.05, 0.85, ndl1) * bevelMask;\n    let shadowBevel = smoothstep(0.05, 0.85, -ndl1) * bevelMask;\n\n    var bodyCol = satRefr;\n    var specOverlay = vec3<f32>(0.0);\n\n    if (matIdx < 4.5) {\n      // 4: clear \u2014 ultra-transparent water-clear glass\n      let veil = clamp(tintStrength * 0.45, 0.0, 0.35);\n      bodyCol = mix(satRefr, tintCol, veil);\n      // Physical thick-glass edge absorption & refractive rim contrast over #FAF9F6 and #09090B\n      let edgeDepth = shadowBevel * 0.24 + sideWallMask * 0.16 + bevelMask * 0.06;\n      bodyCol = bodyCol * (1.0 - edgeDepth);\n      let s1 = pow(max(dot(N, H1), 0.0), 150.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 110.0);\n      let topRim = smoothstep(0.65, 0.99, uNorm.y) * bevelMask;\n      specOverlay =\n        vec3<f32>(1.0) * (s1 * (0.14 + bevelMask * 0.56) + s2 * (0.06 + bevelMask * 0.24)) +\n        vec3<f32>(0.98, 0.99, 1.0) * (topLightBevel * 0.28 + topRim * 0.26 + fresnel * 0.22);\n    } else if (matIdx < 5.5) {\n      // 5: frosted \u2014 milky frosted acrylic (140% saturated blurred backdrop + 35% luminous white scatter)\n      let milk = clamp(pow(max(tintStrength, 0.0), 1.70), 0.0, 0.85);\n      bodyCol = mix(satRefr, tintCol, milk);\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.22 - sideWallMask * 0.14 - bevelMask * 0.045);\n      let s1 = pow(max(dot(N, H1), 0.0), 48.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 36.0);\n      specOverlay =\n        vec3<f32>(1.0) * (s1 * (0.05 + bevelMask * 0.28) + s2 * bevelMask * 0.14) +\n        vec3<f32>(1.0) * (topLightBevel * 0.24 + fresnelSoft * bevelMask * 0.16);\n    } else if (matIdx < 6.5) {\n      // 6: liquid \u2014 borderless glossy 180% saturated lens with luminous cushion rim & prismatic bevel\n      let veil = clamp(tintStrength * 0.22, 0.0, 0.25);\n      bodyCol = mix(satRefr, tintCol, veil);\n      // Crisp optical refractive edge relief so Liquid stays vivid & dimensional over light backdrops\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.22 - sideWallMask * 0.15 - bevelMask * 0.04);\n      let topCushion = smoothstep(0.66, 0.99, uNorm.y) * smoothstep(0.08, 0.78, bevelMask);\n      let botCushion = smoothstep(0.66, 0.99, -uNorm.y) * smoothstep(0.08, 0.78, bevelMask);\n      let innerRim = smoothstep(0.22, 0.88, bevelMask) * (0.14 + 0.24 * fresnelSoft);\n      let phase = (1.0 - ndv) * 4.2 + N.x * 0.9 + N.y * 0.7;\n      let prism = vec3<f32>(\n        0.5 + 0.5 * cos(phase),\n        0.5 + 0.5 * cos(phase + 2.094395),\n        0.5 + 0.5 * cos(phase + 4.18879)\n      );\n      let s1 = pow(max(dot(N, H1), 0.0), 170.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 130.0);\n      specOverlay =\n        vec3<f32>(1.0) * (s1 * (0.14 + bevelMask * 0.72) + s2 * (0.06 + bevelMask * 0.34)) +\n        vec3<f32>(1.0) * (topCushion * 0.36 + botCushion * 0.22 + innerRim * 0.24) +\n        mix(vec3<f32>(1.0), prism, clamp(dispersion * 0.75, 0.0, 0.65)) * (fresnel * 0.28 + bevelMask * dispersion * 0.22);\n    } else if (matIdx < 7.5) {\n      // 7: satin \u2014 heavy silky warm cream diffusion (40px blur + 55% warm #FAF9F6 veil)\n      let cream = clamp(pow(max(tintStrength, 0.0), 1.65), 0.0, 0.90);\n      bodyCol = mix(satRefr, tintCol, cream);\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.22 - sideWallMask * 0.14 - bevelMask * 0.045);\n      let matteRoll = pow(max(dot(N, H1), 0.0), 18.0);\n      specOverlay =\n        vec3<f32>(1.0, 0.995, 0.985) * (matteRoll * (0.03 + bevelMask * 0.16) + topLightBevel * 0.18);\n    } else if (matIdx < 8.5) {\n      // 8: smoked \u2014 dark architectural tinted glass (#141413 absorption)\n      let darkTrans = pow(max(1.0 - tintStrength, 0.0), 2.10);\n      bodyCol = satRefr * darkTrans + tintCol * (1.0 - darkTrans);\n      bodyCol = bodyCol * (1.0 - sideWallMask * 0.14);\n      let s1 = pow(max(dot(N, H1), 0.0), 96.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 72.0);\n      specOverlay =\n        vec3<f32>(0.96, 0.97, 1.0) * (s1 * (0.09 + bevelMask * 0.34) + s2 * bevelMask * 0.18) +\n        vec3<f32>(0.92, 0.93, 0.95) * (topLightBevel * 0.18 + fresnel * 0.18);\n    } else if (matIdx < 9.5) {\n      // 9: amber \u2014 warm vermilion/amber Beer-Lambert tinted glass\n      let beer = mix(vec3<f32>(1.0), tintCol, clamp(tintStrength * 1.45, 0.0, 0.72));\n      let transmitted = satRefr * beer;\n      bodyCol = mix(transmitted, tintCol * 0.92, clamp(tintStrength * 0.50, 0.0, 0.45));\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.12 - sideWallMask * 0.06);\n      let s1 = pow(max(dot(N, H1), 0.0), 84.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 64.0);\n      let warmRim = mix(vec3<f32>(1.0, 0.96, 0.92), tintCol + vec3<f32>(0.35), 0.35);\n      specOverlay =\n        vec3<f32>(1.0, 0.96, 0.92) * (s1 * (0.11 + bevelMask * 0.42) + s2 * bevelMask * 0.20) +\n        warmRim * (topLightBevel * 0.26 + fresnel * 0.22);\n    } else if (matIdx < 10.5) {\n      // 10: pearl \u2014 heavy frosted blur + diagonal 145deg iridescent gradient (#FFFFFF -> #ECEBF4 -> #E0F2FE)\n      let diag = clamp(\n        0.5 + (uNorm.x * 0.574 - uNorm.y * 0.819) * 0.5 + (1.0 - ndv) * 0.25 + N.x * 0.14,\n        0.0,\n        1.0\n      );\n      let pCol0 = vec3<f32>(1.0, 1.0, 1.0);\n      let pCol1 = vec3<f32>(0.839, 0.831, 0.905); // #ECEBF4\n      let pCol2 = vec3<f32>(0.745, 0.888, 0.991); // #E0F2FE\n      let pearlGrad = select(\n        mix(pCol1, pCol2, clamp((diag - 0.5) * 2.0, 0.0, 1.0)),\n        mix(pCol0, pCol1, clamp(diag * 2.0, 0.0, 1.0)),\n        diag < 0.5\n      );\n      let opalescent = mix(pearlGrad, vec3<f32>(0.973, 0.815, 0.910), fresnelSoft * 0.34);\n      let pearlMix = clamp(pow(max(tintStrength, 0.0), 1.55), 0.0, 0.85);\n      bodyCol = mix(satRefr * 0.96, opalescent, pearlMix);\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.20 - sideWallMask * 0.13 - bevelMask * 0.04);\n      let s1 = pow(max(dot(N, H1), 0.0), 54.0);\n      let pearlescentSheen = mix(pCol2, vec3<f32>(1.0, 0.95, 0.99), clamp(0.5 + N.x * 0.5, 0.0, 1.0));\n      specOverlay =\n        vec3<f32>(1.0) * (s1 * (0.07 + bevelMask * 0.28)) +\n        pearlescentSheen * (topLightBevel * 0.22 + fresnelSoft * bevelMask * 0.20);\n    } else if (matIdx < 11.5) {\n      // 11: obsidian \u2014 steep dark glossy glass with 165deg studio reflection sheet\n      let darkTrans = pow(max(1.0 - tintStrength, 0.0), 2.10);\n      bodyCol = satRefr * darkTrans + tintCol * (1.0 - darkTrans);\n      bodyCol = bodyCol * (1.0 - sideWallMask * 0.16);\n      let faceX = select(-uNorm.x, uNorm.x, nLocal.z >= 0.0);\n      let sheetCoord = (uNorm.y * 0.966 - faceX * 0.259) + N.y * 0.34 + N.x * 0.12;\n      let glossSheet =\n        smoothstep(0.18, 0.90, sheetCoord) * (0.09 + 0.11 * smoothstep(0.48, 0.96, sheetCoord));\n      let sharpHorizon =\n        smoothstep(0.22, 0.32, sheetCoord) * (1.0 - smoothstep(0.32, 0.72, sheetCoord)) * 0.04;\n      let topRim = smoothstep(0.55, 0.98, uNorm.y) * bevelMask;\n      let s1 = pow(max(dot(N, H1), 0.0), 150.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 110.0);\n      bodyCol = bodyCol + vec3<f32>(0.94, 0.95, 0.98) * (glossSheet + sharpHorizon);\n      specOverlay =\n        vec3<f32>(1.0) * (s1 * (0.18 + bevelMask * 0.56) + s2 * bevelMask * 0.26) +\n        vec3<f32>(0.96, 0.97, 1.0) * (topRim * 0.40 + topLightBevel * 0.22 + fresnel * 0.24);\n    } else if (matIdx < 12.5) {\n      // 12: chrome \u2014 opaque 5-band cylindrical horizon mirror reacting to 3D tilt/rotation\n      let cylCoord = clamp(0.5 - uNorm.y * 0.42 - envR.y * 0.62 - envR.x * 0.12, 0.0, 1.0);\n      bodyCol = chromeHorizonEnv(cylCoord);\n      // Directional bevel contrast so edges read like razor-sharp CNC-polished chrome\n      let edgeTone = mix(0.84, 1.08, clamp(0.5 + ndl1 * 0.5, 0.0, 1.0));\n      bodyCol = bodyCol * mix(1.0, edgeTone, bevelMask * 0.72);\n      let s1 = pow(max(dot(N, H1), 0.0), 180.0);\n      let s2 = pow(max(dot(N, H2), 0.0), 140.0);\n      specOverlay =\n        vec3<f32>(0.98, 0.98, 1.0) * (s1 * (0.12 + bevelMask * 0.46) + s2 * bevelMask * 0.24) +\n        vec3<f32>(0.95, 0.96, 1.0) * (topLightBevel * 0.18);\n    } else {\n      // 13: aluminium \u2014 opaque brushed anodized silver with vertical hairline grain\n      let vGrad = clamp(0.5 - uNorm.y * 0.5 - envR.y * 0.14, 0.0, 1.0);\n      let aTop = vec3<f32>(0.694, 0.687, 0.672); // #D9D8D6\n      let aMid = vec3<f32>(0.474, 0.468, 0.445); // #B7B6B2\n      let aBot = vec3<f32>(0.624, 0.597, 0.552); // #CFCBC4\n      let baseAlum = select(\n        mix(aMid, aBot, clamp((vGrad - 0.52) / 0.48, 0.0, 1.0)),\n        mix(aTop, aMid, clamp(vGrad / 0.52, 0.0, 1.0)),\n        vGrad < 0.52\n      );\n      // Multi-octave deterministic vertical brushed hairline striations along pLocal.x\n      let g1 = brushNoise1D(pLocal.x * 0.85 + pLocal.y * 0.004);\n      let g2 = brushNoise1D(pLocal.x * 0.34 - pLocal.y * 0.002 + 19.3);\n      let g3 = brushNoise1D(pLocal.x * 1.95 + 73.1);\n      let grain = (g1 * 0.50 + g2 * 0.35 + g3 * 0.15) - 0.5;\n      bodyCol = baseAlum * (1.0 + grain * 0.13);\n      // View-dependent horizontal anisotropic sheen perpendicular to vertical grain\n      let tWorldRaw = (u.model * vec4<f32>(0.0, 1.0, 0.0, 0.0)).xyz;\n      let T = tWorldRaw / max(length(tWorldRaw), 1e-6);\n      let h1DotT = clamp(dot(H1, T), -1.0, 1.0);\n      let sinTH = sqrt(max(1.0 - h1DotT * h1DotT, 0.0));\n      let aniso = pow(sinTH, 16.0) * max(ndl1, 0.0);\n      bodyCol = bodyCol + vec3<f32>(0.96, 0.95, 0.94) * aniso * (0.11 * (1.0 - bevelMask * 0.5));\n      // Machined anodized chamfer bevel shading\n      bodyCol = bodyCol * (1.0 - shadowBevel * 0.16 - sideWallMask * 0.08);\n      let s1 = pow(max(dot(N, H1), 0.0), 75.0);\n      specOverlay =\n        vec3<f32>(0.98, 0.97, 0.96) * (s1 * (0.04 + bevelMask * 0.34) + topLightBevel * 0.22);\n    }\n\n    // Composite etched front/back artwork (horizontally un-mirrored on back face for 180deg flipTo)\n    if (abs(nLocal.z) > 0.15) {\n      let recess = select(8.0, 2.0, specimenMode > 0.5);\n      let pInner = pLocal - rd * recess;\n      let lu = select(0.5 - pInner.x / (2.0 * halfW), pInner.x / (2.0 * halfW) + 0.5, nLocal.z > 0.0);\n      let lv = 0.5 - pInner.y / (2.0 * halfH);\n      if (lu >= 0.0 && lu <= 1.0 && lv >= 0.0 && lv <= 1.0) {\n        let lbl = textureSampleLevel(labelTex, samp, vec2<f32>(lu, lv), 0.0);\n        let frontMask = smoothstep(0.15, 0.55, abs(nLocal.z));\n        let lblA = clamp(lbl.a * frontMask, 0.0, 1.0);\n        if (specimenMode > 0.5) {\n          // Keep specimen labels razor-crisp on both bright metals and dark glass\n          finalCol = (bodyCol + specOverlay * 0.88) * (1.0 - lblA) + lbl.rgb * frontMask + specOverlay * 0.12;\n        } else {\n          finalCol = bodyCol * (1.0 - lblA * 0.92) + lbl.rgb * frontMask + specOverlay;\n        }\n      } else {\n        finalCol = bodyCol + specOverlay;\n      }\n    } else {\n      finalCol = bodyCol + specOverlay;\n    }\n  }\n\n  let finalAlpha = clamp(edgeAA * nodeOpacity, 0.0, 1.0);\n  if (finalAlpha <= 1e-4) {\n    discard;\n  }\n\n  return vec4<f32>(finalCol * finalAlpha * emissiveGain, finalAlpha);\n}\n";
/**
 * True WebGPU raymarched 3D Liquid Glass & Frosted Crystal Hardware Slab node.
 *
 * Renders an analytical 3D rounded-bevel slab with physical depth, real-time Snell refraction
 * of the live stage behind it, RGB chromatic dispersion, studio 3-point PBR speculars,
 * and crisp transparent etched front-face artwork (used as `labelTex` in WebGPU and as
 * the etched foreground in Canvas 2D fallback).
 */
export declare class LiquidGlass3D extends Node3D {
    readonly type = "liquidGlass3d";
    material: LiquidGlassMaterial;
    cornerRadius: number;
    bevel: number;
    refractionStrength: number;
    saturation: number;
    tintStrength: number;
    tint: string;
    accent: string;
    layout?: LiquidGlassLayout;
    indexLabel?: string;
    kicker?: string;
    title?: string;
    subtitle?: string;
    pills?: string[];
    backFace?: LiquidGlassFaceContent;
    theme: 'dark' | 'light';
    readonly depth: Prop<number>;
    readonly ior: Prop<number>;
    readonly frost: Prop<number>;
    readonly dispersion: Prop<number>;
    readonly faceIndex: Prop<number>;
    readonly materialIndex: Prop<number>;
    private extraFaces;
    private flipCount;
    private cumulativeFlipRotY;
    constructor(opts?: LiquidGlass3DOptions);
    getProps(): Prop<any>[];
    private getFaceAt;
    /** Returns the active material at time `t` (tracking `materialIndex` swaps from `flipTo()`). */
    getActiveMaterial(t: number, useLive?: boolean): LiquidGlassMaterial;
    /** Returns the active front-face layout at time `t`. */
    getActiveLayout(t: number, useLive?: boolean): LiquidGlassLayout;
    /** Returns the active etched ink theme at time `t`. */
    getActiveTheme(t: number, useLive?: boolean): 'dark' | 'light';
    /**
     * Physically reshapes and spins this exact 3D Liquid Glass monolith into a new silhouette,
     * material preset, and etched face (swapping face content & material invisibly at the
     * edge-on spin midpoint — zero dissolve).
     */
    flipTo(target: LiquidGlassFlipTarget, opts?: TweenOptions): Action;
    /** Crisp 3D spring reveal into the slab's initial pose. */
    reveal(opts?: LiquidGlassRevealOptions): Action;
    getDirtyHash(t: number): string | null;
    /**
     * Renders ONLY the crisp etched front-face artwork on a 100% transparent background.
     * Used as `labelTex` inside the WebGPU raymarched glass shader and as the etched foreground
     * in Canvas 2D fallback.
     */
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
/**
 * Packs `LiquidGlass3D` uniforms into a 304-byte (`76`-float) 16-byte-aligned `Float32Array`
 * matching `LIQUID_GLASS_3D_WGSL`'s `LiquidGlassUniforms` struct.
 */
export declare function packLiquidGlassUniforms(params: PackLiquidGlassUniformsParams): Float32Array;
//# sourceMappingURL=liquidGlass3d.d.ts.map