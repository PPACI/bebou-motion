import { type Action, type EaseSpec } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type ProductCardVariant = 'silicon' | 'bento' | 'glass';
export type ProductCardTheme = 'dark' | 'light';
export interface ProductCard3DOptions extends Node3DOptions {
    variant?: ProductCardVariant;
    theme?: ProductCardTheme;
    kicker?: string;
    title: string;
    subtitle?: string;
    accent?: string;
    pills?: string[];
    radius?: number;
}
export interface ProductCardRevealOptions {
    duration?: number;
    fromZ?: number;
    fromRotY?: number;
    fromScale?: number;
    ease?: EaseSpec;
    delay?: number;
}
/**
 * High-taste 3D hero card in three Apple / design-engineer variants:
 * - `'silicon'`: brushed anodized titanium/aluminum hardware chip die
 * - `'bento'`: crisp Apple Bento anchor card with pills and precision border
 * - `'glass'`: frosted Spatial Glass floating UI card with specular rim
 */
export declare class ProductCard3D extends Node3D {
    readonly type = "productCard3d";
    variant: ProductCardVariant;
    theme: ProductCardTheme;
    kicker?: string;
    title: string;
    subtitle?: string;
    accent: string;
    pills?: string[];
    radius: number;
    constructor(opts: ProductCard3DOptions);
    /** Crisp 3D spring reveal (`opacity 0->1`, `scale 0.86->1`, `rotY -14->0`, `z -80->initial`). */
    reveal(opts?: ProductCardRevealOptions): Action;
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, _t: number): void;
    private renderSilicon;
    private renderBento;
    private renderGlass;
    private renderCardCopyAndPills;
}
//# sourceMappingURL=productCard3d.d.ts.map