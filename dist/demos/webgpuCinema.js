import { springTo } from '../timeline.js';
const STUDIO_CSS = `
.wrap {
  width: 100%; height: 100%;
  background: #FFFFFF;
  border: 1px solid #E4E4E7;
  border-radius: 22px;
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  grid-template-rows: 54px 1fr 188px;
  gap: 14px;
  padding: 16px 20px 20px;
}
.hdr {
  grid-column: 1 / -1;
  display: flex; align-items: center; justify-content: space-between;
  border-bottom: 1px solid #EBEBF0;
  padding-bottom: 10px;
}
.brand { display: flex; align-items: center; gap: 10px; font-weight: 800; font-size: 16px; letter-spacing: -0.02em; }
.dot-badge { width: 10px; height: 10px; border-radius: 50%; background: #D3336A; }
.chips { display: flex; gap: 8px; }
.chip { padding: 5px 11px; border-radius: 99px; font-size: 11.5px; font-weight: 700; background: #F5F5F7; color: #52525B; border: 1px solid #E4E4E7; }
.chip.active { background: #18181B; color: #FFFFFF; border-color: #18181B; }
.chip.sun { background: #FFD23F; color: #2B1A10; border-color: #EAB308; }

.dark-hero {
  background: #18181B; color: #FFFFFF;
  border-radius: 18px; padding: 22px 24px;
  display: flex; flex-direction: column; justify-content: space-between;
}
.kicker { font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; color: #FFD23F; letter-spacing: 0.08em; text-transform: uppercase; }
.hero-h { margin: 8px 0 0; font-size: 36px; font-weight: 800; letter-spacing: -0.03em; line-height: 1.06; }
.hero-p { margin: 10px 0 0; font-size: 13.5px; color: #A1A1AA; line-height: 1.45; }
.stat-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
.stat-box { background: #222226; border: 1px solid #2E2E34; border-radius: 12px; padding: 11px 13px; height: 74px; }
.stat-k { font-size: 10.5px; color: #A1A1AA; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; }

.optical-panel {
  background: #F5F5F7; border: 1px solid #E4E4E7;
  border-radius: 18px; padding: 20px 22px;
  display: flex; flex-direction: column; justify-content: space-between;
}
.op-title { font-size: 14px; font-weight: 800; color: #18181B; }
.op-list { display: flex; flex-direction: column; gap: 9px; margin-top: 12px; }
.op-item {
  background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 11px;
  padding: 10px 13px; display: flex; justify-content: space-between; align-items: center;
}
.op-name { font-size: 13px; font-weight: 700; color: #18181B; }
.op-desc { font-size: 11px; color: #71717A; margin-top: 1px; }
.op-val { font-family: ui-monospace, monospace; font-size: 11.5px; font-weight: 700; color: #17754A; background: #ECFDF5; padding: 3px 8px; border-radius: 7px; }
.op-val.pink { color: #C42C61; background: #FFF1F5; }

.bottom-wide {
  grid-column: 1 / -1;
  background: #FAFAFB; border: 1px solid #E4E4E7; border-radius: 16px;
  padding: 14px 20px; display: grid; grid-template-columns: 290px 1fr 220px; gap: 18px; align-items: center;
}
.btn-cta {
  background: #FFD23F; color: #2B1A10; font-weight: 800; font-size: 14px;
  padding: 13px 16px; border-radius: 12px; text-align: center;
}
.btn-cta.on { background: #18181B; color: #FFD23F; }
`;
function buildStudioHtml(cinemaActive) {
    return `
<div class="wrap">
  <div class="hdr">
    <div class="brand"><span class="dot-badge"></span><span>WebGPU Optical Pipeline · v1.0</span></div>
    <div class="chips">
      <span class="chip ${cinemaActive ? '' : 'active'}">HDR · AgX</span>
      <span class="chip ${cinemaActive ? 'sun' : ''}">Cinema · 2.5D</span>
      <span class="chip">Dual-Kawase</span>
    </div>
  </div>

  <div class="dark-hero">
    <div>
      <div class="kicker">Linear rgba16float HDR Pipeline</div>
      <div class="hero-h">2.5D Depth. HDR.<br/>150+ fps Export.</div>
      <div class="hero-p">Dual-Kawase bloom, AgX highlight rolloff, Curl-FBM studio lighting, and focal-plane DoF.</div>
    </div>
    <div class="stat-row">
      <div class="stat-box"><div class="stat-k">GPU Frame Time</div></div>
      <div class="stat-box"><div class="stat-k">Effective Encode</div></div>
    </div>
  </div>

  <div class="optical-panel">
    <div>
      <div class="op-title">Active WGSL Stages</div>
      <div class="op-list">
        <div class="op-item">
          <div><div class="op-name">Dual-Kawase Bloom + AgX</div><div class="op-desc">5-level linear HDR highlight rolloff</div></div>
          <span class="op-val">rgba16f</span>
        </div>
        <div class="op-item">
          <div><div class="op-name">2.5D Quads &amp; Focal-Plane DoF</div><div class="op-desc">Per-pixel Z bokeh &amp; velocity blur</div></div>
          <span class="op-val pink">${cinemaActive ? 'Rack Focus' : '32-tap'}</span>
        </div>
        <div class="op-item">
          <div><div class="op-name">Curl-FBM Studio Lighting</div><div class="op-desc">Divergence-free light-leak streaks</div></div>
          <span class="op-val">3-octave</span>
        </div>
        <div class="op-item">
          <div><div class="op-name">Shutter Motion Blur + Clarity</div><div class="op-desc">25-tap IGN jitter + blurMask edges</div></div>
          <span class="op-val">Active</span>
        </div>
      </div>
    </div>
  </div>

  <div class="bottom-wide">
    <div>
      <div style="font-size:11px;font-weight:700;color:#71717A;text-transform:uppercase;letter-spacing:0.06em">Camera Velocity Envelope</div>
      <div style="font-size:15px;font-weight:800;color:#18181B;margin-top:3px">Analytical Shutter + Inertial Bank</div>
      <div style="font-size:12px;color:#71717A;margin-top:4px">Zero stepped ghosting on fast pans.</div>
    </div>
    <div style="height:108px"></div>
    <div style="display:flex;flex-direction:column;gap:8px">
      <div class="btn-cta ${cinemaActive ? 'on' : ''}">${cinemaActive ? '✦ Cinema 3D Active' : 'Enable Cinema 3D'}</div>
      <div style="font-size:11.5px;color:#71717A;text-align:center;font-family:ui-monospace,monospace">bebou-motion inspect</div>
    </div>
  </div>
</div>`;
}
/**
 * WebGPU Cinema Optical Pipeline (11.5s @ 60fps).
 * Demonstrates linear HDR Dual-Kawase bloom + AgX, Curl-FBM studio lighting with light leaks,
 * 2.5D perspective cards with live focusDistance/aperture rack-focus, blurMask, and GPU motionBlur.
 */
