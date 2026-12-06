import { type Action } from '../reactive.js';
import { Node3D, type Node3DOptions, type Stage } from '../stage.js';
export type LetterPortalTheme = 'light' | 'dark';
export interface LetterPortalOptions extends Node3DOptions {
    /** Word to dive through (default `'Motion'`) */
    word?: string;
    /** Character index whose optical counter is centered at `(0, 0)` */
    focusIndex?: number;
    /** `'light'` renders bold `#09090B` type on `#FFFFFF`; `'dark'` renders `#FFFFFF` on `#09090B` */
    theme?: LetterPortalTheme;
    /** Optional subtle highlight color for the portal glyph */
    accentColor?: string;
    /** Display font size in world units (default `290`) */
    fontSize?: number;
}
export interface LetterPortalDiveOptions {
    /** Total dive transition duration in seconds (default `0.9`) */
    duration?: number;
    /** Fraction of duration spent holding the readable word before accelerating (default `0.32`) */
    holdRatio?: number;
    /** Stage background color snapped to once the glyph fills the frame (default `'#09090B'`) */
    nextBg?: string;
    /** Target zoom scale multiplier at the end of the dive (default `24`) */
    maxScale?: number;
}
/**
 * Iconic Apple *Don't Blink* zoom-through-letter portal transition.
 * Centers the target glyph's counter optically at `(0, 0)` so exponential `scale`
 * dives seamlessly through the letterform into the next scene.
 */
export declare class LetterPortal extends Node3D {
    readonly type = "letterPortal";
    word: string;
    focusIndex: number;
    theme: LetterPortalTheme;
    accentColor?: string;
    fontSize: number;
    constructor(opts?: LetterPortalOptions);
    /** Measures exact optical offset `(dx, dy)` in world px from centered word origin to focus glyph counter. */
    private measureFocusOffset;
    /**
     * Executes the full typographic portal dive: holds the centered word briefly,
     * accelerates `scale` exponentially (`1 -> 26`) while gliding the target glyph's counter
     * straight into `(0, 0)`, flips `stage.background` to `nextBg`, and fades seamlessly at exit.
     */
    dive(stage: Stage, opts?: LetterPortalDiveOptions): Action;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, _t: number): void;
}
//# sourceMappingURL=letterPortal.d.ts.map