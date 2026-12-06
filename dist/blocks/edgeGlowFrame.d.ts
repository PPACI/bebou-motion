import { Prop, type Action, type TweenOptions } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export interface EdgeGlowFrameOptions extends Node3DOptions {
    /** Chromatic glow palette stops rotated smoothly around the viewport border */
    palette?: string[];
    /** Glow band thickness in world units (default `56`) */
    thickness?: number;
    /** Outer corner radius in world units (default `28`) */
    cornerRadius?: number;
    /** Chromatic rotation speed in radians/second (default `1.4`) */
    speed?: number;
    /** Reactive glow intensity `0..2` (default `1`) */
    intensity?: number;
}
/**
 * Apple Intelligence / Spatial GPU animated chromatic edge aura.
 * Renders a hollow multi-layer luminous perimeter with zero center occlusion
 * so underlying 3D scenes stay crisp and undarkened.
 */
export declare class EdgeGlowFrame extends Node3D {
    readonly type = "edgeGlowFrame";
    palette: string[];
    thickness: number;
    cornerRadius: number;
    speed: number;
    readonly intensity: Prop<number>;
    constructor(opts?: EdgeGlowFrameOptions);
    /** Smoothly illuminates the chromatic edge aura (`opacity -> 1`, `intensity -> 1`). */
    ignite(opts?: TweenOptions): Action;
    /** Smoothly fades out the edge aura (`opacity -> 0`). */
    extinguish(opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=edgeGlowFrame.d.ts.map