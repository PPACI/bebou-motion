import { Prop, type Action, type EaseSpec } from '../reactive.js';
import { Node3D, type Node3DOptions } from '../stage.js';
export type MetricCounterTheme = 'dark' | 'light';
export interface MetricCounterOptions extends Node3DOptions {
    /** Starting numeric value (default `0`) */
    from?: number;
    /** Target numeric value */
    to: number;
    /** Number of decimal places (default `0`) */
    decimals?: number;
    /** Optional prefix rendered before the number (e.g. `'$'`) */
    prefix?: string;
    /** Optional suffix rendered after the number (e.g. `' fps'`, `' KB'`) */
    suffix?: string;
    /** Small uppercase tracked label above the metric */
    kicker?: string;
    /** Clean descriptor caption below the metric */
    label?: string;
    /** Optional struck-through before-value comparison badge (e.g. `'18.4 MB MP4'`) */
    compareFrom?: string;
    theme?: MetricCounterTheme;
    accent?: string;
    radius?: number;
}
export interface MetricCountOptions {
    from?: number;
    to?: number;
    duration?: number;
    ease?: EaseSpec;
    delay?: number;
}
/**
 * High-taste Vercel / Stripe / Apple Bento rolling tabular-nums metric card.
 * Keeps digits locked to a fixed tabular cell advance so rolling numerals never jitter horizontally.
 */
export declare class MetricCounter extends Node3D {
    readonly type = "metricCounter";
    readonly value: Prop<number>;
    readonly initialFrom: number;
    readonly targetTo: number;
    decimals: number;
    prefix: string;
    suffix: string;
    kicker?: string;
    label?: string;
    compareFrom?: string;
    theme: MetricCounterTheme;
    accent: string;
    radius: number;
    constructor(opts: MetricCounterOptions);
    /** Animates `value` smoothly from `from` to `to` (defaults to constructor `from` and `to`). */
    count(opts?: MetricCountOptions): Action;
    /** Formats a numeric value using fixed decimal places. */
    formatValue(v: number): string;
    getProps(): Prop<any>[];
    getDirtyHash(t: number): string | null;
    renderSurface(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void;
}
//# sourceMappingURL=metricCounter.d.ts.map