# bebou-motion Feature Wishlist & Backlog

Living backlog of engine, shader, audio, and authoring features discovered while building demos, flagship showcases, and real-world video recreations.

> **Legend:** Impact (`High` / `Med` / `Low`) · Effort (`S` / `M` / `L`)

## Shipped in v1.0 (HDR + WebGPU 3D/Optics upgrade)

- [x] **Linear `rgba16float` HDR pipeline + resolution-adaptive 5/6/7-level Dual-Kawase bloom + midtone-preserving AgX/ACES highlight rolloff + per-layer `emissive`** — eliminates 8-bit highlight clipping/sage-dullness and delivers wide cinema halation across lights, dots, orbs, and glowing UI cards while keeping light-mode `#FFFFFF`/`#F5F5F7`/`#1D1D1F` bit-exact.
- [x] **Native WebGPU 3D instanced `FieldLayer` (`sphereStyle = "ribbon"` / `"dots"`) with continuous per-particle depth bokeh & Fresnel rim glow** — replaces Canvas 2D projection bottlenecks with GPU 3D audio-reactive spheres running at 120+ fps with real Z-depth bokeh.
- [x] **Real 2.5D/3D layer space (`z`, `rotateX`, `rotateY`, `perspective`) + per-pixel focal-plane Depth-of-Field (`focusDistance`, `aperture`)** — hardware WebGPU quad compositing with lazy linear mipmap pyramids and 20–32 tap Vogel circular bokeh so tilted cards and 3D fly-throughs rack-focus cleanly with zero aliasing.
- [x] **True GPU per-layer velocity motion blur** — adaptive 17–33 tap directional velocity shader with smooth zero-taper shutter window and decoupled R2 bokeh sampling, replacing discrete Canvas 2D alpha-stamping ghosts.
- [x] **Curl-FBM organic light-leak backdrop + spatial gradient/blur masks + dynamic scale-aware HiDPI HTML/SVG rasterization** — richer non-elliptical light curtains, smooth directional blur/opacity masks (`blurMask`), and crisp zoomed HTML/SVG layers up to 4096px.

## Discovered wishlist (for user prioritization)

### Visual & WebGPU optics

