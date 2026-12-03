export interface SoundtrackPcmInput {
    left: Float32Array;
    right?: Float32Array;
    sampleRate: number;
}
export type SoundtrackSource = string | URL | Blob | ArrayBuffer | Uint8Array | AudioBuffer | SoundtrackPcmInput;
export interface SoundtrackOptions {
    /** Linear gain multiplier (0..2, default 1.0) */
    volume?: number;
    /** Offset in seconds into source audio corresponding to timeline t = 0 (>= 0, default 0) */
    trimFrom?: number;
    /** 1D FFT envelope analysis rate in Hz (default 120; 60 or 120 recommended) */
    analysisRate?: number;
    /** Alias for analysisRate */
    analysisFps?: number;
    /** Radix-2 FFT window size (default 1024; power of 2 in [256, 4096]) */
    fftSize?: number;
}
export interface AudioBandEnvelopes {
    readonly sampleRate: number;
    readonly durationSec: number;
    readonly rms: Float32Array;
    readonly bass: Float32Array;
    readonly mid: Float32Array;
    readonly high: Float32Array;
}
export interface SoundtrackBands {
    rms: number;
    bass: number;
    mid: number;
    high: number;
}
export interface SoundtrackSlice {
    left: Float32Array;
    right: Float32Array;
    sampleRate: number;
    durationSec: number;
}
export interface AudioBandReader {
    rms(t: number): number;
    bass(t: number): number;
    mid(t: number): number;
    high(t: number): number;
    bands(t: number): SoundtrackBands;
    bandsAt(t: number): SoundtrackBands;
}
export interface SoundtrackHandle extends AudioBandReader {
    readonly source: SoundtrackSource;
    readonly options: SoundtrackOptions;
    readonly loaded: boolean;
    readonly track: Soundtrack | null;
    readonly ready: Promise<Soundtrack>;
}
/**
 * Computes deterministic Parseval-consistent 1D FFT band envelopes (`rms`, `bass`, `mid`, `high`)
 * at `analysisRate` Hz (default 120 Hz). Pure function of PCM samples.
 */
export declare function analyzeAudioBands(left: Float32Array, right: Float32Array, sampleRate: number, options?: {
    trimFrom?: number;
    analysisRate?: number;
    fftSize?: number;
}): AudioBandEnvelopes;
/**
 * Extracts a sample-accurate stereo PCM slice for `[fromSec, toSec]` (scene timeline seconds),
 * honoring `trimFrom`, `volume`, and 10 ms raised-cosine cut-boundary de-clicks.
 */
export declare function sliceSoundtrackPcm(track: Pick<Soundtrack, 'left' | 'right' | 'sampleRate' | 'volume' | 'trimFrom'>, fromSec: number, toSec: number): SoundtrackSlice;
/**
 * External audio soundtrack with deterministic 1D FFT band envelopes (`rms`, `bass`, `mid`, `high`)
 * and sample-accurate `[from, to]` PCM slicing for WebCodecs/Mediabunny AAC muxing.
 */
export declare class Soundtrack implements AudioBandReader {
    readonly left: Float32Array;
    readonly right: Float32Array;
    readonly sampleRate: number;
    readonly sourceDurationSec: number;
    readonly durationSec: number;
    readonly volume: number;
    readonly trimFrom: number;
    readonly envelopes: AudioBandEnvelopes;
    constructor(pcm: SoundtrackPcmInput, opts?: SoundtrackOptions);
    private sample;
    rms(tSec: number): number;
    bass(tSec: number): number;
    mid(tSec: number): number;
    high(tSec: number): number;
    bands(tSec: number): SoundtrackBands;
    bandsAt(tSec: number): SoundtrackBands;
    slicePcm(fromSec?: number, toSec?: number): SoundtrackSlice;
}
export declare function createSoundtrackFromPcm(left: Float32Array, right: Float32Array | null, sampleRate: number, opts?: SoundtrackOptions): Soundtrack;
/**
 * Loads & decodes an external `.mp3` / `.wav` / `.aac` / `.ogg` soundtrack (or wraps raw PCM / AudioBuffer).
 */
export declare function loadSoundtrack(source: SoundtrackSource, opts?: SoundtrackOptions): Promise<Soundtrack>;
export declare const decodeSoundtrack: typeof loadSoundtrack;
/** Creates a synchronous handle for `stage.soundtrack(...)` that resolves asynchronously if needed. */
export declare function createSoundtrackHandle(source: SoundtrackSource, options?: SoundtrackOptions): SoundtrackHandle;
//# sourceMappingURL=soundtrack.d.ts.map