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
import { type Action } from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
export type MorphStyle = 'vortex' | 'shatter' | 'swirl' | 'pixelDust' | 'silkWave' | 'crystalShards' | 'magneticGrid' | 'orbitalBloom' | 'glassNeon' | 'neonFilaments';
export type MorphBlendMode = 'alpha' | 'additive';
export type MorphParticleShape = 'spark' | 'dot' | 'square' | 'tri' | 'ring';
export type MorphInteractiveMode = 'repel' | 'vortex' | 'attract';
export interface MorphInteractiveOptions {
    enabled?: boolean;
    mode?: MorphInteractiveMode;
    radius?: number;
    strength?: number;
}
export interface MorphToOptions {
    particles?: number;
    duration?: number;
    style?: MorphStyle;
    shape?: MorphParticleShape;
    blend?: MorphBlendMode;
    /** Lock sampling tightly onto high-contrast foreground strokes/edges & borders (default true for glassNeon/neonFilaments) */
    contourOnly?: boolean;
    palette?: string[];
    delay?: number;
    seed?: number;
    interactive?: MorphInteractiveOptions;
}
export interface EvaluatedParticleState {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    r: number;
    g: number;
    b: number;
    a: number;
    size: number;
}
export declare const PARTICLE_MORPH_MIN_COUNT = 1000;
export declare const PARTICLE_MORPH_MAX_COUNT = 150000;
export declare const PARTICLE_MORPH_DEFAULT_COUNT = 120000;
/** 16 floats = 64 bytes per GPU particle instance (`srcPos`, `dstPos`, `colorSeed`, `misc`). */
export declare const PARTICLE_MORPH_INSTANCE_FLOATS = 16;
export declare const PARTICLE_MORPH_INSTANCE_BYTES: number;
/** 32 floats = 128 bytes O(1) per-frame uniform payload (`vp` + 4x `vec4<f32>`). */
export declare const PARTICLE_MORPH_UNIFORM_FLOATS = 32;
export declare const PARTICLE_MORPH_UNIFORM_BYTES: number;
export declare const MORPH_STYLE_INDEX: Record<MorphStyle, number>;
export declare const MORPH_SHAPE_INDEX: Record<MorphParticleShape, number>;
export declare const MORPH_INTERACTIVE_MODE_INDEX: Record<MorphInteractiveMode, number>;
export declare function smoothstep(edge0: number, edge1: number, x: number): number;
/** Zero-pop crossfade: source fades out smoothly over p in [0.00, 0.16]. */
export declare function sourceFadeOut(p: number): number;
/** Zero-pop crossfade: target fades in smoothly over p in [0.84, 1.00]. */
export declare function targetFadeIn(p: number): number;
/** Zero-pop crossfade: particle cloud ramps in over [0.00, 0.08] and out over [0.92, 1.00]. */
export declare function particleAlpha(p: number): number;
export declare function clampParticleCount(count: number | undefined): number;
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
export declare function sampleNodeParticles(node: Node3D, count: number, t: number, seed: number, contourOnly?: boolean): Float32Array;
/**
 * WebGPU Instanced Analytical SDF Shader (`PARTICLE_MORPH_WGSL`).
 *
 * Renders up to 150,000 3D morphing particles in a single instanced draw call directly into
 * the Linear `rgba16float` HDR stage using an O(1) 128-byte per-frame uniform buffer.
 */
