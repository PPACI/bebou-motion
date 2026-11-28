import type { MotionScene, TakeManifest } from './types.js';
export interface AutoChoreographOptions {
    width?: number;
    height?: number;
    fps?: number;
    background?: string;
    title?: string;
    chromeTitle?: string;
    zoomOnClick?: number;
    shutterAngle?: number;
}
/**
 * Turns a raw `take/` manifest (captured cursor-less clips/keyframes + `events.json`)
 * into a Screen-Studio-style MotionScene with auto-zoom camera, synthetic cursor glides,
 * and floating callouts.
 */
export declare function autoChoreographTake(take: TakeManifest, opts?: AutoChoreographOptions): MotionScene;
//# sourceMappingURL=take.d.ts.map