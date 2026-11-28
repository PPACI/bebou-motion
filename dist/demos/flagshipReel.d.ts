import type { MotionScene } from '../types.js';
export declare const DEFAULT_FLAGSHIP_REEL_ASSETS: Record<string, string>;
/**
 * "BEBOU MOTION — 30s Multi-Scene Flagship Trailer"
 *
 * Balanced 7-act showcase blending clean cinematographic motion design (code, inline HTML/CSS,
 * Apple Bento UI, 3D WebGPU optics) with stylized Game-GPU & Anime-Film shaders:
 *   Act 1 (0.0–4.0s)   Clean cold open (`clean`)
 *   Act 2 (4.0–9.2s)   Clean cinematographic Code + live inline HTML/CSS integration (`cinema`, 0 scanlines/grain)
 *   Act 3 (9.2–13.4s)  Indie Game HD-2D cathedral with burning braziers, smoke & moving sunbeams (`hd2d`)
 *   Act 4 (13.4–17.6s) 16-Bit Sony PVM CRT -> live combined stack (`crt16` -> `["hd2d", "crt16"]`)
 *   Act 5 (17.6–21.8s) Korean Manhwa + Anamorphic & Underworld Ink PV (`["manhwa", "anamorphic"]` -> `olympus`)
 *   Act 6 (21.8–27.0s) Clean cinematographic Apple-Bento Web UI & 200 fps / 4K VSync telemetry (`cinema`)
 *   Act 7 (27.0–30.0s) Clean cinematographic `motion.bebou.app` closing lockup (`cinema`, 0 scanlines/grain)
 */
export declare function createFlagshipReelScene(assetOverrides?: Record<string, string>): MotionScene;
//# sourceMappingURL=flagshipReel.d.ts.map