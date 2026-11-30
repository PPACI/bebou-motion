import { gpuParticleHtmlCacheKey } from './htmlRaster.js';
import { clamp } from './math.js';
import { drawPixelBitmapText, measurePixelBitmapText } from './pixelFont.js';
import type {
  GpuParticleBlendMode,
  GpuParticleColorMode,
  GpuParticlePointerMode,
  GpuParticlePreset,
  GpuParticleShape,
  GpuParticlesLayer,
  GpuParticleTarget,
  GpuParticleTargetKind,
  RenderAssets,
  RenderAssetSource,
} from './types.js';
import { parseHexRgb01 } from './webgpu.js';

export const GPU_PARTICLE_FIXED_DT = 1 / 120;
export const GPU_PARTICLE_TARGET_FLOATS = 8; // posWeight: vec4, rgba: vec4 -> 32 bytes

export const GPU_PARTICLE_SHAPE_INDEX: Record<GpuParticleShape, number> = {
  spark: 0,
  dot: 1,
  soft: 2,
  tri: 3,
  square: 4,
  diamond: 5,
  ring: 6,
  cross: 7,
};

export const GPU_PARTICLE_COLOR_MODE_INDEX: Record<GpuParticleColorMode, number> = {
  palette: 0,
  source: 1,
  velocity: 2,
};

export const GPU_PARTICLE_POINTER_MODE_INDEX: Record<GpuParticlePointerMode, number> = {
  repel: 0,
  attract: 1,
  vortex: 2,
  swirl: 3,
};

export const GPU_PARTICLE_TARGET_KIND_INDEX: Record<GpuParticleTargetKind, number> = {
  field: 0,
  vortex: 1,
  ring: 2,
  figure8: 3,
  text: 4,
  image: 5,
  html: 6,
};

const FONT_STACKS: Record<'sans' | 'mono' | 'rounded', string> = {
  sans: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", system-ui, sans-serif',
  rounded: 'ui-rounded, "SF Pro Rounded", -apple-system, BlinkMacSystemFont, system-ui, sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Monaco, Consolas, monospace',
};

export interface GpuParticlePresetDefaults {
  count: number;
  shape: GpuParticleShape;
  shardRatio: number;
  shardShapes: GpuParticleShape[];
  blend: GpuParticleBlendMode;
  curlStrength: number;
  curlScale: number;
  vortex: number;
  repellerRadius: number;
  repellerStrength: number;
  gravity: number;
  drag: number;
  size: number;
  shardSize: number;
  stretch: number;
  shardStroke: number;
  exposure: number;
  springStiffness: number;
  springDamping: number;
  turbulence: number;
  burstImpulse: number;
  palette: string[];
  shardPalette: string[];
}

export const GPU_PARTICLE_PRESETS: Record<GpuParticlePreset, GpuParticlePresetDefaults> = {
  shards: {
    count: 100000,
    shape: 'spark',
    shardRatio: 0.012,
    shardShapes: ['tri', 'square', 'diamond', 'ring'],
    blend: 'additive',
    curlStrength: 520,
    curlScale: 0.0022,
    vortex: 260,
    repellerRadius: 110,
    repellerStrength: 1400,
    gravity: 0,
    drag: 2.4,
    size: 1.6,
    shardSize: 8.0,
    stretch: 2.8,
    shardStroke: 0.14,
    exposure: 1.15,
    springStiffness: 28,
    springDamping: 0.78,
    turbulence: 14,
    burstImpulse: 680,
    palette: ['#FF8A2B', '#FF3D6E', '#FFD166', '#FFF2D6'],
    shardPalette: ['#38BDF8', '#34D399', '#F472B6', '#FACC15'],
  },
  vortex: {
    count: 90000,
    shape: 'spark',
    shardRatio: 0.015,
    shardShapes: ['tri', 'square', 'diamond', 'ring'],
    blend: 'additive',
    curlStrength: 380,
    curlScale: 0.0028,
    vortex: 420,
    repellerRadius: 90,
    repellerStrength: 1200,
    gravity: 0,
    drag: 2.1,
    size: 1.8,
    shardSize: 7.0,
    stretch: 3.2,
    shardStroke: 0.14,
    exposure: 1.15,
    springStiffness: 28,
    springDamping: 0.78,
    turbulence: 12,
    burstImpulse: 620,
    palette: ['#06B6D4', '#3B82F6', '#818CF8', '#E0F2FE'],
    shardPalette: ['#FDE047', '#F472B6'],
  },
  nebula: {
    count: 100000,
    shape: 'soft',
    shardRatio: 0.0,
    shardShapes: ['tri', 'square', 'diamond', 'ring'],
    blend: 'additive',
    curlStrength: 460,
    curlScale: 0.0025,
    vortex: 90,
    repellerRadius: 0,
    repellerStrength: 0,
    gravity: 0,
    drag: 1.8,
    size: 2.6,
    shardSize: 6.0,
    stretch: 1.2,
    shardStroke: 0.14,
    exposure: 1.15,
    springStiffness: 28,
    springDamping: 0.78,
    turbulence: 10,
    burstImpulse: 560,
    palette: ['#6366F1', '#A855F7', '#EC4899', '#FDE68A'],
    shardPalette: ['#38BDF8', '#FDE68A'],
  },
  fireworks: {
    count: 70000,
    shape: 'spark',
    shardRatio: 0.02,
    shardShapes: ['tri', 'diamond', 'ring', 'cross'],
    blend: 'additive',
    curlStrength: 180,
    curlScale: 0.003,
    vortex: 0,
    repellerRadius: 0,
    repellerStrength: 0,
    gravity: 220,
    drag: 1.4,
    size: 2.0,
    shardSize: 6.5,
    stretch: 3.6,
    shardStroke: 0.14,
    exposure: 1.2,
    springStiffness: 28,
    springDamping: 0.78,
    turbulence: 16,
    burstImpulse: 950,
    palette: ['#FACC15', '#FB7185', '#38BDF8', '#FFFFFF'],
    shardPalette: ['#FACC15', '#FFFFFF'],
  },
  swarm: {
    count: 80000,
    shape: 'dot',
    shardRatio: 0.01,
    shardShapes: ['tri', 'square', 'diamond', 'ring'],
    blend: 'additive',
    curlStrength: 640,
    curlScale: 0.0032,
    vortex: 120,
    repellerRadius: 40,
    repellerStrength: 600,
    gravity: 0,
    drag: 3.2,
    size: 1.9,
    shardSize: 6.0,
    stretch: 1.6,
    shardStroke: 0.14,
    exposure: 1.15,
    springStiffness: 28,
    springDamping: 0.78,
    turbulence: 18,
    burstImpulse: 600,
    palette: ['#10B981', '#22D3EE', '#A3E635', '#ECFEFF'],
    shardPalette: ['#FACC15', '#22D3EE'],
  },
  dissolve: {
    count: 90000,
    shape: 'dot',
    shardRatio: 0.008,
    shardShapes: ['square', 'diamond', 'ring', 'cross'],
    blend: 'alpha',
    curlStrength: 340,
    curlScale: 0.0028,
    vortex: 60,
    repellerRadius: 0,
    repellerStrength: 0,
    gravity: 0,
    drag: 2.8,
    size: 2.0,
    shardSize: 5.5,
    stretch: 0.8,
    shardStroke: 0.15,
    exposure: 1.0,
    springStiffness: 34,
    springDamping: 0.84,
    turbulence: 10,
    burstImpulse: 540,
    palette: ['#18181B', '#52525B', '#3B82F6', '#F59E0B'],
    shardPalette: ['#D3336A', '#18181B'],
  },
};

