# bebou-motion Scene Schema Reference

Scenes can be authored in **TOML** (recommended for inline HTML/CSS via `"""..."""`) or **JSON**. Every property name, enum value, and default below maps directly to `src/types.ts` and `cli/bebou-motion.mjs`.

## Top-Level Fields (`MotionScene`)

| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | `string` | `"custom-scene"` | Used for default export filename |
| `title` | `string` | `"Custom Scene"` | Display title |
| `description` | `string` | omitted | Optional human-readable summary |
| `width` / `height` | `number` | `1280` / `720` | Logical scene coordinates (`>= 64`; scales cleanly to `720p`, `1080p`, or `4K`) |
| `fps` | `number` | `60` | Frame rate (`>= 12`; supports `60` and `120`) |
| `duration` | `number` | required | Total duration in seconds (`0.1..300`) |
| `background` | `string` | `"#F5F5F7"` | Hex color; also tints 3D WebGPU floor backdrop |
| `fontFamily` | `string` | system stack | Default sans-serif font stack applied across Canvas 2D `text` layers and `html` layers |
| `fonts` | `FontSource[]` | none | Custom fonts (`{ family, src, weight?, style? }`) loaded into `document.fonts` and inlined as base64 `@font-face` into `html` SVG `<foreignObject>` layers |
| `shutterAngle` | `number` | `180` | `0..360` degrees for WebGPU camera shutter motion blur (`0` = off) |
| `shader` | `ShaderConfig` | `{ preset: "studio" }` | Single `preset`, stacked `presets`, Linear HDR / Dual-Kawase bloom settings, and fine WGSL controls |
| `shaderCues` | `ShaderCue[]` | none | Per-act `[[shaderCues]]` (`start`, `end?`, `fade?`, `background?`, `label?`, plus any `ShaderConfig`) |
| `audio` | `AudioShaderConfig` | disabled | Optional zero-asset procedural foley (`enabled`, `preset = "auto"`, gains, DSP overrides). Strictly no music. |
| `camera` | `CameraKeyframe[]` | flat centered | Camera track with 2D pan/zoom/roll, 3D stage tilt, and 2.5D focal-plane DoF |
| `layers` | `Layer[]` | required | Bottom-to-top painter order (`fixed = true` composites at native output resolution over world post-processing) |
| `assets` | `Record<string, string>` | none | Map of `assetId -> relative path, URL, or data URL` for `media`, `wipe`, and `gpuParticles` image targets |

## Linear HDR, Dual-Kawase Bloom & Shader Config (`[shader]` / `[[shaderCues]]`)

### HDR & Dual-Kawase Bloom Controls

| Field | Type / Range | Default | Notes |
|---|---|---|---|
| `hdr` | `boolean` | `true` | Enables the linear `rgba16float` HDR compositing stage and Dual-Kawase bloom pipeline on WebGPU (falls back cleanly to `rgba8unorm` sRGB when `false` or unsupported). |
| `toneMap` | `"none" \| "agx" \| "aces"` | `"agx"` (`"none"` if `hdr = false`) | Highlight rolloff curve. Midtone-preserving `"agx"` keeps SDR UI surfaces (`#FFFFFF`, `#F5F5F7`, `#1D1D1F`) bit-exact while smoothly rolling off `emissive > 0` highlights; `"aces"` gives punchier cinema/anime compression. |
| `bloom` | `number` (`0..1`) | preset | Master Dual-Kawase optical bloom / halation mix strength (`0` disables the bloom pyramid). |
| `bloomThreshold` | `number` | `0.94` | Soft-knee linear brightness threshold entering the resolution-adaptive 5/6/7-level Dual-Kawase pyramid (`5` levels @ 720p, `6` @ 1080p, `7` @ 4K). |
| `bloomRadius` | `number` (`0.2..2.5`) | `1.0` | Resolution-normalized spatial spread multiplier for Dual-Kawase bloom so angular halo width matches across 720p, 1080p, and 4K. |

