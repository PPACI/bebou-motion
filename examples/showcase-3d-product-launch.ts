import {
  CodeStream,
  Cursor3D,
  Group3D,
  Node3D,
  spatialGlassLook,
  spring,
  Stage,
  Terminal3D,
  Window3D,
} from '../src/index.js';

/**
 * Flagship Showcase: Spatial Cinema Glass 3D IDE Product Launch (10s)
 *
 * `Window3D` + `CodeStream` diff popping +110px in +Z + `Terminal3D` + `Cursor3D`
 * clicking `Deploy`, shattering via 120k GPU `morphTo(..., { style: 'shatter' })`
 * into the final product lockup.
 */
export default function showcase3dProductLaunch(stage: Stage) {
  stage.background.setInitial('#0B0F1A');
  const look = spatialGlassLook({
    bloomIntensity: 0.58,
    bloomThreshold: 0.9,
    edgeChromatic: 0.16,
    anamorphicStreak: 0.28,
    rimSpecular: 0.7,
  });
  stage.look = look;

  const rig = new Group3D({ id: 'ide-launch-rig' });

  const ideWindow = new Window3D({
    id: 'ide-window',
    title: 'pipeline.ts — bebou-motion',
    chrome: 'macos',
    theme: 'dark',
    width: 960,
    height: 580,
    z: 0,
    glass: { ior: 1.14, roughness: 0.28, rimSpecular: 0.72 },
  });

  const codeDiff = new CodeStream({
    id: 'code-diff',
    code: [
      '@@ -18,4 +18,5 @@ export function renderFrame(stage: Stage) {',
      '-  const renderer = createCanvasFallback(stage);',
      '+  const renderer = createWebGPUStage3D(stage, {',
      '+    hdr: true, particles: 120_000, fps: 120,',
      '+  });',
      '   return renderer.commit();',
      '}',
    ].join('\n'),
    language: 'diff',
    theme: 'dark',
    width: 860,
    height: 290,
    x: 0,
    y: 52,
    z: 4,
    focusLines: [3, 4, 5],
    progress: 0,
  });

  const terminal = new Terminal3D({
    id: 'deploy-terminal',
    lines: [
      { text: 'npm run ci', kind: 'cmd' },
      { text: 'tsc --noEmit · 0 errors', kind: 'dim' },
      { text: 'vitest run · 194 passed (1.2s)', kind: 'ok' },
      { text: 'Ready to ship · 120 fps WebGPU bundle (48 kB)', kind: 'ok' },
    ],
    theme: 'dark',
    width: 560,
    height: 168,
    x: -145,
    y: -178,
    z: 18,
    progress: 0,
  });

  const deployBtn = new Node3D({
    id: 'deploy-button',
    x: 295,
    y: -178,
    z: 24,
    width: 210,
    height: 58,
    bloomBoost: 0.45,
    castShadow: true,
  });
  deployBtn.getDirtyHash = () => 'deploy-btn-v1';
  deployBtn.renderSurface = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = 14;
    ctx.fillStyle = '#FFD23F';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(w - r, 0);
    ctx.arcTo(w, 0, w, r, r);
    ctx.lineTo(w, h - r);
    ctx.arcTo(w, h, w - r, h, r);
    ctx.lineTo(r, h);
    ctx.arcTo(0, h, 0, h - r, r);
    ctx.lineTo(0, r);
    ctx.arcTo(0, 0, r, 0, r);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#18181B';
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Deploy v2.0', w * 0.5, h * 0.5 + 1);
  };

  ideWindow.add(codeDiff, terminal, deployBtn);

  const cursor = new Cursor3D({
    id: 'launch-cursor',
    x: -360,
    y: 220,
    z: 150,
    rippleColor: '#FFD23F',
  });

  // Final product lockup assembled from 120k shattered particles
  const lockup = new Node3D({
    id: 'product-lockup',
    x: 0,
    y: 0,
    z: 40,
    width: 820,
    height: 280,
    opacity: 0,
    bloomBoost: 0.72,
    castShadow: false,
  });
  lockup.getDirtyHash = () => 'product-lockup-v1';
  lockup.renderSurface = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 84px -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BEBOU MOTION', w * 0.5, h * 0.42);

    ctx.fillStyle = '#FFD23F';
    ctx.font = '600 26px ui-monospace, "SF Mono", Menlo, monospace';
    ctx.fillText('WEBGPU · 120 FPS · 120K PARTICLES', w * 0.5, h * 0.74);
  };

  rig.add(ideWindow, cursor, lockup);
  stage.add(rig);

  stage.camera.position.setInitial([-220, 90, 980]);
  stage.camera.target.setInitial([0, 0, 0]);

  stage.act(({ at, all, chain }) => {
    chain(
      // Act 1 (0.0s - 2.2s): Hero 3D arrival + code diff streams in
      all(
        stage.camera.flyTo(
          { x: -110, y: 36, z: 820, lookAt: ideWindow },
          { duration: 1.5, ease: spring.snappy }
        ),
        ideWindow.rotY.fromTo(-18, -8, { duration: 1.5, ease: 'easeOutCubic' }),
        codeDiff.stream({ duration: 1.6 })
      ),
      // Act 2 (2.2s - 4.0s): Code diff pops +110px in +Z while terminal runs CI
      all(
        ideWindow.popOut(codeDiff, { z: 110, scale: 1.04, duration: 0.65 }),
        terminal.run({ duration: 1.4 }),
        stage.camera.flyTo(
          { x: 140, y: -18, z: 760, lookAt: codeDiff },
          { duration: 1.4, ease: 'easeInOutCubic' }
        )
      ),
      // Act 3 (4.0s - 5.4s): Diff settles back + Cursor3D glides and clicks Deploy
      all(
        ideWindow.popIn(codeDiff, { duration: 0.45 }),
        cursor.click(deployBtn, { duration: 0.75, targetDipScale: 0.92 })
      ),
      // Act 4 (5.4s - 7.4s): 120k GPU particle shatter morph into final lockup
      all(
        cursor.opacity.to(0, { duration: 0.25 }),
        ideWindow.morphTo(lockup, {
          particles: 120_000,
          duration: 1.9,
          style: 'shatter',
          shape: 'spark',
          palette: ['#FFD23F', '#38BDF8', '#A855F7', '#F8FAFC'],
        }),
        stage.camera.flyTo(
          { x: 0, y: 0, z: 780, lookAt: lockup },
          { duration: 2.0, ease: 'easeInOutCubic' }
        )
      )
    );

    // Act 5 (7.4s - 10.0s): Clean hero lockup hold & gentle drift
    at(
      7.4,
      stage.camera.flyTo(
        { x: 0, y: 12, z: 720, lookAt: lockup },
        { duration: 2.6, ease: 'easeOutCubic' }
      )
    );
  });

  return { rig, ideWindow, codeDiff, terminal, deployBtn, cursor, lockup, look };
}
