import { describe, expect, it } from 'vitest';
import { getBuiltInDemos } from '../src/demos/index.js';
import { autoChoreographTake } from '../src/take.js';
import { evalAnimatable, evalCamera, evalCursor } from '../src/timeline.js';
import type { TakeManifest } from '../src/types.js';

describe('timeline & scenes', () => {
  it('evaluates animatable keyframes and camera velocity', () => {
    const v = evalAnimatable(
      [
        { t: 1, value: 0 },
        { t: 2, value: 100, easing: 'linear' },
      ],
      1.5
    );
    expect(v).toBeCloseTo(50, 4);

    const demos = getBuiltInDemos();
    expect(demos).toHaveLength(10);
    const launch = demos.find((d) => d.id === 'launch-reel')!;
    // At t=4.25 the camera is mid-zoom toward the Encode Speed card
    const camMoving = evalCamera(launch, 4.25);
    expect(camMoving.zoom).toBeGreaterThan(1.02);
    expect(Math.hypot(camMoving.vx, camMoving.vy) + Math.abs(camMoving.vZoom)).toBeGreaterThan(0.1);
  });

  it('tracks cursor waypoints, press state, and click ripple age', () => {
    const cur = evalCursor(
      [
        { t: 0, x: 100, y: 100 },
        { t: 1, x: 300, y: 200, click: true },
      ],
      1.05
    );
    expect(cur.x).toBeCloseTo(300, 2);
    expect(cur.y).toBeCloseTo(200, 2);
    expect(cur.pressed).toBe(true);
    expect(cur.clickAge).toBeCloseTo(0.05, 4);
  });

  it('auto-choreographs a take manifest into a Screen-Studio-style scene', () => {
    const take: TakeManifest = {
      version: 1,
      app: 'diagrams',
      url: 'https://diagrams.bebou.app',
      width: 1280,
      height: 720,
      dpr: 2,
      fps: 60,
      duration: 6,
      keyframes: { initial: 'keyframes/initial.png' },
      clips: { drag: 'clips/drag.mp4' },
      events: [
        { t: 1.5, type: 'click', x: 640, y: 360, label: 'Toggle Sketch' },
        { t: 3.0, type: 'dragStart', x: 500, y: 300 },
        { t: 4.2, type: 'dragEnd', x: 700, y: 260, label: 'Re-route edges' },
      ],
    };

    const scene = autoChoreographTake(take);
    expect(scene.duration).toBe(6);
    expect(scene.camera && scene.camera.length).toBeGreaterThan(3);
    expect(scene.layers.some((l) => l.type === 'cursor')).toBe(true);
    expect(scene.layers.some((l) => l.type === 'callout')).toBe(true);
    expect(scene.layers.some((l) => l.type === 'media')).toBe(true);
  });
});
