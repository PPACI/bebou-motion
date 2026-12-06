---
name: bebou-motion
description: Author, inspect, preview, and render high-performance 60/120fps 3D TypeScript + WebGPU motion graphics and live interactive web embeds using bebou-motion v2 (reactive Stage/Prop<T>/act() scene graph, beat-synced composable blocks, raymarched 3D LiquidGlass3D, Living UI 3D nodes, 5 stylized WebGPU Looks, and WebCodecs MP4 export).
---

# Bebou Motion v2 — Coding-Agent Workflow

Use `bebou-motion` v2 whenever you need a product launch reel, changelog demo, technical explainer, animated UI showcase, or a `0 KB` `<video>` replacement interactive hero.

- **Zero React scaffold, zero FFmpeg, zero `<video>` tags** — author 30–50 lines of clean TypeScript (`export default function scene(stage: Stage)`), inspect a sub-second WebGPU contact sheet PNG, and export hardware H.264 MP4 or mount live at 120 Hz via `mountBebouStage`.
- Full API reference: [`references/api.md`](./references/api.md).

## Fast Agent Iteration Loop

1. **Optional — Analyze a reference video** (extracts scene cuts, suggested act boundaries, and a timestamped contact sheet):
   ```bash
   npx bebou-motion extract-ref reference.mp4 --frames 12 --out ref-sheet.png --json ref-cuts.json
   ```
2. **Author a 30–50 line TypeScript scene** (`scene.ts`) exporting `export default function (stage: Stage) { ... }`.
3. **Inspect visually before rendering** (mandatory — generates a timestamped WebGPU contact sheet PNG in `<400ms` after Chrome warm-up):
   ```bash
   npx bebou-motion inspect scene.ts --frames 9 --cols 3 --out sheet.png
   ```
   Open `sheet.png` and verify typography readability, framing, depth-of-field focus, contrast, and zero clipping/overlap. Iterate on `scene.ts` and re-run `inspect` until every tile is clean.
4. **Live 120 Hz hot-swap preview** (optional interactive tuning):
   ```bash
   npx bebou-motion preview scene.ts --port 4410
   ```
5. **Export final hardware H.264 MP4** (720p, 1080p, or 4K, optional time slice and external `.mp3`/`.wav` soundtrack):
   ```bash
   npx bebou-motion render scene.ts --resolution 4k --fps 60 --from 0 --to 10 --soundtrack track.mp3 --out launch-4k.mp4
   ```

## Human Reading-Speed Pacing (WPM Rule) & Motion Taste

Never flash text faster than a human can read it:

- **Target ~180–200 WPM** (~0.32 s per word) plus **0.6 s** of visual settle time after the reveal animation finishes.
- Formula: `holdSeconds >= Math.max(1.2, wordCount * 0.32 + 0.6)`.
- Headlines (3–6 words): hold **1.8–2.5 s** fully readable before cutting (except deliberate beat-locked kinetic flash counts like `3 / 2 / 1` via `kineticSequence`).
- UI cards / code blocks (10–20 words): hold **3.5–5.0 s** and spotlight the active area with `CodeStream.focusLines`, `Cursor3D`, or `stage.camera.flyTo`.
- **Volumetric 3D & transition taste rule**: prefer `LiquidGlass3D` (true raymarched volumetric 3D slabs with real depth, beveled edges, and live Snell chromatic refraction) over flat tilted quads for hero 3D objects, and use hard beat-locked cuts (`stage.beats(bpm)`) or continuous 3D physical transforms (`LiquidGlass3D.flipTo()`, `LetterPortal.dive()`, `Camera3D.flyTo()`) instead of PowerPoint-style particle dissolves.
- **Mandatory visual QA**: always run `bebou-motion inspect <scene.ts> --frames 9 --out sheet.png` and visually inspect the generated PNG before running `bebou-motion render`.

---

## Pattern 1: Raw `.mp4` Screen Capture → 3D Spatial Glass Launch Video

Wrap a raw screen recording in a `Window3D` + `VideoPlate`, guide attention with `Cursor3D`, orbit with `Camera3D.orbitAround`, and cut cleanly on beat into a raymarched `LiquidGlass3D` outro slab.