| Idea | Impact | Effort | Why it helps / where discovered |
| --- | :---: | :---: | --- |
| **True multi-pass Gaussian/Bokeh gather DoF with near-field foreground bleed** | High | L | Per-pixel focal-plane DoF handles mid/far planes cleanly; adding foreground near-field dilation prevents hard silhouettes when an out-of-focus foreground card crosses a sharp background. |
| **Anamorphic lens flare & ghosting pass (`flareIntensity`, `flareThreshold`)** | Med | M | Horizontal blue/amber optical lens flares triggered automatically by HDR emissive peaks (`emissive > 2.0`), great for sci-fi, hardware launches, and anime PVs. |
| **Native WebGPU SDF text & rounded-rect renderer** | High | L | Eliminates Canvas 2D text rasterization overhead on kinetic typography zoom-throughs (`scale 0.4 -> 8.0`) so extreme letter fly-throughs (like `"own"` portal) stay infinitely crisp at 4K. |
| **Track mattes & arbitrary layer alpha/luma masks (`maskLayer = "id"`)** | High | M | Use any text, path, or shape layer as a live animated clipping/luma matte for video, lighting shaders, or HTML cards (e.g., light sweeping *inside* giant headline letters). |
| **Chromatic lens breathing & edge dispersion (`edgeChromatic`)** | Med | S | Subtle radial R/B color fringing proportional to `focusDist` at the frame edges (separate from velocity-driven chromatic aberration) for authentic cinema glass character. |
| **Film halation physical red-channel scatter in linear HDR** | Med | S | Moving `cel90s` / `editorial` halation into the linear HDR Kawase pyramid produces true Kodak 2383 film-base glow instead of 8-bit additive tinting. |
| **Custom user WGSL fragment shader layers (`type = "shader"`, inline `wgsl = """..."""`)** | High | M | Lets advanced users and agents drop bespoke procedural backgrounds, fluid sims, or stylized transitions directly in TOML without touching engine TypeScript. |
| **Programmable Photoshop blend modes on WebGPU 2.5D quads (`overlay`, `soft-light`, `color-dodge`)** | Med | S | Hardware `source-over`, `lighter`, `screen`, and `multiply` are now live on 2.5D quads; adding ping-pong destination-read passes unlocks `overlay` and `soft-light` on tilted HDR glass cards. |
| **Nested & clipped GPU 3D `FieldLayer` spheres via WebGPU scissor/stencil masks** | Med | M | Standalone top-level 3D spheres now run natively in `GpuFieldEngine`; supporting clipped/nested `GroupLayer` spheres (like Act 6 Option cards in `ai-studio-tts`) would remove the remaining Canvas 2D orb fallback. |
| **Pure WGSL vertex/compute 3D sphere displacement (`FieldLayer` > 10k nodes)** | Med | M | Moves the 3D sphere projection and harmonic/FFT displacement from CPU instance packing into a GPU compute/vertex pass for ultra-dense 20,000+ node audio clouds at 120 fps. |
| **Per-cue smooth `toneMap` crossfade (`agx` ↔ `aces`)** | Low | S | Blend AgX and ACES highlight rolloff curves smoothly across `shaderCues` fade windows instead of switching at `alpha >= 0.5`. |
| **Per-lobe `auroraNoise` / `auroraStyle` / `lightLeakStreak` in `GpuLightingEngine`** | Med | S | Lets a single backdrop mix smooth static light washes and turbulent curl-FBM light curtains without cross-warping all lobes globally. |
| **Pre-allocated typed arrays for Dual-Kawase & GPU quad uniform writes** | Low | S | Reuse per-slot `Float32Array` scratch buffers instead of allocating per pass/frame to eliminate minor GC churn during long 4K 120 fps exports. |
| **Decoupled HDR `bloomBoost` (chroma-preserving bloom without AgX desaturation)** | High | M | A per-layer `bloomBoost` feeding only the Dual-Kawase threshold pass (without over-exposing direct pixel RGB) lets vivid neon flashes and indicator dots bloom strongly without washing toward white or fogging crisp SDR UI cards (`bloomThreshold < 1.0`). |
| **Selective `rimEmissive` / `borderEmissive` on `HtmlLayer` & `CardLayer`** | High | S | Lets dark-glass Bento/HUD cards emit HDR border glow without over-blooming white body text or duplicating sibling `rect` layers with synced `x/y/z/rotateX/Y` keyframes. |
| **Nested child GPU promotion inside `GroupLayer` (`z`, `emissive`, `blurMask`, `gpu` fields)** | High | M | Promotes individual children inside groups to GPU HDR/DoF/blur passes without forcing authors to flatten grouped UI stacks (`Option` cards, voice lists, floating badges) to top-level layers. |
| **Animatable & radial/linear-gradient `blurMask` + safe-padding option** | High | M | Keyframed mask widths/radii plus angled/radial masks and automatic glyph padding prevent `blurMask` from clipping tight measured text edges or over-blurring dynamic waveforms. |
| **Tilt-shift / angled focal plane (`camera.focusTiltX`, `camera.focusTiltY`)** | Med | M | Produces physically continuous left-to-right lens bokeh across angled 2.5D UI planes without combining manual `z` and `blurMask` approximations. |
| **Animatable color/palette keyframes on `FieldLayer` & `LightBlob`** | High | M | Morphing a 3D orb's palette smoothly over time currently requires duplicating the layer and crossfading `opacity`; native color-stop timeline morphing cuts scene TOML length by ~60%. |
| **3D Ribbon Orb meridian span & pole shaping (`meridianSpan`, `domeFlatten`)** | Med | S | Gives explicit artistic control over vertical equator-to-equator ribbon sweep vs tilted crown caps on audio-reactive WebGPU spheres. |
| **Per-layer `ignoreDof` & screen-space `fixed = true` support on `gpuParticles`** | Med | S | Lets world-space captions stay tack-sharp during heavy 2.5D rack-focus without `z`/scale compensation, and prevents `fixed = true` `gpuParticles` layers from being silently skipped in `compositor.ts`. |

### Motion, physics & layout

