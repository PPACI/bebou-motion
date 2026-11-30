import { springTo } from '../timeline.js';
import type { Layer, MotionScene } from '../types.js';
import { DEFAULT_GAME_TRAILER_ASSETS } from './indieGameTrailer.js';

export const DEFAULT_FLAGSHIP_REEL_ASSETS: Record<string, string> = {
  ...DEFAULT_GAME_TRAILER_ASSETS,
};

function shaderTagPill(
  id: string,
  from: number,
  to: number,
  kicker: string,
  spec: string,
  accent: string
): Layer {
  return {
    id,
    type: 'group',
    fixed: true,
    from,
    to,
    x: 44,
    y: 68,
    opacity: [
      { t: from, value: 0 },
      { t: Math.min(to, from + 0.2), value: 1, easing: 'easeOutCubic' },
      { t: Math.max(from, to - 0.18), value: 1 },
      { t: to, value: 0 },
    ],
    children: [
      {
        id: `${id}-bg`,
        type: 'card',
        x: 0,
        y: 0,
        width: 500,
        height: 42,
        radius: 10,
        fill: 'rgba(10, 10, 16, 0.90)',
        stroke: accent,
        strokeWidth: 1.5,
      },
      {
        id: `${id}-dot`,
        type: 'circle',
        x: 20,
        y: 21,
        radius: 5,
        fill: accent,
      },
      {
        id: `${id}-kicker`,
        type: 'text',
        x: 34,
        y: 21,
        text: kicker,
        fontSize: 12.5,
        fontWeight: 800,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: accent,
        align: 'left',
        baseline: 'middle',
      },
      {
        id: `${id}-spec`,
        type: 'text',
        x: 144,
        y: 21,
        text: spec,
        fontSize: 14,
        fontWeight: 700,
        fontFamily: 'mono',
        color: '#FFFFFF',
        align: 'left',
        baseline: 'middle',
      },
    ],
  };
}

/**
 * "BEBOU MOTION — 73s 4K Multi-Scene Flagship Trailer"
 *
 * Paced for comfortable human on-screen reading (~130–160 WPM + visual scan holds),
 * showcasing clean cinematographic developer & product motion design, Game-GPU HD-2D & CRT,
 * and Procedural Audio Shaders with separated 48 kHz WAV SFX stem export:
 *   Act 1 (0.0–8.0s)    Clean cold open + live-typing `flagship.toml` (`clean`)
 *   Act 2 (8.0–18.5s)   Clean Code + Native Inline HTML/CSS Release Card (`cinema` 3D)
 *   Act 3 (18.5–29.0s)  Clean Live GitHub PR Diff, AI Code Review & Merge (`tiltShift` -> `editorial`)
 *   Act 4 (29.0–36.0s)  Indie Game HD-2D Cathedral with burning fire, smoke & sunbeams (`hd2d`)
 *   Act 5 (36.0–43.5s)  16-Bit Sony PVM CRT -> live combined stack (`crt16` -> `["hd2d", "crt16"]`)
 *   Act 6 (43.5–54.0s)  Clean Apple-Bento Web UI, 4K VSync cursor & 200 fps benchmarks (`anamorphic`)
 *   Act 7 (54.0–67.0s)  Procedural Audio Shaders & Separate SFX WAV Stem (`clean` -> `cinema`)
 *   Act 8 (67.0–73.0s)  Clean cinematographic `motion.bebou.app` closing lockup (`cinema`)
 */
