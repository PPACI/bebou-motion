import { type Action } from './reactive.js';
export interface BeatGridOptions {
    /** Beat 0 timestamp offset in seconds (default 0) */
    offset?: number;
    /** Number of beats per musical bar (default 4) */
    beatsPerBar?: number;
}
export interface BeatRange {
    start: number;
    end: number;
    duration: number;
}
export interface BeatPulseOptions {
    /** Exponential decay constant controlling pulse sharpness (default 6) */
    decay?: number;
    /** Beat subdivisions per beat (1 = quarter notes, 2 = eighth notes, default 1) */
    subdivisions?: number;
}
export type BeatSequenceItem = Action | ((t: number, dur: number, index: number) => Action);
/**
 * Deterministic musical beat grid for frame-exact BPM choreography,
 * hard-cut sequencing, and analytical beat-pulse envelopes.
 */
export declare class BeatGrid {
    readonly bpm: number;
    readonly offset: number;
    readonly beatsPerBar: number;
    readonly secPerBeat: number;
    readonly secPerBar: number;
    constructor(bpm: number, opts?: BeatGridOptions);
    /** Converts a beat index (supports fractional beats such as `2.5`) into seconds. */
    at(beat: number): number;
    /** Converts a beat span into a non-negative duration in seconds. */
    dur(beats: number): number;
    /** Converts a 0-based musical bar index and optional sub-beat offset into seconds. */
    bar(barIndex: number, subBeat?: number): number;
    /** Returns start, end, and duration in seconds for `[startBeat, endBeat]`. */
    range(startBeat: number, endBeat: number): BeatRange;
    /** Schedules one or more actions at exact beat `beat`. */
    on(beat: number, ...actions: Action[]): Action;
    /**
     * Schedules a sequence of actions or action factories spaced evenly by `stepBeats`,
     * starting at `startBeat`.
     */
    sequence(startBeat: number, stepBeats: number, items: BeatSequenceItem[]): Action;
    /**
     * Deterministic `[0..1]` exponential pulse peaking at `1.0` on every beat/subdivision.
     * Returns `0` for `t < offset`.
     */
    pulse(t: number, opts?: BeatPulseOptions): number;
}
export declare function createBeatGrid(bpm: number, opts?: BeatGridOptions): BeatGrid;
//# sourceMappingURL=beats.d.ts.map