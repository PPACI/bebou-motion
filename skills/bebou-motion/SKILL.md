---
name: bebou-motion
description: Author, inspect, preview, and render high-performance 60/120fps 3D TypeScript + WebGPU motion graphics and live interactive web embeds using bebou-motion v2 (reactive Stage/Prop<T>/act() scene graph, Living UI 3D nodes, 5 stylized WebGPU Looks, 150k GPU particle morphs, and WebCodecs MP4 export).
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

## Human Reading-Speed Pacing (WPM Rule)

Never flash text faster than a human can read it:

- **Target ~180–200 WPM** (~0.32 s per word) plus **0.6 s** of visual settle time after the reveal animation finishes.
- Formula: `holdSeconds >= Math.max(1.2, wordCount * 0.32 + 0.6)`.
- Headlines (3–6 words): hold **1.8–2.5 s** fully readable before cutting or morphing.
- UI cards / code blocks (10–20 words): hold **3.5–5.0 s** and spotlight the active area with `CodeStream.focusLines`, `Cursor3D`, or `stage.camera.flyTo`.
- **Mandatory visual QA**: always run `bebou-motion inspect <scene.ts> --frames 9 --out sheet.png` and visually inspect the generated PNG before running `bebou-motion render`.

---

## Pattern 1: Raw `.mp4` Screen Capture → 3D Spatial Glass Launch Video

Wrap a raw screen recording in a `Window3D` + `VideoPlate`, guide attention with `Cursor3D`, orbit with `Camera3D.orbitAround`, and dissolve into an outro card with `node.morphTo`.

```ts
import {
  Cursor3D,
  Group3D,
  HtmlSurface,
  Stage,
  VideoPlate,
  Window3D,
  spatialGlassLook,
  spring,
  type VideoPlateSource,
} from 'bebou-motion';

export default function productLaunch(stage: Stage, clipSource?: VideoPlateSource) {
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
  const outro = new HtmlSurface({
    id: 'outro-card',
    width: 720,
    height: 360,
    opacity: 0,
    html: `<div class="card"><div class="tag">BEBOU MOTION v2</div><h1>Ship 3D motion in 40 lines.</h1></div>`,
    css: `.card{width:100%;height:100%;background:#18181B;color:#FFF;border-radius:24px;padding:48px;display:flex;flex-direction:column;justify-content:center;gap:14px;font-family:-apple-system,Inter,sans-serif}.tag{font:700 13px ui-monospace,monospace;color:#FFD23F;letter-spacing:.08em}h1{margin:0;font-size:48px;line-height:1.08;letter-spacing:-.03em}`,
  });

  rig.add(win, cursor);
  stage.add(rig, outro);

  stage.act(({ chain, all }) => {
    chain(
      all(
        stage.camera.flyTo({ x: -120, y: 40, z: 980, lookAt: win }, { ease: spring.snappy }),
        win.rotY.fromTo(-18, -6, { duration: 1.0, ease: spring.gentle }),
      ),
      cursor.click(win, { offsetX: 140, offsetY: 60, duration: 0.75 }),
      stage.camera.orbitAround(win, { yaw: 24, pitch: 8, distance: 860, duration: 2.2, ease: 'easeInOutCubic' }),
      win.morphTo(outro, { particles: 120_000, duration: 1.5, style: 'vortex', shape: 'spark' }),
    );
  });

  return { rig, win, cursor, outro };
}
```

---

## Pattern 2: Brand / Typography Reveal with `ditherLook` Peel + `stylize: false` Badge + 150k GPU Particle Morph

Start in crisp 1-bit `ditherLook` (or `asciiLook`), keep a hero badge razor-sharp with `stylize: false`, peel `look.mix` down to `0` into full linear HDR color, and morph into a 150k-particle brand reveal.

```ts
import {
  HtmlSurface,
  Stage,
  ditherLook,
  spring,
} from 'bebou-motion';

export default function brandReveal(stage: Stage) {
  stage.background.setInitial('#09090B');
  const look = ditherLook({ mode: 'bayer4', palette: 'nothingRed', cellSize: 2, mix: 1 });
  stage.look = look;

  const title = new HtmlSurface({
    id: 'hero-title',
    width: 900,
    height: 320,
    html: `<div class="wrap"><h1>ZERO VIDEO TAGS.</h1><p>Real-time WebGPU motion from TypeScript.</p></div>`,
    css: `.wrap{width:100%;height:100%;display:grid;place-content:center;text-align:center;color:#F8FAFC;font-family:-apple-system,Inter,sans-serif}h1{margin:0;font-size:76px;font-weight:800;letter-spacing:-.04em}p{margin:12px 0 0;font-size:24px;color:#A1A1AA}`,
  });

  // `stylize: false` bypasses the stage-wide dither/ASCII pass for a razor-sharp full-color badge
  const badge = new HtmlSurface({
    id: 'live-badge',
    width: 240,
    height: 48,
    y: 220,
    z: 40,
    stylize: false,
    html: `<div class="pill">LIVE WEBGPU · 120 HZ</div>`,
    css: `.pill{width:100%;height:100%;display:grid;place-items:center;border-radius:999px;background:#FFD23F;color:#18181B;font:700 13px ui-monospace,monospace;letter-spacing:.06em}`,
  });

  const mark = new HtmlSurface({
    id: 'brand-mark',
    width: 760,
    height: 320,
    opacity: 0,
    html: `<div class="mark">bebou-motion</div>`,
    css: `.mark{width:100%;height:100%;display:grid;place-items:center;font:800 84px -apple-system,Inter,sans-serif;letter-spacing:-.04em;color:#FFFFFF}`,
  });

  stage.add(title, badge, mark);

  stage.act(({ chain, all }) => {
    chain(
      // Hold dithered title for reading speed, then peel `look.mix` from 1 -> 0 into full HDR color
      all(
        stage.camera.flyTo({ x: 0, y: 0, z: 960, lookAt: title }, { duration: 1.6, ease: spring.gentle }),
        badge.y.fromTo(260, 210, { duration: 0.7, ease: spring.snappy }),
      ),
      look.mix.to(0, { duration: 1.0, ease: 'easeInOutCubic' }),
      // 150k GPU particle vortex morph into final brand mark
      title.morphTo(mark, {
        particles: 150_000,
        duration: 1.6,
        style: 'swirl',
        shape: 'spark',
        palette: ['#FFFFFF', '#FFD23F', '#EF4444'],
      }),
    );
  });

  return { title, badge, mark, look };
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
