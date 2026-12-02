import { springTo } from '../timeline.js';
const PR_CSS = `
.pr-card {
  width: 100%; height: 100%;
  background: #FFFFFF;
  border: 1px solid #E4E4E7;
  border-radius: 18px;
  display: flex; flex-direction: column;
  overflow: hidden;
  font-size: 12.5px;
}
.pr-top {
  padding: 16px 20px 14px;
  border-bottom: 1px solid #E4E4E7;
  background: #FAFAFB;
}
.pr-title-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.pr-title { font-size: 17px; font-weight: 800; letter-spacing: -0.02em; color: #18181B; }
.pr-num { color: #71717A; font-weight: 600; }
.pr-meta { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 11.5px; color: #52525B; }
.branch { font-family: ui-monospace, monospace; background: #EFF6FF; color: #1D4ED8; padding: 2px 7px; border-radius: 6px; font-weight: 600; font-size: 11px; }
.status-open { background: #ECFDF5; color: #17754A; border: 1px solid #A7F3D0; padding: 3px 10px; border-radius: 99px; font-weight: 700; font-size: 11.5px; }
.status-merged { background: #F3E8FF; color: #7C3AED; border: 1px solid #DDD6FE; padding: 3px 10px; border-radius: 99px; font-weight: 700; font-size: 11.5px; }
.file-bar {
  display: flex; justify-content: space-between; align-items: center;
  padding: 8px 18px; background: #F5F5F7; border-bottom: 1px solid #E4E4E7;
  font-family: ui-monospace, monospace; font-size: 11.5px; color: #27272A; font-weight: 600;
}
.diff {
  flex: 1; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.8px; line-height: 1.72;
  padding: 8px 0; background: #FFFFFF;
}
.dline { display: grid; grid-template-columns: 36px 20px 1fr; padding: 0 14px; white-space: pre; }
.dline .ln { color: #A1A1AA; text-align: right; padding-right: 10px; user-select: none; }
.dline.del { background: #FEF2F2; color: #991B1B; }
.dline.del .sg { color: #DC2626; font-weight: 700; }
.dline.add { background: #F0FDF4; color: #14532D; }
.dline.add .sg { color: #16A34A; font-weight: 700; }
.dline.ctx { color: #3F3F46; }
`;
function buildPrHtml(merged) {
    const pill = merged
        ? `<span class="status-merged">Merged</span>`
        : `<span class="status-open">Open · Ready</span>`;
    return `
<div class="pr-card">
  <div class="pr-top">
    <div class="pr-title-row">
      <div class="pr-title">Fix WGSL non-uniform textureSample <span class="pr-num">#418</span></div>
      ${pill}
    </div>
    <div class="pr-meta">
      <span class="branch">feat/wgsl-blur</span>
      <span>→</span>
      <span class="branch">main</span>
      <span>·</span>
      <span style="color:#16A34A;font-weight:700">+14</span>
      <span style="color:#DC2626;font-weight:700">-4</span>
      <span>·</span>
      <span>src/webgpu.ts</span>
    </div>
  </div>
  <div class="file-bar">
    <span>src/webgpu.ts</span>
    <span style="color:#71717A">WGSL fragment shader</span>
  </div>
  <div class="diff">
    <div class="dline ctx"><span class="ln">52</span><span class="sg"> </span><span>  let mag = length(vel);</span></div>
    <div class="dline ctx"><span class="ln">53</span><span class="sg"> </span><span>  if (mag &lt; 0.00035) {</span></div>
    <div class="dline del"><span class="ln">54</span><span class="sg">-</span><span>    return textureSample(srcTex, samp, in.uv);</span></div>
    <div class="dline add"><span class="ln">54</span><span class="sg">+</span><span>    return textureSampleLevel(srcTex, samp, in.uv, 0.0);</span></div>
    <div class="dline ctx"><span class="ln">55</span><span class="sg"> </span><span>  }</span></div>
    <div class="dline ctx"><span class="ln">56</span><span class="sg"> </span><span>  var acc = vec4&lt;f32&gt;(0.0);</span></div>
    <div class="dline ctx"><span class="ln">57</span><span class="sg"> </span><span>  for (var i: i32 = -6; i &lt;= 6; i = i + 1) {</span></div>
    <div class="dline ctx"><span class="ln">58</span><span class="sg"> </span><span>    let f = f32(i) / 6.0;</span></div>
    <div class="dline ctx"><span class="ln">59</span><span class="sg"> </span><span>    let w = exp(-2.2 * f * f);</span></div>
    <div class="dline del"><span class="ln">60</span><span class="sg">-</span><span>    acc += textureSample(srcTex, samp, uv) * w;</span></div>
    <div class="dline add"><span class="ln">60</span><span class="sg">+</span><span>    acc += textureSampleLevel(srcTex, samp, uv, 0.0) * w;</span></div>
    <div class="dline ctx"><span class="ln">61</span><span class="sg"> </span><span>  }</span></div>
    <div class="dline ctx"><span class="ln">62</span><span class="sg"> </span><span>  return acc / wSum;</span></div>
  </div>
</div>`;
}
const REVIEW_COMMENT_CSS = `
.comment {
  width: 100%; height: 100%;
  background: #18181B; color: #FFFFFF;
  border: 1px solid #3F3F46; border-radius: 14px;
  padding: 13px 16px;
  display: flex; flex-direction: column; gap: 6px;
}
.c-hdr { display: flex; align-items: center; justify-content: space-between; font-size: 12px; }
.c-author { display: flex; align-items: center; gap: 8px; font-weight: 700; }
.avatar { width: 20px; height: 20px; border-radius: 6px; background: #FFD23F; color: #2B1A10; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; }
.c-tag { font-size: 10.5px; font-weight: 700; color: #FFD23F; background: #27272A; padding: 2px 7px; border-radius: 6px; }
.c-body { font-size: 12.2px; color: #D4D4D8; line-height: 1.45; }
.c-code { font-family: ui-monospace, monospace; color: #86EFAC; background: #27272A; padding: 1px 5px; border-radius: 4px; font-size: 11px; }
`;
const REVIEW_COMMENT_HTML = `
<div class="comment">
  <div class="c-hdr">
    <div class="c-author"><span class="avatar">B</span><span>WGSL Verifier</span></div>
    <span class="c-tag">Uniformity Pass ✓</span>
  </div>
  <div class="c-body">
    Switching to <span class="c-code">textureSampleLevel(..., 0.0)</span> removes implicit derivative checks inside per-fragment velocity branches. Zero pipeline validation stalls.
  </div>
</div>`;
const BENCH_CARD_CSS = `
.bench {
  width: 100%; height: 100%;
  background: #18181B; color: #FFFFFF;
  border-radius: 18px; padding: 18px 20px;
  display: flex; flex-direction: column; justify-content: space-between;
}
.b-hdr { display: flex; justify-content: space-between; align-items: center; }
.b-lbl { font-size: 11px; font-weight: 700; color: #A1A1AA; letter-spacing: 0.08em; text-transform: uppercase; font-family: ui-monospace, monospace; }
.b-pill { background: #27272A; color: #FFD23F; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 99px; }
.b-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 12px; }
.b-cell { background: #222226; border: 1px solid #2E2E34; border-radius: 12px; padding: 12px; height: 84px; }
.b-k { font-size: 11px; color: #A1A1AA; font-weight: 600; }
.b-v { font-size: 24px; font-weight: 800; letter-spacing: -0.03em; margin-top: 4px; color: #FFFFFF; }
`;
const BENCH_CARD_HTML = `
<div class="bench">
  <div class="b-hdr">
    <span class="b-lbl">Apple Silicon GPU Bench</span>
    <span class="b-pill">WebGPU + WebCodecs</span>
  </div>
  <div class="b-grid">
    <div class="b-cell"><div class="b-k">Encode Speed</div></div>
    <div class="b-cell"><div class="b-k">11s 720p60 Time</div></div>
    <div class="b-cell"><div class="b-k">Dropped Frames</div><div class="b-v" style="color:#86EFAC">0</div></div>
    <div class="b-cell"><div class="b-k">Output Size</div><div class="b-v">2.15 MB</div></div>
  </div>
</div>`;
const CHECKS_CSS = `
.checks {
  width: 100%; height: 100%;
  background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 18px;
  padding: 18px 20px; display: flex; flex-direction: column; justify-content: space-between;
}
.ck-title { font-size: 14px; font-weight: 800; color: #18181B; }
.ck-list { display: flex; flex-direction: column; gap: 8px; margin: 10px 0; }
.ck-row { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: #27272A; }
.ck-ok { color: #17754A; font-weight: 700; font-family: ui-monospace, monospace; font-size: 11.5px; }
.merge-btn {
  background: #FFD23F; color: #2B1A10; font-weight: 800; font-size: 14px;
  padding: 12px 16px; border-radius: 12px; text-align: center;
}
.merged-btn {
  background: #7C3AED; color: #FFFFFF; font-weight: 800; font-size: 14px;
  padding: 12px 16px; border-radius: 12px; text-align: center;
}
`;
function buildChecksHtml(merged) {
    const btn = merged
        ? `<div class="merged-btn">✓ Merged into main</div>`
        : `<div class="merge-btn">Approve &amp; Merge</div>`;
    return `
<div class="checks">
  <div>
    <div class="ck-title">All checks passed</div>
    <div class="ck-list">
      <div class="ck-row"><span>TypeScript strict check</span><span class="ck-ok">✓ 0.4s</span></div>
      <div class="ck-row"><span>Vitest HDR &amp; timeline</span><span class="ck-ok">✓ 51/51</span></div>
      <div class="ck-row"><span>WebGPU WGSL validation</span><span class="ck-ok">✓ Pass</span></div>
      <div class="ck-row"><span>Cloudflare Workers export</span><span class="ck-ok">✓ Ready</span></div>
    </div>
  </div>
  ${btn}
</div>`;
}
/**
 * GitHub PR Diff + AI Review + Live Benchmark Bento (11.5s @ 60fps).
 * Showcases 2.5D depth separation + gentle rack-focus DoF between diff and AI review card,
 * HDR emissive merge badge confirmation, and GPU velocity motionBlur transitions.
 */
