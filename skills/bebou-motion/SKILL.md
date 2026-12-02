---
name: bebou-motion
description: Author, inspect, and render high-performance 60/120fps programmatic videos using bebou-motion (TOML/JSON + inline HTML/CSS layers + WebGPU HDR/3D/optical shaders + WebCodecs MP4 export). Use when building product launch reels, changelogs, technical explainers, animated UI demos, or hybrid screen-capture showcases.
---

# bebou-motion Agent Skill

`bebou-motion` is a fast, declarative programmatic video engine built for agent iteration: **one `.toml` or `.json` file**, **scale-aware HiDPI inline HTML/CSS**, a **Linear `rgba16float` HDR WebGPU pipeline** (Dual-Kawase bloom, AgX/ACES highlight rolloff, true 2.5D/3D layer space with per-pixel focal-plane DoF, 17–33 tap GPU velocity motion blur, native 3D instanced spheres, 250k compute particles, Curl-FBM light leaks), **optional procedural GPU/WASM foley**, and **WebCodecs hardware H.264 MP4 export** at 109–188 fps.

## Fast Agent Iteration Loop

Never guess layout coordinates blindly. Inspect frames via the sub-second GPU contact sheet before exporting final MP4s:

```bash
# 1. Scaffold or write a TOML scene
npx bebou-motion init demo.toml

# 2. Sub-second GPU contact sheet (verify alignment, 2.5D depth, bokeh, bloom, pacing)
npx bebou-motion inspect demo.toml --at 0.2,2.0,4.0,6.0 --cols 2 --out sheet.png

# 3. Fix issues, re-inspect, then export H.264 MP4 (720p / 1080p / 4K)
npx github:PPACI/bebou-motion render demo.toml --fps 60 --resolution 4k --shader cinema --out clip.mp4

# 4. Quantitative 3-pillar comparison (Appearance 50% + Optics/Bokeh 18% + Animation 32%)
npx github:PPACI/bebou-motion compare target.mp4 clip.mp4 --fps 12 --sheet diff.png --bokeh-sheet bokeh.png --stack comparison.mp4 --json report.json

# Built-in demos, time-range slices (--from / --to), and stacked shaders (`+`)
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --resolution 4k --out flagship-4k.mp4
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --from 29 --to 34 --audio --out act4-slice.mp4
npx github:PPACI/bebou-motion render --demo indie-game-trailer --resolution 4k --shader hd2d+crt16 --out game-combined.mp4

# Optional procedural Audio Shaders (zero audio files, foley only — strictly no music)
npx github:PPACI/bebou-motion audio --demo motion-flagship-reel --out sfx.wav
npx github:PPACI/bebou-motion render demo.toml --audio --audio-shader auto --out clip-sfx.mp4
npx github:PPACI/bebou-motion render demo.toml --no-audio --audio-out sfx.wav --out clip-silent.mp4

# Live hot-reloading WebGPU studio preview
npx bebou-motion preview demo.toml --port 4410
```

Key rendering notes:
- `fixed = true` layers (HUDs, titles, captions, Boss HP bars, letterboxes) composite natively at full output resolution (`1080p` / `4K`) over world-space post-processing so UI chrome stays tack-sharp even over `hd2d`, `crt16`, `tiltShift`, or heavy 2.5D DoF.
- `fontFamily = "pixel"` on `text` layers renders a built-in crisp 7×7 bitmap RPG font with zero external font loading.
- `type = "html"` automatically rasterizes via `computeHtmlPeakDpr` (`2×` to `4×`, up to `4096 px`) using peak layer scale, `+Z` perspective magnification, ancestor group scale, and peak camera zoom. Set `dpr` (`1..4`) explicitly only when you need a pinned raster density.

## Reference Showcases & Starters

Inspect these standalone TOML examples in `examples/` as working blueprints:

