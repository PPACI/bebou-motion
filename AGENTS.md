# Notes for agents

Open-source programmatic motion-graphics engine (`bebou-motion`): TOML/JSON scenes, Canvas 2D vector/HTML layers, WebGPU WGSL lighting/optical/particle shaders, procedural audio foley, and WebCodecs MP4 export.

- English only across all code, docs, tests, scene examples, and commit messages.

## Check command

- `npm run ci` (`tsc --noEmit && vitest run && npm run build`)

## Changelog

- Maintain `CHANGELOG.md` (Keep a Changelog format) with an `## [Unreleased]` section updated in the same change for every user-facing feature, TOML schema addition, notable fix, or measured performance/fidelity improvement.

## Rendering integrity (no low-resolution shortcuts)

- Never use low-resolution raster/grid shortcuts (such as sampling a reference video into a coarse color grid like `meshKeyframes`, baking reference frames into textures, or upscaling low-resolution 2D bitmaps like a 64×64 orb grid) to inflate visual-similarity scores when recreating a video. That is considered cheating and produces visible pixelation and block artifacts.
- All lighting, glows, flares, and aurora backdrops must be rendered with mathematically smooth analytical shaders (WebGPU WGSL lighting / smooth gradients / analytical light lobes) with proper dithering so they stay banding-free and crisp at 720p, 1080p, and 4K.
- All foreground graphics, typography, waveforms, and 3D audio orbs must be crisp vector, HTML/SVG, or analytical GPU geometry driven by explicit animation curves and (when audio-reactive) real 1D audio envelopes/spectra — never sampled 2D video bitmaps.
