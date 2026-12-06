export declare const DISPLAY_FONT_STACK = "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Inter\", system-ui, sans-serif";
export declare const TEXT_FONT_STACK = "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Inter\", system-ui, sans-serif";
export declare const MONO_FONT_STACK = "ui-monospace, \"SF Mono\", Menlo, Monaco, Consolas, monospace";
export type AccentIconKind = 'bolt' | 'spark' | 'arrow' | 'check';
export declare function fnv1a32(str: string): string;
export declare function traceRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void;
export declare function safeMeasureWidth(ctx: CanvasRenderingContext2D, text: string, fontSize: number): number;
export declare function measureTrackedTextWidth(ctx: CanvasRenderingContext2D, text: string, fontSize: number, letterSpacingPx: number): number;
export declare function drawTrackedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fontSize: number, letterSpacingPx: number, align?: 'left' | 'center' | 'right'): number;
export declare function createHorizontalGradient(ctx: CanvasRenderingContext2D, x0: number, x1: number, stops: string[]): CanvasGradient | string;
/**
 * Draws crisp analytical Canvas2D vector icons (`bolt`, `spark`, `arrow`, `check`)
 * centered at `(cx, cy)` within a `size × size` optical box.
 */
export declare function drawAccentIcon(ctx: CanvasRenderingContext2D, kind: AccentIconKind, cx: number, cy: number, size: number, color: string): void;
//# sourceMappingURL=utils.d.ts.map