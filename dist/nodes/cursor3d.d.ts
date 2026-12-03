import { Prop, type Action, type EaseSpec, type Vec3 } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export interface Cursor3DOptions extends Node3DOptions {
    color?: string;
    outlineColor?: string;
    rippleColor?: string;
}
export interface CursorMoveOptions {
    offsetX?: number;
    offsetY?: number;
    zOffset?: number;
    duration?: number;
    ease?: EaseSpec;
    delay?: number;
}
export interface CursorClickOptions {
    offsetX?: number;
    offsetY?: number;
    zOffset?: number;
    duration?: number;
    pressDuration?: number;
    releaseDuration?: number;
    rippleDuration?: number;
    targetDipScale?: number;
    delay?: number;
}
/**
 * 3D macOS-style vector cursor that glides with minimum-jerk trajectories onto tilted/nested
 * 3D surfaces and triggers tactile press scale-dips + expanding click ripple rings.
 */
export declare class Cursor3D extends Node3D {
    readonly type = "cursor3d";
    readonly rippleProgress: Prop<number>;
    readonly pressed: Prop<number>;
    color: string;
    outlineColor: string;
    rippleColor: string;
    constructor(opts?: Cursor3DOptions);
    /**
     * Moves the cursor smoothly (default `ease: 'minimumJerk'`) to a 3D world point or `Node3D`.
     * When targeting a `Node3D`, transforms `(offsetX, offsetY, zOffset)` through `target.getWorldMatrix(arrivalTime)`.
     */
    moveTo(target: Vec3 | Node3D, opts?: CursorMoveOptions): Action;
    /**
     * Optionally glides to `target`, then performs a tactile press (`pressed` 0->1->0,
     * cursor scale 1->0.86->1, `target.scale` 1->`targetDipScale`->1) + expanding click ripple.
     */
    click(target?: Node3D, opts?: CursorClickOptions): Action;
    getProps(): Prop<any>[];
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=cursor3d.d.ts.map