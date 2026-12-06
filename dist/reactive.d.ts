import type { EasingName, SpringConfig } from './types.js';
export type Vec2Tuple = [number, number];
export type Vec2Obj = {
    x: number;
    y: number;
};
export type Vec2 = Vec2Tuple | Vec2Obj;
export type Vec3Tuple = [number, number, number];
export type Vec3Obj = {
    x: number;
    y: number;
    z: number;
};
export type Vec3 = Vec3Tuple | Vec3Obj;
export type PropKind = 'number' | 'vec2' | 'vec3' | 'color' | 'discrete';
export interface SpringSpec extends SpringConfig {
    readonly kind: 'spring';
}
export interface SpringFactory {
    (config?: SpringConfig): SpringSpec;
    readonly default: SpringSpec;
    readonly snappy: SpringSpec;
    readonly gentle: SpringSpec;
    readonly bouncy: SpringSpec;
}
export declare const spring: SpringFactory;
export type EaseSpec = EasingName | SpringSpec | [number, number, number, number];
export interface TweenOptions {
    /** Duration in seconds (omit for natural spring settle duration, or 0.5s for non-spring easings) */
    duration?: number;
    /** Easing name, `spring.*` preset, custom `spring({...})`, or cubic-bezier `[x1, y1, x2, y2]` */
    ease?: EaseSpec;
    /** Optional delay before starting this tween (seconds) */
    delay?: number;
}
export interface CompiledSegment<T> {
    start: number;
    end: number;
    /** Unclamped original end time used for easing/spring span so truncation never distorts curves. */
    origEnd: number;
    from: T;
    to: T;
    ease: EaseSpec;
    isSpring: boolean;
    springCfg?: SpringConfig;
    hold?: boolean;
}
export type Action = {
    kind: 'clip';
    prop: Prop<any>;
    from?: unknown;
    to?: unknown;
    hold?: boolean;
    duration?: number;
    ease?: EaseSpec;
    delay?: number;
} | {
    kind: 'chain';
    actions: Action[];
} | {
    kind: 'all';
    actions: Action[];
} | {
    kind: 'at';
    time: number;
    action: Action;
} | {
    kind: 'stagger';
    delay: number;
    actions: Action[];
} | {
    kind: 'wait';
    duration: number;
} | {
    kind: 'deferred';
    resolve: (startTime: number) => Action;
};
export interface ActHelpers {
    at(timeSec: number, ...actions: Action[]): Action;
    chain(...actions: Action[]): Action;
    all(...actions: Action[]): Action;
    stagger(stepSec: number, actions: Action[] | Action, ...rest: Action[]): Action;
    wait(durationSec: number): Action;
}
export declare function inferPropKind(value: unknown): PropKind;
/** Perceptually uniform OKLab color interpolation between two hex colors. */
export declare function lerpColorOKLab(hexA: string, hexB: string, t: number): string;
export declare function resolveEaseDuration(ease: EaseSpec | undefined, duration: number | undefined): number;
/** Estimates natural settling duration (seconds) for an analytical spring to decay below epsilon. */
export declare function estimateSpringDuration(cfg?: SpringConfig): number;
/**
 * Dual-mode reactive property:
 * - Deterministic timeline mode (`prop.at(t)` / `stage.seek(t)`): pure function of `t` with 0.000 drift.
 * - Live imperative mode (`prop.set(v)` / `prop.springTo(v)` / `stepLive(dt)`): real-time 60-340 Hz
 *   analytical springs that never mutate or corrupt the underlying timeline segments.
 */
export declare class Prop<T> {
    readonly kind: PropKind;
    initial: T;
    private segments;
    private activeTime;
    private liveMode;
    private liveChannels;
    private liveVel;
    private liveTarget;
    private liveSpringCfg;
    private liveDiscrete;
    private liveColorHasAlpha;
    constructor(initial: T, kind?: PropKind);
    get value(): T;
    get isLive(): boolean;
    get hasActiveLiveSpring(): boolean;
    /** Advances the timeline read cursor without clearing active live overrides/springs. */
    setTime(t: number): void;
    /** Pure deterministic evaluation f(t). Never reads or mutates live state. */
    at(t: number): T;
    private evalActiveSegment;
    private evalSettledSegment;
    /** Fluent choreography: animate from current compiled value at start time to `target`. */
    to(target: T, opts?: TweenOptions): Action;
    /** Fluent choreography: animate explicitly from `from` to `to`. */
    fromTo(from: T, to: T, opts?: TweenOptions): Action;
    /** Fluent choreography: hold current value for `duration` seconds. */
    hold(duration: number): Action;
    /** Imperatively sets the live value without mutating compiled timeline tracks. */
    set(value: T): void;
    /** Smoothly springs the live value toward `target` on `stepLive(dt)` without mutating timeline tracks. */
    springTo(target: T, config?: SpringConfig | SpringSpec): void;
    /** Advances live analytical springs by `dt` seconds (clamped to <= 0.05s for 60-340 Hz VSync safety). */
    stepLive(dt: number): void;
    /** Exits live mode and returns to pure deterministic timeline evaluation. */
    resetLive(): void;
    /** Seeks deterministic timeline evaluation to `t` seconds (clears live override). */
    seek(t: number): void;
    /** Updates initial value (used by layout helpers before timeline playback). */
    setInitial(value: T): void;
    getCompiledEnd(): number;
    clearTimeline(): void;
    /** Internal compiler hook: inserts a segment keeping segments sorted and non-overlapping without distorting truncated curves. */
    _appendSegment(seg: CompiledSegment<T>): void;
    private toChannels;
    private encodeLiveValue;
    private decodeLiveValue;
}
export declare function createDeferredAction(resolve: (startTime: number) => Action): Action;
export declare function createAllAction(actions: Action[]): Action;
export declare function createAtAction(timeSec: number, actions: Action[]): Action;
export declare function createChainAction(actions: Action[]): Action;
export declare function createWaitAction(durationSec: number): Action;
/**
 * Runs a choreography builder callback and compiles all declared actions into deterministic `Prop<T>` tracks.
 * Supports both statement-style (`stage.act(({ chain }) => { chain(...); })`) and returning an `Action`.
 */
export declare function compileAct(fn: (helpers: ActHelpers) => Action | Action[] | void, startTime?: number): number;
//# sourceMappingURL=reactive.d.ts.map