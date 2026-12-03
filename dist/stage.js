import { compileAct, createAllAction, createDeferredAction, Prop, resolveEaseDuration, } from './reactive.js';
import { createSoundtrackHandle, } from './soundtrack.js';
export function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = 1;
    m[5] = 1;
    m[10] = 1;
    m[15] = 1;
    return m;
}
export function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
        const b0 = b[col * 4];
        const b1 = b[col * 4 + 1];
        const b2 = b[col * 4 + 2];
        const b3 = b[col * 4 + 3];
        out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
}
/** Builds column-major `T(x, y, z) * Rz(rotZ) * Ry(rotY) * Rx(rotX) * S(sx, sy, sz)` (angles in degrees). */
export function mat4FromTRS(tx, ty, tz, rotXDeg, rotYDeg, rotZDeg, sx, sy, sz) {
    const deg = Math.PI / 180;
    const rx = rotXDeg * deg;
    const ry = rotYDeg * deg;
    const rz = rotZDeg * deg;
    const cx = Math.cos(rx);
    const sinX = Math.sin(rx);
    const cy = Math.cos(ry);
    const sinY = Math.sin(ry);
    const cz = Math.cos(rz);
    const sinZ = Math.sin(rz);
    // R = Rz * Ry * Rx
    const r00 = cz * cy;
    const r10 = sinZ * cy;
    const r20 = -sinY;
    const r01 = cz * sinY * sinX - sinZ * cx;
    const r11 = sinZ * sinY * sinX + cz * cx;
    const r21 = cy * sinX;
    const r02 = cz * sinY * cx + sinZ * sinX;
    const r12 = sinZ * sinY * cx - cz * sinX;
    const r22 = cy * cx;
    const m = new Float32Array(16);
    m[0] = r00 * sx;
    m[1] = r10 * sx;
    m[2] = r20 * sx;
    m[3] = 0;
    m[4] = r01 * sy;
    m[5] = r11 * sy;
    m[6] = r21 * sy;
    m[7] = 0;
    m[8] = r02 * sz;
    m[9] = r12 * sz;
    m[10] = r22 * sz;
    m[11] = 0;
    m[12] = tx;
    m[13] = ty;
    m[14] = tz;
    m[15] = 1;
    return m;
}
function unpackVec3(v) {
    return Array.isArray(v) ? [v[0], v[1], v[2]] : [v.x, v.y, v.z];
}
function createVec3Proxy(px, py, pz) {
    return {
        get value() {
            return [px.value, py.value, pz.value];
        },
        at(t) {
            return [px.at(t), py.at(t), pz.at(t)];
        },
        to(target, opts) {
            const [tx, ty, tz] = unpackVec3(target);
            return createAllAction([px.to(tx, opts), py.to(ty, opts), pz.to(tz, opts)]);
        },
        fromTo(from, to, opts) {
            const [fx, fy, fz] = unpackVec3(from);
            const [tx, ty, tz] = unpackVec3(to);
            return createAllAction([
                px.fromTo(fx, tx, opts),
                py.fromTo(fy, ty, opts),
                pz.fromTo(fz, tz, opts),
            ]);
        },
        set(value) {
            const [x, y, z] = unpackVec3(value);
            px.set(x);
            py.set(y);
            pz.set(z);
        },
        springTo(target, cfg) {
            const [tx, ty, tz] = unpackVec3(target);
            px.springTo(tx, cfg);
            py.springTo(ty, cfg);
            pz.springTo(tz, cfg);
        },
    };
}
function unpackScale(v) {
    return typeof v === 'number' ? [v, v, v] : unpackVec3(v);
}
function createScaleProxy(sx, sy, sz) {
    return {
        get value() {
            return [sx.value, sy.value, sz.value];
        },
        at(t) {
            return [sx.at(t), sy.at(t), sz.at(t)];
        },
        to(target, opts) {
            const [tx, ty, tz] = unpackScale(target);
            return createAllAction([sx.to(tx, opts), sy.to(ty, opts), sz.to(tz, opts)]);
        },
        fromTo(from, to, opts) {
            const [fx, fy, fz] = unpackScale(from);
            const [tx, ty, tz] = unpackScale(to);
            return createAllAction([
                sx.fromTo(fx, tx, opts),
                sy.fromTo(fy, ty, opts),
                sz.fromTo(fz, tz, opts),
            ]);
        },
        set(value) {
            const [x, y, z] = unpackScale(value);
            sx.set(x);
            sy.set(y);
            sz.set(z);
        },
        springTo(target, cfg) {
            const [tx, ty, tz] = unpackScale(target);
            sx.springTo(tx, cfg);
            sy.springTo(ty, cfg);
            sz.springTo(tz, cfg);
        },
    };
}
let nodeSeq = 1;
/**
 * Base composable 3D scene-graph node with reactive `Prop<T>` transforms and world-matrix inheritance.
 */
