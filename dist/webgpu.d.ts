/**
 * V7 WebGPU Optical, Game-GPU & Anime-Film Pipeline for bebou-motion.
 *
 * Pure single-pass WGSL shader supporting:
 *  - True 3D perspective stage ray-plane homography + 2-tier analytical floor shadows + glass rim
 *  - 25-tap IGN-jittered shutter motion blur + velocity-coupled chromatic dispersion
 *  - 4 optical bokeh kernels: circle, 6-blade hex, 2:1 anamorphic oval, horizontal tilt-shift band
 *  - Game-GPU styles:
 *      · `hd2d`       — Crisp hi-bit pixels + tilt-shift miniature diorama bokeh + volumetric god rays + HDR bloom
 *      · `crt16`      — 16-bit color grid + Sony PVM RGB phosphor aperture grille + 240p scanlines + barrel curve
 *      · `gothic16`   — Dark baroque 16-bit pixels + crushed obsidian shadows + crimson/gold ember bloom + light shafts
 *      · `indiePixel` — Crisp modern hi-bit pixel art + jewel-tone vibrance + magic particle bloom
 *      · `pixel16`, `pico8`, `gameboy` — Classic retro hardware palettes + 4x4 Bayer dithering
 *  - Anime & Stylized Game styles:
 *      · `cel90s`     — 1995 35mm Eastman cel film transfer: red/amber film-base halation + 35mm grain + cel ink
 *      · `manhwa`     — Modern Korean webtoon action: crushed ink blacks + electric cyan/violet aura + speed chroma
 *      · `olympus`    — Graphic-novel painterly roguelike: heavy pitch-black ink shadow crush + molten vermilion rim
 *      · `anime`, `animeNoir` — Modern cel-shading + Sobel ink + Shinkai warm halation
 *
 * Strictly uses `textureSampleLevel(..., 0.0)` everywhere for WGSL uniformity compliance.
 */
import type { BokehShape, ColorGrade, HalationTint, MotionScene, PixelPalette, ShaderConfig, ShaderPreset, ToneMapMode } from './types.js';
export interface OpticalUniforms {
    blurX: number;
    blurY: number;
    blurZoom: number;
    blurRot: number;
    tiltX: number;
    tiltY: number;
    focusBlur: number;
    dof: number;
    focusX: number;
    focusY: number;
    chromatic: number;
    vignette: number;
    clarity: number;
    specular: number;
    frameIndex: number;
    aspect: number;
    bgR: number;
    bgG: number;
    bgB: number;
    bokehShape: number;
    texelW: number;
    texelH: number;
    bloom: number;
    grain: number;
    lensDistortion: number;
    scanlines: number;
    gradeMode: number;
    pixelSize: number;
    pixelColors: number;
    pixelDither: number;
    pixelPalette: number;
    pixelOutline: number;
    animeInk: number;
    animeBands: number;
    animeHalation: number;
    animeVibrance: number;
    godRays: number;
    crtMask: number;
    shadowInk: number;
    halationTint: number;
    hdr?: number;
    toneMap?: number;
    bloomThreshold?: number;
    bloomRadius?: number;
}
export declare const TONE_MAP_INDEX: Record<ToneMapMode, number>;
export declare const BOKEH_SHAPE_INDEX: Record<BokehShape, number>;
export declare const COLOR_GRADE_INDEX: Record<ColorGrade, number>;
export declare const PIXEL_PALETTE_INDEX: Record<PixelPalette, number>;
export declare const HALATION_TINT_INDEX: Record<HalationTint, number>;
export type ResolvedShaderConfig = Required<Omit<ShaderConfig, 'presets'>> & {
    presets: ShaderPreset[];
};
export declare const ALL_SHADER_PRESETS: ShaderPreset[];
/**
 * Parses a CLI or shorthand shader spec like `"hd2d"`, `"hd2d+crt16"`, or `"hd2d,tiltShift,retro"`.
 */
export declare function parseShaderPresetSpec(spec: string): ShaderConfig;
export declare function resolveShaderPreset(cfg?: ShaderConfig): ResolvedShaderConfig;
/**
 * Resolves the active WebGPU shader and backdrop for a scene at timestamp `tSec`,
 * honoring `shaderCues` (with optional smooth `fade` crossfades) and explicit runtime overrides.
 */