```toml
[shader]
preset = "studio"
hdr = true
toneMap = "agx"        # "none" | "agx" | "aces"
bloom = 0.32
bloomThreshold = 0.94
bloomRadius = 1.15
```

### Shader Presets (`preset` / `presets`)

Stack presets non-destructively in order via `presets = ["hd2d", "crt16"]` (or CLI `--shader hd2d+crt16`), then override any individual knob on top.

| Preset | Category | Key WebGPU Effects |
|---|---|---|
| `studio` *(default)* / `clean` | Optical | 25-tap IGN camera shutter blur, mild inertial banking (`studio`), micro-clarity |
| `cinema` | Optical | 6-blade hex bokeh, 3D tilt floor shadows, whip-pan chromatic split, soft highlight bloom |
| `anamorphic` | Optical | 2:1 vertical oval bokeh, horizontal highlight streaks, barrel distortion, cool grade |
| `tiltShift` | Optical | Horizontal focal band at `focusY` with top/bottom bokeh rolloff, warm grade |
| `editorial` | Optical | Organic 35mm monochrome grain, warm grade, soft halation |
| `retro` | Optical | Hardware 240p scanlines, CRT phosphor grille, barrel curve, phosphor bloom |
| `hd2d` | Game GPU | Hi-bit pixel grid + horizontal tilt-shift diorama bokeh + volumetric god rays + HDR torch bloom |
| `gothic16` | Game GPU | Dark baroque 16-bit pixels + crushed obsidian shadows (`shadowInk`) + vermilion ember bloom + light shafts |
| `crt16` | Game GPU | 16-bit color grid + Sony PVM RGB phosphor aperture grille (`crtMask`) + 240p scanlines + barrel curve |
| `indiePixel` | Game GPU | Crisp hi-bit pixel art + vibrant SNES-inspired palette + spell bloom |
| `pixel16` / `pico8` / `gameboy` | Retro Palettes | 16-bit SNES, 16-color PICO-8, and 4-shade DMG Game Boy palettes + 4×4 Bayer dithering |
| `manhwa` | Anime / PV | Crushed ink blacks + Sobel linework + electric cyan/violet aura (`halationTint = "cyan"`) + speed chroma |
| `cel90s` | Anime / PV | 1995 35mm Eastman cel film transfer: crimson/amber film-base halation (`halationTint = "crimson"`) + 35mm grain + cel ink |
| `olympus` | Anime / PV | Graphic-novel heavy black ink shadow crush (`shadowInk = 0.82`) + thick outlines + molten vermilion rim |
| `anime` / `animeNoir` | Cel / Anime | Cel tone bands, warm halation, or high-contrast monochrome manga ink |

### Fine WGSL Shader Overrides (`ShaderConfig`)

- **Optics**: `bokehShape` (`"circle" | "hex" | "anamorphic" | "tiltShift"`), `grade` (`"neutral" | "warm" | "cool" | "mono"`), `dof` (`0..1`), `chromatic` (`0..1`), `grain` (`0..1`), `lensDistortion` (`-0.25..0.25`), `scanlines` (`0..1`), `vignette` (`0..0.35`), `clarity` (`0..0.5`), `inertialTilt` (`0..2`), `specular` (`0..1`).
- **Game GPU & Atmosphere**: `godRays` (`0..1`), `crtMask` (`0..1`), `shadowInk` (`0..1`), `pixelSize` (`0` or `2..12`), `pixelColors` (`3..32`, default `10`), `pixelDither` (`0..1`), `pixelPalette` (`"none" | "snes" | "pico8" | "gameboy" | "amber"`), `pixelOutline` (`0..1`).
- **Anime & Film**: `animeInk` (`0..1`), `animeBands` (`0` or `3..8`), `animeHalation` (`0..1`), `halationTint` (`"warm" | "crimson" | "cyan" | "vermilion"`), `animeVibrance` (`0..1`).

### Timeline Shader Cues (`[[shaderCues]]`)

Each `ShaderCue` accepts every `ShaderConfig` field plus: `start` (required, seconds), `end?` (defaults to next cue or `duration`), `fade?` (crossfade duration in seconds; `0` = hard cut), `background?` (hex backdrop override), and `label?`.