export class Node3D {
    id;
    type = 'node';
    x;
    y;
    z;
    rotX;
    rotY;
    rotZ;
    scaleX;
    scaleY;
    scaleZ;
    opacity;
    visible;
    emissive;
    width;
    height;
    position;
    rotation;
    scale;
    parent = null;
    _children = [];
    constructor(opts = {}) {
        this.id = opts.id ?? `node-${nodeSeq++}`;
        const pos = opts.position ? unpackVec3(opts.position) : [0, 0, 0];
        const rot = opts.rotation ? unpackVec3(opts.rotation) : [0, 0, 0];
        const scl = opts.scale !== undefined ? unpackScale(opts.scale) : [1, 1, 1];
        this.x = new Prop(opts.x ?? pos[0], 'number');
        this.y = new Prop(opts.y ?? pos[1], 'number');
        this.z = new Prop(opts.z ?? pos[2], 'number');
        this.rotX = new Prop(opts.rotX ?? rot[0], 'number');
        this.rotY = new Prop(opts.rotY ?? rot[1], 'number');
        this.rotZ = new Prop(opts.rotZ ?? rot[2], 'number');
        this.scaleX = new Prop(opts.scaleX ?? scl[0], 'number');
        this.scaleY = new Prop(opts.scaleY ?? scl[1], 'number');
        this.scaleZ = new Prop(opts.scaleZ ?? scl[2], 'number');
        this.opacity = new Prop(opts.opacity ?? 1, 'number');
        this.visible = new Prop(opts.visible ?? true, 'discrete');
        this.emissive = new Prop(opts.emissive ?? 0, 'number');
        this.width = new Prop(opts.width ?? 0, 'number');
        this.height = new Prop(opts.height ?? 0, 'number');
        this.position = createVec3Proxy(this.x, this.y, this.z);
        this.rotation = createVec3Proxy(this.rotX, this.rotY, this.rotZ);
        this.scale = createScaleProxy(this.scaleX, this.scaleY, this.scaleZ);
    }
    get children() {
        return this._children;
    }
    add(...nodes) {
        for (const child of nodes) {
            if (child === this) {
                throw new Error(`Cannot add Node3D "${child.id}" as a child of itself.`);
            }
            let ancestor = this.parent;
            while (ancestor) {
                if (ancestor === child) {
                    throw new Error(`Cycle detected: cannot add ancestor "${child.id}" to "${this.id}".`);
                }
                ancestor = ancestor.parent;
            }
            if (child.parent) {
                child.parent.remove(child);
            }
            child.parent = this;
            this._children.push(child);
        }
        return this;
    }
    remove(...nodes) {
        for (const child of nodes) {
            const idx = this._children.indexOf(child);
            if (idx !== -1) {
                this._children.splice(idx, 1);
                child.parent = null;
            }
        }
        return this;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getProps() {
        return [
            this.x,
            this.y,
            this.z,
            this.rotX,
            this.rotY,
            this.rotZ,
            this.scaleX,
            this.scaleY,
            this.scaleZ,
            this.opacity,
            this.visible,
            this.emissive,
            this.width,
            this.height,
        ];
    }
    /** Evaluates local 4x4 transform matrix at time `t` (or current live/seeked value if `t` omitted). */
    getLocalMatrix(t) {
        const evalNum = (p) => (t !== undefined ? p.at(t) : p.value);
        return mat4FromTRS(evalNum(this.x), evalNum(this.y), evalNum(this.z), evalNum(this.rotX), evalNum(this.rotY), evalNum(this.rotZ), evalNum(this.scaleX), evalNum(this.scaleY), evalNum(this.scaleZ));
    }
    /** Evaluates world 4x4 transform matrix by concatenating parent transforms. */
    getWorldMatrix(t) {
        const local = this.getLocalMatrix(t);
        return this.parent ? mat4Multiply(this.parent.getWorldMatrix(t), local) : local;
    }
    /** Returns world-space `[x, y, z]` origin of this node. */
    getWorldPosition(t) {
        const m = this.getWorldMatrix(t);
        return [m[12], m[13], m[14]];
    }
}
export class Group3D extends Node3D {
    type = 'group';
}
/**
 * Reactive 3D camera rig attached to `Stage`, ready for Epic 2's full `Camera3D` projection pipeline.
 */
export class CameraProxy {
    x = new Prop(0, 'number');
    y = new Prop(0, 'number');
    z = new Prop(1000, 'number');
    targetX = new Prop(0, 'number');
    targetY = new Prop(0, 'number');
    targetZ = new Prop(0, 'number');
    fov = new Prop(45, 'number');
    roll = new Prop(0, 'number');
    focusDistance = new Prop(1000, 'number');
    aperture = new Prop(0, 'number');
    position;
    target;
    constructor() {
        this.position = createVec3Proxy(this.x, this.y, this.z);
        this.target = createVec3Proxy(this.targetX, this.targetY, this.targetZ);
    }
    flyTo(pose, opts = {}) {
        return createDeferredAction((startTime) => {
            const actions = [];
            if (pose.position !== undefined) {
                actions.push(this.position.to(pose.position, opts));
            }
            else {
                if (pose.x !== undefined)
                    actions.push(this.x.to(pose.x, opts));
                if (pose.y !== undefined)
                    actions.push(this.y.to(pose.y, opts));
                if (pose.z !== undefined)
                    actions.push(this.z.to(pose.z, opts));
            }
            if (pose.lookAt !== undefined) {
                const endTime = startTime + Math.max(0, opts.delay ?? 0) + resolveEaseDuration(opts.ease, opts.duration);
                const pt = pose.lookAt instanceof Node3D ? pose.lookAt.getWorldPosition(endTime) : pose.lookAt;
                actions.push(this.target.to(pt, opts));
            }
            if (pose.fov !== undefined)
                actions.push(this.fov.to(pose.fov, opts));
            if (pose.roll !== undefined)
                actions.push(this.roll.to(pose.roll, opts));
            if (pose.focusDistance !== undefined)
                actions.push(this.focusDistance.to(pose.focusDistance, opts));
            if (pose.aperture !== undefined)
                actions.push(this.aperture.to(pose.aperture, opts));
            return { kind: 'all', actions };
        });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    getProps() {
        return [
            this.x,
            this.y,
            this.z,
            this.targetX,
            this.targetY,
            this.targetZ,
            this.fov,
            this.roll,
            this.focusDistance,
            this.aperture,
        ];
    }
}
/**
 * Root reactive TypeScript scene graph supporting both 0.000-drift deterministic `seek(t)`
 * and live 120 Hz imperative mutation (`stepLive(dt)`).
 */
export class Stage {
    width;
    height;
    fps;
    background;
    look;
    root;
    camera;
    explicitDuration;
    compiledEnd = 0;
    _currentTime = 0;
    soundtrackHandle = null;
    constructor(opts = {}) {
        this.width = opts.width ?? 1920;
        this.height = opts.height ?? 1080;
        this.fps = opts.fps ?? 60;
        this.explicitDuration = opts.duration;
        this.background = new Prop(opts.background ?? '#09090b', 'color');
        this.look = opts.look;
        this.root = new Group3D({ id: 'stage-root' });
        this.camera = new CameraProxy();
    }
    get duration() {
        return this.explicitDuration ?? Math.max(0, this.getCompiledDuration());
    }
    get currentTime() {
        return this._currentTime;
    }
    add(...nodes) {
        this.root.add(...nodes);
        return this;
    }
    remove(...nodes) {
        this.root.remove(...nodes);
        return this;
    }
    soundtrack(source, options) {
        this.soundtrackHandle = createSoundtrackHandle(source, options);
        return this.soundtrackHandle;
    }
    getSoundtrack() {
        return this.soundtrackHandle;
    }
    act(fn) {
        const end = compileAct(fn, 0);
        if (end > this.compiledEnd) {
            this.compiledEnd = end;
        }
        return this;
    }
    traverse(visitor) {
        const walk = (n) => {
            visitor(n);
            for (const child of n.children) {
                walk(child);
            }
        };
        walk(this.root);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    allProps() {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const props = [this.background, ...this.camera.getProps()];
        this.traverse((n) => {
            props.push(...n.getProps());
        });
        return props;
    }
    /** Evaluates every reactive property in the stage deterministically at time `t` (clears live overrides). */
    seek(t) {
        this._currentTime = t;
        for (const p of this.allProps()) {
            p.seek(t);
        }
    }
    /** Steps all live analytical springs by `dt` seconds (clamped <= 0.05s) without mutating timeline tracks. */
    stepLive(dt) {
        for (const p of this.allProps()) {
            p.stepLive(dt);
        }
    }
    /** Clears live overrides across all props, returning cleanly to deterministic timeline values. */
    resetLive() {
        for (const p of this.allProps()) {
            p.resetLive();
        }
    }
    getCompiledDuration() {
        let maxEnd = this.compiledEnd;
        for (const p of this.allProps()) {
            const end = p.getCompiledEnd();
            if (end > maxEnd)
                maxEnd = end;
        }
        return maxEnd;
    }
}
/** Lays out `nodes` horizontally centered around `(x, y)` with uniform `gap`. */
export function row(nodes, opts = {}) {
    if (nodes.length === 0)
        return nodes;
    const gap = opts.gap ?? 24;
    const align = opts.align ?? 'center';
    const cx = opts.x ?? 0;
    const cy = opts.y ?? 0;
    const widths = nodes.map((n) => n.width.initial);
    const heights = nodes.map((n) => n.height.initial);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, nodes.length - 1);
    const maxH = Math.max(0, ...heights);
    let cursorX = cx - totalW * 0.5;
    for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const w = widths[i];
        const h = heights[i];
        n.x.setInitial(cursorX + w * 0.5);
        if (align === 'start') {
            n.y.setInitial(cy + (maxH - h) * 0.5);
        }
        else if (align === 'end') {
            n.y.setInitial(cy - (maxH - h) * 0.5);
        }
        else {
            n.y.setInitial(cy);
        }
        if (opts.z !== undefined) {
            n.z.setInitial(opts.z);
        }
        cursorX += w + gap;
    }
    return nodes;
}
/** Lays out `nodes` vertically (top-to-bottom in +Y-up coordinates) centered around `(x, y)` with uniform `gap`. */
export function stack(nodes, opts = {}) {
    if (nodes.length === 0)
        return nodes;
    const gap = opts.gap ?? 24;
    const align = opts.align ?? 'center';
    const cx = opts.x ?? 0;
    const cy = opts.y ?? 0;
    const widths = nodes.map((n) => n.width.initial);
    const heights = nodes.map((n) => n.height.initial);
    const totalH = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, nodes.length - 1);
    const maxW = Math.max(0, ...widths);
    let cursorY = cy + totalH * 0.5;
    for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const w = widths[i];
        const h = heights[i];
        n.y.setInitial(cursorY - h * 0.5);
        if (align === 'start') {
            n.x.setInitial(cx - (maxW - w) * 0.5);
        }
        else if (align === 'end') {
            n.x.setInitial(cx + (maxW - w) * 0.5);
        }
        else {
            n.x.setInitial(cx);
        }
        if (opts.z !== undefined) {
            n.z.setInitial(opts.z);
        }
        cursorY -= h + gap;
    }
    return nodes;
}
/** Positions `node` relative to `other` along `anchor` with optional `gap` (default 24). */
export function alignTo(node, other, anchor, gap = 24) {
    const ox = other.x.initial;
    const oy = other.y.initial;
    const oz = other.z.initial;
    const ow = other.width.initial;
    const oh = other.height.initial;
    const nw = node.width.initial;
    const nh = node.height.initial;
    switch (anchor) {
        case 'right':
            node.x.setInitial(ox + (ow + nw) * 0.5 + gap);
            node.y.setInitial(oy);
            break;
        case 'left':
            node.x.setInitial(ox - (ow + nw) * 0.5 - gap);
            node.y.setInitial(oy);
            break;
        case 'top':
            node.x.setInitial(ox);
            node.y.setInitial(oy + (oh + nh) * 0.5 + gap);
            break;
        case 'bottom':
            node.x.setInitial(ox);
            node.y.setInitial(oy - (oh + nh) * 0.5 - gap);
            break;
        case 'front':
            node.x.setInitial(ox);
            node.y.setInitial(oy);
            node.z.setInitial(oz + gap);
            break;
        case 'back':
            node.x.setInitial(ox);
            node.y.setInitial(oy);
            node.z.setInitial(oz - gap);
            break;
        case 'center':
        default:
            node.x.setInitial(ox);
            node.y.setInitial(oy);
            node.z.setInitial(oz);
            break;
    }
    return node;
}
//# sourceMappingURL=stage.js.map