import type { Layer, MotionScene, ShaderPreset } from '../types.js';

export const DEFAULT_GAME_TRAILER_ASSETS: Record<string, string> = {
  'game-cathedral': 'trailers/game-cathedral.jpg',
  'game-boss': 'trailers/game-boss.jpg',
  'game-citadel': 'trailers/game-citadel.jpg',
};

/**
 * "ASHEN CROWN" — 14.0s Steam Indie Game Promotional Trailer.
 *
 * Showcases real high-craft pixel-art / HD-2D key-art plates brought to life with
 * 2.39:1 letterbox framing, camera push-ins & impact shakes, animated boss health bar HUD,
 * volumetric embers/spores, and live-switchable WebGPU game shaders (`hd2d`, `gothic16`,
 * `crt16`, `indiePixel`).
 */
export function createIndieGameTrailerScene(
  assetOverrides?: Record<string, string>,
  preset: ShaderPreset = 'hd2d'
): MotionScene {
  const assets = { ...DEFAULT_GAME_TRAILER_ASSETS, ...assetOverrides };

  // Procedural rising cathedral dust motes & molten boss embers (trigger WebGPU HDR bloom & god rays)
  const cathedralMotes: Layer[] = [
    { x0: 420, y0: 560, x1: 495, y1: 190, r: 3.5, col: '#FFE49E', t0: 0.1 },
    { x0: 560, y0: 590, x1: 635, y1: 210, r: 4.5, col: '#FFD23F', t0: 0.3 },
    { x0: 710, y0: 520, x1: 790, y1: 165, r: 3.0, col: '#FFF5CC', t0: 0.2 },
    { x0: 845, y0: 580, x1: 910, y1: 240, r: 4.0, col: '#FFB347', t0: 0.5 },
    { x0: 340, y0: 540, x1: 385, y1: 260, r: 3.5, col: '#FF9E3D', t0: 0.6 },
    { x0: 980, y0: 560, x1: 1030, y1: 220, r: 4.2, col: '#FFD23F', t0: 0.4 },
  ].map((p, i) => ({
    id: `cathedral-mote-${i}`,
    type: 'circle',
    from: 0,
    to: 4.65,
    x: [
      { t: p.t0, value: p.x0 },
      { t: 4.6, value: p.x1, easing: 'easeInOutCubic' },
    ],
    y: [
      { t: p.t0, value: p.y0 },
      { t: 4.6, value: p.y1, easing: 'linear' },
    ],
    radius: p.r,
    fill: p.col,
    opacity: [
      { t: 0, value: 0 },
      { t: p.t0 + 0.4, value: 0.9, easing: 'easeOutCubic' },
      { t: 4.2, value: 0.75 },
      { t: 4.6, value: 0 },
    ],
  }));

  const bossSparks: Layer[] = [
    { x0: 660, y0: 420, x1: 360, y1: 150, r: 5.0, col: '#FFD23F', t0: 4.65 },
    { x0: 690, y0: 460, x1: 980, y1: 180, r: 4.5, col: '#FF5A36', t0: 4.7 },
    { x0: 620, y0: 520, x1: 480, y1: 120, r: 4.0, col: '#FFF2B2', t0: 5.1 },
    { x0: 740, y0: 500, x1: 890, y1: 110, r: 5.5, col: '#FF8C24', t0: 5.2 },
    { x0: 540, y0: 560, x1: 290, y1: 210, r: 4.0, col: '#FFD23F', t0: 5.7 },
    { x0: 780, y0: 440, x1: 1090, y1: 195, r: 5.0, col: '#FF4D6D', t0: 5.75 },
    { x0: 640, y0: 480, x1: 590, y1: 130, r: 4.5, col: '#FFF7C4', t0: 6.2 },
  ].map((p, i) => ({
    id: `boss-spark-${i}`,
    type: 'circle',
    from: 4.6,
    to: 9.4,
    x: [
      { t: p.t0, value: p.x0 },
      { t: Math.min(9.4, p.t0 + 3.2), value: p.x1, easing: 'easeOutCubic' },
    ],
    y: [
      { t: p.t0, value: p.y0 },
      { t: Math.min(9.4, p.t0 + 3.2), value: p.y1, easing: 'easeOutCubic' },
    ],
    radius: p.r,
    fill: p.col,
    opacity: [
      { t: p.t0, value: 0 },
      { t: p.t0 + 0.15, value: 1 },
      { t: Math.min(9.4, p.t0 + 2.8), value: 0.15, easing: 'easeOutCubic' },
    ],
  }));

  const citadelSpores: Layer[] = [
    { x0: 210, y0: 540, x1: 310, y1: 180, r: 3.5, col: '#A5F3FC', t0: 9.4 },
    { x0: 490, y0: 580, x1: 590, y1: 170, r: 4.0, col: '#C4B5FD', t0: 9.5 },
    { x0: 790, y0: 520, x1: 860, y1: 150, r: 4.5, col: '#7DD3FC', t0: 9.6 },
    { x0: 1040, y0: 560, x1: 1120, y1: 210, r: 3.5, col: '#E0E7FF', t0: 9.5 },
    { x0: 360, y0: 480, x1: 420, y1: 140, r: 3.2, col: '#93C5FD', t0: 9.8 },
  ].map((p, i) => ({
    id: `citadel-spore-${i}`,
    type: 'circle',
    from: 9.35,
    to: 14.0,
    x: [
      { t: p.t0, value: p.x0 },
      { t: 14.0, value: p.x1, easing: 'easeInOutCubic' },
    ],
    y: [
      { t: p.t0, value: p.y0 },
      { t: 14.0, value: p.y1, easing: 'linear' },
    ],
    radius: p.r,
    fill: p.col,
    opacity: [
      { t: p.t0, value: 0 },
      { t: p.t0 + 0.5, value: 0.9 },
      { t: 13.8, value: 0.65 },
    ],
  }));

  return {
    id: 'indie-game-trailer',
    title: 'Ashen Crown — Indie Game Trailer',
    description:
      '14s Steam promo trailer combining HD-2D pixel-art plates, boss combat HUD, ember particles, and live-switchable Game-GPU shaders.',
    width: 1280,
    height: 720,
    fps: 60,
    duration: 14.0,
    background: '#08070C',
    shutterAngle: 165,
    shader: { preset },
    assets,
    camera: [
      // Act I: Rack-focus push-in through the Gothic cathedral sunbeams
      { t: 0.0, x: 585, y: 378, zoom: 1.24, focusBlur: 0.72, focusX: 0.48, focusY: 0.64 },
      { t: 1.5, x: 630, y: 362, zoom: 1.08, focusBlur: 0.0, focusX: 0.5, focusY: 0.62, easing: 'easeOutCubic' },
      { t: 4.45, x: 655, y: 350, zoom: 1.18, focusBlur: 0.0, focusX: 0.54, focusY: 0.56, easing: 'easeInOutCubic' },
      // Act II: Explosive impact cut + micro camera shake on Boss Clash (no 3D card tilt on full-bleed dark letterbox)
      { t: 4.65, x: 654, y: 364, zoom: 1.24, focusX: 0.56, focusY: 0.54, easing: 'easeOutExpo' },
      { t: 5.05, x: 640, y: 360, zoom: 1.06, focusX: 0.54, focusY: 0.54, easing: 'springSnappy' },
      // Hit-stop jolt right as the warrior's blazing slash connects with the boss
      { t: 5.85, x: 676, y: 348, zoom: 1.18, focusX: 0.6, focusY: 0.52, easing: 'easeOutExpo' },
      { t: 6.25, x: 646, y: 356, zoom: 1.1, focusX: 0.56, focusY: 0.52, easing: 'springSnappy' },
      { t: 9.25, x: 670, y: 346, zoom: 1.18, focusX: 0.58, focusY: 0.5, easing: 'easeInOutCubic' },
      // Act III: Majestic pull-back revealing the Floating Citadel & Steam Title Card
      { t: 9.45, x: 700, y: 342, zoom: 1.18, focusBlur: 0.35, focusX: 0.64, focusY: 0.48, easing: 'linear' },
      { t: 10.6, x: 648, y: 356, zoom: 1.04, focusBlur: 0.0, focusX: 0.56, focusY: 0.52, easing: 'easeOutCubic' },
      { t: 14.0, x: 640, y: 360, zoom: 1.0, focusBlur: 0.0, focusX: 0.52, focusY: 0.54, easing: 'easeOutCubic' },
    ],
    layers: [
      // ACT I PLATE: Gothic Cathedral Sanctuary
      {
        id: 'plate-cathedral',
        type: 'media',
        from: 0,
        to: 4.7,
        assetId: 'game-cathedral',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fit: 'cover',
        radius: 0,
        opacity: [
          { t: 0, value: 0 },
          { t: 0.55, value: 1, easing: 'easeOutCubic' },
          { t: 4.5, value: 1 },
          { t: 4.7, value: 0 },
        ],
      },
      ...cathedralMotes,

      // ACT II PLATE: Molten Obsidian Boss Arena
      {
        id: 'plate-boss',
        type: 'media',
        from: 4.6,
        to: 9.45,
        assetId: 'game-boss',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fit: 'cover',
        radius: 0,
        opacity: [
          { t: 4.6, value: 0 },
          { t: 4.75, value: 1, easing: 'easeOutCubic' },
          { t: 9.25, value: 1 },
          { t: 9.45, value: 0 },
        ],
      },
      // Dynamic glowing crimson-gold crescent slash energy accent syncing with hit-stop
      {
        id: 'boss-slash-arc',
        type: 'path',
        from: 5.65,
        to: 6.35,
        d: 'M 495 250 Q 775 215 805 445 Q 720 510 560 495',
        stroke: '#FFF6B8',
        strokeWidth: 7,
        draw: [
          { t: 5.65, value: 0 },
          { t: 5.95, value: 1, easing: 'easeOutExpo' },
        ],
        opacity: [
          { t: 5.65, value: 0 },
          { t: 5.82, value: 0.95 },
          { t: 6.35, value: 0, easing: 'easeOutCubic' },
        ],
      },
      ...bossSparks,

      // ACT III PLATE: Starlit Floating Citadel
      {
        id: 'plate-citadel',
        type: 'media',
        from: 9.35,
        to: 14.0,
        assetId: 'game-citadel',
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fit: 'cover',
        radius: 0,
        opacity: [
          { t: 9.35, value: 0 },
          { t: 9.65, value: 1, easing: 'easeOutCubic' },
          { t: 14.0, value: 1 },
        ],
      },
      ...citadelSpores,

      // Subtle atmospheric scrim during Act III title lockup for razor-crisp typography contrast
      {
        id: 'finale-scrim',
        type: 'rect',
        fixed: true,
        from: 9.8,
        to: 14.0,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: 'rgba(6, 7, 15, 0.44)',
        opacity: [
          { t: 9.8, value: 0 },
          { t: 10.6, value: 1, easing: 'easeOutCubic' },
          { t: 14.0, value: 1 },
        ],
      },

      // ACT I TITLE OVERLAY (centered cleanly inside the sharp HD-2D focal band)
      {
        id: 'act1-caption',
        type: 'group',
        fixed: true,
        from: 0.75,
        to: 4.1,
        x: 640,
        y: 238,
        opacity: [
          { t: 0.75, value: 0 },
          { t: 1.35, value: 1, easing: 'easeOutCubic' },
          { t: 3.55, value: 1 },
          { t: 4.05, value: 0, easing: 'easeInOutCubic' },
        ],
        children: [
          {
            id: 'act1-pill',
            type: 'card',
            x: -360,
            y: -46,
            width: 720,
            height: 92,
            radius: 10,
            fill: 'rgba(8, 7, 14, 0.64)',
          },
          {
            id: 'act1-kicker',
            type: 'text',
            x: 0,
            y: -22,
            text: 'AN HD-2D DARK FANTASY ACTION RPG',
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: 4.2,
            color: '#FFD23F',
            align: 'center',
            baseline: 'middle',
          },
          {
            id: 'act1-line',
            type: 'text',
            from: 0.9,
            x: 0,
            y: 16,
            text: 'THE KINGDOM FELL TO ASH.',
            fontSize: 40,
            fontWeight: 900,
            letterSpacing: 4.5,
            color: '#FFF9EB',
            align: 'center',
            baseline: 'middle',
            blur: [
              { t: 0.9, value: 10 },
              { t: 1.5, value: 0, easing: 'easeOutCubic' },
            ],
          },
        ],
      },

      // ACT II AUTHENTIC BOSS HEALTH BAR HUD + ACTION CALLOUT
      {
        id: 'boss-hud',
        type: 'group',
        fixed: true,
        from: 4.85,
        to: 9.25,
        x: 640,
        y: 598,
        opacity: [
          { t: 4.85, value: 0 },
          { t: 5.2, value: 1, easing: 'springSnappy' },
          { t: 8.95, value: 1 },
          { t: 9.25, value: 0 },
        ],
        children: [
          {
            id: 'boss-name',
            type: 'text',
            x: -310,
            y: -22,
            text: 'SOLARIS, THE HOLLOW WARDEN',
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: 3.2,
            color: '#FFF5DF',
            align: 'left',
            baseline: 'middle',
          },
          {
            id: 'boss-phase',
            type: 'text',
            x: 310,
            y: -22,
            text: 'PHASE II · EMBER REIGN',
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 2.0,
            color: '#FFD23F',
            align: 'right',
            baseline: 'middle',
          },
          // Dark obsidian HP bar trough
          {
            id: 'boss-hp-bg',
            type: 'rect',
            x: -310,
            y: -6,
            width: 620,
            height: 16,
            radius: 3,
            fill: 'rgba(12, 10, 18, 0.88)',
            stroke: '#C8A45D',
            strokeWidth: 1.5,
          },
          // Delayed amber damage-drain trail
          {
            id: 'boss-hp-trail',
            type: 'rect',
            x: -308,
            y: -4,
            width: [
              { t: 5.0, value: 520 },
              { t: 6.25, value: 520 },
              { t: 7.2, value: 318, easing: 'easeOutCubic' },
              { t: 9.2, value: 318 },
            ],
            height: 12,
            radius: 2,
            fill: '#FFD23F',
          },
          // Crimson main boss HP bar dropping immediately on sword slash impact
          {
            id: 'boss-hp-fill',
            type: 'rect',
            x: -308,
            y: -4,
            width: [
              { t: 5.0, value: 520 },
              { t: 5.88, value: 520 },
              { t: 6.18, value: 318, easing: 'easeOutExpo' },
              { t: 9.2, value: 318 },
            ],
            height: 12,
            radius: 2,
            fill: '#D92648',
          },
        ],
      },
      {
        id: 'act2-banner',
        type: 'text',
        fixed: true,
        from: 5.2,
        to: 8.8,
        x: 640,
        y: 108,
        text: 'FORGE YOUR BLADE · DEFY THE WARDENS',
        fontSize: 22,
        fontWeight: 900,
        letterSpacing: 4.5,
        color: '#FFF6E0',
        align: 'center',
        baseline: 'middle',
        opacity: [
          { t: 5.2, value: 0 },
          { t: 5.55, value: 0.96, easing: 'easeOutCubic' },
          { t: 8.4, value: 0.96 },
          { t: 8.8, value: 0 },
        ],
      },

      // ACT III STEAM TITLE LOCKUP
      {
        id: 'steam-lockup',
        type: 'group',
        fixed: true,
        from: 10.0,
        to: 14.0,
        x: 640,
        y: 344,
        opacity: [
          { t: 10.0, value: 0 },
          { t: 10.65, value: 1, easing: 'easeOutCubic' },
          { t: 14.0, value: 1 },
        ],
        children: [
          {
            id: 'game-title',
            type: 'text',
            from: 10.0,
            x: 0,
            y: -26,
            text: 'ASHEN CROWN',
            fontSize: 72,
            fontWeight: 900,
            letterSpacing: 9,
            color: '#FFF8E8',
            align: 'center',
            baseline: 'middle',
            blur: [
              { t: 10.0, value: 14 },
              { t: 10.75, value: 0, easing: 'easeOutCubic' },
            ],
          },
          {
            id: 'title-rule',
            type: 'rect',
            x: -170,
            y: 22,
            width: 340,
            height: 2.5,
            fill: '#FFD23F',
            scaleX: [
              { t: 10.35, value: 0 },
              { t: 11.1, value: 1, easing: 'easeOutExpo' },
            ],
          },
          {
            id: 'steam-pill-bg',
            type: 'card',
            x: -176,
            y: 44,
            width: 352,
            height: 46,
            radius: 10,
            fill: 'rgba(14, 13, 24, 0.88)',
            stroke: '#FFD23F',
            strokeWidth: 2,
            opacity: [
              { t: 10.7, value: 0 },
              { t: 11.15, value: 1, easing: 'springSnappy' },
            ],
          },
          {
            id: 'steam-pill-txt',
            type: 'text',
            x: 0,
            y: 67,
            text: 'WISHLIST NOW ON STEAM',
            fontSize: 17,
            fontWeight: 800,
            letterSpacing: 3.2,
            color: '#FFD23F',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 10.7, value: 0 },
              { t: 11.15, value: 1, easing: 'springSnappy' },
            ],
          },
          {
            id: 'steam-sub',
            type: 'text',
            x: 0,
            y: 114,
            text: 'COMING 2026 · PLAYABLE DEMO AVAILABLE',
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 3.4,
            color: '#CBD5E1',
            align: 'center',
            baseline: 'middle',
            opacity: [
              { t: 11.0, value: 0 },
              { t: 11.5, value: 0.9, easing: 'easeOutCubic' },
            ],
          },
        ],
      },

      // IMPACT WHITE-GOLD FLASH ON CUTS (t = 4.62s and t = 9.40s)
      {
        id: 'cut-flash-1',
        type: 'rect',
        fixed: true,
        from: 4.5,
        to: 4.88,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#FFF4D6',
        opacity: [
          { t: 4.5, value: 0 },
          { t: 4.63, value: 0.85, easing: 'easeOutExpo' },
          { t: 4.88, value: 0, easing: 'easeOutCubic' },
        ],
      },
      {
        id: 'cut-flash-2',
        type: 'rect',
        fixed: true,
        from: 9.25,
        to: 9.7,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        fill: '#E0F2FE',
        opacity: [
          { t: 9.25, value: 0 },
          { t: 9.42, value: 0.65, easing: 'easeOutExpo' },
          { t: 9.7, value: 0, easing: 'easeOutCubic' },
        ],
      },

      // CINEMATIC 2.39:1 LETTERBOX BARS (fixed screen frame)
      {
        id: 'letterbox-top',
        type: 'rect',
        fixed: true,
        x: 0,
        y: 0,
        width: 1280,
        height: 58,
        fill: '#050508',
      },
      {
        id: 'letterbox-bottom',
        type: 'rect',
        fixed: true,
        x: 0,
        y: 662,
        width: 1280,
        height: 58,
        fill: '#050508',
      },
    ],
  };
}