export declare const PARTICLE_MORPH_WGSL = "\nstruct MorphUniforms {\n  vp: mat4x4<f32>,\n  // u0: (progress, particleAlpha, styleIndex, shapeIndex)\n  u0: vec4<f32>,\n  // u1: (viewportW, viewportH, pointScale, emissiveGain)\n  u1: vec4<f32>,\n  // u2: (pointerX, pointerY, pointerRadius, pointerStrength)\n  u2: vec4<f32>,\n  // u3: (pointerMode, deterministic, seed, timeSec)\n  u3: vec4<f32>,\n};\n\nstruct MorphParticle {\n  // xyz = world source position at startTime, w = normalized rank [0..1]\n  srcPos: vec4<f32>,\n  // xyz = world target position at endTime, w = base size in px\n  dstPos: vec4<f32>,\n  // rgb = source linear RGB, a = deterministic rand01 [0..1]\n  colorSeed: vec4<f32>,\n  // rgb = target linear RGB, w = Sobel edge weight [0..1]\n  misc: vec4<f32>,\n};\n\n@group(0) @binding(0) var<uniform> u: MorphUniforms;\n@group(0) @binding(1) var<storage, read> particles: array<MorphParticle>;\n\nstruct VsOut {\n  @builtin(position) pos: vec4<f32>,\n  @location(0) localUv: vec2<f32>,\n  @location(1) color: vec4<f32>,\n  @location(2) shapeAndStretch: vec2<f32>,\n};\n\nconst PI_F: f32 = 3.14159265359;\nconst TAU_F: f32 = 6.28318530718;\n\nfn quinticEase(p: f32) -> f32 {\n  let c = clamp(p, 0.0, 1.0);\n  return c * c * c * (c * (6.0 * c - 15.0) + 10.0);\n}\n\nfn hash01_u(n: u32) -> f32 {\n  var x = n ^ 0x9e3779b9u;\n  x = x ^ (x >> 16u);\n  x = x * 0x7feb352du;\n  x = x ^ (x >> 15u);\n  x = x * 0x846ca68bu;\n  x = x ^ (x >> 16u);\n  return f32(x) / 4294967296.0;\n}\n\nfn evalMorphWorldPos(pt: MorphParticle, pRaw: f32, styleIdx: u32) -> vec3<f32> {\n  let p = clamp(pRaw, 0.0, 1.0);\n  let src = pt.srcPos.xyz;\n  let dst = pt.dstPos.xyz;\n  if (p <= 0.0) { return src; }\n  if (p >= 1.0) { return dst; }\n\n  let rank = pt.srcPos.w;\n  let rand = pt.colorSeed.w;\n  let e = quinticEase(p);\n  let sinP = sin(PI_F * p);\n  let env = sinP * sinP;\n\n  if (styleIdx == 8u) {\n    // glassNeon: element-to-element magnetic glass-neon streams reacting to a sweeping 3D energy core\n    let xNorm = clamp((src.x + 520.0) / 1040.0, 0.0, 1.0);\n    let staggerSpan = 0.34;\n    let pLocal = clamp((p - xNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let coreX = sin((p - 0.5) * PI_F * 1.4) * 320.0;\n    let coreY = cos(p * PI_F * 2.0) * 110.0;\n    let rel = base.xy - vec2<f32>(coreX, coreY);\n    let dist = length(rel) + 1e-4;\n    let influence = exp(-(dist * dist) / (240.0 * 240.0)) * envLocal;\n    let tang = vec2<f32>(-rel.y / dist, rel.x / dist);\n    let rad = rel / dist;\n    let disp = (tang * 145.0 + rad * 75.0) * influence;\n    let ribbonZ = (sin(src.y * 0.012 + pLocal * PI_F * 2.5) * 95.0 + 140.0 * influence) * envLocal;\n    return vec3<f32>(base.x + disp.x, base.y + disp.y, base.z + ribbonZ);\n  }\n\n  if (styleIdx == 9u) {\n    // neonFilaments: razor-sharp element-to-element light-emissive glass-neon weaving\n    let bandNorm = clamp((src.y + 320.0) / 640.0, 0.0, 1.0);\n    let staggerSpan = 0.38;\n    let pLocal = clamp((p - (1.0 - bandNorm) * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let arcY = sin(src.x * 0.008 + pLocal * PI_F * 2.0) * 72.0 * envLocal;\n    let arcX = cos(src.y * 0.010 - pLocal * PI_F * 1.6) * 44.0 * envLocal;\n    let arcZ = (110.0 + 95.0 * cos(src.x * 0.006 - src.y * 0.006)) * envLocal;\n    return vec3<f32>(base.x + arcX, base.y + arcY, base.z + arcZ);\n  }\n\n  if (styleIdx == 4u) {\n    // silkWave: coherent left-to-right laminar fluid-silk ribbon wave\n    let xNorm = clamp((src.x + 520.0) / 1040.0, 0.0, 1.0);\n    let staggerSpan = 0.44;\n    let pLocal = clamp((p - xNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let ribbonPhase = src.y * 0.011 + pLocal * PI_F * 2.2;\n    let flowY = sin(ribbonPhase) * (46.0 + 18.0 * rand) * envLocal;\n    let flowX = cos(src.y * 0.008 - pLocal * PI_F * 1.5) * 28.0 * envLocal;\n    let crestZ = (90.0 + 75.0 * sin(src.x * 0.008 + src.y * 0.006)) * envLocal;\n    return vec3<f32>(base.x + flowX, base.y + flowY, base.z + crestZ);\n  }\n\n  if (styleIdx == 5u) {\n    // crystalShards: coherent 3D Voronoi-like faceted glass chunks tumbling in space\n    let cellX = i32(floor((src.x + 1000.0) / 92.0));\n    let cellY = i32(floor((src.y + 1000.0) / 92.0));\n    let cid = u32((cellX * 73856093) ^ (cellY * 19349663));\n    let h0 = hash01_u(cid ^ 0x51a7d101u);\n    let h1 = hash01_u(cid ^ 0x51a7d202u);\n    let h2 = hash01_u(cid ^ 0x51a7d303u);\n    let staggerSpan = 0.32;\n    let pLocal = clamp((p - h0 * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let ang = h1 * TAU_F;\n    let dist = (65.0 + 150.0 * h2) * envLocal;\n    let localCx = f32(cellX) * 92.0 - 1000.0 + 46.0;\n    let localCy = f32(cellY) * 92.0 - 1000.0 + 46.0;\n    let spin = (h2 - 0.5) * 1.6 * envLocal;\n    let cs = cos(spin);\n    let sn = sin(spin);\n    let relX = src.x - localCx;\n    let relY = src.y - localCy;\n    let rotDx = (relX * cs - relY * sn - relX) * envLocal;\n    let rotDy = (relX * sn + relY * cs - relY) * envLocal;\n    return vec3<f32>(\n      base.x + cos(ang) * dist + rotDx,\n      base.y + sin(ang) * dist + rotDy,\n      base.z + (40.0 + 185.0 * (h0 - 0.35)) * envLocal\n    );\n  }\n\n  if (styleIdx == 6u) {\n    // magneticGrid: Swiss architectural 22px 3D matrix with diagonal Z wave\n    let diagNorm = clamp((src.x * 0.72 - src.y * 0.48 + 520.0) / 1040.0, 0.0, 1.0);\n    let staggerSpan = 0.42;\n    let pLocal = clamp((p - diagNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let grid = 22.0;\n    let gx = round(base.x / grid) * grid;\n    let gy = round(base.y / grid) * grid;\n    let snap = min(1.0, envLocal * 1.45);\n    let liftZ = (115.0 + 32.0 * sin(gx * 0.025 + gy * 0.025)) * envLocal;\n    return vec3<f32>(mix(base.x, gx, snap), mix(base.y, gy, snap), base.z + liftZ);\n  }\n\n  if (styleIdx == 7u) {\n    // orbitalBloom: minimalist radial peel into sleek 3D elliptical light arc\n    let rNorm = clamp(length(src.xy) / 420.0, 0.0, 1.0);\n    let staggerSpan = 0.36;\n    let pLocal = clamp((p - rNorm * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let baseAng = atan2(src.y, src.x);\n    let sweepAng = baseAng + eLocal * PI_F * 1.35;\n    let ringR = mix(length(src.xy), 340.0 + 70.0 * (rand - 0.5), envLocal);\n    let arcX = cos(sweepAng) * ringR;\n    let arcY = sin(sweepAng) * ringR * 0.36;\n    let arcZ = sin(sweepAng) * ringR * 0.55;\n    return vec3<f32>(\n      mix(base.x, arcX, envLocal * 0.78),\n      mix(base.y, arcY, envLocal * 0.78),\n      base.z + arcZ * envLocal\n    );\n  }\n\n  if (styleIdx == 3u) {\n    // pixelDust: quantized grid lift + staggered wave by particle rank\n    let staggerSpan = 0.35;\n    let pLocal = clamp((p - rank * staggerSpan) / (1.0 - staggerSpan), 0.0, 1.0);\n    let eLocal = quinticEase(pLocal);\n    let sLocal = sin(PI_F * pLocal);\n    let envLocal = sLocal * sLocal;\n    let base = mix(src, dst, eLocal);\n    let grid = 16.0;\n    let qx = round(base.x / grid) * grid - base.x;\n    let qy = round(base.y / grid) * grid - base.y;\n    let liftZ = (35.0 + 110.0 * rand) * envLocal;\n    return vec3<f32>(\n      base.x + qx * envLocal * 0.85,\n      base.y + qy * envLocal * 0.85 + 24.0 * envLocal * (rand - 0.5),\n      base.z + liftZ\n    );\n  }\n\n  let base = mix(src, dst, e);\n\n  if (styleIdx == 0u) {\n    // vortex: tangential helical orbit + radial expansion peak at p = 0.5\n    let phi = rand * TAU_F + rank * 4.0;\n    let ang = phi + e * PI_F * 2.5;\n    let radius = (40.0 + 180.0 * (0.35 + 0.65 * rand)) * env;\n    return base + vec3<f32>(\n      cos(ang) * radius,\n      sin(ang) * radius,\n      sin(ang * 1.5 + rank * TAU_F) * radius * 0.65\n    );\n  }\n\n  if (styleIdx == 1u) {\n    // shatter: ballistic radial explosion + Z scatter + spring pull\n    let az = rand * TAU_F + rank * 12.56637;\n    let el = (hash01_u(u32(rank * 1000000.0)) - 0.5) * PI_F;\n    let cosEl = cos(el);\n    let dir = vec3<f32>(cos(az) * cosEl, sin(az) * cosEl, sin(el));\n    let blast = (70.0 + 220.0 * (0.25 + 0.75 * rand)) * env * (1.25 - 0.5 * p);\n    let springPull = clamp(e + 0.06 * sin(p * PI_F * 3.0) * env, 0.0, 1.0);\n    return mix(src, dst, springPull) + vec3<f32>(dir.x * blast, dir.y * blast, dir.z * blast * 1.15);\n  }\n\n  // swirl: 2D curl-harmonic wave\n  let freq = 0.0045;\n  let phase = p * TAU_F + rank * TAU_F;\n  let amp = (95.0 + 85.0 * rand) * env;\n  let curlX = sin(base.y * freq + phase) * amp;\n  let curlY = -cos(base.x * freq + phase * 0.85) * amp;\n  let curlZ = sin((base.x + base.y) * freq * 0.7 + phase) * (60.0 + 50.0 * rand) * env;\n  return base + vec3<f32>(curlX, curlY, curlZ);\n}\n\nfn applyInteractiveForce(worldPos: vec3<f32>, p: f32) -> vec3<f32> {\n  // Strictly disabled when deterministic == 1.0 or pointerStrength <= 0\n  if (u.u3.y >= 0.5 || u.u2.w <= 1e-4) {\n    return worldPos;\n  }\n  let sinP = sin(PI_F * clamp(p, 0.0, 1.0));\n  let env = sinP * sinP;\n  let delta = worldPos.xy - u.u2.xy;\n  let dist = length(delta);\n  let radius = max(u.u2.z, 1.0);\n  let falloff = (1.0 - smoothstep(0.0, radius, dist)) * env;\n  if (falloff <= 1e-4) {\n    return worldPos;\n  }\n  let dir = delta / max(dist, 1e-4);\n  let strength = u.u2.w * falloff;\n  let mode = u32(u.u3.x + 0.5);\n  var disp = vec2<f32>(0.0);\n  if (mode == 0u) {\n    disp = dir * strength;\n  } else if (mode == 1u) {\n    disp = vec2<f32>(-dir.y, dir.x) * strength;\n  } else {\n    disp = -dir * strength;\n  }\n  return vec3<f32>(worldPos.x + disp.x, worldPos.y + disp.y, worldPos.z);\n}\n\n@vertex\nfn vs_morph(\n  @builtin(vertex_index) vid: u32,\n  @builtin(instance_index) iid: u32\n) -> VsOut {\n  var corners = array<vec2<f32>, 6>(\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0,  1.0), vec2<f32>( 1.0, -1.0),\n    vec2<f32>(-1.0,  1.0), vec2<f32>( 1.0, -1.0), vec2<f32>(-1.0, -1.0)\n  );\n  let corner = corners[vid];\n  let pt = particles[iid];\n\n  let p = clamp(u.u0.x, 0.0, 1.0);\n  let pAlpha = clamp(u.u0.y, 0.0, 1.0);\n  let styleIdx = u32(u.u0.z + 0.5);\n  let shapeIdx = u32(u.u0.w + 0.5);\n\n  let worldCurr = applyInteractiveForce(evalMorphWorldPos(pt, p, styleIdx), p);\n  let pPrev = clamp(p - 0.012, 0.0, 1.0);\n  let worldPrev = applyInteractiveForce(evalMorphWorldPos(pt, pPrev, styleIdx), pPrev);\n\n  let clipCurr = u.vp * vec4<f32>(worldCurr, 1.0);\n  let clipPrev = u.vp * vec4<f32>(worldPrev, 1.0);\n\n  let viewport = max(u.u1.xy, vec2<f32>(1.0));\n  let ndcCurr = clipCurr.xy / max(clipCurr.w, 1e-3);\n  let ndcPrev = clipPrev.xy / max(clipPrev.w, 1e-3);\n  let velPx = (ndcCurr - ndcPrev) * 0.5 * viewport;\n  let speedPx = length(velPx);\n\n  let edgeBoost = 1.0 + pt.misc.w * 0.35;\n  let baseSize = max(1.0, pt.dstPos.w * u.u1.z * edgeBoost);\n\n  // Align spark streaks along projected screen-space velocity\n  var axisX = vec2<f32>(1.0, 0.0);\n  var axisY = vec2<f32>(0.0, 1.0);\n  var stretch = 1.0;\n  let isNeon = styleIdx == 8u || styleIdx == 9u;\n  if ((shapeIdx == 0u || isNeon) && speedPx > 0.2) {\n    axisX = velPx / speedPx;\n    axisY = vec2<f32>(-axisX.y, axisX.x);\n    let maxStretch = select(4.5, select(5.5, 8.2, styleIdx == 9u), isNeon);\n    let stretchGain = select(0.14, select(0.24, 0.38, styleIdx == 9u), isNeon);\n    stretch = clamp(1.0 + speedPx * stretchGain, 1.0, maxStretch);\n  }\n\n  let offsetPx = axisX * (corner.x * baseSize * stretch) + axisY * (corner.y * baseSize);\n\n  let rgbBase = mix(pt.colorSeed.rgb, pt.misc.rgb, quinticEase(p));\n  // Mutual velocity-driven plasma flare + iridescent glass shift for additive glass-neon modes\n  let glint = select(0.0, clamp(speedPx * 0.055, 0.0, 1.25), styleIdx >= 4u);\n  let neonEnergy = select(1.0, select(0.24 + glint * 0.38, 0.28 + glint * 0.45, styleIdx == 9u), isNeon);\n  let rgb = select(\n    rgbBase * (1.0 + glint * 0.65) + vec3<f32>(glint * 0.22),\n    (rgbBase * 1.15 + vec3<f32>(0.18, 0.24, 0.32) * glint) * neonEnergy,\n    isNeon\n  );\n  let emissive = max(1.0, u.u1.w);\n  let sizeScale = select(\n    1.0,\n    select(\n      select(0.72, 0.92, styleIdx == 5u || styleIdx == 6u),\n      select(1.65, 1.25, styleIdx == 9u),\n      isNeon\n    ),\n    styleIdx >= 4u\n  );\n  let adjOffsetPx = offsetPx * sizeScale;\n  let adjNdcOffset = (adjOffsetPx / (0.5 * viewport)) * max(clipCurr.w, 1e-3);\n\n  var out: VsOut;\n  out.pos = vec4<f32>(clipCurr.x + adjNdcOffset.x, clipCurr.y + adjNdcOffset.y, clipCurr.z, clipCurr.w);\n  out.localUv = corner;\n  out.color = vec4<f32>(rgb * emissive, pAlpha * select(1.0, 0.86, styleIdx == 7u));\n  out.shapeAndStretch = vec2<f32>(select(f32(shapeIdx), select(8.0, 9.0, styleIdx == 9u), isNeon), stretch);\n  return out;\n}\n\nfn sdRoundedBox(p: vec2<f32>, b: vec2<f32>, r: f32) -> f32 {\n  let q = abs(p) - b + vec2<f32>(r);\n  return length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0) - r;\n}\n\nfn sdEquilateralTriangle(pIn: vec2<f32>, r: f32) -> f32 {\n  let k = 1.7320508;\n  var p = pIn;\n  p.x = abs(p.x) - r;\n  p.y = p.y + r / k;\n  if (p.x + k * p.y > 0.0) {\n    p = vec2<f32>(p.x - k * p.y, -k * p.x - p.y) * 0.5;\n  }\n  p.x = p.x - clamp(p.x, -2.0 * r, 0.0);\n  return -length(p) * sign(p.y);\n}\n\n@fragment\nfn fs_morph(inp: VsOut) -> @location(0) vec4<f32> {\n  let uv = inp.localUv;\n  let shapeIdx = u32(inp.shapeAndStretch.x + 0.5);\n  let aa = 0.14;\n  var cov = 0.0;\n\n  if (shapeIdx == 8u || shapeIdx == 9u) {\n    // Optical HDR additive glass-neon bead/filament: soft outer glass corona + hot neon core + specular bead glint\n    let r2 = dot(uv, uv);\n    if (r2 >= 1.0) { discard; }\n    let corona = exp(-r2 * 4.2) * 0.28;\n    let core = exp(-r2 * 22.0) * 0.85;\n    let glassGlint = (1.0 - smoothstep(0.0, 0.32, length(uv - vec2<f32>(-0.22, 0.22)))) * 0.45;\n    let energy = (corona + core) * inp.color.a;\n    let outRgb = inp.color.rgb * energy + vec3<f32>(glassGlint * inp.color.a * 0.35);\n    return vec4<f32>(outRgb, clamp(energy, 0.0, 1.0));\n  } else if (shapeIdx == 0u) {\n    // spark: velocity-elongated luminous streak with hot core\n    let d = length(vec2<f32>(uv.x * 0.85, uv.y * 1.25));\n    let outer = 1.0 - smoothstep(0.25, 1.0, d);\n    let core = 1.0 - smoothstep(0.0, 0.45, d);\n    cov = clamp(outer * 0.85 + core * 0.55, 0.0, 1.0);\n  } else if (shapeIdx == 1u) {\n    // dot: crisp circular disc\n    let d = length(uv) - 0.82;\n    cov = 1.0 - smoothstep(-aa, aa, d);\n  } else if (shapeIdx == 2u) {\n    // square: crisp rounded voxel square\n    let d = sdRoundedBox(uv, vec2<f32>(0.76, 0.76), 0.16);\n    cov = 1.0 - smoothstep(-aa, aa, d);\n  } else if (shapeIdx == 3u) {\n    // tri: equilateral triangle shard\n    let d = sdEquilateralTriangle(uv * vec2<f32>(1.0, -1.0), 0.72);\n    cov = 1.0 - smoothstep(-aa, aa, d);\n  } else {\n    // ring: crisp hollow ring\n    let d = abs(length(uv) - 0.62) - 0.16;\n    cov = 1.0 - smoothstep(-aa, aa, d);\n  }\n\n  let alpha = cov * inp.color.a;\n  if (alpha <= 1e-4) {\n    discard;\n  }\n  return vec4<f32>(inp.color.rgb * alpha, alpha);\n}\n";
export interface ParticleMorphFieldOptions extends Node3DOptions, MorphToOptions {
    startTime?: number;
    endTime?: number;
}
/**
 * First-class 3D scene-graph node representing a deterministic 150k GPU particle/voxel morph
 * transition between `sourceNode` and `targetNode`.
 */