export interface ResolvedGpuParticlesConfig {
  preset: GpuParticlePreset;
  width: number;
  height: number;
  count: number;
  shape: GpuParticleShape;
  shardRatio: number;
  shardShapes: GpuParticleShape[];
  size: number;
  shardSize: number;
  stretch: number;
  shardStroke: number;
  palette: string[];
  shardPalette: string[];
  colorMode: GpuParticleColorMode;
  blend: GpuParticleBlendMode;
  exposure: number;
  curlStrength: number;
  curlScale: number;
  vortex: number;
  repellerRadius: number;
  repellerStrength: number;
  gravity: number;
  drag: number;
  springStiffness: number;
  springDamping: number;
  turbulence: number;
  burstImpulse: number;
  seed: number;
  interactive: {
    enabled: boolean;
    mode: GpuParticlePointerMode;
    radius: number;
    strength: number;
    dragBoost: number;
  };
  targets: GpuParticleTarget[];
}

export function resolveGpuParticlesConfig(
  layer: GpuParticlesLayer,
  sceneWidth = 1280,
  sceneHeight = 720
): ResolvedGpuParticlesConfig {
  const preset: GpuParticlePreset =
    layer.preset && layer.preset in GPU_PARTICLE_PRESETS ? layer.preset : 'shards';
  const base = GPU_PARTICLE_PRESETS[preset];

  const width = Math.max(64, Math.round(layer.width ?? sceneWidth));
  const height = Math.max(64, Math.round(layer.height ?? sceneHeight));
  const count = Math.round(clamp(layer.count ?? base.count, 64, 250_000));
  const shape: GpuParticleShape =
    layer.shape && layer.shape in GPU_PARTICLE_SHAPE_INDEX ? layer.shape : base.shape;
  const shardRatio = clamp(layer.shardRatio ?? base.shardRatio, 0, 0.35);

  const rawShardShapes =
    Array.isArray(layer.shardShapes) && layer.shardShapes.length > 0
      ? layer.shardShapes.filter((s): s is GpuParticleShape => s in GPU_PARTICLE_SHAPE_INDEX)
      : base.shardShapes;
  const shardShapes: GpuParticleShape[] =
    rawShardShapes.length > 0 ? rawShardShapes : ['tri', 'square', 'diamond', 'ring'];

  const palette =
    Array.isArray(layer.palette) && layer.palette.length > 0 ? [...layer.palette] : [...base.palette];
  const shardPalette =
    Array.isArray(layer.shardPalette) && layer.shardPalette.length > 0
      ? [...layer.shardPalette]
      : [...base.shardPalette];

  const sortedTargets = Array.isArray(layer.targets)
    ? [...layer.targets].sort((a, b) => a.at - b.at)
    : [];

  const interactive = {
    enabled: Boolean(layer.interactive?.enabled),
    mode: (layer.interactive?.mode && layer.interactive.mode in GPU_PARTICLE_POINTER_MODE_INDEX
      ? layer.interactive.mode
      : 'vortex') as GpuParticlePointerMode,
    radius: Math.max(16, layer.interactive?.radius ?? 180),
    strength: clamp(layer.interactive?.strength ?? 1800, 0, 12000),
    dragBoost: clamp(layer.interactive?.dragBoost ?? 2.2, 0.5, 8),
  };

  return {
    preset,
    width,
    height,
    count,
    shape,
    shardRatio,
    shardShapes,
    size: clamp(layer.size ?? base.size, 0.4, 24),
    shardSize: clamp(layer.shardSize ?? base.shardSize, 1.5, 48),
    stretch: clamp(layer.stretch ?? base.stretch, 0, 6),
    shardStroke: clamp(layer.shardStroke ?? base.shardStroke, 0.06, 0.35),
    palette,
    shardPalette,
    colorMode: layer.colorMode ?? 'palette',
    blend: layer.blend ?? base.blend,
    exposure: clamp(layer.exposure ?? base.exposure, 0.2, 4.0),
    curlStrength: clamp(layer.curlStrength ?? base.curlStrength, 0, 5000),
    curlScale: clamp(layer.curlScale ?? base.curlScale, 0.0002, 0.05),
    vortex: clamp(layer.vortex ?? base.vortex, -3000, 3000),
    repellerRadius: Math.max(0, layer.repellerRadius ?? base.repellerRadius),
    repellerStrength: clamp(layer.repellerStrength ?? base.repellerStrength, 0, 10000),
    gravity: clamp(layer.gravity ?? base.gravity, -3000, 3000),
    drag: clamp(layer.drag ?? base.drag, 0.2, 12),
    springStiffness: clamp(layer.springStiffness ?? base.springStiffness, 1, 200),
    springDamping: clamp(layer.springDamping ?? base.springDamping, 0.1, 2.0),
    turbulence: clamp(layer.turbulence ?? base.turbulence, 0, 1000),
    burstImpulse: clamp(layer.burstImpulse ?? base.burstImpulse, 0, 5000),
    seed: Math.round(layer.seed ?? 1337) >>> 0,
    interactive,
    targets: sortedTargets,
  };
}

