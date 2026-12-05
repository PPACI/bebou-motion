import { Prop } from '../reactive.js';
import type { SoundtrackHandle } from '../soundtrack.js';
import { Node3D, type Node3DOptions, type Stage } from '../stage.js';
export interface AudioOrbBands {
    rms: number;
    bass: number;
    mid: number;
    high: number;
}
export interface AudioOrb3DOptions extends Node3DOptions {
    /** Base visual sphere radius in local node pixels (default 150) */
    radius?: number;
    /** Vibrant electric color palette for ribbons, Fresnel rim, and pearls */
    palette?: string[];
    /** Number of 3D spherical-harmonic meridian ribbons (default 28; range 8..64) */
    ribbons?: number;
    /** Number of orbiting 3D audio pearls (default 48; range 0..160) */
    pearls?: number;
    /** Audio band reactivity multiplier (default 1.0) */
    reactivity?: number;
    /** Initial energy multiplier prop value (default 1.0) */
    energy?: number;
    /** Initial orbital rotation speed in rad/s (default 0.45) */
    spinSpeed?: number;
    /** Optional explicit soundtrack handle; falls back to the parent Stage soundtrack */
    soundtrack?: SoundtrackHandle | null;
}
export declare const DEFAULT_AUDIO_ORB_PALETTE: readonly string[];
/**
 * Analytical 3D audio-reactive luminous ribbon & orbital pearl sphere.
 *
 * Renders pure HiDPI 3D spherical-harmonic meridian ribbons, a hollow glowing cavity,
 * a Fresnel optical rim, and depth-sorted bokeh pearls driven by real 1D audio FFT bands
 * (`rms`, `bass`, `mid`, `high`) with zero low-resolution bitmap shortcuts.
 */
export declare class AudioOrb3D extends Node3D {
    readonly type = "audioOrb3d";
    readonly energy: Prop<number>;
    readonly spinSpeed: Prop<number>;
    radius: number;
    palette: string[];
    ribbons: number;
    pearls: number;
    reactivity: number;
    private soundtrack;
    constructor(opts?: AudioOrb3DOptions);
    getProps(): Prop<any>[];
    /** Explicitly attaches (or detaches) a soundtrack handle for audio-reactive animation. */
    setSoundtrack(handle: SoundtrackHandle | null): void;
    /** Convenience helper to bind this orb to a specific Stage's current soundtrack. */
    bindSoundtrack(stage: Stage): this;
    private findStageSoundtrack;
    /**
     * Samples normalized `[0..1]` 1D audio bands (`rms`, `bass`, `mid`, `high`) at time `t`.
     * Uses the attached or parent-Stage `SoundtrackHandle` when loaded, falling back to a
     * deterministic musical pulse so the orb is immediately alive out of the box.
     */
    sampleBands(t: number): AudioOrbBands;
    /** Live animated every frame at 60-120 Hz. */
    getDirtyHash(_t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, width: number, height: number, t: number): void;
}
//# sourceMappingURL=audioOrb3d.d.ts.map