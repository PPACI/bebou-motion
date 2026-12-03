import { Prop, type Action, type EaseSpec, type TweenOptions } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type Window3DTheme = 'light' | 'dark';
export type Window3DChrome = 'macos' | 'browser' | 'minimal';
export interface Window3DOptions extends Node3DOptions {
    title?: string;
    url?: string;
    theme?: Window3DTheme;
    chrome?: Window3DChrome;
    radius?: number;
    fill?: string;
    borderColor?: string;
    titleBarHeight?: number;
}
export interface WindowPopOutOptions {
    z?: number;
    scale?: number;
    duration?: number;
    ease?: EaseSpec;
    delay?: number;
}
/**
 * Living 3D desktop/browser window frame with reactive `title`, GPU-cached surface hashing,
 * `popOut`/`popIn` Z-elevation helpers, and automatic soft cast shadows for elevated children.
 */
export declare class Window3D extends Node3D {
    readonly type = "window3d";
    readonly title: Prop<string>;
    url: string;
    theme: Window3DTheme;
    chrome: Window3DChrome;
    radius: number;
    fill: string;
    borderColor: string;
    titleBarHeight: number;
    constructor(opts?: Window3DOptions);
    /** Elevates a child card/panel off the window surface along +Z with a subtle scale lift. */
    popOut(child: Node3D, opts?: WindowPopOutOptions): Action;
    /** Returns an elevated child back onto the window surface (`z = 0`, `scale = 1`). */
    popIn(child: Node3D, opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=window3d.d.ts.map