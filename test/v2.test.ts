import { describe, expect, it } from 'vitest';
import { getBuiltInDemos } from '../src/demos/index.js';
import { parseSceneSource, stringifySceneToml } from '../src/format.js';
import { htmlLayerCacheKey } from '../src/htmlRaster.js';
import { evalCamera } from '../src/timeline.js';
import type { HtmlLayer } from '../src/types.js';
import { resolveShaderPreset } from '../src/webgpu.js';

describe('V2 TOML, HTML layers, and complex demos', () => {
  it('round-trips scenes between JSON and TOML cleanly', () => {
    const toml = `
id = "toml-test"
title = "TOML Test"
width = 1280
height = 720
fps = 60
duration = 4.0
background = "#F5F5F7"

[shader]
preset = "pixel16"
pixelSize = 5
pixelPalette = "pico8"
scanlines = 0.4

[[layers]]
id = "box"
type = "html"
width = 400
height = 200
html = """<div style="display:flex">Hello</div>"""
`;
    const parsed = parseSceneSource(toml, 'toml');
    expect(parsed.id).toBe('toml-test');
    expect(parsed.shader?.preset).toBe('pixel16');
    expect(parsed.shader?.pixelSize).toBe(5);
    expect(parsed.shader?.pixelPalette).toBe('pico8');
    expect(parsed.shader?.scanlines).toBe(0.4);
    expect(parsed.layers).toHaveLength(1);
    expect(parsed.layers[0].type).toBe('html');

    const serialized = stringifySceneToml(parsed);
    const reparsed = parseSceneSource(serialized, 'auto');
    expect(reparsed.id).toBe('toml-test');
    expect(reparsed.shader?.preset).toBe('pixel16');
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

  it('exposes all 9 built-in demos including Game & Anime Trailers and V7 WebGPU shaders', () => {
    const demos = getBuiltInDemos();
    expect(demos.map((d) => d.id)).toEqual([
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

    const game = demos[0];
    expect(game.duration).toBe(14.0);
    expect(game.shader?.preset).toBe('hd2d');

    const pv = demos[1];
    expect(pv.duration).toBe(13.5);
    expect(pv.shader?.preset).toBe('manhwa');

    const cinema = demos[2];
    const startCam = evalCamera(cinema, 0);
    expect(startCam.tiltY).toBeLessThan(-5);
    expect(startCam.focusBlur).toBeGreaterThan(0.5);

    const settledCam = evalCamera(cinema, 2.0);
    expect(Math.abs(settledCam.tiltY)).toBeLessThan(0.5);
    expect(settledCam.focusBlur).toBeCloseTo(0, 2);

    const hd2d = resolveShaderPreset({ preset: 'hd2d' });
    expect(hd2d.bokehShape).toBe('tiltShift');
    expect(hd2d.godRays).toBeGreaterThan(0.5);
    expect(hd2d.pixelSize).toBeGreaterThan(2);

    const crt = resolveShaderPreset({ preset: 'crt16' });
    expect(crt.crtMask).toBeGreaterThan(0.5);
    expect(crt.scanlines).toBeGreaterThan(0.5);

    const goth = resolveShaderPreset({ preset: 'gothic16' });
    expect(goth.shadowInk).toBeGreaterThan(0.4);
    expect(goth.godRays).toBeGreaterThan(0.3);

    const indie = resolveShaderPreset({ preset: 'indiePixel' });
    expect(indie.pixelSize).toBeGreaterThan(2);
    expect(indie.bloom).toBeGreaterThan(0.3);

    const cel90 = resolveShaderPreset({ preset: 'cel90s' });
    expect(cel90.halationTint).toBe('crimson');
    expect(cel90.grain).toBeGreaterThan(0.3);

    const manhwa = resolveShaderPreset({ preset: 'manhwa' });
    expect(manhwa.halationTint).toBe('cyan');
    expect(manhwa.shadowInk).toBeGreaterThan(0.4);

    const olympus = resolveShaderPreset({ preset: 'olympus' });
    expect(olympus.halationTint).toBe('vermilion');
    expect(olympus.shadowInk).toBeGreaterThan(0.7);
    expect(olympus.animeInk).toBeGreaterThan(0.8);
  });
});
