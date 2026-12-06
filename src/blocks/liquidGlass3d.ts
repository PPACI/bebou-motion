import { clamp } from '../math.js';
import {
  createAllAction,
  createChainAction,
  createWaitAction,
  Prop,
  spring,
  type Action,
  type EaseSpec,
  type TweenOptions,
} from '../reactive.js';
import { Node3D, type Mat4, type Node3DOptions } from '../stage.js';
import { parseHexRgb01, srgbChannelToLinear } from '../webgpu.js';
import {
  DISPLAY_FONT_STACK,
  drawTrackedText,
  fnv1a32,
  measureTrackedTextWidth,
  safeMeasureWidth,
  TEXT_FONT_STACK,
  traceRoundedRect,
} from './utils.js';

export type LiquidGlassMaterial =
  | 'liquidGlass'
  | 'frostedCrystal'
  | 'obsidianGlass'
  | 'titaniumGlass';

export const LIQUID_GLASS_MATERIAL_INDEX: Record<LiquidGlassMaterial, number> = {
  liquidGlass: 0,
  frostedCrystal: 1,
  obsidianGlass: 2,
  titaniumGlass: 3,
};

/** 72 floats = 288 bytes (3x mat4x4 + 6x vec4, strictly 16-byte aligned). */
export const LIQUID_GLASS_UNIFORM_FLOATS = 72;
export const LIQUID_GLASS_UNIFORM_BYTES = LIQUID_GLASS_UNIFORM_FLOATS * 4;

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

function defaultTintForMaterial(material: LiquidGlassMaterial): string {
  switch (material) {
    case 'frostedCrystal':
      return '#FFFFFF';
    case 'obsidianGlass':
      return '#18181F';
    case 'titaniumGlass':
      return '#E5E7EB';
    case 'liquidGlass':
    default:
      return '#EEF6FF';
  }
}