export declare function resolveSceneShaderAtTime(scene: MotionScene, tSec: number, override?: ShaderConfig): {
    shader: ResolvedShaderConfig;
    background: string;
    cueLabel?: string;
};
export declare function parseHexRgb01(hex: string): [number, number, number];
export declare function srgbChannelToLinear(c: number): number;
export declare function linearChannelToSrgb(c: number): number;
/**
 * Luminance-weighted perceptual alpha mapping for sRGB-authored transparent overlays
 * composited onto a linear `rgba16float` HDR stage. Preserves exact identity for a=0, a=1,
 * frosted white-on-dark (`rgba(255,255,255,0.085)` -> sRGB ~22), and dark-on-light scrims.
 */
export declare function perceptualLinearAlpha(rSrgb: number, gSrgb: number, bSrgb: number, a: number): number;
/**
 * Pure reference implementation of the WGSL midtone-preserving AgX / ACES highlight rolloff.
 * Guarantees exact preservation of all SDR colors & pure white `#FFFFFF` (`max(r,g,b) <= 1.0`)
 * while smoothly desaturating `> 1.0` linear HDR peaks along the AgX or ACES chromaticity path.
 */
export declare function applyMidtonePreservingToneMap(r: number, g: number, b: number, mode?: ToneMapMode): [number, number, number];
export type StageTextureFormat = 'rgba16float' | 'rgba8unorm';
export interface WebGpuStageContext {
    encoder: any;
    srcView: any;
    srcW: number;
    srcH: number;
    stageFormat: StageTextureFormat;
    hdrLinear: boolean;
    blitOverlaySlot: (slotIdx: number, emissive?: number, clearFirst?: boolean, clearRgb?: [number, number, number]) => void;
    clearStage: (r: number, g: number, b: number) => void;
}
export interface WebGpuOverlayHooks {
    /** Optional full ordered stage encoder replacing default sourceCanvas upload + overlay hooks */
    encodeStage?: (ctx: WebGpuStageContext) => void;
    /** Optional GPU backdrop shader pass (e.g. analytical lighting) drawn into `srcTexture` instead of uploading `sourceCanvas` */
    encodeBackdrop?: (encoder: any, srcTextureView: any, srcW: number, srcH: number) => void;
    /** Optional transparent world canvas alpha-composited over `encodeBackdrop` before GPU particles */
    backdropOverlayCanvas?: HTMLCanvasElement | null;
    /** Encode GPU compute/render passes directly onto `srcTexture` before foreground blit & OPTICAL_WGSL */
    encodeBeforeOptical?: (encoder: any, srcTextureView: any, srcW: number, srcH: number) => void;
    /** Optional transparent foreground world canvas alpha-composited onto `srcTexture` after GPU overlays */
    fgCanvas?: HTMLCanvasElement | null;
}
/**
 * Returns the shared WebGPU GPUDevice if WebGPU is available in the current environment.
 */
export declare function getSharedWebGPUDevice(): Promise<any | null>;
export declare class WebGPUPostProcessor {
    private device;
    private context;
    private pipeline;
    private opaqueStageBlitPipeline;
    private alphaStageBlitPipeline;
    private bloomPrefilterPipeline;
    private bloomDownPipeline;
    private bloomUpPipeline;
    private sampler;
    private emptyHudView;
    private emptyBloomView;
    private uniformBuffer;
    private uniformData;
    private srcTexture;
    private srcView;
    private stageUploadSlot;
    private overlaySlots;
    private bloomMips;
    private bloomUniformBuffers;
    private bloomDownBindGroups;
    private bloomUpBindGroups;
    private bloomW;
    private bloomH;
    private bloomLevels;
    private hudTexture;
    private hudView;
    private boundHudView;
    private boundBloomView;
    private bindGroup;
    private texWidth;
    private texHeight;
    private hudWidth;
    private hudHeight;
    private outWidth;
    private outHeight;
    private format;
    private stageFormat;
    readonly canvas: HTMLCanvasElement;
    private constructor();
    getDevice(): any;
    getStageFormat(): StageTextureFormat;
    static create(canvas: HTMLCanvasElement): Promise<WebGPUPostProcessor | null>;
    private ensureOverlaySlot;
    /**
     * Uploads a Canvas 2D overlay surface to a pooled RGBA8 staging texture slot for ordered
     * linear-HDR compositing inside `encodeStage`.
     */
    uploadOverlayCanvas(slotIdx: number, canvas: HTMLCanvasElement, premultiplied?: boolean): void;
    private destroyBloomPyramid;
    private ensureBloomPyramid;
    private encodeDualKawaseBloom;
    private ensureBuffers;
    render(sourceCanvas: HTMLCanvasElement, uniforms: OpticalUniforms, targetWidth?: number, targetHeight?: number, hudCanvas?: HTMLCanvasElement | null, overlay?: WebGpuOverlayHooks): void;
    dispose(): void;
}
//# sourceMappingURL=webgpu.d.ts.map