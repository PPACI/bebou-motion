import { applyEasing, clamp, lerp, solveSpring, SPRING_PRESETS } from './math.js';
function makeSpringSpec(cfg = {}) {
    return Object.freeze({
        kind: 'spring',
        stiffness: cfg.stiffness ?? SPRING_PRESETS.spring.stiffness,
        damping: cfg.damping ?? SPRING_PRESETS.spring.damping,
        mass: cfg.mass ?? SPRING_PRESETS.spring.mass,
    });
}
export const spring = Object.assign((config) => makeSpringSpec(config), {
    default: makeSpringSpec(SPRING_PRESETS.spring),
    snappy: makeSpringSpec(SPRING_PRESETS.springSnappy),
    gentle: makeSpringSpec(SPRING_PRESETS.springGentle),
    bouncy: makeSpringSpec(SPRING_PRESETS.springBouncy),
});
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
function isHexColor(v) {
    return typeof v === 'string' && HEX_COLOR_RE.test(v.trim());
}
function isVec3Value(v) {
    if (Array.isArray(v)) {
        return v.length === 3 && typeof v[0] === 'number' && typeof v[1] === 'number' && typeof v[2] === 'number';
    }
    return (typeof v === 'object' &&
        v !== null &&
        'x' in v &&
        'y' in v &&
        'z' in v &&
        typeof v.x === 'number' &&
        typeof v.y === 'number' &&
        typeof v.z === 'number');
}
function isVec2Value(v) {
    if (Array.isArray(v)) {
        return v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number';
    }
    return (typeof v === 'object' &&
        v !== null &&
        'x' in v &&
        'y' in v &&
        !('z' in v) &&
        typeof v.x === 'number' &&
        typeof v.y === 'number');
}
export function inferPropKind(value) {
    if (typeof value === 'number')
        return 'number';
    if (isVec3Value(value))
        return 'vec3';
    if (isVec2Value(value))
        return 'vec2';
    if (isHexColor(value))
        return 'color';
    return 'discrete';
}
function cloneValue(v, kind) {
    if (kind === 'vec2') {
        if (Array.isArray(v))
            return [v[0], v[1]];
        const o = v;
        return { x: o.x, y: o.y };
    }
    if (kind === 'vec3') {
        if (Array.isArray(v))
            return [v[0], v[1], v[2]];
        const o = v;
        return { x: o.x, y: o.y, z: o.z };
    }
    return v;
}
function readVec2(v) {
    return Array.isArray(v) ? [v[0], v[1]] : [v.x, v.y];
}
function writeVec2(template, x, y) {
    return (Array.isArray(template) ? [x, y] : { x, y });
}
function readVec3(v) {
    return Array.isArray(v) ? [v[0], v[1], v[2]] : [v.x, v.y, v.z];
}
function writeVec3(template, x, y, z) {
    return (Array.isArray(template) ? [x, y, z] : { x, y, z });
}
// --- Perceptual OKLab Color Conversion (Björn Ottosson) ---
function srgbToLinear(c) {
    const x = clamp(c, 0, 1);
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}
function linearToSrgb(c) {
    const x = clamp(c, 0, 1);
    return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}
