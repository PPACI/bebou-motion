import { springTo } from '../timeline.js';
import type { MotionScene } from '../types.js';

/**
 * Demo 3 — Code-to-Motion Live Split Explainer (10.5s @ 60fps).
 * Left: syntax-highlighted declarative `scene.json` with sliding focus bar.
 * Right: live preview stage responding in frame-accurate lockstep to each highlighted line.
 */
export function createCodeToMotionScene(): MotionScene {
  const codeLines = [
    '{',
    '  "fps": 60,',
    '  "shutterAngle": 180,',
    '  "camera": [',
    '    { "t": 3.4, "zoom": 1.32, "easing": "spring" }',
    '  ],',
    '  "layers": [',
    '    { "type": "card", "fill": "#18181B" },',
    '    { "type": "sparkline", "draw": [0, 1] },',
    '    { "type": "cursor", "click": "Deploy" },',
    '    { "type": "badge", "text": "Live · 0.9s" }',
    '  ]',
    '}',
  ];

  return {
    id: 'code-to-motion',
    title: 'Code → Motion Sync',
    description: 'Split-screen explainer showing how 12 lines of declarative JSON drive live camera, curves, and cursor.',
    width: 1280,
    height: 720,
    fps: 60,
    duration: 10.5,
    background: '#F5F5F7',
    shutterAngle: 180,
    camera: [
      { t: 0.0, x: 640, y: 360, zoom: 1.0 },
      { t: 3.35, x: 640, y: 360, zoom: 1.0 },
      // Subtle focus zoom toward the right preview stage when line 5 ("camera") highlights
      { t: 4.0, x: 760, y: 375, zoom: 1.18, easing: 'springGentle' },
      { t: 7.8, x: 760, y: 375, zoom: 1.18 },
      { t: 8.5, x: 640, y: 360, zoom: 1.0, easing: 'springGentle' },
    ],
    layers: [
      {
        id: 'dots',
        type: 'grid',
        spacing: 28,
        color: '#E2E2E8',
        variant: 'dots',
        dotRadius: 1.15,
      },
      // Top header
      {
        id: 'title',
        type: 'text',
        from: 0.05,
        x: 64,
        y: 44,
        text: '12 lines of JSON. Studio-grade video.',
        fontSize: 30,
        fontWeight: 800,
        color: '#18181B',
        letterSpacing: -0.9,
        stagger: 'word',
        staggerDelay: 0.05,
      },
      {
        id: 'top-pill',
        type: 'badge',
        from: 0.3,
        x: 1034,
        y: 46,
        text: 'Agent-First DSL',
        fill: '#FFFFFF',
        color: '#2B1A10',
        stroke: '#E4E4E7',
        dotColor: '#D3336A',
      },

      // LEFT: Dark Code Editor Card
      {
        id: 'code-editor',
        type: 'code',
        from: 0.2,
        x: 64,
        y: springTo(0.2, 146, 114, { easing: 'springSnappy' }),
        width: 548,
        height: 540,
        title: 'scene.json',
        theme: 'dark',
        fontSize: 15,
        radius: 20,
        lines: codeLines,
        shadow: { color: 'rgba(15, 23, 42, 0.18)', blur: 36, offsetY: 16 },
        visibleChars: [
          { t: 0.3, value: 0 },
          { t: 2.4, value: 420, easing: 'easeOutCubic' },
        ],
        highlightLine: [
          { t: 2.5, value: 8 },
          { t: 3.35, value: 5, easing: 'springSnappy' },
          { t: 4.9, value: 9, easing: 'springSnappy' },
          { t: 6.4, value: 10, easing: 'springSnappy' },
          { t: 7.6, value: 11, easing: 'springSnappy' },
        ],
      },

      // Orthogonal connector from code card to preview card
      {
        id: 'bridge',
        type: 'path',
        from: 1.9,
        points: [
          [612, 384],
          [668, 384],
        ],
        stroke: '#D3336A',
        strokeWidth: 3,
        arrowEnd: true,
        draw: [
          { t: 1.9, value: 0 },
          { t: 2.4, value: 1, easing: 'easeOutCubic' },
        ],
        pulse: [
          { t: 2.6, value: 0 },
          { t: 3.4, value: 1 },
          { t: 4.9, value: 0 },
          { t: 5.7, value: 1 },
          { t: 6.5, value: 0 },
          { t: 7.3, value: 1 },
        ],
        pulseColor: '#D3336A',
      },

      // RIGHT: Live Stage Frame
      {
        id: 'stage-shell',
        type: 'card',
        from: 0.35,
        x: 668,
        y: springTo(0.35, 146, 114, { easing: 'springSnappy' }),
        width: 548,
        height: 540,
        radius: 20,
        fill: '#FFFFFF',
        stroke: '#E4E4E7',
        shadow: { color: 'rgba(15, 23, 42, 0.08)', blur: 32, offsetY: 14 },
      },
      {
        id: 'stage-hdr',
        type: 'text',
        from: 0.55,
        x: 700,
        y: 142,
        text: 'LIVE OUTPUT · 60 FPS',
        fontSize: 12,
        fontWeight: 700,
        fontFamily: 'mono',
        color: '#71717A',
        letterSpacing: 1.0,
      },

      // Responds to line 8: { "type": "card", "fill": "#18181B" }
      {
        id: 'demo-card',
        type: 'card',
        from: 2.5,
        x: 700,
        y: springTo(2.5, 224, 184, { easing: 'springSnappy' }),
        width: 484,
        height: 294,
        radius: 18,
        fill: '#18181B',
        shadow: { color: 'rgba(15, 23, 42, 0.16)', blur: 24, offsetY: 10 },
        opacity: springTo(2.5, 0, 1, { duration: 0.3 }),
      },
      {
        id: 'demo-card-title',
        type: 'text',
        from: 2.65,
        x: 730,
        y: 212,
        text: 'Production Deployment',
        fontSize: 22,
        fontWeight: 700,
        color: '#FFFFFF',
      },
      {
        id: 'demo-card-sub',
        type: 'text',
        from: 2.75,
        x: 730,
        y: 242,
        text: 'motion.bebou.app · edge worker',
        fontSize: 13,
        fontWeight: 500,
        fontFamily: 'mono',
        color: '#A1A1AA',
      },

      // Responds to line 5: camera zoom callout
      {
        id: 'cam-callout',
        type: 'callout',
        from: 3.55,
        to: 5.05,
        x: 842,
        y: 118,
        text: 'Spring camera zoom (180° shutter)',
        fill: '#18181B',
        color: '#FFFFFF',
        accent: '#FFD23F',
        pointer: 'bottom',
        opacity: [
          { t: 3.55, value: 0 },
          { t: 3.8, value: 1, easing: 'springSnappy' },
          { t: 4.8, value: 1 },
          { t: 5.05, value: 0 },
        ],
      },

      // Responds to line 9: sparkline
      {
        id: 'demo-spark',
        type: 'sparkline',
        from: 4.9,
        x: 730,
        y: 292,
        width: 424,
        height: 146,
        values: [12, 18, 26, 24, 38, 49, 54, 68, 74, 89, 96, 118],
        stroke: '#FFD23F',
        strokeWidth: 3.5,
        fillTop: 'rgba(255, 210, 63, 0.24)',
        fillBottom: 'rgba(255, 210, 63, 0)',
        gridLines: 3,
        gridColor: '#27272A',
        draw: [
          { t: 4.95, value: 0 },
          { t: 6.1, value: 1, easing: 'easeOutCubic' },
        ],
      },

      // Deploy button inside stage
      {
        id: 'deploy-btn',
        type: 'card',
        from: 2.7,
        x: 700,
        y: 512,
        width: 190,
        height: 50,
        radius: 14,
        fill: '#FFD23F',
        scale: [
          { t: 7.08, value: 1 },
          { t: 7.16, value: 0.94, easing: 'easeOutCubic' },
          { t: 7.34, value: 1, easing: 'springSnappy' },
        ],
      },
      {
        id: 'deploy-btn-txt',
        type: 'text',
        from: 2.7,
        x: 795,
        y: 528,
        text: 'Deploy',
        fontSize: 16,
        fontWeight: 700,
        color: '#2B1A10',
        align: 'center',
      },

      // Responds to line 11: badge pops after click
      {
        id: 'live-badge',
        type: 'badge',
        from: 7.22,
        x: 912,
        y: 521,
        text: 'Live · 0.9s',
        fill: '#ECFDF5',
        color: '#17754A',
        stroke: '#A7F3D0',
        dotColor: '#17754A',
        fontSize: 14,
        opacity: springTo(7.22, 0, 1, { duration: 0.35 }),
        scale: springTo(7.22, 0.85, 1, { easing: 'springBouncy' }),
      },

      // Keyboard shortcut footer
      {
        id: 'run-keys',
        type: 'keycap',
        from: 2.8,
        x: 700,
        y: 590,
        keys: ['⌘', '↵'],
        pressed: [
          { t: 7.05, value: 0 },
          { t: 7.14, value: 1 },
          { t: 7.32, value: 0, easing: 'springSnappy' },
        ],
      },
      {
        id: 'run-hint',
        type: 'text',
        from: 2.8,
        x: 804,
        y: 601,
        text: 'Export MP4 in 1.2s',
        fontSize: 14,
        fontWeight: 600,
        color: '#71717A',
      },

      // Responds to line 10: synthetic cursor glides & clicks Deploy
      {
        id: 'sync-cursor',
        type: 'cursor',
        from: 6.35,
        to: 9.8,
        size: 26,
        fill: '#FFFFFF',
        stroke: '#18181B',
        rippleColor: '#D3336A',
        waypoints: [
          { t: 6.35, x: 1120, y: 310 },
          { t: 7.1, x: 795, y: 538, click: true, arc: 0.1 },
          { t: 8.6, x: 960, y: 538, arc: 0.05 },
        ],
        opacity: [
          { t: 6.35, value: 0 },
          { t: 6.55, value: 1 },
          { t: 9.4, value: 1 },
          { t: 9.8, value: 0 },
        ],
      },
    ],
  };
}
