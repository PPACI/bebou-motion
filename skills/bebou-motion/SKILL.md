---
name: bebou-motion
description: Author, inspect, and render high-performance 60/120fps programmatic videos using bebou-motion (TOML/JSON + inline HTML/CSS layers + WebGPU 3D/optical shaders + WebCodecs MP4 export). Use when building product launch reels, changelogs, technical explainers, animated UI demos, or hybrid screen-capture showcases.
---

# bebou-motion Agent Skill

`bebou-motion` is the 80/20 programmatic video engine built for fast agent iteration: **one `.toml` or `.json` file**, **inline HTML/CSS Grid & Flexbox**, **single-pass WebGPU WGSL optics** (3D tilt, 2-tier floor shadows, 25-tap IGN shutter blur, Vogel disk DoF), and **WebCodecs hardware H.264 MP4 export** in ~3.5 seconds — zero React scaffold, zero webpack, zero FFmpeg CPU spin.

## Fast Agent Iteration Loop

Never guess layout coordinates blindly. Use the sub-second GPU `inspect` loop before final MP4 render:

```bash
# 1. Scaffold or write a TOML scene
npx bebou-motion init demo.toml

# 2. Sub-second GPU contact sheet (inspect spacing, alignment, camera framing, 3D tilt)
npx bebou-motion inspect demo.toml --at 0.2,2.0,4.0,6.0 --cols 2 --out sheet.png

# 3. Read sheet.png, fix any overlap/misalignment, re-inspect, then export final H.264 MP4 (720p / 1080p / 4K)
npx github:PPACI/bebou-motion render demo.toml --fps 60 --resolution 4k --shader cinema --out clip.mp4

# Built-in 30s 4K flagship reel or combined shaders (`+`)
npx github:PPACI/bebou-motion render --demo motion-flagship-reel --resolution 4k --out flagship-4k.mp4
npx github:PPACI/bebou-motion render --demo indie-game-trailer --resolution 4k --shader hd2d+crt16 --out game-combined.mp4
```

Note: `fixed = true` layers (HUDs, titles, captions, Boss HP bars, letterboxes) composite natively at full output resolution (`1080p` / `4K`) on top of the WebGPU shader pass so text stays tack-sharp even over `hd2d`, `crt16`, `tiltShift`, or `olympus` worlds.

Live interactive hot-reload studio:
```bash
npx bebou-motion preview demo.toml --port 4410
```

## Choosing the Right Layer Strategy

| What you want to show | Best layer primitive |
|---|---|
| Complex UI cards, dashboards, tables, PR code diffs, modals, multi-line typography | `type = "html"` (inline CSS Grid/Flexbox in triple-quoted TOML `"""..."""`, rasterized once at 2× Retina) |
| Live-changing numbers, graphs, or connectors overlaid on HTML cards | `counter`, `sparkline`, `barChart`, `progressRing`, `path` inside the same `group` |
| Kinetic headlines, strikethrough replacements | `text` (`stagger = "word" \| "line" \| "char"`, `strikethrough`, `blur`) |
| Realistic mouse interaction & clicks | `cursor` (organic cubic-Bézier wrist curves, elevation-coupled shadow, click sparks & ripples) |
| Moving fire, smoke, embers, aura, snow, lights & shadows | `particles` (`fire`, `smoke`, `embers`, `spores`, `aura`, `snow`, `rain`) + `light` (`torch`, `beam`, `shadow`) so static art/plates stay genuinely alive |
| App screen capture without cursor jitter | `media` + `wipe` (before/after split) fed from a cursor-less `take/` directory |

## Combinable WebGPU Shaders & Per-Scene `[[shaderCues]]`

Set `[shader]` with a single `preset`, combine multiple presets with `presets = ["hd2d", "crt16"]` (or CLI `--shader hd2d+crt16`), or switch shaders per act using `[[shaderCues]]`:

- **Game-GPU**: `hd2d` (hi-bit pixels + tilt-shift diorama + animated god rays), `crt16` (Sony PVM RGB phosphor grille + 240p scanlines), `gothic16` (crushed obsidian + ember shafts), `indiePixel`.
- **Anime & Stylized**: `manhwa` (crushed ink + cyan-violet aura), `cel90s` (1995 35mm red-halation film), `olympus` (heavy ink shadows + vermilion rim).
- **Optical cinema**: `cinema`, `anamorphic`, `tiltShift`, `editorial`, `retro`, `studio` *(default)*, `clean`.

Camera keyframes support **3D perspective & rack-focus pulls**:
```toml
[[camera]]
t = 0.0
x = 640
y = 360
zoom = 1.0
tiltX = 6.0      # 3D pitch (degrees) -> enables analytical 2-tier WebGPU floor shadows
tiltY = -10.0    # 3D yaw (degrees)
focusBlur = 0.85 # Rack-focus blur pulling crisply to 0.0
dof = 0.15       # Vogel disk peripheral bokeh
```

## Anti-AI-Slop Craft Rules

1. **Movement in the first 0.2s**: open with a gentle 3D tilt settle, rack-focus pull, or staggered word reveal — never a static slide.
2. **Light mode Apple Bento default**: flat `#FFFFFF` cards, `#F5F5F7` canvas, `#18181B` dark anchor card for the main payoff, restrained accents (`#FFD23F`, `#D3336A`, `#17754A`). Zero neon glow, zero rainbow gradient text.
3. **Budget reading holds**: give every key metric, headline, or diff 1.2–1.8s of calm hold after settling before panning away.
4. **Always inspect visually**: run `bebou-motion inspect` and read the PNG before delivering the final MP4.

See [references/schema.md](references/schema.md) for the complete TOML/JSON schema and all layer types.
