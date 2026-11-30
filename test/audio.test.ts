import { describe, expect, it } from 'vitest';
import {
  AUDIO_EVENT_KIND,
  compileAudioTimeline,
  encodeWavPcm16,
  exportSceneAudioToWav,
  getBuiltInDemos,
  isSceneAudioEnabled,
  parseAudioShaderPresetSpec,
  parseSceneSource,
  renderSceneAudio,
  resolveSceneAudioAtTime,
  stringifySceneToml,
  type MotionScene,
} from '../src/index.js';

function sliceRms(buf: Float32Array, sampleRate: number, startSec: number, endSec: number): number {
  const i0 = Math.max(0, Math.floor(startSec * sampleRate));
  const i1 = Math.min(buf.length, Math.ceil(endSec * sampleRate));
  if (i1 <= i0) return 0;
  let sum = 0;
  for (let i = i0; i < i1; i++) {
    sum += buf[i] * buf[i];
  }
  return Math.sqrt(sum / (i1 - i0));
}

describe('Procedural Audio Shader Engine (GPU/WASM DSP)', () => {
  it('round-trips [audio] config through TOML and JSON and respects disabled defaults', async () => {
    const toml = `
id = "audio-toml-test"
title = "Audio TOML Test"
width = 1280
height = 720
fps = 60
duration = 2.0
background = "#F5F5F7"

[shader]
preset = "cinema"

[audio]
enabled = true
presets = ["hd2d", "crt16"]
masterGain = 0.8
shaderGain = 0.9
clickGain = 1.1
keyboardGain = 0.95
particleGain = 0.85
motionGain = 1.0
warmth = 0.32
bitcrush = 0.25
lowpassHz = 12400
reverb = 0.45
stereoWidth = 1.15
sampleRate = 48000

[[layers]]
id = "cur"
type = "cursor"
waypoints = [
  { t = 0.1, x = 200, y = 200 },
  { t = 0.8, x = 900, y = 400, click = true },
]
`;
    const parsed = parseSceneSource(toml, 'toml');
    expect(isSceneAudioEnabled(parsed)).toBe(true);
    expect(parsed.audio?.presets).toEqual(['hd2d', 'crt16']);
    expect(parsed.audio?.warmth).toBe(0.32);
    expect(parsed.audio?.lowpassHz).toBe(12400);

    const reparsed = parseSceneSource(stringifySceneToml(parsed), 'auto');
    expect(reparsed.audio).toEqual(parsed.audio);

    // Off by default when [audio] omitted
    const silentDefault: MotionScene = { ...parsed, audio: undefined };
    expect(isSceneAudioEnabled(silentDefault)).toBe(false);
    expect(isSceneAudioEnabled(silentDefault, true)).toBe(true);
    expect(isSceneAudioEnabled(parsed, false)).toBe(false);

    // Explicitly disabled audio produces exact silence
    const offRes = await renderSceneAudio(
      { ...parsed, audio: { enabled: false } },
      { engine: 'wasm' }
    );
    expect(offRes.enabled).toBe(false);
    expect(offRes.peak).toBe(0);
    expect(offRes.rms).toBe(0);

    const optOffRes = await renderSceneAudio(parsed, { audio: false, engine: 'wasm' });
    expect(optOffRes.enabled).toBe(false);
    expect(optOffRes.peak).toBe(0);

    const onlyWhenEnabledOff = await renderSceneAudio(silentDefault, {
      onlyWhenEnabled: true,
      engine: 'wasm',
    });
    expect(onlyWhenEnabledOff.enabled).toBe(false);
    expect(onlyWhenEnabledOff.peak).toBe(0);
  });

  it('auto-couples Audio Shaders to [shader], [[shaderCues]], and preset stacking', () => {
    expect(parseAudioShaderPresetSpec('hd2d+crt16')).toEqual({
      preset: 'hd2d',
      presets: ['hd2d', 'crt16'],
    });

    const flagship = getBuiltInDemos()[0];
    const aClean = resolveSceneAudioAtTime(flagship, 2.0);
    expect(aClean.bitcrush).toBe(0);
    expect(aClean.crtHum).toBe(0);
    expect(aClean.lowpassHz).toBeGreaterThanOrEqual(18000);

    const aTilt = resolveSceneAudioAtTime(flagship, 21.5);
    expect(aTilt.tiltShiftBand).toBeGreaterThan(0.7);

    const aEditorial = resolveSceneAudioAtTime(flagship, 27.0);
    expect(aEditorial.filmFlutter).toBeGreaterThan(0.4);
    expect(aEditorial.warmth).toBeGreaterThan(0.35);

    const aHd2d = resolveSceneAudioAtTime(flagship, 32.0);
    expect(aHd2d.reverb).toBeGreaterThan(0.4);
    expect(aHd2d.tiltShiftBand).toBeGreaterThan(0.3);

    const aCrt = resolveSceneAudioAtTime(flagship, 37.5);
    expect(aCrt.crtHum).toBeGreaterThan(0.4);
    expect(aCrt.bitcrush).toBeGreaterThan(0.35);
    expect(aCrt.lowpassHz).toBeLessThan(11000);

    const aStacked = resolveSceneAudioAtTime(flagship, 41.0);
    expect(aStacked.reverb).toBeGreaterThan(0.4);
    expect(aStacked.crtHum).toBeGreaterThan(0.4);
    expect(aStacked.bitcrush).toBeGreaterThan(0.35);
  });

  it('extracts clicks, keys, slashes, flashes, pixel UI blips, and nested group/stack events', () => {
    const flagship = getBuiltInDemos()[0];
    const compiled = compileAudioTimeline(flagship, { audio: true });

    const kinds = new Set(compiled.discreteEvents.map((e) => e.kind));
    expect(kinds.has(AUDIO_EVENT_KIND.clickDown)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.clickUp)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.keyChar)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.keySpace)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.keyReturn)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.slashWhoosh)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.flashImpact)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.pixelHudBlip)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.drawTick)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.keyUp)).toBe(true);
    expect(kinds.has(AUDIO_EVENT_KIND.shaderCue)).toBe(true);
    expect(compiled.bedCount).toBeGreaterThanOrEqual(18);

    // Nested group + stack extraction
    const nestedScene: MotionScene = {
      id: 'nested',
      title: 'Nested',
      width: 1280,
      height: 720,
      fps: 60,
      duration: 3.0,
      background: '#F5F5F7',
      layers: [
        {
          id: 'g1',
          type: 'group',
          x: 100,
          y: 100,
          children: [
            {
              id: 's1',
              type: 'stack',
              direction: 'row',
              gap: 20,
              staggerDelay: 0.25,
              children: [
                {
                  id: 'kc1',
                  type: 'keycap',
                  keys: ['⌘', 'K'],
                  pressed: [
                    { t: 0.2, value: 0 },
                    { t: 0.3, value: 1 },
                    { t: 0.5, value: 0 },
                  ],
                },
                {
                  id: 'p1',
                  type: 'particles',
                  preset: 'aura',
                  from: 0,
                  to: 2.0,
                  count: 32,
                },
              ],
            },
          ],
        },
      ],
    };
    const nestedCompiled = compileAudioTimeline(nestedScene, { audio: true });
    expect(nestedCompiled.discreteEvents.some((e) => e.kind === AUDIO_EVENT_KIND.keycapPress)).toBe(true);
    expect(nestedCompiled.bedCount).toBe(1);
  });

  it('synthesizes 73s 48 kHz stereo audio via Rust WASM with valid RMS, peak limits, zero NaNs, and clean WAV output', async () => {
    const flagship = getBuiltInDemos()[0];
    const res = await renderSceneAudio(flagship, { audio: true, engine: 'wasm' });

    expect(res.enabled).toBe(true);
    expect(res.backend).toBe('wasm');
    expect(res.sampleRate).toBe(48000);
    expect(res.durationSec).toBe(73.0);
    expect(res.left.length).toBe(3_504_000);
    expect(res.right.length).toBe(3_504_000);
    expect(res.peak).toBeGreaterThan(0.08);
    expect(res.peak).toBeLessThanOrEqual(0.98);
    expect(res.rms).toBeGreaterThan(0.004);

    // Every sample must be finite and within soft-limiter range
    for (let i = 0; i < res.left.length; i += 37) {
      expect(Number.isFinite(res.left[i])).toBe(true);
      expect(Number.isFinite(res.right[i])).toBe(true);
      expect(Math.abs(res.left[i])).toBeLessThanOrEqual(0.98);
      expect(Math.abs(res.right[i])).toBeLessThanOrEqual(0.98);
    }

    // Edge de-click fade (sample 0 must be 0, trailing edge smoothly attenuated)
    expect(Math.abs(res.left[0])).toBe(0);
    expect(Math.abs(res.right[0])).toBe(0);
    expect(Math.abs(res.left[res.left.length - 1])).toBeLessThan(0.001);

    // Distinct energy across key acts: Act 1 typing, Act 2 click, Act 4 fire, Act 5 slash, Act 7 Audio Stem typing/click
    expect(sliceRms(res.left, res.sampleRate, 0.75, 4.6)).toBeGreaterThan(0.004);
    expect(sliceRms(res.left, res.sampleRate, 15.48, 15.68)).toBeGreaterThan(0.005);
    expect(sliceRms(res.left, res.sampleRate, 30.0, 35.0)).toBeGreaterThan(0.006);
    expect(sliceRms(res.left, res.sampleRate, 39.25, 40.0)).toBeGreaterThan(0.01);
    expect(sliceRms(res.left, res.sampleRate, 54.4, 58.6)).toBeGreaterThan(0.004);
    expect(sliceRms(res.left, res.sampleRate, 61.8, 62.05)).toBeGreaterThan(0.005);

    // WAV encoding verification
    const wav = encodeWavPcm16(res.left, res.right, res.sampleRate);
    expect(wav.bytes).toBe(44 + 3_504_000 * 4);
    const view = new DataView(wav.buffer);
    const magic = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    );
    const wave = String.fromCharCode(
      view.getUint8(8),
      view.getUint8(9),
      view.getUint8(10),
      view.getUint8(11)
    );
    expect(magic).toBe('RIFF');
    expect(wave).toBe('WAVE');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(16);

    // exportSceneAudioToWav wrapper on short scene
    const codeDemo = getBuiltInDemos().find((d) => d.id === 'code-to-motion')!;
    const exported = await exportSceneAudioToWav(codeDemo, {
      audio: { enabled: true, preset: 'editorial' },
      audioEngine: 'wasm',
    });
    expect(exported.metrics.backend).toBe('wasm');
    expect(exported.metrics.rms).toBeGreaterThan(0.002);
    expect(exported.buffer.byteLength).toBe(exported.metrics.bytes);
  }, 15_000);

  it('slices audio sample-accurately with cut-boundary de-clicks, interior bit-identity, and multi-chunk WASM seams', async () => {
    const flagship = getBuiltInDemos()[0];
    const full = await renderSceneAudio(flagship, { audio: true, engine: 'wasm' });
    const cutFade = Math.round(full.sampleRate * 0.01);

    // Explicit [0, duration] must remain bit-identical to unsliced render
    const explicitFull = await renderSceneAudio(flagship, {
      audio: true,
      engine: 'wasm',
      from: 0,
      to: flagship.duration,
    });
    expect(explicitFull.durationSec).toBe(flagship.duration);
    expect(explicitFull.left.length).toBe(full.left.length);
    expect(explicitFull.eventCount).toBe(full.eventCount);
    expect(explicitFull.bedCount).toBe(full.bedCount);
    let maxFullDiff = 0;
    for (let i = 0; i < full.left.length; i++) {
      maxFullDiff = Math.max(
        maxFullDiff,
        Math.abs(explicitFull.left[i] - full.left[i]),
        Math.abs(explicitFull.right[i] - full.right[i])
      );
    }
    expect(maxFullDiff).toBe(0);

    // Multi-act interior slice [30.0, 36.0] (6s = 288,000 samples)
    const multiAct = await renderSceneAudio(flagship, {
      audio: true,
      engine: 'wasm',
      from: 30.0,
      to: 36.0,
    });
    expect(multiAct.durationSec).toBe(6.0);
    expect(multiAct.left.length).toBe(288_000);
    expect(multiAct.right.length).toBe(288_000);
    expect(multiAct.left[0]).toBe(0);
    expect(multiAct.right[0]).toBe(0);
    expect(multiAct.left[multiAct.left.length - 1]).toBe(0);
    expect(multiAct.right[multiAct.right.length - 1]).toBe(0);
    expect(multiAct.eventCount).toBeGreaterThan(0);
    expect(multiAct.eventCount).toBeLessThan(full.eventCount);
    expect(multiAct.bedCount).toBeGreaterThan(0);
    expect(multiAct.bedCount).toBeLessThan(full.bedCount);

    const start30 = Math.round(30.0 * full.sampleRate);
    let maxInteriorDiff = 0;
    for (let k = cutFade; k < multiAct.left.length - cutFade; k++) {
      maxInteriorDiff = Math.max(
        maxInteriorDiff,
        Math.abs(multiAct.left[k] - full.left[start30 + k]),
        Math.abs(multiAct.right[k] - full.right[start30 + k])
      );
    }
    expect(maxInteriorDiff).toBe(0);

    // Multi-chunk WASM seam test (> 65536 samples: 2.5s = 120,000 samples starting at 29.5s)
    const seamSlice = await renderSceneAudio(flagship, {
      audio: true,
      engine: 'wasm',
      from: 29.5,
      to: 32.0,
    });
    expect(seamSlice.durationSec).toBe(2.5);
    expect(seamSlice.left.length).toBe(120_000);
    expect(seamSlice.left[0]).toBe(0);
    expect(seamSlice.left[seamSlice.left.length - 1]).toBe(0);
    const start295 = Math.round(29.5 * full.sampleRate);
    let maxSeamDiff = 0;
    for (let k = cutFade; k < seamSlice.left.length - cutFade; k++) {
      maxSeamDiff = Math.max(
        maxSeamDiff,
        Math.abs(seamSlice.left[k] - full.left[start295 + k]),
        Math.abs(seamSlice.right[k] - full.right[start295 + k])
      );
    }
    expect(maxSeamDiff).toBe(0);

    // Prefix slice [0, 3.0]: no redundant fade-in at start; cut fade-out at end
    const prefix = await renderSceneAudio(flagship, {
      audio: true,
      engine: 'wasm',
      from: 0,
      to: 3.0,
    });
    expect(prefix.left.length).toBe(144_000);
    expect(prefix.left[prefix.left.length - 1]).toBe(0);
    let maxPrefixDiff = 0;
    for (let k = 0; k < prefix.left.length - cutFade; k++) {
      maxPrefixDiff = Math.max(
        maxPrefixDiff,
        Math.abs(prefix.left[k] - full.left[k]),
        Math.abs(prefix.right[k] - full.right[k])
      );
    }
    expect(maxPrefixDiff).toBe(0);

    // Suffix slice [70.0, 73.0]: cut fade-in at start; no redundant fade-out at end
    const suffix = await renderSceneAudio(flagship, {
      audio: true,
      engine: 'wasm',
      from: 70.0,
      to: 73.0,
    });
    expect(suffix.left.length).toBe(144_000);
    expect(suffix.left[0]).toBe(0);
    const start70 = Math.round(70.0 * full.sampleRate);
    let maxSuffixDiff = 0;
    for (let k = cutFade; k < suffix.left.length; k++) {
      maxSuffixDiff = Math.max(
        maxSuffixDiff,
        Math.abs(suffix.left[k] - full.left[start70 + k]),
        Math.abs(suffix.right[k] - full.right[start70 + k])
      );
    }
    expect(maxSuffixDiff).toBe(0);

    // exportSceneAudioToWav slicing (5s slice => 44 + 240,000 * 4 = 960,044 bytes)
    const wavSlice = await exportSceneAudioToWav(flagship, {
      audio: true,
      audioEngine: 'wasm',
      from: 29,
      to: 34,
    });
    expect(wavSlice.metrics.durationSec).toBe(5);
    expect(wavSlice.metrics.frames).toBe(240_000);
    expect(wavSlice.metrics.bytes).toBe(44 + 240_000 * 4);
    expect(wavSlice.buffer.byteLength).toBe(960_044);

    // Explicitly disabled slice returns silent sliced buffer of exact duration
    const disabledSlice = await renderSceneAudio(flagship, {
      audio: false,
      engine: 'wasm',
      from: 2,
      to: 5,
    });
    expect(disabledSlice.enabled).toBe(false);
    expect(disabledSlice.durationSec).toBe(3);
    expect(disabledSlice.left.length).toBe(144_000);
    expect(disabledSlice.peak).toBe(0);
  }, 20_000);
});
