import {
  compileAudioTimeline,
  isSceneAudioEnabled,
  mergeAudioConfig,
} from './audioTimeline.js';
import { renderAudioWasm } from './audioWasm.js';
import { renderAudioWebGPU } from './audioWebgpu.js';
import { clamp } from './math.js';
import { resolveSceneTimeRange } from './timeline.js';
import type {
  AudioEnginePreference,
  AudioShaderConfig,
  MotionScene,
  ShaderConfig,
} from './types.js';

export interface AudioRenderOptions {
  audio?: boolean | AudioShaderConfig;
  shader?: ShaderConfig;
  engine?: AudioEnginePreference;
  /** When true, emits pure zeroed silence unless audio is explicitly enabled in scene or options. */
  onlyWhenEnabled?: boolean;
  /** Optional start time in seconds to slice audio output from. */
  from?: number;
  /** Optional end time in seconds to slice audio output to. */
  to?: number;
}

export interface AudioRenderResult {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  durationSec: number;
  backend: 'webgpu' | 'wasm';
  renderMs: number;
  eventCount: number;
  bedCount: number;
  peak: number;
  rms: number;
  enabled: boolean;
}

function isExplicitlyDisabled(
  scene: MotionScene,
  options: AudioRenderOptions
): boolean {
  if (options.audio === false) return true;
  if (typeof options.audio === 'object' && options.audio !== null) {
    if (options.audio.enabled === false) return true;
    return false;
  }
  if (options.audio === true) return false;
  if (scene.audio?.enabled === false) return true;
  if (options.onlyWhenEnabled) {
    return !isSceneAudioEnabled(scene, options.audio);
  }
  return false;
}

function computeAudioStats(left: Float32Array, right: Float32Array): { peak: number; rms: number } {
  const n = Math.min(left.length, right.length);
  if (n === 0) return { peak: 0, rms: 0 };
  let peak = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    let l = left[i];
    let r = right[i];
    if (!Number.isFinite(l)) {
      l = 0;
      left[i] = 0;
    }
    if (!Number.isFinite(r)) {
      r = 0;
      right[i] = 0;
    }
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
    sumSq += l * l + r * r;
  }
  const rms = Math.sqrt(sumSq / (2 * n));
  return { peak, rms };
}

/**
 * Synthesizes 100% procedural zero-asset stereo foley SFX for a MotionScene via
 * WebGPU WGSL Compute Shader (primary GPU engine) or compiled Rust WebAssembly DSP.
 */
export async function renderSceneAudio(
  scene: MotionScene,
  options: AudioRenderOptions = {}
): Promise<AudioRenderResult> {
  const range = resolveSceneTimeRange(scene.duration, options.from, options.to);
  const cfg = mergeAudioConfig(scene, options.audio);
  const sampleRate = cfg.sampleRate;
  const fullDurationSec = Math.max(0.05, scene.duration);
  const fullTotalSamples = Math.max(1, Math.round(fullDurationSec * sampleRate));
  const startSample = clamp(
    Math.round(range.fromSec * sampleRate),
    0,
    Math.max(0, fullTotalSamples - 1)
  );
  const endSample = clamp(
    Math.round(range.toSec * sampleRate),
    startSample + 1,
    fullTotalSamples
  );
  const sampleCount = endSample - startSample;
  const engine = options.engine ?? 'auto';

  if (isExplicitlyDisabled(scene, options)) {
    return {
      left: new Float32Array(sampleCount),
      right: new Float32Array(sampleCount),
      sampleRate,
      durationSec: range.durationSec,
      backend: engine === 'webgpu' ? 'webgpu' : 'wasm',
      renderMs: 0,
      eventCount: 0,
      bedCount: 0,
      peak: 0,
      rms: 0,
      enabled: false,
    };
  }

  const t0 = performance.now();
  const compiled = compileAudioTimeline(scene, {
    audio: options.audio,
    shader: options.shader,
  });

  const slice = { startSample, sampleCount };
  let backend: 'webgpu' | 'wasm' = 'wasm';
  let pcm: { left: Float32Array; right: Float32Array } | null = null;

  if (engine === 'webgpu' || engine === 'auto') {
    pcm = await renderAudioWebGPU(compiled, slice);
    if (pcm) {
      backend = 'webgpu';
    } else if (engine === 'webgpu') {
      throw new Error('WebGPU compute audio engine is unavailable in this environment.');
    }
  }

  if (!pcm) {
    pcm = await renderAudioWasm(compiled, slice);
    backend = 'wasm';
  }

  if (startSample > 0 || endSample < fullTotalSamples) {
    const cutFadeSamples = Math.min(
      Math.round(compiled.sampleRate * 0.01),
      Math.floor(sampleCount * 0.25)
    );
    if (startSample > 0 && cutFadeSamples > 0) {
      pcm.left[0] = 0;
      pcm.right[0] = 0;
      for (let k = 1; k < cutFadeSamples; k++) {
        const f = 0.5 - 0.5 * Math.cos((Math.PI * k) / cutFadeSamples);
        pcm.left[k] *= f;
        pcm.right[k] *= f;
      }
    }
    if (endSample < fullTotalSamples && cutFadeSamples > 0) {
      const last = sampleCount - 1;
      pcm.left[last] = 0;
      pcm.right[last] = 0;
      for (let rem = 1; rem < cutFadeSamples; rem++) {
        const idx = last - rem;
        const f = 0.5 - 0.5 * Math.cos((Math.PI * rem) / cutFadeSamples);
        pcm.left[idx] *= f;
        pcm.right[idx] *= f;
      }
    }
  }

  const eventCount = range.isSliced
    ? compiled.discreteEvents.filter(
        (ev) => ev.startSec < range.toSec && ev.startSec + ev.durationSec > range.fromSec
      ).length
    : compiled.eventCount;
  const bedCount = range.isSliced
    ? compiled.bedSpecs.filter(
        (bed) => bed.fromSec < range.toSec && bed.toSec > range.fromSec
      ).length
    : compiled.bedCount;

  const renderMs = Math.max(0.1, Math.round((performance.now() - t0) * 10) / 10);
  const { peak, rms } = computeAudioStats(pcm.left, pcm.right);

  return {
    left: pcm.left,
    right: pcm.right,
    sampleRate: compiled.sampleRate,
    durationSec: range.durationSec,
    backend,
    renderMs,
    eventCount,
    bedCount,
    peak,
    rms,
    enabled: true,
  };
}

