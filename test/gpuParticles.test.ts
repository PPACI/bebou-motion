import { describe, expect, it } from 'vitest';
import { compileAudioTimeline } from '../src/audioTimeline.js';
import { createGpuParticlesShowcaseScene, getBuiltInDemos } from '../src/demos/index.js';
import { parseSceneSource, stringifySceneToml } from '../src/format.js';
import {
  clearGpuParticlesFallback2DCache,
  FALLBACK_2D_MAX_PARTICLES,
  renderGpuParticlesFallback2D,
} from '../src/gpuParticlesFallback2d.js';
import {
  clearGpuParticleSamplerCache,
  evaluateGpuParticleTargetsAtStep,
  GPU_PARTICLE_PRESETS,
  GPU_PARTICLE_TARGET_FLOATS,
  resolveGpuParticlesConfig,
  sampleGeometricTarget,
  sampleGpuParticleTarget,
  sampleImageDataImportance,
} from '../src/gpuParticlesSampler.js';
import { gpuParticleHtmlCacheKey } from '../src/htmlRaster.js';
import type { GpuParticlePreset, GpuParticlesLayer, MotionScene } from '../src/types.js';

describe('gpuParticles schema & TOML round-trip', () => {
  it('round-trips GpuParticlesLayer with nested targets and interactive config through TOML', () => {
    const scene = createGpuParticlesShowcaseScene();
    const toml = stringifySceneToml(scene);
    const reparsed = parseSceneSource(toml, 'toml');

    expect(reparsed.id).toBe('gpu-particles');
    expect(reparsed.width).toBe(1280);
    expect(reparsed.height).toBe(720);

    const gp = reparsed.layers.find((l): l is GpuParticlesLayer => l.type === 'gpuParticles');
    expect(gp).toBeDefined();
    expect(gp!.preset).toBe('shards');
    expect(gp!.count).toBe(100000);
    expect(gp!.shardRatio).toBe(0.012);
    expect(gp!.shardShapes).toEqual(['tri', 'square', 'diamond', 'ring']);
    expect(gp!.interactive).toEqual({
      enabled: true,
      mode: 'vortex',
      radius: 190,
      strength: 2200,
      dragBoost: 2.2,
    });
    expect(gp!.targets).toHaveLength(3);
    expect(gp!.targets![0].kind).toBe('vortex');
    expect(gp!.targets![1].kind).toBe('text');
    expect(gp!.targets![1].text).toBe('BEBOU MOTION');
    expect(gp!.targets![2].kind).toBe('figure8');
    expect(gp!.targets![2].transition).toBe('shatter');
  });

  it('parses hand-authored TOML matching spec section 1.4', () => {
    const rawToml = `
id = "shards-toml-test"
title = "Shards Test"
width = 1280
height = 720
fps = 60
duration = 6.0
background = "#05060A"

[[layers]]
id = "shards-sim"
type = "gpuParticles"
preset = "shards"
count = 100000
colorMode = "palette"
blend = "additive"

[layers.interactive]
enabled = true
mode = "vortex"
radius = 190
strength = 2200

[[layers.targets]]
at = 0.0
kind = "vortex"
radius = 230
innerRadius = 115

[[layers.targets]]
at = 3.2
kind = "text"
text = "BEBOU MOTION"
fontSize = 112
fontWeight = 800
transition = "morph"
transitionDuration = 1.0
hold = 1.8
`;
    const parsed = parseSceneSource(rawToml, 'toml');
    const layer = parsed.layers[0] as GpuParticlesLayer;
    expect(layer.type).toBe('gpuParticles');
    expect(layer.interactive?.enabled).toBe(true);
    expect(layer.targets?.length).toBe(2);
    expect(layer.targets?.[1].text).toBe('BEBOU MOTION');
  });

  it('includes gpu-particles showcase in getBuiltInDemos', () => {
    const demos = getBuiltInDemos();
    expect(demos.some((d) => d.id === 'gpu-particles')).toBe(true);
  });
});