## Camera Keyframes (`[[camera]]`)

| Field | Type / Range | Default | Notes |
|---|---|---|---|
| `t` | `number` | required | Timestamp in seconds |
| `x` / `y` | `number` | `width/2` / `height/2` | Center of camera view in scene px |
| `zoom` | `number` | `1.0` | Zoom factor (`1` = 100%, `2` = 200%) |
| `rotate` | `number` | `0` | 2D roll angle in degrees |
| `tiltX` / `tiltY` | `number` | `0` | Stage-wide 3D WebGPU perspective pitch / yaw in degrees (enables 2-tier analytical floor shadows) |
| `focusBlur` | `number` (`0..1`) | `0` | Global optical rack-focus defocus radius |
| `dof` | `number` (`0..1`) | preset | Stage-wide peripheral bokeh intensity |
| `focusX` / `focusY` | `number` (`0..1`) | `0.5` | Normalized focal center for stage-wide peripheral / tilt-shift DoF |
| `focusDistance` | `number` | `0` | Focal plane depth along world Z axis in scene px for per-pixel 2.5D/3D focal-plane DoF |
| `aperture` | `number` (`0..1.5`) | `0` | Lens aperture controlling per-pixel Circle-of-Confusion (`|worldZ - focusDistance| * aperture * 0.015`) with lazy linear mipmaps (up to `4096 px`) and 20–32 tap Vogel circular bokeh |
| `easing` / `bezier` / `spring` | `EasingName` / `[x1,y1,x2,y2]` / `SpringConfig` | `"linear"` | Transition interpolation into this keyframe |

```toml
[[camera]]
t = 0.0
x = 640
y = 360
zoom = 1.0
focusDistance = -240
aperture = 0.62

[[camera]]
t = 1.4
x = 640
y = 360
zoom = 1.04
focusDistance = 180
aperture = 0.62
easing = "easeInOutCubic"
```

## Shared `BaseLayer` Properties, 2.5D/3D Space & Motion

Every layer type extends `BaseLayer`. Using `z`, `rotateX`, `rotateY`, `emissive`, `motionBlur`, `blurMask`, or an active camera `aperture > 0` automatically promotes top-level world layers (with hardware-supported blend modes) onto the WebGPU 3D/optical quad renderer (`GpuLayerEngine`).

| Field | Type / Range | Default | Notes |
|---|---|---|---|
| `id` | `string` | required | Unique layer identifier |
| `from` / `to` | `number` | `0` / `scene.duration` | Active visibility window in seconds |
| `fixed` | `boolean` | `false` | Screen-space HUD/caption; ignores camera pan/zoom and composites at native output resolution over world post-processing |
| `x` / `y` | `Animatable<number>` | `0` | Position in scene px |
| `z` | `Animatable<number>` | `0` | World Z depth in scene px (`+Z` closer to camera, `-Z` farther). Drives perspective scale and per-pixel focal-plane DoF. |
| `rotateX` | `Animatable<number>` | `0` | 2.5D/3D pitch rotation around X axis in degrees (continuous perspective-interpolated `worldZ` bokeh across tilted planes) |
| `rotateY` | `Animatable<number>` | `0` | 2.5D/3D yaw rotation around Y axis in degrees (applied Y-then-X around world tilt center) |
| `perspective` | `number` (`>= 200`) | `1200` | Perspective camera focal distance in px for 2.5D/3D quad projection (`FieldLayer` sphere projection defaults to `460`) |
| `emissive` | `Animatable<number>` (`0..8.0`) | `0` | Linear HDR radiance multiplier (`1 + emissive`) feeding Dual-Kawase bloom and AgX/ACES rolloff; uses continuous 2-pass HDR blending when `blendMode = "screen"` |
| `anchorX` / `anchorY` | `number` (`0..1`) | `0` | Normalized pivot inside width/height (`0` = top-left, `0.5` = center) |
| `scale` / `scaleX` / `scaleY` | `Animatable<number>` | `1` | 2D scale multipliers |
| `rotate` | `Animatable<number>` | `0` | 2D Z-roll angle in degrees |
| `opacity` | `Animatable<number>` (`0..1`) | `1` | Layer opacity |
| `blur` | `Animatable<number>` | `0` | Optical Gaussian / Vogel bokeh blur radius in px |
| `blurMask` | `{ left?, right?, top?, bottom?, blur? }` | omitted | Spatial directional optical blur ramping inward from layer margins (in layer-local px); `blur` defaults to `10` px when any edge margin is `> 0.5` |
| `motionBlur` | `number` (`0..1.5`) | `0` | Per-layer velocity-aware shutter blur (`0.5` = 180° @ 60fps, `1.0` = 180° @ 30fps). On WebGPU, uses an adaptive 17–33 tap directional velocity shader with smooth zero-taper shutter window, mipmap prefiltering, and decoupled R2 2D bokeh sampling. |
| `blendMode` | `BlendMode` | `"source-over"` | `"source-over" \| "screen" \| "lighter" \| "multiply" \| "overlay" \| "soft-light"` (`overlay`/`soft-light` stay on Canvas 2D for exact compositing parity) |
| `clipRect` | `{ x, y, width, height, radius? }` | omitted | Animatable rounded-rectangle clip in layer-local px |
| `edgeFade` | `{ top?, bottom?, left?, right?, color?, mode? }` | omitted | Soft edge fade; `mode = "mask"` feathers layer alpha over any background, `"solid"` paints a color scrim |
| `reveal` / `revealDirection` | `Animatable<number>` (`0..1`) / `"up" \| "down" \| "left" \| "right"` | omitted | Directional clip reveal progress |

