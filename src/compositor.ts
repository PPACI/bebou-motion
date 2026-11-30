import { GpuParticlesEngine } from './gpuParticlesEngine.js';
import { clamp } from './math.js';
import { hasVisibleFixedLayers, renderScene2D } from './renderer2d.js';
import type {
  CameraState,
  GpuParticlesLayer,
  MotionScene,
  RenderAssets,
  RenderFrameOverrides,
} from './types.js';
import {
  BOKEH_SHAPE_INDEX,
  COLOR_GRADE_INDEX,
  HALATION_TINT_INDEX,
  PIXEL_PALETTE_INDEX,
  parseHexRgb01,
  resolveSceneShaderAtTime,
  WebGPUPostProcessor,
  type WebGpuOverlayHooks,
} from './webgpu.js';

export type { RenderFrameOverrides } from './types.js';

function isLayerActiveAt(from: number | undefined, to: number | undefined, t: number): boolean {
  const f = from ?? 0;
  const e = to ?? Number.POSITIVE_INFINITY;
  return t >= f && t <= e;
}

/**
 * Unified Compositor: renders the deterministic scene via Canvas 2D (with layered shadows
 * & 2x HiDPI cached HTML/CSS textures), executes physical WebGPU compute particle layers
 * directly onto the GPU stage texture with zero CPU readback, and runs the V7 WebGPU optical
 * pipeline (3D tilt + analytical shadows + 25-tap IGN shutter blur + DoF + clarity + dither).
 */
export class MotionCompositor {
  public readonly outputCanvas: HTMLCanvasElement;
  private readonly stageCanvas: HTMLCanvasElement;
  private readonly stageCtx: CanvasRenderingContext2D;
  private fgCanvas: HTMLCanvasElement | null = null;
  private fgCtx: CanvasRenderingContext2D | null = null;
  private hudCanvas: HTMLCanvasElement | null = null;
  private hudCtx: CanvasRenderingContext2D | null = null;
  private readonly outCtx: CanvasRenderingContext2D | null;
  private gpu: WebGPUPostProcessor | null = null;
  private gpuParticles: GpuParticlesEngine | null = null;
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
    const tClamped = clamp(tSec, 0, scene.duration);
    const outW = Math.max(2, Math.round((scene.width * this.pixelScale) / 2) * 2);
    const outH = Math.max(2, Math.round((scene.height * this.pixelScale) / 2) * 2);

    const opts: RenderFrameOverrides =
      typeof shutterOrOpts === 'number' ? { shutterAngle: shutterOrOpts } : shutterOrOpts ?? {};
    const shutter = opts.shutterAngle ?? scene.shutterAngle ?? 180;
    const deterministic = opts.deterministic === true;
    const { shader, background: activeBg } = resolveSceneShaderAtTime(scene, tClamped, opts.shader);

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

    // Partition world layers around visible `gpuParticles` layers when WebGPU is active
    const visibleGpuParticles: GpuParticlesLayer[] = [];
    let firstGpuIdx = -1;
    let hasTrailingWorld2D = false;

    if (this.gpu) {
      for (let i = 0; i < scene.layers.length; i++) {
        const layer = scene.layers[i];
        if (!isLayerActiveAt(layer.from, layer.to, tClamped)) continue;
        if (layer.type === 'gpuParticles') {
          visibleGpuParticles.push(layer);
          if (firstGpuIdx < 0) firstGpuIdx = i;
        } else if (firstGpuIdx >= 0 && !layer.fixed) {
          hasTrailingWorld2D = true;
        }
      }
    }

    const hasHud = this.gpu !== null && hasVisibleFixedLayers(scene, tClamped);
    const cam = renderScene2D(
      this.stageCtx,
      scene,
      tClamped,
      assets,
      effectiveStageScale,
      this.gpu ? 'world' : 'all',
      this.gpu
        ? {
            layerRange: firstGpuIdx >= 0 ? [0, firstGpuIdx] : undefined,
            skipGpuParticles: true,
          }
        : undefined
    );

    if (this.gpu) {
      let activeFgCanvas: HTMLCanvasElement | null = null;
      if (hasTrailingWorld2D && firstGpuIdx >= 0) {
        if (!this.fgCanvas) {
          this.fgCanvas = document.createElement('canvas');
          this.fgCtx = this.fgCanvas.getContext('2d');
        }
        if (this.fgCanvas && this.fgCtx) {
          if (this.fgCanvas.width !== stageW || this.fgCanvas.height !== stageH) {
            this.fgCanvas.width = stageW;
            this.fgCanvas.height = stageH;
          }
          renderScene2D(
            this.fgCtx,
            scene,
            tClamped,
            assets,
            effectiveStageScale,
            'world',
            {
              layerRange: [firstGpuIdx + 1, scene.layers.length],
              clearTransparent: true,
              skipGpuParticles: true,
            }
          );
          activeFgCanvas = this.fgCanvas;
        }
      }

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
            tClamped,
            assets,
            outW / Math.max(1, scene.width),
            'fixed',
            { skipGpuParticles: true }
          );
          activeHudCanvas = this.hudCanvas;
        }
      }

      let gpuOverlay: WebGpuOverlayHooks | undefined;
      if (visibleGpuParticles.length > 0) {
        if (!this.gpuParticles) {
          this.gpuParticles = new GpuParticlesEngine(this.gpu.getDevice());
        }
        const particleEngine = this.gpuParticles;
        const activePointer = deterministic ? null : opts.pointer ?? null;
        gpuOverlay = {
          fgCanvas: activeFgCanvas,
          encodeBeforeOptical: (encoder, srcTextureView, srcW, srcH) => {
            for (const gpLayer of visibleGpuParticles) {
              particleEngine.encodeLayer(encoder, {
                scene,
                layer: gpLayer,
                tSec: tClamped,
                cam,
                srcTextureView,
                srcW,
                srcH,
                assets,
                pointer: activePointer,
                deterministic,
              });
            }
          },
        };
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
      const frameIndex = opts.frameIndex ?? Math.round(tClamped * scene.fps);
      this.frameCounter = frameIndex;

      this.gpu.render(
        this.stageCanvas,
        {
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
        },
        outW,
        outH,
        activeHudCanvas,
        gpuOverlay
      );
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
    this.gpuParticles?.dispose();
    this.gpuParticles = null;
    this.gpu?.dispose();
    this.gpu = null;
  }
}
