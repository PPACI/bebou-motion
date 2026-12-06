import { createAllAction, createAtAction } from './reactive.js';
/**
 * Deterministic musical beat grid for frame-exact BPM choreography,
 * hard-cut sequencing, and analytical beat-pulse envelopes.
 */
export class BeatGrid {
    bpm;
    offset;
    beatsPerBar;
    secPerBeat;
    secPerBar;
    constructor(bpm, opts = {}) {
        if (!Number.isFinite(bpm) || bpm <= 0) {
            throw new RangeError(`BeatGrid requires a positive finite BPM (received ${String(bpm)}).`);
        }
        const offset = opts.offset ?? 0;
        if (!Number.isFinite(offset)) {
            throw new RangeError(`BeatGrid offset must be a finite number (received ${String(offset)}).`);
        }
        const beatsPerBar = opts.beatsPerBar ?? 4;
        if (!Number.isFinite(beatsPerBar) || beatsPerBar <= 0) {
            throw new RangeError(`BeatGrid beatsPerBar must be a positive finite number (received ${String(beatsPerBar)}).`);
        }
        this.bpm = bpm;
        this.offset = offset;
        this.beatsPerBar = beatsPerBar;
        this.secPerBeat = 60 / bpm;
        this.secPerBar = this.secPerBeat * beatsPerBar;
    }
    /** Converts a beat index (supports fractional beats such as `2.5`) into seconds. */
    at(beat) {
        return this.offset + beat * this.secPerBeat;
    }
    /** Converts a beat span into a non-negative duration in seconds. */
    dur(beats) {
        return Math.max(0, beats) * this.secPerBeat;
    }
    /** Converts a 0-based musical bar index and optional sub-beat offset into seconds. */
    bar(barIndex, subBeat = 0) {
        return this.at(barIndex * this.beatsPerBar + subBeat);
    }
    /** Returns start, end, and duration in seconds for `[startBeat, endBeat]`. */
    range(startBeat, endBeat) {
        const start = this.at(startBeat);
        const end = this.at(endBeat);
        return {
            start,
            end,
            duration: Math.max(0, end - start),
        };
    }
    /** Schedules one or more actions at exact beat `beat`. */
    on(beat, ...actions) {
        return createAtAction(this.at(beat), actions);
    }
    /**
     * Schedules a sequence of actions or action factories spaced evenly by `stepBeats`,
     * starting at `startBeat`.
     */
    sequence(startBeat, stepBeats, items) {
        const stepDur = this.dur(stepBeats);
        const scheduled = [];
        for (let i = 0; i < items.length; i++) {
            const beat = startBeat + i * stepBeats;
            const t = this.at(beat);
            const item = items[i];
            const action = typeof item === 'function' ? item(t, stepDur, i) : item;
            scheduled.push(createAtAction(t, [action]));
        }
        return createAllAction(scheduled);
    }
    /**
     * Deterministic `[0..1]` exponential pulse peaking at `1.0` on every beat/subdivision.
     * Returns `0` for `t < offset`.
     */
    pulse(t, opts = {}) {
        if (!Number.isFinite(t) || t < this.offset)
            return 0;
        const decay = opts.decay ?? 6;
        const subdivisions = Math.max(1, opts.subdivisions ?? 1);
        const subDur = this.secPerBeat / subdivisions;
        const rawPhase = ((t - this.offset) / subDur) % 1;
        let phase = rawPhase < 0 ? rawPhase + 1 : rawPhase;
        // Snap near-boundary floating-point drift (e.g. 0.9999999999999996) back to exact beat 0
        if (phase > 1 - 1e-9 || phase < 1e-12) {
            phase = 0;
        }
        return Math.exp(-decay * phase);
    }
}
export function createBeatGrid(bpm, opts) {
    return new BeatGrid(bpm, opts);
}
//# sourceMappingURL=beats.js.map