describe('resolveGpuParticlesConfig presets & overrides', () => {
  const presets: GpuParticlePreset[] = ['shards', 'vortex', 'nebula', 'fireworks', 'swarm', 'dissolve'];

  it.each(presets)('resolves exact defaults for preset "%s"', (preset) => {
    const resolved = resolveGpuParticlesConfig({ id: 'p', type: 'gpuParticles', preset }, 1280, 720);
    const expected = GPU_PARTICLE_PRESETS[preset];

    expect(resolved.preset).toBe(preset);
    expect(resolved.count).toBe(expected.count);
    expect(resolved.shape).toBe(expected.shape);
    expect(resolved.shardRatio).toBe(expected.shardRatio);
    expect(resolved.blend).toBe(expected.blend);
    expect(resolved.curlStrength).toBe(expected.curlStrength);
    expect(resolved.vortex).toBe(expected.vortex);
    expect(resolved.repellerRadius).toBe(expected.repellerRadius);
    expect(resolved.repellerStrength).toBe(expected.repellerStrength);
    expect(resolved.gravity).toBe(expected.gravity);
    expect(resolved.drag).toBe(expected.drag);
    expect(resolved.size).toBe(expected.size);
    expect(resolved.shardSize).toBe(expected.shardSize);
    expect(resolved.stretch).toBe(expected.stretch);
    expect(resolved.palette).toEqual(expected.palette);
  });

  it('respects explicit field overrides and safe clamping', () => {
    const resolved = resolveGpuParticlesConfig(
      {
        id: 'custom',
        type: 'gpuParticles',
        preset: 'nebula',
        count: 999999,
        shardRatio: 0.9,
        blend: 'alpha',
        exposure: 10,
        drag: 0.01,
        gravity: 300,
      },
      1920,
      1080
    );

    expect(resolved.width).toBe(1920);
    expect(resolved.height).toBe(1080);
    expect(resolved.count).toBe(250_000);
    expect(resolved.shardRatio).toBe(0.35);
    expect(resolved.blend).toBe('alpha');
    expect(resolved.exposure).toBe(4.0);
    expect(resolved.drag).toBe(0.2);
    expect(resolved.gravity).toBe(300);
  });
});