export function createWebgpuCinemaScene() {
    return {
        id: 'webgpu-cinema',
        title: 'WebGPU Cinema Optics (v1.0)',
        description: 'HDR Dual-Kawase bloom + AgX, Curl-FBM studio lighting, 2.5D Z-depth cards with live rack-focus DoF, blurMask, and GPU velocity motion blur.',
        width: 1280,
        height: 720,
        fps: 60,
        duration: 11.5,
        background: '#EFEFF3',
        shutterAngle: 200,
        shader: {
            preset: 'cinema',
            hdr: true,
            toneMap: 'agx',
            bloom: 0.24,
            bloomThreshold: 0.96,
            bloomRadius: 1.15,
            chromatic: 0.36,
            dof: 0.38,
            vignette: 0.1,
            clarity: 0.24,
            inertialTilt: 1.75,
            specular: 0.95,
        },
        camera: [
            // Beat 1: Opens angled in 3D with soft rack-focus defocus, snapping cleanly into tack-sharp focus!
            { t: 0.0, x: 640, y: 360, zoom: 1.0, tiltX: 6.5, tiltY: -10.5, focusBlur: 0.85, dof: 0.1, focusDistance: 0, aperture: 0 },
            { t: 1.45, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, dof: 0.0, focusDistance: 0, aperture: 0, easing: 'springGentle' },
            { t: 2.6, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, dof: 0.0, focusDistance: 0, aperture: 0 },
            // Beat 2: Tight zoom onto the Dark Hero GPU stats card with live focal-plane DoF
            { t: 3.3, x: 380, y: 290, zoom: 1.5, tiltX: 1.5, tiltY: -3.5, focusBlur: 0.0, dof: 0.45, focusDistance: 0, aperture: 0.55, easing: 'spring' },
            { t: 4.55, x: 380, y: 290, zoom: 1.5, tiltX: 1.5, tiltY: -3.5, focusBlur: 0.0, dof: 0.45, focusDistance: 0, aperture: 0.55 },
            // Aggressive whip-pan right -> triggers 25-tap IGN streak + velocity chromatic micro-fringe + inertial bank!
            { t: 5.2, x: 920, y: 295, zoom: 1.46, tiltX: 1.0, tiltY: 3.5, focusBlur: 0.0, dof: 0.42, focusDistance: 0, aperture: 0.52, easing: 'springSnappy' },
            { t: 6.45, x: 920, y: 295, zoom: 1.46, tiltX: 1.0, tiltY: 3.5, focusBlur: 0.0, dof: 0.42, focusDistance: 0, aperture: 0.52 },
            // Beat 3: Pull back cleanly for cursor click on Enable Cinema 3D button
            { t: 7.1, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, dof: 0.0, focusDistance: 0, aperture: 0.0, easing: 'springGentle' },
            { t: 8.2, x: 640, y: 360, zoom: 1.0, tiltX: 0, tiltY: 0, focusBlur: 0.0, dof: 0.0, focusDistance: 0, aperture: 0.0 },
            // Beat 4: Live rack-focus onto elevated 2.5D callout (z=120) + 3D hero finish
            { t: 8.85, x: 640, y: 360, zoom: 1.0, tiltX: 2.5, tiltY: 4.0, focusBlur: 0.0, dof: 0.04, focusDistance: 120, aperture: 0.68, easing: 'springGentle' },
            { t: 10.1, x: 640, y: 360, zoom: 1.0, tiltX: 5.5, tiltY: 9.5, focusBlur: 0.0, dof: 0.08, focusDistance: 40, aperture: 0.42, easing: 'springGentle' },
            { t: 11.5, x: 640, y: 360, zoom: 1.0, tiltX: 5.5, tiltY: 9.5, focusBlur: 0.0, dof: 0.08, focusDistance: 0, aperture: 0.25, easing: 'easeOutCubic' },
        ],
        layers: [
            {
                id: 'cinema-curl-studio-light',
                type: 'gradient',
                kind: 'shader',
                width: 1280,
                height: 720,
                baseColor: '#EFEFF3',
                blobBlend: 'screen',
                auroraNoise: 0.18,
                auroraStyle: 'curl',
                auroraScale: 0.85,
                auroraSpeed: 0.26,
                lightLeakStreak: 0.34,
                blobs: [
                    {
                        x: 240,
                        y: 160,
                        radiusX: 540,
                        radiusY: 280,
                        angle: -18,
                        color: '#FFFFFF',
                        opacity: 0.42,
                        driftX: 22,
                        driftY: 12,
                        speed: 0.35,
                    },
                    {
                        x: 1060,
                        y: 560,
                        radiusX: 520,
                        radiusY: 260,
                        angle: 16,
                        color: '#E5E7F5',
                        opacity: 0.35,
                        driftX: -20,
                        driftY: -10,
                        speed: 0.3,
                    },
                ],
            },
            {
                id: 'cinema-grid',
                type: 'grid',
                z: -110,
                spacing: 28,
                color: '#DCDCE4',
                variant: 'dots',
                dotRadius: 1.15,
                blurMask: { left: 72, right: 72, top: 52, bottom: 52, blur: 8 },
            },
            {
                id: 'studio-group',
                type: 'group',
                x: 64,
                y: 44,
                z: [
                    { t: 0.0, value: -30 },
                    { t: 1.45, value: 0, easing: 'springGentle' },
                    { t: 8.2, value: 0 },
                    { t: 8.85, value: -35, easing: 'springGentle' },
                    { t: 10.6, value: 0, easing: 'springGentle' },
                ],
                rotateY: [
                    { t: 0.0, value: -4.5 },
                    { t: 1.45, value: 0, easing: 'springGentle' },
                    { t: 9.6, value: 0 },
                    { t: 11.5, value: 3.5, easing: 'easeOutCubic' },
                ],
                motionBlur: 0.4,
                children: [
                    {
                        id: 'studio-html-off',
                        type: 'html',
                        from: 0.0,
                        to: 8.15,
                        width: 1152,
                        height: 632,
                        radius: 22,
                        css: STUDIO_CSS,
                        html: buildStudioHtml(false),
                        shadow: { color: 'rgba(15, 23, 42, 0.14)', blur: 40, offsetY: 18 },
                    },
                    {
                        id: 'studio-html-on',
                        type: 'html',
                        from: 8.1,
                        to: 11.5,
                        width: 1152,
                        height: 632,
                        radius: 22,
                        css: STUDIO_CSS,
                        html: buildStudioHtml(true),
                        shadow: { color: 'rgba(15, 23, 42, 0.16)', blur: 44, offsetY: 20 },
                    },
                    // Live GPU frame time counter inside Dark Hero left stat box
                    {
                        id: 'gpu-ms-counter',
                        type: 'counter',
                        from: 0.3,
                        x: 56,
                        y: 355,
                        value: [
                            { t: 0.4, value: 4.8 },
                            { t: 2.2, value: 0.42, easing: 'easeOutExpo' },
                        ],
                        suffix: ' ms',
                        decimals: 2,
                        fontSize: 28,
                        fontWeight: 800,
                        color: '#FFD23F',
                        letterSpacing: -1.0,
                    },
                    // Live effective encode fps counter inside Dark Hero right stat box
                    {
                        id: 'gpu-fps-counter',
                        type: 'counter',
                        from: 0.4,
                        x: 336,
                        y: 355,
                        value: [
                            { t: 0.5, value: 0 },
                            { t: 2.3, value: 162, easing: 'easeOutExpo' },
                        ],
                        suffix: ' fps',
                        fontSize: 28,
                        fontWeight: 800,
                        color: '#FFFFFF',
                        letterSpacing: -1.0,
                    },
                    // Live velocity envelope sparkline inside the bottom-wide panel
                    {
                        id: 'vel-spark',
                        type: 'sparkline',
                        from: 0.5,
                        x: 344,
                        y: 472,
                        width: 510,
                        height: 106,
                        values: [0.05, 0.12, 0.35, 0.88, 0.42, 0.14, 0.08, 0.24, 0.96, 0.62, 0.22, 0.1, 0.48, 0.26, 0.1],
                        stroke: '#D3336A',
                        strokeWidth: 3.2,
                        fillTop: 'rgba(211, 51, 106, 0.20)',
                        fillBottom: 'rgba(211, 51, 106, 0)',
                        gridLines: 2,
                        gridColor: '#E4E4E7',
                        draw: [
                            { t: 0.6, value: 0 },
                            { t: 2.8, value: 0.55, easing: 'easeOutCubic' },
                            { t: 4.6, value: 0.82, easing: 'easeOutCubic' },
                            { t: 7.4, value: 1.0, easing: 'easeOutCubic' },
                        ],
                    },
                ],
            },
            // Luminous HDR accent badge floating in 2.5D foreground depth
            {
                id: 'cinema-hdr-pill',
                type: 'badge',
                from: 1.3,
                to: 8.0,
                x: 926,
                y: 44,
                z: 70,
                rotateY: [
                    { t: 1.3, value: -12 },
                    { t: 2.1, value: -4, easing: 'springGentle' },
                    { t: 7.6, value: 0, easing: 'easeOutCubic' },
                ],
                emissive: 0.55,
                motionBlur: 0.48,
                text: 'HDR AgX · 2.5D Rack Focus',
                fill: '#18181B',
                color: '#FFFFFF',
                dotColor: '#FFD23F',
                fontSize: 12,
                opacity: [
                    { t: 1.3, value: 0 },
                    { t: 1.65, value: 1, easing: 'springSnappy' },
                    { t: 7.65, value: 1 },
                    { t: 8.0, value: 0 },
                ],
            },
            // Tactile macOS cursor sweeping to click Enable Cinema 3D
            {
                id: 'cinema-cursor',
                type: 'cursor',
                from: 7.05,
                to: 9.8,
                size: 28,
                fill: '#FFFFFF',
                stroke: '#111113',
                rippleColor: '#D3336A',
                waypoints: [
                    { t: 7.05, x: 540, y: 290 },
                    { t: 8.1, x: 1062, y: 560, click: true, arc: 0.2 },
                    { t: 9.4, x: 1120, y: 500, arc: 0.12 },
                ],
                opacity: [
                    { t: 7.05, value: 0 },
                    { t: 7.25, value: 1 },
                    { t: 9.4, value: 1 },
                    { t: 9.8, value: 0 },
                ],
            },
            // Elevated 2.5D callout celebrating Cinema mode activation with live rack-focus DoF
            {
                id: 'cinema-callout',
                type: 'callout',
                from: 8.2,
                to: 11.2,
                x: 866,
                y: springTo(8.2, 466, 444, { easing: 'springSnappy' }),
                z: [
                    { t: 8.2, value: 60 },
                    { t: 8.65, value: 120, easing: 'springSnappy' },
                ],
                rotateY: [
                    { t: 8.2, value: -10 },
                    { t: 8.75, value: -3.5, easing: 'springGentle' },
                ],
                rotateX: 2.5,
                emissive: 0.45,
                motionBlur: 0.55,
                text: '2.5D Rack Focus + HDR AgX',
                subtext: 'Dual-Kawase bloom · pure WGSL',
                fill: '#18181B',
                color: '#FFFFFF',
                subColor: '#A1A1AA',
                accent: '#FFD23F',
                pointer: 'bottom',
                opacity: [
                    { t: 8.2, value: 0 },
                    { t: 8.45, value: 1 },
                    { t: 10.8, value: 1 },
                    { t: 11.2, value: 0 },
                ],
            },
        ],
    };
}
//# sourceMappingURL=webgpuCinema.js.map