export function createFlagshipReelScene(assetOverrides?: Record<string, string>): MotionScene {
  const assets = { ...DEFAULT_FLAGSHIP_REEL_ASSETS, ...assetOverrides };

  // Act 2: Inline HTML/CSS Release Card rasterized at 3x-4x HiDPI
  const htmlPreviewMarkup = `
    <div class="card">
      <div class="top">
        <div class="brand">
          <span class="dot"></span>
          <span>Live HTML / CSS Layer</span>
        </div>
        <span class="pill">4K HiDPI Texture</span>
      </div>
      <div class="title">Ship interactive product UI right from TOML.</div>
      <div class="sub">Real Flexbox, CSS Grid, crisp typography &amp; inline SVG — rasterized once onto WebGPU with zero React bundler.</div>
      <div class="grid">
        <div class="stat">
          <div class="k">LAYOUT ENGINE</div>
          <div class="v">CSS Grid</div>
          <div class="d">Flexbox + border-radius</div>
        </div>
        <div class="stat dark">
          <div class="k">SHADER PASS</div>
          <div class="v gold">3D Cinema</div>
          <div class="d">Hex bokeh + shadows</div>
        </div>
      </div>
      <div class="rows">
        <div class="r"><span>src/scene.toml</span><span class="ok">Parsed · 0.4 ms</span></div>
        <div class="r"><span>Inline HTML &amp; CSS</span><span class="ok">Cached · 4K Retina</span></div>
        <div class="r"><span>WebGPU Pipeline</span><span class="accent">Clean 120 Hz VSync</span></div>
      </div>
      <div class="foot">
        <span class="meta">Zero video files · Deterministic</span>
        <span class="cta">Export 4K MP4</span>
      </div>
    </div>
  `;

  const htmlPreviewCss = `
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif; }
    body { margin: 0; background: transparent; }
    .card {
      width: 560px; height: 468px; background: #FFFFFF; border: 1px solid #E4E4E7;
      border-radius: 20px; padding: 24px 26px; display: flex; flex-direction: column; gap: 15px;
      color: #18181B;
    }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: #52525B; }
    .dot { width: 9px; height: 9px; border-radius: 99px; background: #17754A; display: inline-block; }
    .pill {
      font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; font-weight: 700;
      padding: 4px 10px; border-radius: 99px; background: #F5F5F7; color: #18181B; border: 1px solid #E4E4E7;
    }
    .title { font-size: 23px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.18; color: #18181B; }
    .sub { font-size: 13.5px; line-height: 1.45; color: #71717A; margin-top: -6px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .stat {
      background: #F5F5F7; border-radius: 14px; padding: 14px 16px; display: flex; flex-direction: column; gap: 3px;
    }
    .stat.dark { background: #1D1D1F; color: #FFFFFF; }
    .k { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; color: #71717A; }
    .stat.dark .k { color: #A1A1AA; }
    .v { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; }
    .v.gold { color: #FFD23F; }
    .d { font-size: 12px; color: #71717A; }
    .stat.dark .d { color: #D4D4D8; }
    .rows { display: flex; flex-direction: column; border: 1px solid #E4E4E7; border-radius: 12px; overflow: hidden; }
    .r {
      display: flex; justify-content: space-between; align-items: center; padding: 9px 13px;
      font-size: 12.5px; font-weight: 600; border-bottom: 1px solid #E4E4E7; background: #FFFFFF;
    }
    .r:last-child { border-bottom: 0; }
    .ok { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; color: #17754A; font-weight: 700; }
    .accent { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; color: #C42C61; font-weight: 700; }
    .foot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; }
    .meta { font-size: 12px; color: #71717A; font-weight: 500; }
    .cta {
      background: #FFD23F; color: #2B1A10; font-size: 12.5px; font-weight: 800;
      padding: 8px 16px; border-radius: 10px;
    }
  `;

  // Act 3: Real inline HTML/CSS Unified Code Diff & GitHub PR Window
  const prDiffMarkup = `
    <div class="pr">
      <div class="pr-bar">
        <div class="pr-left">
          <span class="dots"><i></i><i></i><i></i></span>
          <span class="pr-id">PR #42</span>
          <span class="pr-title">feat(webgpu): native 4K HUD + combinable shader stack</span>
        </div>
        <span class="pr-stats"><b class="add">+148</b> <b class="del">−24</b></span>
      </div>
      <div class="file-hdr">
        <span>src/webgpu.ts — WGSL fragment shader</span>
        <span class="chip">Single-pass 4K</span>
      </div>
      <div class="diff">
        <div class="ln"><span>758</span><code>@group(0) @binding(1) var srcTex: texture_2d&lt;f32&gt;;</code></div>
        <div class="ln add"><span>759</span><code>+ @group(0) @binding(3) var hudTex: texture_2d&lt;f32&gt;;</code></div>
        <div class="ln"><span>1420</span><code>  outColor = clamp(outColor + vec3&lt;f32&gt;(filmNoise), 0.0, 1.0);</code></div>
        <div class="ln del"><span>1421</span><code>- return vec4&lt;f32&gt;(outColor, 1.0); // HUD blurred by shader</code></div>
        <div class="ln add"><span>1422</span><code>+ let hud = textureSampleLevel(hudTex, samp, in.uv, 0.0);</code></div>
        <div class="ln add"><span>1423</span><code>+ outColor = outColor * (1.0 - hud.a) + hud.rgb;</code></div>
        <div class="ln add"><span>1424</span><code>+ return vec4&lt;f32&gt;(outColor, 1.0); // Razor-sharp 4K HUD</code></div>
      </div>
      <div class="agent-box">
        <div class="agent-top">
          <span class="agent-badge">AI REVIEW · APPROVED</span>
          <span class="agent-ms">Inspected 9-tile contact sheet in 214 ms</span>
        </div>
        <div class="agent-msg">
          Premultiplied alpha compositing eliminates text haloing and keeps 4K HUD text tack-sharp over HD-2D &amp; CRT worlds.
        </div>
      </div>
    </div>
  `;

  const prDiffCss = `
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif; }
    body { margin: 0; background: transparent; }
    .pr {
      width: 744px; height: 472px; background: #FFFFFF; border: 1px solid #E4E4E7;
      border-radius: 18px; overflow: hidden; display: flex; flex-direction: column; color: #18181B;
    }
    .pr-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 13px 18px; background: #F5F5F7; border-bottom: 1px solid #E4E4E7;
    }
    .pr-left { display: flex; align-items: center; gap: 10px; }
    .dots { display: inline-flex; gap: 5px; }
    .dots i { width: 9px; height: 9px; border-radius: 99px; background: #D4D4D8; display: inline-block; }
    .pr-id {
      font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; font-weight: 800;
      background: #18181B; color: #FFD23F; padding: 3px 8px; border-radius: 6px;
    }
    .pr-title { font-size: 14px; font-weight: 700; color: #18181B; }
    .pr-stats { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px; display: flex; gap: 8px; }
    .add { color: #17754A; }
    .del { color: #B8263D; }
    .file-hdr {
      display: flex; align-items: center; justify-content: space-between;
      padding: 9px 18px; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12px;
      color: #52525B; border-bottom: 1px solid #E4E4E7; background: #FAFAFA;
    }
    .chip { background: #F5F5F7; border: 1px solid #E4E4E7; border-radius: 99px; padding: 2px 9px; font-weight: 700; color: #18181B; font-size: 11px; }
    .diff { display: flex; flex-direction: column; padding: 10px 0; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 12.5px; line-height: 1.75; }
    .ln { display: flex; gap: 14px; padding: 1px 18px; color: #3F3F46; }
    .ln span { width: 34px; text-align: right; color: #A1A1AA; user-select: none; }
    .ln.add { background: rgba(23, 117, 74, 0.09); color: #14532D; font-weight: 600; }
    .ln.del { background: rgba(184, 38, 61, 0.08); color: #881337; }
    .agent-box {
      margin: auto 18px 16px; padding: 14px 16px; border-radius: 12px;
      background: #1D1D1F; color: #FFFFFF; display: flex; flex-direction: column; gap: 6px;
    }
    .agent-top { display: flex; align-items: center; justify-content: space-between; }
    .agent-badge {
      font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; font-weight: 800;
      letter-spacing: 0.06em; color: #FFD23F;
    }
    .agent-ms { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; color: #5CCB93; font-weight: 700; }
    .agent-msg { font-size: 13px; line-height: 1.45; color: #E4E4E7; }
  `;

  // Act 7: Inline HTML/CSS Separate Audio FX Track & Multi-Stem Export Board (Apple-Bento light mode)
  const audioStemMarkup = `
    <div class="board">
      <div class="top">
        <div class="brand">
          <span class="dot"></span>
          <span>GPU WGSL Compute · 20 ms</span>
        </div>
        <span class="pill">Zero Pre-Recorded Audio</span>
      </div>
      <div class="title">Export SFX separately to layer music later.</div>
      <div class="tracks">
        <div class="trk">
          <div class="trk-h">
            <span class="trk-name">TRACK 1 · video.mp4</span>
            <span class="trk-meta">4K · 60 fps · Silent or Muxed</span>
          </div>
          <div class="clips">
            <span class="c c1">Code</span>
            <span class="c c2">PR Diff</span>
            <span class="c c3">HD-2D + CRT</span>
            <span class="c c4">Bento</span>
            <span class="c c5">Audio</span>
          </div>
        </div>
        <div class="trk dark">
          <div class="trk-h">
            <span class="trk-name gold">TRACK 2 · sfx.wav (Procedural Stem)</span>
            <span class="trk-meta light">48 kHz Stereo · GPU / WASM</span>
          </div>
          <div class="wave">
            <i style="height:26%"></i><i style="height:68%"></i><i style="height:42%"></i><i style="height:88%"></i>
            <i style="height:34%"></i><i style="height:56%"></i><i style="height:28%"></i><i style="height:76%"></i>
            <i style="height:95%"></i><i style="height:52%"></i><i style="height:30%"></i><i style="height:64%"></i>
            <i style="height:82%"></i><i style="height:44%"></i><i style="height:24%"></i><i style="height:70%"></i>
            <i style="height:92%"></i><i style="height:60%"></i><i style="height:38%"></i><i style="height:84%"></i>
            <i style="height:48%"></i><i style="height:66%"></i><i style="height:32%"></i><i style="height:54%"></i>
          </div>
          <div class="tags">
            <span>MECH KEYS</span>
            <span>CLICKS</span>
            <span>SHADERS</span>
            <span>PARTICLES</span>
            <span>3D MOTION</span>
          </div>
        </div>
        <div class="trk dashed">
          <div class="trk-h">
            <span class="trk-name muted">TRACK 3 · music.wav (Optional External)</span>
            <span class="trk-meta">No music baked in</span>
          </div>
          <div class="slot">Drop your own score in FFmpeg or any DAW — clean -3 dBFS foley headroom</div>
        </div>
      </div>
      <div class="modes">
        <div class="m"><b>MP4 + SFX</b><code>--audio</code></div>
        <div class="m"><b>Silent MP4</b><code>--no-audio</code></div>
        <div class="m primary"><b>SFX Stem WAV</b><code>--audio-out sfx.wav</code></div>
      </div>
    </div>
  `;

  const audioStemCss = `
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", sans-serif; }
    body { margin: 0; background: transparent; }
    .board {
      width: 592px; height: 486px; background: #FFFFFF; border: 1px solid #E4E4E7;
      border-radius: 20px; padding: 22px 24px; display: flex; flex-direction: column; gap: 14px;
      color: #18181B;
    }
    .top { display: flex; align-items: center; justify-content: space-between; }
    .brand { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 700; color: #52525B; font-family: ui-monospace, "SF Mono", Menlo, monospace; }
    .dot { width: 9px; height: 9px; border-radius: 99px; background: #17754A; display: inline-block; }
    .pill {
      font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; font-weight: 700;
      padding: 4px 10px; border-radius: 99px; background: #F5F5F7; color: #18181B; border: 1px solid #E4E4E7;
    }
    .title { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.18; color: #18181B; }
    .tracks { display: flex; flex-direction: column; gap: 10px; }
    .trk {
      background: #F5F5F7; border: 1px solid #E4E4E7; border-radius: 14px; padding: 11px 14px;
      display: flex; flex-direction: column; gap: 8px;
    }
    .trk.dark { background: #1D1D1F; border-color: #27272A; color: #FFFFFF; }
    .trk.dashed { background: #FAFAFC; border: 1.5px dashed #D4D4D8; }
    .trk-h { display: flex; align-items: center; justify-content: space-between; }
    .trk-name { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11px; font-weight: 800; letter-spacing: 0.05em; color: #18181B; }
    .trk-name.gold { color: #FFD23F; }
    .trk-name.muted { color: #52525B; }
    .trk-meta { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 10.5px; font-weight: 600; color: #71717A; }
    .trk-meta.light { color: #A1A1AA; }
    .clips { display: grid; grid-template-columns: 1fr 1fr 1.4fr 1fr 1.1fr; gap: 6px; }
    .c {
      text-align: center; font-size: 11px; font-weight: 700; padding: 6px 4px; border-radius: 7px;
      background: #FFFFFF; border: 1px solid #E4E4E7; color: #18181B;
    }
    .c5 { background: #FFD23F; border-color: #EAB308; color: #2B1A10; }
    .wave { display: flex; align-items: center; gap: 5px; height: 34px; padding: 2px 0; }
    .wave i { flex: 1; border-radius: 99px; background: #FF7EA7; display: block; }
    .wave i:nth-child(3n) { background: #FFD23F; }
    .wave i:nth-child(4n) { background: #5CCB93; }
    .tags { display: flex; gap: 6px; flex-wrap: nowrap; }
    .tags span {
      font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 9.5px; font-weight: 800;
      letter-spacing: 0.05em; padding: 3px 7px; border-radius: 6px; background: #2A2A30; color: #E4E4E7;
    }
    .slot { font-size: 12px; font-weight: 500; color: #71717A; }
    .modes { margin-top: auto; display: grid; grid-template-columns: 0.9fr 0.9fr 1.35fr; gap: 8px; }
    .m {
      background: #F5F5F7; border: 1px solid #E4E4E7; border-radius: 11px; padding: 9px 11px;
      display: flex; flex-direction: column; gap: 2px;
    }
    .m.primary { background: #FFD23F; border-color: #EAB308; color: #2B1A10; }
    .m b { font-size: 12px; font-weight: 800; }
    .m code { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 10.5px; color: #52525B; font-weight: 700; }
    .m.primary code { color: #2B1A10; }
  `;

  // Act 4: Living HD-2D Cathedral fire, smoke, spores, sweeping sunbeams & drifting shadows
  const act4CathedralFx: Layer[] = [
    {
      id: 'reel-a4-beam-1',
      type: 'light',
      kind: 'beam',
      from: 29.0,
      to: 36.0,
      x: 690,
      y: 88,
      angle: 127,
      sway: 10,
      speed: 0.9,
      radius: 340,
      length: 760,
      intensity: 0.46,
      color: '#FFE6A0',
      seed: 1,
    },
    {
      id: 'reel-a4-beam-2',
      type: 'light',
      kind: 'beam',
      from: 29.0,
      to: 36.0,
      x: 745,
      y: 112,
      angle: 118,
      sway: 7,
      speed: 0.65,
      radius: 210,
      length: 700,
      intensity: 0.34,
      color: '#FFD23F',
      seed: 3,
    },
    {
      id: 'reel-a4-shadow',
      type: 'light',
      kind: 'shadow',
      from: 29.0,
      to: 36.0,
      x: 640,
      y: 370,
      radius: 440,
      sway: 360,
      speed: 0.85,
      intensity: 0.42,
      seed: 2,
    },
    {
      id: 'reel-a4-torch-l',
      type: 'light',
      kind: 'torch',
      from: 29.0,
      to: 36.0,
      x: 336,
      y: 478,
      radius: 215,
      intensity: 0.6,
      speed: 1.15,
      seed: 1,
    },
    {
      id: 'reel-a4-torch-r',
      type: 'light',
      kind: 'torch',
      from: 29.0,
      to: 36.0,
      x: 1106,
      y: 484,
      radius: 215,
      intensity: 0.6,
      speed: 1.05,
      seed: 4,
    },
    {
      id: 'reel-a4-smoke-l',
      type: 'particles',
      preset: 'smoke',
      from: 29.0,
      to: 36.0,
      x: 336,
      y: 438,
      spreadX: 30,
      spreadY: 14,
      count: 20,
      speed: 62,
      windX: 28,
      size: 20,
      color: '#2B222C',
      seed: 11,
    },
    {
      id: 'reel-a4-smoke-r',
      type: 'particles',
      preset: 'smoke',
      from: 29.0,
      to: 36.0,
      x: 1106,
      y: 444,
      spreadX: 30,
      spreadY: 14,
      count: 20,
      speed: 62,
      windX: -18,
      size: 20,
      color: '#2B222C',
      seed: 12,
    },
    {
      id: 'reel-a4-fire-l',
      type: 'particles',
      preset: 'fire',
      from: 29.0,
      to: 36.0,
      x: 336,
      y: 474,
      spreadX: 28,
      spreadY: 10,
      count: 34,
      speed: 112,
      windX: 10,
      size: 11.5,
      seed: 21,
    },
    {
      id: 'reel-a4-fire-ml',
      type: 'particles',
      preset: 'fire',
      from: 29.0,
      to: 36.0,
      x: 508,
      y: 468,
      spreadX: 18,
      spreadY: 7,
      count: 18,
      speed: 82,
      windX: 6,
      size: 7.5,
      seed: 23,
    },
    {
      id: 'reel-a4-fire-mr',
      type: 'particles',
      preset: 'fire',
      from: 29.0,
      to: 36.0,
      x: 992,
      y: 472,
      spreadX: 18,
      spreadY: 7,
      count: 18,
      speed: 82,
      windX: -6,
      size: 7.5,
      seed: 24,
    },
    {
      id: 'reel-a4-fire-r',
      type: 'particles',
      preset: 'fire',
      from: 29.0,
      to: 36.0,
      x: 1106,
      y: 480,
      spreadX: 28,
      spreadY: 10,
      count: 34,
      speed: 112,
      windX: -10,
      size: 11.5,
      seed: 22,
    },
    {
      id: 'reel-a4-spores',
      type: 'particles',
      preset: 'spores',
      from: 29.0,
      to: 36.0,
      x: 610,
      y: 470,
      spreadX: 980,
      spreadY: 280,
      count: 68,
      speed: 44,
      windX: 26,
      size: 4.2,
      color: '#FFF3C4',
      colorEnd: '#FFD23F',
      seed: 31,
    },
  ];

  // Act 5: Living boss arena fire, lava embers, volcanic smoke & flickering firelight (ONLY CRT act!)
  const act5BossFx: Layer[] = [
    {
      id: 'reel-a5-shadow',
      type: 'light',
      kind: 'shadow',
      from: 36.0,
      to: 43.5,
      x: 640,
      y: 260,
      radius: 480,
      sway: 340,
      speed: 1.1,
      intensity: 0.44,
      seed: 5,
    },
    {
      id: 'reel-a5-lava-glow',
      type: 'light',
      kind: 'torch',
      from: 36.0,
      to: 43.5,
      x: 650,
      y: 590,
      radius: 440,
      intensity: 0.56,
      color: '#FF5A1F',
      speed: 1.3,
      seed: 6,
    },
    {
      id: 'reel-a5-sword-glow',
      type: 'light',
      kind: 'torch',
      from: 36.0,
      to: 43.5,
      x: 990,
      y: 96,
      radius: 260,
      intensity: 0.58,
      color: '#FF8C24',
      speed: 1.45,
      seed: 7,
    },
    {
      id: 'reel-a5-smoke',
      type: 'particles',
      preset: 'smoke',
      from: 36.0,
      to: 43.5,
      x: 640,
      y: 590,
      spreadX: 960,
      spreadY: 80,
      count: 34,
      speed: 78,
      windX: 38,
      size: 30,
      color: '#1F1418',
      seed: 41,
    },
    {
      id: 'reel-a5-fire-l',
      type: 'particles',
      preset: 'fire',
      from: 36.0,
      to: 43.5,
      x: 68,
      y: 215,
      spreadX: 46,
      spreadY: 16,
      count: 34,
      speed: 145,
      windX: 16,
      size: 16,
      seed: 42,
    },
    {
      id: 'reel-a5-fire-r',
      type: 'particles',
      preset: 'fire',
      from: 36.0,
      to: 43.5,
      x: 1212,
      y: 214,
      spreadX: 46,
      spreadY: 16,
      count: 34,
      speed: 145,
      windX: -16,
      size: 16,
      seed: 43,
    },
    {
      id: 'reel-a5-fire-sword',
      type: 'particles',
      preset: 'fire',
      from: 36.0,
      to: 43.5,
      x: 1020,
      y: 78,
      spreadX: 180,
      spreadY: 32,
      count: 36,
      speed: 130,
      windX: -28,
      size: 12,
      seed: 44,
    },
    {
      id: 'reel-a5-embers',
      type: 'particles',
      preset: 'embers',
      from: 36.0,
      to: 43.5,
      x: 640,
      y: 620,
      spreadX: 1180,
      spreadY: 160,
      count: 105,
      speed: 195,
      windX: 64,
      size: 4.0,
      color: '#FFD23F',
      colorEnd: '#FF4D29',
      seed: 45,
    },
  ];

  return {
    id: 'motion-flagship-reel',
    title: 'Bebou Motion — 73s 4K Flagship Reel',
    description:
      '73s WPM-paced flagship showcase: clean cinematographic Code + live inline HTML/CSS, GitHub PR diff + AI code review, WebGPU compute particle shatter transition into HD-2D burning cathedral & live-stacked hd2d+crt16 boss fight with pixel-art HUD, Apple-Bento 4K performance telemetry, Procedural Audio Shaders with separate 48 kHz SFX WAV stem export, and an interactive 90k WebGPU particle assembly closing lockup.',
    width: 1280,
    height: 720,
    fps: 60,
    duration: 73.0,
    background: '#09090D',
    shutterAngle: 170,
    shader: { preset: 'clean' },
    shaderCues: [
      { start: 0.0, preset: 'clean', background: '#09090D', label: 'Act 1 · Clean Cold Open (clean)' },
      {
        start: 8.0,
        preset: 'clean',
        clarity: 0.14,
        background: '#F5F5F7',
        label: 'Act 2a · Flat Code Authoring (clean)',
      },
      {
        start: 12.0,
        fade: 0.65,
        preset: 'cinema',
        dof: 0.54,
        bloom: 0.22,
        chromatic: 0.28,
        grain: 0,
        scanlines: 0,
        specular: 0.95,
        background: '#EAEAF0',
        label: 'Act 2b · 3D Shadows & Hex Bokeh (cinema)',
      },
      {
        start: 18.5,
        preset: 'tiltShift',
        dof: 0.78,
        bloom: 0.14,
        grain: 0.04,
        chromatic: 0.12,
        scanlines: 0,
        background: '#F5F5F7',
        label: 'Act 3a · Sweeping Focus Band (tiltShift)',
      },
      {
        start: 24.8,
        fade: 0.55,
        preset: 'editorial',
        dof: 0.24,
        bloom: 0.26,
        grain: 0.36,
        grade: 'warm',
        scanlines: 0,
        background: '#F5F2EC',
        label: 'Act 3b · Warm 35mm Film Grade (editorial)',
      },
      {
        start: 29.0,
        preset: 'hd2d',
        godRays: 0.78,
        dof: 0.68,
        bloom: 0.6,
        scanlines: 0,
        background: '#08070C',
        label: 'Act 4 · Indie Game Diorama (hd2d)',
      },
      {
        start: 36.0,
        preset: 'crt16',
        crtMask: 0.92,
        scanlines: 0.92,
        lensDistortion: 0.13,
        bloom: 0.52,
        background: '#08070C',
        label: 'Act 5a · Curved 16-Bit PVM CRT (crt16)',
      },
      {
        start: 39.5,
        presets: ['hd2d', 'crt16'],
        godRays: 0.78,
        crtMask: 0.88,
        scanlines: 0.86,
        lensDistortion: 0.11,
        bloom: 0.58,
        background: '#08070C',
        label: 'Act 5b · Live Combined (hd2d + crt16)',
      },
      {
        start: 43.5,
        preset: 'anamorphic',
        dof: 0.44,
        bloom: 0.34,
        chromatic: 0.38,
        grain: 0.08,
        lensDistortion: 0.045,
        grade: 'cool',
        specular: 0.95,
        scanlines: 0,
        background: '#E9ECF2',
        label: 'Act 6 · 2:1 Anamorphic Optics (anamorphic)',
      },
      {
        start: 54.0,
        preset: 'clean',
        clarity: 0.12,
        background: '#F5F5F7',
        label: 'Act 7a · Procedural Audio Shaders (clean)',
      },
      {
        start: 59.5,
        fade: 0.55,
        preset: 'cinema',
        dof: 0.34,
        bloom: 0.16,
        chromatic: 0.18,
        grain: 0,
        scanlines: 0,
        specular: 0.88,
        background: '#EAEAF0',
        label: 'Act 7b · Separate SFX WAV Stem (cinema)',
      },
      {
        start: 67.0,
        preset: 'cinema',
        dof: 0.16,
        bloom: 0.36,
        vignette: 0.16,
        grain: 0,
        scanlines: 0,
        background: '#09090D',
        label: 'Act 8 · GPU Particles Lockup (cinema)',
      },
    ],
    assets,
    camera: [
      // Act 1 (0.0–8.0s): Razor-clean cold open with calm reading hold
      { t: 0.0, x: 640, y: 360, zoom: 1.06, focusBlur: 0.3 },
      { t: 1.1, x: 640, y: 360, zoom: 1.0, focusBlur: 0.0, easing: 'easeOutCubic' },
      { t: 6.7, x: 640, y: 360, zoom: 1.0 },
      { t: 7.96, x: 890, y: 350, zoom: 1.32, easing: 'easeInOutCubic' },

      // Act 2 (8.0–18.5s): Flat `clean` code typing -> bold 3D `cinema` lift with 2-tier floor shadows + hex bokeh rack-focus
      { t: 8.02, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.32, focusY: 0.5, easing: 'linear' },
      { t: 12.0, x: 640, y: 360, zoom: 1.0, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.5, focusY: 0.5 },
      { t: 13.3, x: 760, y: 365, zoom: 1.16, tiltY: -13.5, tiltX: 6.5, focusBlur: 0.48, focusX: 0.68, focusY: 0.52, easing: 'spring' },
      { t: 14.7, x: 840, y: 368, zoom: 1.24, tiltY: 11.5, tiltX: -4.2, focusBlur: 0.0, focusX: 0.66, focusY: 0.56, easing: 'springGentle' },
      { t: 17.1, x: 825, y: 374, zoom: 1.2, tiltY: 9.5, tiltX: -3.2, focusBlur: 0.0, focusX: 0.66, focusY: 0.6, easing: 'easeInOutCubic' },
      { t: 18.42, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, easing: 'springGentle' },

      // Act 3 (18.5–29.0s): Centered `tiltShift` sweeping focal plane down WGSL diff -> warm 35mm `editorial` push on Merge
      { t: 18.52, x: 640, y: 360, zoom: 1.05, tiltY: 0, tiltX: 2.2, focusBlur: 0.32, focusX: 0.5, focusY: 0.24, easing: 'linear' },
      { t: 19.6, x: 640, y: 360, zoom: 1.03, tiltY: 0, tiltX: 2.0, focusBlur: 0.0, focusX: 0.5, focusY: 0.28, easing: 'easeOutCubic' },
      { t: 21.6, x: 640, y: 360, zoom: 1.04, tiltY: 0, tiltX: 1.5, focusBlur: 0.0, focusX: 0.5, focusY: 0.49, easing: 'easeInOutCubic' },
      { t: 23.6, x: 640, y: 360, zoom: 1.04, tiltY: 0, tiltX: 1.5, focusBlur: 0.0, focusX: 0.5, focusY: 0.74, easing: 'easeInOutCubic' },
      { t: 24.7, x: 640, y: 360, zoom: 1.04, tiltY: 0, tiltX: 1.5, focusBlur: 0.0, focusX: 0.5, focusY: 0.74 },
      { t: 25.6, x: 840, y: 410, zoom: 1.18, tiltY: 6.5, tiltX: -2.0, focusBlur: 0.0, focusX: 0.66, focusY: 0.64, easing: 'springGentle' },
      { t: 27.9, x: 840, y: 410, zoom: 1.16, tiltY: 5.5, tiltX: -1.6, focusBlur: 0.0, focusX: 0.66, focusY: 0.64, easing: 'easeInOutCubic' },
      { t: 28.9, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, easing: 'springGentle' },

      // Act 4 (29.0–36.0s): HD-2D Cathedral rack-focus dolly (NO CRT)
      { t: 29.02, x: 590, y: 376, zoom: 1.24, tiltY: 0, tiltX: 0, focusBlur: 0.62, focusX: 0.48, focusY: 0.62, easing: 'linear' },
      { t: 30.6, x: 635, y: 360, zoom: 1.06, focusBlur: 0.0, focusX: 0.52, focusY: 0.6, easing: 'easeOutCubic' },
      { t: 35.95, x: 662, y: 348, zoom: 1.18, focusBlur: 0.0, focusX: 0.56, focusY: 0.55, easing: 'easeInOutCubic' },

      // Act 5 (36.0–43.5s): Boss Arena (3.5s curved PVM CRT + scanlines -> impact jolt -> 4.0s HD-2D + CRT combined)
      { t: 36.02, x: 650, y: 362, zoom: 1.18, easing: 'linear' },
      { t: 36.8, x: 640, y: 360, zoom: 1.05, easing: 'springSnappy' },
      { t: 39.42, x: 660, y: 356, zoom: 1.12, easing: 'easeInOutCubic' },
      { t: 39.56, x: 682, y: 346, zoom: 1.24, easing: 'easeOutExpo' },
      { t: 40.2, x: 648, y: 356, zoom: 1.08, easing: 'springSnappy' },
      { t: 43.45, x: 668, y: 348, zoom: 1.15, easing: 'easeInOutCubic' },

      // Act 6 (43.5–54.0s): 2:1 `anamorphic` Cinema Optics — whip-bank + oval bokeh + cool grade onto 4K toggle & pipeline
      { t: 43.52, x: 640, y: 360, zoom: 1.12, tiltY: -12, tiltX: 5, focusBlur: 0.52, focusX: 0.28, focusY: 0.35, easing: 'linear' },
      { t: 44.9, x: 640, y: 360, zoom: 1.0, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.42, focusY: 0.42, easing: 'springGentle' },
      { t: 47.4, x: 640, y: 360, zoom: 1.0, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.5, focusY: 0.45 },
      { t: 48.7, x: 830, y: 270, zoom: 1.24, tiltY: 10.5, tiltX: -3.8, focusBlur: 0.0, focusX: 0.72, focusY: 0.34, easing: 'spring' },
      { t: 51.6, x: 780, y: 330, zoom: 1.18, tiltY: 8.0, tiltX: -2.5, focusBlur: 0.0, focusX: 0.68, focusY: 0.58, easing: 'easeInOutCubic' },
      { t: 53.9, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, easing: 'springGentle' },

      // Act 7 (54.0–67.0s): Procedural Audio Shaders & Separate 48 kHz SFX WAV Stem (clean -> 3D cinema focus on 3-track board)
      { t: 54.02, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.32, focusY: 0.5, easing: 'linear' },
      { t: 59.4, x: 640, y: 360, zoom: 1.0, tiltY: 0, tiltX: 0, focusBlur: 0.0, focusX: 0.5, focusY: 0.5 },
      { t: 60.8, x: 760, y: 368, zoom: 1.12, tiltY: 6.5, tiltX: -1.8, focusBlur: 0.28, focusX: 0.7, focusY: 0.55, easing: 'springGentle' },
      { t: 62.0, x: 760, y: 368, zoom: 1.12, tiltY: 6.0, tiltX: -1.6, focusBlur: 0.0, focusX: 0.72, focusY: 0.58, easing: 'easeOutCubic' },
      { t: 65.4, x: 745, y: 364, zoom: 1.09, tiltY: 4.8, tiltX: -1.2, focusBlur: 0.0, focusX: 0.7, focusY: 0.55, easing: 'easeInOutCubic' },
      { t: 66.9, x: 640, y: 360, zoom: 1.02, tiltY: 0, tiltX: 0, focusBlur: 0.0, easing: 'springGentle' },

      // Act 8 (67.0–73.0s): Clean cinematographic lockup with calm 4.7s readable hold
      { t: 67.02, x: 640, y: 360, zoom: 1.08, tiltY: 0, tiltX: 0, focusBlur: 0.4, easing: 'linear' },
      { t: 68.3, x: 640, y: 360, zoom: 1.0, focusBlur: 0.0, easing: 'easeOutCubic' },
      { t: 73.0, x: 640, y: 360, zoom: 1.0, focusBlur: 0.0 },
    ],
    layers: [
      // =========================================================================
      // ACT 1 (0.0s – 8.0s): CLEAN COLD OPEN — ONE TOML FILE, CODE TO GAME GPU
      // =========================================================================
      {
        id: 'act1-bg',
        type: 'rect',
        from: 0,
        to: 8.02,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#09090D',
      },
      {
        id: 'act1-grid',
        type: 'grid',
        from: 0,
        to: 8.02,
        spacing: 48,
        color: '#171722',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act1-badge',
        type: 'badge',
        from: 0.2,
        to: 8.0,
        x: 74,
        y: 132,
        text: 'BEBOU MOTION · 4K WEBGPU ENGINE',
        fill: '#FFD23F',
        color: '#2B1A10',
        dotColor: '#C42C61',
        fontSize: 13,
        fontWeight: 800,
        opacity: springTo(0.2, 0, 1, { duration: 0.4 }),
      },
      {
        id: 'act1-h1-a',
        type: 'text',
        from: 0.45,
        to: 8.0,
        x: 74,
        y: 204,
        text: 'ONE TOML FILE.',
        fontSize: 54,
        fontWeight: 900,
        letterSpacing: -1.6,
        color: '#FFFFFF',
        stagger: 'word',
        staggerDelay: 0.09,
      },
      {
        id: 'act1-h1-b',
        type: 'text',
        from: 0.95,
        to: 8.0,
        x: 74,
        y: 270,
        text: 'CLEAN CODE TO 4K GPU.',
        fontSize: 49,
        fontWeight: 900,
        letterSpacing: -1.5,
        color: '#FFD23F',
        stagger: 'word',
        staggerDelay: 0.09,
      },
      {
        id: 'act1-sub',
        type: 'text',
        from: 1.5,
        to: 8.0,
        x: 74,
        y: 356,
        text: 'Inline HTML/CSS product reels, live code diffs,',
        fontSize: 20,
        fontWeight: 600,
        color: '#CBD5E1',
        opacity: springTo(1.5, 0, 1, { duration: 0.4 }),
      },
      {
        id: 'act1-sub2',
        type: 'text',
        from: 1.8,
        to: 8.0,
        x: 74,
        y: 386,
        text: 'Bento dashboards & game trailers — 0 KB video files.',
        fontSize: 20,
        fontWeight: 600,
        color: '#94A3B8',
        opacity: springTo(1.8, 0, 1, { duration: 0.4 }),
      },
      {
        id: 'act1-stat-1',
        type: 'badge',
        from: 2.25,
        to: 8.0,
        x: 74,
        y: 462,
        text: 'Inline HTML/CSS',
        fill: '#181822',
        color: '#F8FAFC',
        stroke: '#2E2E3E',
        dotColor: '#5CCB93',
        fontSize: 14,
        opacity: springTo(2.25, 0, 1, { duration: 0.38 }),
      },
      {
        id: 'act1-stat-2',
        type: 'badge',
        from: 2.5,
        to: 8.0,
        x: 248,
        y: 462,
        text: 'Clean 3D Cinema',
        fill: '#181822',
        color: '#F8FAFC',
        stroke: '#2E2E3E',
        dotColor: '#FFD23F',
        fontSize: 14,
        opacity: springTo(2.5, 0, 1, { duration: 0.38 }),
      },
      {
        id: 'act1-stat-3',
        type: 'badge',
        from: 2.75,
        to: 8.0,
        x: 428,
        y: 462,
        text: '4K WebGPU',
        fill: '#181822',
        color: '#F8FAFC',
        stroke: '#2E2E3E',
        dotColor: '#FF7EA7',
        fontSize: 14,
        opacity: springTo(2.75, 0, 1, { duration: 0.38 }),
      },
      {
        id: 'act1-code',
        type: 'code',
        from: 0.6,
        to: 8.02,
        x: 654,
        y: springTo(0.6, 194, 152, { easing: 'springSnappy' }),
        width: 554,
        height: 410,
        radius: 16,
        theme: 'dark',
        fontSize: 15,
        title: 'flagship.toml — 8 acts, 4K GPU + Audio Shaders',
        showDots: true,
        shadow: { color: 'rgba(0, 0, 0, 0.45)', blur: 36, offsetY: 16 },
        lines: [
          'id = "motion-flagship-reel"',
          'duration = 73.0',
          '',
          '[[shaderCues]]',
          'start = 12.0  # 3D shadows + hex bokeh',
          'preset = "cinema"',
          '',
          '[[shaderCues]]',
          'start = 39.5  # Stack HD-2D + CRT!',
          'presets = ["hd2d", "crt16"]',
          '',
          '[audio]       # Optional procedural SFX',
          'enabled = true',
          'preset = "auto"',
        ],
        visibleChars: [
          { t: 0.75, value: 0 },
          { t: 4.6, value: 370, easing: 'easeOutCubic' },
        ],
        highlightLine: [
          { t: 1.6, value: 6 },
          { t: 3.5, value: 10 },
          { t: 5.2, value: 14 },
        ],
      },

      // =========================================================================
      // ACT 2 (8.0s – 18.5s): CLEAN CINEMATOGRAPHIC CODE + INLINE HTML/CSS
      // =========================================================================
      {
        id: 'act2-bg',
        type: 'rect',
        from: 8.0,
        to: 18.52,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#F5F5F7',
      },
      {
        id: 'act2-grid',
        type: 'grid',
        from: 8.0,
        to: 18.52,
        spacing: 40,
        color: '#E6E6EC',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act2-hdr',
        type: 'text',
        from: 8.15,
        to: 18.5,
        x: 68,
        y: 46,
        text: 'Code + Native HTML/CSS — Clean Cinematographic 3D',
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: -0.9,
        color: '#18181B',
        stagger: 'word',
        staggerDelay: 0.055,
      },
      {
        id: 'act2-pill-a',
        type: 'badge',
        fixed: true,
        from: 8.35,
        to: 12.0,
        x: 948,
        y: 16,
        text: 'preset = "clean" · Flat 2D',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#5CCB93',
        fontSize: 13,
      },
      {
        id: 'act2-pill-b',
        type: 'badge',
        fixed: true,
        from: 12.0,
        to: 18.5,
        x: 874,
        y: 16,
        text: 'preset = "cinema" · 3D Shadows + Hex',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#FFD23F',
        fontSize: 13,
      },
      {
        id: 'act2-code',
        type: 'code',
        from: 8.25,
        to: 18.5,
        x: 68,
        y: springTo(8.25, 160, 124, { easing: 'springSnappy' }),
        width: 536,
        height: 468,
        radius: 18,
        theme: 'dark',
        fontSize: 14.5,
        title: 'release-card.toml — inline HTML & CSS',
        showDots: true,
        shadow: { color: 'rgba(15, 23, 42, 0.16)', blur: 32, offsetY: 14 },
        lines: [
          '[shader]',
          'preset = "cinema"   # Clean 3D + hex bokeh',
          'grain = 0',
          '',
          '[[layers]]',
          'id = "release-ui"',
          'type = "html"',
          'width = 560',
          'height = 468',
          'html = """',
          '  <div class="card">',
          '    <div class="grid">CSS Grid + 3D</div>',
          '    <span class="cta">Export 4K MP4</span>',
          '  </div>',
          '"""',
          'css = ".grid { display: grid; gap: 12px }"',
        ],
        visibleChars: [
          { t: 8.4, value: 0 },
          { t: 12.0, value: 440, easing: 'easeOutCubic' },
        ],
        highlightLine: [
          { t: 8.9, value: 2 },
          { t: 10.4, value: 7 },
          { t: 12.1, value: 12 },
          { t: 13.8, value: 16 },
        ],
      },
      {
        id: 'act2-bridge',
        type: 'path',
        from: 9.4,
        to: 18.5,
        points: [
          [606, 358],
          [650, 358],
        ],
        stroke: '#27272A',
        strokeWidth: 2.5,
        arrowEnd: true,
        draw: [
          { t: 9.4, value: 0 },
          { t: 10.1, value: 1, easing: 'easeOutCubic' },
        ],
        pulse: [
          { t: 10.2, value: 0 },
          { t: 12.4, value: 1, easing: 'linear' },
          { t: 12.41, value: 0 },
          { t: 14.6, value: 1, easing: 'linear' },
          { t: 14.61, value: 0 },
          { t: 17.0, value: 1, easing: 'linear' },
        ],
        pulseColor: '#C42C61',
        pulseRadius: 5,
      },
      {
        id: 'act2-html-card',
        type: 'html',
        from: 8.6,
        to: 18.5,
        x: 652,
        y: springTo(8.6, 166, 124, { easing: 'springSnappy' }),
        width: 560,
        height: 468,
        radius: 20,
        dpr: 3,
        shadow: { color: 'rgba(15, 23, 42, 0.12)', blur: 32, offsetY: 14 },
        html: htmlPreviewMarkup,
        css: htmlPreviewCss,
      },
      {
        id: 'act2-foot-note',
        type: 'text',
        from: 9.5,
        to: 18.5,
        x: 68,
        y: 638,
        text: 'No React scaffold · No headless DOM loop · Inline HTML/CSS updates live on WebGPU',
        fontSize: 15,
        fontWeight: 600,
        color: '#52525B',
      },
      {
        id: 'act2-cursor',
        type: 'cursor',
        from: 11.8,
        to: 18.3,
        size: 26,
        fill: '#18181B',
        stroke: '#FFFFFF',
        rippleColor: '#C42C61',
        waypoints: [
          { t: 11.8, x: 420, y: 420 },
          { t: 14.0, x: 960, y: 375, arc: -40 },
          { t: 15.5, x: 1126, y: 552, click: true, arc: 24 },
          { t: 18.1, x: 1126, y: 552 },
        ],
      },

      // =========================================================================
      // ACT 3 (18.5s – 29.0s): CLEAN LIVE CODE DIFF, AI REVIEW & CI MERGE
      // =========================================================================
      {
        id: 'act3-bg',
        type: 'rect',
        from: 18.5,
        to: 29.02,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#F5F5F7',
      },
      {
        id: 'act3-grid',
        type: 'grid',
        from: 18.5,
        to: 29.02,
        spacing: 40,
        color: '#E6E6EC',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act3-hdr',
        type: 'text',
        from: 18.65,
        to: 29.0,
        x: 68,
        y: 46,
        text: 'Changelog & PR Videos — HTML Diff + Live Canvas Rings',
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: -0.9,
        color: '#18181B',
        stagger: 'word',
        staggerDelay: 0.055,
      },
      {
        id: 'act3-pill-a',
        type: 'badge',
        fixed: true,
        from: 18.85,
        to: 24.8,
        x: 874,
        y: 16,
        text: 'preset = "tiltShift" · Focus Sweep',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#FF7EA7',
        fontSize: 13,
      },
      {
        id: 'act3-pill-b',
        type: 'badge',
        fixed: true,
        from: 24.8,
        to: 29.0,
        x: 882,
        y: 16,
        text: 'preset = "editorial" · 35mm Warm',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#FFD23F',
        fontSize: 13,
      },
      // Left: REAL inline HTML/CSS GitHub PR Diff & AI review card
      {
        id: 'act3-pr-html',
        type: 'html',
        from: 18.75,
        to: 29.0,
        x: 68,
        y: springTo(18.75, 158, 122, { easing: 'springSnappy' }),
        width: 744,
        height: 472,
        radius: 18,
        dpr: 3,
        shadow: { color: 'rgba(15, 23, 42, 0.12)', blur: 32, offsetY: 14 },
        html: prDiffMarkup,
        css: prDiffCss,
      },
      // Right Top Card: Live CI Verification with animated ProgressRing
      {
        id: 'act3-ci-card',
        type: 'card',
        from: 19.05,
        to: 29.0,
        x: 832,
        y: springTo(19.05, 160, 122, { easing: 'springSnappy' }),
        width: 380,
        height: 226,
        radius: 18,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.06)', blur: 24, offsetY: 10 },
      },
      {
        id: 'act3-ci-k',
        type: 'text',
        from: 19.25,
        to: 29.0,
        x: 860,
        y: 152,
        text: 'AUTOMATED AGENT QA',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#71717A',
      },
      {
        id: 'act3-ci-ring',
        type: 'progressRing',
        from: 19.4,
        to: 29.0,
        x: 922,
        y: 254,
        radius: 52,
        thickness: 9,
        color: '#17754A',
        trackColor: '#EBEBF0',
        label: '13/13',
        labelColor: '#18181B',
        progress: [
          { t: 19.4, value: 0.12 },
          { t: 21.8, value: 1.0, easing: 'easeOutExpo' },
        ],
      },
      {
        id: 'act3-ci-l1',
        type: 'text',
        from: 19.7,
        to: 29.0,
        x: 998,
        y: 218,
        text: 'TypeScript',
        fontSize: 15,
        fontWeight: 700,
        color: '#18181B',
      },
      {
        id: 'act3-ci-l2',
        type: 'text',
        from: 20.0,
        to: 29.0,
        x: 998,
        y: 246,
        text: 'Vitest 13/13 pass',
        fontSize: 14,
        fontWeight: 600,
        color: '#17754A',
      },
      {
        id: 'act3-ci-l3',
        type: 'text',
        from: 20.3,
        to: 29.0,
        x: 998,
        y: 274,
        text: '4K WebGPU verified',
        fontSize: 14,
        fontWeight: 600,
        color: '#52525B',
      },

      // Right Bottom Card: Dark anchor Merge Action card (cursor clicks Merge at t=26.0s!)
      {
        id: 'act3-merge-card',
        type: 'card',
        from: 19.25,
        to: 29.0,
        x: 832,
        y: springTo(19.25, 396, 368, { easing: 'springSnappy' }),
        width: 380,
        height: 226,
        radius: 18,
        fill: '#1D1D1F',
        shadow: { color: 'rgba(15, 23, 42, 0.16)', blur: 28, offsetY: 12 },
      },
      {
        id: 'act3-m-k',
        type: 'text',
        from: 19.45,
        to: 29.0,
        x: 860,
        y: 398,
        text: 'RELEASE PIPELINE',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#A1A1AA',
      },
      {
        id: 'act3-m-t',
        type: 'text',
        from: 19.6,
        to: 29.0,
        x: 860,
        y: 432,
        text: 'Ready to ship v0.8.4',
        fontSize: 23,
        fontWeight: 800,
        color: '#FFFFFF',
        letterSpacing: -0.5,
      },
      {
        id: 'act3-m-sub',
        type: 'text',
        from: 19.75,
        to: 29.0,
        x: 860,
        y: 468,
        text: 'Zero console errors · 4K static deploy',
        fontSize: 13.5,
        color: '#D4D4D8',
      },
      // Merge button (before click) -> Merged badge (after cursor click at t=26.0s)
      {
        id: 'act3-btn-pre',
        type: 'card',
        from: 19.8,
        to: 26.02,
        x: 860,
        y: 514,
        width: 324,
        height: 50,
        radius: 12,
        fill: '#FFD23F',
      },
      {
        id: 'act3-btn-pre-txt',
        type: 'text',
        from: 19.8,
        to: 26.02,
        x: 1022,
        y: 539,
        text: 'Squash and Merge PR #42',
        fontSize: 15,
        fontWeight: 800,
        color: '#2B1A10',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'act3-btn-post',
        type: 'card',
        from: 26.02,
        to: 29.0,
        x: 860,
        y: 514,
        width: 324,
        height: 50,
        radius: 12,
        fill: '#17754A',
      },
      {
        id: 'act3-btn-post-txt',
        type: 'text',
        from: 26.02,
        to: 29.0,
        x: 1022,
        y: 539,
        text: 'Merged · Deployed to motion.bebou.app',
        fontSize: 14.5,
        fontWeight: 800,
        color: '#FFFFFF',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'act3-foot',
        type: 'text',
        from: 19.8,
        to: 29.0,
        x: 68,
        y: 638,
        text: 'Combine arbitrary HTML/CSS components with animated Canvas vectors, rings & cursors',
        fontSize: 15,
        fontWeight: 600,
        color: '#52525B',
      },
      {
        id: 'act3-cursor',
        type: 'cursor',
        from: 23.2,
        to: 28.85,
        size: 26,
        fill: '#18181B',
        stroke: '#FFFFFF',
        rippleColor: '#C42C61',
        waypoints: [
          { t: 23.2, x: 520, y: 310 },
          { t: 25.4, x: 1022, y: 539, arc: 48 },
          { t: 26.0, x: 1022, y: 539, click: true },
          { t: 28.6, x: 1022, y: 539 },
        ],
      },

      // =========================================================================
      // ACT 4 (29.0s – 36.0s): INDIE GAME TRAILER — HD-2D DIORAMA (NO CRT, 4K HUD)
      // =========================================================================
      {
        id: 'act4-cathedral',
        type: 'media',
        from: 29.0,
        to: 36.02,
        assetId: 'game-cathedral',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fit: 'cover',
        radius: 0,
      },
      ...act4CathedralFx,
      {
        id: 'act4-caption',
        type: 'group',
        fixed: true,
        from: 29.6,
        to: 35.6,
        x: 640,
        y: 238,
        opacity: [
          { t: 29.6, value: 0 },
          { t: 30.2, value: 1, easing: 'easeOutCubic' },
          { t: 35.1, value: 1 },
          { t: 35.6, value: 0, easing: 'easeInOutCubic' },
        ],
        children: [
          {
            id: 'act4-scrim',
            type: 'card',
            x: -410,
            y: -46,
            width: 820,
            height: 92,
            radius: 10,
            fill: 'rgba(8, 7, 14, 0.76)',
          },
          {
            id: 'act4-kicker',
            type: 'text',
            x: 0,
            y: -20,
            text: 'INDIE GAME TRAILERS · LIVING PARTICLES & LIGHTS',
            fontSize: 11.5,
            fontFamily: 'pixel',
            letterSpacing: 0.6,
            color: '#FFD23F',
            align: 'center',
            baseline: 'middle',
          },
          {
            id: 'act4-title',
            type: 'text',
            x: 0,
            y: 18,
            text: 'HD-2D DIORAMA & GOD RAYS',
            fontSize: 25,
            fontFamily: 'pixel',
            letterSpacing: 1.0,
            color: '#FFF9EB',
            align: 'center',
            baseline: 'middle',
          },
        ],
      },
      shaderTagPill('tag-act4', 29.1, 35.9, 'SHADER', 'preset = "hd2d"  (fire + sunbeams)', '#FFD23F'),

      // =========================================================================
      // ACT 5 (36.0s – 43.5s): 16-BIT CRT -> LIVE COMBINED `["hd2d", "crt16"]`
      // =========================================================================
      {
        id: 'act5-boss',
        type: 'media',
        from: 36.0,
        to: 43.52,
        assetId: 'game-boss',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fit: 'cover',
        radius: 0,
      },
      {
        id: 'act5-slash',
        type: 'path',
        from: 39.25,
        to: 40.05,
        d: 'M 490 248 Q 775 210 810 448 Q 720 512 555 496',
        stroke: '#FFF6B8',
        strokeWidth: 8,
        draw: [
          { t: 39.25, value: 0 },
          { t: 39.56, value: 1, easing: 'easeOutExpo' },
        ],
        opacity: [
          { t: 39.25, value: 0 },
          { t: 39.45, value: 1 },
          { t: 40.05, value: 0, easing: 'easeOutCubic' },
        ],
      },
      ...act5BossFx,
      {
        id: 'act5-banner-a',
        type: 'group',
        fixed: true,
        from: 36.15,
        to: 39.48,
        x: 976,
        y: 89,
        opacity: [
          { t: 36.15, value: 0 },
          { t: 36.4, value: 1, easing: 'easeOutCubic' },
          { t: 39.32, value: 1 },
          { t: 39.48, value: 0 },
        ],
        children: [
          {
            id: 'act5-a-bg',
            type: 'card',
            x: -260,
            y: -21,
            width: 520,
            height: 42,
            radius: 10,
            fill: 'rgba(10, 10, 16, 0.90)',
            stroke: '#FF7EA7',
            strokeWidth: 1.5,
          },
          {
            id: 'act5-a-txt',
            type: 'text',
            x: 0,
            y: 0,
            text: 'CALIBRATED 16-BIT SONY PVM CRT',
            fontSize: 12,
            fontFamily: 'pixel',
            letterSpacing: 0.6,
            color: '#FFF6E0',
            align: 'center',
            baseline: 'middle',
          },
        ],
      },
      {
        id: 'act5-banner-b',
        type: 'group',
        fixed: true,
        from: 39.5,
        to: 43.4,
        x: 936,
        y: 89,
        opacity: [
          { t: 39.5, value: 0 },
          { t: 39.75, value: 1, easing: 'springSnappy' },
          { t: 43.1, value: 1 },
          { t: 43.4, value: 0 },
        ],
        children: [
          {
            id: 'act5-b-bg',
            type: 'card',
            x: -300,
            y: -21,
            width: 600,
            height: 42,
            radius: 10,
            fill: 'rgba(10, 10, 16, 0.90)',
            stroke: '#FFD23F',
            strokeWidth: 1.5,
          },
          {
            id: 'act5-b-txt',
            type: 'text',
            x: 0,
            y: 0,
            text: 'LIVE STACKED: HD-2D + 16-BIT CRT SCANLINES',
            fontSize: 11.5,
            fontFamily: 'pixel',
            letterSpacing: 0.5,
            color: '#FFD23F',
            align: 'center',
            baseline: 'middle',
          },
        ],
      },
      {
        id: 'act5-hp',
        type: 'group',
        fixed: true,
        from: 36.15,
        to: 43.4,
        x: 640,
        y: 626,
        children: [
          {
            id: 'act5-hp-name',
            type: 'text',
            x: -290,
            y: -22,
            text: 'SOLARIS, HOLLOW WARDEN',
            fontSize: 13.5,
            fontFamily: 'pixel',
            letterSpacing: 0.8,
            color: '#FFF5DF',
            align: 'left',
            baseline: 'middle',
          },
          {
            id: 'act5-hp-bg',
            type: 'rect',
            x: -290,
            y: -4,
            width: 580,
            height: 14,
            radius: 3,
            fill: 'rgba(12, 10, 18, 0.92)',
            stroke: '#C8A45D',
            strokeWidth: 1.5,
          },
          {
            id: 'act5-hp-trail',
            type: 'rect',
            x: -288,
            y: -2,
            width: [
              { t: 36.15, value: 496 },
              { t: 39.95, value: 496 },
              { t: 41.2, value: 265, easing: 'easeOutCubic' },
            ],
            height: 10,
            radius: 2,
            fill: '#FFD23F',
          },
          {
            id: 'act5-hp-fill',
            type: 'rect',
            x: -288,
            y: -2,
            width: [
              { t: 36.15, value: 496 },
              { t: 39.52, value: 496 },
              { t: 39.88, value: 265, easing: 'easeOutExpo' },
            ],
            height: 10,
            radius: 2,
            fill: '#D92648',
          },
        ],
      },
      shaderTagPill('tag-act5a', 36.08, 39.48, 'SHADER', 'preset = "crt16"  (PVM + 240p)', '#FF7EA7'),
      shaderTagPill('tag-act5b', 39.5, 43.42, 'COMBINED', 'presets = ["hd2d", "crt16"]', '#FFD23F'),

      // Cinematic 2.39:1 letterbox bars strictly during Game Acts (29.0s..43.5s)
      {
        id: 'reel-bar-top',
        type: 'rect',
        fixed: true,
        from: 29.0,
        to: 43.5,
        x: 0,
        y: 0,
        width: 1280,
        height: 54,
        fill: '#050508',
      },
      {
        id: 'reel-bar-bottom',
        type: 'rect',
        fixed: true,
        from: 29.0,
        to: 43.5,
        x: 0,
        y: 666,
        width: 1280,
        height: 54,
        fill: '#050508',
      },

      // =========================================================================
      // ACT 6 (43.5s – 54.0s): CLEAN CINEMATOGRAPHIC APPLE-BENTO UI & PERFORMANCE
      // =========================================================================
      {
        id: 'act6-bg',
        type: 'rect',
        from: 43.5,
        to: 54.02,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#F5F5F7',
      },
      {
        id: 'act6-grid',
        type: 'grid',
        from: 43.5,
        to: 54.02,
        spacing: 40,
        color: '#E6E6EC',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act6-hdr-title',
        type: 'text',
        from: 43.65,
        to: 54.0,
        x: 68,
        y: 44,
        text: 'Web Dev Bento UI & Real-Time GPU Performance',
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: -0.9,
        color: '#18181B',
        stagger: 'word',
        staggerDelay: 0.055,
      },
      {
        id: 'act6-hdr-badge',
        type: 'badge',
        fixed: true,
        from: 43.8,
        to: 54.0,
        x: 868,
        y: 16,
        text: 'preset = "anamorphic" · 2:1 Optics',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#38BDF8',
        fontSize: 13,
      },
      {
        id: 'bento-c1',
        type: 'card',
        from: 43.75,
        to: 54.0,
        x: 68,
        y: springTo(43.75, 144, 108, { easing: 'springSnappy' }),
        width: 370,
        height: 206,
        radius: 20,
        fill: '#1D1D1F',
        shadow: { color: 'rgba(15, 23, 42, 0.14)', blur: 28, offsetY: 12 },
      },
      {
        id: 'bento-c1-k',
        type: 'text',
        from: 43.95,
        to: 54.0,
        x: 96,
        y: 136,
        text: 'HARDWARE H.264 EXPORT',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#A1A1AA',
      },
      {
        id: 'bento-c1-num',
        type: 'counter',
        from: 44.1,
        to: 54.0,
        x: 96,
        y: 170,
        value: [
          { t: 44.1, value: 0 },
          { t: 46.0, value: 200, easing: 'easeOutExpo' },
        ],
        suffix: ' fps',
        decimals: 0,
        fontSize: 56,
        fontWeight: 900,
        color: '#FFD23F',
        letterSpacing: -1.8,
      },
      {
        id: 'bento-c1-sub',
        type: 'text',
        from: 44.25,
        to: 54.0,
        x: 96,
        y: 254,
        text: 'WebGPU + WebCodecs · 4K 60 fps hardware',
        fontSize: 14,
        fontWeight: 500,
        color: '#D4D4D8',
      },
      {
        id: 'bento-c1-tag',
        type: 'text',
        from: 44.4,
        to: 54.0,
        x: 96,
        y: 280,
        text: '14× faster than headless browser renderers',
        fontSize: 13,
        fontWeight: 600,
        color: '#5CCB93',
      },
      {
        id: 'bento-c2',
        type: 'card',
        from: 43.9,
        to: 54.0,
        x: 454,
        y: springTo(43.9, 144, 108, { easing: 'springSnappy' }),
        width: 370,
        height: 206,
        radius: 20,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.05)', blur: 20, offsetY: 8 },
      },
      {
        id: 'bento-c2-k',
        type: 'text',
        from: 44.1,
        to: 54.0,
        x: 482,
        y: 136,
        text: 'LIVE GPU FRAME SUBMIT',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#71717A',
      },
      {
        id: 'bento-c2-num',
        type: 'text',
        from: 44.2,
        to: 54.0,
        x: 482,
        y: 168,
        text: '0.3 ms',
        fontSize: 48,
        fontWeight: 900,
        color: '#18181B',
        letterSpacing: -1.5,
      },
      {
        id: 'bento-c2-pill',
        type: 'badge',
        from: 44.35,
        to: 54.0,
        x: 668,
        y: 176,
        text: '0 KB video',
        fill: '#F5F5F7',
        color: '#17754A',
        dotColor: '#17754A',
        fontSize: 13,
      },
      {
        id: 'bento-c2-spark',
        type: 'sparkline',
        from: 44.4,
        to: 54.0,
        x: 482,
        y: 234,
        width: 314,
        height: 58,
        values: [0.34, 0.31, 0.28, 0.33, 0.29, 0.3, 0.27, 0.32, 0.28, 0.29, 0.3, 0.28],
        stroke: '#17754A',
        strokeWidth: 2.5,
        fillTop: 'rgba(23, 117, 74, 0.16)',
        fillBottom: 'rgba(23, 117, 74, 0.0)',
        showEndDot: true,
        draw: [
          { t: 44.4, value: 0 },
          { t: 46.6, value: 1, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'bento-c3',
        type: 'card',
        from: 44.05,
        to: 54.0,
        x: 840,
        y: springTo(44.05, 144, 108, { easing: 'springSnappy' }),
        width: 372,
        height: 206,
        radius: 20,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.05)', blur: 20, offsetY: 8 },
      },
      {
        id: 'bento-c3-k',
        type: 'text',
        from: 44.2,
        to: 54.0,
        x: 868,
        y: 136,
        text: 'LIVE QUALITY & VSYNC',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#71717A',
      },
      {
        id: 'bento-res-track',
        type: 'rect',
        from: 44.3,
        to: 54.0,
        x: 868,
        y: 168,
        width: 316,
        height: 44,
        radius: 12,
        fill: '#F5F5F7',
      },
      {
        id: 'bento-res-active',
        type: 'rect',
        from: 44.3,
        to: 54.0,
        x: [
          { t: 44.3, value: 974 },
          { t: 48.98, value: 974 },
          { t: 49.35, value: 1080, easing: 'springSnappy' },
        ],
        y: 172,
        width: 100,
        height: 36,
        radius: 9,
        fill: '#FFD23F',
      },
      {
        id: 'bento-res-720',
        type: 'text',
        from: 44.3,
        to: 54.0,
        x: 922,
        y: 190,
        text: '720p',
        fontSize: 15,
        fontWeight: 700,
        color: '#52525B',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'bento-res-1080',
        type: 'text',
        from: 44.3,
        to: 54.0,
        x: 1024,
        y: 190,
        text: '1080p',
        fontSize: 15,
        fontWeight: 800,
        color: '#2B1A10',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'bento-res-4k',
        type: 'text',
        from: 44.3,
        to: 54.0,
        x: 1130,
        y: 190,
        text: '4K',
        fontSize: 15,
        fontWeight: 900,
        color: '#18181B',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'bento-c3-stat1',
        type: 'text',
        from: 44.4,
        to: 49.04,
        x: 868,
        y: 242,
        text: '1920×1080 · 120 fps VSync locked',
        fontSize: 14,
        fontWeight: 700,
        fontFamily: 'mono',
        color: '#18181B',
      },
      {
        id: 'bento-c3-stat2',
        type: 'text',
        from: 49.04,
        to: 54.0,
        x: 868,
        y: 242,
        text: '3840×2160 4K · 120 fps VSync locked',
        fontSize: 14,
        fontWeight: 800,
        fontFamily: 'mono',
        color: '#C42C61',
      },
      {
        id: 'bento-c3-sub',
        type: 'text',
        from: 44.45,
        to: 54.0,
        x: 868,
        y: 274,
        text: 'Auto-fits inline cards · native 4K fullscreen',
        fontSize: 13,
        fontWeight: 500,
        color: '#71717A',
      },
      {
        id: 'bento-c4',
        type: 'card',
        from: 44.2,
        to: 54.0,
        x: 68,
        y: springTo(44.2, 366, 330, { easing: 'springSnappy' }),
        width: 636,
        height: 322,
        radius: 20,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.05)', blur: 20, offsetY: 8 },
      },
      {
        id: 'bento-c4-k',
        type: 'text',
        from: 44.4,
        to: 54.0,
        x: 96,
        y: 360,
        text: 'RENDER THROUGHPUT · 60 FPS H.264 MP4',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#71717A',
      },
      {
        id: 'bento-bars',
        type: 'barChart',
        from: 44.6,
        to: 54.0,
        x: 96,
        y: 400,
        width: 580,
        height: 220,
        barHeight: 30,
        gap: 28,
        labelColor: '#18181B',
        trackColor: '#F1F1F5',
        stagger: 0.22,
        progress: [
          { t: 44.6, value: 0 },
          { t: 47.0, value: 1, easing: 'easeOutExpo' },
        ],
        bars: [
          { label: 'bebou-motion (WebGPU + WebCodecs)', value: 200, max: 210, color: '#C42C61', valueLabel: '200 fps' },
          { label: 'bebou-motion (4K WebGPU)', value: 96, max: 210, color: '#1D1D1F', valueLabel: '96 fps' },
          { label: 'Headless DOM + CPU FFmpeg', value: 14, max: 210, color: '#A1A1AA', valueLabel: '14 fps' },
        ],
      },
      {
        id: 'bento-c5',
        type: 'card',
        from: 44.35,
        to: 54.0,
        x: 720,
        y: springTo(44.35, 366, 330, { easing: 'springSnappy' }),
        width: 492,
        height: 322,
        radius: 20,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.05)', blur: 20, offsetY: 8 },
      },
      {
        id: 'bento-c5-k',
        type: 'text',
        from: 44.55,
        to: 54.0,
        x: 748,
        y: 360,
        text: 'SINGLE-PASS COMPOSABLE PIPELINE',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        letterSpacing: 1.5,
        color: '#71717A',
      },
      {
        id: 'pipe-n1',
        type: 'card',
        from: 44.8,
        to: 54.0,
        x: 748,
        y: 404,
        width: 122,
        height: 76,
        radius: 12,
        fill: '#F5F5F7',
        stroke: '#D4D4D8',
      },
      {
        id: 'pipe-n1-t',
        type: 'text',
        from: 44.8,
        to: 54.0,
        x: 809,
        y: 434,
        text: 'TOML + HTML',
        fontSize: 13.5,
        fontWeight: 800,
        color: '#18181B',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-n1-s',
        type: 'text',
        from: 44.8,
        to: 54.0,
        x: 809,
        y: 456,
        text: 'Scenes & Cues',
        fontSize: 11.5,
        color: '#71717A',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-e1',
        type: 'path',
        from: 45.2,
        to: 54.0,
        points: [
          [870, 442],
          [904, 442],
        ],
        stroke: '#27272A',
        strokeWidth: 2.2,
        arrowEnd: true,
        draw: [
          { t: 45.2, value: 0 },
          { t: 45.9, value: 1, easing: 'easeOutCubic' },
        ],
        pulse: [
          { t: 46.0, value: 0 },
          { t: 48.2, value: 1, easing: 'linear' },
          { t: 48.21, value: 0 },
          { t: 50.6, value: 1, easing: 'linear' },
          { t: 50.61, value: 0 },
          { t: 53.0, value: 1, easing: 'linear' },
        ],
        pulseColor: '#C42C61',
        pulseRadius: 4.5,
      },
      {
        id: 'pipe-n2',
        type: 'card',
        from: 45.0,
        to: 54.0,
        x: 906,
        y: 404,
        width: 128,
        height: 76,
        radius: 12,
        fill: '#1D1D1F',
      },
      {
        id: 'pipe-n2-t',
        type: 'text',
        from: 45.0,
        to: 54.0,
        x: 970,
        y: 434,
        text: 'WGSL',
        fontSize: 15,
        fontWeight: 800,
        color: '#FFD23F',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-n2-s',
        type: 'text',
        from: 45.0,
        to: 54.0,
        x: 970,
        y: 456,
        text: 'Shader + 4K HUD',
        fontSize: 11,
        color: '#D4D4D8',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-e2',
        type: 'path',
        from: 45.4,
        to: 54.0,
        points: [
          [1034, 442],
          [1066, 442],
        ],
        stroke: '#27272A',
        strokeWidth: 2.2,
        arrowEnd: true,
        draw: [
          { t: 45.4, value: 0 },
          { t: 46.1, value: 1, easing: 'easeOutCubic' },
        ],
        pulse: [
          { t: 46.3, value: 0 },
          { t: 48.6, value: 1, easing: 'linear' },
          { t: 48.61, value: 0 },
          { t: 51.0, value: 1, easing: 'linear' },
          { t: 51.01, value: 0 },
          { t: 53.4, value: 1, easing: 'linear' },
        ],
        pulseColor: '#C42C61',
        pulseRadius: 4.5,
      },
      {
        id: 'pipe-n3',
        type: 'card',
        from: 45.2,
        to: 54.0,
        x: 1068,
        y: 404,
        width: 116,
        height: 76,
        radius: 12,
        fill: '#F5F5F7',
        stroke: '#D4D4D8',
      },
      {
        id: 'pipe-n3-t',
        type: 'text',
        from: 45.2,
        to: 54.0,
        x: 1126,
        y: 434,
        text: 'GPU / MP4',
        fontSize: 14,
        fontWeight: 800,
        color: '#18181B',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-n3-s',
        type: 'text',
        from: 45.2,
        to: 54.0,
        x: 1126,
        y: 456,
        text: 'Live & 4K CLI',
        fontSize: 11.5,
        color: '#71717A',
        align: 'center',
        baseline: 'middle',
      },
      {
        id: 'pipe-combo-lbl',
        type: 'text',
        from: 45.6,
        to: 54.0,
        x: 748,
        y: 512,
        text: 'Clean cinema or stacked shaders:',
        fontSize: 13.5,
        fontWeight: 600,
        color: '#52525B',
      },
      {
        id: 'pipe-combo-1',
        type: 'badge',
        from: 45.8,
        to: 54.0,
        x: 748,
        y: 544,
        text: 'clean / cinema 3D',
        fill: '#F5F5F7',
        color: '#18181B',
        stroke: '#D4D4D8',
        dotColor: '#17754A',
        fontSize: 12,
        paddingX: 11,
      },
      {
        id: 'pipe-combo-2',
        type: 'badge',
        from: 46.05,
        to: 54.0,
        x: 912,
        y: 544,
        text: 'hd2d + crt16',
        fill: '#F5F5F7',
        color: '#18181B',
        stroke: '#D4D4D8',
        dotColor: '#FFD23F',
        fontSize: 12,
        paddingX: 11,
      },
      {
        id: 'pipe-combo-3',
        type: 'badge',
        from: 46.3,
        to: 54.0,
        x: 748,
        y: 586,
        text: 'inline HTML/CSS',
        fill: '#F5F5F7',
        color: '#18181B',
        stroke: '#D4D4D8',
        dotColor: '#38BDF8',
        fontSize: 12,
        paddingX: 11,
      },
      {
        id: 'pipe-combo-4',
        type: 'badge',
        from: 46.55,
        to: 54.0,
        x: 912,
        y: 586,
        text: '4K VSync & MP4',
        fill: '#F5F5F7',
        color: '#18181B',
        stroke: '#D4D4D8',
        dotColor: '#C42C61',
        fontSize: 12,
        paddingX: 11,
      },
      {
        id: 'act6-cursor',
        type: 'cursor',
        from: 46.5,
        to: 53.75,
        size: 26,
        fill: '#18181B',
        stroke: '#FFFFFF',
        rippleColor: '#C42C61',
        waypoints: [
          { t: 46.5, x: 640, y: 420 },
          { t: 48.55, x: 1130, y: 192, arc: -45 },
          { t: 49.0, x: 1130, y: 192, click: true },
          { t: 51.2, x: 970, y: 442, arc: 30 },
          { t: 53.5, x: 970, y: 442 },
        ],
      },

      // =========================================================================
      // ACT 7 (54.0s – 67.0s): PROCEDURAL AUDIO SHADERS & SEPARATE SFX WAV STEM
      // =========================================================================
      {
        id: 'act7-audio-bg',
        type: 'rect',
        from: 54.0,
        to: 67.02,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#F5F5F7',
      },
      {
        id: 'act7-audio-grid',
        type: 'grid',
        from: 54.0,
        to: 67.02,
        spacing: 40,
        color: '#E6E6EC',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act7-audio-hdr',
        type: 'text',
        from: 54.15,
        to: 67.0,
        x: 68,
        y: 46,
        text: 'Audio Shaders — Separate Procedural SFX Track',
        fontSize: 30,
        fontWeight: 800,
        letterSpacing: -0.9,
        color: '#18181B',
        stagger: 'word',
        staggerDelay: 0.055,
      },
      {
        id: 'act7-pill-a',
        type: 'badge',
        fixed: true,
        from: 54.25,
        to: 59.5,
        x: 916,
        y: 16,
        text: 'audio = "webgpu" · Zero samples',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#5CCB93',
        fontSize: 13,
      },
      {
        id: 'act7-pill-b',
        type: 'badge',
        fixed: true,
        from: 59.5,
        to: 67.0,
        x: 892,
        y: 16,
        text: 'stem = "sfx.wav" · Ready for music',
        fill: '#18181B',
        color: '#FFFFFF',
        dotColor: '#FFD23F',
        fontSize: 13,
      },
      {
        id: 'act7-code',
        type: 'code',
        from: 54.2,
        to: 67.0,
        x: 68,
        y: springTo(54.2, 152, 112, { easing: 'springSnappy' }),
        width: 510,
        height: 414,
        radius: 18,
        theme: 'dark',
        fontSize: 13.5,
        title: 'audio-stem.toml — optional foley, zero music',
        showDots: true,
        shadow: { color: 'rgba(15, 23, 42, 0.14)', blur: 30, offsetY: 12 },
        lines: [
          '[audio]',
          'enabled = true     # Off by default',
          'preset = "auto"    # Tracks [shader] cues',
          '',
          '# Export silent 4K MP4 + lossless WAV stem:',
          '# $ bebou-motion render scene.toml \\',
          '#     --no-audio --audio-out sfx.wav',
          '',
          '# Mix external music later with FFmpeg:',
          '# $ ffmpeg -i video.mp4 -i sfx.wav \\',
          '#     -i music.wav -filter_complex amix out.mp4',
        ],
        visibleChars: [
          { t: 54.35, value: 0 },
          { t: 58.6, value: 365, easing: 'linear' },
        ],
        highlightLine: [
          { t: 54.8, value: 2 },
          { t: 56.4, value: 7 },
          { t: 59.8, value: 11 },
        ],
      },
      {
        id: 'act7-keycap-hint',
        type: 'text',
        from: 55.0,
        to: 67.0,
        x: 68,
        y: 562,
        text: 'Toggle live GPU foley in Studio:',
        fontSize: 14.5,
        fontWeight: 700,
        color: '#52525B',
      },
      {
        id: 'act7-keycap-m',
        type: 'keycap',
        from: 55.0,
        to: 67.0,
        x: 332,
        y: 544,
        keys: ['M', 'Sound'],
        theme: 'light',
        pressed: [
          { t: 59.65, value: 0 },
          { t: 59.72, value: 1 },
          { t: 59.98, value: 1 },
          { t: 60.05, value: 0 },
        ],
      },
      {
        id: 'act7-bridge',
        type: 'path',
        from: 58.2,
        to: 67.0,
        points: [
          [574, 344],
          [616, 344],
        ],
        stroke: '#27272A',
        strokeWidth: 2.5,
        arrowEnd: true,
        draw: [
          { t: 58.2, value: 0 },
          { t: 58.85, value: 1, easing: 'easeOutCubic' },
        ],
        pulse: [
          { t: 59.0, value: 0 },
          { t: 61.5, value: 1, easing: 'linear' },
          { t: 61.51, value: 0 },
          { t: 64.2, value: 1, easing: 'linear' },
        ],
        pulseColor: '#C42C61',
        pulseRadius: 5,
      },
      {
        id: 'act7-stem-html',
        type: 'html',
        from: 54.45,
        to: 67.0,
        x: 620,
        y: springTo(54.45, 152, 112, { easing: 'springSnappy' }),
        width: 592,
        height: 486,
        radius: 20,
        dpr: 3,
        shadow: { color: 'rgba(15, 23, 42, 0.12)', blur: 32, offsetY: 14 },
        html: audioStemMarkup,
        css: audioStemCss,
      },
      {
        id: 'act7-foot-note',
        type: 'text',
        from: 55.0,
        to: 67.0,
        x: 68,
        y: 638,
        text: '100% procedural WebGPU WGSL Compute + Rust WASM · Mechanical keys, clicks, shaders & particles · Zero music',
        fontSize: 15,
        fontWeight: 600,
        color: '#52525B',
      },
      {
        id: 'act7-cursor',
        type: 'cursor',
        from: 59.2,
        to: 66.6,
        size: 26,
        fill: '#18181B',
        stroke: '#FFFFFF',
        rippleColor: '#C42C61',
        waypoints: [
          { t: 59.2, x: 420, y: 500 },
          { t: 61.3, x: 1096, y: 546, arc: -36 },
          { t: 61.85, x: 1096, y: 546, click: true },
          { t: 63.9, x: 920, y: 365, arc: 24 },
          { t: 66.3, x: 920, y: 365 },
        ],
      },

      // =========================================================================
      // ACT 8 (67.0s – 73.0s): WEBGPU PARTICLE TRANSITION + `motion.bebou.app` LOCKUP
      // =========================================================================
      {
        id: 'act7-bg',
        type: 'rect',
        from: 67.0,
        to: 73.0,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#09090D',
      },
      {
        id: 'act7-grid',
        type: 'grid',
        from: 67.0,
        to: 73.0,
        spacing: 48,
        color: '#171722',
        variant: 'lines',
        lineWidth: 1,
      },
      {
        id: 'act8-gpu-particles',
        type: 'gpuParticles',
        from: 66.85,
        to: 73.0,
        fixed: true,
        preset: 'shards',
        count: 90000,
        shape: 'spark',
        shardRatio: 0.014,
        shardShapes: ['tri', 'square', 'diamond', 'ring'],
        size: 1.7,
        shardSize: 7.4,
        stretch: 2.4,
        blend: 'additive',
        exposure: 1.15,
        springStiffness: 56,
        springDamping: 0.88,
        palette: ['#FFD23F', '#FF7EA7', '#FF6B2B', '#FFF6D8'],
        shardPalette: ['#38BDF8', '#34D399', '#FF7EA7', '#FFD23F'],
        seed: 808,
        opacity: [
          { t: 66.85, value: 0 },
          { t: 67.02, value: 1, easing: 'easeOutCubic' },
          { t: 68.7, value: 1 },
          { t: 69.3, value: 0.72, easing: 'easeInOutCubic' },
          { t: 73.0, value: 0.72 },
        ],
        interactive: {
          enabled: true,
          mode: 'vortex',
          radius: 195,
          strength: 2200,
          dragBoost: 2.2,
        },
        targets: [
          {
            at: 66.85,
            kind: 'vortex',
            radius: 230,
            innerRadius: 95,
            palette: ['#FFD23F', '#FF7EA7', '#FF6B2B', '#FFF6D8'],
            shardPalette: ['#38BDF8', '#34D399', '#FF7EA7', '#FFD23F'],
          },
          {
            at: 67.15,
            kind: 'text',
            text: 'BEBOU MOTION',
            fontSize: 80,
            fontWeight: 900,
            letterSpacing: 7,
            offsetX: 640,
            offsetY: 318,
            edgeWeight: 2.3,
            transition: 'morph',
            transitionDuration: 0.72,
            hold: 0.82,
            palette: ['#FFD23F', '#FF7EA7', '#FFFFFF'],
            shardPalette: ['#38BDF8', '#FFD23F', '#FF7EA7'],
          },
          {
            at: 68.7,
            kind: 'vortex',
            radius: 405,
            innerRadius: 295,
            transition: 'shatter',
            burstImpulse: 560,
            transitionDuration: 0.78,
            palette: ['#38BDF8', '#818CF8', '#FF7EA7', '#FFD23F'],
            shardPalette: ['#38BDF8', '#34D399', '#FF7EA7', '#FFD23F'],
          },
        ],
      },
      {
        id: 'act7-lockup',
        type: 'group',
        fixed: true,
        from: 68.3,
        to: 73.0,
        x: 640,
        y: 344,
        opacity: [
          { t: 68.3, value: 0 },
          { t: 68.7, value: 1, easing: 'easeOutCubic' },
          { t: 73.0, value: 1 },
        ],
        children: [
          {
            id: 'a7-kicker',
            type: 'text',
            x: 0,
            y: -92,
            text: 'OPEN-SOURCE 4K WEBGPU MOTION, PARTICLES & AUDIO ENGINE',
            fontSize: 14.5,
            fontWeight: 800,
            letterSpacing: 4.5,
            color: '#FF7EA7',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 68.6, value: 0 },
              { t: 69.05, value: 1, easing: 'easeOutCubic' },
            ],
          },
          {
            id: 'a7-title',
            type: 'text',
            from: 68.3,
            x: 0,
            y: -26,
            text: 'BEBOU MOTION',
            fontSize: 80,
            fontWeight: 900,
            letterSpacing: 7,
            color: '#FFFFFF',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 68.3, value: 0 },
              { t: 68.7, value: 1, easing: 'easeOutCubic' },
            ],
          },
          {
            id: 'a7-rule',
            type: 'rect',
            x: -180,
            y: 26,
            width: 360,
            height: 3,
            fill: '#FFD23F',
            scaleX: [
              { t: 68.3, value: 0 },
              { t: 69.05, value: 1, easing: 'easeOutExpo' },
            ],
          },
          {
            id: 'a7-pill-bg',
            type: 'card',
            x: -175,
            y: 50,
            width: 350,
            height: 48,
            radius: 12,
            fill: '#FFD23F',
            opacity: [
              { t: 68.45, value: 0 },
              { t: 68.95, value: 1, easing: 'springSnappy' },
            ],
          },
          {
            id: 'a7-pill-txt',
            type: 'text',
            x: 0,
            y: 74,
            text: 'motion.bebou.app',
            fontSize: 22,
            fontWeight: 900,
            fontFamily: 'mono',
            color: '#2B1A10',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 68.45, value: 0 },
              { t: 68.95, value: 1, easing: 'springSnappy' },
            ],
          },
          {
            id: 'a7-sub',
            type: 'text',
            x: 0,
            y: 128,
            text: 'CODE + HTML/CSS  ·  GPU SHADERS  ·  100K PARTICLES  ·  SFX WAV STEM',
            fontSize: 13.5,
            fontWeight: 700,
            letterSpacing: 1.9,
            color: '#CBD5E1',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 68.8, value: 0 },
              { t: 69.35, value: 1, easing: 'easeOutCubic' },
            ],
          },
          {
            id: 'a7-cli',
            type: 'text',
            x: 0,
            y: 162,
            text: 'npx github:PPACI/bebou-motion render --demo motion-flagship-reel --resolution 4k --audio',
            fontSize: 13.5,
            fontWeight: 600,
            fontFamily: 'mono',
            color: '#94A3B8',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 69.1, value: 0 },
              { t: 69.65, value: 1, easing: 'easeOutCubic' },
            ],
          },
        ],
      },

      // =========================================================================
      // CRISP CUT FLASHES BETWEEN ACTS (kept short ~0.3s so pacing stays snappy)
      // =========================================================================
      {
        id: 'flash-1',
        type: 'rect',
        fixed: true,
        from: 7.92,
        to: 8.22,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFFFFF',
        opacity: [
          { t: 7.92, value: 0 },
          { t: 8.02, value: 0.85 },
          { t: 8.22, value: 0, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'flash-2',
        type: 'rect',
        fixed: true,
        from: 18.42,
        to: 18.72,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFFFFF',
        opacity: [
          { t: 18.42, value: 0 },
          { t: 18.52, value: 0.82 },
          { t: 18.72, value: 0, easing: 'easeOutCubic' },
        ],
      },
      // Physical WebGPU compute shards shatter bursting right on the Act 3 -> Act 4 (HD-2D Cathedral) cut
      {
        id: 'trans-a3-a4-particles',
        type: 'gpuParticles',
        fixed: true,
        from: 28.98,
        to: 30.15,
        preset: 'shards',
        count: 60000,
        shape: 'spark',
        shardRatio: 0.015,
        shardShapes: ['tri', 'square', 'diamond', 'ring'],
        size: 1.8,
        shardSize: 7.5,
        stretch: 2.8,
        blend: 'additive',
        exposure: 1.15,
        palette: ['#FFD23F', '#FF7EA7', '#FF6B2B', '#FFF5D6'],
        shardPalette: ['#38BDF8', '#FFD23F', '#FF7EA7'],
        seed: 304,
        opacity: [
          { t: 28.98, value: 0 },
          { t: 29.06, value: 0.96, easing: 'easeOutCubic' },
          { t: 29.35, value: 0.9 },
          { t: 30.15, value: 0, easing: 'easeOutCubic' },
        ],
        targets: [
          {
            at: 28.98,
            kind: 'vortex',
            radius: 170,
            innerRadius: 55,
          },
          {
            at: 29.04,
            kind: 'field',
            transition: 'shatter',
            burstImpulse: 1050,
            transitionDuration: 0.35,
          },
        ],
      },
      {
        id: 'flash-4',
        type: 'rect',
        fixed: true,
        from: 35.92,
        to: 36.22,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFE4E6',
        opacity: [
          { t: 35.92, value: 0 },
          { t: 36.02, value: 0.78 },
          { t: 36.22, value: 0, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'flash-5',
        type: 'rect',
        fixed: true,
        from: 39.42,
        to: 39.76,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FEF08A',
        opacity: [
          { t: 39.42, value: 0 },
          { t: 39.52, value: 0.88 },
          { t: 39.76, value: 0, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'flash-6',
        type: 'rect',
        fixed: true,
        from: 43.42,
        to: 43.72,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFFFFF',
        opacity: [
          { t: 43.42, value: 0 },
          { t: 43.52, value: 0.9 },
          { t: 43.72, value: 0, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'flash-7',
        type: 'rect',
        fixed: true,
        from: 53.92,
        to: 54.22,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFFFFF',
        opacity: [
          { t: 53.92, value: 0 },
          { t: 54.02, value: 0.8 },
          { t: 54.22, value: 0, easing: 'easeOutCubic' },
        ],
      },
    ],
  };
}
