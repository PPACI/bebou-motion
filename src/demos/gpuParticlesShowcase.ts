import type { MotionScene } from '../types.js';

/**
 * Built-in WebGPU Compute Particles Showcase (9.5s @ 60fps).
 *
 * Act I  (0.0..3.0s): Shards Vortex — 100k curl-noise velocity sparks + hollow wireframe shards
 *                     orbiting a dark central repeller void.
 * Act II (3.0..6.2s): Kinetic Particle Typography — spring-damper morph into `BEBOU MOTION`.
 * Act III(6.2..9.5s): Shatter Shockwave -> Figure-8 Aurora + Manhwa Shader Fusion & 3D tilt.
 */
export function createGpuParticlesShowcaseScene(
  trailerAssets?: Record<string, string>
): MotionScene {
  return {
    id: 'gpu-particles',
    title: 'WebGPU Compute Particles — Shards & Morph',
    description:
      '100,000 WebGPU compute particles: curl-noise shards vortex, kinetic particle typography, figure-8 shatter fusion, and live cursor physics.',
    width: 1280,
    height: 720,
    fps: 60,
    duration: 9.5,
    background: '#05060A',
    shutterAngle: 180,
    shader: {
      preset: 'studio',
      bloom: 0.44,
      vignette: 0.22,
      clarity: 0.22,
    },
    shaderCues: [
      {
        start: 0.0,
        preset: 'studio',
        bloom: 0.44,
        vignette: 0.22,
        clarity: 0.22,
        label: 'Shards Vortex',
      },
      {
        start: 3.0,
        fade: 0.35,
        preset: 'anamorphic',
        bloom: 0.46,
        dof: 0.14,
        chromatic: 0.22,
        vignette: 0.18,
        label: 'Kinetic Typography',
      },
      {
        start: 6.2,
        fade: 0.35,
        preset: 'manhwa',
        animeInk: 0.28,
        animeBands: 0,
        animeHalation: 0.72,
        bloom: 0.5,
        chromatic: 0.32,
        vignette: 0.2,
        label: 'Shader Fusion',
      },
    ],
    assets: trailerAssets ? { ...trailerAssets } : undefined,
    camera: [
      { t: 0.0, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0 },
      { t: 2.9, x: 640, y: 360, zoom: 1.03, tiltX: 0, tiltY: 0, easing: 'easeInOutCubic' },
      { t: 3.6, x: 640, y: 360, zoom: 1.0, tiltX: 1.5, tiltY: -2.5, easing: 'springGentle' },
      { t: 6.1, x: 640, y: 360, zoom: 1.0, tiltX: 1.5, tiltY: 2.5, easing: 'easeInOutCubic' },
      { t: 7.4, x: 640, y: 360, zoom: 1.06, tiltX: -3.5, tiltY: 5.5, easing: 'springGentle' },
      { t: 9.5, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, easing: 'easeInOutCubic' },
    ],
    layers: [
      {
        id: 'shards-sim',
        type: 'gpuParticles',
        preset: 'shards',
        count: 100000,
        shape: 'spark',
        shardRatio: 0.012,
        shardShapes: ['tri', 'square', 'diamond', 'ring'],
        size: 1.65,
        shardSize: 8.2,
        stretch: 2.8,
        shardStroke: 0.14,
        colorMode: 'palette',
        blend: 'additive',
        exposure: 1.2,
        springStiffness: 40,
        springDamping: 0.84,
        seed: 1337,
        interactive: {
          enabled: true,
          mode: 'vortex',
          radius: 190,
          strength: 2200,
          dragBoost: 2.2,
        },
        targets: [
          {
            at: 0.0,
            kind: 'vortex',
            radius: 220,
            innerRadius: 105,
            palette: ['#FF7A18', '#FF2E63', '#FFD166', '#FFF4D2'],
            shardPalette: ['#38BDF8', '#34D399', '#F472B6', '#FACC15'],
          },
          {
            at: 3.0,
            kind: 'text',
            text: 'BEBOU MOTION',
            fontSize: 116,
            fontWeight: 800,
            letterSpacing: 6,
            edgeWeight: 2.2,
            transition: 'morph',
            transitionDuration: 0.95,
            hold: 2.1,
            palette: ['#38BDF8', '#818CF8', '#F8FAFC'],
            shardPalette: ['#FFD23F', '#F472B6'],
          },
          {
            at: 6.2,
            kind: 'figure8',
            radius: 190,
            lobeSpread: 1.45,
            transition: 'shatter',
            burstImpulse: 740,
            transitionDuration: 1.0,
            palette: ['#10B981', '#06B6D4', '#EC4899', '#FEF08A'],
            shardPalette: ['#FACC15', '#38BDF8', '#F472B6'],
          },
        ],
      },
      {
        id: 'particles-hud',
        type: 'text',
        fixed: true,
        x: 32,
        y: 682,
        text: '100,000 WEBGPU COMPUTE PARTICLES · MOVE CURSOR TO DISTURB',
        fontSize: 12,
        fontWeight: 600,
        fontFamily: 'mono',
        letterSpacing: 1.6,
        color: 'rgba(248, 250, 252, 0.64)',
        align: 'left',
        baseline: 'middle',
      },
    ],
  };
}