```toml
[[layers]]
id = "spatial-card"
type = "html"
x = 340
y = [{ t = 0.0, value = 220 }, { t = 0.9, value = 160, easing = "springSnappy" }]
z = 160
rotateX = 4
rotateY = -12
perspective = 1200
emissive = 0.25
motionBlur = 0.6
blurMask = { left = 24, right = 24, blur = 6 }
width = 600
height = 400
html = """<div class="card">Spatial 2.5D card</div>"""
```

### Animatable Values & Easings

Any `Animatable<number>` prop accepts either a static number OR an array of keyframes:
```toml
opacity = [
  { t = 0.0, value = 0 },
  { t = 0.35, value = 1, easing = "springSnappy" },
]
```

Supported `EasingName` values: `linear`, `easeInQuad`, `easeOutQuad`, `easeInOutQuad`, `easeInCubic`, `easeOutCubic`, `easeInOutCubic`, `easeInQuart`, `easeOutQuart`, `easeInOutQuart`, `easeInQuint`, `easeOutQuint`, `easeInOutQuint`, `easeInExpo`, `easeOutExpo`, `easeInOutExpo`, `easeInSine`, `easeOutSine`, `easeInOutSine`, `easeInBack`, `easeOutBack`, `easeInOutBack`, `minimumJerk`, `spring`, `springSnappy`, `springBouncy`, `springGentle`. Keyframes also accept custom `bezier = [x1, y1, x2, y2]` or `spring = { stiffness?, damping?, mass? }`.

## Layer Types

### `html` (Scale-Aware HiDPI HTML/CSS/SVG)
`{ type = "html", width, height, html, css?, radius?, shadow?, dpr? }`
- Renders arbitrary Flexbox, CSS Grid, tables, code diffs, and inline SVGs (include `xmlns="http://www.w3.org/2000/svg"` on inline SVGs) into a cached GPU bitmap. Automatically inherits `scene.fonts` and `scene.fontFamily`.
- **Dynamic HiDPI (`computeHtmlPeakDpr`)**: when `dpr` is omitted, raster density scales automatically between `2` and `4` (capped at `4096 px` texture dimension) from peak layer scale, `+Z` perspective magnification, ancestor group scales, and peak camera zoom.
- **Explicit `dpr`**: setting `dpr` (`1..4`, still bounded by the `4096 px` texture cap) strictly pins rasterization density.

