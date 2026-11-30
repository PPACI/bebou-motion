import { describe, expect, it } from 'vitest';
import { getBuiltInDemos } from '../src/demos/index.js';
import { parseSceneSource, stringifySceneToml } from '../src/format.js';
import { htmlLayerCacheKey } from '../src/htmlRaster.js';
import { measurePixelBitmapText } from '../src/pixelFont.js';
import { evalCamera } from '../src/timeline.js';
import type { HtmlLayer } from '../src/types.js';
import {
  parseShaderPresetSpec,
  resolveSceneShaderAtTime,
  resolveShaderPreset,
} from '../src/webgpu.js';

describe('V2 TOML, HTML layers, preset combining, shaderCues, and flagship demos', () => {
  it('round-trips scenes between JSON and TOML cleanly (including presets & shaderCues)', () => {
    const toml = `
id = "toml-test"
title = "TOML Test"
width = 1280
height = 720
fps = 60
duration = 6.0
background = "#F5F5F7"

[shader]
presets = ["hd2d", "crt16"]
scanlines = 0.4

[[shaderCues]]
start = 0.0
preset = "hd2d"

[[shaderCues]]
start = 3.0
presets = ["manhwa", "anamorphic"]
fade = 0.5
background = "#050508"

[[layers]]
id = "box"
type = "html"
width = 400
height = 200
html = """<div style="display:flex">Hello</div>"""
`;
    const parsed = parseSceneSource(toml, 'toml');
    expect(parsed.id).toBe('toml-test');
    expect(parsed.shader?.presets).toEqual(['hd2d', 'crt16']);
    expect(parsed.shader?.scanlines).toBe(0.4);
    expect(parsed.shaderCues).toHaveLength(2);
    expect(parsed.shaderCues?.[1].presets).toEqual(['manhwa', 'anamorphic']);
    expect(parsed.layers).toHaveLength(1);
    expect(parsed.layers[0].type).toBe('html');

    const serialized = stringifySceneToml(parsed);
    const reparsed = parseSceneSource(serialized, 'auto');
    expect(reparsed.id).toBe('toml-test');
    expect(reparsed.shader?.presets).toEqual(['hd2d', 'crt16']);
    expect(reparsed.shaderCues).toHaveLength(2);
    expect(reparsed.layers).toHaveLength(1);
  });

  it('builds stable cache keys for html layers', () => {
    const layer: HtmlLayer = {
      id: 'card-1',
      type: 'html',
      width: 600,
      height: 300,
      html: '<div>Test</div>',
      css: '.a { color: red; }',
    };
    expect(htmlLayerCacheKey(layer)).toContain('__html__:card-1:600x300@2');
  });

  it('combines multiple shader presets non-destructively and resolves timeline shaderCues', () => {
    // Combining hd2d + crt16 preserves HD-2D tiltShift bokeh + godRays AND adds CRT scanlines + phosphor grille
    const combined = resolveShaderPreset({ presets: ['hd2d', 'crt16'] });
    expect(combined.presets).toEqual(['hd2d', 'crt16']);
    expect(combined.bokehShape).toBe('tiltShift');
    expect(combined.godRays).toBeGreaterThan(0.6);
    expect(combined.scanlines).toBeGreaterThan(0.6);
    expect(combined.crtMask).toBeGreaterThan(0.6);
    expect(combined.pixelSize).toBeCloseTo(2.5, 2);

    // Explicit field override wins over combined preset values
    const overridden = resolveShaderPreset({ presets: ['hd2d', 'crt16'], scanlines: 0.25 });
    expect(overridden.scanlines).toBeCloseTo(0.25, 3);

    // Combining crt16 + tiltShift upgrades bokehShape from circle -> tiltShift while keeping PVM mask
    const crtTilt = resolveShaderPreset({ presets: ['crt16', 'tiltShift'] });
    expect(crtTilt.bokehShape).toBe('tiltShift');
    expect(crtTilt.crtMask).toBeGreaterThan(0.6);
    expect(crtTilt.dof).toBeGreaterThan(0.6);

    // CLI shorthand parser supports `+` and `,`
    expect(parseShaderPresetSpec('hd2d+crt16')).toEqual({
      preset: 'hd2d',
      presets: ['hd2d', 'crt16'],
    });
    expect(parseShaderPresetSpec('manhwa,anamorphic,retro').presets).toEqual([
      'manhwa',
      'anamorphic',
      'retro',
    ]);
  });

  it('exposes all 11 built-in demos including the 73s Flagship Reel, GPU Particles, pixel bitmap font, and V8 WebGPU shaders', () => {
    const demos = getBuiltInDemos();
    expect(demos.map((d) => d.id)).toEqual([
      'motion-flagship-reel',
      'gpu-particles',
      'indie-game-trailer',
      'anime-pv-trailer',
      'webgpu-cinema',
      'command-center',
      'ai-pr-review',
      'launch-reel',
      'bento-metrics',
      'code-to-motion',
      'diagrams-showcase',
    ]);

    const flagship = demos[0];
    expect(flagship.duration).toBe(73.0);
    expect(flagship.shaderCues?.length).toBeGreaterThanOrEqual(12);

    // Verify per-act timeline shader resolution across all 7 distinct shader looks on the 60s Flagship Reel
    const act1Clean = resolveSceneShaderAtTime(flagship, 2.0);
    expect(act1Clean.shader.preset).toBe('clean');
    expect(act1Clean.shader.scanlines).toBe(0);

    const act2aClean = resolveSceneShaderAtTime(flagship, 10.0);
    expect(act2aClean.shader.preset).toBe('clean');
    expect(act2aClean.background).toBe('#F5F5F7');

    const act2bCinema = resolveSceneShaderAtTime(flagship, 15.0);
    expect(act2bCinema.shader.preset).toBe('cinema');
    expect(act2bCinema.shader.bokehShape).toBe('hex');
    expect(act2bCinema.shader.scanlines).toBe(0);

    const act3aTiltShift = resolveSceneShaderAtTime(flagship, 21.5);
    expect(act3aTiltShift.shader.preset).toBe('tiltShift');
    expect(act3aTiltShift.shader.bokehShape).toBe('tiltShift');
    expect(act3aTiltShift.shader.dof).toBeGreaterThan(0.6);

    const act3bEditorial = resolveSceneShaderAtTime(flagship, 27.0);
    expect(act3bEditorial.shader.preset).toBe('editorial');
    expect(act3bEditorial.shader.grade).toBe('warm');

    const act4Hd2d = resolveSceneShaderAtTime(flagship, 32.0);
    expect(act4Hd2d.shader.presets).toEqual(['hd2d']);
    expect(act4Hd2d.shader.godRays).toBeGreaterThan(0.6);
    expect(act4Hd2d.shader.scanlines).toBe(0);

    const act5Crt = resolveSceneShaderAtTime(flagship, 37.5);
    expect(act5Crt.shader.presets).toEqual(['crt16']);
    expect(act5Crt.shader.crtMask).toBeGreaterThan(0.8);
    expect(act5Crt.shader.scanlines).toBeGreaterThan(0.8);

    const act5Combined = resolveSceneShaderAtTime(flagship, 41.0);
    expect(act5Combined.shader.presets).toEqual(['hd2d', 'crt16']);
    expect(act5Combined.shader.godRays).toBeGreaterThan(0.6);
    expect(act5Combined.shader.crtMask).toBeGreaterThan(0.8);
    expect(act5Combined.shader.scanlines).toBeGreaterThan(0.8);

    const act6Anamorphic = resolveSceneShaderAtTime(flagship, 48.0);
    expect(act6Anamorphic.shader.preset).toBe('anamorphic');
    expect(act6Anamorphic.shader.bokehShape).toBe('anamorphic');
    expect(act6Anamorphic.shader.scanlines).toBe(0);

    // Explicit override replaces cue presets cleanly
    const forced = resolveSceneShaderAtTime(flagship, 12.0, { presets: ['cel90s', 'retro'] });
    expect(forced.shader.presets).toEqual(['cel90s', 'retro']);

    // Flagship reel round-trips through TOML cleanly (preserving fontFamily = "pixel")
    const flagshipToml = stringifySceneToml(flagship);
    expect(flagshipToml).toContain('fontFamily = "pixel"');
    const reparsedFlagship = parseSceneSource(flagshipToml, 'toml');
    expect(reparsedFlagship.duration).toBe(73.0);
    expect(reparsedFlagship.shaderCues?.length).toBe(flagship.shaderCues?.length);

    // Built-in proportional 7x7 pixel bitmap font measures deterministically
    const wShort = measurePixelBitmapText('HD-2D', 24, 1);
    const wLong = measurePixelBitmapText('HD-2D DIORAMA & GOD RAYS', 24, 1);
    expect(wShort).toBeGreaterThan(80);
    expect(wLong).toBeGreaterThan(wShort * 3);

    const gpuParticles = demos.find((d) => d.id === 'gpu-particles')!;
    expect(gpuParticles.duration).toBe(9.5);
    expect(gpuParticles.layers.some((l) => l.type === 'gpuParticles')).toBe(true);

    const game = demos.find((d) => d.id === 'indie-game-trailer')!;
    expect(game.duration).toBe(14.0);
    expect(game.shader?.preset).toBe('hd2d');

    const pv = demos.find((d) => d.id === 'anime-pv-trailer')!;
    expect(pv.duration).toBe(13.5);
    expect(pv.shader?.preset).toBe('manhwa');

    const cinema = demos.find((d) => d.id === 'webgpu-cinema')!;
    const startCam = evalCamera(cinema, 0);
    expect(startCam.tiltY).toBeLessThan(-5);
    expect(startCam.focusBlur).toBeGreaterThan(0.5);

    const settledCam = evalCamera(cinema, 2.0);
    expect(Math.abs(settledCam.tiltY)).toBeLessThan(0.5);
    expect(settledCam.focusBlur).toBeCloseTo(0, 2);
  });
});
