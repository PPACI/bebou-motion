import type { EasingName, SpringConfig } from './types.js';
export declare function clamp(v: number, min: number, max: number): number;
export declare function lerp(a: number, b: number, t: number): number;
/**
 * Analytical damped harmonic oscillator starting at x(0) = 0, v(0) = 0 -> target 1.
 * 100% deterministic at any real time `tSec` (60 Hz, 120 Hz, scrubbing backwards).
 */
export declare function solveSpring(tSec: number, cfg?: SpringConfig): number;
export declare const SPRING_PRESETS: Record<'spring' | 'springSnappy' | 'springBouncy' | 'springGentle', SpringConfig>;
/**
 * Evaluates a CSS cubic-bezier(x1, y1, x2, y2) easing curve via Newton-Raphson + bisection fallback.
 */
export declare function solveCubicBezier(u: number, x1: number, y1: number, x2: number, y2: number): number;
export declare function applyEasing(u: number, easing?: EasingName, elapsedSec?: number, springCfg?: SpringConfig, bezier?: [number, number, number, number]): number;
export declare function interpolate(input: number, inRange: [number, number], outRange: [number, number], easing?: EasingName, springCfg?: SpringConfig): number;
/**
 * Quadratic arc point for human-like cursor glide between two waypoints.
 */
export declare function quadraticArcPoint(x0: number, y0: number, x1: number, y1: number, u: number, arcFactor?: number): {
    x: number;
    y: number;
};
/** Seeded PRNG (mulberry32) for deterministic procedural textures or particles. */
export declare function mulberry32(seed: number): () => number;
/**
 * Measure total length and sample a point/tangent along a polyline at progress `p` in [0, 1].
 */
export declare function samplePolyline(points: Array<[number, number]>, progress: number): {
    x: number;
    y: number;
    angle: number;
    totalLength: number;
};
//# sourceMappingURL=math.d.ts.map