### `gradient` (WebGPU Analytical Lighting, Curl-FBM Light Leaks & Borders)
`{ type = "gradient", kind?, width, height, radius?, baseColor?, corners?, meshGrid?, meshGridTo?, meshMix?, meshKeyframes?, angle?, cx?, cy?, innerRadius?, outerRadius?, stops?, blobs?, blobBlend?, auroraNoise?, auroraStyle?, lightLeakStreak?, auroraScale?, auroraSpeed?, borderWidth?, borderColors?, borderAngle?, glow?, glowColor? }`
- `kind`: `"linear" | "radial" | "mesh" | "shader" | "bilinear"`. Leading `kind = "shader"` (or full-frame `mesh` blob) layers evaluate up to 32 simultaneous rotated elliptical Gaussian lobes per pixel in linear HDR WGSL with IGN de-banding.
- **`auroraStyle`**: `"harmonic" | "curl"` (default `"harmonic"`). Used when `auroraNoise > 0` (`0..1`, `auroraScale` default `1.0`, `auroraSpeed` default `0.35`): `"harmonic"` applies a C∞ multi-harmonic sine warp; `"curl"` applies a 3-octave divergence-free Curl-FBM domain warp for organic billowing light curtains.
- **`lightLeakStreak`**: `number` (`0..1`, default `0`). Stretches directional optical light-leak ribbons along each blob's primary `angle` with subtle prismatic modulation.
- **Per-blob (`[[layers.blobs]]` / `GradientBlob` / `LightBlob`)**: `{ from?, to?, x, y, radius?, radiusX?, radiusY?, angle?, falloff?, color, opacity?, emissive?, blend?, driftX?, driftY?, speed?, phase? }`. Blob `emissive` (`0..4.0`, default `0`) boosts linear HDR energy and multiplies with parent layer `emissive`.
- Avoid low-resolution `meshKeyframes` grids when recreating video lighting; use analytical `kind = "shader"` lobes instead.

```toml
[[layers]]
id = "curl-aurora"
type = "gradient"
kind = "shader"
width = 1280
height = 720
baseColor = "#040711"
blobBlend = "screen"
auroraStyle = "curl"
auroraNoise = 0.54
auroraScale = 0.86
auroraSpeed = 0.36
lightLeakStreak = 0.6

  [[layers.blobs]]
  x = 360
  y = 280
  radiusX = 760
  radiusY = 340
  angle = -16
  falloff = 1.75
  color = "#1D4ED8"
  emissive = 0.75
  opacity = 0.85
```

### `field` (Native WebGPU 3D Instanced Spheres & Audio-Reactive Geometry)
`{ type = "field", layout, shape?, count?, cols?, width?, height?, radius?, itemWidth?, itemHeight?, cornerRadius?, colors?, colorAxis?, glow?, innerGlow?, rimHighlight?, edgeBlur?, depthBokeh?, rotX?, rotY?, rotZ?, perspective?, depthFade?, amplitude?, envelope?, bands?, bandsSymmetric?, envelopeFps?, envelopeStart?, frequency?, speed?, phase?, seed?, symmetry?, minScale?, maxScale?, displace?, meridianGrid?, sphereStyle?, cavity?, gpu? }`
- `layout`: `"line" | "grid" | "ring" | "sphere" | "scatter"`.
- `shape`: `"pill" | "bar" | "circle" | "square" | "diamond" | "ring"`. Native GPU `"dots"` spheres render `"circle"`, `"ring"`, `"diamond"`, and `"square"` SDF particles (default `"circle"`).
- **`gpu`**: `boolean` (default `true` on WebGPU). Renders standalone top-level `layout = "sphere"` fields natively via the WebGPU instanced SDF sphere engine (`GpuFieldEngine`) directly into the linear HDR stage (`source-over`, `lighter`, `screen`) at 120+ fps. Falls back to Canvas 2D when `gpu = false`, inside nested groups, or when `clipRect`/`edgeFade`/`blurMask`/`reveal`/`motionBlur`/`rotateX`/`rotateY` are set.
- `sphereStyle`: `"dots" | "ribbon"` (default `"dots"`). `"ribbon"` builds a pole-free vertical-meridian dotted-ribbon audio orb with a hollow pitch-black interior `cavity` (`0..1`, clamped `0..0.85`, default `0.42`).
- `depthBokeh`: `number` (`0..1.5`; GPU defaults: `0.8` for `"ribbon"`, `0.55` for `"dots"`). Combines per-particle Z-depth optical bokeh with `layer.blur`, camera `focusDistance`/`aperture`, Fresnel rim glow, and `emissive` (`0..8.0`).
- Audio reactivity: supply 1D `envelope` (`number[]`) or multi-band `bands` (`number[][]`, `bandsSymmetric?`) sampled at `envelopeFps` (default `20` Hz) starting at `envelopeStart` (default `from ?? 0`).

