import {
  CommandPalette3D,
  MetricCounter,
  ProductCard3D,
  spatialGlassLook,
  spring,
  Stage,
} from '../src/index.js';

/**
 * 48-line Linear / Raycast Spatial Command Keynote Showcase (8s, 120 BPM)
 * Pairs `CommandPalette3D` (`⌘K` spotlight) + rolling `MetricCounter` + 3D `Camera3D` depth sweep.
 */
export default function showcaseLinearCommand(stage: Stage) {
  const beat = stage.beats(120);
  stage.background.setInitial('#F5F5F7');
  stage.look = spatialGlassLook({ bloomIntensity: 0.34, edgeChromatic: 0.12, rimSpecular: 0.72 });

  const palette = new CommandPalette3D({
    id: 'cmd-k',
    query: 'export webgpu 4k',
    theme: 'dark',
    items: [
      { label: 'Render 4K 60fps MP4 (WebCodecs)', shortcut: '⌘↵', category: 'Export' },
      { label: 'Mount 0 KB Live <BebouStage />', shortcut: '⌘E', category: 'Embed' },
      { label: 'Inspect Contact Sheet (<300 ms)', shortcut: '⌘I', category: 'Agent' },
      { label: 'Apply 1-bit Bayer Dither Look', shortcut: '⌘D', category: 'Shader' },
    ],
    z: 20,
  });

  const metric = new MetricCounter({
    id: 'bundle-metric',
    kicker: 'HERO EMBED FOOTPRINT',
    from: 18.4,
    to: 0.0,
    decimals: 1,
    suffix: ' MB',
    compareFrom: '18.4 MB MP4',
    label: 'Live 120 Hz WebGPU canvas replaces static hero videos',
    theme: 'dark',
    x: 0,
    y: 0,
    z: 60,
    opacity: 0,
  });

  const badge = new ProductCard3D({
    id: 'ship-badge',
    variant: 'bento',
    theme: 'dark',
    kicker: '48 LINES OF TYPESCRIPT',
    title: 'bebou-motion',
    subtitle: 'CommandPalette3D · MetricCounter · Live WebGPU',
    pills: ['120 Hz', 'Zero FFmpeg', 'MIT'],
    z: 40,
    opacity: 0,
  });

  stage.add(palette, metric, badge);
  stage.camera.position.setInitial([-180, 70, 960]);

  stage.act(({ all }) => [
    beat.on(0, all(
      stage.camera.flyTo({ x: -70, y: 24, z: 860, lookAt: palette }, { duration: beat.dur(3), ease: spring.gentle }),
      palette.typeQuery({ duration: beat.dur(3.5) }),
    )),
    beat.on(4, palette.select(1, { duration: 0.25 })),
    beat.on(5.5, palette.select(0, { duration: 0.25 })),
    beat.on(7, all(
      palette.opacity.to(0, { duration: 0.25 }),
      metric.opacity.to(1, { duration: 0.25 }),
      metric.count({ duration: beat.dur(3), ease: 'easeOutExpo' }),
      stage.camera.orbitAround(metric, { yaw: 14, pitch: 4, distance: 820, duration: beat.dur(3.5), ease: spring.gentle }),
    )),
    beat.on(11, all(
      metric.morphTo(badge, { particles: 100_000, duration: beat.dur(3.5), style: 'vortex', shape: 'spark', palette: ['#FFD23F', '#38BDF8', '#FFFFFF'] }),
      stage.camera.flyTo({ x: 0, y: 0, z: 900, lookAt: badge }, { duration: beat.dur(4), ease: spring.gentle }),
    )),
    beat.on(16, badge.scale.to(1, { duration: 0.01 })),
  ]);
}
