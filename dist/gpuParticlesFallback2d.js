import { evaluateGpuParticleTargetsAtStep, fnv1aHash, GPU_PARTICLE_FIXED_DT, GPU_PARTICLE_SHAPE_INDEX, GPU_PARTICLE_TARGET_FLOATS, hashU32, resolveGpuParticlesConfig, sampleGpuParticleTarget, } from './gpuParticlesSampler.js';
import { clamp } from './math.js';
import { parseHexRgb01 } from './webgpu.js';
export const FALLBACK_2D_MAX_PARTICLES = 4000;
const TAU = Math.PI * 2;
const CPU_SNAPSHOT_INTERVAL = 120;
const CPU_MAX_SNAPSHOTS = 8;
const fallbackCache = new Map();
export function clearGpuParticlesFallback2DCache() {
    fallbackCache.clear();
}
function hash01U32(x) {
    return (hashU32(x) & 0x00ffffff) / 16777216;
}
function hash2(ix, iy, seed) {
    const hx = Math.imul(ix | 0, 0x27d4eb2d) >>> 0;
    const hy = Math.imul(iy | 0, 0x165667b1) >>> 0;
    return hash01U32(((hx ^ hy) + (seed >>> 0)) >>> 0);
}
function valueNoise2D(px, py, seed) {
    const fx = Math.floor(px);
    const fy = Math.floor(py);
    const tx = px - fx;
    const ty = py - fy;
    const ux = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
    const uy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
    const a = hash2(fx, fy, seed);
    const b = hash2(fx + 1, fy, seed);
    const c = hash2(fx, fy + 1, seed);
    const d = hash2(fx + 1, fy + 1, seed);
    const m0 = a + (b - a) * ux;
    const m1 = c + (d - c) * ux;
    return (m0 + (m1 - m0) * uy) * 2 - 1;
}
function psiField(qx, qy, seed) {
    const n1 = valueNoise2D(qx, qy, seed);
    const n2 = valueNoise2D(qx * 2.03 + 17.3, qy * 2.03 - 11.7, (seed ^ 0x9e3779b9) >>> 0);
    return n1 + 0.45 * n2;
}
function curlNoise2D(x, y, scale, time, seed) {
    const qx = x * scale + time * 0.08;
    const qy = y * scale + time * 0.18;
    const eps = 0.015;
    const inv2Eps = 1 / (2 * eps);
    const dPsiDy = (psiField(qx, qy + eps, seed) - psiField(qx, qy - eps, seed)) * inv2Eps;
    const dPsiDx = (psiField(qx + eps, qy, seed) - psiField(qx - eps, qy, seed)) * inv2Eps;
    return [dPsiDy, -dPsiDx];
}
function smoothstep(e0, e1, x) {
    if (e1 <= e0)
        return x >= e1 ? 1 : 0;
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}
function samplePaletteRgb(palette, u) {
    if (palette.length === 0)
        return [1, 1, 1];
    if (palette.length === 1)
        return palette[0];
    const scaled = clamp(u, 0, 1) * (palette.length - 1);
    const i = Math.min(palette.length - 2, Math.floor(scaled));
    const f = scaled - i;
    const a = palette[i];
    const b = palette[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
function initCpuState(layerId, config, layerFrom, count, sig, assets) {
    const st = {
        sig,
        count,
        currentStep: 0,
        x: new Float32Array(count),
        y: new Float32Array(count),
        vx: new Float32Array(count),
        vy: new Float32Array(count),
        r: new Float32Array(count),
        g: new Float32Array(count),
        b: new Float32Array(count),
        a: new Float32Array(count),
        seed01: new Float32Array(count),
        rot: new Float32Array(count),
        angVel: new Float32Array(count),
        shapeId: new Uint8Array(count),
        isShard: new Uint8Array(count),
        sizeJitter: new Float32Array(count),
        speedSmooth: new Float32Array(count),
        lifePhase: new Float32Array(count),
        snapshots: [],
    };
    const eval0 = evaluateGpuParticleTargetsAtStep(config, layerFrom, 0);
    const currTarget = eval0.activeIdx >= 0 ? config.targets[eval0.activeIdx] : null;
    const sampled0 = sampleGpuParticleTarget(layerId, currTarget, config, assets, count).data;
    const initNearTarget = currTarget !== null &&
        (currTarget.kind === 'vortex' || currTarget.kind === 'ring' || currTarget.kind === 'figure8');
    const palRgb = eval0.palette.map(parseHexRgb01);
    const shardPalRgb = eval0.shardPalette.map(parseHexRgb01);
    const baseShape = GPU_PARTICLE_SHAPE_INDEX[config.shape] ?? 0;
    const shardPool = config.shardShapes.map((s) => GPU_PARTICLE_SHAPE_INDEX[s] ?? 3);
    const poolLen = Math.max(1, shardPool.length);
    const w = config.width;
    const h = config.height;
    const cx = eval0.targetCx;
    const cy = eval0.targetCy;
    const repR = config.repellerRadius;
    const seed = config.seed >>> 0;
    for (let i = 0; i < count; i++) {
        const h0 = hash01U32((seed ^ (Math.imul(i, 0x9e3779b9) + 1)) >>> 0);
        const h1 = hash01U32((seed ^ (Math.imul(i, 0x85ebca6b) + 17)) >>> 0);
        const h2 = hash01U32((seed ^ (Math.imul(i, 0xc2b2ae35) + 53)) >>> 0);
        const h3 = hash01U32((seed ^ (Math.imul(i, 0x27d4eb2f) + 97)) >>> 0);
        const h4 = hash01U32((seed ^ (Math.imul(i, 0x165667b1) + 131)) >>> 0);
        const tb = i * GPU_PARTICLE_TARGET_FLOATS;
        let px = 0;
        let py = 0;
        if (initNearTarget && sampled0[tb + 3] > 0.5) {
            const ja = h2 * TAU;
            const jr = h3 * 22;
            px = sampled0[tb] + Math.cos(ja) * jr;
            py = sampled0[tb + 1] + Math.sin(ja) * jr;
        }
        else if (repR > 1) {
            const ang = ((i + h0) / count) * TAU;
            const rMin = repR * 1.08;
            const rMax = Math.min(w, h) * 0.48;
            const rad = rMin + Math.pow(h1, 0.78) * Math.max(32, rMax - rMin);
            px = cx + Math.cos(ang) * rad * 1.15;
            py = cy + Math.sin(ang) * rad * 0.96;
        }
        else {
            px = w * (0.04 + h0 * 0.92);
            py = h * (0.04 + h1 * 0.92);
        }
        const dx = px - cx;
        const dy = py - cy;
        const r = Math.hypot(dx, dy);
        let vx = 0;
        let vy = 0;
        if (r > 1) {
            const spd = config.vortex * 0.35 * (0.65 + 0.7 * h3);
            vx = (-dy / r) * spd;
            vy = (dx / r) * spd;
        }
        const isShard = h4 < config.shardRatio ? 1 : 0;
        const shapeId = isShard
            ? shardPool[Math.floor(h2 * poolLen) % poolLen]
            : baseShape;
        let rgb;
        if (eval0.colorMode === 'source' && sampled0[tb + 3] > 0.5) {
            rgb = [sampled0[tb + 4], sampled0[tb + 5], sampled0[tb + 6]];
        }
        else if (isShard) {
            rgb = samplePaletteRgb(shardPalRgb, (h0 * 1.73) % 1);
        }
        else {
            rgb = samplePaletteRgb(palRgb, h0);
        }
        st.x[i] = px;
        st.y[i] = py;
        st.vx[i] = vx;
        st.vy[i] = vy;
        st.r[i] = rgb[0];
        st.g[i] = rgb[1];
        st.b[i] = rgb[2];
        st.a[i] = 1;
        st.seed01[i] = h0;
        st.rot[i] = h1 * TAU;
        st.angVel[i] = (h3 - 0.5) * 2.8;
        st.shapeId[i] = shapeId;
        st.isShard[i] = isShard;
        st.sizeJitter[i] = isShard ? 0.68 + h2 * 0.75 : 0.72 + h2 * 0.62;
        st.speedSmooth[i] = Math.hypot(vx, vy);
        st.lifePhase[i] = h1;
    }
    return st;
}
function captureCpuSnapshot(st, step) {
    if (st.snapshots.some((s) => s.step === step))
        return;
    if (st.snapshots.length >= CPU_MAX_SNAPSHOTS) {
        st.snapshots.shift();
    }
    st.snapshots.push({
        step,
        x: new Float32Array(st.x),
        y: new Float32Array(st.y),
        vx: new Float32Array(st.vx),
        vy: new Float32Array(st.vy),
        r: new Float32Array(st.r),
        g: new Float32Array(st.g),
        b: new Float32Array(st.b),
        a: new Float32Array(st.a),
        rot: new Float32Array(st.rot),
        speedSmooth: new Float32Array(st.speedSmooth),
        lifePhase: new Float32Array(st.lifePhase),
    });
}
function stepCpuSimulation(st, layerId, config, layerFrom, step, assets) {
    const dt = GPU_PARTICLE_FIXED_DT;
    const simTime = step * dt;
    const evalT = evaluateGpuParticleTargetsAtStep(config, layerFrom, step);
    const currTarget = evalT.activeIdx >= 0 ? config.targets[evalT.activeIdx] : null;
    const prevTarget = evalT.prevIdx >= 0 ? config.targets[evalT.prevIdx] : null;
    const currData = sampleGpuParticleTarget(layerId, currTarget, config, assets, st.count).data;
    const prevData = prevTarget
        ? sampleGpuParticleTarget(layerId, prevTarget, config, assets, st.count).data
        : currData;
    const palRgb = evalT.palette.map(parseHexRgb01);
    const shardPalRgb = evalT.shardPalette.map(parseHexRgb01);
    const springLock = clamp(evalT.springEnvelope * evalT.springStrengthScale, 0, 1);
    const isTightTarget = evalT.springStrengthScale > 0.85;
    const flowDamp = isTightTarget
        ? 1 - 0.96 * springLock
        : clamp(1 - 0.52 * evalT.springEnvelope * Math.min(1, evalT.springStrengthScale * 1.8), 0.58, 1);
    const dragMul = Math.exp(-config.drag * dt);
    const w = config.width;
    const h = config.height;
    const rxBound = Math.max(64, w * 0.47);
    const ryBound = Math.max(64, h * 0.47);
    const effRepR = evalT.activeInnerRadius;
    const voidGate = 1 - smoothstep(0.35, 0.76, springLock);
    const kBase = config.springStiffness * evalT.springEnvelope * evalT.springStrengthScale;
    const dampScale = isTightTarget ? 1.0 : 0.28;
    const seed = config.seed >>> 0;
    const padX = w * 0.32;
    const padY = h * 0.32;
    for (let i = 0; i < st.count; i++) {
        let px = st.x[i];
        let py = st.y[i];
        let vx = st.vx[i];
        let vy = st.vy[i];
        const s01 = st.seed01[i];
        const isShard = st.isShard[i] !== 0;
        const tb = i * GPU_PARTICLE_TARGET_FLOATS;
        let ax = 0;
        let ay = 0;
        // 1. Curl noise
        const isOuterDust = !isTightTarget && s01 > 0.85;
        const [cxN, cyN] = curlNoise2D(px, py, config.curlScale, simTime, seed);
        const dustCurl = isOuterDust ? 1.18 : 1.0;
        ax += cxN * config.curlStrength * flowDamp * dustCurl;
        ay += cyN * config.curlStrength * flowDamp * dustCurl;
        // 2. Vortex & outer containment
        const dx = px - evalT.targetCx;
        const dy = py - evalT.targetCy;
        const rCenter = Math.hypot(dx, dy);
        const invR = 1 / Math.max(rCenter, 1);
        if (Math.abs(config.vortex) > 0.01) {
            const falloff = smoothstep(12, 96, rCenter) / (1 + rCenter * 0.002);
            ax += (-dy * invR) * config.vortex * falloff * flowDamp;
            ay += (dx * invR) * config.vortex * falloff * flowDamp;
        }
        const dustExpand = isOuterDust ? 1.48 : 1.0;
        const normE = Math.hypot(dx / (rxBound * dustExpand), dy / (ryBound * dustExpand));
        if (normE > 1 && springLock < 0.7 && rCenter > 1) {
            const fPull = (normE - 1) * (isOuterDust ? 220 : 680) * (1 - springLock);
            ax += (-dx * invR) * fPull;
            ay += (-dy * invR) * fPull;
        }
        // 3. Central repeller void
        if (effRepR > 1 && config.repellerStrength > 0.1 && springLock < 0.78) {
            const outerVoid = effRepR * 1.45;
            if (rCenter < outerVoid) {
                const push = smoothstep(outerVoid, effRepR * 0.55, rCenter) * config.repellerStrength * voidGate;
                const rxDir = rCenter > 0.5 ? dx * invR : Math.cos(s01 * TAU);
                const ryDir = rCenter > 0.5 ? dy * invR : Math.sin(s01 * TAU);
                ax += rxDir * push;
                ay += ryDir * push;
            }
        }
        // 4. Target spring-damper
        if (evalT.springEnvelope > 0.001 && evalT.springStrengthScale > 0.001 && currData[tb + 3] > 0.5) {
            let tx = currData[tb];
            let ty = currData[tb + 1];
            if (prevData[tb + 3] > 0.5) {
                tx = prevData[tb] + (tx - prevData[tb]) * evalT.targetBlend;
                ty = prevData[tb + 1] + (ty - prevData[tb + 1]) * evalT.targetBlend;
            }
            const kEff = kBase * (isTightTarget ? 1 + 1.6 * smoothstep(0.75, 1.0, springLock) : isOuterDust ? 0.28 : 1.0);
            const cSpring = 2 * Math.sqrt(Math.max(0.01, kEff)) * config.springDamping * dampScale;
            ax += (tx - px) * kEff - vx * cSpring * evalT.springEnvelope;
            ay += (ty - py) * kEff - vy * cSpring * evalT.springEnvelope;
        }
        // 5. One-shot burst impulse
        if (evalT.burstKind > 0 && evalT.burstImpulse > 0.1) {
            const dbx = px - evalT.burstCx;
            const dby = py - evalT.burstCy;
            const rb = Math.hypot(dbx, dby);
            const bRand = hash01U32((seed ^ Math.imul(i, 0x9e3779b9) ^ Math.imul(step, 0x85ebca6b)) >>> 0);
            const rdx = rb > 1 ? dbx / rb : Math.cos(s01 * TAU);
            const rdy = rb > 1 ? dby / rb : Math.sin(s01 * TAU);
            if (evalT.burstKind === 1) {
                vx += (rdx * (0.62 + 0.76 * bRand) + cxN * 0.42) * evalT.burstImpulse;
                vy += (rdy * (0.62 + 0.76 * bRand) + cyN * 0.42) * evalT.burstImpulse;
            }
            else {
                vx += (-rdy * (0.72 + 0.56 * bRand) + rdx * 0.28) * evalT.burstImpulse;
                vy += (rdx * (0.72 + 0.56 * bRand) + rdy * 0.28) * evalT.burstImpulse;
            }
        }
        // 6. Gravity & micro-turbulence
        ay += config.gravity * (1 - 0.86 * springLock);
        if (config.turbulence > 0.05) {
            const jx = hash01U32((Math.imul(i, 0x27d4eb2d) ^ Math.imul(step, 0x9e3779b9) ^ seed) >>> 0) * 2 - 1;
            const jy = hash01U32((Math.imul(i, 0x165667b1) ^ Math.imul(step, 0xc2b2ae35) ^ (seed + 37)) >>> 0) * 2 - 1;
            const tm = config.turbulence * (1 - 0.75 * springLock);
            ax += jx * tm;
            ay += jy * tm;
        }
        // 7. Integrate
        vx = (vx + ax * dt) * dragMul;
        vy = (vy + ay * dt) * dragMul;
        let spd = Math.hypot(vx, vy);
        if (spd > 2400) {
            const s = 2400 / spd;
            vx *= s;
            vy *= s;
            spd = 2400;
        }
        px += vx * dt;
        py += vy * dt;
        if (px < -padX) {
            px = -padX;
            vx = Math.abs(vx) * 0.4;
        }
        else if (px > w + padX) {
            px = w + padX;
            vx = -Math.abs(vx) * 0.4;
        }
        if (py < -padY) {
            py = -padY;
            vy = Math.abs(vy) * 0.4;
        }
        else if (py > h + padY) {
            py = h + padY;
            vy = -Math.abs(vy) * 0.4;
        }
        const curlCross = vx * cyN - vy * cxN;
        st.rot[i] += (st.angVel[i] + clamp(curlCross * 0.002, -4, 4)) * dt;
        const speedSmooth = st.speedSmooth[i] + (spd - st.speedSmooth[i]) * 0.14;
        const lifePhase = st.lifePhase[i] + dt;
        // 8. Color update
        let tr = st.r[i];
        let tg = st.g[i];
        let tbC = st.b[i];
        let ta = st.a[i];
        if (evalT.colorMode === 'source' && currData[tb + 3] > 0.5) {
            const mr = clamp(dt * 7.5 + evalT.springEnvelope * 0.22, 0.04, 1);
            tr += (currData[tb + 4] - tr) * mr;
            tg += (currData[tb + 5] - tg) * mr;
            tbC += (currData[tb + 6] - tbC) * mr;
            ta += (currData[tb + 7] - ta) * mr;
        }
        else if (evalT.colorMode === 'velocity') {
            const tv = clamp(speedSmooth / 520, 0, 1);
            const base = samplePaletteRgb(palRgb, tv);
            const hot = smoothstep(0.62, 1.0, tv) * 0.55;
            const mr = clamp(dt * 8, 0.02, 1);
            tr += (base[0] + (1 - base[0]) * hot - tr) * mr;
            tg += (base[1] + (0.98 - base[1]) * hot - tg) * mr;
            tbC += (base[2] + (0.93 - base[2]) * hot - tbC) * mr;
            ta = 1;
        }
        else {
            const targetRgb = isShard
                ? samplePaletteRgb(shardPalRgb, (s01 * 1.73 + lifePhase * 0.05) % 1)
                : samplePaletteRgb(palRgb, clamp((speedSmooth / 460) * 0.62 + s01 * 0.38, 0, 1));
            const mr = clamp(dt * 6.5, 0.02, 1);
            tr += (targetRgb[0] - tr) * mr;
            tg += (targetRgb[1] - tg) * mr;
            tbC += (targetRgb[2] - tbC) * mr;
            ta = 1;
        }
        st.x[i] = px;
        st.y[i] = py;
        st.vx[i] = vx;
        st.vy[i] = vy;
        st.r[i] = tr;
        st.g[i] = tg;
        st.b[i] = tbC;
        st.a[i] = ta;
        st.speedSmooth[i] = speedSmooth;
        st.lifePhase[i] = lifePhase;
    }
}
function drawWireframeShape2D(ctx, shapeId, x, y, rad, rot, strokeRatio, colorCss) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.strokeStyle = colorCss;
    ctx.lineWidth = Math.max(1, rad * strokeRatio * 1.4);
    ctx.beginPath();
    if (shapeId === 3) {
        // tri
        const r = rad * 0.85;
        for (let k = 0; k < 3; k++) {
            const a = -Math.PI / 2 + (k * TAU) / 3;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (k === 0)
                ctx.moveTo(px, py);
            else
                ctx.lineTo(px, py);
        }
        ctx.closePath();
    }
    else if (shapeId === 4) {
        // square
        const s = rad * 0.65;
        ctx.rect(-s, -s, s * 2, s * 2);
    }
    else if (shapeId === 5) {
        // diamond
        const s = rad * 0.82;
        ctx.moveTo(0, -s);
        ctx.lineTo(s, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s, 0);
        ctx.closePath();
    }
    else if (shapeId === 6) {
        // ring
        ctx.arc(0, 0, rad * 0.72, 0, TAU);
    }
    else {
        // cross
        const s = rad * 0.75;
        ctx.moveTo(-s, 0);
        ctx.lineTo(s, 0);
        ctx.moveTo(0, -s);
        ctx.lineTo(0, s);
    }
    ctx.stroke();
    ctx.restore();
}
/**
 * Deterministic Canvas 2D fallback renderer for `type: 'gpuParticles'` when WebGPU is unavailable.
 * Caps particle count at `Math.min(count, 4000)` and runs the identical 120 Hz fixed-step physics.
 */
export function renderGpuParticlesFallback2D(ctx, layer, tSec, sceneW, sceneH, assets) {
    const layerFrom = layer.from ?? 0;
    const config = resolveGpuParticlesConfig(layer, sceneW, sceneH);
    const count = Math.min(config.count, FALLBACK_2D_MAX_PARTICLES);
    const targetStep = Math.max(0, Math.round((tSec - layerFrom) * 120));
    const sig = fnv1aHash(JSON.stringify({
        id: layer.id,
        from: layerFrom,
        count,
        w: config.width,
        h: config.height,
        seed: config.seed,
        preset: config.preset,
        curl: config.curlStrength,
        vortex: config.vortex,
        targets: config.targets.map((t) => `${t.at}:${t.kind}:${t.text ?? ''}:${t.assetId ?? ''}`),
    }));
    let st = fallbackCache.get(layer.id);
    if (!st || st.sig !== sig) {
        st = initCpuState(layer.id, config, layerFrom, count, sig, assets);
        fallbackCache.set(layer.id, st);
    }
    if (targetStep < st.currentStep) {
        let bestSnap = null;
        for (const snap of st.snapshots) {
            if (snap.step <= targetStep && (!bestSnap || snap.step > bestSnap.step)) {
                bestSnap = snap;
            }
        }
        if (bestSnap) {
            st.x.set(bestSnap.x);
            st.y.set(bestSnap.y);
            st.vx.set(bestSnap.vx);
            st.vy.set(bestSnap.vy);
            st.r.set(bestSnap.r);
            st.g.set(bestSnap.g);
            st.b.set(bestSnap.b);
            st.a.set(bestSnap.a);
            st.rot.set(bestSnap.rot);
            st.speedSmooth.set(bestSnap.speedSmooth);
            st.lifePhase.set(bestSnap.lifePhase);
            st.currentStep = bestSnap.step;
        }
        else {
            st = initCpuState(layer.id, config, layerFrom, count, sig, assets);
            fallbackCache.set(layer.id, st);
        }
    }
    // Cap single-call catch-up steps in fallback to keep CPU responsive while deterministic for typical scenes
    const maxSteps = Math.min(targetStep, st.currentStep + 1440);
    for (let s = st.currentStep + 1; s <= maxSteps; s++) {
        stepCpuSimulation(st, layer.id, config, layerFrom, s, assets);
        if (s % CPU_SNAPSHOT_INTERVAL === 0) {
            captureCpuSnapshot(st, s);
        }
    }
    st.currentStep = maxSteps;
    ctx.save();
    const baseAlpha = ctx.globalAlpha;
    if (config.blend === 'additive') {
        ctx.globalCompositeOperation = 'lighter';
    }
    ctx.lineCap = 'round';
    const microAlphaScale = config.blend === 'additive' ? 0.72 : 0.92;
    for (let i = 0; i < st.count; i++) {
        const px = st.x[i];
        const py = st.y[i];
        const r255 = Math.round(clamp(st.r[i], 0, 1) * 255);
        const g255 = Math.round(clamp(st.g[i], 0, 1) * 255);
        const b255 = Math.round(clamp(st.b[i], 0, 1) * 255);
        const isShard = st.isShard[i] !== 0;
        const shapeId = st.shapeId[i];
        const rad = (isShard ? config.shardSize : config.size) * st.sizeJitter[i];
        const alpha = clamp(st.a[i] * (isShard ? 0.95 : microAlphaScale) * baseAlpha, 0, 1);
        if (alpha <= 0.01)
            continue;
        const css = `rgba(${r255},${g255},${b255},${alpha.toFixed(3)})`;
        if (shapeId >= 3) {
            drawWireframeShape2D(ctx, shapeId, px, py, rad, st.rot[i], config.shardStroke, css);
        }
        else if (shapeId === 0) {
            // Velocity-stretched spark line
            const vx = st.vx[i];
            const vy = st.vy[i];
            const spd = Math.hypot(vx, vy);
            const halfLen = rad * clamp(1 + spd * config.stretch * 0.004, 1, 8.5);
            const dx = spd > 6 ? (vx / spd) * halfLen : Math.cos(st.rot[i]) * halfLen;
            const dy = spd > 6 ? (vy / spd) * halfLen : Math.sin(st.rot[i]) * halfLen;
            ctx.strokeStyle = css;
            ctx.lineWidth = Math.max(1, rad * 1.45);
            ctx.beginPath();
            ctx.moveTo(px - dx, py - dy);
            ctx.lineTo(px + dx, py + dy);
            ctx.stroke();
        }
        else {
            // dot or soft disc
            ctx.fillStyle = css;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(0.8, rad * (shapeId === 2 ? 1.35 : 0.95)), 0, TAU);
            ctx.fill();
        }
    }
    ctx.restore();
}
//# sourceMappingURL=gpuParticlesFallback2d.js.map