| File | Length | Best reference for | Measured speed |
|---|---|---|---|
| `examples/flagship-spatial-keynote.toml` | 14s | Dark-glass 3-plane 2.5D rack-focus (`z = -240 / 0 / +220`), AgX HDR, Curl-FBM light leaks, `blurMask`, GPU `motionBlur`, dynamic HiDPI HTML zoom | 120.4 fps |
| `examples/flagship-sonic-aurora.toml` | 12s | Native WebGPU 3D instanced `ribbon` & `dots` spheres, Curl-FBM aurora (`lightLeakStreak`), glowing bokeh pearls, audio waveforms | 109.5 fps |
| `examples/flagship-neon-overdrive.toml` | 12s | Cyber-noir anime PV: 80k WebGPU compute shards, 3D core, 2.5D HUDs, `[[shaderCues]]` (`manhwa → anamorphic → cel90s`) in ACES HDR | 109.4 fps |
| `examples/flagship-bento-editorial.toml` | 12s | Light-mode Apple-Bento architecture (`#F5F5F7`/`#FFFFFF`/`#18181B`) with midtone-preserving AgX, HDR seam pulses, 2.5D elevation bokeh, 4× HiDPI telemetry zoom | 129.3 fps |
| `examples/html-bento.toml` | 6s | Minimal light-mode TOML + inline HTML/CSS + 2.5D rack-focus starter | — |
| `examples/ai-studio-tts.toml` | 92s | Long-form pure-shader product video recreation (analytical WGSL lighting, GPU 3D orbs, focal-plane DoF, `blurMask`, Curl-FBM) | 142.0 fps |

## Choosing the Right Layer Strategy

| Visual goal | Best primitive & fields |
|---|---|
| Complex UI cards, dashboards, tables, PR diffs, modals, multi-line layouts | `type = "html"` (inline CSS Grid/Flexbox/SVG in triple-quoted TOML `"""..."""`; auto-scaled HiDPI up to `4096 px` via `computeHtmlPeakDpr`) |
| Live-changing numbers, charts, or orthogonal connectors over HTML cards | `counter`, `sparkline`, `barChart`, `progressRing`, `path` (`cornerRadius` for 90° SmoothStep routing) |
| Stacked 3D product cards, tilted HUDs, rack-focus transitions, whip-pan titles | Any world layer with `z`, `rotateX`, `rotateY`, `perspective`, `motionBlur`, `blurMask`, and `emissive`, paired with `[[camera]]` `focusDistance` & `aperture` |
| Kinetic headlines, karaoke captions, strikethroughs | `text` (`stagger`, `spans`, `visibleChars` + `caret`, `highlightProgress`, `blurMask`, `strikethrough`) |
| Retro RPG / HD-2D / CRT HUD typography | `text` with `fontFamily = "pixel"` and `fixed = true` |
| Smooth stage lighting, billowing auroras, volumetric light leaks | `gradient` with `kind = "shader"`, `auroraStyle = "curl" \| "harmonic"`, `auroraNoise`, `lightLeakStreak`, and per-blob `emissive` (zero low-res grids or 8-bit banding) |
| 3D audio-reactive voice orbs, glowing constellations, equalizers, starfields | `field` (`layout = "sphere"` with `sphereStyle = "ribbon" \| "dots"`, `gpu = true`, `cavity`, `depthBokeh`, `shape`, `emissive`; or `line` / `grid` / `ring` / `scatter` driven by 1D `envelope` / `bands`) |
| High-density particle vortices, wireframe shards, kinetic particle text/image/HTML morphs | `gpuParticles` (`shards`, `vortex`, `nebula`, `fireworks`, `swarm`, `dissolve`; up to 250k compute particles + `[[layers.targets]]` + optional `[layers.interactive]`) |
| Organic mouse clicks, drags, and screen recordings | `cursor` (`waypoints`, `style = "classic" \| "modern"`), `media`, `wipe` (fed from a cursor-less `take/` directory) |
| Moving fire, smoke, embers, spores, aura, rain, snow, torchlight, sunbeams | `particles` + `light` (`torch`, `beam`, `shadow`) |

## Core WebGPU Optics & 3D Patterns (TOML)

### 1. Linear HDR, Dual-Kawase Bloom & AgX / ACES

