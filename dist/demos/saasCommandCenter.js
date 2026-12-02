import { springTo } from '../timeline.js';
const SHARED_CSS = `
.app-shell {
  width: 100%; height: 100%;
  background: #FFFFFF;
  border: 1px solid #E4E4E7;
  border-radius: 18px;
  display: grid;
  grid-template-columns: 204px 1fr 292px;
  grid-template-rows: 46px 1fr;
  overflow: hidden;
  font-size: 13px;
}
.topbar {
  grid-column: 1 / -1;
  background: #FAFAFB;
  border-bottom: 1px solid #E4E4E7;
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 16px;
}
.dots { display: flex; gap: 6px; align-items: center; }
.dot { width: 10px; height: 10px; border-radius: 50%; }
.crumb { display: flex; align-items: center; gap: 8px; font-weight: 600; color: #18181B; font-size: 12.5px; }
.crumb span { color: #71717A; font-weight: 500; }
.pill { display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 99px; font-size: 11px; font-weight: 600; }
.pill-ok { background: #ECFDF5; color: #17754A; border: 1px solid #A7F3D0; }
.pill-warn { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
.pill-dark { background: #18181B; color: #FFFFFF; }
.pill-muted { background: #F4F4F5; color: #52525B; border: 1px solid #E4E4E7; }
.sdot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }

.sidebar {
  background: #FAFAFB;
  border-right: 1px solid #E4E4E7;
  padding: 14px 10px;
  display: flex; flex-direction: column; gap: 4px;
}
.nav-sec { font-size: 10.5px; font-weight: 700; color: #A1A1AA; letter-spacing: 0.06em; padding: 10px 10px 4px; text-transform: uppercase; }
.nav-item {
  display: flex; align-items: center; justify-content: space-between;
  padding: 7px 10px; border-radius: 8px; color: #52525B; font-weight: 500; font-size: 12.5px;
}
.nav-item.active { background: #FFFFFF; color: #18181B; font-weight: 600; border: 1px solid #E4E4E7; }
.nav-cnt { font-size: 11px; color: #71717A; font-family: ui-monospace, monospace; }

.main-pane {
  padding: 18px 20px;
  display: flex; flex-direction: column; gap: 14px;
  background: #FFFFFF;
}
.pane-hdr { display: flex; justify-content: space-between; align-items: flex-end; }
.pane-hdr h1 { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -0.02em; }
.pane-hdr p { margin: 2px 0 0; font-size: 12px; color: #71717A; }

.kpi-strip {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
}
.kpi-box {
  background: #F5F5F7; border: 1px solid #E8E8ED; border-radius: 12px; padding: 10px 12px;
}
.kpi-box.dark { background: #18181B; border-color: #18181B; color: #FFFFFF; }
.kpi-lbl { font-size: 10.5px; font-weight: 600; color: #71717A; text-transform: uppercase; letter-spacing: 0.04em; }
.kpi-box.dark .kpi-lbl { color: #A1A1AA; }
.kpi-val { font-size: 22px; font-weight: 800; letter-spacing: -0.03em; margin-top: 2px; }
.kpi-delta { font-size: 11px; font-weight: 600; color: #17754A; margin-top: 2px; }
.kpi-box.dark .kpi-delta { color: #FFD23F; }

.tbl {
  width: 100%; border-collapse: separate; border-spacing: 0;
  border: 1px solid #E4E4E7; border-radius: 12px; overflow: hidden; font-size: 12px;
}
.tbl th {
  text-align: left; font-size: 10.5px; font-weight: 700; color: #71717A;
  text-transform: uppercase; letter-spacing: 0.05em;
  background: #FAFAFB; padding: 8px 12px; border-bottom: 1px solid #E4E4E7;
}
.tbl td {
  padding: 10px 12px; border-bottom: 1px solid #F1F1F4; vertical-align: middle;
}
.tbl tr:last-child td { border-bottom: none; }
.tbl tr.hl { background: #FFFBEB; }
.mono { font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 11.5px; color: #3F3F46; }
.btn-promote {
  display: inline-block; background: #FFD23F; color: #2B1A10;
  font-weight: 700; font-size: 11.5px; padding: 4px 10px; border-radius: 7px;
}

.inspector {
  background: #FAFAFB;
  border-left: 1px solid #E4E4E7;
  padding: 16px;
  display: flex; flex-direction: column; gap: 12px;
}
.ins-card {
  background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 12px; padding: 12px;
}
.ins-card.dark { background: #18181B; border-color: #18181B; color: #FFFFFF; height: 224px; }
.ins-title { font-size: 11px; font-weight: 700; color: #71717A; text-transform: uppercase; letter-spacing: 0.05em; }
.ins-card.dark .ins-title { color: #A1A1AA; }
.region-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
.reg { background: #F5F5F7; border-radius: 8px; padding: 8px; }
.reg-name { font-size: 11px; font-weight: 700; color: #18181B; font-family: ui-monospace, monospace; }
.reg-ms { font-size: 12px; font-weight: 600; color: #17754A; margin-top: 2px; }
`;
function buildWorkspaceHtml(promoted) {
    const euBadge = promoted
        ? `<span class="pill pill-ok"><span class="sdot" style="background:#17754A"></span>100% Live</span>`
        : `<span class="pill pill-warn"><span class="sdot" style="background:#D97706"></span>Canary 25%</span>`;
    const euAction = promoted
        ? `<span class="mono" style="color:#17754A;font-weight:700">Synced</span>`
        : `<span class="btn-promote">Promote</span>`;
    const rowClass = promoted ? '' : 'hl';
    const topPill = promoted
        ? `<span class="pill pill-ok"><span class="sdot" style="background:#17754A"></span>All 14 PoPs Healthy</span>`
        : `<span class="pill pill-warn"><span class="sdot" style="background:#D97706"></span>Canary Rollout Active</span>`;
    return `
<div class="app-shell">
  <div class="topbar">
    <div class="dots">
      <span class="dot" style="background:#FF5F56"></span>
      <span class="dot" style="background:#FFBD2E"></span>
      <span class="dot" style="background:#27C93F"></span>
      <div class="crumb" style="margin-left:10px">bebou-edge <span>/</span> production <span>/</span> deployments</div>
    </div>
    <div style="display:flex;gap:8px;align-items:center">
      ${topPill}
      <span class="pill pill-muted">⌘K</span>
    </div>
  </div>

  <div class="sidebar">
    <div class="nav-sec">Workspace</div>
    <div class="nav-item active"><span>Deployments</span><span class="nav-cnt">14</span></div>
    <div class="nav-item"><span>Edge Workers</span><span class="nav-cnt">6</span></div>
    <div class="nav-item"><span>Telemetry</span><span class="nav-cnt">120Hz</span></div>
    <div class="nav-item"><span>Routing Rules</span><span class="nav-cnt">28</span></div>
    <div class="nav-sec">Apps</div>
    <div class="nav-item"><span>diagrams.bebou.app</span><span class="sdot" style="background:#17754A"></span></div>
    <div class="nav-item"><span>motion.bebou.app</span><span class="sdot" style="background:#17754A"></span></div>
    <div class="nav-item"><span>shipping.bebou.app</span><span class="sdot" style="background:#17754A"></span></div>
    <div class="nav-item"><span>piggy.bebou.app</span><span class="sdot" style="background:#17754A"></span></div>
  </div>

  <div class="main-pane">
    <div class="pane-hdr">
      <div>
        <h1>Global Edge Rollouts</h1>
        <p>Zero-downtime traffic shifting · signed WASM &amp; WebGPU bundles</p>
      </div>
      <span class="pill pill-dark">v2.4.1 · #9f6f45f</span>
    </div>

    <div class="kpi-strip">
      <div class="kpi-box dark">
        <div class="kpi-lbl">Throughput</div>
        <div class="kpi-val">184.2k/s</div>
        <div class="kpi-delta">+18.4% vs prev</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">Global p99</div>
        <div class="kpi-val">14.2 ms</div>
        <div class="kpi-delta">-3.1 ms improved</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-lbl">Error Budget</div>
        <div class="kpi-val">99.98%</div>
        <div class="kpi-delta">0 failed checks</div>
      </div>
    </div>

    <table class="tbl">
      <thead>
        <tr>
          <th>Region</th><th>Release</th><th>Status</th><th>p99</th><th>Action</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="font-weight:700">us-east-1</td>
          <td class="mono">v2.4.1</td>
          <td><span class="pill pill-ok"><span class="sdot" style="background:#17754A"></span>100% Live</span></td>
          <td class="mono">11.8 ms</td>
          <td class="mono" style="color:#71717A">Synced</td>
        </tr>
        <tr class="${rowClass}">
          <td style="font-weight:700">eu-west-3</td>
          <td class="mono">v2.4.1</td>
          <td>${euBadge}</td>
          <td class="mono">12.4 ms</td>
          <td>${euAction}</td>
        </tr>
        <tr>
          <td style="font-weight:700">eu-central-1</td>
          <td class="mono">v2.4.1</td>
          <td><span class="pill pill-ok"><span class="sdot" style="background:#17754A"></span>100% Live</span></td>
          <td class="mono">13.1 ms</td>
          <td class="mono" style="color:#71717A">Synced</td>
        </tr>
        <tr>
          <td style="font-weight:700">ap-northeast-1</td>
          <td class="mono">v2.4.1</td>
          <td><span class="pill pill-ok"><span class="sdot" style="background:#17754A"></span>100% Live</span></td>
          <td class="mono">16.9 ms</td>
          <td class="mono" style="color:#71717A">Synced</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div class="inspector">
    <div class="ins-card dark">
      <div class="ins-title">Live Edge Latency</div>
      <div style="font-size:11.5px;color:#71717A;margin-top:4px">Streaming WebGPU telemetry</div>
    </div>
    <div class="ins-card">
      <div class="ins-title">Regional Health</div>
      <div class="region-grid">
        <div class="reg"><div class="reg-name">CDG · Paris</div><div class="reg-ms">9.4 ms</div></div>
        <div class="reg"><div class="reg-name">FRA · Frankf.</div><div class="reg-ms">12.1 ms</div></div>
        <div class="reg"><div class="reg-name">IAD · Ashburn</div><div class="reg-ms">11.8 ms</div></div>
        <div class="reg"><div class="reg-name">NRT · Tokyo</div><div class="reg-ms">16.9 ms</div></div>
      </div>
    </div>
    <div class="ins-card" style="background:#F5F5F7">
      <div class="ins-title">Build Artifact</div>
      <div class="mono" style="margin-top:6px;font-size:11px">sha256:8c4a…e91b · 214 KB</div>
    </div>
  </div>
</div>`;
}
const CMD_PALETTE_CSS = `
.cmd {
  width: 100%; height: 100%;
  background: #18181B;
  border: 1px solid #3F3F46;
  border-radius: 16px;
  color: #FFFFFF;
  overflow: hidden;
  display: flex; flex-direction: column;
}
.cmd-input {
  padding: 14px 16px;
  border-bottom: 1px solid #27272A;
  display: flex; justify-content: space-between; align-items: center;
  font-size: 14px; font-weight: 500;
}
.cmd-list { padding: 8px; display: flex; flex-direction: column; gap: 4px; }
.cmd-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 12px; border-radius: 10px; font-size: 13px; color: #D4D4D8;
}
.cmd-row.selected { background: #27272A; color: #FFFFFF; font-weight: 600; border-left: 3px solid #FFD23F; }
.kbd { font-family: ui-monospace, monospace; font-size: 11px; background: #09090B; color: #A1A1AA; padding: 2px 6px; border-radius: 5px; border: 1px solid #3F3F46; }
`;
const CMD_PALETTE_HTML = `
<div class="cmd">
  <div class="cmd-input">
    <span>Promote <strong style="color:#FFD23F">eu-west-3</strong> canary…</span>
    <span class="kbd">ESC</span>
  </div>
  <div class="cmd-list">
    <div class="cmd-row selected">
      <span>Promote eu-west-3 → 100% traffic (zero-downtime)</span>
      <span class="kbd">↵</span>
    </div>
    <div class="cmd-row">
      <span>Inspect regional tail latency (p99)</span>
      <span class="kbd">G L</span>
    </div>
    <div class="cmd-row">
      <span>Rollback canary to v2.4.0</span>
      <span class="kbd">⌘ R</span>
    </div>
  </div>
</div>`;
const TOAST_CSS = `
.toast {
  width: 100%; height: 100%;
  background: #18181B; color: #FFFFFF;
  border: 1px solid #27272A; border-radius: 14px;
  padding: 12px 16px;
  display: flex; align-items: center; gap: 12px;
}
.check {
  width: 28px; height: 28px; border-radius: 50%;
  background: #17754A; display: flex; align-items: center; justify-content: center;
  font-weight: 800; font-size: 14px; flex: none;
}
`;
const TOAST_HTML = `
<div class="toast">
  <div class="check">✓</div>
  <div>
    <div style="font-weight:700;font-size:13px">eu-west-3 promoted to 100%</div>
    <div style="font-size:11.5px;color:#A1A1AA;margin-top:1px">0 dropped requests · synced in 180 ms</div>
  </div>
</div>`;
/**
 * Complex Multi-Pane SaaS Command Center (12s @ 60fps).
 * Combines a dark Curl-FBM studio backdrop, 2.5D depth-layered HTML/CSS Grid UI + Command Palette,
 * animated focusDistance/aperture rack-focus shifts, HDR emissive live telemetry charts, and GPU motionBlur.
 */
