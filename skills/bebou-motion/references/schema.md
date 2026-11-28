# bebou-motion Scene Schema Reference (v0.5)

Scenes can be authored in **TOML** (recommended for inline HTML/CSS via `"""..."""`) or **JSON**.

## Top-Level Fields

| Field | Type | Default | Notes |
|---|---|---|---|
| `id` | `string` | `"custom-scene"` | Used for default export filename |
| `title` | `string` | `"Custom Scene"` | Display title |
| `width` / `height` | `number` | `1280` / `720` | Even dimensions recommended for H.264 |
| `fps` | `number` | `60` | Supports `60` and `120` |
| `duration` | `number` | required | Total duration in seconds (`0.1..300`) |
| `background` | `string` | `"#F5F5F7"` | Hex color; also tints 3D WebGPU floor backdrop |
| `shutterAngle` | `number` | `180` | `0..360` degrees for 25-tap IGN motion blur |
| `shader` | `ShaderConfig` | `{ preset: "studio" }` | Optical, Pixel Art, and Japanese Anime WGSL controls |
| `camera` | `CameraKeyframe[]` | flat centered | `{ t, x, y, zoom, rotate?, tiltX?, tiltY?, focusBlur?, dof?, focusX?, focusY?, easing? }` |
| `layers` | `Layer[]` | required | Bottom-to-top render order (`fixed = true` ignores camera) |

## WebGPU Shader Presets & Controls (`[shader]`)

| Preset | Category | Key WebGPU Effects |
|---|---|---|
| `hd2d` | Game GPU | Crisp hi-bit pixel grid + horizontal tilt-shift diorama bokeh + volumetric god rays + HDR torch bloom |
| `gothic16` | Game GPU | Dark baroque 16-bit pixels + crushed obsidian shadows (`shadowInk`) + ember bloom + light shafts |
| `crt16` | Game GPU | 16-bit color grid + Sony PVM RGB phosphor aperture grille (`crtMask`) + 240p scanlines + barrel curve |
| `indiePixel` | Game GPU | Crisp modern hi-bit pixel art + vibrant jewel-tone palette + magic particle bloom |
| `manhwa` | Anime / PV | Crushed ink blacks + sharp Sobel linework + blazing electric cyan/violet aura (`halationTint = "cyan"`) + speed chroma |
| `cel90s` | Anime / PV | 1995 35mm Eastman cel film transfer: red/orange film-base halation (`halationTint = "crimson"`) + 35mm grain + cel ink |
| `olympus` | Anime / PV | Graphic-novel heavy black ink shadow crush (`shadowInk = 0.82`) + thick comic outlines + molten vermilion rim |
| `cinema` | Optical | 6-blade hex bokeh, 3D tilt floor shadows, whip-pan chromatic split, soft highlight bloom |
| `anamorphic` | Optical | 2:1 vertical oval bokeh, horizontal highlight streaks, barrel lens curvature, cool grade |
| `tiltShift` | Optical | Horizontal sharp focal band at `focusY` with top/bottom bokeh roll-off, warm grade |
| `editorial` | Optical | Organic 35mm monochrome grain, warm Kodak-inspired grade, soft halation |
| `retro` | Optical | Hardware 240p scanlines, CRT phosphor grille & barrel lens curve, phosphor bloom |
| `pixel16` / `pico8` / `gameboy` | Retro Palettes | 16-bit SNES, 16-color PICO-8, and 4-shade DMG Game Boy palettes + 4×4 Bayer dithering |
| `anime` / `animeNoir` | Cel / Anime | Smoothstep cel bands, warm Shinkai halation, or high-contrast monochrome manga ink |
| `studio` / `clean` | Optical | 25-tap IGN shutter blur, mild 3D inertial banking, micro-clarity |

Individual `[shader]` knobs override any preset:
- **Optics**: `bokehShape` (`"circle" | "hex" | "anamorphic" | "tiltShift"`), `grade` (`"neutral" | "warm" | "cool" | "mono"`), `dof` (`0..1`), `bloom` (`0..1`), `grain` (`0..1`), `chromatic` (`0..1`), `lensDistortion` (`-0.25..0.25`), `scanlines` (`0..1`), `vignette` (`0..0.35`), `clarity` (`0..0.5`), `inertialTilt` (`0..2`), `specular` (`0..1`).
- **Game GPU & Atmosphere**: `godRays` (`0..1` volumetric diagonal light shafts), `crtMask` (`0..1` PVM RGB phosphor grille), `shadowInk` (`0..1` graphic/gothic ink shadow crush), `pixelSize` (`0` or `2..12`), `pixelColors` (`3..16`), `pixelDither` (`0..1`), `pixelPalette` (`"none" | "snes" | "pico8" | "gameboy" | "amber"`), `pixelOutline` (`0..1`).
- **Anime & Film**: `animeInk` (`0..1`), `animeBands` (`0` or `3..8`), `animeHalation` (`0..1`), `halationTint` (`"warm" | "crimson" | "cyan" | "vermilion"`), `animeVibrance` (`0..1`).

## Animatable Properties & Easings

Any numeric animatable prop (`x`, `y`, `scale`, `rotate`, `opacity`, `draw`, `split`, `value`, `strikethrough`, `blur`) accepts either a static number OR keyframe array:
```toml
opacity = [
  { t = 0.0, value = 0 },
  { t = 0.35, value = 1, easing = "springSnappy" },
]
```

Easings: `linear`, `easeOutCubic`, `easeInOutCubic`, `easeOutExpo`, `easeInOutExpo`, `easeOutQuint`, `easeInOutQuint`, `minimumJerk`, `spring`, `springSnappy`, `springBouncy`, `springGentle`.

## Layer Types

- **`html`**: `{ id, type = "html", width, height, html, css?, radius?, shadow?, dpr? }` — 2× HiDPI `<foreignObject>` cached GPU bitmap. Use inline system fonts and inline SVGs (no external URLs).
- **`group`**: `{ id, type = "group", x?, y?, scale?, opacity?, staggerDelay?, children: Layer[] }` — relative coordinate container.
- **`stack`**: `{ id, type = "stack", direction = "row" | "column", gap?, padding?, staggerDelay?, children: Layer[] }` — auto-layout container.
- **`grid`**: `{ id, type = "grid", spacing, color, variant = "dots" | "lines" }`
- **`card` / `rect` / `circle`**: geometric primitives with 3-tier layered shadows (`shadow = { color, blur, offsetY }`).
- **`text`**: `{ text, fontSize, fontWeight?, fontFamily = "sans" | "mono" | "rounded", color, align?, letterSpacing?, stagger = "none" | "word" | "line" | "char", blur?, strikethrough?, strikethroughColor? }`
- **`counter`**: `{ value, prefix?, suffix?, decimals?, fontSize, color }`
- **`badge` / `callout` / `keycap`**: UI chips, dark/light floating callouts with directional `pointer`, tactile depressing keyboard keys.
- **`path`**: `{ points: [[x,y], ...], cornerRadius?, stroke, strokeWidth?, draw?, pulse?, pulseColor?, arrowEnd? }` (90° SmoothStep orthogonal routing or SVG `d`).
- **`sparkline` / `barChart` / `progressRing`**: animated data visualizations.
- **`code`**: `{ width, height, title?, lines: string[], visibleChars?, highlightLine?, focusRange?, theme = "dark" | "light" }`
- **`cursor`**: `{ waypoints: [{ t, x, y, click?, drag?, arc? }], size?, fill?, stroke?, rippleColor? }`
- **`media` / `wipe`**: captured PNG/SVG/MP4 assets and animated Before/After split wipes.