describe('gpuParticlesSampler determinism, Sobel edges, and NaN safety', () => {
  it('produces bit-identical geometric target buffers across repeated uncached runs', () => {
    const cfg = resolveGpuParticlesConfig({ id: 'det', type: 'gpuParticles', preset: 'shards', seed: 4242, count: 1024 });
    const kinds = ['field', 'vortex', 'ring', 'figure8'] as const;

    for (const kind of kinds) {
      clearGpuParticleSamplerCache();
      const a = sampleGeometricTarget(kind, 1024, cfg, { at: 0, kind, radius: 220, innerRadius: 100 });
      clearGpuParticleSamplerCache();
      const b = sampleGeometricTarget(kind, 1024, cfg, { at: 0, kind, radius: 220, innerRadius: 100 });

      expect(a.length).toBe(1024 * GPU_PARTICLE_TARGET_FLOATS);
      expect(Array.from(a)).toEqual(Array.from(b));

      for (let i = 0; i < a.length; i++) {
        expect(Number.isFinite(a[i])).toBe(true);
      }
    }
  });

  it('prioritizes high-contrast edges via 3x3 Sobel weighting and strips uniform HTML backdrop', () => {
    const w = 64;
    const h = 64;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Uniform light-gray backdrop (#F5F5F7) with a crisp dark square in [22..42, 22..42]
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        const inBox = x >= 22 && x <= 42 && y >= 22 && y <= 42;
        rgba[o] = inBox ? 24 : 245;
        rgba[o + 1] = inBox ? 24 : 245;
        rgba[o + 2] = inBox ? 27 : 247;
        rgba[o + 3] = 255;
      }
    }

    const baseOpts = {
      seed: 777,
      targetX: 0,
      targetY: 0,
      targetW: w,
      targetH: h,
      baseWeight: 0.25,
      sampleThreshold: 0.08,
      keepBackground: true,
      stripBackground: false,
      sortCoherent: true,
    };

    const uniformSamples = sampleImageDataImportance(rgba, w, h, 4000, {
      ...baseOpts,
      edgeWeight: 0.0,
    });
    const edgeSamples = sampleImageDataImportance(rgba, w, h, 4000, {
      ...baseOpts,
      edgeWeight: 3.5,
    });
    const edgeSamplesRepeat = sampleImageDataImportance(rgba, w, h, 4000, {
      ...baseOpts,
      edgeWeight: 3.5,
    });

    expect(uniformSamples).not.toBeNull();
    expect(edgeSamples).not.toBeNull();
    // Determinism check
    expect(Array.from(edgeSamples!)).toEqual(Array.from(edgeSamplesRepeat!));

    // Measure fraction of samples landing within 2px of the square's perimeter
    const countNearEdge = (buf: Float32Array): number => {
      let n = 0;
      for (let i = 0; i < 4000; i++) {
        const x = buf[i * 8];
        const y = buf[i * 8 + 1];
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
        const onHoriz = (Math.abs(y - 22) <= 2.2 || Math.abs(y - 42) <= 2.2) && x >= 20 && x <= 44;
        const onVert = (Math.abs(x - 22) <= 2.2 || Math.abs(x - 42) <= 2.2) && y >= 20 && y <= 44;
        if (onHoriz || onVert) n++;
      }
      return n;
    };

    const nearUniform = countNearEdge(uniformSamples!);
    const nearEdgeBoosted = countNearEdge(edgeSamples!);
    expect(nearEdgeBoosted).toBeGreaterThan(nearUniform * 2.0);

    // Strip uniform outer backdrop (HTML keepBackground=false) -> majority of particles should concentrate on dark box
    const stripped = sampleImageDataImportance(rgba, w, h, 4000, {
      ...baseOpts,
      edgeWeight: 1.8,
      keepBackground: false,
      stripBackground: true,
    });
    expect(stripped).not.toBeNull();
    let insideBox = 0;
    for (let i = 0; i < 4000; i++) {
      const x = stripped![i * 8];
      const y = stripped![i * 8 + 1];
      if (x >= 20 && x <= 44 && y >= 20 && y <= 44) insideBox++;
    }
    expect(insideBox / 4000).toBeGreaterThan(0.75);
  });

  it('safely handles blank/transparent rasters and missing assets without producing NaNs', () => {
    const empty = new Uint8ClampedArray(32 * 32 * 4); // all zeros
    const res = sampleImageDataImportance(empty, 32, 32, 256, {
      seed: 1,
      targetX: 0,
      targetY: 0,
      targetW: 100,
      targetH: 100,
      edgeWeight: 1.8,
      baseWeight: 0.25,
      sampleThreshold: 0.08,
      keepBackground: true,
      stripBackground: false,
    });
    expect(res).toBeNull();

    const cfg = resolveGpuParticlesConfig({ id: 'missing-asset', type: 'gpuParticles', count: 256 });
    const fallback = sampleGpuParticleTarget(
      'missing-asset',
      { at: 0, kind: 'image', assetId: 'does-not-exist' },
      cfg,
      { images: new Map() },
      256
    );
    expect(fallback.hasSource).toBe(false);
    expect(fallback.data.length).toBe(256 * GPU_PARTICLE_TARGET_FLOATS);
    for (let i = 0; i < fallback.data.length; i++) {
      expect(Number.isFinite(fallback.data[i])).toBe(true);
    }

    // Verify deterministic HTML cache key helper
    const k1 = gpuParticleHtmlCacheKey('card', {
      at: 1,
      kind: 'html',
      html: '<div>Hi</div>',
      css: 'div{color:red}',
      htmlWidth: 760,
      htmlHeight: 420,
    });
    const k2 = gpuParticleHtmlCacheKey('card', {
      at: 2,
      kind: 'html',
      html: '<div>Hi</div>',
      css: 'div{color:red}',
      htmlWidth: 760,
      htmlHeight: 420,
    });
    expect(k1).toBe(k2);
  });

  it('fires shatter and swirl transition impulses only on the exact integer step', () => {
    const cfg = resolveGpuParticlesConfig({
      id: 'burst-test',
      type: 'gpuParticles',
      targets: [
        { at: 0, kind: 'vortex' },
        { at: 2.0, kind: 'ring', transition: 'shatter', burstImpulse: 750, transitionDuration: 1.0, hold: 1.0 },
        { at: 4.5, kind: 'figure8', transition: 'swirl', burstImpulse: 500 },
      ],
    });

    const stepBefore = evaluateGpuParticleTargetsAtStep(cfg, 0, 239);
    const stepExact = evaluateGpuParticleTargetsAtStep(cfg, 0, 240);
    const stepAfter = evaluateGpuParticleTargetsAtStep(cfg, 0, 241);

    expect(stepBefore.burstKind).toBe(0);
    expect(stepExact.burstKind).toBe(1);
    expect(stepExact.burstImpulse).toBe(750);
    expect(stepAfter.burstKind).toBe(0);

    const swirlExact = evaluateGpuParticleTargetsAtStep(cfg, 0, 540);
    expect(swirlExact.burstKind).toBe(2);
    expect(swirlExact.burstImpulse).toBe(500);
  });
});

