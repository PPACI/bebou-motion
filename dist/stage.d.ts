import { Prop, type ActHelpers, type Action, type SpringSpec, type TweenOptions, type Vec3 } from './reactive.js';
import { type SoundtrackHandle, type SoundtrackOptions, type SoundtrackSource } from './soundtrack.js';
import type { SpringConfig } from './types.js';
/** 16-element column-major 4x4 transformation matrix (WGSL `mat4x4<f32>` compatible). */
export type Mat4 = Float32Array;
export declare function mat4Identity(): Mat4;
export declare function mat4Multiply(a: Mat4, b: Mat4): Mat4;
/** Builds column-major `T(x, y, z) * Rz(rotZ) * Ry(rotY) * Rx(rotX) * S(sx, sy, sz)` (angles in degrees). */
export declare function mat4FromTRS(tx: number, ty: number, tz: number, rotXDeg: number, rotYDeg: number, rotZDeg: number, sx: number, sy: number, sz: number): Mat4;
export interface Vec3PropProxy {
    readonly value: [number, number, number];
    at(t: number): [number, number, number];
    to(target: Vec3, opts?: TweenOptions): Action;
    fromTo(from: Vec3, to: Vec3, opts?: TweenOptions): Action;
    set(value: Vec3): void;
    springTo(target: Vec3, cfg?: SpringConfig | SpringSpec): void;
}
export interface ScalePropProxy {
    readonly value: [number, number, number];
    at(t: number): [number, number, number];
    to(target: number | Vec3, opts?: TweenOptions): Action;
    fromTo(from: number | Vec3, to: number | Vec3, opts?: TweenOptions): Action;
    set(value: number | Vec3): void;
    springTo(target: number | Vec3, cfg?: SpringConfig | SpringSpec): void;
}
export interface Node3DOptions {
    id?: string;
    x?: number;
    y?: number;
    z?: number;
    position?: Vec3;
    rotX?: number;
    rotY?: number;
    rotZ?: number;
    rotation?: Vec3;
    scale?: number | Vec3;
    scaleX?: number;
    scaleY?: number;
    scaleZ?: number;
    opacity?: number;
    visible?: boolean;
    emissive?: number;
    width?: number;
    height?: number;
}
/**
 * Base composable 3D scene-graph node with reactive `Prop<T>` transforms and world-matrix inheritance.
 */
export declare class Node3D {
    readonly id: string;
    readonly type: string;
    readonly x: Prop<number>;
    readonly y: Prop<number>;
    readonly z: Prop<number>;
    readonly rotX: Prop<number>;
    readonly rotY: Prop<number>;
    readonly rotZ: Prop<number>;
    readonly scaleX: Prop<number>;
    readonly scaleY: Prop<number>;
    readonly scaleZ: Prop<number>;
    readonly opacity: Prop<number>;
    readonly visible: Prop<boolean>;
    readonly emissive: Prop<number>;
    readonly width: Prop<number>;
    readonly height: Prop<number>;
    readonly position: Vec3PropProxy;
    readonly rotation: Vec3PropProxy;
    readonly scale: ScalePropProxy;
    parent: Node3D | null;
    private readonly _children;
    constructor(opts?: Node3DOptions);
    get children(): readonly Node3D[];
    add(...nodes: Node3D[]): this;
    remove(...nodes: Node3D[]): this;
    getProps(): Prop<any>[];
    /** Evaluates local 4x4 transform matrix at time `t` (or current live/seeked value if `t` omitted). */
    getLocalMatrix(t?: number): Mat4;
    /** Evaluates world 4x4 transform matrix by concatenating parent transforms. */
    getWorldMatrix(t?: number): Mat4;
    /** Returns world-space `[x, y, z]` origin of this node. */
    getWorldPosition(t?: number): [number, number, number];
}
export declare class Group3D extends Node3D {
    readonly type = "group";
}
export interface CameraFlyToTarget {
    x?: number;
    y?: number;
    z?: number;
    position?: Vec3;
    lookAt?: Vec3 | Node3D;
    fov?: number;
    roll?: number;
    focusDistance?: number;
    aperture?: number;
}
/**
 * Reactive 3D camera rig attached to `Stage`, ready for Epic 2's full `Camera3D` projection pipeline.
 */
export declare class CameraProxy {
    readonly x: Prop<number>;
    readonly y: Prop<number>;
    readonly z: Prop<number>;
    readonly targetX: Prop<number>;
    readonly targetY: Prop<number>;
    readonly targetZ: Prop<number>;
    readonly fov: Prop<number>;
    readonly roll: Prop<number>;
    readonly focusDistance: Prop<number>;
    readonly aperture: Prop<number>;
    readonly position: Vec3PropProxy;
    readonly target: Vec3PropProxy;
    constructor();
    flyTo(pose: CameraFlyToTarget, opts?: TweenOptions): Action;
    getProps(): Prop<any>[];
}
export interface StageOptions {
    width?: number;
    height?: number;
    fps?: number;
    duration?: number;
    background?: string;
    look?: string | Record<string, unknown>;
}
/**
 * Root reactive TypeScript scene graph supporting both 0.000-drift deterministic `seek(t)`
 * and live 120 Hz imperative mutation (`stepLive(dt)`).
 */
export declare class Stage {
    readonly width: number;
    readonly height: number;
    readonly fps: number;
    readonly background: Prop<string>;
    look?: string | Record<string, unknown>;
    readonly root: Group3D;
    readonly camera: CameraProxy;
    private explicitDuration?;
    private compiledEnd;
    private _currentTime;
    private soundtrackHandle;
    constructor(opts?: StageOptions);
    get duration(): number;
    get currentTime(): number;
    add(...nodes: Node3D[]): this;
    remove(...nodes: Node3D[]): this;
    soundtrack(source: SoundtrackSource, options?: SoundtrackOptions): SoundtrackHandle;
    getSoundtrack(): SoundtrackHandle | null;
    act(fn: (helpers: ActHelpers) => Action | Action[] | void): this;
    traverse(visitor: (node: Node3D) => void): void;
    private allProps;
    /** Evaluates every reactive property in the stage deterministically at time `t` (clears live overrides). */
    seek(t: number): void;
    /** Steps all live analytical springs by `dt` seconds (clamped <= 0.05s) without mutating timeline tracks. */
    stepLive(dt: number): void;
    /** Clears live overrides across all props, returning cleanly to deterministic timeline values. */
    resetLive(): void;
    getCompiledDuration(): number;
}
export type LayoutAlign = 'start' | 'center' | 'end';
export interface LayoutOptions {
    gap?: number;
    align?: LayoutAlign;
    x?: number;
    y?: number;
    z?: number;
}
export type AlignAnchor = 'left' | 'right' | 'top' | 'bottom' | 'center' | 'front' | 'back';
/** Lays out `nodes` horizontally centered around `(x, y)` with uniform `gap`. */
export declare function row(nodes: Node3D[], opts?: LayoutOptions): Node3D[];
/** Lays out `nodes` vertically (top-to-bottom in +Y-up coordinates) centered around `(x, y)` with uniform `gap`. */
export declare function stack(nodes: Node3D[], opts?: LayoutOptions): Node3D[];
/** Positions `node` relative to `other` along `anchor` with optional `gap` (default 24). */
export declare function alignTo(node: Node3D, other: Node3D, anchor: AlignAnchor, gap?: number): Node3D;
//# sourceMappingURL=stage.d.ts.map