export declare class ParticleMorphField extends Node3D {
    readonly type = "particleMorph";
    readonly sourceNode: Node3D;
    readonly targetNode: Node3D;
    startTime: number;
    endTime: number;
    readonly count: number;
    readonly style: MorphStyle;
    readonly shape: MorphParticleShape;
    readonly blend: MorphBlendMode;
    readonly contourOnly: boolean;
    readonly palette: string[];
    readonly seed: number;
    readonly interactive: Required<MorphInteractiveOptions>;
    deterministic: boolean;
    private pointerX;
    private pointerY;
    private pointerActive;
    private cachedSrcSamples;
    private cachedDstSamples;
    private cachedGpuBuffer;
    private cachedWindowKey;
    constructor(sourceNode: Node3D, targetNode: Node3D, opts?: ParticleMorphFieldOptions);
    /** Updates the compiled `[startTime, endTime]` morph window and invalidates cached GPU buffers. */
    setWindow(startTime: number, endTime: number): void;
    /** Updates live interactive pointer coordinates (ignored when `deterministic === true`). */
    setPointer(x: number, y: number, active?: boolean): void;
    /** Clears cached surface samples and GPU instance buffers. */
    invalidateCache(): void;
    /** Pure normalized progress `p` in `[0, 1]` as a function of time `t`. */
    getProgress(t: number): number;
    /** Returns true when `t` lies inside the active `[startTime, endTime]` morph window. */
    isActiveAt(t: number): boolean;
    /** Zero-pop crossfade curve for source node opacity. */
    sourceFadeOut(p: number): number;
    /** Zero-pop crossfade curve for target node opacity. */
    targetFadeIn(p: number): number;
    /** Zero-pop crossfade curve for particle cloud alpha. */
    particleAlpha(p: number): number;
    private ensureSamples;
    /**
     * Pure deterministic analytical 3D particle state evaluator at normalized progress `p`.
     * Zero mutable state: identical inputs always produce bit-for-bit identical outputs.
     */
    evaluateParticleAt(index: number, p: number, srcWorld?: Mat4, dstWorld?: Mat4): EvaluatedParticleState;
    /**
     * Builds (and caches) the per-instance GPU storage buffer (`count * 16` floats = 64 bytes/particle):
     * - `srcPos`: `(worldSrcX, worldSrcY, worldSrcZ, rank)`
     * - `dstPos`: `(worldDstX, worldDstY, worldDstZ, baseSizePx)`
     * - `colorSeed`: `(srcLinR, srcLinG, srcLinB, rand01)`
     * - `misc`: `(dstLinR, dstLinG, dstLinB, edgeWeight)`
     *
     * Built once per morph pair and cached so per-frame GPU rendering is O(1) uniform write.
     */
    buildGpuInstanceBuffer(_t?: number): Float32Array;
    /** Packs the O(1) per-frame 128-byte uniform buffer for `PARTICLE_MORPH_WGSL`. */
    buildGpuUniformData(vpMatrix: Mat4, t: number, viewportW: number, viewportH: number, pointScale?: number, worldOpacity?: number, emissiveOverride?: number): Float32Array;
    /** Deterministic Canvas 2D fallback (capped at 4,000 particles) when WebGPU is unavailable. */
    renderSurface(ctx: CanvasRenderingContext2D, width: number, height: number, t: number): void;
    dispose(): void;
}
/**
 * Compiles a zero-pop particle morph transition from `source` to `target`:
 *  - Records `[startTime, endTime]` on `field`
 *  - Crossfades `source.opacity` (`1 -> 0` over the first 16%) and `target.opacity` (`0 -> 1` over the last 16%)
 *  - Attaches `field` to `source`'s stage root if not already attached.
 */
export declare function createMorphAction(source: Node3D, target: Node3D, opts?: MorphToOptions): {
    action: Action;
    field: ParticleMorphField;
};
//# sourceMappingURL=particleMorph.d.ts.map