function defaultThemeForMaterial(material: LiquidGlassMaterial): 'dark' | 'light' {
  return material === 'titaniumGlass' ? 'dark' : 'light';
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb01(hex);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/**
 * Analytical WebGPU raymarched 3D Liquid Glass & Frosted Crystal Hardware Slab shader.
 *
 * Strictly uses `textureSampleLevel(..., 0.0)` everywhere (zero implicit derivatives)
 * and monotonic `smoothstep(low, high, x)` ranges for cross-platform WGSL spec compliance.
 */
export const LIQUID_GLASS_3D_WGSL = /* wgsl */ `
struct LiquidGlassUniforms {
  invVP: mat4x4<f32>,
  invModel: mat4x4<f32>,
  model: mat4x4<f32>,
  // (camX, camY, camZ, timeSec)
  camPosTime: vec4<f32>,
  // (halfW, halfH, halfD, cornerRadius)
  boxDims: vec4<f32>,
  // (bevel, ior, dispersion, frost)
  optics0: vec4<f32>,
  // (refractionStrength, opacity, emissiveGain, materialIndex)
  optics1: vec4<f32>,
  // (tintLinR, tintLinG, tintLinB, frameIndex)
  tintRgba: vec4<f32>,
  // (accentLinR, accentLinG, accentLinB, viewportAspect)
  accentRgba: vec4<f32>,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var refractTex: texture_2d<f32>;
@group(0) @binding(2) var labelTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: LiquidGlassUniforms;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_glass(@builtin(vertex_index) vid: u32) -> VsOut {
  var pts = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let p = pts[vid];
  var out: VsOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return out;
}

fn ignGlass(px: vec2<f32>, frame: f32) -> f32 {
  let p = px + vec2<f32>(frame * 5.588238, frame * 2.138923);
  return fract(52.9829189 * fract(dot(p, vec2<f32>(0.06711056, 0.00583715))));
}

/**
 * Exact C1-continuous 3D sculpted rounded hardware slab SDF with 3D Euclidean fillet
 * and subtle convex Liquid Glass cushion dome across front/back faces.
 */
fn sdLiquidSlab(
  p: vec3<f32>,
  halfW: f32,
  halfH: f32,
  halfD: f32,
  cornerR: f32,
  bevel: f32
) -> f32 {
  let bev = clamp(bevel, 1.0, min(min(halfW, halfH) * 0.45, halfD * 0.92));
  let rInner = clamp(cornerR - bev, 1.0, max(1.0, min(halfW, halfH) - bev - 1.0));
  let innerXY = max(vec2<f32>(halfW - bev, halfH - bev) - vec2<f32>(rInner), vec2<f32>(1.0));
  let q2 = abs(p.xy) - innerXY;
  let d2 = length(max(q2, vec2<f32>(0.0))) + min(max(q2.x, q2.y), 0.0) - rInner;

  // Subtle organic convex cushion (~4 world units) so reflections curve like sculpted glass
  let uNorm = p.xy / max(vec2<f32>(halfW, halfH), vec2<f32>(1.0));
  let rSq = clamp(dot(uNorm, uNorm), 0.0, 1.5);
  let dome = (1.0 - smoothstep(0.0, 1.15, rSq)) * min(4.2, halfD * 0.14);

  let dz = abs(p.z) - max(1.0, halfD - bev + dome);
  let w2 = vec2<f32>(d2, dz);
  return length(max(w2, vec2<f32>(0.0))) + min(max(w2.x, w2.y), 0.0) - bev;
}

fn calcSlabNormal(
  p: vec3<f32>,
  halfW: f32,
  halfH: f32,
  halfD: f32,
  cornerR: f32,
  bevel: f32
) -> vec3<f32> {
  let e = 0.6;
  let k0 = vec3<f32>( 1.0, -1.0, -1.0);
  let k1 = vec3<f32>(-1.0, -1.0,  1.0);
  let k2 = vec3<f32>(-1.0,  1.0, -1.0);
  let k3 = vec3<f32>( 1.0,  1.0,  1.0);
  let g =
    k0 * sdLiquidSlab(p + k0 * e, halfW, halfH, halfD, cornerR, bevel) +
    k1 * sdLiquidSlab(p + k1 * e, halfW, halfH, halfD, cornerR, bevel) +
    k2 * sdLiquidSlab(p + k2 * e, halfW, halfH, halfD, cornerR, bevel) +
    k3 * sdLiquidSlab(p + k3 * e, halfW, halfH, halfD, cornerR, bevel);
  return g / max(length(g), 1e-6);
}

fn studioEnvReflection(R: vec3<f32>, accent: vec3<f32>) -> vec3<f32> {
  // Overhead architectural studio softbox
  let topStrip = smoothstep(0.32, 0.86, R.y) * (1.0 - smoothstep(0.45, 0.95, abs(R.x)));
  // Crisp side rim softboxes
  let sideStrip = smoothstep(0.48, 0.92, abs(R.x)) * (1.0 - smoothstep(0.55, 0.95, abs(R.y)));
  // Warm lower floor/accent bounce
  let floorBounce = smoothstep(-0.85, -0.25, R.y) * (1.0 - smoothstep(0.0, 0.35, R.y));
  let skyGrad = mix(vec3<f32>(0.06, 0.07, 0.10), vec3<f32>(0.24, 0.28, 0.35), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
  return skyGrad
    + vec3<f32>(1.15, 1.12, 1.08) * topStrip * 0.72
    + vec3<f32>(0.78, 0.92, 1.14) * sideStrip * 0.52
    + mix(vec3<f32>(0.22, 0.24, 0.28), accent, 0.42) * floorBounce * 0.28;
}

@fragment
fn fs_glass(inp: VsOut) -> @location(0) vec4<f32> {
  let halfW = max(2.0, u.boxDims.x);
  let halfH = max(2.0, u.boxDims.y);
  let halfD = max(2.0, u.boxDims.z);
  let cornerR = u.boxDims.w;
  let bevel = u.optics0.x;
  let ior = u.optics0.y;
  let dispersion = u.optics0.z;
  let frost = u.optics0.w;
  let refrStrength = u.optics1.x;
  let nodeOpacity = u.optics1.y;
  let emissiveGain = u.optics1.z;
  let matIdx = u.optics1.w;
  let tintCol = u.tintRgba.rgb;
  let frameIndex = u.tintRgba.w;
  let accentCol = u.accentRgba.rgb;
  let aspect = max(u.accentRgba.w, 0.5);

  if (nodeOpacity <= 1e-4) {
    discard;
  }

  // Unproject screen pixel into world-space camera ray
  let ndc = vec2<f32>(inp.uv.x * 2.0 - 1.0, 1.0 - inp.uv.y * 2.0);
  let nearW = u.invVP * vec4<f32>(ndc, 0.0, 1.0);
  let farW = u.invVP * vec4<f32>(ndc, 1.0, 1.0);
  let nearSign = select(1.0, -1.0, nearW.w < 0.0);
  let farSign = select(1.0, -1.0, farW.w < 0.0);
  let pNear = nearW.xyz / (max(abs(nearW.w), 1e-6) * nearSign);
  let pFar = farW.xyz / (max(abs(farW.w), 1e-6) * farSign);
  let roWorld = pNear;
  let rayDelta = pFar - pNear;
  let rdWorld = rayDelta / max(length(rayDelta), 1e-6);

  // Transform world ray into slab-local 3D coordinates
  let ro = (u.invModel * vec4<f32>(roWorld, 1.0)).xyz;
  let rdRaw = (u.invModel * vec4<f32>(rdWorld, 0.0)).xyz;
  let rd = rdRaw / max(length(rdRaw), 1e-6);

  // Fast exact ray-AABB rejection against padded slab bounds
  let aabbHalf = vec3<f32>(halfW + 6.0, halfH + 6.0, halfD + 10.0);
  let rdSafe = vec3<f32>(
    select(rd.x, 1e-6, abs(rd.x) < 1e-6),
    select(rd.y, 1e-6, abs(rd.y) < 1e-6),
    select(rd.z, 1e-6, abs(rd.z) < 1e-6)
  );
  let invRd = vec3<f32>(1.0) / rdSafe;
  let t0 = (-aabbHalf - ro) * invRd;
  let t1 = ( aabbHalf - ro) * invRd;
  let tMinV = min(t0, t1);
  let tMaxV = max(t0, t1);
  let tEnter = max(max(tMinV.x, tMinV.y), tMinV.z);
  let tExit = min(min(tMaxV.x, tMaxV.y), tMaxV.z);

  if (tExit < 0.0 || tEnter > tExit) {
    discard;
  }

  // Analytical sphere trace (max 40 steps, hit threshold 0.15 world units)
  var t = max(0.0, tEnter);
  var hit = false;
  var minDist = 1e6;
  var tClosest = t;

  for (var i: i32 = 0; i < 40; i = i + 1) {
    if (t > tExit) {
      break;
    }
    let p = ro + rd * t;
    let d = sdLiquidSlab(p, halfW, halfH, halfD, cornerR, bevel);
    if (d < minDist) {
      minDist = d;
      tClosest = t;
    }
    if (d < 0.15) {
      hit = true;
      break;
    }
    t = t + d * 0.92;
  }

  if (!hit && minDist > 1.35) {
    discard;
  }

  let edgeAA = select(1.0 - smoothstep(0.0, 1.35, minDist), 1.0, hit);
  if (edgeAA <= 1e-4) {
    discard;
  }

  let pLocal = ro + rd * select(tClosest, t, hit);
  let nLocal = calcSlabNormal(pLocal, halfW, halfH, halfD, cornerR, bevel);

  // Transform local normal to world space via inverse-transpose of model matrix
  let nWorldRaw = vec3<f32>(
    dot(u.invModel[0].xyz, nLocal),
    dot(u.invModel[1].xyz, nLocal),
    dot(u.invModel[2].xyz, nLocal)
  );
  let N = nWorldRaw / max(length(nWorldRaw), 1e-6);
  let V = -rdWorld;
  let ndv = clamp(dot(N, V), 0.0, 1.0);
  let fresnel = pow(max(1.0 - ndv, 0.0), 3.8);
  let fresnelSoft = pow(max(1.0 - ndv, 0.0), 2.1);

  // Curved 3D bevel perimeter and thick side-wall masks (monotonic smoothstep)
  let bevelMask = 1.0 - smoothstep(0.25, 0.96, abs(nLocal.z));
  let sideWallMask = 1.0 - smoothstep(0.05, 0.35, abs(nLocal.z));

  // Real-time Snell's law screen-space refraction with bevel magnification & RGB prism dispersion
  let baseShift = vec2<f32>(-N.x, N.y) * (ior - 1.0) * refrStrength * (0.045 + bevelMask * 0.125);
  let disp = dispersion * (0.35 + bevelMask * 1.25);
  let uvMin = vec2<f32>(0.002);
  let uvMax = vec2<f32>(0.998);
  let uvR = clamp(inp.uv + baseShift * (1.0 - disp * 0.42), uvMin, uvMax);
  let uvG = clamp(inp.uv + baseShift, uvMin, uvMax);
  let uvB = clamp(inp.uv + baseShift * (1.0 + disp * 0.42), uvMin, uvMax);

  // Frosted glass center blur (12-tap Vogel circular disk); thick curved bevels stay crystal-clear
  let frostBlur = frost * (1.0 - bevelMask * 0.72);
  var refrCol = vec3<f32>(0.0);
  if (frostBlur > 0.005) {
    let n = ignGlass(inp.pos.xy, frameIndex);
    let baseAngle = n * 6.2831853;
    let radUv = vec2<f32>(frostBlur * 0.020 / aspect, frostBlur * 0.020);
    var acc = vec3<f32>(0.0);
    for (var k: i32 = 0; k < 12; k = k + 1) {
      let fk = f32(k);
      let r = sqrt((fk + 0.5) / 12.0);
      let theta = fk * 2.3999632 + baseAngle;
      let off = vec2<f32>(cos(theta), sin(theta)) * r * radUv;
      let sr = textureSampleLevel(refractTex, samp, clamp(uvR + off, uvMin, uvMax), 0.0).r;
      let sg = textureSampleLevel(refractTex, samp, clamp(uvG + off, uvMin, uvMax), 0.0).g;
      let sb = textureSampleLevel(refractTex, samp, clamp(uvB + off, uvMin, uvMax), 0.0).b;
      acc = acc + vec3<f32>(sr, sg, sb);
    }
    refrCol = acc / 12.0;
  } else {
    let sr = textureSampleLevel(refractTex, samp, uvR, 0.0).r;
    let sg = textureSampleLevel(refractTex, samp, uvG, 0.0).g;
    let sb = textureSampleLevel(refractTex, samp, uvB, 0.0).b;
    refrCol = vec3<f32>(sr, sg, sb);
  }

  // Beer-Lambert optical glass body tint & material presets
  let envR = reflect(-V, N);
  let envCol = studioEnvReflection(envR, accentCol);
  var bodyCol = mix(refrCol, refrCol * tintCol, 0.22 + bevelMask * 0.35);

  if (matIdx >= 0.5 && matIdx < 1.5) {
    // frostedCrystal: luminous frosted milky crystal core with crystal-clear beveled edges
    let scatter = tintCol * (0.10 + frostBlur * 0.22) * (1.0 - bevelMask * 0.65);
    bodyCol = mix(refrCol, refrCol * tintCol * 0.94 + scatter, 0.32 + (1.0 - bevelMask) * 0.22);
  } else if (matIdx >= 1.5 && matIdx < 2.5) {
    // obsidianGlass: deep dark smoked glass with anodized metallic reflection & bright edges
    let smoked = refrCol * 0.30 * mix(vec3<f32>(1.0), tintCol, 0.45) + tintCol * 0.14;
    let metalMix = 0.56 * (1.0 - bevelMask * 0.35);
    bodyCol = mix(smoked, envCol * (tintCol * 0.75 + vec3<f32>(0.18)), metalMix);
  } else if (matIdx >= 2.5) {
    // titaniumGlass: brushed silver anodized titanium core + liquid crystal chamfered edges
    let brush = 0.96 + 0.04 * sin(pLocal.y * 0.75 + pLocal.x * 0.04);
    let metalBase = (tintCol * 0.46 + envCol * 0.58) * brush;
    let glassEdge = mix(refrCol * tintCol, envCol * 1.15, 0.45);
    bodyCol = mix(metalBase, glassEdge, bevelMask * 0.62);
  }

  // Internal glass wall bounce & caustic rim sheen along thick 3D bevels/sides
  let internalBounce = smoothstep(0.12, 0.88, bevelMask);
  let zBand = 1.0 - smoothstep(0.0, 0.75, abs(pLocal.z) / max(halfD, 1.0));
  let sideCaustic = sideWallMask * (0.26 + 0.34 * zBand);
  let phase = (1.0 - ndv) * 4.4 + N.x * 0.75 + N.y * 0.55 + u.camPosTime.w * 0.35;
  let irid = vec3<f32>(
    0.5 + 0.5 * cos(phase),
    0.5 + 0.5 * cos(phase + 2.094395),
    0.5 + 0.5 * cos(phase + 4.18879)
  );
  let rimTint = mix(vec3<f32>(1.0), irid, clamp(dispersion * 0.45, 0.0, 0.45));
  bodyCol = bodyCol + (envCol * 0.42 + tintCol * 0.18) * (internalBounce * 0.48 + sideCaustic * 0.55);

  // Floating etched front-face artwork suspended slightly recessed inside the liquid glass
  if (nLocal.z > 0.15) {
    let pInner = pLocal - rd * 10.0;
    let lu = pInner.x / (2.0 * halfW) + 0.5;
    let lv = 0.5 - pInner.y / (2.0 * halfH);
    if (lu >= 0.0 && lu <= 1.0 && lv >= 0.0 && lv <= 1.0) {
      let lbl = textureSampleLevel(labelTex, samp, vec2<f32>(lu, lv), 0.0);
      let frontMask = smoothstep(0.15, 0.55, nLocal.z);
      let lblA = clamp(lbl.a * frontMask, 0.0, 1.0);
      bodyCol = bodyCol * (1.0 - lblA * 0.90) + lbl.rgb * frontMask;
    }
  }

  // Studio 3-point PBR lighting (key overhead-left, cool right rim, accent bottom-left bounce)
  let L1 = normalize(vec3<f32>(-0.45, 0.72, 0.55));
  let L2 = normalize(vec3<f32>( 0.75, 0.25, 0.45));
  let L3 = normalize(vec3<f32>(-0.50, -0.65, 0.40));
  let H1 = normalize(L1 + V);
  let H2 = normalize(L2 + V);
  let H3 = normalize(L3 + V);

  let specSharp1 = pow(max(dot(N, H1), 0.0), 140.0);
  let specSharp2 = pow(max(dot(N, H2), 0.0), 110.0);
  let specSharp3 = pow(max(dot(N, H3), 0.0), 72.0);
  let specBroad1 = pow(max(dot(N, H1), 0.0), 22.0);
  let specBroad2 = pow(max(dot(N, H2), 0.0), 20.0);

  let clearCoat =
    vec3<f32>(1.08, 1.03, 0.96) * (specSharp1 * (0.42 + bevelMask * 1.45) + specBroad1 * (0.035 + bevelMask * 0.22)) +
    vec3<f32>(0.78, 0.92, 1.14) * (specSharp2 * (0.38 + bevelMask * 1.15) + specBroad2 * (0.025 + bevelMask * 0.18)) +
    mix(vec3<f32>(1.0), accentCol, 0.65) * (specSharp3 * (0.35 + bevelMask * 0.65) + max(dot(N, L3), 0.0) * bevelMask * 0.30);

  // Physical Schlick Fresnel studio glaze: crystal-clear flat center, blazing luminous 3D glass rims
  let f0 = select(0.04, 0.16, matIdx >= 1.5);
  let schlick = f0 + (1.0 - f0) * fresnel;
  let fresnelGlaze =
    envCol * (schlick * (0.42 + bevelMask * 0.68)) +
    rimTint * (0.64 * fresnel + 0.30 * fresnelSoft * bevelMask);

  let finalCol = bodyCol + clearCoat + fresnelGlaze;
  let finalAlpha = clamp(edgeAA * nodeOpacity, 0.0, 1.0);
  if (finalAlpha <= 1e-4) {
    discard;
  }

  return vec4<f32>(finalCol * finalAlpha * emissiveGain, finalAlpha);
}
`;

/**
 * True WebGPU raymarched 3D Liquid Glass & Frosted Crystal Hardware Slab node.
 *
 * Renders an analytical 3D rounded-bevel slab with physical depth, real-time Snell refraction
 * of the live stage behind it, RGB chromatic dispersion, studio 3-point PBR speculars,
 * and crisp transparent etched front-face artwork (which also powers `morphTo()` particle
 * sampling and Canvas 2D fallback).
 */
export class LiquidGlass3D extends Node3D {
  public override readonly type = 'liquidGlass3d';

  public material: LiquidGlassMaterial;
  public cornerRadius: number;
  public bevel: number;
  public refractionStrength: number;
  public tint: string;
  public accent: string;
  public kicker?: string;
  public title?: string;
  public subtitle?: string;
  public pills?: string[];
  public backFace?: LiquidGlassFaceContent;
  public theme: 'dark' | 'light';

  public readonly depth: Prop<number>;
  public readonly ior: Prop<number>;
  public readonly frost: Prop<number>;
  public readonly dispersion: Prop<number>;
  public readonly faceIndex: Prop<number>;

  constructor(opts: LiquidGlass3DOptions = {}) {
    const material = opts.material ?? 'liquidGlass';
    super({
      ...opts,
      width: opts.width ?? 540,
      height: opts.height ?? 540,
      castShadow: opts.castShadow ?? true,
      dpr: opts.dpr ?? 2,
    });

    this.material = material;
    this.cornerRadius = Math.max(0, opts.cornerRadius ?? 92);
    this.bevel = Math.max(1, opts.bevel ?? 24);
    this.refractionStrength = clamp(opts.refractionStrength ?? 1.15, 0, 2);
    this.tint = opts.tint ?? defaultTintForMaterial(material);
    this.accent = opts.accent ?? '#F97316';
    this.kicker = opts.kicker;
    this.title = opts.title;
    this.subtitle = opts.subtitle;
    this.pills = opts.pills;
    this.backFace = opts.backFace;
    this.theme = opts.theme ?? defaultThemeForMaterial(material);

    this.depth = new Prop<number>(clamp(opts.depth ?? 88, 4, 400), 'number');
    this.ior = new Prop<number>(clamp(opts.ior ?? 1.52, 1.05, 2.2), 'number');
    this.frost = new Prop<number>(clamp(opts.frost ?? 0.22, 0, 1), 'number');
    this.dispersion = new Prop<number>(clamp(opts.dispersion ?? 0.45, 0, 1), 'number');
    this.faceIndex = new Prop<number>(0, 'discrete');
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override getProps(): Prop<any>[] {
    return [...super.getProps(), this.depth, this.ior, this.frost, this.dispersion, this.faceIndex];
  }

  /**
   * Physically reshapes and spins this exact 3D Liquid Glass monolith into a new silhouette
   * and etched face (swapping face content invisibly at the edge-on spin midpoint — zero dissolve).
   */
  flipTo(target: LiquidGlassFlipTarget, opts: TweenOptions = {}): Action {
    const duration = Math.max(0.25, opts.duration ?? 1.1);
    const ease: EaseSpec = opts.ease ?? 'easeInOutCubic';
    const delay = opts.delay;
    if (
      target.title !== undefined ||
      target.kicker !== undefined ||
      target.subtitle !== undefined ||
      target.pills !== undefined
    ) {
      this.backFace = {
        kicker: target.kicker,
        title: target.title,
        subtitle: target.subtitle,
        pills: target.pills,
        accent: target.accent ?? this.accent,
        layout: target.layout ?? 'card',
      };
    }

    const turns = target.turns ?? 1;
    const endRotY = (target.rotY ?? 0) + turns * 360;
    const swapAt = duration * 0.36;
    const tween: TweenOptions = { duration, ease, delay };
    const actions: Action[] = [
      this.rotY.to(endRotY, tween),
      this.rotX.to(target.rotX ?? 0, tween),
      createChainAction([
        ...(delay && delay > 0 ? [createWaitAction(delay)] : []),
        createWaitAction(swapAt),
        this.faceIndex.to(1, { duration: 0 }),
      ]),
    ];
    if (target.width !== undefined) actions.push(this.width.to(target.width, tween));
    if (target.height !== undefined) actions.push(this.height.to(target.height, tween));
    if (target.depth !== undefined) actions.push(this.depth.to(target.depth, tween));
    if (target.x !== undefined) actions.push(this.x.to(target.x, tween));
    if (target.y !== undefined) actions.push(this.y.to(target.y, tween));
    if (target.z !== undefined) actions.push(this.z.to(target.z, tween));
    return createAllAction(actions);
  }

  /** Crisp 3D spring reveal into the slab's initial pose. */
  reveal(opts: LiquidGlassRevealOptions = {}): Action {
    const fromZ = opts.fromZ ?? -120;
    const fromRotY = opts.fromRotY ?? -22;
    const fromRotX = opts.fromRotX ?? 10;
    const fromScale = opts.fromScale ?? 0.84;
    const delay = opts.delay;
    const tween: TweenOptions = {
      duration: opts.duration,
      ease: opts.ease ?? spring.snappy,
      delay,
    };
    const fadeDur = opts.duration !== undefined ? Math.min(0.28, opts.duration * 0.52) : 0.24;
    return createAllAction([
      this.opacity.fromTo(0, 1, { duration: fadeDur, ease: 'easeOutCubic', delay }),
      this.scale.fromTo(fromScale, 1, tween),
      this.rotY.fromTo(fromRotY, this.rotY.initial, tween),
      this.rotX.fromTo(fromRotX, this.rotX.initial, tween),
      this.z.fromTo(fromZ, this.z.initial, tween),
    ]);
  }

  override getDirtyHash(t: number): string | null {
    const w = Math.round(this.width.at(t));
    const h = Math.round(this.height.at(t));
    const fIdx = Math.round(this.faceIndex.at(t));
    const face = fIdx >= 1 && this.backFace ? this.backFace : null;
    const sig = [
      this.material,
      this.theme,
      String(fIdx),
      String(this.cornerRadius),
      String(this.bevel),
      face?.accent ?? this.accent,
      face?.kicker ?? this.kicker ?? '',
      face?.title ?? this.title ?? '',
      face?.subtitle ?? this.subtitle ?? '',
      (face?.pills ?? this.pills ?? []).join('|'),
    ].join('::');
    return `lglass:${w}x${h}:${fnv1a32(sig)}`;
  }

  /**
   * Renders ONLY the crisp etched front-face artwork on a 100% transparent background.
   * Used as `labelTex` inside the WebGPU raymarched glass shader, for `morphTo()` particle
   * importance sampling, and as the etched foreground in Canvas 2D fallback.
   */
  override renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
    ctx.clearRect(0, 0, w, h);

    const isLightInk = this.theme === 'light';
    const minDim = Math.min(w, h);
    const fIdx = Math.round(this.faceIndex.at(t));
    const face = fIdx >= 1 && this.backFace ? this.backFace : null;
    const layout = face?.layout ?? (this.pills && this.pills.length > 0 ? 'card' : 'die');
    const accent = face?.accent ?? this.accent;
    const kicker = face ? face.kicker : this.kicker;
    const title = face ? face.title : this.title;
    const subtitle = face ? face.subtitle : this.subtitle;
    const pills = face ? face.pills : this.pills;

    const effCornerR = Math.min(this.cornerRadius, minDim * 0.17);
    const inset = Math.round(Math.max(this.bevel * 1.15, minDim * 0.068));
    const innerR = Math.max(12, effCornerR - inset * 0.55);

    ctx.save();

    // Crisp etched inner bevel frame hairline
    traceRoundedRect(ctx, inset, inset, w - inset * 2, h - inset * 2, innerR);
    const frameGrad = ctx.createLinearGradient(inset, inset, w - inset, h - inset);
    if (isLightInk) {
      frameGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
      frameGrad.addColorStop(0.5, 'rgba(255,255,255,0.16)');
      frameGrad.addColorStop(1, 'rgba(255,255,255,0.26)');
    } else {
      frameGrad.addColorStop(0, 'rgba(18,18,24,0.30)');
      frameGrad.addColorStop(0.5, 'rgba(18,18,24,0.14)');
      frameGrad.addColorStop(1, 'rgba(18,18,24,0.22)');
    }
    ctx.strokeStyle = frameGrad;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (layout === 'card') {
      const pad = Math.round(Math.max(inset + 34, minDim * 0.14));
      const contentW = w - pad * 2;
      ctx.textBaseline = 'top';
      let cursorY = pad;

      if (kicker) {
        const kSize = 19;
        ctx.font = `700 ${kSize}px ${TEXT_FONT_STACK}`;
        ctx.fillStyle = accent;
        drawTrackedText(ctx, kicker.toUpperCase(), pad, cursorY, kSize, kSize * 0.15, 'left');
        cursorY += kSize + 18;
      }

      if (title) {
        let titleFs = Math.min(84, Math.round(h * 0.21));
        ctx.font = `800 ${titleFs}px ${DISPLAY_FONT_STACK}`;
        const measured = measureTrackedTextWidth(ctx, title, titleFs, -titleFs * 0.04);
        if (measured > contentW && measured > 0) {
          titleFs = Math.max(28, Math.floor(titleFs * (contentW / measured)));
          ctx.font = `800 ${titleFs}px ${DISPLAY_FONT_STACK}`;
        }
        ctx.fillStyle = isLightInk ? 'rgba(255,255,255,0.97)' : 'rgba(15,15,20,0.94)';
        drawTrackedText(ctx, title, pad, cursorY, titleFs, -titleFs * 0.04, 'left');
        cursorY += titleFs + 16;
      }

      if (subtitle) {
        const subFs = 26;
        ctx.font = `500 ${subFs}px ${TEXT_FONT_STACK}`;
        ctx.fillStyle = isLightInk ? 'rgba(244,244,245,0.82)' : 'rgba(24,24,30,0.75)';
        ctx.textAlign = 'left';
        ctx.fillText(subtitle, pad, cursorY, contentW);
      }

      if (pills && pills.length > 0) {
        const pillFs = 18;
        const pillH = 42;
        const pillPadX = 20;
        const pillGap = 12;
        const pillY = h - pad - pillH;
        let px = pad;
        ctx.font = `600 ${pillFs}px ${TEXT_FONT_STACK}`;
        ctx.textBaseline = 'middle';
        for (const label of pills) {
          const textW = safeMeasureWidth(ctx, label, pillFs);
          const pillW = textW + pillPadX * 2;
          if (px + pillW > w - pad + 4) break;
          traceRoundedRect(ctx, px, pillY, pillW, pillH, pillH * 0.5);
          ctx.fillStyle = isLightInk ? 'rgba(255,255,255,0.12)' : 'rgba(18,18,24,0.08)';
          ctx.fill();
          ctx.strokeStyle = isLightInk ? 'rgba(255,255,255,0.26)' : 'rgba(18,18,24,0.16)';
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ctx.fillStyle = isLightInk ? '#FFFFFF' : '#18181B';
          ctx.textAlign = 'center';
          ctx.fillText(label, px + pillW * 0.5, pillY + pillH * 0.5 + 0.5);
          px += pillW + pillGap;
        }
      }

      ctx.restore();
      return;
    }

    // Precision machined corner registration dots
    const dotOffset = inset + Math.round(minDim * 0.044);
    const dotColor = isLightInk ? 'rgba(255,255,255,0.34)' : 'rgba(18,18,24,0.30)';
    const corners: Array<[number, number]> = [
      [dotOffset, dotOffset],
      [w - dotOffset, dotOffset],
      [dotOffset, h - dotOffset],
      [w - dotOffset, h - dotOffset],
    ];
    for (const [dx, dy] of corners) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
    }

    // Glowing geometric GPU chip emblem
    const hasCopy = Boolean(kicker || title || subtitle);
    const emblemSize = minDim * (hasCopy ? 0.145 : 0.22);
    const emblemCx = w * 0.5;
    const emblemCy = hasCopy ? h * 0.275 : h * 0.48;

    // Soft luminous halo behind accent core
    const glowR = emblemSize * 0.72;
    const glow = ctx.createRadialGradient(emblemCx, emblemCy, emblemSize * 0.08, emblemCx, emblemCy, glowR);
    glow.addColorStop(0, hexToRgba(accent, 0.42));
    glow.addColorStop(0.55, hexToRgba(accent, 0.14));
    glow.addColorStop(1, hexToRgba(accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(emblemCx, emblemCy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Outer silicon die frame
    traceRoundedRect(
      ctx,
      emblemCx - emblemSize * 0.5,
      emblemCy - emblemSize * 0.5,
      emblemSize,
      emblemSize,
      emblemSize * 0.24
    );
    ctx.strokeStyle = isLightInk ? 'rgba(255,255,255,0.58)' : 'rgba(18,18,24,0.52)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Inner precision bezel around core
    const midSize = emblemSize * 0.72;
    traceRoundedRect(
      ctx,
      emblemCx - midSize * 0.5,
      emblemCy - midSize * 0.5,
      midSize,
      midSize,
      midSize * 0.22
    );
    ctx.strokeStyle = isLightInk ? 'rgba(255,255,255,0.22)' : 'rgba(18,18,24,0.20)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Micro die pins around emblem
    const pinLen = Math.max(8, emblemSize * 0.13);
    ctx.strokeStyle = isLightInk ? 'rgba(255,255,255,0.40)' : 'rgba(18,18,24,0.36)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const offset = i * emblemSize * 0.24;
      ctx.beginPath();
      // Top & bottom pins
      ctx.moveTo(emblemCx + offset, emblemCy - emblemSize * 0.5);
      ctx.lineTo(emblemCx + offset, emblemCy - emblemSize * 0.5 - pinLen);
      ctx.moveTo(emblemCx + offset, emblemCy + emblemSize * 0.5);
      ctx.lineTo(emblemCx + offset, emblemCy + emblemSize * 0.5 + pinLen);
      // Left & right pins
      ctx.moveTo(emblemCx - emblemSize * 0.5, emblemCy + offset);
      ctx.lineTo(emblemCx - emblemSize * 0.5 - pinLen, emblemCy + offset);
      ctx.moveTo(emblemCx + emblemSize * 0.5, emblemCy + offset);
      ctx.lineTo(emblemCx + emblemSize * 0.5 + pinLen, emblemCy + offset);
      ctx.stroke();
    }

    // Luminous accent die core
    const coreSize = emblemSize * 0.44;
    traceRoundedRect(
      ctx,
      emblemCx - coreSize * 0.5,
      emblemCy - coreSize * 0.5,
      coreSize,
      coreSize,
      coreSize * 0.25
    );
    ctx.fillStyle = accent;
    ctx.fill();

    // Subtle specular glint inside the die core
    ctx.beginPath();
    ctx.arc(emblemCx - coreSize * 0.16, emblemCy - coreSize * 0.16, coreSize * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();

    ctx.textBaseline = 'middle';

    // Bold tracked kicker
    if (kicker) {
      const kSize = Math.max(14, Math.round(minDim * 0.034));
      ctx.font = `700 ${kSize}px ${TEXT_FONT_STACK}`;
      ctx.fillStyle = accent;
      drawTrackedText(ctx, kicker.toUpperCase(), w * 0.5, h * 0.435, kSize, kSize * 0.2, 'center');
    }

    // Crisp giant hero title (auto-fit)
    if (title) {
      let titleFs = Math.min(88, Math.round(w * 0.168));
      ctx.font = `800 ${titleFs}px ${DISPLAY_FONT_STACK}`;
      const maxTitleW = w * 0.78;
      const measured = measureTrackedTextWidth(ctx, title, titleFs, -titleFs * 0.04);
      if (measured > maxTitleW && measured > 0) {
        titleFs = Math.max(28, Math.floor(titleFs * (maxTitleW / measured)));
        ctx.font = `800 ${titleFs}px ${DISPLAY_FONT_STACK}`;
      }
      ctx.fillStyle = isLightInk ? 'rgba(255,255,255,0.96)' : 'rgba(15,15,20,0.94)';
      drawTrackedText(ctx, title, w * 0.5, h * 0.57, titleFs, -titleFs * 0.04, 'center');
    }

    // Crisp etched subtitle
    if (subtitle) {
      const subFs = Math.max(16, Math.round(minDim * 0.042));
      ctx.font = `600 ${subFs}px ${TEXT_FONT_STACK}`;
      ctx.fillStyle = isLightInk ? 'rgba(255,255,255,0.74)' : 'rgba(24,24,30,0.74)';
      drawTrackedText(ctx, subtitle, w * 0.5, h * 0.715, subFs, 0.2, 'center');
    }

    // Glowing bottom accent bar
    const stripW = w * 0.30;
    const stripH = 4.5;
    const stripX = (w - stripW) * 0.5;
    const stripY = h - inset - Math.round(minDim * 0.052);
    const barGlow = ctx.createLinearGradient(stripX, stripY, stripX + stripW, stripY);
    barGlow.addColorStop(0, hexToRgba(accent, 0));
    barGlow.addColorStop(0.2, hexToRgba(accent, 0.35));
    barGlow.addColorStop(0.5, hexToRgba(accent, 0.5));
    barGlow.addColorStop(0.8, hexToRgba(accent, 0.35));
    barGlow.addColorStop(1, hexToRgba(accent, 0));
    traceRoundedRect(ctx, stripX - 10, stripY - 4, stripW + 20, stripH + 8, 6);
    ctx.fillStyle = barGlow;
    ctx.fill();

    traceRoundedRect(ctx, stripX, stripY, stripW, stripH, stripH * 0.5);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Packs `LiquidGlass3D` uniforms into a 288-byte (`72`-float) 16-byte-aligned `Float32Array`
 * matching `LIQUID_GLASS_3D_WGSL`'s `LiquidGlassUniforms` struct.
 */
export function packLiquidGlassUniforms(params: PackLiquidGlassUniformsParams): Float32Array {
  const { node, invVP, invModel, model, cameraPos, time } = params;
  const useLive = params.useLive === true;
  const evalNum = (p: Prop<number>) => (useLive ? p.value : p.at(time));

  const w = Math.max(2, params.width ?? evalNum(node.width));
  const h = Math.max(2, params.height ?? evalNum(node.height));
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const depthVal = clamp(evalNum(node.depth), 4, 400);
  const halfD = depthVal * 0.5;

  const bevel = clamp(node.bevel, 1, Math.min(halfW * 0.45, halfH * 0.45, halfD * 0.92));
  const effCornerR = Math.min(node.cornerRadius, Math.min(w, h) * 0.17);
  const cornerRadius = clamp(effCornerR, bevel + 1, Math.max(bevel + 1, Math.min(halfW, halfH) - 1));
  const ior = clamp(evalNum(node.ior), 1.05, 2.2);
  const dispersion = clamp(evalNum(node.dispersion), 0, 1);
  const frost = clamp(evalNum(node.frost), 0, 1);
  const refractionStrength = clamp(node.refractionStrength, 0, 2);
  const opacity = clamp(params.opacity ?? evalNum(node.opacity), 0, 1);
  const emissiveGain = Math.max(
    0.1,
    params.emissiveGain ?? 1 + Math.max(0, evalNum(node.emissive)) + Math.max(0, evalNum(node.bloomBoost)) * 0.85
  );
  const matIdx = LIQUID_GLASS_MATERIAL_INDEX[node.material] ?? 0;

  const [tr, tg, tb] = parseHexRgb01(node.tint);
  const [ar, ag, ab] = parseHexRgb01(node.accent);

  const out = new Float32Array(LIQUID_GLASS_UNIFORM_FLOATS);
  out.set(invVP, 0);
  out.set(invModel, 16);
  out.set(model, 32);

  // camPosTime
  out[48] = Number.isFinite(cameraPos[0]) ? cameraPos[0] : 0;
  out[49] = Number.isFinite(cameraPos[1]) ? cameraPos[1] : 0;
  out[50] = Number.isFinite(cameraPos[2]) ? cameraPos[2] : 1000;
  out[51] = Number.isFinite(time) ? time : 0;

  // boxDims
  out[52] = halfW;
  out[53] = halfH;
  out[54] = halfD;
  out[55] = cornerRadius;

  // optics0
  out[56] = bevel;
  out[57] = ior;
  out[58] = dispersion;
  out[59] = frost;

  // optics1
  out[60] = refractionStrength;
  out[61] = opacity;
  out[62] = emissiveGain;
  out[63] = matIdx;

  // tintRgba
  out[64] = srgbChannelToLinear(tr);
  out[65] = srgbChannelToLinear(tg);
  out[66] = srgbChannelToLinear(tb);
  out[67] = params.frameIndex ?? 0;

  // accentRgba
  out[68] = srgbChannelToLinear(ar);
  out[69] = srgbChannelToLinear(ag);
  out[70] = srgbChannelToLinear(ab);
  out[71] = Math.max(0.1, Number.isFinite(params.viewportAspect ?? 16 / 9) ? (params.viewportAspect ?? 16 / 9) : 16 / 9);

  return out;
}