```toml
[[layers]]
id = "audio-orb"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"
shape = "circle"
gpu = true
x = 640
y = 360
z = 0
radius = 160
cavity = 0.42
depthBokeh = 0.8
emissive = 0.85
colors = ["#60A5FA", "#34D399", "#FDE68A"]
colorAxis = "depth"
blendMode = "screen"
```

### `gpuParticles` (WebGPU Compute Particles & Morph Formations)
`{ type = "gpuParticles", preset?, width?, height?, count?, shape?, shardRatio?, shardShapes?, size?, shardSize?, stretch?, shardStroke?, palette?, shardPalette?, colorMode?, blend?, exposure?, curlStrength?, curlScale?, vortex?, repellerRadius?, repellerStrength?, gravity?, drag?, springStiffness?, springDamping?, turbulence?, burstImpulse?, seed?, targets?, interactive? }`
- `preset`: `"shards" | "vortex" | "nebula" | "fireworks" | "swarm" | "dissolve"` (default `"shards"`).
- `count`: `1_000..250_000` (default `80_000`; capped to `4_000` in Canvas 2D fallback).
- `shape` / `shardShapes`: `"spark" | "dot" | "soft" | "tri" | "square" | "diamond" | "ring" | "cross"`.
- `colorMode`: `"palette" | "source" | "velocity"` (default `"palette"`); `blend`: `"additive" | "alpha"` (default `"additive"`).
- `[[layers.targets]]` (`GpuParticleTarget`): `{ at, kind = "field" | "vortex" | "ring" | "figure8" | "text" | "image" | "html", transition = "morph" | "shatter" | "swirl", transitionDuration?, hold?, offsetX?, offsetY?, width?, height?, palette?, shardPalette?, colorMode?, burstImpulse?, radius?, innerRadius?, lobeSpread?, text?, fontSize?, fontWeight?, fontFamily?, letterSpacing?, lineHeight?, align?, maxWidth?, assetId?, fit?, html?, css?, htmlWidth?, htmlHeight?, dpr?, edgeWeight?, sampleThreshold?, keepBackground? }`.
- `[layers.interactive]`: `{ enabled?, mode = "repel" | "attract" | "vortex" | "swirl", radius?, strength?, dragBoost? }` (live web playback only; strictly ignored during deterministic MP4 export & CLI inspect).

