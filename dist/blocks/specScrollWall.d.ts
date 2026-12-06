import { Prop, type Action, type EaseSpec } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type SpecScrollTheme = 'dark' | 'light';
export interface SpecScrollWallOptions extends Node3DOptions {
    lines: string[];
    theme?: SpecScrollTheme;
    /** Optional 0-based line index highlighted in `accent` */
    highlightIndex?: number;
    accent?: string;
    fontSize?: number;
    lineHeight?: number;
    progress?: number;
}
export interface SpecScrollOptions {
    duration?: number;
    ease?: EaseSpec;
    fadeOut?: boolean;
    delay?: number;
}
/**
 * Iconic fast-scrolling spec wall from Apple *Don't Blink*.
 * Streams optically centered SF Pro display lines bottom-to-top with a smooth
 * `destination-in` top/bottom vignette alpha mask.
 */
export declare class SpecScrollWall extends Node3D {
    readonly type = "specScrollWall";
    lines: string[];
    theme: SpecScrollTheme;
    highlightIndex?: number;
    accent: string;
    fontSize: number;
    lineHeight: number;
    readonly progress: Prop<number>;
    constructor(opts: SpecScrollWallOptions);
    /** Reveals the wall, scrolls `progress` from `0 -> 1`, and optionally snaps `opacity` to `0` at end. */
    scroll(opts?: SpecScrollOptions): Action;
    getProps(): Prop<any>[];
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=specScrollWall.d.ts.map