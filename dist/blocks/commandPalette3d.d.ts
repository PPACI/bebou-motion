import { Prop, type Action, type TweenOptions } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type CommandPaletteTheme = 'dark' | 'light';
export interface CommandPaletteItem {
    label: string;
    shortcut?: string;
    category?: string;
    accent?: string;
}
export interface CommandPalette3DOptions extends Node3DOptions {
    /** Query string typed progressively via `progress` */
    query: string;
    placeholder?: string;
    items: CommandPaletteItem[];
    /** Highlighted item index (animates smoothly via `select()`) */
    activeIndex?: number;
    /** Initial typing progress `0..1` (default `0`) */
    progress?: number;
    theme?: CommandPaletteTheme;
    accent?: string;
    radius?: number;
}
/**
 * Iconic Linear / Raycast / Cursor `⌘K` spotlight command bar in 3D space.
 * Supports progressive query typing, smoothly gliding row selection, keycap badges,
 * and Spatial Glass refraction out of the box.
 */
export declare class CommandPalette3D extends Node3D {
    readonly type = "commandPalette3d";
    query: string;
    placeholder: string;
    items: CommandPaletteItem[];
    readonly progress: Prop<number>;
    readonly activeIndex: Prop<number>;
    theme: CommandPaletteTheme;
    accent: string;
    radius: number;
    constructor(opts: CommandPalette3DOptions);
    /** Progressively types `query` from `0 -> 1`. */
    typeQuery(opts?: TweenOptions): Action;
    /** Alias for `typeQuery()` — progressively types `query` from `0 -> 1`. */
    search(opts?: TweenOptions): Action;
    /** Smoothly glides the active selection highlight to `index`. */
    select(index: number, opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
    private getVisibleChars;
    private isCaretOn;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=commandPalette3d.d.ts.map