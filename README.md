# bebou-motion

**80% of programmatic video, 20% of the machinery, 10× faster agent iteration.**

An open-source, agent-first video engine powered by **TOML/JSON + inline HTML/CSS layers**, **Canvas 2D**, **WebGPU (WGSL) motion blur**, and **WebCodecs hardware H.264 MP4 export** (`mediabunny`).

Live studio & interactive WebGPU docs: **[motion.bebou.app](https://motion.bebou.app)** · **[motion.bebou.app/docs](https://motion.bebou.app/docs)**

## Why

Heavy programmatic video frameworks require a full React bundler, headless DOM screenshot loops, and CPU FFmpeg. In an AI agent loop (generate → render → inspect → iterate), waiting 25 seconds per render kills velocity.

`bebou-motion` combines the best of both worlds:

- **TOML or JSON + inline HTML/CSS (`type = "html"`)**: agents author complex Flexbox, CSS Grid, tables, code diffs, and custom UI cards in plain triple-quoted TOML blocks — zero React scaffold, zero bundler. Each HTML layer rasterizes once at 2× HiDPI into a GPU texture.
- **Nested `group` & `stack` containers**: move, scale, and spring whole multi-pane interfaces as one unit, or overlay live high-FPS Canvas sparklines, counters, and cursors directly on top of HTML/CSS layouts.
- **WebGPU directional + zoom motion blur**: 13-tap Gaussian WGSL shader driven analytically from `camera(t)` velocity and `shutterAngle` (`180°` default).
- **Hardware MP4 export in ~3.5s (110–188 fps)**: encodes directly via `WebCodecs` + `mediabunny` (`fastStart: 'in-memory'`) — works in the CLI and 100% client-side in `motion.bebou.app` with zero backend.

## Quickstart (CLI)

```bash
# Run directly via npx (or install globally)
npx github:PPACI/bebou-motion init demo.toml
npx github:PPACI/bebou-motion inspect demo.toml --out sheet.png
npx github:PPACI/bebou-motion preview demo.toml --port 4410
npx github:PPACI/bebou-motion render demo.toml --fps 60 --shader cinema --out clip.mp4

# Built-in showcases (or export any time slice in seconds with --from / --to)
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --resolution 4k --out flagship-60s-4k.mp4
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --from 29 --to 34 --audio --out act4-slice.mp4
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --audio --out flagship-sfx.mp4
npx github:PPACI/bebou-motion render --demo indie-game-trailer --resolution 4k --shader hd2d+crt16 --out ashen-crown-combined.mp4
npx github:PPACI/bebou-motion render --demo indie-game-trailer --shader hd2d --out ashen-crown-hd2d.mp4
npx github:PPACI/bebou-motion render --demo anime-pv-trailer --shader manhwa+anamorphic --out eclipse-manhwa.mp4
npx github:PPACI/bebou-motion render --demo anime-pv-trailer --shader cel90s+tiltShift --out eclipse-90s-cel.mp4
npx github:PPACI/bebou-motion render --demo webgpu-cinema --out cinema.mp4

# Procedural Audio Shaders (zero assets, no music — separated WAV or muxed AAC)
npx github:PPACI/bebou-motion audio --demo motion-flagship-reel --out sfx.wav
npx github:PPACI/bebou-motion audio --demo motion-flagship-reel --from 29 --to 34 --out act4-sfx.wav
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --no-audio --audio-out sfx.wav --out video-silent.mp4
```

## Procedural Audio Shaders (WebGPU Compute + Rust WASM)

`bebou-motion` synthesizes **100% procedural foley & tactile SFX** (zero audio files, zero samples, **strictly no music/melodies**) directly on a **WebGPU WGSL Compute Shader** (`@compute @workgroup_size(256)`) or compiled **Rust WebAssembly DSP** backend:

- **Strictly optional**: disabled by default unless `[audio] enabled = true`, `--audio`, or the Studio `Sound` toggle is active.
- **Coupled to visual `[shader]` & `[[shaderCues]]` (`preset = "auto"`)**: automatically mirrors visual cues (`clean`, `cinema`, `tiltShift`, `editorial`, `hd2d`, `crt16`, `gothic16`, `anamorphic`, `manhwa`, `cel90s`, `olympus`, `retro`) and combines stacked presets (`hd2d+crt16`).
- **Scene-driven foley**: cursor clicks/drags, realistic thinned typing & keycaps, fast slashes, cut flashes, pixel-HUD UI ticks, camera/3D-tilt aerodynamics, and continuous stereo-panned particle/light beds (`fire`, `smoke`, `embers`, `spores`, `aura`, `rain`, `snow`, `torch`).
- **Separated WAV workflow**: pass `--audio-out sfx.wav` alongside `--no-audio` to export a silent MP4 plus a lossless 48 kHz 16-bit stereo WAV SFX track ready for downstream music mixing.

## WebGPU Optical, Game-GPU & Anime-Film Pipeline (v0.8)

Single-pass WGSL shader running live at 1080p / 4K VSync (60–340 Hz) and exporting H.264 MP4s at 120+ fps on Apple Silicon:

- **Combinable presets (`presets = ["hd2d", "crt16"]` or `--shader hd2d+crt16`)**: layer multiple shader presets non-destructively (e.g. HD-2D volumetric god rays + tilt-shift diorama combined with Sony PVM CRT scanlines, or Manhwa aura + 2:1 Anamorphic bokeh), and override any individual parameter on top.
- **Per-act timeline shader switching (`[[shaderCues]]`)**: switch or combine shaders per shot across a multi-scene trailer (with optional `fade` crossfade and per-cue `background`) inside a single TOML file.
- **Game-GPU presets (`hd2d`, `gothic16`, `crt16`, `indiePixel`)**: HD-2D hi-bit pixel grid combined with tilt-shift diorama bokeh, animated volumetric god rays, Sony PVM RGB phosphor aperture grille + 240p scanlines, dark baroque crushed shadows, and HDR torch/spell bloom.
- **Anime & Stylized presets (`manhwa`, `cel90s`, `olympus`, `anime`, `animeNoir`)**: 1995 35mm Eastman red/amber film-base halation + grain, Korean manhwa electric cyan/violet action aura + speed chroma, and graphic-novel heavy pitch-black ink shadow crushing + molten vermilion rim lighting.
- **Optical cinema presets (`cinema`, `anamorphic`, `tiltShift`, `editorial`, `retro`, `studio`, `clean`)**: 3D perspective stage homography + 2-tier analytical floor shadows, 25-tap IGN shutter motion blur, and 4 optical bokeh kernels.

## Agent Skill

Install the official skill for Claude Code, Antigravity, Cursor, or Codex directly from GitHub:

```bash
npx skills add PPACI/bebou-motion
```

Skill source: [`skills/bebou-motion/SKILL.md`](./skills/bebou-motion/SKILL.md) and [`skills/bebou-motion/references/schema.md`](./skills/bebou-motion/references/schema.md).

## Declarative Scene Format

```json
{
  "id": "hello-motion",
  "title": "Hello Motion",
  "width": 1280,
  "height": 720,
  "fps": 60,
  "duration": 5,
  "background": "#F5F5F7",
  "shutterAngle": 180,
  "camera": [
    { "t": 0, "x": 640, "y": 360, "zoom": 1.15 },
    { "t": 1, "x": 640, "y": 360, "zoom": 1.0, "easing": "springGentle" }
  ],
  "layers": [
    {
      "id": "headline",
      "type": "text",
      "x": 640,
      "y": 310,
      "text": "Motion from code.",
      "fontSize": 76,
      "fontWeight": 800,
      "color": "#18181B",
      "align": "center",
      "stagger": "word",
      "staggerDelay": 0.07
    }
  ]
}
```

## Built-in Primitives

| Category | Layer types |
|---|---|
| Layout & shapes | `grid`, `card`, `rect`, `circle`, `badge` |
| Typography | `text` (word/line/char stagger, focus blur resolve, animated strikethrough), `counter` (rolling tabular numerals) |
| Data & vectors | `path` (SVG `d` + 90° rounded SmoothStep polylines, animated draw, moving pulses, arrows), `sparkline`, `barChart`, `progressRing` |
| Atmosphere & VFX | `particles` (`fire`, `smoke`, `embers`, `spores`, `aura`, `snow`, `rain` — deterministic per-frame), `light` (`torch` flickering firelight, `beam` sweeping volumetric sunbeam, `shadow` drifting cloud/smoke shadows) |
| Dev & Screen Studio | `code` (syntax highlighting, typing, animated active-line focus), `cursor` (minimum-jerk arcs, click ripples), `callout`, `keycap`, `media`, `wipe` (before/after split) |

## Hybrid Capture (`take/`)

Instead of burning cursor movements into a screen recording, capture raw cursor-less keyframes/clips plus an `events.json` log, then call `autoChoreographTake(manifest)` (or compose manually) to add spring camera zooms, synthetic cursor paths, and floating callouts at 60 or 120 fps.

## License

MIT
