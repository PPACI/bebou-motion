import { describe, expect, it } from 'vitest';
import { GPU_PARTICLE_TARGET_FLOATS } from '../src/gpuParticlesSampler.js';
import {
  createMorphAction,
  PARTICLE_MORPH_DEFAULT_COUNT,
  PARTICLE_MORPH_INSTANCE_FLOATS,
  PARTICLE_MORPH_MAX_COUNT,
  PARTICLE_MORPH_MIN_COUNT,
  PARTICLE_MORPH_UNIFORM_FLOATS,
  PARTICLE_MORPH_WGSL,
  ParticleMorphField,
  particleAlpha,
  sampleNodeParticles,
  sourceFadeOut,
  targetFadeIn,
  type MorphStyle,
} from '../src/nodes/particleMorph.js';
import { Group3D, mat4Identity, mat4TransformPoint, Node3D, Stage } from '../src/stage.js';

describe('ParticleMorphField & createMorphAction', () => {
  it('compiles zero-pop crossfade lifecycle and attaches field to stage root', () => {
    const stage = new Stage({ width: 1920, height: 1080, fps: 60 });
    const source = new Node3D({ id: 'card-a', width: 420, height: 260, x: -300, y: 0, z: 0 });
    const target = new Node3D({ id: 'card-b', width: 520, height: 320, x: 300, y: 40, z: 80 });
    stage.add(source, target);

    let field!: ParticleMorphField;
    stage.act(({ at }) => {
      const res = createMorphAction(source, target, {
        particles: 2_000,
        duration: 1.5,
        style: 'vortex',
        shape: 'spark',
        seed: 42,
      });
      field = res.field;
      return at(1.0, res.action);
    });

    const t0 = 1.0;
    const tMid = 1.75;
    const t1 = 2.5;

    // Field recorded compiled window and attached itself to stage.root
    expect(field.type).toBe('particleMorph');
    expect(field.renderOrder).toBe(50);
    expect(field.castShadow).toBe(false);
    expect(field.startTime).toBeCloseTo(t0, 6);
    expect(field.endTime).toBeCloseTo(t1, 6);
    expect(field.parent).toBe(stage.root);

    // Active window checks
    expect(field.isActiveAt(t0 - 0.01)).toBe(false);
    expect(field.isActiveAt(t0)).toBe(true);
    expect(field.isActiveAt(tMid)).toBe(true);
    expect(field.isActiveAt(t1)).toBe(true);
    expect(field.isActiveAt(t1 + 0.01)).toBe(false);

    // Zero-pop opacity crossfade checks
    expect(source.opacity.at(t0)).toBeCloseTo(1, 5);
    expect(source.opacity.at(tMid)).toBeCloseTo(0, 5);
    expect(source.opacity.at(t1)).toBeCloseTo(0, 5);

    expect(target.opacity.at(t0)).toBeCloseTo(0, 5);
    expect(target.opacity.at(tMid)).toBeCloseTo(0, 5);
    expect(target.opacity.at(t1)).toBeCloseTo(1, 5);

    // Analytical crossfade helpers match zero-pop boundary guarantees
    expect(sourceFadeOut(0)).toBe(1);
    expect(sourceFadeOut(0.16)).toBe(0);
    expect(targetFadeIn(0.84)).toBe(0);
    expect(targetFadeIn(1)).toBe(1);
    expect(particleAlpha(0)).toBe(0);
    expect(particleAlpha(0.5)).toBe(1);
    expect(particleAlpha(1)).toBe(0);
  });

  it('guarantees bit-for-bit 0.000 RMSE seek parity across all 4 styles', () => {
    const styles: MorphStyle[] = ['vortex', 'shatter', 'swirl', 'pixelDust'];

    for (const style of styles) {
      const stage = new Stage({ width: 1920, height: 1080, fps: 60 });
      const src = new Node3D({ id: `src-${style}`, width: 320, height: 200, x: -240, y: -50, z: 20 });
      const dst = new Node3D({ id: `dst-${style}`, width: 400, height: 240, x: 260, y: 90, z: -60 });
      stage.add(src, dst);

      let field!: ParticleMorphField;
      stage.act(({ at }) => {
        const res = createMorphAction(src, dst, {
          particles: 1_500,
          duration: 1.6,
          style,
          seed: 777,
        });
        field = res.field;
        return at(0.5, res.action);
      });

      const tMid = 1.3; // p = 0.5
      const probeIndices = [0, 17, 250, 749, 1499];

      // Sequential seek to tMid
      stage.seek(0.0);
      stage.seek(0.9);
      stage.seek(tMid);
      const pSeq = field.getProgress(tMid);
      const seqStates = probeIndices.map((idx) => field.evaluateParticleAt(idx, pSeq));

      // Random-access jump: t = 9.0 -> t = 0.0 -> t = tMid
      stage.seek(9.0);
      field.evaluateParticleAt(0, field.getProgress(9.0));
      stage.seek(0.0);
      field.evaluateParticleAt(0, field.getProgress(0.0));
      stage.seek(tMid);
      const pJump = field.getProgress(tMid);
      const jumpStates = probeIndices.map((idx) => field.evaluateParticleAt(idx, pJump));

      expect(pJump).toBe(pSeq);

      let sumSqErr = 0;
      for (let i = 0; i < probeIndices.length; i++) {
        const a = seqStates[i];
        const b = jumpStates[i];
        expect(b.x).toBe(a.x);
        expect(b.y).toBe(a.y);
        expect(b.z).toBe(a.z);
        expect(b.vx).toBe(a.vx);
        expect(b.vy).toBe(a.vy);
        expect(b.vz).toBe(a.vz);
        sumSqErr += (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.z - a.z) ** 2;
      }
      const rmse = Math.sqrt(sumSqErr / (probeIndices.length * 3));
      expect(rmse).toBe(0);
    }
  });

  it('locks exact boundaries at p=0 and p=1 under nested rotated/translated Group3Ds', () => {
    const stage = new Stage({ width: 1920, height: 1080, fps: 60 });

    const groupA = new Group3D({
      id: 'group-a',
      x: -220,
      y: 85,
      z: 140,
      rotX: 15,
      rotY: -28,
      rotZ: 12,
      scale: 1.15,
    });
    const src = new Node3D({
      id: 'nested-src',
      width: 300,
      height: 180,
      x: 40,
      y: -25,
      z: 30,
      rotY: 18,
    });
    groupA.add(src);

    const groupB = new Group3D({
      id: 'group-b',
      x: 310,
      y: -110,
      z: -90,
      rotX: -22,
      rotY: 34,
      rotZ: -9,
      scale: 0.9,
    });
    const dst = new Node3D({
      id: 'nested-dst',
      width: 360,
      height: 220,
      x: -35,
      y: 50,
      z: 45,
      rotZ: 24,
    });
    groupB.add(dst);

    stage.add(groupA, groupB);

    const styles: MorphStyle[] = ['vortex', 'shatter', 'swirl', 'pixelDust'];
    const seed = 2026;
    const count = 1_200;

    for (const style of styles) {
      const field = new ParticleMorphField(src, dst, {
        particles: count,
        startTime: 0.25,
        endTime: 1.75,
        style,
        seed,
      });

      const srcSamples = sampleNodeParticles(src, count, 0.25, seed);
      const dstSamples = sampleNodeParticles(dst, count, 1.75, (seed ^ 0x9e3779b9) >>> 0);
      const srcWorld = src.getWorldMatrix(0.25);
      const dstWorld = dst.getWorldMatrix(1.75);

      for (const idx of [0, 31, 412, 999, count - 1]) {
        const sb = idx * GPU_PARTICLE_TARGET_FLOATS;
        const expectedStart = mat4TransformPoint(srcWorld, srcSamples[sb], srcSamples[sb + 1], 0);
        const expectedEnd = mat4TransformPoint(dstWorld, dstSamples[sb], dstSamples[sb + 1], 0);

        const atStart = field.evaluateParticleAt(idx, 0, srcWorld, dstWorld);
        expect(atStart.x).toBeCloseTo(expectedStart[0], 5);
        expect(atStart.y).toBeCloseTo(expectedStart[1], 5);
        expect(atStart.z).toBeCloseTo(expectedStart[2], 5);
        expect(atStart.vx).toBe(0);
        expect(atStart.vy).toBe(0);
        expect(atStart.vz).toBe(0);

        const atEnd = field.evaluateParticleAt(idx, 1, srcWorld, dstWorld);
        expect(atEnd.x).toBeCloseTo(expectedEnd[0], 5);
        expect(atEnd.y).toBeCloseTo(expectedEnd[1], 5);
        expect(atEnd.z).toBeCloseTo(expectedEnd[2], 5);
        expect(atEnd.vx).toBe(0);
        expect(atEnd.vy).toBe(0);
        expect(atEnd.vz).toBe(0);
      }
    }
  });

  it('clamps particle count to [1_000, 150_000] and packs finite 64-byte GPU instance buffers', () => {
    const a = new Node3D({ width: 320, height: 200 });
    const b = new Node3D({ width: 320, height: 200, x: 200 });

    const defaultField = new ParticleMorphField(a, b);
    expect(defaultField.count).toBe(PARTICLE_MORPH_DEFAULT_COUNT);

    const lowField = new ParticleMorphField(a, b, { particles: 12 });
    expect(lowField.count).toBe(PARTICLE_MORPH_MIN_COUNT);

    const highField = new ParticleMorphField(a, b, { particles: 999_999 });
    expect(highField.count).toBe(PARTICLE_MORPH_MAX_COUNT);

    const field = new ParticleMorphField(a, b, {
      particles: 2_500,
      palette: ['#38BDF8', '#F472B6', '#FACC15'],
      interactive: { enabled: true, mode: 'vortex', radius: 180, strength: 160 },
    });

    const gpuBuf = field.buildGpuInstanceBuffer(0.5);
    expect(gpuBuf).toBeInstanceOf(Float32Array);
    expect(gpuBuf.length).toBe(2_500 * PARTICLE_MORPH_INSTANCE_FLOATS);
    expect(gpuBuf.byteLength).toBe(2_500 * 64);

    // Cached on subsequent calls
    expect(field.buildGpuInstanceBuffer(0.8)).toBe(gpuBuf);

    for (let i = 0; i < gpuBuf.length; i++) {
      expect(Number.isFinite(gpuBuf[i])).toBe(true);
    }

    // Uniform packing strictly disables interactive pointer force when deterministic = true
    field.setPointer(120, -40, true);
    field.deterministic = true;
    const detUniforms = field.buildGpuUniformData(mat4Identity(), 0.5, 1920, 1080);
    expect(detUniforms.length).toBe(PARTICLE_MORPH_UNIFORM_FLOATS);
    expect(detUniforms[27]).toBe(0); // pointerStrength forced to 0
    expect(detUniforms[29]).toBe(1); // deterministic flag = 1

    field.deterministic = false;
    const liveUniforms = field.buildGpuUniformData(mat4Identity(), 0.5, 1920, 1080);
    expect(liveUniforms[27]).toBe(160);
    expect(liveUniforms[29]).toBe(0);
  });

  it('passes static WGSL lint checks (valid entry points, zero inverted smoothstep)', () => {
    expect(PARTICLE_MORPH_WGSL).toContain('@vertex');
    expect(PARTICLE_MORPH_WGSL).toContain('fn vs_morph(');
    expect(PARTICLE_MORPH_WGSL).toContain('@fragment');
    expect(PARTICLE_MORPH_WGSL).toContain('fn fs_morph(');

    // Verify every literal numeric smoothstep(edge0, edge1, ...) has edge0 < edge1
    const smoothstepNumericRe =
      /smoothstep\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,/g;
    let match: RegExpExecArray | null;
    let literalCount = 0;
    while ((match = smoothstepNumericRe.exec(PARTICLE_MORPH_WGSL)) !== null) {
      literalCount++;
      const edge0 = Number(match[1]);
      const edge1 = Number(match[2]);
      expect(edge0).toBeLessThan(edge1);
    }
    expect(literalCount).toBeGreaterThan(0);

    // Ensure no inverted smoothstep(aa, -aa, ...) pattern exists
    expect(PARTICLE_MORPH_WGSL).not.toMatch(/smoothstep\(\s*aa\s*,\s*-aa/);
  });

  it('generates unique default ids for repeated morphs, keeps target hidden before startTime, and honors worldOpacity', () => {
    const stage = new Stage({ duration: 4 });
    const a = new Node3D({ id: 'card-a', width: 240, height: 140 });
    const b = new Node3D({ id: 'card-b', width: 240, height: 140, x: 200 }); // default opacity=1
    stage.add(a, b);

    const f1 = new ParticleMorphField(a, b, { particles: 1000 });
    const f2 = new ParticleMorphField(a, b, { particles: 1000 });
    expect(f1.id).not.toBe(f2.id);

    stage.act(({ chain, wait }) => {
      chain(wait(1.0), a.morphTo(b, { duration: 1.0, particles: 1000 }));
    });

    // Before startTime (t=0.5), target must stay hidden (0) with no 1->0 pop at t=1.0
    expect(b.opacity.at(0.5)).toBeCloseTo(0, 5);
    expect(b.opacity.at(1.0)).toBeCloseTo(0, 5);
    expect(b.opacity.at(2.0)).toBeCloseTo(1, 5);

    // worldOpacity override scales uniform particleAlpha
    f1.setWindow(0, 1);
    const fullU = f1.buildGpuUniformData(mat4Identity(), 0.5, 1280, 720, 1, 1.0);
    const halfU = f1.buildGpuUniformData(mat4Identity(), 0.5, 1280, 720, 1, 0.5);
    expect(halfU[17]).toBeCloseTo(fullU[17] * 0.5, 5);
  });
});
