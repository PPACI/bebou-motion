import { Prop, type Action, type TweenOptions } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type CodeStreamLanguage = 'ts' | 'js' | 'wgsl' | 'toml' | 'diff' | 'plain';
export type CodeTheme = 'light' | 'dark';
export interface CodeStreamOptions extends Node3DOptions {
    code: string;
    language?: CodeStreamLanguage;
    theme?: CodeTheme;
    fontSize?: number;
    lineHeight?: number;
    padding?: number;
    lineNumbers?: boolean;
    progress?: number;
    visibleChars?: number;
    /** 1-based line numbers to keep at 100% opacity while dimming other lines to 0.35 */
    focusLines?: number[];
    showCursor?: boolean;
    radius?: number;
}
export type TerminalLineKind = 'cmd' | 'out' | 'ok' | 'err' | 'dim';
export type TerminalLine = string | {
    text: string;
    kind?: TerminalLineKind;
};
export interface Terminal3DOptions extends Node3DOptions {
    lines: TerminalLine[];
    prompt?: string;
    theme?: CodeTheme;
    fontSize?: number;
    lineHeight?: number;
    padding?: number;
    progress?: number;
    showCursor?: boolean;
    radius?: number;
}
interface Token {
    text: string;
    kind: 'plain' | 'keyword' | 'string' | 'comment' | 'number' | 'type' | 'diffAdd' | 'diffDel' | 'diffHunk';
}
export declare function tokenizeCodeLine(line: string, language: CodeStreamLanguage): Token[];
/**
 * Syntax-highlighted streaming code block with diff support, line focus dimming,
 * blinking caret, and GPU dirty-hash stability between cursor blink phases.
 */
export declare class CodeStream extends Node3D {
    readonly type = "codeStream";
    code: string;
    language: CodeStreamLanguage;
    theme: CodeTheme;
    fontSize: number;
    lineHeight: number;
    padding: number;
    lineNumbers: boolean;
    readonly progress: Prop<number>;
    readonly visibleChars: Prop<number>;
    focusLines?: number[];
    showCursor: boolean;
    radius: number;
    constructor(opts: CodeStreamOptions);
    /** Animates `progress` from `0` to `1` to type out the code block. */
    stream(opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
    getVisibleCharCount(t: number): number;
    private isCursorVisibleAt;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
/**
 * Streaming 3D terminal block with typed prompt/output/ok/err/dim lines,
 * reactive `progress`, and GPU dirty-hash caching.
 */
export declare class Terminal3D extends Node3D {
    readonly type = "terminal3d";
    lines: TerminalLine[];
    prompt: string;
    theme: CodeTheme;
    fontSize: number;
    lineHeight: number;
    padding: number;
    readonly progress: Prop<number>;
    showCursor: boolean;
    radius: number;
    constructor(opts: Terminal3DOptions);
    /** Animates `progress` from `0` to `1` to stream terminal lines. */
    run(opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
    private normalizedLines;
    private getTotalChars;
    private isCursorVisibleAt;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
export {};
//# sourceMappingURL=codeStream.d.ts.map