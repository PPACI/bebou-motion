import { clamp } from './math.js';
import { hasVisibleFixedLayers, renderScene2D } from './renderer2d.js';
import type { CameraState, MotionScene, RenderAssets, ShaderConfig } from './types.js';
import {
  BOKEH_SHAPE_INDEX,
  COLOR_GRADE_INDEX,
  HALATION_TINT_INDEX,
  PIXEL_PALETTE_INDEX,
  parseHexRgb01,
  resolveSceneShaderAtTime,
  WebGPUPostProcessor,
} from './webgpu.js';

export interface RenderFrameOverrides {
  shutterAngle?: number;
  shader?: ShaderConfig;
  frameIndex?: number;
}

/**
 * Unified Compositor: renders the deterministic scene via Canvas 2D (with layered shadows
 * & 2x HiDPI cached HTML/CSS textures) and runs the V3 WebGPU optical pipeline
 * (3D tilt + analytical shadows + 25-tap IGN shutter blur + DoF + clarity + dither).
 */
export class MotionCompositor {
  public readonly outputCanvas: HTMLCanvasElement;
  private readonly stageCanvas: HTMLCanvasElement;
  private readonly stageCtx: CanvasRenderingContext2D;
  private hudCanvas: HTMLCanvasElement | null = null;
  private hudCtx: CanvasRenderingContext2D | null = null;
  private readonly outCtx: CanvasRenderingContext2D | null;
  private gpu: WebGPUPostProcessor | null = null;
  private pixelScale: number;
  private frameCounter = 0;

  private constructor(
    outputCanvas: HTMLCanvasElement,
    stageCanvas: HTMLCanvasElement,
    stageCtx: CanvasRenderingContext2D,
    gpu: WebGPUPostProcessor | null,
    pixelScale: number
  ) {
    this.outputCanvas = outputCanvas;
    this.stageCanvas = stageCanvas;
    this.stageCtx = stageCtx;
    this.gpu = gpu;
    this.outCtx = gpu ? null : outputCanvas.getContext('2d');
    this.pixelScale = pixelScale;
  }

  static async create(
    outputCanvas: HTMLCanvasElement,
    options: { preferWebGPU?: boolean; pixelScale?: number } = {}
  ): Promise<MotionCompositor> {
    const preferWebGPU = options.preferWebGPU ?? true;
    const pixelScale = options.pixelScale ?? 1;
    const stageCanvas = document.createElement('canvas');
    // Opaque 2D surface lets Chromium/Metal use a zero-copy GPU blit in copyExternalImageToTexture
    const stageCtx = stageCanvas.getContext('2d', { alpha: false });
    if (!stageCtx) throw new Error('Canvas 2D context unavailable');

    let gpu: WebGPUPostProcessor | null = null;
    if (preferWebGPU) {
      gpu = await WebGPUPostProcessor.create(outputCanvas);
    }
    return new MotionCompositor(outputCanvas, stageCanvas, stageCtx, gpu, pixelScale);
  }

  get usingWebGPU(): boolean {
    return this.gpu !== null;
  }

  getPixelScale(): number {
    return this.pixelScale;
  }

  setPixelScale(scale: number): void {
    this.pixelScale = clamp(scale, 0.5, 4);
  }