/** Deterministic stateless Wang/PCG uint32 hash matching the WGSL compute shader. */
export function hashU32(x: number): number {
  let h = x >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h >>> 0;
}

export function hash01(seed: number, index: number): number {
  const h = hashU32((seed >>> 0) ^ Math.imul((index + 1) >>> 0, 0x9e3779b9));
  return (h & 0x00ffffff) / 16777216;
}

export function fnv1aHash(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function targetSpringStrengthScale(kind: GpuParticleTargetKind): number {
  switch (kind) {
    case 'field':
      return 0.0;
    case 'vortex':
      return 0.12;
    case 'figure8':
      return 0.34;
    case 'ring':
      return 0.38;
    case 'text':
    case 'image':
    case 'html':
      return 1.0;
  }
}

export interface TargetStepEvaluation {
  activeIdx: number;
  prevIdx: number;
  currTarget: GpuParticleTarget | null;
  prevTarget: GpuParticleTarget | null;
  targetBlend: number;
  springEnvelope: number;
  springStrengthScale: number;
  burstKind: 0 | 1 | 2; // 0 none, 1 shatter, 2 swirl
  burstImpulse: number;
  burstCx: number;
  burstCy: number;
  palette: string[];
  shardPalette: string[];
  colorMode: GpuParticleColorMode;
  targetCx: number;
  targetCy: number;
  activeInnerRadius: number;
  activeOuterRadius: number;
}

/**
 * Evaluates active/previous target slots, spring ramp/hold envelope, one-shot transition impulse,
 * and active palette/colorMode at an exact integer simulation step (`step >= 0`).
 */
export function evaluateGpuParticleTargetsAtStep(
  config: ResolvedGpuParticlesConfig,
  layerFrom: number,
  step: number
): TargetStepEvaluation {
  const tScene = layerFrom + step * GPU_PARTICLE_FIXED_DT;
  const targets = config.targets;
  const defaultCx = config.width * 0.5;
  const defaultCy = config.height * 0.5;
  const defaultOuter = Math.min(config.width, config.height) * 0.34;

  let activeIdx = -1;
  for (let i = 0; i < targets.length; i++) {
    if (targets[i].at <= tScene + 1e-6) {
      activeIdx = i;
    } else {
      break;
    }
  }

  if (activeIdx < 0) {
    return {
      activeIdx: -1,
      prevIdx: -1,
      currTarget: null,
      prevTarget: null,
      targetBlend: 1,
      springEnvelope: 0,
      springStrengthScale: 0,
      burstKind: 0,
      burstImpulse: 0,
      burstCx: defaultCx,
      burstCy: defaultCy,
      palette: config.palette,
      shardPalette: config.shardPalette,
      colorMode: config.colorMode,
      targetCx: defaultCx,
      targetCy: defaultCy,
      activeInnerRadius: config.repellerRadius,
      activeOuterRadius: defaultOuter,
    };
  }

  const curr = targets[activeIdx];
  const prevIdx = activeIdx > 0 ? activeIdx - 1 : -1;
  const prev = prevIdx >= 0 ? targets[prevIdx] : null;
  const elapsed = Math.max(0, tScene - curr.at);
  const transDur = Math.max(0.05, curr.transitionDuration ?? 0.9);
  const transition = curr.transition ?? 'morph';

  // When shattering into a formation, briefly delay spring pull so the outward shockwave reads clearly
  const springDelay = transition === 'shatter' ? Math.min(0.14, transDur * 0.18) : 0;
  const ramp = smoothstep(springDelay, transDur, elapsed);
  const targetBlend = smoothstep(0, transDur, elapsed);

  let springEnvelope = ramp;
  if (curr.hold !== undefined && curr.hold >= 0) {
    const holdEnd = transDur + curr.hold;
    if (elapsed > holdEnd) {
      springEnvelope *= 1 - smoothstep(holdEnd, holdEnd + 0.65, elapsed);
    }
  }

  const burstStep = Math.max(0, Math.round((curr.at - layerFrom) * 120));
  const fireStep = burstStep === 0 && transition !== 'morph' ? 1 : burstStep;
  let burstKind: 0 | 1 | 2 = 0;
  if (step === fireStep) {
    if (transition === 'shatter') burstKind = 1;
    else if (transition === 'swirl') burstKind = 2;
  }

  const targetCx = curr.offsetX ?? defaultCx;
  const targetCy = curr.offsetY ?? defaultCy;
  const burstCx = prev?.offsetX ?? targetCx;
  const burstCy = prev?.offsetY ?? targetCy;

  // Inherit palette/colorMode from most recent target that specified one, else layer config
  let palette = config.palette;
  let shardPalette = config.shardPalette;
  for (let i = activeIdx; i >= 0; i--) {
    if (targets[i].palette && targets[i].palette!.length > 0) {
      palette = targets[i].palette!;
      break;
    }
  }
  for (let i = activeIdx; i >= 0; i--) {
    if (targets[i].shardPalette && targets[i].shardPalette!.length > 0) {
      shardPalette = targets[i].shardPalette!;
      break;
    }
  }
  const colorMode = curr.colorMode ?? config.colorMode;

  const activeInnerRadius =
    curr.kind === 'vortex' || curr.kind === 'ring'
      ? curr.innerRadius ?? config.repellerRadius
      : curr.kind === 'field'
        ? config.repellerRadius
        : curr.innerRadius ?? 0;
  const activeOuterRadius = curr.radius ?? defaultOuter;

  return {
    activeIdx,
    prevIdx,
    currTarget: curr,
    prevTarget: prev,
    targetBlend,
    springEnvelope,
    springStrengthScale: targetSpringStrengthScale(curr.kind),
    burstKind,
    burstImpulse: curr.burstImpulse ?? config.burstImpulse,
    burstCx,
    burstCy,
    palette,
    shardPalette,
    colorMode,
    targetCx,
    targetCy,
    activeInnerRadius,
    activeOuterRadius,
  };
}

function samplePaletteColor(palette: string[], u: number): [number, number, number] {
  if (palette.length === 0) return [1, 1, 1];
  if (palette.length === 1) return parseHexRgb01(palette[0]);
  const scaled = clamp(u, 0, 1) * (palette.length - 1);
  const idx = Math.min(palette.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const a = parseHexRgb01(palette[idx]);
  const b = parseHexRgb01(palette[idx + 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/**
 * O(N) 1024-bin polar-angle bucket sort so target samples map coherently around center
 * and morph transitions flow as smooth organic ribbons instead of static noise.
 */
function sortTargetSamplesCoherently(
  raw: Float32Array,
  count: number,
  cx: number,
  cy: number
): Float32Array {
  const BINS = 1024;
  const counts = new Uint32Array(BINS);
  const binOf = new Uint16Array(count);
  const invTau = 1 / (Math.PI * 2);

  for (let i = 0; i < count; i++) {
    const base = i * GPU_PARTICLE_TARGET_FLOATS;
    const dx = raw[base] - cx;
    const dy = raw[base + 1] - cy;
    let angle = Math.atan2(dy, dx);
    if (angle < 0) angle += Math.PI * 2;
    let b = Math.floor(angle * invTau * BINS);
    if (b >= BINS) b = BINS - 1;
    if (b < 0) b = 0;
    binOf[i] = b;
    counts[b]++;
  }

  const offsets = new Uint32Array(BINS);
  let acc = 0;
  for (let b = 0; b < BINS; b++) {
    offsets[b] = acc;
    acc += counts[b];
  }

  const out = new Float32Array(count * GPU_PARTICLE_TARGET_FLOATS);
  for (let i = 0; i < count; i++) {
    const dstIdx = offsets[binOf[i]]++;
    const s = i * GPU_PARTICLE_TARGET_FLOATS;
    const d = dstIdx * GPU_PARTICLE_TARGET_FLOATS;
    out[d] = raw[s];
    out[d + 1] = raw[s + 1];
    out[d + 2] = raw[s + 2];
    out[d + 3] = raw[s + 3];
    out[d + 4] = raw[s + 4];
    out[d + 5] = raw[s + 5];
    out[d + 6] = raw[s + 6];
    out[d + 7] = raw[s + 7];
  }
  return out;
}

export interface ImportanceSampleOptions {
  seed: number;
  targetX: number;
  targetY: number;
  targetW: number;
  targetH: number;
  edgeWeight: number;
  baseWeight: number;
  sampleThreshold: number;
  keepBackground: boolean;
  stripBackground: boolean;
  filterDarkShadow?: boolean;
  sortCoherent?: boolean;
}

/**
 * Pure deterministic 3x3 Sobel edge-boosted stratified CDF importance sampler.
 * Operates directly on RGBA pixel data (usable in both browser and headless Node unit tests).
 * Returns `null` if zero pixels pass threshold so caller can safely fall back without NaNs.
 */
export function sampleImageDataImportance(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  count: number,
  options: ImportanceSampleOptions
): Float32Array | null {
  const w = Math.max(1, Math.floor(width));
  const h = Math.max(1, Math.floor(height));
  const nPixels = w * h;
  if (rgba.length < nPixels * 4 || count <= 0) return null;

  const luma = new Float32Array(nPixels);
  const alphaF = new Float32Array(nPixels);
  for (let p = 0; p < nPixels; p++) {
    const o = p * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    const a = rgba[o + 3];
    luma[p] = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    alphaF[p] = a / 255;
  }

  // Optional corner backdrop detection for HTML cards when keepBackground === false
  let hasBackdrop = false;
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  if (options.stripBackground && !options.keepBackground && w >= 2 && h >= 2) {
    const corners = [0, w - 1, (h - 1) * w, h * w - 1];
    let opaqueCount = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const c of corners) {
      if (rgba[c * 4 + 3] > 200) {
        opaqueCount++;
        sumR += rgba[c * 4];
        sumG += rgba[c * 4 + 1];
        sumB += rgba[c * 4 + 2];
      }
    }
    if (opaqueCount >= 3) {
      bgR = sumR / opaqueCount;
      bgG = sumG / opaqueCount;
      bgB = sumB / opaqueCount;
      let agree = 0;
      for (const c of corners) {
        if (
          rgba[c * 4 + 3] > 200 &&
          Math.abs(rgba[c * 4] - bgR) <= 14 &&
          Math.abs(rgba[c * 4 + 1] - bgG) <= 14 &&
          Math.abs(rgba[c * 4 + 2] - bgB) <= 14
        ) {
          agree++;
        }
      }
      hasBackdrop = agree >= 3;
    }
  }

  const threshold = clamp(options.sampleThreshold, 0.001, 0.99);
  const edgeWeight = clamp(options.edgeWeight, 0, 8);
  const baseWeight = Math.max(0.01, options.baseWeight);
  const edgeArr = new Float32Array(nPixels);
  const cdf = new Float64Array(nPixels);
  let totalWeight = 0;

  for (let y = 0; y < h; y++) {
    const ym1 = y > 0 ? y - 1 : 0;
    const yp1 = y + 1 < h ? y + 1 : h - 1;
    const row = y * w;
    const rowM = ym1 * w;
    const rowP = yp1 * w;

    for (let x = 0; x < w; x++) {
      const p = row + x;
      const a = alphaF[p];
      let weight = 0;
      let edgeNorm = 0;

      const pass = options.filterDarkShadow
        ? a * luma[p] >= threshold
        : a >= threshold;

      if (pass) {
        const xm1 = x > 0 ? x - 1 : 0;
        const xp1 = x + 1 < w ? x + 1 : w - 1;

        // 3x3 Sobel on luminance
        const l00 = luma[rowM + xm1];
        const l01 = luma[rowM + x];
        const l02 = luma[rowM + xp1];
        const l10 = luma[row + xm1];
        const l12 = luma[row + xp1];
        const l20 = luma[rowP + xm1];
        const l21 = luma[rowP + x];
        const l22 = luma[rowP + xp1];

        const gxL = -l00 + l02 - 2 * l10 + 2 * l12 - l20 + l22;
        const gyL = -l00 - 2 * l01 - l02 + l20 + 2 * l21 + l22;
        const gL = Math.hypot(gxL, gyL) * 0.25;

        // 3x3 Sobel on alpha
        const a00 = alphaF[rowM + xm1];
        const a01 = alphaF[rowM + x];
        const a02 = alphaF[rowM + xp1];
        const a10 = alphaF[row + xm1];
        const a12 = alphaF[row + xp1];
        const a20 = alphaF[rowP + xm1];
        const a21 = alphaF[rowP + x];
        const a22 = alphaF[rowP + xp1];

        const gxA = -a00 + a02 - 2 * a10 + 2 * a12 - a20 + a22;
        const gyA = -a00 - 2 * a01 - a02 + a20 + 2 * a21 + a22;
        const gA = Math.hypot(gxA, gyA) * 0.25;

        edgeNorm = clamp(Math.max(gL, gA), 0, 1);
        weight = a * (baseWeight + edgeWeight * edgeNorm);

        if (hasBackdrop) {
          const o = p * 4;
          if (
            rgba[o + 3] > 200 &&
            Math.abs(rgba[o] - bgR) < 10 &&
            Math.abs(rgba[o + 1] - bgG) < 10 &&
            Math.abs(rgba[o + 2] - bgB) < 10
          ) {
            weight *= 0.06;
          }
        }
      }

      edgeArr[p] = edgeNorm;
      totalWeight += weight;
      cdf[p] = totalWeight;
    }
  }

  if (!Number.isFinite(totalWeight) || totalWeight <= 1e-8) {
    return null;
  }

  const raw = new Float32Array(count * GPU_PARTICLE_TARGET_FLOATS);
  const seed = options.seed >>> 0;
  const invW = 1 / w;
  const invH = 1 / h;

  for (let i = 0; i < count; i++) {
    const u = ((i + hash01(seed, i)) / count) * totalWeight;
    let lo = 0;
    let hi = nPixels - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf[mid] < u) lo = mid + 1;
      else hi = mid;
    }

    const px = lo % w;
    const py = (lo / w) | 0;
    const jx = (hash01(seed ^ 0x517cc1b7, i) - 0.5) * 0.9;
    const jy = (hash01(seed ^ 0x9e3779b9, i) - 0.5) * 0.9;

    const sx = options.targetX + clamp((px + 0.5 + jx) * invW, 0, 1) * options.targetW;
    const sy = options.targetY + clamp((py + 0.5 + jy) * invH, 0, 1) * options.targetH;

    const o = lo * 4;
    const base = i * GPU_PARTICLE_TARGET_FLOATS;
    raw[base] = sx;
    raw[base + 1] = sy;
    raw[base + 2] = edgeArr[lo];
    raw[base + 3] = 1.0;
    raw[base + 4] = rgba[o] / 255;
    raw[base + 5] = rgba[o + 1] / 255;
    raw[base + 6] = rgba[o + 2] / 255;
    raw[base + 7] = Math.max(0.05, rgba[o + 3] / 255);
  }

  if (options.sortCoherent === false) {
    return raw;
  }
  return sortTargetSamplesCoherently(
    raw,
    count,
    options.targetX + options.targetW * 0.5,
    options.targetY + options.targetH * 0.5
  );
}

/**
 * Generates deterministic geometric formations (`field`, `vortex`, `ring`, `figure8`).
 * Always produces finite coordinates (zero NaN/Infinity).
 */
export function sampleGeometricTarget(
  kind: 'field' | 'vortex' | 'ring' | 'figure8',
  count: number,
  config: ResolvedGpuParticlesConfig,
  target?: GpuParticleTarget | null
): Float32Array {
  const raw = new Float32Array(count * GPU_PARTICLE_TARGET_FLOATS);
  const w = config.width;
  const h = config.height;
  const cx = target?.offsetX ?? w * 0.5;
  const cy = target?.offsetY ?? h * 0.5;
  const minDim = Math.min(w, h);
  const seed = (config.seed ^ Math.imul(GPU_PARTICLE_TARGET_KIND_INDEX[kind] + 1, 0x27d4eb2d)) >>> 0;
  const palette =
    target?.palette && target.palette.length > 0 ? target.palette : config.palette;

  const radius = Math.max(24, target?.radius ?? minDim * 0.32);
  const innerRadius = clamp(target?.innerRadius ?? (kind === 'vortex' ? Math.max(config.repellerRadius, radius * 0.48) : radius * 0.55), 0, radius * 0.92);
  const lobeSpread = clamp(target?.lobeSpread ?? 1.35, 0.5, 2.5);
  const activeMask = kind === 'field' ? 0.0 : 1.0;

  for (let i = 0; i < count; i++) {
    const h0 = hash01(seed, i);
    const h1 = hash01(seed ^ 0x85ebca6b, i);
    const h2 = hash01(seed ^ 0xc2b2ae35, i);
    const uStrat = (i + h0) / count;

    let x = cx;
    let y = cy;
    let edge = 0.5;

    if (kind === 'field') {
      const marginX = w * 0.04;
      const marginY = h * 0.04;
      x = marginX + h0 * (w - marginX * 2);
      y = marginY + h1 * (h - marginY * 2);
      // Push out of central repeller if active
      if (config.repellerRadius > 1) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < config.repellerRadius * 1.15) {
          const ang = dist > 0.5 ? Math.atan2(dy, dx) : h2 * Math.PI * 2;
          const rPush = config.repellerRadius * (1.15 + h2 * 0.8);
          x = cx + Math.cos(ang) * rPush;
          y = cy + Math.sin(ang) * rPush;
        }
      }
      edge = h2;
    } else if (kind === 'vortex') {
      const theta = uStrat * Math.PI * 2;
      if (h2 > 0.85) {
        // ~15% wispy outer dust & drifting sparks fanning into the dark periphery
        const dustR = radius * (1.2 + Math.pow(h1, 0.85) * 1.15);
        x = cx + Math.cos(theta) * dustR * 1.24;
        y = cy + Math.sin(theta) * dustR * 0.98;
        edge = 0.25;
      } else {
        // Bias slightly tighter near inner luminous eye wall with sweeping outer arms
        const rNorm = Math.pow(h1, 0.72);
        const r = innerRadius + rNorm * (radius * 1.38 - innerRadius);
        const armWave = Math.sin(theta * 3 + r * 0.015) * (radius * 0.1);
        x = cx + Math.cos(theta) * (r + armWave) * 1.14;
        y = cy + Math.sin(theta) * (r + armWave) * 0.96;
        edge = 1.0 - rNorm;
      }
    } else if (kind === 'ring') {
      const theta = uStrat * Math.PI * 2;
      // Concentrate particles slightly along outer & inner rims for crisp glowing annulus
      const rimBias = h1 < 0.35 ? Math.pow(h2, 2.2) : h1 > 0.7 ? 1.0 - Math.pow(h2, 2.2) : h2;
      const r = innerRadius + rimBias * Math.max(12, radius - innerRadius);
      x = cx + Math.cos(theta) * r;
      y = cy + Math.sin(theta) * r;
      edge = Math.abs(rimBias - 0.5) * 2.0;
    } else {
      // figure8: double-lobe lemniscate ribbon
      const theta = uStrat * Math.PI * 2;
      const a = radius * lobeSpread;
      const b = radius * 1.08;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      const denom = 1.0 + sinT * sinT;
      const baseX = (a * cosT) / denom;
      const baseY = (b * sinT * cosT) / denom;

      // Analytical tangent -> normal ribbon thickness
      const eps = 0.01;
      const s2 = Math.sin(theta + eps);
      const c2 = Math.cos(theta + eps);
      const d2 = 1.0 + s2 * s2;
      const tx = (a * c2) / d2 - baseX;
      const ty = (b * s2 * c2) / d2 - baseY;
      const tLen = Math.hypot(tx, ty) || 1;
      const nx = -ty / tLen;
      const ny = tx / tLen;

      const ribbonHalf = radius * 0.22;
      const offset = (h1 - 0.5) * 2.0 * ribbonHalf * (0.45 + 0.55 * Math.abs(cosT));
      x = cx + baseX + nx * offset;
      y = cy + baseY + ny * offset;
      edge = 1.0 - Math.abs(offset) / Math.max(1, ribbonHalf);
    }

    const [rCol, gCol, bCol] = samplePaletteColor(palette, uStrat);
    const base = i * GPU_PARTICLE_TARGET_FLOATS;
    raw[base] = x;
    raw[base + 1] = y;
    raw[base + 2] = clamp(edge, 0, 1);
    raw[base + 3] = activeMask;
    raw[base + 4] = rCol;
    raw[base + 5] = gCol;
    raw[base + 6] = bCol;
    raw[base + 7] = 1.0;
  }

  return kind === 'field' ? raw : sortTargetSamplesCoherently(raw, count, cx, cy);
}

function createScratchCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} | null {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) return { canvas, ctx };
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) return { canvas, ctx };
  }
  return null;
}

function drawTrackedText2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: CanvasTextAlign
): void {
  if (!letterSpacing || Math.abs(letterSpacing) < 0.05) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  let totalW = letterSpacing * Math.max(0, chars.length - 1);
  for (const w of widths) totalW += w;

  let cursor = x;
  if (align === 'center') cursor = x - totalW * 0.5;
  else if (align === 'right') cursor = x - totalW;

  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + letterSpacing;
  }
}

function measureTrackedText2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  letterSpacing: number
): number {
  if (!letterSpacing || Math.abs(letterSpacing) < 0.05) {
    return ctx.measureText(text).width;
  }
  const chars = [...text];
  let w = letterSpacing * Math.max(0, chars.length - 1);
  for (const ch of chars) w += ctx.measureText(ch).width;
  return w;
}

function wrapLines(
  rawText: string,
  maxWidth: number | undefined,
  measure: (line: string) => number
): string[] {
  const paragraphs = rawText.split('\n');
  if (!maxWidth || maxWidth <= 0) return paragraphs;
  const out: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (measure(next) <= maxWidth) {
        current = next;
      } else {
        out.push(current);
        current = words[i];
      }
    }
    out.push(current);
  }
  return out;
}

