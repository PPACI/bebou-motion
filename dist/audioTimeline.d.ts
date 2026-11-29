import type { AudioShaderConfig, AudioShaderPreset, MotionScene, ShaderConfig } from './types.js';
export declare const AUDIO_HEADER_FLOATS = 20;
export declare const AUDIO_CTRL_FLOATS = 16;
export declare const AUDIO_EVENT_FLOATS = 8;
export declare const AUDIO_BED_FLOATS = 8;
export declare const AUDIO_CONTROL_RATE_HZ = 100;
export declare const AUDIO_BIN_SECONDS = 0.25;
export declare const AUDIO_HALO_SECONDS = 0.125;
export declare const AUDIO_EVENT_KIND: {
    readonly clickDown: 0;
    readonly clickUp: 1;
    readonly dragTick: 2;
    readonly keyChar: 3;
    readonly keySpace: 4;
    readonly keyReturn: 5;
    readonly keycapPress: 6;
    readonly slashWhoosh: 7;
    readonly drawTick: 8;
    readonly flashImpact: 9;
    readonly pixelHudBlip: 10;
    readonly focusServo: 11;
    readonly keyUp: 12;
    readonly shaderCue: 13;
};
export declare const AUDIO_BED_KIND: {
    readonly fire: 0;
    readonly smoke: 1;
    readonly embers: 2;
    readonly spores: 3;
    readonly aura: 4;
    readonly rain: 5;
    readonly snow: 6;
    readonly torch: 7;
    readonly beam: 8;
    readonly shadow: 9;
};
export interface AudioProfile {
    styleId: number;
    warmth: number;
    bitcrush: number;
    lowpassHz: number;
    crtHum: number;
    filmFlutter: number;
    roomAir: number;
    reverb: number;
    subAir: number;
    highSpark: number;
    tiltShiftBand: number;
    stereoWidth: number;
}
export declare const ALL_AUDIO_SHADER_PRESETS: AudioShaderPreset[];
export declare function parseAudioShaderPresetSpec(spec: string): AudioShaderConfig;
export declare function isSceneAudioEnabled(scene: MotionScene, audioOption?: boolean | AudioShaderConfig): boolean;
export declare function mergeAudioConfig(scene: MotionScene, override?: boolean | AudioShaderConfig): Required<Omit<AudioShaderConfig, 'presets'>> & {
    presets: AudioShaderPreset[];
};
/**
 * Resolves the active Audio Shader DSP profile at timestamp `tSec`,
 * automatically tracking visual `[shader]` and `[[shaderCues]]` (including fade crossfades)
 * when preset is `'auto'`, or combining explicit `[audio]` presets.
 */
export declare function resolveSceneAudioAtTime(scene: MotionScene, tSec: number, audioOverride?: boolean | AudioShaderConfig, shaderOverride?: ShaderConfig): AudioProfile;
export interface DiscreteAudioEvent {
    startSec: number;
    durationSec: number;
    kind: number;
    gain: number;
    pan: number;
    pitch: number;
    brightness: number;
    seed: number;
}
export interface AudioBedSpec {
    fromSec: number;
    toSec: number;
    kind: number;
    intensity: number;
    pan: number;
    rate: number;
    brightness: number;
    seed: number;
}
export interface CompiledAudioScene {
    sampleRate: number;
    durationSec: number;
    totalSamples: number;
    controlCount: number;
    eventCount: number;
    bedCount: number;
    binCount: number;
    binSamples: number;
    header: Float32Array;
    controls: Float32Array;
    events: Float32Array;
    beds: Float32Array;
    binMeta: Uint32Array;
    binIndices: Uint32Array;
    discreteEvents: DiscreteAudioEvent[];
    bedSpecs: AudioBedSpec[];
}
/**
 * Compiles any MotionScene into flat, 16-byte-aligned TypedArrays ready for both
 * WebGPU WGSL Compute Shader and Rust WebAssembly DSP backends.
 */
export declare function compileAudioTimeline(scene: MotionScene, options?: {
    audio?: boolean | AudioShaderConfig;
    shader?: ShaderConfig;
}): CompiledAudioScene;
//# sourceMappingURL=audioTimeline.d.ts.map