export function createCommandCenterScene() {
    return {
        id: 'command-center',
        title: 'SaaS Command Center (HTML/CSS)',
        description: 'Multi-pane HTML/CSS Grid app UI in 2.5D depth space with Curl-FBM studio backdrop, HDR emissive telemetry, animated rack-focus DoF, and GPU velocity transitions.',
        width: 1280,
        height: 720,
        fps: 60,
        duration: 12.0,
        background: '#0D0E14',
        shutterAngle: 190,
        shader: {
            preset: 'studio',
            hdr: true,
            toneMap: 'agx',
            bloom: 0.24,
            bloomThreshold: 0.94,
            bloomRadius: 1.15,
        },
        camera: [
            { t: 0.0, x: 640, y: 360, zoom: 1.04, tiltX: 4.0, tiltY: -6.0, focusBlur: 0.25, focusDistance: 0, aperture: 0 },
            { t: 1.2, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, focusDistance: 0, aperture: 0, easing: 'springGentle' },
            { t: 2.15, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusDistance: 0, aperture: 0 },
            // Zoom into the eu-west-3 table row & Promote button
            { t: 2.85, x: 660, y: 420, zoom: 1.44, focusDistance: 0, aperture: 0.25, easing: 'springGentle' },
            // Rack-focus cleanly onto the 2.5D floating Command Palette (z=155) while workspace recedes (z=-45)
            { t: 3.7, x: 640, y: 350, zoom: 1.24, focusDistance: 155, aperture: 0.72, easing: 'springGentle' },
            { t: 5.2, x: 640, y: 350, zoom: 1.24, focusDistance: 155, aperture: 0.72 },
            { t: 5.55, x: 640, y: 350, zoom: 1.24, focusDistance: 0, aperture: 0.25, easing: 'easeOutCubic' },
            // Pan across to the right-side dark HDR live telemetry inspector
            { t: 6.3, x: 1030, y: 280, zoom: 1.48, focusDistance: 0, aperture: 0.35, easing: 'spring' },
            { t: 8.75, x: 1030, y: 280, zoom: 1.48, focusDistance: 0, aperture: 0.35 },
            // Pull back to full settled multi-pane app
            { t: 9.55, x: 640, y: 360, zoom: 1.0, focusDistance: 0, aperture: 0, easing: 'springGentle' },
            { t: 12.0, x: 640, y: 360, zoom: 1.0, focusDistance: 0, aperture: 0 },
        ],
        layers: [
            // Subtle dark studio Curl-FBM + light-leak backdrop behind the 2.5D SaaS shell
            {
                id: 'cmd-curl-backdrop',
                type: 'gradient',
                kind: 'shader',
                width: 1280,
                height: 720,
                baseColor: '#0D0E14',
                blobBlend: 'screen',
                auroraNoise: 0.22,
                auroraStyle: 'curl',
                auroraScale: 0.9,
                auroraSpeed: 0.28,
                lightLeakStreak: 0.36,
                blobs: [
                    {
                        x: 240,
                        y: 180,
                        radiusX: 540,
                        radiusY: 300,
                        angle: -16,
                        color: '#2563EB',
                        opacity: 0.22,
                        emissive: 0.35,
                        driftX: 24,
                        speed: 0.35,
                    },
                    {
                        x: 1040,
                        y: 540,
                        radiusX: 540,
                        radiusY: 280,
                        angle: 14,
                        color: '#FFD23F',
                        opacity: 0.16,
                        emissive: 0.3,
                        driftX: -20,
                        speed: 0.3,
                    },
                    {
                        x: 980,
                        y: 180,
                        radiusX: 440,
                        radiusY: 240,
                        angle: -10,
                        color: '#17754A',
                        opacity: 0.18,
                        emissive: 0.35,
                        driftY: 16,
                        speed: 0.32,
                    },
                ],
            },
            {
                id: 'bg-grid',
                type: 'grid',
                z: -120,
                spacing: 28,
                color: '#1D1F2B',
                variant: 'dots',
                dotRadius: 1.15,
            },
            // Workspace group: 2.5D HTML/CSS multi-pane UI receding smoothly during Command Palette focus
            {
                id: 'workspace-group',
                type: 'group',
                x: 56,
                y: springTo(0.05, 76, 46, { easing: 'springGentle' }),
                z: [
                    { t: 0.0, value: -30 },
                    { t: 1.15, value: 0, easing: 'springGentle' },
                    { t: 3.5, value: 0 },
                    { t: 3.85, value: -45, easing: 'springGentle' },
                    { t: 5.15, value: -45 },
                    { t: 5.55, value: 0, easing: 'springGentle' },
                ],
                rotateX: [
                    { t: 0.0, value: 4.5 },
                    { t: 1.15, value: 0, easing: 'springGentle' },
                ],
                rotateY: [
                    { t: 0.0, value: -6.5 },
                    { t: 1.15, value: 0, easing: 'springGentle' },
                ],
                motionBlur: 0.45,
                opacity: springTo(0.05, 0, 1, { duration: 0.4 }),
                children: [
                    // Before promotion (0.0s - 5.2s)
                    {
                        id: 'app-ui-canary',
                        type: 'html',
                        from: 0.0,
                        to: 5.25,
                        width: 1168,
                        height: 628,
                        radius: 18,
                        css: SHARED_CSS,
                        html: buildWorkspaceHtml(false),
                        shadow: { color: 'rgba(0, 0, 0, 0.42)', blur: 48, offsetY: 20 },
                    },
                    // After promotion (5.2s - 12.0s): eu-west-3 flips to 100% Live!
                    {
                        id: 'app-ui-live',
                        type: 'html',
                        from: 5.2,
                        to: 12.0,
                        width: 1168,
                        height: 628,
                        radius: 18,
                        css: SHARED_CSS,
                        html: buildWorkspaceHtml(true),
                        shadow: { color: 'rgba(0, 0, 0, 0.42)', blur: 48, offsetY: 20 },
                    },
                    // Live high-FPS rolling counter overlaid seamlessly inside the dark Inspector card
                    {
                        id: 'ins-counter',
                        type: 'counter',
                        from: 0.4,
                        x: 906,
                        y: 112,
                        value: [
                            { t: 0.5, value: 18.9 },
                            { t: 3.0, value: 14.2, easing: 'easeOutCubic' },
                            { t: 5.4, value: 14.2 },
                            { t: 7.2, value: 10.8, easing: 'easeOutExpo' },
                        ],
                        suffix: ' ms',
                        decimals: 1,
                        fontSize: 36,
                        fontWeight: 800,
                        color: '#FFFFFF',
                        letterSpacing: -1.4,
                    },
                ],
            },
            // HDR Emissive Live Edge Latency sparkline & status pulse synced in 2.5D to the dark Inspector card
            {
                id: 'ins-telemetry-hdr',
                type: 'group',
                from: 0.5,
                x: 56,
                y: 46,
                z: [
                    { t: 0.5, value: 0 },
                    { t: 3.5, value: 0 },
                    { t: 3.85, value: -45, easing: 'springGentle' },
                    { t: 5.15, value: -45 },
                    { t: 5.55, value: 0, easing: 'springGentle' },
                ],
                emissive: 1.05,
                children: [
                    {
                        id: 'ins-live-pulse',
                        type: 'circle',
                        x: 1126,
                        y: 80,
                        radius: [
                            { t: 0.5, value: 4.2 },
                            { t: 2.0, value: 5.4, easing: 'easeInOutSine' },
                            { t: 3.5, value: 4.2, easing: 'easeInOutSine' },
                            { t: 5.3, value: 6.2, easing: 'springSnappy' },
                            { t: 7.5, value: 4.8, easing: 'easeInOutSine' },
                            { t: 9.5, value: 5.6, easing: 'easeInOutSine' },
                            { t: 12.0, value: 4.5, easing: 'easeInOutSine' },
                        ],
                        fill: '#22C55E',
                        glow: 10,
                        glowColor: '#22C55E',
                    },
                    {
                        id: 'ins-sparkline',
                        type: 'sparkline',
                        x: 906,
                        y: 164,
                        width: 230,
                        height: 98,
                        values: [22, 20, 19.5, 18.8, 17.6, 16.4, 15.1, 14.6, 14.2, 12.8, 11.4, 10.8],
                        stroke: '#FFD23F',
                        strokeWidth: 3,
                        fillTop: 'rgba(255, 210, 63, 0.25)',
                        fillBottom: 'rgba(255, 210, 63, 0)',
                        gridLines: 2,
                        gridColor: '#27272A',
                        draw: [
                            { t: 0.6, value: 0 },
                            { t: 2.2, value: 0.72, easing: 'easeOutCubic' },
                            { t: 5.5, value: 0.72 },
                            { t: 7.4, value: 1.0, easing: 'easeOutCubic' },
                        ],
                    },
                ],
            },
            // Command Palette modal (HTML/CSS) floating in true 2.5D foreground depth (z=155)
            {
                id: 'cmd-modal',
                type: 'html',
                from: 3.55,
                to: 5.35,
                x: 380,
                y: springTo(3.55, 224, 240, { easing: 'springSnappy' }),
                z: [
                    { t: 3.55, value: 90 },
                    { t: 3.85, value: 155, easing: 'springSnappy' },
                    { t: 5.15, value: 155 },
                    { t: 5.35, value: 110, easing: 'easeOutCubic' },
                ],
                rotateX: [
                    { t: 3.55, value: 8 },
                    { t: 3.9, value: 0, easing: 'springSnappy' },
                ],
                emissive: 0.14,
                motionBlur: 0.55,
                width: 520,
                height: 196,
                radius: 16,
                css: CMD_PALETTE_CSS,
                html: CMD_PALETTE_HTML,
                shadow: { color: 'rgba(0, 0, 0, 0.45)', blur: 48, offsetY: 22 },
                scale: [
                    { t: 3.55, value: 0.93 },
                    { t: 3.85, value: 1.0, easing: 'springSnappy' },
                    { t: 5.15, value: 1.0 },
                    { t: 5.35, value: 0.96, easing: 'easeOutCubic' },
                ],
                opacity: [
                    { t: 3.55, value: 0 },
                    { t: 3.72, value: 1 },
                    { t: 5.15, value: 1 },
                    { t: 5.35, value: 0 },
                ],
            },
            // Tactile ⌘K keycaps when triggering Command Palette
            {
                id: 'cmd-keys',
                type: 'keycap',
                from: 3.15,
                to: 4.35,
                x: 92,
                y: 620,
                keys: ['⌘', 'K'],
                pressed: [
                    { t: 3.45, value: 0 },
                    { t: 3.54, value: 1 },
                    { t: 3.72, value: 0, easing: 'springSnappy' },
                ],
                fixed: true,
                opacity: [
                    { t: 3.15, value: 0 },
                    { t: 3.35, value: 1 },
                    { t: 4.1, value: 1 },
                    { t: 4.35, value: 0 },
                ],
            },
            // Rollout Complete toast notification (HTML/CSS)
            {
                id: 'toast-done',
                type: 'html',
                from: 5.45,
                to: 11.4,
                x: 874,
                y: springTo(5.45, 650, 608, { easing: 'springSnappy' }),
                width: 324,
                height: 62,
                radius: 14,
                css: TOAST_CSS,
                html: TOAST_HTML,
                shadow: { color: 'rgba(15, 23, 42, 0.26)', blur: 28, offsetY: 12 },
                fixed: true,
                opacity: [
                    { t: 5.45, value: 0 },
                    { t: 5.7, value: 1 },
                    { t: 10.9, value: 1 },
                    { t: 11.4, value: 0 },
                ],
            },
            // Organic macOS cursor interacting with Promote & Command Palette
            {
                id: 'cmd-cursor',
                type: 'cursor',
                from: 2.35,
                to: 6.4,
                size: 28,
                fill: '#FFFFFF',
                stroke: '#111113',
                rippleColor: '#D3336A',
                waypoints: [
                    { t: 2.35, x: 480, y: 580 },
                    { t: 3.25, x: 838, y: 398, click: true, arc: 0.18 },
                    { t: 4.75, x: 612, y: 314, click: true, arc: 0.2 },
                    { t: 6.0, x: 1015, y: 265, arc: 0.16 },
                ],
                opacity: [
                    { t: 2.35, value: 0 },
                    { t: 2.55, value: 1 },
                    { t: 6.1, value: 1 },
                    { t: 6.4, value: 0 },
                ],
            },
        ],
    };
}
//# sourceMappingURL=saasCommandCenter.js.map