export function createAiPrReviewScene() {
    return {
        id: 'ai-pr-review',
        title: 'PR Diff & Agent Review (HTML/CSS)',
        description: 'GitHub-style unified code diff with 2.5D Z-depth AI review callout, focal-plane rack-focus, HDR emissive merge confirmation, and GPU motion blur.',
        width: 1280,
        height: 720,
        fps: 60,
        duration: 11.5,
        background: '#F5F5F7',
        shutterAngle: 190,
        shader: {
            preset: 'cinema',
            hdr: true,
            toneMap: 'agx',
            bloom: 0.18,
            bloomThreshold: 0.96,
            bloomRadius: 1.12,
        },
        camera: [
            { t: 0.0, x: 640, y: 360, zoom: 1.04, tiltX: 4.5, tiltY: -7.0, focusBlur: 0.35, focusDistance: 0, aperture: 0 },
            { t: 1.15, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, focusDistance: 0, aperture: 0, easing: 'springGentle' },
            { t: 2.35, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusDistance: 0, aperture: 0 },
            // Zoom into unified WGSL diff + rack-focus gently onto elevated 2.5D AI review comment (z=115)
            { t: 3.1, x: 410, y: 370, zoom: 1.44, focusDistance: 115, aperture: 0.56, easing: 'springGentle' },
            { t: 5.4, x: 410, y: 370, zoom: 1.44, focusDistance: 115, aperture: 0.56 },
            // Whip-pan across to right column (GPU Bench + Approve & Merge)
            { t: 6.15, x: 970, y: 400, zoom: 1.32, focusDistance: 0, aperture: 0.18, easing: 'spring' },
            { t: 8.65, x: 970, y: 400, zoom: 1.32, focusDistance: 0, aperture: 0.18 },
            // Pull back to full settled merged state
            { t: 9.4, x: 640, y: 360, zoom: 1.0, focusDistance: 0, aperture: 0, easing: 'springGentle' },
            { t: 11.5, x: 640, y: 360, zoom: 1.0, focusDistance: 0, aperture: 0 },
        ],
        layers: [
            {
                id: 'dots',
                type: 'grid',
                z: -95,
                spacing: 28,
                color: '#E2E2E8',
                variant: 'dots',
                dotRadius: 1.15,
            },
            // Top-level header
            {
                id: 'pr-hdr',
                type: 'text',
                from: 0.05,
                x: 56,
                y: 30,
                motionBlur: 0.4,
                text: 'Complex HTML/CSS layouts · rendered on GPU',
                fontSize: 24,
                fontWeight: 800,
                color: '#18181B',
                letterSpacing: -0.7,
                stagger: 'word',
                staggerDelay: 0.045,
            },
            {
                id: 'pr-badge',
                type: 'badge',
                from: 0.25,
                x: 1006,
                y: 30,
                motionBlur: 0.35,
                text: 'TOML + Inline HTML/CSS',
                fill: '#FFFFFF',
                color: '#2B1A10',
                stroke: '#E4E4E7',
                dotColor: '#D3336A',
                fontSize: 12,
            },
            // LEFT COLUMN: Rich HTML/CSS GitHub PR & Unified Diff (recedes gently during AI review focus)
            {
                id: 'pr-left-open',
                type: 'html',
                from: 0.2,
                to: 7.75,
                x: 56,
                y: springTo(0.2, 114, 78, { easing: 'springSnappy' }),
                z: [
                    { t: 0.2, value: 0 },
                    { t: 3.15, value: 0 },
                    { t: 3.55, value: -38, easing: 'springGentle' },
                    { t: 5.4, value: -38 },
                    { t: 6.1, value: 0, easing: 'springGentle' },
                ],
                motionBlur: 0.45,
                width: 704,
                height: 590,
                radius: 18,
                css: PR_CSS,
                html: buildPrHtml(false),
                shadow: { color: 'rgba(15, 23, 42, 0.09)', blur: 32, offsetY: 14 },
                opacity: springTo(0.2, 0, 1, { duration: 0.35 }),
            },
            {
                id: 'pr-left-merged',
                type: 'html',
                from: 7.7,
                to: 11.5,
                x: 56,
                y: 78,
                width: 704,
                height: 590,
                radius: 18,
                css: PR_CSS,
                html: buildPrHtml(true),
                shadow: { color: 'rgba(15, 23, 42, 0.09)', blur: 32, offsetY: 14 },
            },
            // Inline AI Review Comment Card floating in 2.5D foreground depth above the diff
            {
                id: 'ai-comment',
                type: 'html',
                from: 3.25,
                to: 11.5,
                x: 108,
                y: springTo(3.25, 488, 466, { easing: 'springSnappy' }),
                z: [
                    { t: 3.25, value: 65 },
                    { t: 3.65, value: 115, easing: 'springSnappy' },
                    { t: 5.4, value: 115 },
                    { t: 6.2, value: 24, easing: 'springGentle' },
                ],
                rotateX: [
                    { t: 3.25, value: 6 },
                    { t: 3.65, value: 0, easing: 'springSnappy' },
                ],
                motionBlur: 0.55,
                width: 604,
                height: 108,
                radius: 14,
                css: REVIEW_COMMENT_CSS,
                html: REVIEW_COMMENT_HTML,
                shadow: { color: 'rgba(0, 0, 0, 0.28)', blur: 32, offsetY: 14 },
                opacity: springTo(3.25, 0, 1, { duration: 0.3 }),
            },
            // RIGHT COLUMN: Nested group container (dark KPI bench + checks card)
            {
                id: 'right-column-group',
                type: 'group',
                from: 0.34,
                x: 780,
                y: springTo(0.34, 118, 78, { easing: 'springSnappy' }),
                motionBlur: 0.45,
                opacity: springTo(0.34, 0, 1, { duration: 0.35 }),
                children: [
                    {
                        id: 'bench-html',
                        type: 'html',
                        width: 444,
                        height: 282,
                        radius: 18,
                        css: BENCH_CARD_CSS,
                        html: BENCH_CARD_HTML,
                        shadow: { color: 'rgba(15, 23, 42, 0.16)', blur: 30, offsetY: 14 },
                    },
                    // Live Canvas rolling counters positioned cleanly inside the 2 top cells of the HTML dark bench!
                    {
                        id: 'bench-fps-counter',
                        type: 'counter',
                        from: 0.6,
                        x: 34,
                        y: 128,
                        value: [
                            { t: 0.7, value: 0 },
                            { t: 2.0, value: 182, easing: 'easeOutExpo' },
                        ],
                        suffix: ' fps',
                        fontSize: 26,
                        fontWeight: 800,
                        color: '#FFD23F',
                        letterSpacing: -1.0,
                    },
                    {
                        id: 'bench-time-counter',
                        type: 'counter',
                        from: 0.7,
                        x: 242,
                        y: 128,
                        value: [
                            { t: 0.8, value: 24.0 },
                            { t: 2.1, value: 3.6, easing: 'easeOutExpo' },
                        ],
                        suffix: ' s',
                        decimals: 1,
                        fontSize: 26,
                        fontWeight: 800,
                        color: '#FFFFFF',
                        letterSpacing: -1.0,
                    },
                    // Bottom Checks + Approve & Merge card
                    {
                        id: 'checks-open',
                        type: 'html',
                        from: 0.44,
                        to: 7.75,
                        y: 302,
                        width: 444,
                        height: 288,
                        radius: 18,
                        css: CHECKS_CSS,
                        html: buildChecksHtml(false),
                        shadow: { color: 'rgba(15, 23, 42, 0.08)', blur: 26, offsetY: 12 },
                    },
                    {
                        id: 'checks-merged',
                        type: 'html',
                        from: 7.7,
                        to: 11.5,
                        y: 302,
                        width: 444,
                        height: 288,
                        radius: 18,
                        css: CHECKS_CSS,
                        html: buildChecksHtml(true),
                        shadow: { color: 'rgba(15, 23, 42, 0.08)', blur: 26, offsetY: 12 },
                    },
                ],
            },
            // Crisp HDR emissive check/merge confirmation badge glowing right on approval
            {
                id: 'merge-confirmed-badge',
                type: 'badge',
                from: 7.72,
                to: 11.5,
                x: 992,
                y: springTo(7.72, 412, 394, { easing: 'springSnappy' }),
                z: 45,
                emissive: 0.72,
                motionBlur: 0.45,
                text: 'Merged · 51/51 Checks',
                fill: '#18181B',
                color: '#FFFFFF',
                stroke: '#7C3AED',
                dotColor: '#22C55E',
                fontSize: 12,
                opacity: springTo(7.72, 0, 1, { duration: 0.25 }),
            },
            // Organic macOS cursor sweeping in to click Approve & Merge
            {
                id: 'pr-cursor',
                type: 'cursor',
                from: 6.5,
                to: 9.6,
                size: 28,
                fill: '#FFFFFF',
                stroke: '#111113',
                rippleColor: '#7C3AED',
                waypoints: [
                    { t: 6.5, x: 760, y: 440 },
                    { t: 7.65, x: 1002, y: 618, click: true, arc: 0.18 },
                    { t: 9.2, x: 1060, y: 560, arc: 0.12 },
                ],
                opacity: [
                    { t: 6.5, value: 0 },
                    { t: 6.7, value: 1 },
                    { t: 9.2, value: 1 },
                    { t: 9.6, value: 0 },
                ],
            },
        ],
    };
}
//# sourceMappingURL=aiPrReview.js.map