function rasterizeTextTarget(
  target: GpuParticleTarget,
  config: ResolvedGpuParticlesConfig,
  count: number
): Float32Array | null {
  const text = (target.text ?? '').trim();
  if (!text) return null;

  const targetW = Math.max(64, Math.round(target.width ?? config.width * 0.86));
  const targetH = Math.max(64, Math.round(target.height ?? config.height * 0.78));
  const cx = target.offsetX ?? config.width * 0.5;
  const cy = target.offsetY ?? config.height * 0.5;
  const targetX = cx - targetW * 0.5;
  const targetY = cy - targetH * 0.5;

  // 2x supersampled offscreen text canvas capped for fast Sobel pass
  const maxSampleW = 1440;
  const maxSampleH = 810;
  const scale = Math.min(2, maxSampleW / targetW, maxSampleH / targetH);
  const cw = Math.max(32, Math.round(targetW * scale));
  const ch = Math.max(32, Math.round(targetH * scale));
  const scratch = createScratchCanvas(cw, ch);
  if (!scratch) return null;

  const { ctx } = scratch;
  ctx.clearRect(0, 0, cw, ch);

  const fontSize = Math.max(14, (target.fontSize ?? 96) * scale);
  const fontWeight = target.fontWeight ?? 800;
  const family = target.fontFamily ?? 'sans';
  const ls = (target.letterSpacing ?? 0) * scale;
  const lineH = (target.lineHeight ?? 1.12) * fontSize;
  const align: CanvasTextAlign = target.align ?? 'center';
  const maxWidthPx = target.maxWidth ? target.maxWidth * scale : cw * 0.94;

  if (family === 'pixel') {
    const lines = wrapLines(text, maxWidthPx, (s) => measurePixelBitmapText(s, fontSize, ls));
    const totalH = (lines.length - 1) * lineH + fontSize;
    const startY = (ch - totalH) * 0.5;
    const anchorX = align === 'left' ? cw * 0.04 : align === 'right' ? cw * 0.96 : cw * 0.5;
    for (let i = 0; i < lines.length; i++) {
      drawPixelBitmapText(
        ctx as CanvasRenderingContext2D,
        lines[i],
        anchorX,
        startY + i * lineH,
        fontSize,
        '#FFFFFF',
        align,
        'top',
        ls
      );
    }
  } else {
    ctx.font = `${fontWeight} ${fontSize}px ${FONT_STACKS[family]}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'middle';
    const lines = wrapLines(text, maxWidthPx, (s) => measureTrackedText2D(ctx, s, ls));
    const totalH = (lines.length - 1) * lineH;
    const startY = ch * 0.5 - totalH * 0.5;
    const anchorX = align === 'left' ? cw * 0.04 : align === 'right' ? cw * 0.96 : cw * 0.5;
    for (let i = 0; i < lines.length; i++) {
      drawTrackedText2D(ctx, lines[i], anchorX, startY + i * lineH, ls, align);
    }
  }

  const imgData = ctx.getImageData(0, 0, cw, ch);
  return sampleImageDataImportance(imgData.data, cw, ch, count, {
    seed: (config.seed ^ parseInt(fnv1aHash(text), 16)) >>> 0,
    targetX,
    targetY,
    targetW,
    targetH,
    edgeWeight: target.edgeWeight ?? 1.8,
    baseWeight: 0.25,
    sampleThreshold: target.sampleThreshold ?? 0.08,
    keepBackground: true,
    stripBackground: false,
    filterDarkShadow: family === 'pixel',
    sortCoherent: true,
  });
}

function getSourceDimensions(src: RenderAssetSource): { sw: number; sh: number } {
  if ('videoWidth' in src && src.videoWidth > 0) {
    return { sw: src.videoWidth, sh: src.videoHeight };
  }
  if ('naturalWidth' in src && src.naturalWidth > 0) {
    return { sw: src.naturalWidth, sh: src.naturalHeight };
  }
  return { sw: src.width || 0, sh: src.height || 0 };
}

function rasterizeSourceTarget(
  src: RenderAssetSource,
  target: GpuParticleTarget,
  config: ResolvedGpuParticlesConfig,
  count: number,
  isHtml: boolean
): Float32Array | null {
  const { sw, sh } = getSourceDimensions(src);
  if (sw <= 0 || sh <= 0) return null;

  const fit = target.fit ?? (isHtml ? 'contain' : 'cover');
  const defaultW = isHtml
    ? target.htmlWidth ?? Math.round(config.width * 0.78)
    : fit === 'contain'
      ? Math.round(config.width * 0.82)
      : config.width;
  const defaultH = isHtml
    ? target.htmlHeight ?? Math.round(config.height * 0.78)
    : fit === 'contain'
      ? Math.round(config.height * 0.82)
      : config.height;

  const targetW = Math.max(32, Math.round(target.width ?? defaultW));
  const targetH = Math.max(32, Math.round(target.height ?? defaultH));
  const cx = target.offsetX ?? config.width * 0.5;
  const cy = target.offsetY ?? config.height * 0.5;
  const targetX = cx - targetW * 0.5;
  const targetY = cy - targetH * 0.5;

  // Cap sampling canvas at <= 960x540 for fast < 8 ms CPU Sobel pass
  const scale = Math.min(1, 960 / targetW, 540 / targetH);
  const cw = Math.max(16, Math.round(targetW * scale));
  const ch = Math.max(16, Math.round(targetH * scale));
  const scratch = createScratchCanvas(cw, ch);
  if (!scratch) return null;

  const { ctx } = scratch;
  ctx.clearRect(0, 0, cw, ch);

  if (isHtml) {
    ctx.drawImage(src, 0, 0, cw, ch);
  } else {
    const srcAspect = sw / sh;
    const dstAspect = cw / ch;
    if (fit === 'cover') {
      let sx = 0;
      let sy = 0;
      let cropW = sw;
      let cropH = sh;
      if (srcAspect > dstAspect) {
        cropW = sh * dstAspect;
        sx = (sw - cropW) * 0.5;
      } else {
        cropH = sw / dstAspect;
        sy = (sh - cropH) * 0.5;
      }
      ctx.drawImage(src, sx, sy, cropW, cropH, 0, 0, cw, ch);
    } else {
      let dw = cw;
      let dh = ch;
      if (srcAspect > dstAspect) {
        dh = cw / srcAspect;
      } else {
        dw = ch * srcAspect;
      }
      ctx.drawImage(src, 0, 0, sw, sh, (cw - dw) * 0.5, (ch - dh) * 0.5, dw, dh);
    }
  }

  const imgData = ctx.getImageData(0, 0, cw, ch);
  return sampleImageDataImportance(imgData.data, cw, ch, count, {
    seed: (config.seed ^ (isHtml ? 0x4a3b2c1d : 0x6f1a9e33)) >>> 0,
    targetX,
    targetY,
    targetW,
    targetH,
    edgeWeight: target.edgeWeight ?? (isHtml ? 1.8 : 1.0),
    baseWeight: isHtml ? 0.25 : 0.55,
    sampleThreshold: target.sampleThreshold ?? 0.08,
    keepBackground: target.keepBackground ?? !isHtml,
    stripBackground: isHtml,
    sortCoherent: true,
  });
}

export interface SampledTargetResult {
  key: string;
  data: Float32Array;
  count: number;
  kind: GpuParticleTargetKind;
  hasSource: boolean;
}

const MAX_SAMPLER_CACHE_ENTRIES = 32;
const samplerCache = new Map<string, SampledTargetResult>();

export function clearGpuParticleSamplerCache(): void {
  samplerCache.clear();
}

function buildTargetCacheKey(
  layerId: string,
  target: GpuParticleTarget | null,
  config: ResolvedGpuParticlesConfig,
  count: number,
  sourceTag: string
): string {
  if (!target) {
    return `default-field:${count}:${config.seed}:${config.width}x${config.height}:${config.repellerRadius}`;
  }
  const contentSig = fnv1aHash(
    JSON.stringify({
      k: target.kind,
      ox: target.offsetX,
      oy: target.offsetY,
      w: target.width,
      h: target.height,
      r: target.radius,
      ir: target.innerRadius,
      ls: target.lobeSpread,
      txt: target.text,
      fs: target.fontSize,
      fw: target.fontWeight,
      ff: target.fontFamily,
      lsp: target.letterSpacing,
      lh: target.lineHeight,
      al: target.align,
      mw: target.maxWidth,
      aid: target.assetId,
      fit: target.fit,
      html: target.html,
      css: target.css,
      hw: target.htmlWidth,
      hh: target.htmlHeight,
      dpr: target.dpr,
      ew: target.edgeWeight,
      st: target.sampleThreshold,
      kb: target.keepBackground,
      pal: target.palette,
    })
  );
  return `${layerId}:${target.kind}:${count}:${config.seed}:${config.width}x${config.height}:${sourceTag}:${contentSig}`;
}

/**
 * Deterministic target point & color sampler with LRU caching and safe fallback.
 */
export function sampleGpuParticleTarget(
  layerId: string,
  target: GpuParticleTarget | null,
  config: ResolvedGpuParticlesConfig,
  assets?: RenderAssets,
  countOverride?: number
): SampledTargetResult {
  const count = Math.max(1, Math.round(countOverride ?? config.count));

  let source: RenderAssetSource | undefined;
  let sourceTag = 'geom';
  if (target?.kind === 'image') {
    source = target.assetId ? assets?.images.get(target.assetId) : undefined;
    if (source) {
      const { sw, sh } = getSourceDimensions(source);
      sourceTag = `img:${target.assetId}:${sw}x${sh}`;
    } else {
      sourceTag = 'img:missing';
    }
  } else if (target?.kind === 'html') {
    const htmlKey = gpuParticleHtmlCacheKey(layerId, target);
    source = assets?.images.get(htmlKey);
    if (source) {
      const { sw, sh } = getSourceDimensions(source);
      sourceTag = `html:${sw}x${sh}`;
    } else {
      sourceTag = 'html:missing';
    }
  } else if (target?.kind === 'text') {
    sourceTag = typeof document !== 'undefined' || typeof OffscreenCanvas !== 'undefined' ? 'txt:dom' : 'txt:nodom';
  }

  const key = buildTargetCacheKey(layerId, target, config, count, sourceTag);
  const cached = samplerCache.get(key);
  if (cached) {
    // Refresh LRU recency
    samplerCache.delete(key);
    samplerCache.set(key, cached);
    return cached;
  }

  let data: Float32Array | null = null;
  let hasSource = true;
  const kind: GpuParticleTargetKind = target?.kind ?? 'field';

  if (!target || kind === 'field' || kind === 'vortex' || kind === 'ring' || kind === 'figure8') {
    data = sampleGeometricTarget(kind === 'field' || kind === 'vortex' || kind === 'ring' || kind === 'figure8' ? kind : 'field', count, config, target);
  } else if (kind === 'text') {
    data = rasterizeTextTarget(target, config, count);
    if (!data) {
      hasSource = false;
      data = sampleGeometricTarget('ring', count, config, target);
    }
  } else if (kind === 'image') {
    if (source) {
      data = rasterizeSourceTarget(source, target, config, count, false);
    }
    if (!data) {
      hasSource = false;
      data = sampleGeometricTarget('ring', count, config, target);
    }
  } else if (kind === 'html') {
    if (source) {
      data = rasterizeSourceTarget(source, target, config, count, true);
    }
    if (!data) {
      hasSource = false;
      data = sampleGeometricTarget('ring', count, config, target);
    }
  }

  const result: SampledTargetResult = {
    key,
    data: data!,
    count,
    kind,
    hasSource,
  };

  // Do not permanently pollute cache with missing-source fallbacks if count is high,
  // still cache normally under `sourceTag = *:missing` so once real source loads its tag changes!
  if (samplerCache.size >= MAX_SAMPLER_CACHE_ENTRIES) {
    const oldestKey = samplerCache.keys().next().value;
    if (oldestKey !== undefined) samplerCache.delete(oldestKey);
  }
  samplerCache.set(key, result);
  return result;
}