```ts
import {
  Cursor3D,
  Group3D,
  LiquidGlass3D,
  Stage,
  VideoPlate,
  Window3D,
  spatialGlassLook,
  spring,
  type VideoPlateSource,
} from 'bebou-motion';

export default function productLaunch(stage: Stage, clipSource?: VideoPlateSource) {
  const beat = stage.beats(120);
  stage.background.setInitial('#F5F5F7');
  stage.look = spatialGlassLook({
    bloomIntensity: 0.32,
    edgeChromatic: 0.14,
    rimSpecular: 0.6,
  });

  const rig = new Group3D({ id: 'hero-rig', z: 0 });
  const win = new Window3D({
    id: 'app-window',
    title: 'bebou.app — Live Demo',
    chrome: 'macos',
    theme: 'light',
    width: 960,
    height: 600,
  });

  if (clipSource) {
    const plate = new VideoPlate({
      id: 'screen-capture',
      source: clipSource,
      width: 928,
      height: 528,
      y: -18,
      z: 6,
      radius: 12,
    });
    win.add(plate);
  }

  const cursor = new Cursor3D({ id: 'cursor', x: -320, y: -160, z: 40, rippleColor: '#D3336A' });
  const outro = new LiquidGlass3D({
    id: 'outro-slab',
    material: 'obsidianGlass',
    kicker: 'BEBOU MOTION V2',
    title: 'Ship 3D motion in 40 lines.',
    subtitle: 'Raymarched 3D Liquid Glass · 120 Hz WebGPU',
    pills: ['0 KB <video>', '4K60 MP4', 'MIT'],
    accent: '#FFD23F',
    width: 880,
    height: 380,
    depth: 68,
    bevel: 20,
    rotY: -18,
    rotX: 8,
    opacity: 0,
  });

  rig.add(win, cursor);
  stage.add(rig, outro);

  stage.act(({ chain, all }) => {
    chain(
      all(
        stage.camera.flyTo({ x: -120, y: 40, z: 980, lookAt: win }, { ease: spring.snappy }),
        win.rotY.fromTo(-18, -6, { duration: beat.dur(2), ease: spring.gentle }),
      ),
      cursor.click(win, { offsetX: 140, offsetY: 60, duration: beat.dur(1.5) }),
      stage.camera.orbitAround(win, { yaw: 24, pitch: 8, distance: 860, duration: beat.dur(4), ease: 'easeInOutCubic' }),
      all(
        win.opacity.to(0, { duration: 0 }),
        cursor.opacity.to(0, { duration: 0 }),
        outro.reveal({ duration: beat.dur(2), fromZ: -100, fromRotY: -26, fromRotX: 10 }),
        outro.rotY.to(12, { duration: beat.dur(4), ease: 'easeInOutCubic' }),
        stage.camera.flyTo({ x: 0, y: 0, z: 900, lookAt: outro }, { duration: beat.dur(3), ease: spring.gentle }),
      ),
    );
  });

  return { rig, win, cursor, outro };
}
```

---

## Pattern 2: Beat-Synced Keynote Reel with `stage.beats(bpm)`, Composable Blocks & `LiquidGlass3D.flipTo()`

Combine `stage.beats(128)`, `KineticWord` + `kineticSequence`, `LetterPortal.dive()`, `SpecScrollWall`, `EdgeGlowFrame`, and a continuous 3D physical `LiquidGlass3D.flipTo()` (or start in `ditherLook` with a `stylize: false` badge and peel `look.mix` `1 → 0`).