Keep `hdr = true` (default) on WebGPU scenes. Use `toneMap = "agx"` (default) for light-mode Apple-Bento UIs and dark-glass product launches — midtone-preserving AgX keeps `#FFFFFF`, `#F5F5F7`, and `#1D1D1F` bit-exact while rolling off `emissive > 0` lights, rims, dots, and orbs smoothly into the 5/6/7-level resolution-adaptive Dual-Kawase bloom pyramid. Use `toneMap = "aces"` for high-contrast cinema or anime PVs.

```toml
[shader]
preset = "studio"
hdr = true
toneMap = "agx"        # "agx" (default) | "aces" | "none"
bloom = 0.28
bloomThreshold = 0.94  # soft-knee linear threshold (default 0.94)
bloomRadius = 1.1      # resolution-normalized spread (0.2..2.5, default 1.0)
```

### 2. True 2.5D/3D Layer Space, Focal-Plane Rack-Focus, `blurMask` & GPU `motionBlur`

Animate `[[camera]]` `focusDistance` and `aperture` (`0..1.5`) across layers placed at distinct `z` depths and `rotateX`/`rotateY` tilts. WebGPU projects each layer as a hardware perspective quad with lazy linear mipmap pyramids (up to `4096 px`), 20–32 tap Vogel circular bokeh, optional `blurMask` edge feathering, and adaptive 17–33 tap directional velocity `motionBlur` (`0..1.5`) with decoupled R2 bokeh sampling.

```toml
[[camera]]
t = 0.0
x = 640
y = 360
zoom = 1.0
focusDistance = -240
aperture = 0.62

[[camera]]
t = 1.2
x = 640
y = 360
zoom = 1.0
focusDistance = 220
aperture = 0.62
easing = "easeInOutCubic"

[[layers]]
id = "card-front"
type = "html"
x = 760
y = 160
z = 220
rotateX = 3
rotateY = -14
perspective = 1200
emissive = 0.15
motionBlur = 0.55
blurMask = { left = 18, right = 18, blur = 5 }
width = 440
height = 380
html = """<div class="card">Foreground 2.5D panel</div>"""
```

### 3. Native WebGPU 3D Instanced `FieldLayer` Spheres

Standalone top-level `layout = "sphere"` fields run natively on the WebGPU instanced SDF renderer (`gpu = true` default) with continuous Z-depth bokeh, Fresnel rim glow, hollow interior `cavity` (`"ribbon"`), and SDF shapes (`"circle" | "ring" | "diamond" | "square"` for `"dots"`).

```toml
[[layers]]
id = "sonic-orb"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"   # "ribbon" | "dots"
shape = "circle"         # "circle" | "ring" | "diamond" | "square" for GPU dots sphere
gpu = true               # default true on WebGPU
x = 640
y = 360
z = 0
radius = 165
cavity = 0.42
depthBokeh = 0.8
emissive = 0.9
colors = ["#60A5FA", "#34D399", "#FDE68A"]
blendMode = "screen"
```

### 4. Curl-FBM Light Leaks (`gradient` `kind = "shader"`)

Place `type = "gradient"` with `kind = "shader"` at the start of `[[layers]]` for native linear-HDR WGSL lighting backdrops. Set `auroraStyle = "curl"` for 3-octave divergence-free Curl-FBM domain warping and `lightLeakStreak` (`0..1`) for directional optical streaks along each blob's `angle`.

```toml
[[layers]]
id = "backdrop"
type = "gradient"
kind = "shader"
width = 1280
height = 720
baseColor = "#040711"
blobBlend = "screen"
auroraStyle = "curl"     # "harmonic" (default) | "curl"
auroraNoise = 0.52
auroraScale = 0.88
auroraSpeed = 0.35
lightLeakStreak = 0.58

  [[layers.blobs]]
  x = 320
  y = 260
  radiusX = 740
  radiusY = 340
  angle = -16
  color = "#1D4ED8"
  emissive = 0.75        # 0..4.0 per-lobe HDR lift
  opacity = 0.82
```