describe('gpuParticlesFallback2d & audioTimeline integration', () => {
  it('renders non-empty primitives deterministically in Canvas 2D fallback without throwing', () => {
    clearGpuParticlesFallback2DCache();

    const makeMockCtx = () => {
      const counts = { strokes: 0, fills: 0, arcs: 0, moves: 0, lines: 0 };
      const ctx = {
        globalAlpha: 1,
        globalCompositeOperation: 'source-over',
        lineCap: 'butt',
        lineWidth: 1,
        strokeStyle: '',
        fillStyle: '',
        save() {},
        restore() {},
        translate() {},
        rotate() {},
        beginPath() {},
        closePath() {},
        moveTo() {
          counts.moves++;
        },
        lineTo() {
          counts.lines++;
        },
        rect() {},
        arc() {
          counts.arcs++;
        },
        stroke() {
          counts.strokes++;
        },
        fill() {
          counts.fills++;
        },
      } as unknown as CanvasRenderingContext2D;
      return { ctx, counts };
    };

    const layer: GpuParticlesLayer = {
      id: 'fallback-layer',
      type: 'gpuParticles',
      preset: 'shards',
      count: 100000, // Should cap to FALLBACK_2D_MAX_PARTICLES (4000)
      targets: [
        { at: 0, kind: 'vortex', radius: 200, innerRadius: 90 },
        { at: 1.0, kind: 'ring', transition: 'shatter', radius: 220 },
      ],
    };

    const run1 = makeMockCtx();
    renderGpuParticlesFallback2D(run1.ctx, layer, 1.25, 1280, 720);
    expect(run1.counts.strokes + run1.counts.fills).toBeGreaterThan(500);
    expect(run1.counts.strokes + run1.counts.fills).toBeLessThanOrEqual(FALLBACK_2D_MAX_PARTICLES);

    // Scrub backward to 0.5s then forward again to 1.25s -> deterministic draw count parity
    const mid = makeMockCtx();
    renderGpuParticlesFallback2D(mid.ctx, layer, 0.5, 1280, 720);
    const run2 = makeMockCtx();
    renderGpuParticlesFallback2D(run2.ctx, layer, 1.25, 1280, 720);
    expect(run2.counts).toEqual(run1.counts);
  });

  it('synthesizes audio transition events and bed for gpuParticles shatter/swirl targets', () => {
    const scene: MotionScene = createGpuParticlesShowcaseScene();
    const compiled = compileAudioTimeline(scene, { audio: true });

    expect(compiled.eventCount).toBeGreaterThanOrEqual(1);
    expect(compiled.bedCount).toBeGreaterThanOrEqual(1);
    // Shatter transition at t = 6.2s should produce an event near 6.2s
    expect(compiled.discreteEvents.some((e) => Math.abs(e.startSec - 6.2) < 0.05)).toBe(true);
  });
});
