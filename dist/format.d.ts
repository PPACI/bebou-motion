import type { MotionScene } from './types.js';
export type SceneFormat = 'json' | 'toml';
/**
 * Parses either a JSON or TOML scene document into a normalized MotionScene.
 */
export declare function parseSceneSource(raw: string, format?: SceneFormat | 'auto'): MotionScene;
/**
 * Serializes a MotionScene to clean TOML (stripping undefined fields so smol-toml stays valid).
 */
export declare function stringifySceneToml(scene: MotionScene): string;
//# sourceMappingURL=format.d.ts.map