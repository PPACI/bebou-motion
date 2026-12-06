import type { BeatGrid } from '../beats.js';
import { type Action } from '../reactive.js';
import { Node3D, type Node3DOptions, type Stage } from '../stage.js';
import { type AccentIconKind } from './utils.js';
export type KineticTheme = 'dark' | 'light';
export type KineticWordSegment = string | {
    text: string;
    color?: string;
    gradient?: string[];
    icon?: AccentIconKind;
    iconColor?: string;
};
export interface KineticWordOptions extends Node3DOptions {
    text: string;
    segments?: KineticWordSegment[];
    theme?: KineticTheme;
    color?: string;
    gradient?: string[];
    kicker?: string;
    subtext?: string;
    /** Miniature digit or word optically tucked inside giant single-character countdown numbers. */
    nested?: string;
    fontSize?: number;
    accentIcon?: AccentIconKind;
    accentColor?: string;
}
export interface KineticCue {
    text: string;
    beats: number;
    theme?: KineticTheme;
    bg?: string;
    color?: string;
    gradient?: string[];
    kicker?: string;
    subtext?: string;
    nested?: string;
    fontSize?: number;
    scale?: number;
    segments?: KineticWordSegment[];
    accentIcon?: AccentIconKind;
    accentColor?: string;
    bloomBoost?: number;
}
export interface KineticSequenceOptions {
    startBeat?: number;
    punchScale?: number;
    darkBg?: string;
    lightBg?: string;
}
/**
 * Full-impact Apple Keynote / *Don't Blink* kinetic typography node.
 * Renders razor-sharp HiDPI Canvas2D display type with tight optical tracking,
 * multi-color segments, inline analytical vector icons, and nested countdown accents.
 */
export declare class KineticWord extends Node3D {
    readonly type = "kineticWord";
    text: string;
    segments?: KineticWordSegment[];
    theme: KineticTheme;
    color?: string;
    gradient?: string[];
    kicker?: string;
    subtext?: string;
    nested?: string;
    fontSize?: number;
    accentIcon?: AccentIconKind;
    accentColor?: string;
    constructor(opts: KineticWordOptions);
    private getNormalizedSegments;
    private getEffectiveFontSize;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, _t: number): void;
}
/**
 * Orchestrates a rhythmic *Don't Blink* kinetic word sequence locked to a `BeatGrid`.
 * Performs zero-frame hard background flips, crisp opacity handoffs, micro-scale punches,
 * and cleanly hides the final word at the end of its beat span.
 */
export declare function kineticSequence(stage: Stage, beat: BeatGrid, cues: KineticCue[], opts?: KineticSequenceOptions): Action;
//# sourceMappingURL=kineticWord.d.ts.map