/**
 * Lightweight Web Audio API playback controller for Motion Studio live preview,
 * keeping procedural GPU/WASM SFX locked to timeline play, pause, scrub, and loop.
 */
export class MotionAudioPlayer {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private buffer: AudioBuffer | null = null;
  private lastResult: AudioRenderResult | null = null;
  private volume = 1.0;
  private playing = false;
  private startCtxTime = 0;
  private startOffsetSec = 0;
  private prepareSeq = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.volume;
      this.gainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  async prepare(
    scene: MotionScene,
    opts: AudioRenderOptions = {}
  ): Promise<AudioRenderResult> {
    const seq = ++this.prepareSeq;
    const wasPlaying = this.playing;
    const currentOffset = this.getCurrentOffset();

    const result = await renderSceneAudio(scene, opts);
    if (seq !== this.prepareSeq) {
      return result;
    }

    const ctx = this.ensureContext();
    if (ctx) {
      const buf = ctx.createBuffer(2, result.left.length, result.sampleRate);
      buf.copyToChannel(new Float32Array(result.left), 0);
      buf.copyToChannel(new Float32Array(result.right), 1);
      this.buffer = buf;
    }
    this.lastResult = result;

    if (wasPlaying) {
      this.startBuffer(currentOffset);
    }
    return result;
  }

  getMetrics(): AudioRenderResult | null {
    return this.lastResult;
  }

  getCurrentOffset(): number {
    if (!this.buffer || !this.ctx || !this.playing) return this.startOffsetSec;
    const dur = Math.max(0.05, this.buffer.duration);
    const elapsed = Math.max(0, this.ctx.currentTime - this.startCtxTime);
    return (this.startOffsetSec + elapsed) % dur;
  }

  private stopSource(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch {
        // already stopped
      }
      try {
        this.sourceNode.disconnect();
      } catch {
        // already disconnected
      }
      this.sourceNode = null;
    }
  }

  private startBuffer(offsetSec: number): void {
    this.stopSource();
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode || !this.buffer) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const dur = Math.max(0.05, this.buffer.duration);
    const normOffset = ((offsetSec % dur) + dur) % dur;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = dur;
    src.connect(this.gainNode);
    src.start(0, normOffset);
    this.sourceNode = src;
    this.startCtxTime = ctx.currentTime;
    this.startOffsetSec = normOffset;
  }

  /** Synchronously creates and resumes AudioContext inside a user click gesture (Safari/Chrome autoplay safe). */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  play(offsetSec = this.startOffsetSec): void {
    this.unlock();
    this.playing = true;
    this.startOffsetSec = Math.max(0, offsetSec);
    if (this.buffer) {
      this.startBuffer(this.startOffsetSec);
    }
  }

  pause(): void {
    if (this.playing) {
      this.startOffsetSec = this.getCurrentOffset();
    }
    this.playing = false;
    this.stopSource();
  }

  seek(offsetSec: number): void {
    this.startOffsetSec = Math.max(0, offsetSec);
    if (this.playing && this.buffer) {
      this.startBuffer(this.startOffsetSec);
    }
  }

  syncToTime(visualTimeSec: number, maxDriftSec = 0.09): void {
    if (!this.playing || !this.buffer) return;
    const dur = Math.max(0.05, this.buffer.duration);
    const audioT = this.getCurrentOffset();
    const rawDiff = Math.abs(audioT - (visualTimeSec % dur));
    const wrapDiff = Math.min(rawDiff, dur - rawDiff);
    if (wrapDiff > maxDriftSec) {
      this.startBuffer(visualTimeSec);
    }
  }

  setVolume(v: number): void {
    this.volume = clamp(v, 0, 1.5);
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.015);
    }
  }

  dispose(): void {
    this.prepareSeq++;
    this.playing = false;
    this.stopSource();
    this.buffer = null;
    this.lastResult = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.gainNode = null;
    }
  }
}