### Other Built-In Primitives
- **`group`**: `{ type = "group", children: Layer[], staggerDelay? }` — relative coordinate container (supports `clipRect`, `edgeFade`, `z`, `rotateX`, `rotateY`, `blurMask`, `motionBlur`).
- **`stack`**: `{ type = "stack", direction = "row" | "column", gap?, padding?, staggerDelay?, children: Layer[] }` — auto-layout container.
- **`grid`**: `{ type = "grid", spacing, color, variant = "dots" | "lines", dotRadius?, lineWidth? }`.
- **`card` / `rect`**: `{ width, height, radius?, fill?, stroke?, strokeWidth?, shadow? }` (`card.fill` required; `shadow = { color, blur, offsetX?, offsetY? }`).
- **`circle`**: `{ radius, fill?, fillGradient?: [top, bottom], softEdge?, glow?, glowColor?, glowOpacity?, stroke?, strokeWidth? }`.
- **`text`**: `{ text, spans?, fontSize, fontWeight?, fontFamily = "sans" | "mono" | "rounded" | "pixel" | string, color, align?, baseline?, letterSpacing?, lineHeight?, maxWidth?, stagger = "none" | "word" | "line" | "char", staggerDelay?, staggerDuration?, staggerOffsetY?, visibleChars?, caret?, caretColor?, highlightProgress?, dimColor?, highlightSoftness?, highlightBlur?, glow?, glowColor?, strikethrough?, strikethroughColor? }`.
- **`counter`**: `{ value, prefix?, suffix?, decimals?, fontSize, fontWeight?, fontFamily?, color, align?, letterSpacing? }`.
- **`badge`**: `{ text, fill, color, stroke?, fontSize?, fontWeight?, dotColor?, paddingX?, paddingY?, radius? }`.
- **`callout`**: `{ text, subtext?, fill?, color?, subColor?, stroke?, accent?, pointer = "none" | "left" | "right" | "top" | "bottom", shadow? }`.
- **`keycap`**: `{ keys: string[], pressed?, theme = "light" | "dark" }`.
- **`path`**: `{ d?, points?: Array<[number, number]>, cornerRadius?, stroke, strokeWidth?, fill?, lineCap?, lineJoin?, dash?, draw?, pulse?, pulseColor?, pulseRadius?, arrowEnd?, arrowSize? }`.
- **`sparkline`**: `{ width, height, values: number[], stroke, strokeWidth?, fillTop?, fillBottom?, draw?, showEndDot?, gridLines?, gridColor? }`.
- **`barChart`**: `{ width, height, bars: Array<{ label, value, max, color, valueLabel? }>, progress?, stagger?, labelColor?, trackColor?, barHeight?, gap? }`.
- **`progressRing`**: `{ radius, thickness, progress, color, trackColor, label?, labelColor? }`.
- **`code`**: `{ width, height, title?, lines: string[], visibleChars?, highlightLine?, focusRange?: [start, end], theme = "dark" | "light", fontSize?, radius?, showDots?, shadow? }`.
- **`cursor`**: `{ waypoints: Array<{ t, x, y, click?, drag?, arc?, easing? }>, style = "classic" | "modern", showRipple?, pointerAngle?, size?, fill?, stroke?, rippleColor? }`.
- **`particles`**: `{ preset = "fire" | "smoke" | "embers" | "spores" | "aura" | "snow" | "rain", count?, spreadX?, spreadY?, speed?, windX?, size?, color?, colorEnd?, seed?, lifetime? }`.
- **`light`**: `{ kind = "torch" | "beam" | "shadow", color?, radius?, length?, angle?, sway?, speed?, intensity?, seed? }`.
- **`media`**: `{ assetId, width, height, radius?, stroke?, strokeWidth?, shadow?, fit = "cover" | "contain", mediaStart?, playbackRate?, chromeTitle?, chromeTheme = "light" | "dark" }`.
- **`wipe`**: `{ beforeAssetId, afterAssetId, beforeLabel?, afterLabel?, width, height, split, radius?, stroke?, shadow?, dividerColor? }`.

## Procedural Audio Shaders (`[audio]`)

Strictly optional (off by default), 100% procedural (zero audio files), and foley-only (no music, chords, or melodies). Runs on WebGPU WGSL compute (`@compute @workgroup_size(256)`) or Rust WASM.

