import type { GpuParticleBlendMode, GpuParticleColorMode, GpuParticlePointerMode, GpuParticlePreset, GpuParticleShape, GpuParticlesLayer, GpuParticleTarget, GpuParticleTargetKind, RenderAssets } from './types.js';
export declare const GPU_PARTICLE_FIXED_DT: number;
export declare const GPU_PARTICLE_TARGET_FLOATS = 8;
export declare const GPU_PARTICLE_SHAPE_INDEX: Record<GpuParticleShape, number>;
export declare const GPU_PARTICLE_COLOR_MODE_INDEX: Record<GpuParticleColorMode, number>;
export declare const GPU_PARTICLE_POINTER_MODE_INDEX: Record<GpuParticlePointerMode, number>;
export declare const GPU_PARTICLE_TARGET_KIND_INDEX: Record<GpuParticleTargetKind, number>;
export interface GpuParticlePresetDefaults {
    count: number;
    shape: GpuParticleShape;
    shardRatio: number;
    shardShapes: GpuParticleShape[];
    blend: GpuParticleBlendMode;
    curlStrength: number;
    curlScale: number;
    vortex: number;
    repellerRadius: number;
    repellerStrength: number;
    gravity: number;
    drag: number;
    size: number;
    shardSize: number;
    stretch: number;
    shardStroke: number;
    exposure: number;
    springStiffness: number;
    springDamping: number;
    turbulence: number;
    burstImpulse: number;
    palette: string[];
    shardPalette: string[];
}
export declare const GPU_PARTICLE_PRESETS: Record<GpuParticlePreset, GpuParticlePresetDefaults>;
export interface ResolvedGpuParticlesConfig {
    preset: GpuParticlePreset;
    width: number;
    height: number;
    count: number;
    shape: GpuParticleShape;
    shardRatio: number;
    shardShapes: GpuParticleShape[];
    size: number;
    shardSize: number;
    stretch: number;
    shardStroke: number;
    palette: string[];
    shardPalette: string[];
    colorMode: GpuParticleColorMode;
    blend: GpuParticleBlendMode;
    exposure: number;
    curlStrength: number;
    curlScale: number;
    vortex: number;
    repellerRadius: number;
    repellerStrength: number;
    gravity: number;
    drag: number;
    springStiffness: number;
    springDamping: number;
    turbulence: number;
    burstImpulse: number;
    seed: number;
    interactive: {
        enabled: boolean;
        mode: GpuParticlePointerMode;
        radius: number;
        strength: number;
        dragBoost: number;
    };
    targets: GpuParticleTarget[];
}
export declare function resolveGpuParticlesConfig(layer: GpuParticlesLayer, sceneWidth?: number, sceneHeight?: number): ResolvedGpuParticlesConfig;
/** Deterministic stateless Wang/PCG uint32 hash matching the WGSL compute shader. */
export declare function hashU32(x: number): number;
export declare function hash01(seed: number, index: number): number;
export declare function fnv1aHash(str: string): string;
export declare function targetSpringStrengthScale(kind: GpuParticleTargetKind): number;
export interface TargetStepEvaluation {
    activeIdx: number;
    prevIdx: number;
    currTarget: GpuParticleTarget | null;
    prevTarget: GpuParticleTarget | null;
    targetBlend: number;
    springEnvelope: number;
    springStrengthScale: number;
    burstKind: 0 | 1 | 2;
    burstImpulse: number;
    burstCx: number;
    burstCy: number;
    palette: string[];
    shardPalette: string[];
    colorMode: GpuParticleColorMode;
    targetCx: number;
    targetCy: number;
    activeInnerRadius: number;
    activeOuterRadius: number;
}
/**
 * Evaluates active/previous target slots, spring ramp/hold envelope, one-shot transition impulse,
 * and active palette/colorMode at an exact integer simulation step (`step >= 0`).
 */
export declare function evaluateGpuParticleTargetsAtStep(config: ResolvedGpuParticlesConfig, layerFrom: number, step: number): TargetStepEvaluation;
export interface ImportanceSampleOptions {
    seed: number;
    targetX: number;
    targetY: number;
    targetW: number;
    targetH: number;
    edgeWeight: number;
    baseWeight: number;
    sampleThreshold: number;
    keepBackground: boolean;
    stripBackground: boolean;
    filterDarkShadow?: boolean;
    sortCoherent?: boolean;
}
/**
 * Pure deterministic 3x3 Sobel edge-boosted stratified CDF importance sampler.
 * Operates directly on RGBA pixel data (usable in both browser and headless Node unit tests).
 * Returns `null` if zero pixels pass threshold so caller can safely fall back without NaNs.
 */
export declare function sampleImageDataImportance(rgba: Uint8ClampedArray, width: number, height: number, count: number, options: ImportanceSampleOptions): Float32Array | null;
/**
 * Generates deterministic geometric formations (`field`, `vortex`, `ring`, `figure8`).
 * Always produces finite coordinates (zero NaN/Infinity).
 */
export declare function sampleGeometricTarget(kind: 'field' | 'vortex' | 'ring' | 'figure8', count: number, config: ResolvedGpuParticlesConfig, target?: GpuParticleTarget | null): Float32Array;
export interface SampledTargetResult {
    key: string;
    data: Float32Array;
    count: number;
    kind: GpuParticleTargetKind;
    hasSource: boolean;
}
export declare function clearGpuParticleSamplerCache(): void;
/**
 * Deterministic target point & color sampler with LRU caching and safe fallback.
 */
export declare function sampleGpuParticleTarget(layerId: string, target: GpuParticleTarget | null, config: ResolvedGpuParticlesConfig, assets?: RenderAssets, countOverride?: number): SampledTargetResult;
//# sourceMappingURL=gpuParticlesSampler.d.ts.map