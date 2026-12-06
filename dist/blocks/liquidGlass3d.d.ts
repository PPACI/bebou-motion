import { Prop, type Action, type EaseSpec, type TweenOptions } from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
export type LiquidGlassMaterial = 'liquidGlass' | 'frostedCrystal' | 'obsidianGlass' | 'titaniumGlass';
export declare const LIQUID_GLASS_MATERIAL_INDEX: Record<LiquidGlassMaterial, number>;
/** 72 floats = 288 bytes (3x mat4x4 + 6x vec4, strictly 16-byte aligned). */
export declare const LIQUID_GLASS_UNIFORM_FLOATS = 72;
export declare const LIQUID_GLASS_UNIFORM_BYTES: number;
export interface LiquidGlassFaceContent {
    kicker?: string;
    title?: string;
    subtitle?: string;
    pills?: string[];
    accent?: string;
    layout?: 'die' | 'card';
}
export interface LiquidGlassFlipTarget extends LiquidGlassFaceContent {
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
    /** Index of refraction `1.05..2.2` (default `1.52`). */
    ior?: number;
    /** RGB chromatic dispersion `0..1` (default `0.45`). */
    dispersion?: number;
    /** Frosted center blur `0..1` (default `0.22`). */
    frost?: number;
    /** Background Snell bend multiplier `0..2` (default `1.15`). */
    refractionStrength?: number;
    /** Subtle optical glass body tint hex. */
    tint?: string;
    /** Accent color hex for die core, etched kicker, and edge bounce (default `'#F97316'`). */
    accent?: string;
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
 * Analytical WebGPU raymarched 3D Liquid Glass & Frosted Crystal Hardware Slab shader.
 *
 * Strictly uses `textureSampleLevel(..., 0.0)` everywhere (zero implicit derivatives)
 * and monotonic `smoothstep(low, high, x)` ranges for cross-platform WGSL spec compliance.
 */
export declare const LIQUID_GLASS_3D_WGSL = "\nstruct LiquidGlassUniforms {\n  invVP: mat4x4<f32>,\n  invModel: mat4x4<f32>,\n  model: mat4x4<f32>,\n  // (camX, camY, camZ, timeSec)\n  camPosTime: vec4<f32>,\n  // (halfW, halfH, halfD, cornerRadius)\n  boxDims: vec4<f32>,\n  // (bevel, ior, dispersion, frost)\n  optics0: vec4<f32>,\n  // (refractionStrength, opacity, emissiveGain, materialIndex)\n  optics1: vec4<f32>,\n  // (tintLinR, tintLinG, tintLinB, frameIndex)\n  tintRgba: vec4<f32>,\n  // (accentLinR, accentLinG, accentLinB, viewportAspect)\n  accentRgba: vec4<f32>,\n};\n\n@group(0) @binding(0) var samp: sampler;\n@group(0) @binding(1) var refractTex: texture_2d<f32>;\n@group(0) @binding(2) var labelTex: texture_2d<f32>;\n@group(0) @binding(3) var<uniform> u: LiquidGlassUniforms;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) uv: vec2<f32>,\n};\n\n@vertex\nfn vs_glass(@builtin(vertex_index) vid: u32) -> VsOut {\n  var pts = array<vec2<f32>, 3>(\n    vec2<f32>(-1.0, -1.0),\n    vec2<f32>( 3.0, -1.0),\n    vec2<f32>(-1.0,  3.0)\n  );\n  let p = pts[vid];\n  var out: VsOut;\n  out.pos = vec4<f32>(p, 0.0, 1.0);\n  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);\n  return out;\n}\n\nfn ignGlass(px: vec2<f32>, frame: f32) -> f32 {\n  let p = px + vec2<f32>(frame * 5.588238, frame * 2.138923);\n  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));\n}\n\n/**\n * Exact C1-continuous 3D sculpted rounded hardware slab SDF with 3D Euclidean fillet\n * and subtle convex Liquid Glass cushion dome across front/back faces.\n */\nfn sdLiquidSlab(\n  p: vec3<f32>,\n  halfW: f32,\n  halfH: f32,\n  halfD: f32,\n  cornerR: f32,\n  bevel: f32\n) -> f32 {\n  let bev = clamp(bevel, 1.0, min(min(halfW, halfH) * 0.45, halfD * 0.92));\n  let rInner = clamp(cornerR - bev, 1.0, max(1.0, min(halfW, halfH) - bev - 1.0));\n  let innerXY = max(vec2<f32>(halfW - bev, halfH - bev) - vec2<f32>(rInner), vec2<f32>(1.0));\n  let q2 = abs(p.xy) - innerXY;\n  let d2 = length(max(q2, vec2<f32>(0.0))) + min(max(q2.x, q2.y), 0.0) - rInner;\n\n  // Subtle organic convex cushion (~4 world units) so reflections curve like sculpted glass\n  let uNorm = p.xy / max(vec2<f32>(halfW, halfH), vec2<f32>(1.0));\n  let rSq = clamp(dot(uNorm, uNorm), 0.0, 1.5);\n  let dome = (1.0 - smoothstep(0.0, 1.15, rSq)) * min(4.2, halfD * 0.14);\n\n  let dz = abs(p.z) - max(1.0, halfD - bev + dome);\n  let w2 = vec2<f32>(d2, dz);\n  return length(max(w2, vec2<f32>(0.0))) + min(max(w2.x, w2.y), 0.0) - bev;\n}\n\nfn calcSlabNormal(\n  p: vec3<f32>,\n  halfW: f32,\n  halfH: f32,\n  halfD: f32,\n  cornerR: f32,\n  bevel: f32\n) -> vec3<f32> {\n  let e = 0.6;\n  let k0 = vec3<f32>( 1.0, -1.0, -1.0);\n  let k1 = vec3<f32>(-1.0, -1.0,  1.0);\n  let k2 = vec3<f32>(-1.0,  1.0, -1.0);\n  let k3 = vec3<f32>( 1.0,  1.0,  1.0);\n  let g =\n    k0 * sdLiquidSlab(p + k0 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k1 * sdLiquidSlab(p + k1 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k2 * sdLiquidSlab(p + k2 * e, halfW, halfH, halfD, cornerR, bevel) +\n    k3 * sdLiquidSlab(p + k3 * e, halfW, halfH, halfD, cornerR, bevel);\n  return g / max(length(g), 1e-6);\n}\n\nfn studioEnvReflection(R: vec3<f32>, accent: vec3<f32>) -> vec3<f32> {\n  // Overhead architectural studio softbox\n  let topStrip = smoothstep(0.32, 0.86, R.y) * (1.0 - smoothstep(0.45, 0.95, abs(R.x)));\n  // Crisp side rim softboxes\n  let sideStrip = smoothstep(0.48, 0.92, abs(R.x)) * (1.0 - smoothstep(0.55, 0.95, abs(R.y)));\n  // Warm lower floor/accent bounce\n  let floorBounce = smoothstep(-0.85, -0.25, R.y) * (1.0 - smoothstep(0.0, 0.35, R.y));\n  let skyGrad = mix(vec3<f32>(0.06, 0.07, 0.10), vec3<f32>(0.24, 0.28, 0.35), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));\n  return skyGrad\n    + vec3<f32>(1.15, 1.12, 1.08) * topStrip * 0.72\n    + vec3<f32>(0.78, 0.92, 1.14) * sideStrip * 0.52\n    + mix(vec3<f32>(0.22, 0.24, 0.28), accent, 0.42) * floorBounce * 0.28;\n}\n\n@fragment\nfn fs_glass(inp: VsOut) -> @location(0) vec4<f32> {\n  let halfW = max(2.0, u.boxDims.x);\n  let halfH = max(2.0, u.boxDims.y);\n  let halfD = max(2.0, u.boxDims.z);\n  let cornerR = u.boxDims.w;\n  let bevel = u.optics0.x;\n  let ior = u.optics0.y;\n  let dispersion = u.optics0.z;\n  let frost = u.optics0.w;\n  let refrStrength = u.optics1.x;\n  let nodeOpacity = u.optics1.y;\n  let emissiveGain = u.optics1.z;\n  let matIdx = u.optics1.w;\n  let tintCol = u.tintRgba.rgb;\n  let frameIndex = u.tintRgba.w;\n  let accentCol = u.accentRgba.rgb;\n  let aspect = max(u.accentRgba.w, 0.5);\n\n  if (nodeOpacity <= 1e-4) {\n    discard;\n  }\n\n  // Unproject screen pixel into world-space camera ray\n  let ndc = vec2<f32>(inp.uv.x * 2.0 - 1.0, 1.0 - inp.uv.y * 2.0);\n  let nearW = u.invVP * vec4<f32>(ndc, 0.0, 1.0);\n  let farW = u.invVP * vec4<f32>(ndc, 1.0, 1.0);\n  let nearSign = select(1.0, -1.0, nearW.w < 0.0);\n  let farSign = select(1.0, -1.0, farW.w < 0.0);\n  let pNear = nearW.xyz / (max(abs(nearW.w), 1e-6) * nearSign);\n  let pFar = farW.xyz / (max(abs(farW.w), 1e-6) * farSign);\n  let roWorld = pNear;\n  let rayDelta = pFar - pNear;\n  let rdWorld = rayDelta / max(length(rayDelta), 1e-6);\n\n  // Transform world ray into slab-local 3D coordinates\n  let ro = (u.invModel * vec4<f32>(roWorld, 1.0)).xyz;\n  let rdRaw = (u.invModel * vec4<f32>(rdWorld, 0.0)).xyz;\n  let rd = rdRaw / max(length(rdRaw), 1e-6);\n\n  // Fast exact ray-AABB rejection against padded slab bounds\n  let aabbHalf = vec3<f32>(halfW + 6.0, halfH + 6.0, halfD + 10.0);\n  let rdSafe = vec3<f32>(\n    select(rd.x, 1e-6, abs(rd.x) < 1e-6),\n    select(rd.y, 1e-6, abs(rd.y) < 1e-6),\n    select(rd.z, 1e-6, abs(rd.z) < 1e-6)\n  );\n  let invRd = vec3<f32>(1.0) / rdSafe;\n  let t0 = (-aabbHalf - ro) * invRd;\n  let t1 = ( aabbHalf - ro) * invRd;\n  let tMinV = min(t0, t1);\n  let tMaxV = max(t0, t1);\n  let tEnter = max(max(tMinV.x, tMinV.y), tMinV.z);\n  let tExit = min(min(tMaxV.x, tMaxV.y), tMaxV.z);\n\n  if (tExit < 0.0 || tEnter > tExit) {\n    discard;\n  }\n\n  // Analytical sphere trace (max 40 steps, hit threshold 0.15 world units)\n  var t = max(0.0, tEnter);\n  var hit = false;\n  var minDist = 1e6;\n  var tClosest = t;\n\n  for (var i: i32 = 0; i < 40; i = i + 1) {\n    if (t > tExit) {\n      break;\n    }\n    let p = ro + rd * t;\n    let d = sdLiquidSlab(p, halfW, halfH, halfD, cornerR, bevel);\n    if (d < minDist) {\n      minDist = d;\n      tClosest = t;\n    }\n    if (d < 0.15) {\n      hit = true;\n      break;\n    }\n    t = t + d * 0.92;\n  }\n\n  if (!hit && minDist > 1.35) {\n    discard;\n  }\n\n  let edgeAA = select(1.0 - smoothstep(0.0, 1.35, minDist), 1.0, hit);\n  if (edgeAA <= 1e-4) {\n    discard;\n  }\n\n  let pLocal = ro + rd * select(tClosest, t, hit);\n  let nLocal = calcSlabNormal(pLocal, halfW, halfH, halfD, cornerR, bevel);\n\n  // Transform local normal to world space via inverse-transpose of model matrix\n  let nWorldRaw = vec3<f32>(\n    dot(u.invModel[0].xyz, nLocal),\n    dot(u.invModel[1].xyz, nLocal),\n    dot(u.invModel[2].xyz, nLocal)\n  );\n  let N = nWorldRaw / max(length(nWorldRaw), 1e-6);\n  let V = -rdWorld;\n  let ndv = clamp(dot(N, V), 0.0, 1.0);\n  let fresnel = pow(max(1.0 - ndv, 0.0), 3.8);\n  let fresnelSoft = pow(max(1.0 - ndv, 0.0), 2.1);\n\n  // Curved 3D bevel perimeter and thick side-wall masks (monotonic smoothstep)\n  let bevelMask = 1.0 - smoothstep(0.25, 0.96, abs(nLocal.z));\n  let sideWallMask = 1.0 - smoothstep(0.05, 0.35, abs(nLocal.z));\n\n  // Real-time Snell's law screen-space refraction with bevel magnification & RGB prism dispersion\n  let baseShift = vec2<f32>(-N.x, N.y) * (ior - 1.0) * refrStrength * (0.045 + bevelMask * 0.125);\n  let disp = dispersion * (0.35 + bevelMask * 1.25);\n  let uvMin = vec2<f32>(0.002);\n  let uvMax = vec2<f32>(0.998);\n  let uvR = clamp(inp.uv + baseShift * (1.0 - disp * 0.42), uvMin, uvMax);\n  let uvG = clamp(inp.uv + baseShift, uvMin, uvMax);\n  let uvB = clamp(inp.uv + baseShift * (1.0 + disp * 0.42), uvMin, uvMax);\n\n  // Frosted glass center blur (12-tap Vogel circular disk); thick curved bevels stay crystal-clear\n  let frostBlur = frost * (1.0 - bevelMask * 0.72);\n  var refrCol = vec3<f32>(0.0);\n  if (frostBlur > 0.005) {\n    let n = ignGlass(inp.pos.xy, frameIndex);\n    let baseAngle = n * 6.2831853;\n    let radUv = vec2<f32>(frostBlur * 0.020 / aspect, frostBlur * 0.020);\n    var acc = vec3<f32>(0.0);\n    for (var k: i32 = 0; k < 12; k = k + 1) {\n      let fk = f32(k);\n      let r = sqrt((fk + 0.5) / 12.0);\n      let theta = fk * 2.3999632 + baseAngle;\n      let off = vec2<f32>(cos(theta), sin(theta)) * r * radUv;\n      let sr = textureSampleLevel(refractTex, samp, clamp(uvR + off, uvMin, uvMax), 0.0).r;\n      let sg = textureSampleLevel(refractTex, samp, clamp(uvG + off, uvMin, uvMax), 0.0).g;\n      let sb = textureSampleLevel(refractTex, samp, clamp(uvB + off, uvMin, uvMax), 0.0).b;\n      acc = acc + vec3<f32>(sr, sg, sb);\n    }\n    refrCol = acc / 12.0;\n  } else {\n    let sr = textureSampleLevel(refractTex, samp, uvR, 0.0).r;\n    let sg = textureSampleLevel(refractTex, samp, uvG, 0.0).g;\n    let sb = textureSampleLevel(refractTex, samp, uvB, 0.0).b;\n    refrCol = vec3<f32>(sr, sg, sb);\n  }\n\n  // Beer-Lambert optical glass body tint & material presets\n  let envR = reflect(-V, N);\n  let envCol = studioEnvReflection(envR, accentCol);\n  var bodyCol = mix(refrCol, refrCol * tintCol, 0.22 + bevelMask * 0.35);\n\n  if (matIdx >= 0.5 && matIdx < 1.5) {\n    // frostedCrystal: luminous frosted milky crystal core with crystal-clear beveled edges\n    let scatter = tintCol * (0.10 + frostBlur * 0.22) * (1.0 - bevelMask * 0.65);\n    bodyCol = mix(refrCol, refrCol * tintCol * 0.94 + scatter, 0.32 + (1.0 - bevelMask) * 0.22);\n  } else if (matIdx >= 1.5 && matIdx < 2.5) {\n    // obsidianGlass: deep dark smoked glass with anodized metallic reflection & bright edges\n    let smoked = refrCol * 0.30 * mix(vec3<f32>(1.0), tintCol, 0.45) + tintCol * 0.14;\n    let metalMix = 0.56 * (1.0 - bevelMask * 0.35);\n    bodyCol = mix(smoked, envCol * (tintCol * 0.75 + vec3<f32>(0.18)), metalMix);\n  } else if (matIdx >= 2.5) {\n    // titaniumGlass: brushed silver anodized titanium core + liquid crystal chamfered edges\n    let brush = 0.96 + 0.04 * sin(pLocal.y * 0.75 + pLocal.x * 0.04);\n    let metalBase = (tintCol * 0.46 + envCol * 0.58) * brush;\n    let glassEdge = mix(refrCol * tintCol, envCol * 1.15, 0.45);\n    bodyCol = mix(metalBase, glassEdge, bevelMask * 0.62);\n  }\n\n  // Internal glass wall bounce & caustic rim sheen along thick 3D bevels/sides\n  let internalBounce = smoothstep(0.12, 0.88, bevelMask);\n  let zBand = 1.0 - smoothstep(0.0, 0.75, abs(pLocal.z) / max(halfD, 1.0));\n  let sideCaustic = sideWallMask * (0.26 + 0.34 * zBand);\n  let phase = (1.0 - ndv) * 4.4 + N.x * 0.75 + N.y * 0.55 + u.camPosTime.w * 0.35;\n  let irid = vec3<f32>(\n    0.5 + 0.5 * cos(phase),\n    0.5 + 0.5 * cos(phase + 2.094395),\n    0.5 + 0.5 * cos(phase + 4.18879)\n  );\n  let rimTint = mix(vec3<f32>(1.0), irid, clamp(dispersion * 0.45, 0.0, 0.45));\n  bodyCol = bodyCol + (envCol * 0.42 + tintCol * 0.18) * (internalBounce * 0.48 + sideCaustic * 0.55);\n\n  // Floating etched front-face artwork suspended slightly recessed inside the liquid glass\n  if (nLocal.z > 0.15) {\n    let pInner = pLocal - rd * 10.0;\n    let lu = pInner.x / (2.0 * halfW) + 0.5;\n    let lv = 0.5 - pInner.y / (2.0 * halfH);\n    if (lu >= 0.0 && lu <= 1.0 && lv >= 0.0 && lv <= 1.0) {\n      let lbl = textureSampleLevel(labelTex, samp, vec2<f32>(lu, lv), 0.0);\n      let frontMask = smoothstep(0.15, 0.55, nLocal.z);\n      let lblA = clamp(lbl.a * frontMask, 0.0, 1.0);\n      bodyCol = bodyCol * (1.0 - lblA * 0.90) + lbl.rgb * frontMask;\n    }\n  }\n\n  // Studio 3-point PBR lighting (key overhead-left, cool right rim, accent bottom-left bounce)\n  let L1 = normalize(vec3<f32>(-0.45, 0.72, 0.55));\n  let L2 = normalize(vec3<f32>( 0.75, 0.25, 0.45));\n  let L3 = normalize(vec3<f32>(-0.50, -0.65, 0.40));\n  let H1 = normalize(L1 + V);\n  let H2 = normalize(L2 + V);\n  let H3 = normalize(L3 + V);\n\n  let specSharp1 = pow(max(dot(N, H1), 0.0), 140.0);\n  let specSharp2 = pow(max(dot(N, H2), 0.0), 110.0);\n  let specSharp3 = pow(max(dot(N, H3), 0.0), 72.0);\n  let specBroad1 = pow(max(dot(N, H1), 0.0), 22.0);\n  let specBroad2 = pow(max(dot(N, H2), 0.0), 20.0);\n\n  let clearCoat =\n    vec3<f32>(1.08, 1.03, 0.96) * (specSharp1 * (0.42 + bevelMask * 1.45) + specBroad1 * (0.035 + bevelMask * 0.22)) +\n    vec3<f32>(0.78, 0.92, 1.14) * (specSharp2 * (0.38 + bevelMask * 1.15) + specBroad2 * (0.025 + bevelMask * 0.18)) +\n    mix(vec3<f32>(1.0), accentCol, 0.65) * (specSharp3 * (0.35 + bevelMask * 0.65) + max(dot(N, L3), 0.0) * bevelMask * 0.30);\n\n  // Physical Schlick Fresnel studio glaze: crystal-clear flat center, blazing luminous 3D glass rims\n  let f0 = select(0.04, 0.16, matIdx >= 1.5);\n  let schlick = f0 + (1.0 - f0) * fresnel;\n  let fresnelGlaze =\n    envCol * (schlick * (0.42 + bevelMask * 0.68)) +\n    rimTint * (0.64 * fresnel + 0.30 * fresnelSoft * bevelMask);\n\n  let finalCol = bodyCol + clearCoat + fresnelGlaze;\n  let finalAlpha = clamp(edgeAA * nodeOpacity, 0.0, 1.0);\n  if (finalAlpha <= 1e-4) {\n    discard;\n  }\n\n  return vec4<f32>(finalCol * finalAlpha * emissiveGain, finalAlpha);\n}\n";
/**
 * True WebGPU raymarched 3D Liquid Glass & Frosted Crystal Hardware Slab node.
 *
 * Renders an analytical 3D rounded-bevel slab with physical depth, real-time Snell refraction
 * of the live stage behind it, RGB chromatic dispersion, studio 3-point PBR speculars,
 * and crisp transparent etched front-face artwork (which also powers `morphTo()` particle
 * sampling and Canvas 2D fallback).
 */
export declare class LiquidGlass3D extends Node3D {
    readonly type = "liquidGlass3d";
    material: LiquidGlassMaterial;
    cornerRadius: number;
    bevel: number;
    refractionStrength: number;
    tint: string;
    accent: string;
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
    constructor(opts?: LiquidGlass3DOptions);
    getProps(): Prop<any>[];
    /**
     * Physically reshapes and spins this exact 3D Liquid Glass monolith into a new silhouette
     * and etched face (swapping face content invisibly at the edge-on spin midpoint — zero dissolve).
     */
    flipTo(target: LiquidGlassFlipTarget, opts?: TweenOptions): Action;
    /** Crisp 3D spring reveal into the slab's initial pose. */
    reveal(opts?: LiquidGlassRevealOptions): Action;
    getDirtyHash(t: number): string | null;
    /**
     * Renders ONLY the crisp etched front-face artwork on a 100% transparent background.
     * Used as `labelTex` inside the WebGPU raymarched glass shader, for `morphTo()` particle
     * importance sampling, and as the etched foreground in Canvas 2D fallback.
     */
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
/**
 * Packs `LiquidGlass3D` uniforms into a 288-byte (`72`-float) 16-byte-aligned `Float32Array`
 * matching `LIQUID_GLASS_3D_WGSL`'s `LiquidGlassUniforms` struct.
 */
export declare function packLiquidGlassUniforms(params: PackLiquidGlassUniformsParams): Float32Array;
//# sourceMappingURL=liquidGlass3d.d.ts.map