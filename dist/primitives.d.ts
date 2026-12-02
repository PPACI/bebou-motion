import type { EdgeFade, FieldLayer, GradientLayer, TextLayer } from './types.js';
export declare function drawGradient(ctx: CanvasRenderingContext2D, layer: GradientLayer, t: number): void;
export declare function drawField(ctx: CanvasRenderingContext2D, layer: FieldLayer, t: number): void;
export declare function drawEdgeFade(ctx: CanvasRenderingContext2D, rect: {
    x: number;
    y: number;
    width: number;
    height: number;
}, fade: EdgeFade): void;
/**
 * Feathers an offscreen layer's alpha smoothly to transparent at its edges via `destination-in`,
 * letting glowing ambient backgrounds show cleanly through faded marquees and scrolled lists.
 */
export declare function applyEdgeFadeMask(ctx: CanvasRenderingContext2D, w: number, h: number, fade: EdgeFade): void;
export interface RichTextHelpers {
    fontString: (size: number, weight: number | string, family: NonNullable<TextLayer['fontFamily']>) => string;
    measureTrackedText: (ctx: CanvasRenderingContext2D, text: string, ls: number) => number;
    drawTrackedText: (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, ls: number, align: CanvasTextAlign) => number;
}
export declare function drawRichText(ctx: CanvasRenderingContext2D, layer: TextLayer, t: number, helpers: RichTextHelpers): void;
//# sourceMappingURL=primitives.d.ts.map