| Field | Type / Range | Default | Notes |
|---|---|---|---|
| `enabled` | `boolean` | `false` | Enables procedural SFX in `[audio]` (overridable via CLI `--audio` / `--no-audio`) |
| `preset` / `presets` | `AudioShaderPreset` | `"auto"` | `"auto"` tracks `[shader]` & `[[shaderCues]]`. Presets: `clean`, `cinema`, `tiltShift`, `editorial`, `hd2d`, `crt16`, `gothic16`, `anamorphic`, `manhwa`, `cel90s`, `olympus`, `retro`. |
| `masterGain` | `0.0..1.5` | `0.85` | Master output trim (soft-limited) |
| `shaderGain` | `0.0..1.5` | `1.0` | Room/shader texture, focus sweeps, CRT/film air |
| `clickGain` | `0.0..1.5` | `1.0` | Cursor clicks & drag ticks |
| `keyboardGain` | `0.0..1.5` | `1.0` | Code typing keystrokes & `keycap` presses |
| `particleGain` | `0.0..1.5` | `1.0` | Stereo-panned `fire`, `smoke`, `embers`, `spores`, `aura`, `rain`, `snow`, `torch` beds |
| `motionGain` | `0.0..1.5` | `1.0` | Camera/3D-tilt whooshes, fast `path` slashes, flashes, UI ticks |
| `warmth` / `bitcrush` / `reverb` | `0.0..1.0` | preset | Analog saturation, 16-bit sample-hold crush, stereo early-reflections room mix |
| `lowpassHz` / `stereoWidth` / `sampleRate` | `1200..20000` / `0..1.5` / `48000` | preset | Tone low-pass cutoff, M/S stereo width, WAV/PCM sample rate |

## CLI Reference (`bebou-motion`)

| Command | Synopsis |
|---|---|
| `init` | `bebou-motion init [scene.toml]` — scaffold starter scene (`examples/html-bento.toml`) |
| `inspect` | `bebou-motion inspect [scene.toml\|json] [--demo <id>] [--at 0,2,4,6] [--cols 3] [--shutter 180] [--shader hd2d+crt16] [--no-webgpu] [--out sheet.png]` |
| `render` | `bebou-motion render [scene.toml\|json] [--demo <id>] [--take <dir>] [--fps 60\|120] [--from <sec>] [--to <sec>] [--resolution 720p\|1080p\|4k] [--scale <n>] [--quality high\|very-high] [--shutter 180] [--shader ...] [--audio\|--no-audio] [--audio-shader ...] [--audio-engine auto\|webgpu\|wasm] [--audio-out sfx.wav] [--audio-only] [--no-webgpu] [--out clip.mp4]` |
| `audio` | `bebou-motion audio [scene.toml\|json] [--demo <id>] [--from <sec>] [--to <sec>] [--shader ...] [--audio-shader ...] [--audio-engine auto\|webgpu\|wasm] [--out sfx.wav]` |
| `preview` | `bebou-motion preview [scene.toml\|json] [--demo <id>] [--port 4410]` — live hot-reloading WebGPU preview |
| `compare` | `bebou-motion compare <target.mp4> <candidate.mp4> [--from <sec>] [--to <sec>] [--fps 12] [--width <px>] [--window 3] [--worst 12] [--sheet diff.png] [--bokeh-sheet bokeh.png] [--stack stacked.mp4] [--json report.json]` |
| `demos` | `bebou-motion demos` — list built-in programmatic demos |

### Time-Range Slicing (`from` / `to`)
`exportSceneToMp4`, `exportSceneAudioToWav`, `renderSceneAudio`, and CLI `render` / `audio` (`--from <sec> --to <sec>`) slice any window out of a full scene while preserving full-timeline camera derivatives, particle continuity, shader cues, and 125 ms audio causality, emitting tracks starting at `t = 0` with `durationSec = toSec - fromSec`.

### 3-Pillar Video Comparator (`bebou-motion compare`)
Measures frame-aligned **Appearance (50%)** (`SSIM`, `Color L1`, `Sobel Edges`, `PSNR`), **Optics & Bokeh (18%)** (`640×360` `16×9` spatial focus/sharpness map detecting over-sharp missing bokeh vs over-blurred zones + localized highlight bloom/halation spread), and **Animation & Easing (32%)** (`MotionMap` spatial correlation, `16×9` block optical flow direction/speed agreement, and temporal easing velocity correlation). Optional outputs: `--sheet` (Target | Candidate | 4× Diff), `--bokeh-sheet` (Target | Candidate | Focus Diff: red = over-sharp / missing bokeh, cyan = over-blurred), `--stack` (stacked comparison MP4), and `--json`.