function parseHexRgba01(hex) {
    const clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3 || clean.length === 4) {
        const r = parseInt(clean[0] + clean[0], 16) / 255;
        const g = parseInt(clean[1] + clean[1], 16) / 255;
        const b = parseInt(clean[2] + clean[2], 16) / 255;
        const hasAlpha = clean.length === 4;
        const a = hasAlpha ? parseInt(clean[3] + clean[3], 16) / 255 : 1;
        return [r, g, b, a, hasAlpha];
    }
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const hasAlpha = clean.length === 8;
    const a = hasAlpha ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a, hasAlpha];
}
function rgbaToOklab(r, g, b, a) {
    const lr = srgbToLinear(r);
    const lg = srgbToLinear(g);
    const lb = srgbToLinear(b);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
        clamp(a, 0, 1),
    ];
}
function oklabToHex(L, a, b, alpha, includeAlpha) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    const r = linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    const g = linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    const bl = linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);
    const toHex = (v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
    const base = `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
    return includeAlpha ? `${base}${toHex(alpha)}` : base;
}
/** Perceptually uniform OKLab color interpolation between two hex colors. */
export function lerpColorOKLab(hexA, hexB, t) {
    const [r0, g0, b0, a0, ha0] = parseHexRgba01(hexA);
    const [r1, g1, b1, a1, ha1] = parseHexRgba01(hexB);
    const includeAlpha = ha0 || ha1;
    const lab0 = rgbaToOklab(r0, g0, b0, a0);
    const lab1 = rgbaToOklab(r1, g1, b1, a1);
    return oklabToHex(lerp(lab0[0], lab1[0], t), lerp(lab0[1], lab1[1], t), lerp(lab0[2], lab1[2], t), clamp(lerp(lab0[3], lab1[3], t), 0, 1), includeAlpha);
}
// --- Spring Helpers ---
function resolveEaseSpring(ease) {
    if (!ease)
        return { isSpring: false };
    if (typeof ease === 'object' && !Array.isArray(ease) && ease.kind === 'spring') {
        return {
            isSpring: true,
            cfg: { stiffness: ease.stiffness, damping: ease.damping, mass: ease.mass },
        };
    }
    if (typeof ease === 'string' && ease.startsWith('spring')) {
        const preset = SPRING_PRESETS[ease] ?? SPRING_PRESETS.spring;
        return { isSpring: true, cfg: preset };
    }
    return { isSpring: false };
}
export function resolveEaseDuration(ease, duration) {
    if (duration !== undefined)
        return Math.max(0, duration);
    const { isSpring, cfg } = resolveEaseSpring(ease);
    return isSpring ? estimateSpringDuration(cfg) : 0.5;
}
/** Estimates natural settling duration (seconds) for an analytical spring to decay below epsilon. */
export function estimateSpringDuration(cfg = {}) {
    const k = cfg.stiffness ?? SPRING_PRESETS.spring.stiffness;
    const c = cfg.damping ?? SPRING_PRESETS.spring.damping;
    const m = cfg.mass ?? SPRING_PRESETS.spring.mass;
    const w0 = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    const eps = 0.002;
    let dur;
    if (zeta < 1) {
        dur = -Math.log(eps) / Math.max(1e-4, zeta * w0);
    }
    else if (Math.abs(zeta - 1) < 1e-4) {
        dur = (-Math.log(eps) + 1.5) / Math.max(1e-4, w0);
    }
    else {
        const slowRate = w0 * (zeta - Math.sqrt(zeta * zeta - 1));
        dur = -Math.log(eps) / Math.max(1e-4, slowRate);
    }
    return clamp(dur, 0.15, 4.0);
}
/**
 * Exact closed-form analytical damped harmonic oscillator step for live 60-340 Hz springs.
 * Frame-rate independent: 1 x (1/60s) matches 2 x (1/120s) to floating-point precision.
 */
function stepSpringScalar(pos, vel, target, dt, cfg) {
    const d0 = pos - target;
    if (Math.abs(d0) < 1e-4 && Math.abs(vel) < 1e-4) {
        return [target, 0];
    }
    const k = cfg.stiffness ?? SPRING_PRESETS.spring.stiffness;
    const c = cfg.damping ?? SPRING_PRESETS.spring.damping;
    const m = cfg.mass ?? SPRING_PRESETS.spring.mass;
    const w0 = Math.sqrt(k / m);
    const zeta = c / (2 * Math.sqrt(k * m));
    let d;
    let v;
    if (zeta < 1 - 1e-4) {
        const wd = w0 * Math.sqrt(1 - zeta * zeta);
        const decay = Math.exp(-zeta * w0 * dt);
        const cos = Math.cos(wd * dt);
        const sin = Math.sin(wd * dt);
        const A = d0;
        const B = (vel + zeta * w0 * d0) / wd;
        d = decay * (A * cos + B * sin);
        v = decay * ((-zeta * w0 * A + wd * B) * cos + (-zeta * w0 * B - wd * A) * sin);
    }
    else if (Math.abs(zeta - 1) <= 1e-4) {
        const decay = Math.exp(-w0 * dt);
        const A = d0;
        const B = vel + w0 * d0;
        d = decay * (A + B * dt);
        v = decay * (B - w0 * (A + B * dt));
    }
    else {
        const sq = Math.sqrt(zeta * zeta - 1);
        const r1 = -w0 * (zeta - sq);
        const r2 = -w0 * (zeta + sq);
        const c2 = (vel - r1 * d0) / (r2 - r1);
        const c1 = d0 - c2;
        const e1 = Math.exp(r1 * dt);
        const e2 = Math.exp(r2 * dt);
        d = c1 * e1 + c2 * e2;
        v = c1 * r1 * e1 + c2 * r2 * e2;
    }
    if (Math.abs(d) < 1e-4 && Math.abs(v) < 1e-4) {
        return [target, 0];
    }
    return [target + d, v];
}
function interpolatePropValue(from, to, e, kind, template) {
    switch (kind) {
        case 'number':
            return lerp(from, to, e);
        case 'vec2': {
            const [x0, y0] = readVec2(from);
            const [x1, y1] = readVec2(to);
            return writeVec2(template, lerp(x0, x1, e), lerp(y0, y1, e));
        }
        case 'vec3': {
            const [x0, y0, z0] = readVec3(from);
            const [x1, y1, z1] = readVec3(to);
            return writeVec3(template, lerp(x0, x1, e), lerp(y0, y1, e), lerp(z0, z1, e));
        }
        case 'color':
            return lerpColorOKLab(from, to, e);
        case 'discrete':
        default:
            return e >= 1 ? to : from;
    }
}
let activeCollector = null;
function registerAction(action) {
    if (activeCollector) {
        activeCollector.roots.add(action);
    }
    return action;
}
function consumeChildren(actions) {
    if (!activeCollector)
        return;
    for (const a of actions) {
        activeCollector.roots.delete(a);
    }
}
/**
 * Dual-mode reactive property:
 * - Deterministic timeline mode (`prop.at(t)` / `stage.seek(t)`): pure function of `t` with 0.000 drift.
 * - Live imperative mode (`prop.set(v)` / `prop.springTo(v)` / `stepLive(dt)`): real-time 60-340 Hz
 *   analytical springs that never mutate or corrupt the underlying timeline segments.
 */
export class Prop {
    kind;
    initial;
    segments = [];
    activeTime = 0;
    liveMode = false;
    liveChannels = [];
    liveVel = [];
    liveTarget = null;
    liveSpringCfg = SPRING_PRESETS.spring;
    liveDiscrete;
    liveColorHasAlpha = false;
    constructor(initial, kind) {
        this.kind = kind ?? inferPropKind(initial);
        this.initial = cloneValue(initial, this.kind);
        this.liveDiscrete = cloneValue(initial, this.kind);
    }
    get value() {
        if (!this.liveMode) {
            return this.at(this.activeTime);
        }
        return this.decodeLiveValue();
    }
    get isLive() {
        return this.liveMode;
    }
    get hasActiveLiveSpring() {
        return this.liveTarget !== null;
    }
    /** Advances the timeline read cursor without clearing active live overrides/springs. */
    setTime(t) {
        this.activeTime = t;
    }
    /** Pure deterministic evaluation f(t). Never reads or mutates live state. */
    at(t) {
        if (this.segments.length === 0) {
            return cloneValue(this.initial, this.kind);
        }
        const segs = this.segments;
        if (t < segs[0].start) {
            return cloneValue(this.initial, this.kind);
        }
        let prevSeg = segs[0];
        for (let i = 0; i < segs.length; i++) {
            const seg = segs[i];
            if (t < seg.start) {
                return this.evalSettledSegment(prevSeg, t);
            }
            const nextStart = i + 1 < segs.length ? segs[i + 1].start : Number.POSITIVE_INFINITY;
            if (t < seg.end || (t === seg.end && t < nextStart)) {
                return this.evalActiveSegment(seg, t);
            }
            prevSeg = seg;
        }
        return this.evalSettledSegment(prevSeg, t);
    }
    evalActiveSegment(seg, t) {
        if (seg.hold) {
            return cloneValue(seg.from, this.kind);
        }
        const span = seg.origEnd - seg.start;
        if (span <= 0) {
            return cloneValue(seg.to, this.kind);
        }
        const elapsed = t - seg.start;
        const u = clamp(elapsed / span, 0, 1);
        if (this.kind === 'discrete') {
            return cloneValue(u >= 1 ? seg.to : seg.from, this.kind);
        }
        if (seg.isSpring) {
            const e = solveSpring(elapsed, seg.springCfg);
            return interpolatePropValue(seg.from, seg.to, e, this.kind, this.initial);
        }
        const e = Array.isArray(seg.ease)
            ? applyEasing(u, 'linear', elapsed, undefined, seg.ease)
            : applyEasing(u, seg.ease, elapsed);
        return interpolatePropValue(seg.from, seg.to, e, this.kind, this.initial);
    }
    evalSettledSegment(seg, t) {
        if (seg.hold) {
            return cloneValue(seg.from, this.kind);
        }
        if (seg.origEnd <= seg.start) {
            return cloneValue(seg.to, this.kind);
        }
        if (seg.isSpring && this.kind !== 'discrete') {
            const elapsed = Math.max(0, t - seg.start);
            const e = solveSpring(elapsed, seg.springCfg);
            return interpolatePropValue(seg.from, seg.to, e, this.kind, this.initial);
        }
        return cloneValue(seg.to, this.kind);
    }
    /** Fluent choreography: animate from current compiled value at start time to `target`. */
    to(target, opts = {}) {
        return registerAction({
            kind: 'clip',
            prop: this,
            to: cloneValue(target, this.kind),
            duration: opts.duration,
            ease: opts.ease,
            delay: opts.delay,
        });
    }
    /** Fluent choreography: animate explicitly from `from` to `to`. */
    fromTo(from, to, opts = {}) {
        return registerAction({
            kind: 'clip',
            prop: this,
            from: cloneValue(from, this.kind),
            to: cloneValue(to, this.kind),
            duration: opts.duration,
            ease: opts.ease,
            delay: opts.delay,
        });
    }
    /** Fluent choreography: hold current value for `duration` seconds. */
    hold(duration) {
        return registerAction({
            kind: 'clip',
            prop: this,
            hold: true,
            duration: Math.max(0, duration),
        });
    }
    /** Imperatively sets the live value without mutating compiled timeline tracks. */
    set(value) {
        this.liveMode = true;
        this.liveTarget = null;
        this.encodeLiveValue(value, true);
    }
    /** Smoothly springs the live value toward `target` on `stepLive(dt)` without mutating timeline tracks. */
    springTo(target, config) {
        if (!this.liveMode) {
            const seed = this.at(this.activeTime);
            this.liveMode = true;
            this.encodeLiveValue(seed, true);
        }
        if (this.kind === 'discrete') {
            this.liveDiscrete = cloneValue(target, this.kind);
            this.liveTarget = null;
            return;
        }
        this.liveTarget = this.toChannels(target);
        this.liveSpringCfg = config
            ? {
                stiffness: config.stiffness ?? SPRING_PRESETS.spring.stiffness,
                damping: config.damping ?? SPRING_PRESETS.spring.damping,
                mass: config.mass ?? SPRING_PRESETS.spring.mass,
            }
            : SPRING_PRESETS.spring;
    }
    /** Advances live analytical springs by `dt` seconds (clamped to <= 0.05s for 60-340 Hz VSync safety). */
    stepLive(dt) {
        if (!this.liveMode || !this.liveTarget || this.kind === 'discrete')
            return;
        if (!Number.isFinite(dt) || dt <= 0)
            return;
        const clampedDt = clamp(dt, 0, 0.05);
        let allSettled = true;
        for (let i = 0; i < this.liveChannels.length; i++) {
            const [nextPos, nextVel] = stepSpringScalar(this.liveChannels[i], this.liveVel[i], this.liveTarget[i], clampedDt, this.liveSpringCfg);
            this.liveChannels[i] = nextPos;
            this.liveVel[i] = nextVel;
            if (nextVel !== 0 || nextPos !== this.liveTarget[i]) {
                allSettled = false;
            }
        }
        if (allSettled) {
            this.liveTarget = null;
        }
    }
    /** Exits live mode and returns to pure deterministic timeline evaluation. */
    resetLive() {
        this.liveMode = false;
        this.liveTarget = null;
        this.liveChannels = [];
        this.liveVel = [];
    }
    /** Seeks deterministic timeline evaluation to `t` seconds (clears live override). */
    seek(t) {
        this.activeTime = t;
        this.liveMode = false;
        this.liveTarget = null;
    }
    /** Updates initial value (used by layout helpers before timeline playback). */
    setInitial(value) {
        this.initial = cloneValue(value, this.kind);
        if (this.liveMode) {
            this.encodeLiveValue(value, true);
            this.liveTarget = null;
        }
    }
    getCompiledEnd() {
        return this.segments.length > 0 ? this.segments[this.segments.length - 1].end : 0;
    }
    clearTimeline() {
        this.segments = [];
    }
    /** Internal compiler hook: inserts a segment keeping segments sorted and non-overlapping without distorting truncated curves. */
    _appendSegment(seg) {
        const out = [];
        for (const existing of this.segments) {
            if (existing.end <= seg.start) {
                out.push(existing);
            }
            else if (existing.start < seg.start) {
                out.push({
                    ...existing,
                    end: seg.start,
                });
            }
            // Existing segments starting at or after `seg.start` are superseded by later choreography
        }
        out.push(seg);
        this.segments = out;
    }
    toChannels(v) {
        switch (this.kind) {
            case 'number':
                return [v];
            case 'vec2':
                return [...readVec2(v)];
            case 'vec3':
                return [...readVec3(v)];
            case 'color': {
                const [r, g, b, a, ha] = parseHexRgba01(v);
                if (ha)
                    this.liveColorHasAlpha = true;
                return rgbaToOklab(r, g, b, a);
            }
            default:
                return [];
        }
    }
    encodeLiveValue(v, zeroVelocity) {
        if (this.kind === 'discrete') {
            this.liveDiscrete = cloneValue(v, this.kind);
            return;
        }
        if (this.kind === 'color') {
            const [, , , , ha] = parseHexRgba01(v);
            this.liveColorHasAlpha = ha;
        }
        this.liveChannels = this.toChannels(v);
        if (zeroVelocity || this.liveVel.length !== this.liveChannels.length) {
            this.liveVel = new Array(this.liveChannels.length).fill(0);
        }
    }
    decodeLiveValue() {
        switch (this.kind) {
            case 'number':
                return this.liveChannels[0];
            case 'vec2':
                return writeVec2(this.initial, this.liveChannels[0], this.liveChannels[1]);
            case 'vec3':
                return writeVec3(this.initial, this.liveChannels[0], this.liveChannels[1], this.liveChannels[2]);
            case 'color':
                return oklabToHex(this.liveChannels[0], this.liveChannels[1], this.liveChannels[2], this.liveChannels[3], this.liveColorHasAlpha);
            case 'discrete':
            default:
                return cloneValue(this.liveDiscrete, this.kind);
        }
    }
}
function compileActionNode(action, startTime) {
    switch (action.kind) {
        case 'wait':
            return startTime + Math.max(0, action.duration);
        case 'deferred': {
            const resolved = action.resolve(startTime);
            return compileActionNode(resolved, startTime);
        }
        case 'at':
            return compileActionNode(action.action, Math.max(0, action.time));
        case 'chain': {
            let cursor = startTime;
            for (const child of action.actions) {
                cursor = compileActionNode(child, cursor);
            }
            return cursor;
        }
        case 'all': {
            let maxEnd = startTime;
            // Compile non-deferred actions first so deferred targets (e.g. camera.flyTo({ lookAt: node }))
            // can observe sibling animations running concurrently at destination time.
            const deferred = [];
            for (const child of action.actions) {
                if (child.kind === 'deferred') {
                    deferred.push(child);
                }
                else {
                    const end = compileActionNode(child, startTime);
                    if (end > maxEnd)
                        maxEnd = end;
                }
            }
            for (const child of deferred) {
                const end = compileActionNode(child, startTime);
                if (end > maxEnd)
                    maxEnd = end;
            }
            return maxEnd;
        }
        case 'stagger': {
            let maxEnd = startTime;
            const step = Math.max(0, action.delay);
            for (let i = 0; i < action.actions.length; i++) {
                const end = compileActionNode(action.actions[i], startTime + i * step);
                if (end > maxEnd)
                    maxEnd = end;
            }
            return maxEnd;
        }
        case 'clip': {
            const segStart = startTime + Math.max(0, action.delay ?? 0);
            const prop = action.prop;
            const fromVal = action.from !== undefined ? action.from : prop.at(segStart);
            if (action.hold) {
                const dur = Math.max(0, action.duration ?? 0);
                const segEnd = segStart + dur;
                prop._appendSegment({
                    start: segStart,
                    end: segEnd,
                    origEnd: segEnd,
                    from: fromVal,
                    to: fromVal,
                    ease: 'linear',
                    isSpring: false,
                    hold: true,
                });
                return segEnd;
            }
            const ease = action.ease ?? 'easeOutCubic';
            const { isSpring, cfg } = resolveEaseSpring(ease);
            const dur = resolveEaseDuration(ease, action.duration);
            const segEnd = segStart + dur;
            prop._appendSegment({
                start: segStart,
                end: segEnd,
                origEnd: segEnd,
                from: fromVal,
                to: action.to,
                ease,
                isSpring,
                springCfg: cfg,
            });
            return segEnd;
        }
    }
}
export function createDeferredAction(resolve) {
    return registerAction({ kind: 'deferred', resolve });
}
export function createAllAction(actions) {
    consumeChildren(actions);
    return registerAction({ kind: 'all', actions });
}
export function createAtAction(timeSec, actions) {
    consumeChildren(actions);
    const inner = actions.length === 1 ? actions[0] : { kind: 'all', actions };
    return registerAction({ kind: 'at', time: timeSec, action: inner });
}
export function createChainAction(actions) {
    consumeChildren(actions);
    return registerAction({ kind: 'chain', actions });
}
export function createWaitAction(durationSec) {
    return registerAction({ kind: 'wait', duration: durationSec });
}
/**
 * Runs a choreography builder callback and compiles all declared actions into deterministic `Prop<T>` tracks.
 * Supports both statement-style (`stage.act(({ chain }) => { chain(...); })`) and returning an `Action`.
 */
export function compileAct(fn, startTime = 0) {
    const collector = { roots: new Set() };
    const prevCollector = activeCollector;
    activeCollector = collector;
    const helpers = {
        at(timeSec, ...actions) {
            consumeChildren(actions);
            const inner = actions.length === 1 ? actions[0] : { kind: 'all', actions };
            return registerAction({ kind: 'at', time: timeSec, action: inner });
        },
        chain(...actions) {
            consumeChildren(actions);
            return registerAction({ kind: 'chain', actions });
        },
        all(...actions) {
            consumeChildren(actions);
            return registerAction({ kind: 'all', actions });
        },
        stagger(stepSec, actions, ...rest) {
            const list = Array.isArray(actions) ? actions : [actions, ...rest];
            consumeChildren(list);
            return registerAction({ kind: 'stagger', delay: stepSec, actions: list });
        },
        wait(durationSec) {
            return registerAction({ kind: 'wait', duration: durationSec });
        },
    };
    let returned;
    try {
        returned = fn(helpers);
    }
    finally {
        activeCollector = prevCollector;
    }
    let rootActions;
    if (Array.isArray(returned)) {
        rootActions = returned;
    }
    else if (returned) {
        rootActions = [returned];
    }
    else {
        rootActions = Array.from(collector.roots);
    }
    let maxEnd = startTime;
    for (const act of rootActions) {
        const end = compileActionNode(act, startTime);
        if (end > maxEnd)
            maxEnd = end;
    }
    return maxEnd;
}
//# sourceMappingURL=reactive.js.map