### 5. Combinable Shader Presets & `[[shaderCues]]`

Combine presets with `presets = ["hd2d", "crt16"]` (or CLI `--shader hd2d+crt16`) or transition across acts with `[[shaderCues]]`:
- **Optical cinema**: `studio` *(default)*, `clean`, `cinema`, `anamorphic`, `tiltShift`, `editorial`, `retro`
- **Game GPU & retro**: `hd2d`, `gothic16`, `crt16`, `indiePixel`, `pixel16`, `pico8`, `gameboy`
- **Anime & stylized**: `manhwa`, `cel90s`, `olympus`, `anime`, `animeNoir`

Camera keyframes also support stage-wide 3D perspective (`tiltX`, `tiltY` with 2-tier analytical WebGPU floor shadows) and global rack-focus (`focusBlur`, `dof`, `focusX`, `focusY`).

## Human Reading-Speed Pacing (WPM)

Never rush scenes faster than a viewer can read. On-screen reading while scanning layouts and motion runs at **130–160 WPM (~2.2–2.6 words/sec)**, and **~100–120 WPM** for code or PR diffs. Budget every act before placing keyframes:

```text
act_duration_s >= settle (0.8–1.2s) + (visible_words / 2.3) + visual_scan (1.5–2.5s)
```

| Scene type | Typical text + visual load | Target duration |
|---|---|---|
| Title card / closing lockup | 8–20 words (kicker, title, URL, CLI) | **4.5–6.5s** (≥ 2.5s calm hold after resolve) |
| Visual / shader beat | Short banner + particles/lighting detail | **6.5–8.5s** (≥ **3.5s** before & after any live shader switch) |
| Code + HTML UI card / PR diff / Bento dashboard | 30–70 words + code lines or metrics | **9.0–12.0s** (let typing/rings finish, then hold 2–3s) |
| Cut flashes & hard transitions | Visual punctuation only | **0.25–0.35s** (keep snappy even when slowing a video) |

## Optional Procedural Audio Shaders (`[audio]`)

Sound is **off by default**, uses **zero pre-recorded assets**, and produces **foley/SFX only (strictly no music, chords, or melodies)**:

```toml
[audio]
enabled = true
preset = "auto"  # tracks [shader] & [[shaderCues]] (or stack: presets = ["hd2d", "crt16"])
masterGain = 0.85
```

Runs on a WebGPU WGSL compute shader (`--audio-engine webgpu`) or compiled Rust WASM (`--audio-engine wasm`). Export muxed AAC (`--audio`) or a standalone lossless 48 kHz stereo WAV (`bebou-motion audio` / `--no-audio --audio-out sfx.wav`).

## Craft & Visual Integrity Rules

1. **Motion within the first 0.2s**: open with a gentle 3D tilt settle, focal-plane rack-focus, velocity glide, or staggered word reveal — never a static slide.
2. **Light-mode Apple Bento default**: flat `#FFFFFF` cards, `#F5F5F7` canvas, `#18181B` dark anchor card for the main payoff, and restrained accents (`#FFD23F`, `#D3336A`, `#17754A`). Midtone-preserving `toneMap = "agx"` keeps these surfaces bit-exact while letting small `emissive` pulses glow cleanly.
3. **Respect human WPM reading time**: compute word count per act (`~130–160 WPM`) and hold ≥ 2.0–3.0s after animations settle before cutting or panning away.
4. **Always inspect visually**: run `bebou-motion inspect` (and `bebou-motion compare --bokeh-sheet` when matching a reference) and read the PNG before finalizing an MP4.
5. **No low-resolution shortcuts**: never sample reference video pixels into coarse color grids (`meshKeyframes`), upscaled low-res 2D bitmaps, or baked frames to inflate similarity scores — use mathematically smooth analytical lighting (`kind = "shader"`) and crisp vector, HTML/SVG, or GPU geometry.

See [references/schema.md](references/schema.md) for the complete TOML/JSON schema, defaults, and CLI options, plus `CHANGELOG.md` and `WISHLIST.md` in the repository root.