| Idea | Impact | Effort | Why it helps / where discovered |
| --- | :---: | :---: | --- |
| **Physics spring/follow constraints (`follow = "layerId"`, `stiffness`, `damping`)** | High | M | Lets callouts, glows, and secondary cards trail a primary card or cursor automatically with spring lag instead of duplicating hand-aligned keyframes. |
| **Bezier motion paths for any layer (`motionPath = "M ..."`, `orientToPath = true`)** | Med | M | Smooth curved entrances for UI cards, particles, and camera targets without sampling 12 Hz linear waypoints. |
| **Per-character 3D text transforms (`charRotateX/Y`, `charZ`, `charBlur`)** | Med | M | Unlocks cinema title-sequence text reveals where individual letters rotate in 3D space and resolve into focus on a staggered wave. |
| **Auto-layout / anchor-relative positioning (`pinTo = "layerId"`, `anchor`)** | Med | M | Prevents pixel-alignment drift between captions, indicator dots, and cards when resizing between 16:9, 9:16 vertical, and 1:1 social exports. |
| **Responsive aspect-ratio presets (`16:9`, `9:16`, `1:1`) in CLI `--aspect`** | High | M | Re-export any flagship landscape TOML directly for X/Reels/Shorts with safe-zone framing. |
| **Optional 2.5D Z-perspective scale/XY compensation (`zCompensate`)** | Med | S | Counteracts `persp / (persp - z)` magnification when elevating cards in `z` so strict Apple-Bento grids can rack-focus cleanly without manual margin nudging. |
| **Half-open `[from, to)` layer interval option (`exclusiveEnd`)** | Med | S | Prevents 1-frame double-draws on exact cut boundaries (`from <= t <= to`) when chaining adjacent cards, titles, or rapid timestamp counters. |

### Audio & media

| Idea | Impact | Effort | Why it helps / where discovered |
| --- | :---: | :---: | --- |
| **Audio-reactive binding syntax in TOML (`audioBand = "low|mid|high|rms"` on any animatable prop)** | High | M | Drive `emissive`, `scale`, `camera.zoom`, `bloom`, or light lobe `opacity` directly from an external audio track or procedural SFX stem without pre-baking JSON envelopes. |
| **External audio track muxing & beat/onset extraction in CLI (`--soundtrack track.mp3`)** | High | S | One-command `bebou-motion render scene.toml --soundtrack voice.mp3` that both extracts real 1D FFT envelopes for `FieldLayer` AND muxes AAC audio cleanly into the exported MP4. |
| **Video/GIF `<video>` texture layer support in CLI & browser (`type = "video"`)** | Med | M | Enables hybrid product launches combining short real screen recordings or gameplay clips inside 2.5D tilted GPU mockups with HDR shadows and DoF. |
| **Procedural audio synthesis for `FieldLayer` & `PathLayer.pulse` in `audioTimeline.ts`** | Med | M | Emits subtle spatial harmonic air beds driven by `FieldLayer` amplitude/envelopes and crisp micro-ticks on animated connector pulses so generative audio & architecture scenes sound alive automatically. |
| **Friendly `AudioShaderPreset` aliases (`studio`, `synth`, `anime`, `tactile`) + parse warnings** | Low | S | Eliminates silent fallbacks when scene authors write intuitive preset aliases in TOML `[audio]`. |

### Authoring, CLI & Studio DX

| Idea | Impact | Effort | Why it helps / where discovered |
| --- | :---: | :---: | --- |
| **Scene linter & WPM/contrast/overlap validator (`bebou-motion lint scene.toml`)** | Med | S | Catches missing fonts, overly fast reading speeds (>180 WPM), clipped text, off-screen layers, and low-contrast overlays before rendering. |
| **Optical-flow & bokeh regression suite in CI (`compare` golden thresholds)** | Med | S | Locks quality gates for `ai-studio-tts` and flagship scenes so engine shader refactors never silently regress optics or animation curves. |
| **Timeline keyframe scrubber & live 3D camera orbit handle in Studio** | Med | M | Interactive visual inspection of 2.5D layer `z` placement and focal plane (`focusDistance`) directly inside `motion.bebou.app`. |
| **TOML scene includes / reusable macros (`[[templates]]` or `include = "..."`)** | Med | M | Cuts boilerplate in long multi-act scenes (like 90s launches) by sharing repeated card/caption/flash templates across acts. |
| **Strict WebGPU `uncapturederror` fail-fast flag in CLI `inspect` / `render`** | High | S | Fail CLI renders immediately on any WGSL compile or WebGPU validation error instead of silently skipping a pass, making shader iteration and CI catching instant. |
| **WGSL static lint test in CI (`npm test`)** | Med | S | Scan all embedded WGSL template strings in `src/*.ts` to catch cross-platform spec footguns (such as inverted `smoothstep(a, b, x)` where `a >= b`, or non-uniform `textureSample`) before hitting Vulkan/D3D12/Firefox Naga. |
| **CLI `inspect --frames <n>` evenly-spaced shorthand** | Med | S | Discovered independently during both flagship and demo builds: passing `--frames 9` as shorthand for `N` evenly distributed timestamps across `duration` streamlines rapid visual inspection loops. |
