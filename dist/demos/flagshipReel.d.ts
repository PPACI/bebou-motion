import type { MotionScene } from '../types.js';
export declare const DEFAULT_FLAGSHIP_REEL_ASSETS: Record<string, string>;
/**
 * "BEBOU MOTION — 30s Flagship Multi-Scene Trailer"
 *
 * Official showcase reel for `motion.bebou.app` & `bebou-motion`:
 *   Act 1 (0.0–4.8s)   Declarative TOML cold open (`studio`)
 *   Act 2 (4.8–9.8s)   Indie Game HD-2D cathedral diorama (`hd2d`)
 *   Act 3 (9.8–15.2s)  16-Bit Sony PVM CRT -> live shader stacking (`crt16` -> `["hd2d", "crt16"]`)
 *   Act 4 (15.2–20.8s) Korean Manhwa & 90s Cel Anime PV (`["manhwa", "anamorphic"]` -> `["cel90s", "tiltShift"]`)
 *   Act 5 (20.8–26.2s) Light-mode Web Dev Apple-Bento UI, 3D optics, live 4K cursor & 180 fps benchmarks (`cinema`)
 *   Act 6 (26.2–30.0s) Rapid multi-shader montage & `motion.bebou.app` lockup
 */
export declare function createFlagshipReelScene(assetOverrides?: Record<string, string>): MotionScene;
//# sourceMappingURL=flagshipReel.d.ts.map