  renderFrame(
    scene: MotionScene,
    tSec: number,
    assets?: RenderAssets,
    shutterOrOpts?: number | RenderFrameOverrides
  ): CameraState {
    const outW = Math.max(2, Math.round((scene.width * this.pixelScale) / 2) * 2);
    const outH = Math.max(2, Math.round((scene.height * this.pixelScale) / 2) * 2);

    const opts: RenderFrameOverrides =
      typeof shutterOrOpts === 'number' ? { shutterAngle: shutterOrOpts } : shutterOrOpts ?? {};
    const shutter = opts.shutterAngle ?? scene.shutterAngle ?? 180;
    const { shader, background: activeBg } = resolveSceneShaderAtTime(scene, tSec, opts.shader);

    // In Pixel Art / HD-2D / CRT modes, virtual pixels are much coarser than 4K — cap the intermediate
    // Canvas 2D upload to 1080p (4x less upload bandwidth) while keeping the WebGPU output native 4K!
    const maxStageH = this.gpu && shader.pixelSize >= 1.5 ? 1080 : outH;
    const stageScale = Math.min(outH, maxStageH) / Math.max(1, scene.height);
    const stageW = Math.max(2, Math.round((scene.width * stageScale) / 2) * 2);
    const stageH = Math.max(2, Math.round((scene.height * stageScale) / 2) * 2);
    const effectiveStageScale = stageW / Math.max(1, scene.width);

    if (this.stageCanvas.width !== stageW || this.stageCanvas.height !== stageH) {
      this.stageCanvas.width = stageW;
      this.stageCanvas.height = stageH;
    }

    const hasHud = this.gpu !== null && hasVisibleFixedLayers(scene, tSec);
    const cam = renderScene2D(
      this.stageCtx,
      scene,
      tSec,
      assets,
      effectiveStageScale,
      this.gpu ? 'world' : 'all'
    );

    if (this.gpu) {
      let activeHudCanvas: HTMLCanvasElement | null = null;
      if (hasHud) {
        if (!this.hudCanvas) {
          this.hudCanvas = document.createElement('canvas');
          this.hudCtx = this.hudCanvas.getContext('2d');
        }
        if (this.hudCanvas && this.hudCtx) {
          if (this.hudCanvas.width !== outW || this.hudCanvas.height !== outH) {
            this.hudCanvas.width = outW;
            this.hudCanvas.height = outH;
          }
          renderScene2D(
            this.hudCtx,
            scene,
            tSec,
            assets,
            outW / Math.max(1, scene.width),
            'fixed'
          );
          activeHudCanvas = this.hudCanvas;
        }
      }
      const shutterSec = (shutter / 360) / Math.max(24, scene.fps);
      const blurX = (cam.vx * cam.zoom * shutterSec) / scene.width;
      const blurY = (cam.vy * cam.zoom * shutterSec) / scene.height;
      const blurZoom = (cam.vZoom / Math.max(0.1, cam.zoom)) * shutterSec * 1.45;
      const blurRot = ((cam.vRotate * Math.PI) / 180) * shutterSec;

      // Inertial 3D camera banking proportional to pan velocity (physical gimbal feel)
      const degToRad = Math.PI / 180;
      const inertialYawDeg = clamp((-cam.vx / Math.max(1, scene.width)) * 2.6 * shader.inertialTilt, -4.5, 4.5);
      const inertialPitchDeg = clamp((cam.vy / Math.max(1, scene.height)) * 2.2 * shader.inertialTilt, -3.5, 3.5);
      const tiltX = (cam.tiltX + inertialPitchDeg) * degToRad;
      const tiltY = (cam.tiltY + inertialYawDeg) * degToRad;

      // Subtle automatic peripheral DoF boost when camera zooms deep or when tiltShift/anamorphic is chosen
      const alwaysBand = shader.bokehShape === 'tiltShift' || shader.bokehShape === 'anamorphic';
      const zoomDofBoost = alwaysBand
        ? shader.dof
        : clamp((cam.zoom - 1.16) * 0.75, 0, 1) * shader.dof;
      const effectiveDof = Math.max(cam.dof, zoomDofBoost);

      const [bgR, bgG, bgB] = parseHexRgb01(activeBg);
      const frameIndex = opts.frameIndex ?? Math.round(tSec * scene.fps);
      this.frameCounter = frameIndex;

      this.gpu.render(this.stageCanvas, {
        blurX,
        blurY,
        blurZoom,
        blurRot,
        tiltX,
        tiltY,
        focusBlur: cam.focusBlur,
        dof: effectiveDof,
        focusX: cam.focusX,
        focusY: cam.focusY,
        chromatic: shader.chromatic,
        vignette: shader.vignette,
        clarity: shader.clarity,
        specular: shader.specular,
        frameIndex: this.frameCounter,
        aspect: scene.width / Math.max(1, scene.height),
        bgR,
        bgG,
        bgB,
        bokehShape: BOKEH_SHAPE_INDEX[shader.bokehShape] ?? 0,
        texelW: 1 / Math.max(1, outW),
        texelH: 1 / Math.max(1, outH),
        bloom: shader.bloom,
        grain: shader.grain,
        lensDistortion: shader.lensDistortion,
        scanlines: shader.scanlines,
        gradeMode: COLOR_GRADE_INDEX[shader.grade] ?? 0,
        pixelSize: shader.pixelSize,
        pixelColors: shader.pixelColors,
        pixelDither: shader.pixelDither,
        pixelPalette: PIXEL_PALETTE_INDEX[shader.pixelPalette] ?? 0,
        pixelOutline: shader.pixelOutline,
        animeInk: shader.animeInk,
        animeBands: shader.animeBands,
        animeHalation: shader.animeHalation,
        animeVibrance: shader.animeVibrance,
        godRays: shader.godRays,
        crtMask: shader.crtMask,
        shadowInk: shader.shadowInk,
        halationTint: HALATION_TINT_INDEX[shader.halationTint] ?? 0,
      }, outW, outH, activeHudCanvas);
    } else if (this.outCtx) {
      if (this.outputCanvas.width !== outW || this.outputCanvas.height !== outH) {
        this.outputCanvas.width = outW;
        this.outputCanvas.height = outH;
      }
      this.outCtx.clearRect(0, 0, outW, outH);
      this.outCtx.drawImage(this.stageCanvas, 0, 0, outW, outH);
    }

    return cam;
  }

  dispose(): void {
    this.gpu?.dispose();
    this.gpu = null;
  }
}
