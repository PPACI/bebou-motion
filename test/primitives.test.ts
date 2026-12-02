import { describe, expect, it } from 'vitest';
import {
  applyEasing,
  countLeadingGpuLightingLayers,
  isAnalyticalGpuLightingLayer,
  parseSceneSource,
  renderScene2D,
} from '../src/index.js';
import type { EasingName, MotionScene } from '../src/types.js';

function createMockCtx() {
  const calls: string[] = [];
  const grad = { addColorStop: () => {} };
  const ctx: Record<string, unknown> = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    setTransform: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => calls.push('arc'),
    rect: () => {},
    roundRect: () => calls.push('roundRect'),
    clip: () => calls.push('clip'),
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    fillRect: () => calls.push('fillRect'),
    clearRect: () => {},
    fillText: (text: string) => calls.push(`text:${text}`),
    measureText: (text: string) => ({ width: text.length * 10 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    font: '16px sans-serif',
    textBaseline: 'top',
    textAlign: 'left',
    filter: 'none',
    shadowBlur: 0,
    shadowColor: 'transparent',
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe('Composable lower-level primitives', () => {
  it('parses and renders gradient, field (line/grid/ring/sphere), rich text, and clipped groups deterministically', () => {
    const toml = `
id = "primitives-test"
title = "Primitives Test"
width = 1280
height = 720
fps = 60
duration = 6.0
background = "#000000"

[[layers]]
id = "bg-mesh"
type = "gradient"
kind = "mesh"
width = 1280
height = 720
baseColor = "#000000"
blobBlend = "screen"
[[layers.blobs]]
x = 320
y = 360
radius = 480
color = "#22C55E"
opacity = 0.7
driftX = 24

[[layers]]
id = "eq-bars"
type = "field"
layout = "line"
shape = "pill"
x = 640
y = 360
width = 720
height = 120
count = 32
colors = ["#22C55E", "#A3E635", "#FACC15"]
symmetry = "center"
amplitude = 0.85

[[layers]]
id = "orb-3d"
type = "field"
layout = "sphere"
shape = "circle"
x = 640
y = 300
radius = 110
count = 240
meridianGrid = true
colors = ["#22C55E", "#FACC15"]
amplitude = 0.9

[[layers]]
id = "ring-viz"
type = "field"
layout = "ring"
shape = "pill"
x = 200
y = 200
radius = 60
count = 24

[[layers]]
id = "dot-grid"
type = "field"
layout = "grid"
shape = "square"
x = 1000
y = 200
width = 160
height = 120
count = 24
cols = 6

[[layers]]
id = "rich-karaoke"
type = "text"
x = 640
y = 520
align = "center"
fontSize = 24
color = "#FFFFFF"
dimColor = "rgba(255,255,255,0.28)"
maxWidth = 420
text = "For a moment, the house was still. Then warm light spilled beneath the door."
highlightProgress = [{ t = 0.0, value = 0.0 }, { t = 4.0, value = 1.0 }]

[[layers]]
id = "typing-input"
type = "text"
x = 200
y = 600
fontSize = 20
color = "#FFFFFF"
text = "A warm, low voice"
visibleChars = [{ t = 0.0, value = 0 }, { t = 2.0, value = 17 }]
caret = true

[[layers]]
id = "clipped-list"
type = "group"
x = 100
y = 100
clipRect = { x = 0, y = 0, width = 400, height = 220, radius = 16 }
edgeFade = { top = 40, bottom = 40, color = "#000000" }
[[layers.children]]
id = "row-1"
type = "rect"
x = 0
y = 20
width = 400
height = 80
fill = "#18181B"
`;

    const scene: MotionScene = parseSceneSource(toml, 'toml');
    expect(scene.layers.length).toBe(8);

    const { ctx, calls } = createMockCtx();
    renderScene2D(ctx, scene, 1.5);

    expect(calls.includes('clip')).toBe(true);
    expect(calls.includes('arc')).toBe(true);
    expect(calls.includes('roundRect')).toBe(true);
    expect(calls.some((c) => c.startsWith('text:'))).toBe(true);

    // Determinism check: identical draw call trace at same timestamp
    const { ctx: ctx2, calls: calls2 } = createMockCtx();
    renderScene2D(ctx2, scene, 1.5);
    expect(calls2).toEqual(calls);
  });

  it('supports ribbon 3D sphere, scatter starfield, audio envelope, edgeBlur, gradient border, modern cursor, and cubic-bezier easing', () => {
    const toml = `
id = "advanced-primitives"
title = "Advanced Primitives"
width = 1280
height = 720
fps = 60
duration = 4.0
background = "#000000"

[[layers]]
id = "iridescent-pill"
type = "gradient"
kind = "mesh"
x = 400
y = 300
width = 360
height = 76
radius = 38
anchorX = 0.5
anchorY = 0.5
scale = [{ t = 0.0, value = 0.9 }, { t = 0.6, value = 1.0, bezier = [0.22, 1.0, 0.36, 1.0] }]
baseColor = "#0B0B10"
borderWidth = 2.5
borderColors = ["#3B82F6", "#A855F7", "#22C55E"]
borderAngle = [{ t = 0.0, value = 0 }, { t = 2.0, value = 360 }]
glow = 24
glowColor = "#6366F1"

[[layers]]
id = "stars"
type = "field"
layout = "scatter"
x = 640
y = 360
width = 1280
height = 720
count = 40
colors = ["#FFFFFF", "#86EFAC"]

[[layers]]
id = "eq-audio"
type = "field"
layout = "line"
shape = "pill"
x = 640
y = 360
width = 1100
height = 140
count = 31
edgeBlur = 6
innerGlow = 0.85
envelope = [0.1, 0.8, 0.95, 0.4, 0.7]
envelopeFps = 5

[[layers]]
id = "ribbon-orb"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"
x = 640
y = 260
radius = 120
count = 600
glow = 14
cavity = 0.44
envelope = [0.2, 0.9, 0.6]
envelopeFps = 2

[[layers]]
id = "karaoke-blur"
type = "text"
x = 640
y = 500
align = "center"
fontSize = 24
color = "#FFFFFF"
dimColor = "rgba(255,255,255,0.28)"
highlightBlur = 2.0
highlightSoftness = 4.0
text = "I stepped into the living room."
highlightProgress = [{ t = 0.0, value = 0.0 }, { t = 2.0, value = 1.0 }]

[[layers]]
id = "modern-cursor"
type = "cursor"
style = "modern"
showRipple = false
size = 44
fill = "#FFFFFF"
stroke = "#3B82F6"
[[layers.waypoints]]
t = 0.0
x = 200
y = 200
[[layers.waypoints]]
t = 1.0
x = 580
y = 340
click = true
`;
    const scene = parseSceneSource(toml, 'toml');
    const { ctx, calls } = createMockCtx();
    renderScene2D(ctx, scene, 1.0);
    expect(calls.includes('roundRect')).toBe(true);
    expect(calls.includes('stroke')).toBe(true);
    expect(calls.some((c) => c.startsWith('text:'))).toBe(true);
  });

  it('round-trips custom scene fonts/fontFamily, step meshKeyframes, alpha edgeFade mask, 2D scalar ribbon orb, and animatable cursor size', () => {
    const gridA = Array.from({ length: 6 }, () => Array(6).fill('#102030'));
    const gridB = Array.from({ length: 6 }, () => Array(6).fill('#40F080'));
    const field2d = Array(36).fill(0.75);
    const toml = `
id = "v09-primitives"
title = "v0.9 Primitives"
width = 1280
height = 720
fps = 60
duration = 4.0
background = "#000000"
fontFamily = "'Google Sans', sans-serif"

[[fonts]]
family = "Google Sans"
src = "fonts/GoogleSans.woff2"
weight = "100 900"
style = "normal"

[[layers]]
id = "step-lighting"
type = "gradient"
width = 1280
height = 720
[[layers.meshKeyframes]]
t = 0.0
grid = ${JSON.stringify(gridA)}
[[layers.meshKeyframes]]
t = 1.0
step = true
grid = ${JSON.stringify(gridB)}

[[layers]]
id = "orb-2d"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"
x = 640
y = 360
radius = 120
count = 400
cavity = 0.5
bands = [${JSON.stringify(field2d)}, ${JSON.stringify(field2d)}]
envelopeFps = 10
envelopeStart = 0.0

[[layers]]
id = "masked-group"
type = "group"
x = 100
y = 100
clipRect = { x = 0, y = 0, width = 400, height = 300 }
edgeFade = { top = 40, bottom = 40, mode = "mask" }
[[layers.children]]
id = "masked-text"
type = "text"
x = 20
y = 20
fontSize = 24
color = "#FFFFFF"
text = "Alpha feathered"

[[layers]]
id = "zoom-cursor"
type = "cursor"
style = "modern"
showRipple = false
size = [{ t = 0.0, value = 40 }, { t = 1.0, value = 120 }]
fill = "#FFFFFF"
stroke = "#3B82F6"
[[layers.waypoints]]
t = 0.0
x = 100
y = 100
[[layers.waypoints]]
t = 1.0
x = 600
y = 360
`;
    const scene = parseSceneSource(toml, 'toml');
    expect(scene.fontFamily).toBe("'Google Sans', sans-serif");
    expect(scene.fonts?.length).toBe(1);
    expect(scene.fonts?.[0]?.family).toBe('Google Sans');

    const { ctx, calls } = createMockCtx();
    renderScene2D(ctx, scene, 0.5);
    renderScene2D(ctx, scene, 1.0);
    expect(calls.includes('fillRect')).toBe(true);
    expect(calls.some((c) => c.startsWith('text:Alpha feathered'))).toBe(true);
  });

  it('supports animatable ClipRect, BaseLayer motionBlur, FieldLayer rimHighlight, CursorLayer pointerAngle, and full easing curve set with fallback', () => {
    // Verify newly added easing curves & safe linear fallback for unknown names
    expect(applyEasing(0.5, 'easeInOutQuad')).toBeCloseTo(0.5, 5);
    expect(applyEasing(0.25, 'easeInOutQuad')).toBeCloseTo(0.125, 5);
    expect(applyEasing(0.5, 'easeInQuart')).toBeCloseTo(0.0625, 5);
    expect(applyEasing(0.5, 'easeOutSine')).toBeCloseTo(Math.SQRT1_2, 5);
    expect(applyEasing(0.5, 'easeInOutBack')).toBeCloseTo(0.5, 5);
    expect(applyEasing(0.42, 'nonExistentEasing' as unknown as EasingName)).toBeCloseTo(0.42, 5);

    const toml = `
id = "motion-blur-and-clip"
title = "Motion Blur and Animatable Clip"
width = 1280
height = 720
fps = 60
duration = 3.0
background = "#000000"

[[layers]]
id = "wipe-panel"
type = "group"
x = 0
y = 0
[layers.clipRect]
x = [{ t = 0.0, value = 400 }, { t = 1.0, value = 0, easing = "easeInOutQuad" }]
y = 0
width = [{ t = 0.0, value = 200 }, { t = 1.0, value = 600, easing = "easeInOutQuad" }]
height = 400
radius = [{ t = 0.0, value = 24 }, { t = 1.0, value = 8, easing = "linear" }]
[[layers.children]]
id = "fast-card"
type = "rect"
x = 0
y = [{ t = 0.0, value = 0 }, { t = 1.0, value = 600, easing = "linear" }]
width = 600
height = 120
radius = 18
fill = "#FFFFFF"
motionBlur = 0.25

[[layers]]
id = "rim-bars"
type = "field"
layout = "line"
shape = "pill"
x = 640
y = 360
width = 900
height = 180
count = 16
itemWidth = 20
colors = ["#22C55E", "#FACC15"]
rimHighlight = 0.4
bands = [[0.2, 0.6, 0.9, 0.5, 0.3, 0.8, 0.7, 0.4]]
envelopeFps = 10

[[layers]]
id = "tilted-cursor"
type = "cursor"
style = "modern"
pointerAngle = -14
size = 72
fill = "#FFFFFF"
stroke = "#3B82F6"
showRipple = false
[[layers.waypoints]]
t = 0.0
x = 200
y = 200
[[layers.waypoints]]
t = 1.0
x = 640
y = 360
`;
    const scene = parseSceneSource(toml, 'toml');
    const { ctx, calls } = createMockCtx();
    const rotates: number[] = [];
    (ctx as unknown as { rotate: (a: number) => void }).rotate = (a: number) => {
      rotates.push(a);
    };
    const roundRectCalls: number[][] = [];
    (ctx as unknown as { roundRect: (...args: number[]) => void }).roundRect = (...args: number[]) => {
      calls.push('roundRect');
      roundRectCalls.push(args);
    };

    renderScene2D(ctx, scene, 0.5);

    // Animatable ClipRect evaluated mid-flight: x=200, width=400, radius=16
    expect(calls.includes('clip')).toBe(true);
    expect(roundRectCalls.some((r) => Math.abs(r[0] - 200) < 1 && Math.abs(r[2] - 400) < 1 && Math.abs(r[4] - 16) < 1)).toBe(true);
    // FieldLayer rimHighlight emits stroked rims around pills
    expect(calls.includes('stroke')).toBe(true);
    // CursorLayer pointerAngle (-14 deg) offsets pointer rotation by exact -14 deg relative to 0
    const sceneZero = parseSceneSource(toml.replace('pointerAngle = -14', 'pointerAngle = 0'), 'toml');
    const { ctx: ctxZero } = createMockCtx();
    const rotatesZero: number[] = [];
    (ctxZero as unknown as { rotate: (a: number) => void }).rotate = (a: number) => {
      rotatesZero.push(a);
    };
    renderScene2D(ctxZero, sceneZero, 0.5);
    expect(rotates.length).toBeGreaterThan(0);
    expect(rotates[rotates.length - 1] - rotatesZero[rotatesZero.length - 1]).toBeCloseTo(
      (-14 * Math.PI) / 180,
      4
    );
    // BaseLayer motionBlur draws multiple sub-samples for fast-moving rect
    const fillCount = calls.filter((c) => c === 'fill').length;
    expect(fillCount).toBeGreaterThan(4);
  });

  it('detects analytical WebGPU lighting shader layers and renders elliptical Gaussian lobes and 3D vector ribbon orbs cleanly', () => {
    const toml = `
id = "gpu-lighting-and-3d-orb"
title = "GPU Lighting and 3D Orb"
width = 1280
height = 720
fps = 60
duration = 4.0
background = "#000000"

[[layers]]
id = "bg-shader-act1"
type = "gradient"
kind = "shader"
from = 0.0
to = 2.0
width = 1280
height = 720
baseColor = "#000000"
blobBlend = "screen"
auroraNoise = 0.14
auroraScale = 0.85
auroraSpeed = 0.35
[[layers.blobs]]
from = 0.0
to = 1.5
x = [{ t = 0.0, value = 200 }, { t = 1.5, value = 640 }]
y = 680
radiusX = 760
radiusY = 320
angle = -12
color = "#2563EB"
opacity = [{ t = 0.0, value = 0.4 }, { t = 1.0, value = 1.4 }]
falloff = 1.7
blend = "lighter"

[[layers]]
id = "bg-shader-act2"
type = "gradient"
kind = "shader"
from = 2.0
to = 4.0
width = 1280
height = 720
[[layers.blobs]]
x = 1000
y = 120
radiusX = 680
radiusY = 440
color = "#22C55E"
opacity = 0.9

[[layers]]
id = "vector-3d-orb"
type = "field"
layout = "sphere"
sphereStyle = "ribbon"
x = 640
y = 360
radius = 150
count = 720
itemWidth = 5.4
colors = ["#16A34A", "#4ADE80", "#BEF264"]
glow = 24
depthBokeh = 0.85
cavity = 0.48
displace = 0.13
bands = [[0.3, 0.7, 0.95, 0.6, 0.4, 0.8]]
envelopeFps = 10

[[layers]]
id = "bokeh-pearl-dot"
type = "circle"
x = 720
y = 360
radius = 16
fillGradient = ["#22C55E", "#FDE047"]
softEdge = 0.4
glow = 18
glowColor = "#4ADE80"
glowOpacity = 0.9

[[layers]]
id = "anim-bokeh-wave"
type = "field"
layout = "line"
shape = "pill"
x = 640
y = 520
width = 800
height = 120
count = 16
edgeBlur = [{ t = 0.0, value = 0 }, { t = 1.0, value = 12 }]
envelope = [0.4, 0.8]
envelopeFps = 2

[[layers]]
id = "pill-card"
type = "gradient"
kind = "mesh"
x = 400
y = 300
width = 360
height = 76
radius = 38
[[layers.blobs]]
x = 180
y = 38
radius = 160
color = "#3B82F6"
`;
    const scene = parseSceneSource(toml, 'toml');
    expect(isAnalyticalGpuLightingLayer(scene.layers[0], scene)).toBe(true);
    expect(isAnalyticalGpuLightingLayer(scene.layers[1], scene)).toBe(true);
    expect(isAnalyticalGpuLightingLayer(scene.layers[2], scene)).toBe(false);
    expect(isAnalyticalGpuLightingLayer(scene.layers[3], scene)).toBe(false);
    expect(countLeadingGpuLightingLayers(scene)).toBe(2);

    const { ctx, calls } = createMockCtx();
    renderScene2D(ctx, scene, 0.8);
    expect(calls.includes('arc')).toBe(true);
    expect(calls.includes('stroke')).toBe(true);
    expect(calls.includes('fill')).toBe(true);
  });
});
