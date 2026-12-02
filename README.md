# bebou-motion

**80% of programmatic video, 20% of the machinery, 10× faster agent iteration.**

An open-source, agent-first motion-graphics engine powered by **TOML/JSON + inline HTML/CSS layers**, a **Linear `rgba16float` HDR WebGPU pipeline** (Dual-Kawase bloom, AgX/ACES highlight rolloff, 2.5D/3D focal-plane Depth-of-Field, GPU velocity motion blur, 3D instanced spheres, 250k compute particles), **procedural GPU/WASM foley**, and **WebCodecs hardware H.264 MP4 export** (`mediabunny`).

Live studio & interactive WebGPU docs: **[motion.bebou.app](https://motion.bebou.app)** · **[motion.bebou.app/docs](https://motion.bebou.app/docs)**

## Why

Heavy programmatic video frameworks require a full React bundler, headless DOM screenshot loops, and CPU FFmpeg. In an AI agent loop (`author → inspect → refine → render`), waiting 25 seconds per frame batch kills iteration speed.

`bebou-motion` combines web layout ergonomics with native GPU optics:

- **TOML or JSON + scale-aware HiDPI HTML/CSS (`type = "html"`)**: author Flexbox, CSS Grid, tables, PR diffs, and UI cards in triple-quoted TOML blocks with zero bundler. `computeHtmlPeakDpr` automatically scales rasterization up to `4×` (capped at `4096 px`) from peak layer scale, `+Z` perspective boost, and camera zoom, while honoring explicit `dpr` overrides.
- **Linear `rgba16float` HDR + Dual-Kawase bloom + AgX / ACES**: full linear HDR compositing with a resolution-adaptive 5/6/7-level Dual-Kawase bloom pyramid and midtone-preserving AgX (keeps light-mode `#FFFFFF` / `#F5F5F7` / `#1D1D1F` Apple-Bento UIs bit-exact while letting emissive accents, lights, and orbs bloom smoothly) or punchy ACES compression.
- **True 2.5D/3D layer space, per-pixel focal-plane DoF & GPU velocity motion blur**: place any layer in 3D space (`z`, `rotateX`, `rotateY`, `perspective`), rack-focus smoothly across tilted planes (`focusDistance`, `aperture`) via lazy linear mipmap pyramids and 20–32 tap Vogel circular bokeh, and render adaptive 17–33 tap GPU directional velocity motion blur with decoupled R2 bokeh sampling.
- **Native WebGPU 3D spheres & compute particles**: hardware-instanced 3D audio-reactive `FieldLayer` spheres (`sphereStyle = "ribbon" | "dots"`) with continuous Z-depth bokeh and Fresnel rim glow, alongside up to 250k GPU compute particles (`type = "gpuParticles"`) that morph into text, images, or HTML layouts.
- **Hardware MP4 export at 109–188 fps**: encodes directly via `WebCodecs` + `mediabunny` (`fastStart: 'in-memory'`) from the CLI or 100% client-side in `motion.bebou.app`.

## Quickstart (CLI)

```bash
# Scaffold, inspect a sub-second GPU contact sheet, preview live, and render MP4
npx github:PPACI/bebou-motion init demo.toml
npx github:PPACI/bebou-motion inspect demo.toml --at 0.2,2.0,4.0,6.0 --cols 2 --out sheet.png
npx github:PPACI/bebou-motion preview demo.toml --port 4410
npx github:PPACI/bebou-motion render demo.toml --fps 60 --shader cinema --out clip.mp4

# Render standalone flagship TOML showcases (with procedural stereo SFX)
npx github:PPACI/bebou-motion render examples/flagship-spatial-keynote.toml --audio --out spatial-keynote.mp4
npx github:PPACI/bebou-motion render examples/flagship-sonic-aurora.toml --audio --out sonic-aurora.mp4
npx github:PPACI/bebou-motion render examples/flagship-neon-overdrive.toml --audio --out neon-overdrive.mp4
npx github:PPACI/bebou-motion render examples/flagship-bento-editorial.toml --audio --out bento-editorial.mp4

# Built-in demos, 4K export, time-range slices (--from / --to), and stacked shaders (+)
npx github:PPACI/bebou-motion demos
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --resolution 4k --out flagship-4k.mp4
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --from 29 --to 34 --audio --out act4-slice.mp4
npx github:PPACI/bebou-motion render --demo indie-game-trailer --resolution 4k --shader hd2d+crt16 --out game-hd2d-crt.mp4
npx github:PPACI/bebou-motion render --demo anime-pv-trailer --shader manhwa+anamorphic --out anime-manhwa.mp4

# Procedural Audio Shaders (zero assets, strictly no music — muxed AAC or standalone WAV)
npx github:PPACI/bebou-motion audio --demo motion-flagship-reel --out sfx.wav
npx github:PPACI/bebou-motion render examples/flagship-spatial-keynote.toml --no-audio --audio-out sfx.wav --out silent.mp4

# Quantitative 3-pillar comparison against a reference video
npx github:PPACI/bebou-motion compare target.mp4 candidate.mp4 --fps 12 --sheet diff.png --bokeh-sheet bokeh.png --stack compare.mp4 --json report.json
```

## Flagship & Reference Examples

Every example in `examples/` is a standalone declarative `.toml` file with zero external video assets:

| Example | Length | What it showcases | Measured WebGPU speed |
|---|---|---|---|
| [`examples/flagship-spatial-keynote.toml`](./examples/flagship-spatial-keynote.toml) | 14s | Dark-glass 3-plane 2.5D rack-focus keynote (`z = -240 / 0 / +220`), Linear HDR AgX, Curl-FBM light leaks, GPU `motionBlur`, `blurMask`, and dynamic HiDPI HTML zoom | 120.4 fps |
| [`examples/flagship-sonic-aurora.toml`](./examples/flagship-sonic-aurora.toml) | 12s | Generative spatial audio reel with native WebGPU 3D instanced `ribbon` & `dots` spheres, Curl-FBM volumetric aurora (`lightLeakStreak`), glowing bokeh pearls, and 32-bar waveform | 109.5 fps |
| [`examples/flagship-neon-overdrive.toml`](./examples/flagship-neon-overdrive.toml) | 12s | Cyber-noir anime PV combining 80k WebGPU compute shards, 3D core, 2.5D tilted HUDs, and `[[shaderCues]]` transitions (`manhwa → anamorphic → cel90s`) in ACES HDR | 109.4 fps |
| [`examples/flagship-bento-editorial.toml`](./examples/flagship-bento-editorial.toml) | 12s | Pure light-mode Apple-Bento architecture (`#F5F5F7` / `#FFFFFF` / `#18181B`) proving midtone-preserving AgX keeps UI crisp while HDR signal pulses glow, plus 2.5D elevation bokeh and 4× HiDPI telemetry zoom | 129.3 fps |
| [`examples/html-bento.toml`](./examples/html-bento.toml) | 6s | Minimal light-mode TOML + inline HTML/CSS starter with 2.5D rack-focus, `motionBlur`, and emissive seam pulse (also used by `bebou-motion init`) | — |
| [`examples/ai-studio-tts.toml`](./examples/ai-studio-tts.toml) | 92s | Full product-launch video recreation built purely from analytical WebGPU shaders, Linear HDR AgX bloom, native GPU 3D bokeh orbs, 2.5D DoF, `blurMask`, and Curl-FBM aurora curtains | 142.0 fps |

## WebGPU HDR, 3D & Optical Pipeline

All world-space WebGPU passes composite in strict painter order into a linear `rgba16float` HDR stage (with automatic `rgba8unorm` fallback), followed by Dual-Kawase bloom, tone-mapping, optical post-processing, and native-resolution `fixed = true` HUD compositing.

### 1. Linear `rgba16float` HDR, Dual-Kawase Bloom & AgX / ACES

- `[shader]` runs in linear `rgba16float` HDR by default (`hdr = true`, `toneMap = "agx"`), feeding a resolution-adaptive **5/6/7-level Dual-Kawase bloom pyramid** (`5` levels at 720p, `6` at 1080p, `7` at 4K) controlled by `bloom` (`0..1`), `bloomThreshold` (default `0.94`), and `bloomRadius` (`0.2..2.5`, default `1.0`).
- **Midtone-preserving AgX** (`toneMap = "agx"`) keeps SDR UI colors (`#FFFFFF`, `#F5F5F7`, `#1D1D1F`) bit-exact in light-mode Apple-Bento scenes while rolling off emissive highlights (`> 1.0`) smoothly without 8-bit clipping. Switch to `toneMap = "aces"` for higher-contrast cinema and anime highlights, or `"none"` to disable tone-mapping.
- Boost any layer with `emissive` (`0..8.0`, default `0`) or any lighting lobe with `LightBlob.emissive` (`0..4.0`, default `0`) to drive smooth wide bloom across lights, UI rims, dots, orbs, and transition flashes.

```toml
[shader]
preset = "studio"
hdr = true
toneMap = "agx"        # "agx" (default) | "aces" | "none"
bloom = 0.35
bloomThreshold = 0.94  # soft-knee linear threshold (default 0.94)
bloomRadius = 1.1      # resolution-normalized spread (0.2..2.5, default 1.0)
```

### 2. True 2.5D/3D Layer Space, Focal-Plane DoF & GPU Velocity Motion Blur

- Place any world layer in 3D space with `z`, `rotateX`, `rotateY`, and `perspective` (default `1200`), and animate the camera focal plane with `focusDistance` (default `0`) and `aperture` (`0..1.5`, default `0`).
- Hardware WebGPU perspective-correct quads build lazy linear mipmap pyramids (up to `4096 px` for native 4K) and evaluate per-pixel Circle-of-Confusion with **20–32 tap Vogel circular bokeh** — tilted cards smoothly transition from tack-sharp at `worldZ == focusDistance` into creamy optical bokeh.
- Per-layer `motionBlur` (`0..1.5`; `0.5` = 180° at 60 fps, `1.0` = 180° at 30 fps) runs an **adaptive 17–33 tap directional velocity shader** with a smooth zero-taper shutter window and decoupled R2 quasi-random 2D bokeh sampling whenever DoF or blur is also active.

```toml
[[camera]]
t = 0.0
x = 640
y = 360
zoom = 1.0
focusDistance = -240
aperture = 0.6

[[camera]]
t = 1.4
x = 640
y = 360
zoom = 1.0
focusDistance = 180
aperture = 0.6
easing = "easeInOutCubic"

[[layers]]
id = "glass-panel"
type = "html"
x = 340
y = 140
z = 180
rotateX = 4
rotateY = -12
perspective = 1200
motionBlur = 0.55
width = 600
height = 420
html = """<div class="panel">Spatial 2.5D panel</div>"""
```

### 3. Native WebGPU 3D Instanced `FieldLayer` Spheres

Standalone top-level `type = "field"` layers with `layout = "sphere"` render natively on the WebGPU instanced SDF sphere engine (`gpu = true` by default on WebGPU) at 120+ fps directly into the linear HDR stage:

- **`sphereStyle = "ribbon"`**: pole-free vertical-meridian volumetric audio orb with hollow pitch-black interior `cavity` (`0..1`, default `0.42`), Fresnel rim glow, and continuous per-particle Z-depth bokeh (`depthBokeh`, `0..1.5`).
- **`sphereStyle = "dots"`**: 3D instanced point lattice supporting crisp SDF particle `shape` (`"circle" | "ring" | "diamond" | "square"`), Fresnel rim glow, `emissive` HDR lift, and continuous focal-plane + depth bokeh.

```toml
[[layers]]
id = "voice-orb"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"   # "ribbon" | "dots"
shape = "circle"         # GPU dots sphere: "circle" | "ring" | "diamond" | "square"
gpu = true               # default true on WebGPU
x = 640
y = 360
z = 0
radius = 165
cavity = 0.42
depthBokeh = 0.8
emissive = 0.85
colors = ["#60A5FA", "#34D399", "#FDE68A"]
blendMode = "screen"
```

### 4. Curl-FBM Light Leaks, Spatial `blurMask` & Dynamic Scale-Aware HiDPI HTML/SVG

- **Analytical lighting & Curl-FBM light leaks**: `type = "gradient"` with `kind = "shader"` evaluates up to 32 rotated elliptical Gaussian lobes per pixel in linear HDR WGSL with IGN de-banding, supporting `auroraStyle = "harmonic" | "curl"` (`"curl"` = 3-octave divergence-free Curl-FBM), `auroraNoise` (`0..1`), `lightLeakStreak` (`0..1`), and per-blob `emissive` (`0..4.0`).
- **Spatial `blurMask`**: apply directional optical edge softening on any layer via `blurMask = { left, right, top, bottom, blur }` (edges in layer-local px; `blur` defaults to `10` px).
- **Dynamic HiDPI HTML/SVG**: omit `dpr` on `type = "html"` to let `computeHtmlPeakDpr` automatically rasterize between `2×` and `4×` (up to `4096 px`) based on peak layer scale, `+Z` magnification, parent group scale, and camera zoom. Set `dpr` explicitly (`1..4`) to pin a fixed multiplier.

```toml
[[layers]]
id = "aurora-bg"
type = "gradient"
kind = "shader"
width = 1280
height = 720
baseColor = "#040711"
auroraStyle = "curl"     # "harmonic" | "curl"
auroraNoise = 0.48
lightLeakStreak = 0.55

  [[layers.blobs]]
  x = 320
  y = 260
  radiusX = 720
  radiusY = 320
  angle = -18
  color = "#2563EB"
  emissive = 0.72
  opacity = 0.8

[[layers]]
id = "soft-caption"
type = "text"
x = 640
y = 620
text = "Optical edge feathering with zero Photoshop masks."
fontSize = 24
color = "#E2E8F0"
align = "center"
blurMask = { left = 36, right = 36, blur = 6 }
```

### 5. Combinable Shader Presets & `[[shaderCues]]`

Layer presets non-destructively with `presets = ["hd2d", "crt16"]` (or CLI `--shader hd2d+crt16`) and switch or crossfade looks per act with `[[shaderCues]]` (`start`, `end?`, `fade?`, `background?`):

- **Optical cinema**: `studio` *(default)*, `clean`, `cinema`, `anamorphic`, `tiltShift`, `editorial`, `retro`
- **Game GPU & retro**: `hd2d`, `gothic16`, `crt16`, `indiePixel`, `pixel16`, `pico8`, `gameboy`
- **Anime & stylized**: `manhwa`, `cel90s`, `olympus`, `anime`, `animeNoir`

## Procedural Audio Shaders (WebGPU Compute + Rust WASM)

`bebou-motion` synthesizes **100% procedural foley & tactile SFX** (zero audio files, zero samples, **strictly no music/melodies**) on a **WebGPU WGSL Compute Shader** (`@compute @workgroup_size(256)`) or compiled **Rust WebAssembly DSP** backend:

- **Strictly optional**: disabled by default unless `[audio] enabled = true`, `--audio`, or the Studio `Sound` toggle is active.
- **Coupled to visual `[shader]` & `[[shaderCues]]` (`preset = "auto"`)**: mirrors active visual shaders (`clean`, `cinema`, `tiltShift`, `editorial`, `hd2d`, `crt16`, `gothic16`, `anamorphic`, `manhwa`, `cel90s`, `olympus`, `retro`) and stacked presets.
- **Scene-driven foley**: cursor clicks/drags, realistic typing & keycaps, fast slashes, cut flashes, pixel-HUD ticks, camera/3D-tilt whooshes, and stereo-panned particle/light beds (`fire`, `smoke`, `embers`, `spores`, `aura`, `rain`, `snow`, `torch`).
- **Separated WAV stem**: pass `--no-audio --audio-out sfx.wav` to export a silent MP4 plus a lossless 48 kHz 16-bit stereo WAV SFX track for downstream music mixing.

## Quantitative Video Comparator (`bebou-motion compare`)

```bash
bebou-motion compare <target.mp4> <candidate.mp4> [--from <sec>] [--to <sec>] [--fps 12] [--window 3] [--worst 12] [--sheet diff.png] [--bokeh-sheet bokeh.png] [--stack stacked.mp4] [--json report.json]
```

Scores frame-aligned fidelity across three weighted pillars and flags the worst time windows:

| Pillar | Weight | Metrics & diagnostics |
|---|---|---|
| **Appearance** | 50% | `SSIM`, `PSNR` (dB), spatial Color L1, and Sobel Edge structural similarity |
| **Optics & Bokeh** | 18% | High-res `640×360` `16×9` spatial focus/sharpness map (detects over-sharp missing bokeh vs over-blurred zones) and localized highlight bloom/halation spread |
| **Animation & Easing** | 32% | Frame-delta `MotionMap` spatial correlation, `16×9` block optical-flow direction/speed alignment, and temporal easing velocity curve correlation |

Generate side-by-side visual diagnostics with `--sheet` (`Target | Candidate | 4× Diff`), `--bokeh-sheet` (`Target | Candidate | Focus Diff`: red = over-sharp / missing bokeh, cyan = over-blurred), `--stack` (top/bottom comparison MP4), and `--json`.

## Declarative Scene Format (TOML)

```toml
id = "hello-motion"
title = "Hello Motion"
width = 1280
height = 720
fps = 60
duration = 5.0
background = "#F5F5F7"
shutterAngle = 180

[shader]
preset = "studio"
hdr = true
toneMap = "agx"
bloom = 0.2
bloomThreshold = 0.96
bloomRadius = 1.1

[[camera]]
t = 0.0
x = 640
y = 360
zoom = 1.08
focusDistance = 40
aperture = 0.45

[[camera]]
t = 1.1
x = 640
y = 360
zoom = 1.0
focusDistance = 0
aperture = 0.0
easing = "springGentle"

[[layers]]
id = "bg-grid"
type = "grid"
z = -120
spacing = 28
color = "#E2E2E8"
variant = "dots"

[[layers]]
id = "hero-card"
type = "html"
x = 320
y = [{ t = 0.0, value = 210 }, { t = 0.85, value = 160, easing = "springSnappy" }]
z = [{ t = 0.0, value = 40 }, { t = 1.1, value = 0, easing = "springGentle" }]
rotateY = [{ t = 0.0, value = -8 }, { t = 1.1, value = 0, easing = "springGentle" }]
motionBlur = 0.5
width = 640
height = 400
radius = 22
css = """
.card { width: 100%; height: 100%; background: #18181B; color: #FFFFFF; border-radius: 22px; padding: 40px; display: flex; flex-direction: column; justify-content: space-between; }
.kicker { font: 700 13px ui-monospace, monospace; color: #FFD23F; letter-spacing: 0.08em; text-transform: uppercase; }
h1 { margin: 14px 0 0; font-size: 52px; line-height: 1.06; letter-spacing: -0.03em; }
p { margin: 0; font-size: 18px; color: #A1A1AA; }
"""
html = """
<div class="card">
  <div>
    <div class="kicker">bebou-motion</div>
    <h1>Motion from code.</h1>
  </div>
  <p>TOML + inline HTML/CSS, linear HDR AgX optics, and WebCodecs MP4.</p>
</div>
"""

[[layers]]
id = "accent-rule"
type = "rect"
from = 0.35
x = 360
y = 364
width = [{ t = 0.35, value = 0 }, { t = 1.0, value = 180, easing = "easeOutExpo" }]
height = 3
radius = 2
fill = "#FFD23F"
emissive = 1.4
```

## Built-in Primitives

| Category | Layer types |
|---|---|
| Layout & containers | `html` (scale-aware HiDPI Flexbox/CSS Grid/SVG), `group`, `stack`, `grid`, `card`, `rect`, `circle` (2-tone `fillGradient`, `softEdge`, `glow`), `badge` |
| Typography | `text` (word/line/char stagger, inline `spans`, live typing + `caret`, karaoke `highlightProgress`, `blurMask`, `strikethrough`, built-in `pixel` font), `counter` |
| Data & vectors | `path` (SVG `d` + 90° SmoothStep polylines, animated `draw`, moving `pulse`, arrows), `sparkline`, `barChart`, `progressRing` |
| WebGPU lighting & 3D | `gradient` (analytical WGSL lighting shader with `harmonic`/`curl` aurora & `lightLeakStreak`, linear/radial/mesh), `field` (native GPU 3D `sphere` in `ribbon`/`dots` styles, audio-reactive `line`/`grid`/`ring`/`scatter`), `gpuParticles` (up to 250k GPU compute particles & morph targets) |
| Atmosphere & VFX | `particles` (`fire`, `smoke`, `embers`, `spores`, `aura`, `snow`, `rain`), `light` (`torch`, `beam`, `shadow`) |
| Dev & Screen Studio | `code` (syntax highlighting, typing, `highlightLine`, `focusRange`), `cursor` (cubic-Bézier arcs, click ripples, `classic`/`modern` styles), `callout`, `keycap`, `media`, `wipe` |

## Agent Skill

Install the official skill for Claude Code, Antigravity, Cursor, or Codex directly from GitHub:

```bash
npx skills add PPACI/bebou-motion
```

Skill documentation: [`skills/bebou-motion/SKILL.md`](./skills/bebou-motion/SKILL.md) · Complete schema reference: [`skills/bebou-motion/references/schema.md`](./skills/bebou-motion/references/schema.md)

## Hybrid Capture (`take/`)

Instead of burning cursor jitter into a screen recording, capture raw cursor-less keyframes/clips plus an `events.json` manifest (`TakeManifest`), then run `autoChoreographTake(manifest)` or `--take <dir>` to compose spring camera zooms, synthetic cursor arcs, and callouts at 60 or 120 fps.

## Changelog, Roadmap & License

- Release history: [`CHANGELOG.md`](./CHANGELOG.md)
- Feature backlog & ideas: [`WISHLIST.md`](./WISHLIST.md)
- License: **MIT**
