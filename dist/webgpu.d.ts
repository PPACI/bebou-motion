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
import type { BokehShape, ColorGrade, HalationTint, MotionScene, PixelPalette, ShaderConfig, ShaderPreset } from './types.js';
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
}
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
export interface WebGpuOverlayHooks {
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
    private fgBlitPipeline;
    private sampler;
    private emptyHudView;
    private uniformBuffer;
    private uniformData;
    private srcTexture;
    private srcView;
    private fgTexture;
    private fgBindGroup;
    private fgWidth;
    private fgHeight;
    private hudTexture;
    private hudView;
    private boundHudView;
    private bindGroup;
    private texWidth;
    private texHeight;
    private hudWidth;
    private hudHeight;
    private outWidth;
    private outHeight;
    private format;
    readonly canvas: HTMLCanvasElement;
    private constructor();
    getDevice(): any;
    static create(canvas: HTMLCanvasElement): Promise<WebGPUPostProcessor | null>;
    private ensureBuffers;
    render(sourceCanvas: HTMLCanvasElement, uniforms: OpticalUniforms, targetWidth?: number, targetHeight?: number, hudCanvas?: HTMLCanvasElement | null, overlay?: WebGpuOverlayHooks): void;
    dispose(): void;
}
//# sourceMappingURL=webgpu.d.ts.map