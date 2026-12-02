import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import type { MotionScene } from './types.js';

export type SceneFormat = 'json' | 'toml';

/**
 * Parses either a JSON or TOML scene document into a normalized MotionScene.
 */
export function parseSceneSource(
  raw: string,
  format: SceneFormat | 'auto' = 'auto'
): MotionScene {
  const trimmed = raw.trim();
  const detected: SceneFormat =
    format === 'auto' ? (trimmed.startsWith('{') ? 'json' : 'toml') : format;

  const parsed = (detected === 'json' ? JSON.parse(trimmed) : parseToml(trimmed)) as Partial<MotionScene>;

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Scene must be an object.');
  }
  if (
    typeof parsed.width !== 'number' ||
    typeof parsed.height !== 'number' ||
    parsed.width < 64 ||
    parsed.height < 64
  ) {
    throw new Error('Scene requires numeric width and height (>= 64).');
  }
  if (typeof parsed.duration !== 'number' || parsed.duration <= 0 || parsed.duration > 300) {
    throw new Error('Scene duration must be between 0.1 and 300 seconds.');
  }
  if (!Array.isArray(parsed.layers)) {
    throw new Error('Scene requires a layers array.');
  }

  return {
    id: typeof parsed.id === 'string' && parsed.id ? parsed.id : 'custom-scene',
    title: typeof parsed.title === 'string' && parsed.title ? parsed.title : 'Custom Scene',
    description: typeof parsed.description === 'string' ? parsed.description : undefined,
    width: Math.round(parsed.width),
    height: Math.round(parsed.height),
    fps: typeof parsed.fps === 'number' && parsed.fps >= 12 ? parsed.fps : 60,
    duration: parsed.duration,
    background: typeof parsed.background === 'string' ? parsed.background : '#F5F5F7',
    fonts: Array.isArray(parsed.fonts) ? parsed.fonts : undefined,
    fontFamily: typeof parsed.fontFamily === 'string' ? parsed.fontFamily : undefined,
    shutterAngle: typeof parsed.shutterAngle === 'number' ? parsed.shutterAngle : 180,
    shader: parsed.shader && typeof parsed.shader === 'object' ? parsed.shader : undefined,
    shaderCues: Array.isArray(parsed.shaderCues) ? parsed.shaderCues : undefined,
    audio: parsed.audio && typeof parsed.audio === 'object' ? parsed.audio : undefined,
    camera: Array.isArray(parsed.camera) ? parsed.camera : undefined,
    layers: parsed.layers,
    assets: parsed.assets && typeof parsed.assets === 'object' ? parsed.assets : undefined,
  };
}

/**
 * Serializes a MotionScene to clean TOML (stripping undefined fields so smol-toml stays valid).
 */
export function stringifySceneToml(scene: MotionScene): string {
  const clean = JSON.parse(JSON.stringify(scene)) as Record<string, unknown>;
  return stringifyToml(clean);
}
