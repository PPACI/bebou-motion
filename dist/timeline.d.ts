import type { Animatable, CameraState, CursorWaypoint, Keyframe, MotionScene } from './types.js';
export declare function evalAnimatable(prop: Animatable<number> | undefined, t: number, fallback?: number): number;
/**
 * Evaluates camera pose, 3D perspective tilt, optical DoF, and instantaneous velocity
 * used by the WebGPU optical post-processing pipeline.
 */
export declare function evalCamera(scene: MotionScene, t: number): CameraState;
export interface EvaluatedCursor {
    x: number;
    y: number;
    vx: number;
    vy: number;
    pressed: boolean;
    dragging: boolean;
    /** Seconds elapsed since the most recent click, or null if none recently */
    clickAge: number | null;
    clickX: number;
    clickY: number;
}
export declare function evalCursor(waypoints: CursorWaypoint[], t: number): EvaluatedCursor;
/**
 * Helper to create concise 2-keyframe spring transitions for agents/scripts.
 */
export declare function springTo(fromT: number, fromVal: number, toVal: number, opts?: {
    duration?: number;
    easing?: Keyframe['easing'];
    spring?: Keyframe['spring'];
}): Keyframe<number>[];
export interface SceneTimeRange {
    fromSec: number;
    toSec: number;
    durationSec: number;
    isSliced: boolean;
}
/**
 * Validates, clamps, and normalizes an optional `[from, to]` seconds slice against `duration`.
 */
export declare function resolveSceneTimeRange(duration: number, from?: number, to?: number): SceneTimeRange;
//# sourceMappingURL=timeline.d.ts.map