```ts
import {
  EdgeGlowFrame,
  KineticWord,
  kineticSequence,
  LetterPortal,
  LiquidGlass3D,
  SpecScrollWall,
  spatialGlassLook,
  spring,
  Stage,
} from 'bebou-motion';

export default function keynoteReel(stage: Stage) {
  const beat = stage.beats(128);
  stage.background.setInitial('#09090B');
  stage.look = spatialGlassLook({ bloomIntensity: 0.42, edgeChromatic: 0.08, rimSpecular: 0 });

  const glow = new EdgeGlowFrame({ thickness: 56, opacity: 1 });
  const refractBg = new KineticWord({ text: '120 HZ', gradient: ['#FFD23F', '#F97316', '#EC4899'], fontSize: 300, y: 48, z: -160, opacity: 0 });
  const prism = new LiquidGlass3D({
    material: 'liquidGlass',
    kicker: 'BEBOU MOTION V2',
    title: 'WebGPU',
    subtitle: '3D RAYMARCHED LIQUID GLASS',
    accent: '#F97316',
    width: 540,
    height: 540,
    depth: 96,
    bevel: 26,
    ior: 1.54,
    dispersion: 0.52,
    frost: 0.3,
    z: 40,
    opacity: 0,
  });
  const portal = new LetterPortal({ word: 'Motion', focusIndex: 4, theme: 'light', fontSize: 280 });
  const specs = new SpecScrollWall({
    lines: ['4x4 WebGPU 3D camera', 'Raymarched 3D Liquid Glass', 'Live Snell chromatic refraction', '4K60 WebCodecs MP4'],
    highlightIndex: 1,
    fontSize: 66,
    opacity: 0,
  });

  const flash = kineticSequence(stage, beat, [
    { text: "Don't blink.", beats: 0.75, theme: 'dark' },
    { text: 'Zero React.', beats: 0.9, theme: 'light' },
    { text: 'Pure WebGPU.', beats: 1.0, theme: 'dark', accentIcon: 'bolt', gradient: ['#FFD23F', '#F97316', '#EC4899'] },
  ], { startBeat: 0, punchScale: 1.1 });

  stage.add(refractBg, glow, prism, portal, specs);

  stage.act(({ all }) => [
    flash,
    beat.on(3.0, portal.dive(stage, { duration: beat.dur(2.0), holdRatio: 0.16, nextBg: '#09090B' })),
    beat.on(5.2, specs.scroll({ duration: beat.dur(3.0), ease: 'easeInOutCubic' })),
    beat.on(8.5, all(
      glow.ignite({ duration: beat.dur(0.75) }),
      refractBg.opacity.to(0.6, { duration: 0.2 }),
      prism.reveal({ duration: beat.dur(1.2), fromRotY: -28, fromRotX: 14, fromZ: -80 }),
      prism.rotY.fromTo(-24, 20, { duration: beat.dur(3.5), ease: 'easeInOutCubic' }),
    )),
    beat.on(12.2, all(
      // Physically reshape & 360° flip the exact same volumetric slab into the closing CTA card
      prism.flipTo({
        width: 1020, height: 420, depth: 56, rotY: 6, rotX: 3, turns: 1,
        kicker: 'OPEN SOURCE · TYPESCRIPT', title: 'motion.bebou.app',
        subtitle: 'Runs live at 120 Hz WebGPU. Exports MP4 in seconds.',
        pills: ['3D Liquid Glass', '0 KB <video>', 'MIT'], accent: '#FFD23F',
      }, { duration: beat.dur(3.0), ease: spring.gentle }),
      stage.camera.flyTo({ x: 0, y: 0, z: 980, lookAt: prism }, { duration: beat.dur(2.8), ease: spring.gentle }),
    )),
  ]);

  return { glow, refractBg, prism, portal, specs };
}
```

---

## Pattern 3: Interactive `0 KB` `<video>` Replacement Landing-Page Hero (`mountBebouStage`)

Replace multi-megabyte hero `<video>` loops with a live 120 Hz WebGPU `<canvas>` driven by `stage.pointer`, `stage.scroll`, and `stage.onFrame`. Automatically pauses at 0% GPU when scrolled off-screen via `IntersectionObserver`.

```ts
import {
  Group3D,
  HtmlSurface,
  Stage,
  mountBebouStage,
  spatialGlassLook,
  spring,
} from 'bebou-motion';

export function interactiveHero(stage: Stage) {
  stage.background.setInitial('#F5F5F7');
  stage.look = spatialGlassLook({ bloomIntensity: 0.25, rimSpecular: 0.55 });

  const rig = new Group3D({ id: 'hero-rig' });
  const card = new HtmlSurface({
    id: 'hero-card',
    width: 720,
    height: 420,
    html: `<div class="hero"><span>0 KB VIDEO</span><h2>Interactive 3D at 120 Hz.</h2><p>Move your pointer or scroll.</p></div>`,
    css: `.hero{width:100%;height:100%;background:#18181B;color:#FFF;border-radius:24px;padding:44px;display:flex;flex-direction:column;justify-content:center;gap:12px;font-family:-apple-system,Inter,sans-serif}span{font:700 12px ui-monospace,monospace;color:#FFD23F;letter-spacing:.08em}h2{margin:0;font-size:46px;letter-spacing:-.03em}p{margin:0;font-size:18px;color:#A1A1AA}`,
  });

  rig.add(card);
  stage.add(rig);

  // Live pointer tilt + scroll depth parallax (zero React re-renders)
  stage.onFrame(() => {
    const px = (stage.pointer.x.value - 0.5) * 2;
    const py = (stage.pointer.y.value - 0.5) * 2;
    const scroll01 = stage.scroll.value;

    rig.rotY.springTo(px * 14, spring.snappy);
    rig.rotX.springTo(-py * 10, spring.snappy);
    rig.z.springTo(scroll01 * 140 - 40, spring.gentle);
  });

  return { rig, card };
}

// Mount into any DOM container (or <BebouStage scene={interactiveHero} /> in React)
export async function mountHero(container: HTMLElement) {
  return mountBebouStage(container, interactiveHero, {
    width: 1280,
    height: 720,
    fps: 120,
    autoplay: true,
    loop: true,
    interactive: true,
    pauseWhenHidden: true,
  });
}
```
