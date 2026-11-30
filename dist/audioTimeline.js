import { clamp } from './math.js';
import { evalAnimatable, evalCamera } from './timeline.js';
import { resolveSceneShaderAtTime, resolveShaderPreset } from './webgpu.js';
export const AUDIO_HEADER_FLOATS = 20;
export const AUDIO_CTRL_FLOATS = 16;
export const AUDIO_EVENT_FLOATS = 8;
export const AUDIO_BED_FLOATS = 8;
export const AUDIO_CONTROL_RATE_HZ = 100;
export const AUDIO_BIN_SECONDS = 0.25;
export const AUDIO_HALO_SECONDS = 0.125;
export const AUDIO_EVENT_KIND = {
    clickDown: 0,
    clickUp: 1,
    dragTick: 2,
    keyChar: 3,
    keySpace: 4,
    keyReturn: 5,
    keycapPress: 6,
    slashWhoosh: 7,
    drawTick: 8,
    flashImpact: 9,
    pixelHudBlip: 10,
    focusServo: 11,
    keyUp: 12,
    shaderCue: 13,
};
export const AUDIO_BED_KIND = {
    fire: 0,
    smoke: 1,
    embers: 2,
    spores: 3,
    aura: 4,
    rain: 5,
    snow: 6,
    torch: 7,
    beam: 8,
    shadow: 9,
};
const AUDIO_PROFILE_TABLE = {
    clean: {
        styleId: 0,
        warmth: 0.04,
        bitcrush: 0,
        lowpassHz: 19000,
        crtHum: 0,
        filmFlutter: 0,
        roomAir: 0.02,
        reverb: 0.05,
        subAir: 0.0,
        highSpark: 0,
        tiltShiftBand: 0,
        stereoWidth: 1.0,
    },
    cinema: {
        styleId: 1,
        warmth: 0.22,
        bitcrush: 0,
        lowpassHz: 13200,
        crtHum: 0,
        filmFlutter: 0.03,
        roomAir: 0.14,
        reverb: 0.34,
        subAir: 0.22,
        highSpark: 0,
        tiltShiftBand: 0,
        stereoWidth: 1.26,
    },
    anamorphic: {
        styleId: 2,
        warmth: 0.16,
        bitcrush: 0,
        lowpassHz: 17600,
        crtHum: 0,
        filmFlutter: 0.02,
        roomAir: 0.16,
        reverb: 0.32,
        subAir: 0.18,
        highSpark: 0.28,
        tiltShiftBand: 0,
        stereoWidth: 1.42,
    },
    tiltShift: {
        styleId: 3,
        warmth: 0.12,
        bitcrush: 0,
        lowpassHz: 10500,
        crtHum: 0,
        filmFlutter: 0.0,
        roomAir: 0.16,
        reverb: 0.14,
        subAir: 0.0,
        highSpark: 0.05,
        tiltShiftBand: 0.92,
        stereoWidth: 0.56,
    },
    editorial: {
        styleId: 4,
        warmth: 0.36,
        bitcrush: 0,
        lowpassHz: 14400,
        crtHum: 0,
        filmFlutter: 0.62,
        roomAir: 0.18,
        reverb: 0.16,
        subAir: 0.04,
        highSpark: 0.16,
        tiltShiftBand: 0,
        stereoWidth: 0.92,
    },
    hd2d: {
        styleId: 5,
        warmth: 0.22,
        bitcrush: 0.22,
        lowpassHz: 16400,
        crtHum: 0,
        filmFlutter: 0.03,
        roomAir: 0.24,
        reverb: 0.44,
        subAir: 0.12,
        highSpark: 0.32,
        tiltShiftBand: 0.34,
        stereoWidth: 1.2,
    },
    crt16: {
        styleId: 6,
        warmth: 0.42,
        bitcrush: 0.56,
        lowpassHz: 6800,
        crtHum: 0.62,
        filmFlutter: 0.02,
        roomAir: 0.1,
        reverb: 0.12,
        subAir: 0.04,
        highSpark: 0,
        tiltShiftBand: 0,
        stereoWidth: 0.78,
    },
    gothic16: {
        styleId: 7,
        warmth: 0.36,
        bitcrush: 0.28,
        lowpassHz: 11400,
        crtHum: 0.08,
        filmFlutter: 0.04,
        roomAir: 0.26,
        reverb: 0.62,
        subAir: 0.46,
        highSpark: 0.08,
        tiltShiftBand: 0,
        stereoWidth: 1.28,
    },
    manhwa: {
        styleId: 8,
        warmth: 0.16,
        bitcrush: 0.05,
        lowpassHz: 18200,
        crtHum: 0,
        filmFlutter: 0.08,
        roomAir: 0.18,
        reverb: 0.32,
        subAir: 0.18,
        highSpark: 0.72,
        tiltShiftBand: 0,
        stereoWidth: 1.32,
    },
    cel90s: {
        styleId: 9,
        warmth: 0.44,
        bitcrush: 0.08,
        lowpassHz: 11800,
        crtHum: 0,
        filmFlutter: 0.66,
        roomAir: 0.2,
        reverb: 0.26,
        subAir: 0.12,
        highSpark: 0.18,
        tiltShiftBand: 0,
        stereoWidth: 0.98,
    },
    olympus: {
        styleId: 10,
        warmth: 0.32,
        bitcrush: 0.08,
        lowpassHz: 13200,
        crtHum: 0,
        filmFlutter: 0.05,
        roomAir: 0.24,
        reverb: 0.56,
        subAir: 0.42,
        highSpark: 0.18,
        tiltShiftBand: 0,
        stereoWidth: 1.28,
    },
    retro: {
        styleId: 11,
        warmth: 0.36,
        bitcrush: 0.44,
        lowpassHz: 8600,
        crtHum: 0.46,
        filmFlutter: 0.06,
        roomAir: 0.12,
        reverb: 0.15,
        subAir: 0.05,
        highSpark: 0,
        tiltShiftBand: 0,
        stereoWidth: 0.86,
    },
};
export const ALL_AUDIO_SHADER_PRESETS = [
    'auto',
    'clean',
    'cinema',
    'tiltShift',
    'editorial',
    'hd2d',
    'crt16',
    'gothic16',
    'anamorphic',
    'manhwa',
    'cel90s',
    'olympus',
    'retro',
];
const VISUAL_TO_AUDIO_MAP = {
    clean: 'clean',
    studio: 'clean',
    cinema: 'cinema',
    anamorphic: 'anamorphic',
    tiltShift: 'tiltShift',
    editorial: 'editorial',
    retro: 'retro',
    hd2d: 'hd2d',
    crt16: 'crt16',
    gothic16: 'gothic16',
    indiePixel: 'hd2d',
    cel90s: 'cel90s',
    manhwa: 'manhwa',
    olympus: 'olympus',
    pixel16: 'crt16',
    pico8: 'crt16',
    gameboy: 'crt16',
    anime: 'manhwa',
    animeNoir: 'cel90s',
};
export function parseAudioShaderPresetSpec(spec) {
    const valid = new Set(ALL_AUDIO_SHADER_PRESETS);
    const parts = spec
        .split(/[+,]/)
        .map((s) => s.trim())
        .filter((s) => valid.has(s));
    const unique = Array.from(new Set(parts));
    if (unique.length === 0)
        return { preset: 'auto' };
    if (unique.length === 1)
        return { preset: unique[0] };
    return { preset: unique[0], presets: unique };
}
export function isSceneAudioEnabled(scene, audioOption) {
    if (audioOption === false)
        return false;
    if (audioOption === true)
        return true;
    if (audioOption && typeof audioOption === 'object') {
        if (audioOption.enabled === false)
            return false;
        if (audioOption.enabled === true)
            return true;
        return scene.audio?.enabled !== false;
    }
    return scene.audio?.enabled === true;
}
export function mergeAudioConfig(scene, override) {
    const base = scene.audio ?? {};
    const ov = typeof override === 'object' && override !== null ? override : {};
    const rawPresets = [];
    const ovList = ov.presets;
    const baseList = base.presets;
    if (ov.preset)
        rawPresets.push(ov.preset);
    if (Array.isArray(ovList)) {
        for (const p of ovList) {
            if (!rawPresets.includes(p))
                rawPresets.push(p);
        }
    }
    if (rawPresets.length === 0) {
        if (base.preset)
            rawPresets.push(base.preset);
        if (Array.isArray(baseList)) {
            for (const p of baseList) {
                if (!rawPresets.includes(p))
                    rawPresets.push(p);
            }
        }
    }
    if (rawPresets.length === 0)
        rawPresets.push('auto');
    const enabled = typeof override === 'boolean'
        ? override
        : ov.enabled !== undefined
            ? ov.enabled
            : base.enabled ?? false;
    return {
        enabled,
        preset: rawPresets[0],
        presets: rawPresets,
        masterGain: clamp(ov.masterGain ?? base.masterGain ?? 0.85, 0, 1.5),
        shaderGain: clamp(ov.shaderGain ?? base.shaderGain ?? 1.0, 0, 1.5),
        clickGain: clamp(ov.clickGain ?? base.clickGain ?? 1.0, 0, 1.5),
        keyboardGain: clamp(ov.keyboardGain ?? base.keyboardGain ?? 1.0, 0, 1.5),
        particleGain: clamp(ov.particleGain ?? base.particleGain ?? 1.0, 0, 1.5),
        motionGain: clamp(ov.motionGain ?? base.motionGain ?? 1.0, 0, 1.5),
        warmth: ov.warmth ?? base.warmth ?? -1,
        bitcrush: ov.bitcrush ?? base.bitcrush ?? -1,
        lowpassHz: ov.lowpassHz ?? base.lowpassHz ?? -1,
        reverb: ov.reverb ?? base.reverb ?? -1,
        stereoWidth: ov.stereoWidth ?? base.stereoWidth ?? -1,
        sampleRate: Math.round(clamp(ov.sampleRate ?? base.sampleRate ?? 48000, 16000, 96000)),
    };
}
function mergeAudioProfiles(profiles) {
    if (profiles.length === 0)
        return { ...AUDIO_PROFILE_TABLE.clean };
    const acc = { ...profiles[0] };
    for (let i = 1; i < profiles.length; i++) {
        const p = profiles[i];
        acc.styleId = p.styleId;
        acc.warmth = Math.max(acc.warmth, p.warmth);
        acc.bitcrush = Math.max(acc.bitcrush, p.bitcrush);
        acc.lowpassHz = Math.min(acc.lowpassHz, p.lowpassHz);
        acc.crtHum = Math.max(acc.crtHum, p.crtHum);
        acc.filmFlutter = Math.max(acc.filmFlutter, p.filmFlutter);
        acc.roomAir = Math.max(acc.roomAir, p.roomAir);
        acc.reverb = Math.max(acc.reverb, p.reverb);
        acc.subAir = Math.max(acc.subAir, p.subAir);
        acc.highSpark = Math.max(acc.highSpark, p.highSpark);
        acc.tiltShiftBand = Math.max(acc.tiltShiftBand, p.tiltShiftBand);
        acc.stereoWidth = Math.max(acc.stereoWidth, p.stereoWidth);
    }
    return acc;
}
function lerpProfile(a, b, t) {
    const u = clamp(t, 0, 1);
    const mix = (x, y) => x + (y - x) * u;
    return {
        styleId: u >= 0.5 ? b.styleId : a.styleId,
        warmth: mix(a.warmth, b.warmth),
        bitcrush: mix(a.bitcrush, b.bitcrush),
        lowpassHz: mix(a.lowpassHz, b.lowpassHz),
        crtHum: mix(a.crtHum, b.crtHum),
        filmFlutter: mix(a.filmFlutter, b.filmFlutter),
        roomAir: mix(a.roomAir, b.roomAir),
        reverb: mix(a.reverb, b.reverb),
        subAir: mix(a.subAir, b.subAir),
        highSpark: mix(a.highSpark, b.highSpark),
        tiltShiftBand: mix(a.tiltShiftBand, b.tiltShiftBand),
        stereoWidth: mix(a.stereoWidth, b.stereoWidth),
    };
}
function visualPresetsToAudioProfile(visualPresets) {
    const profiles = visualPresets.map((vp) => {
        const mapped = VISUAL_TO_AUDIO_MAP[vp] ?? 'clean';
        return AUDIO_PROFILE_TABLE[mapped];
    });
    return mergeAudioProfiles(profiles);
}
/**
 * Resolves the active Audio Shader DSP profile at timestamp `tSec`,
 * automatically tracking visual `[shader]` and `[[shaderCues]]` (including fade crossfades)
 * when preset is `'auto'`, or combining explicit `[audio]` presets.
 */
export function resolveSceneAudioAtTime(scene, tSec, audioOverride, shaderOverride) {
    const cfg = mergeAudioConfig(scene, audioOverride);
    const hasAuto = cfg.presets.includes('auto');
    const explicitPresets = cfg.presets.filter((p) => p !== 'auto');
    let resolved;
    if (hasAuto) {
        // Check if visual cues are currently crossfading (`fade > 0`)
        const cues = scene.shaderCues;
        let cueProfile = null;
        if (!shaderOverride && Array.isArray(cues) && cues.length > 0) {
            const ordered = [...cues].sort((a, b) => a.start - b.start);
            let activeIdx = -1;
            for (let i = 0; i < ordered.length; i++) {
                const c = ordered[i];
                if (tSec >= c.start && (c.end === undefined || tSec < c.end)) {
                    activeIdx = i;
                }
            }
            if (activeIdx >= 0) {
                const curCue = ordered[activeIdx];
                const prevCue = activeIdx > 0 ? ordered[activeIdx - 1] : undefined;
                const curResolved = resolveShaderPreset(curCue);
                const curAudio = visualPresetsToAudioProfile(curResolved.presets);
                if (curCue.fade && curCue.fade > 0 && tSec < curCue.start + curCue.fade) {
                    const prevRes = resolveShaderPreset(prevCue ?? scene.shader);
                    const prevAudio = visualPresetsToAudioProfile(prevRes.presets);
                    cueProfile = lerpProfile(prevAudio, curAudio, (tSec - curCue.start) / curCue.fade);
                }
                else {
                    cueProfile = curAudio;
                }
            }
        }
        if (!cueProfile) {
            const vis = resolveSceneShaderAtTime(scene, tSec, shaderOverride).shader;
            cueProfile = visualPresetsToAudioProfile(vis.presets);
        }
        resolved =
            explicitPresets.length > 0
                ? mergeAudioProfiles([
                    cueProfile,
                    ...explicitPresets.map((p) => AUDIO_PROFILE_TABLE[p]),
                ])
                : cueProfile;
    }
    else {
        resolved = mergeAudioProfiles(explicitPresets.map((p) => AUDIO_PROFILE_TABLE[p]));
    }
    if (cfg.warmth >= 0)
        resolved.warmth = clamp(cfg.warmth, 0, 1);
    if (cfg.bitcrush >= 0)
        resolved.bitcrush = clamp(cfg.bitcrush, 0, 1);
    if (cfg.lowpassHz >= 0)
        resolved.lowpassHz = clamp(cfg.lowpassHz, 1200, 20000);
    if (cfg.reverb >= 0)
        resolved.reverb = clamp(cfg.reverb, 0, 1);
    if (cfg.stereoWidth >= 0)
        resolved.stereoWidth = clamp(cfg.stereoWidth, 0, 1.5);
    return resolved;
}
function hashFloat(str, salt = 0) {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 10000) / 10000;
}
function panForWorldX(scene, worldX, tSec, fixed) {
    let screenX = worldX;
    if (!fixed) {
        const cam = evalCamera(scene, clamp(tSec, 0, scene.duration));
        screenX = (worldX - cam.x) * cam.zoom + scene.width * 0.5;
    }
    const norm = (screenX / Math.max(1, scene.width)) * 2 - 1;
    return clamp(norm * 0.85, -0.85, 0.85);
}
function measureStackChildExtent(layer, t) {
    if ('width' in layer && 'height' in layer) {
        return {
            w: evalAnimatable(layer.width, t, 0),
            h: evalAnimatable(layer.height, t, 0),
        };
    }
    if (layer.type === 'circle') {
        const d = evalAnimatable(layer.radius, t, 16) * 2;
        return { w: d, h: d };
    }
    if (layer.type === 'text') {
        return { w: 220, h: layer.fontSize * (layer.lineHeight ?? 1.2) };
    }
    return { w: 120, h: 48 };
}
function extractLayerEventsAndBeds(scene, layers, ox, oy, scaleX, scaleY, timeShift, parentFrom, parentTo, parentFixed, events, beds) {
    for (let idx = 0; idx < layers.length; idx++) {
        const layer = layers[idx];
        const from = Math.max(0, parentFrom, (layer.from ?? 0) + timeShift);
        const to = Math.min(scene.duration, parentTo, (layer.to ?? scene.duration) + timeShift);
        if (to <= from)
            continue;
        const fixed = parentFixed || Boolean(layer.fixed);
        const lx = typeof layer.x === 'number' ? layer.x : evalAnimatable(layer.x, from, 0);
        const ly = typeof layer.y === 'number' ? layer.y : evalAnimatable(layer.y, from, 0);
        const ls = typeof layer.scale === 'number' ? layer.scale : evalAnimatable(layer.scale, from, 1);
        const lsx = layer.scaleX !== undefined ? evalAnimatable(layer.scaleX, from, ls) : ls;
        const lsy = layer.scaleY !== undefined ? evalAnimatable(layer.scaleY, from, ls) : ls;
        const wx = ox + lx * scaleX;
        const wy = oy + ly * scaleY;
        const sx = scaleX * lsx;
        const sy = scaleY * lsy;
        if (layer.type === 'group') {
            const gl = layer;
            const stag = gl.staggerDelay ?? 0;
            for (let c = 0; c < gl.children.length; c++) {
                extractLayerEventsAndBeds(scene, [gl.children[c]], wx, wy, sx, sy, timeShift + c * stag, from, to, fixed, events, beds);
            }
            continue;
        }
        if (layer.type === 'stack') {
            const sl = layer;
            const dir = sl.direction ?? 'column';
            const gap = sl.gap ?? 16;
            const pad = sl.padding ?? 0;
            const stag = sl.staggerDelay ?? 0;
            let offset = pad;
            for (let c = 0; c < sl.children.length; c++) {
                const child = sl.children[c];
                const childT = from + c * stag;
                const ext = measureStackChildExtent(child, childT - timeShift);
                const cx = wx + (dir === 'row' ? offset * sx : pad * sx);
                const cy = wy + (dir === 'row' ? pad * sy : offset * sy);
                extractLayerEventsAndBeds(scene, [child], cx, cy, sx, sy, timeShift + c * stag, from, to, fixed, events, beds);
                offset += (dir === 'row' ? ext.w : ext.h) + gap;
            }
            continue;
        }
        if (layer.type === 'cursor') {
            const cl = layer;
            let prevClickT = -1;
            for (let w = 0; w < cl.waypoints.length; w++) {
                const wp = cl.waypoints[w];
                const wt = wp.t + timeShift;
                if (wt < from - 0.02 || wt > to + 0.02)
                    continue;
                const basePan = panForWorldX(scene, wx + wp.x * sx, wt, fixed);
                const seed = hashFloat(cl.id, w * 37 + 13);
                const seed2 = hashFloat(cl.id, w * 71 + 29);
                const seed3 = hashFloat(cl.id, w * 113 + 7);
                if (wp.click) {
                    const isDouble = prevClickT >= 0 && wt - prevClickT < 0.36;
                    const pan = clamp(basePan + (seed2 - 0.5) * 0.16, -0.85, 0.85);
                    const pitch = (isDouble ? 1.07 : 0.88) + seed * 0.24;
                    const brightness = clamp(0.55 + seed2 * 0.45 + (isDouble ? 0.08 : 0), 0.35, 1.0);
                    const gain = (isDouble ? 0.52 : 0.62) * (0.86 + seed3 * 0.28);
                    events.push({
                        startSec: clamp(wt, 0, scene.duration),
                        durationSec: isDouble ? 0.042 : 0.052,
                        kind: AUDIO_EVENT_KIND.clickDown,
                        gain,
                        pan,
                        pitch,
                        brightness,
                        seed,
                    });
                    // Jitter microswitch release between +52 ms and +95 ms so clicks never sound cloned
                    const relDelay = isDouble ? 0.048 + seed2 * 0.028 : 0.054 + seed2 * 0.042;
                    if (wt + relDelay < scene.duration) {
                        events.push({
                            startSec: wt + relDelay,
                            durationSec: 0.032,
                            kind: AUDIO_EVENT_KIND.clickUp,
                            gain: gain * (0.44 + seed3 * 0.18),
                            pan: clamp(pan + (seed - 0.5) * 0.06, -0.85, 0.85),
                            pitch: pitch * (1.18 + seed3 * 0.14),
                            brightness: clamp(brightness + 0.14, 0.5, 1.0),
                            seed: (seed + 0.41) % 1,
                        });
                    }
                    prevClickT = wt;
                }
                else if (wp.drag) {
                    events.push({
                        startSec: clamp(wt, 0, scene.duration),
                        durationSec: 0.034,
                        kind: AUDIO_EVENT_KIND.dragTick,
                        gain: 0.32 * (0.82 + seed3 * 0.36),
                        pan: basePan,
                        pitch: 0.84 + seed * 0.34,
                        brightness: 0.55 + seed2 * 0.42,
                        seed,
                    });
                }
            }
            continue;
        }
        if (layer.type === 'code') {
            const code = layer;
            if (Array.isArray(code.visibleChars) && code.visibleChars.length >= 2) {
                const fullText = code.lines.join('\n');
                const centerX = wx + code.width * 0.5 * sx;
                const baseCardPan = panForWorldX(scene, centerX, (from + to) * 0.5, fixed);
                const darkBrightness = code.theme === 'light' ? 0.86 : 0.7;
                const step = 0.004;
                let prevChars = Math.max(0, Math.floor(evalAnimatable(code.visibleChars, from - timeShift, 0)));
                let lastEmitT = -1;
                for (let t = from + step; t <= to; t += step) {
                    const localT = t - timeShift;
                    const nextChars = Math.min(fullText.length, Math.max(0, Math.floor(evalAnimatable(code.visibleChars, localT, 0))));
                    if (nextChars <= prevChars)
                        continue;
                    const charIdx = Math.min(fullText.length - 1, prevChars);
                    const ch = fullText[charIdx] ?? 'a';
                    const isNewline = ch === '\n';
                    const isSpace = ch === ' ' || ch === '\t';
                    const minGap = isNewline ? 0.044 : isSpace ? 0.046 : 0.048;
                    if (t - lastEmitT >= minGap) {
                        const cSeed = hashFloat(code.id, charIdx * 37 + ch.charCodeAt(0) * 13);
                        const cSeed2 = hashFloat(code.id, charIdx * 79 + ch.charCodeAt(0) * 29 + 7);
                        const cSeed3 = hashFloat(code.id, charIdx * 131 + 19);
                        const jitter = (cSeed - 0.5) * 0.008;
                        const startSec = clamp(t + jitter, 0, scene.duration);
                        // Derive realistic QWERTY horizontal hand position & finger-row pitch character
                        const lower = ch.toLowerCase();
                        let keyHandPan = (cSeed2 - 0.5) * 0.52;
                        if ('qwertasdfgzxcvb12345'.includes(lower))
                            keyHandPan = -0.34 + cSeed2 * 0.28;
                        else if ('yuiophjklnm67890-=[];\',./'.includes(lower))
                            keyHandPan = 0.06 + cSeed2 * 0.32;
                        if (isSpace)
                            keyHandPan = (cSeed2 - 0.5) * 0.08;
                        if (isNewline)
                            keyHandPan = 0.28 + cSeed2 * 0.12;
                        const pan = clamp(baseCardPan * 0.45 + keyHandPan, -0.78, 0.78);
                        const isPunct = /[^a-zA-Z0-9\s]/.test(ch);
                        const isUpper = ch >= 'A' && ch <= 'Z';
                        const kind = isNewline
                            ? AUDIO_EVENT_KIND.keyReturn
                            : isSpace
                                ? AUDIO_EVENT_KIND.keySpace
                                : AUDIO_EVENT_KIND.keyChar;
                        // Human cadence: slight accent after pauses, gentler on rapid runs, natural velocity jitter
                        const gap = lastEmitT < 0 ? 0.3 : t - lastEmitT;
                        const cadence = gap > 0.18 ? 1.12 : gap < 0.075 ? 0.84 : 1.0;
                        const velJitter = 0.78 + cSeed3 * 0.44;
                        const baseGain = isNewline ? 0.58 : isSpace ? 0.54 : isPunct || isUpper ? 0.52 : 0.48;
                        const downGain = baseGain * cadence * velJitter;
                        const basePitch = isPunct ? 1.06 : isUpper ? 1.03 : 0.94;
                        const pitch = basePitch + (cSeed - 0.5) * 0.24;
                        const brightness = clamp(darkBrightness + (isPunct ? 0.18 : isUpper ? 0.1 : 0) + (cSeed2 - 0.5) * 0.28, 0.38, 1.0);
                        events.push({
                            startSec,
                            durationSec: isNewline ? 0.056 : isSpace ? 0.052 : 0.044,
                            kind,
                            gain: downGain,
                            pan,
                            pitch,
                            brightness,
                            seed: cSeed,
                        });
                        // Emit genuine mechanical key-release UPSTROKE clack +38..72 ms later
                        const upDelay = isNewline
                            ? 0.052 + cSeed2 * 0.022
                            : isSpace
                                ? 0.046 + cSeed2 * 0.024
                                : 0.038 + cSeed2 * 0.032;
                        const upStart = startSec + upDelay;
                        if (upStart + 0.028 < scene.duration) {
                            events.push({
                                startSec: upStart,
                                durationSec: 0.028,
                                kind: AUDIO_EVENT_KIND.keyUp,
                                gain: downGain * (0.34 + cSeed3 * 0.18),
                                pan: clamp(pan + (cSeed - 0.5) * 0.05, -0.78, 0.78),
                                pitch: pitch * (1.26 + cSeed2 * 0.18),
                                brightness: clamp(brightness + 0.16, 0.55, 1.0),
                                seed: (cSeed2 + 0.53) % 1,
                            });
                        }
                        lastEmitT = t;
                    }
                    prevChars = nextChars;
                    if (prevChars >= fullText.length)
                        break;
                }
            }
            continue;
        }
        if (layer.type === 'keycap') {
            const kc = layer;
            if (Array.isArray(kc.pressed) && kc.pressed.length >= 2) {
                const labelTxt = (kc.keys ?? []).join(' ').toLowerCase();
                const isSpaceCap = labelTxt.includes('space');
                const isEnterCap = labelTxt.includes('enter') || labelTxt.includes('return') || labelTxt.includes('↵');
                const downKind = isSpaceCap
                    ? AUDIO_EVENT_KIND.keySpace
                    : isEnterCap
                        ? AUDIO_EVENT_KIND.keyReturn
                        : AUDIO_EVENT_KIND.keycapPress;
                const step = 0.004;
                let prev = evalAnimatable(kc.pressed, from - timeShift, 0);
                for (let t = from + step; t <= to; t += step) {
                    const cur = evalAnimatable(kc.pressed, t - timeShift, 0);
                    if (prev < 0.5 && cur >= 0.5) {
                        const seed = hashFloat(kc.id, Math.round(t * 100) + 11);
                        const seed2 = hashFloat(kc.id, Math.round(t * 100) + 53);
                        events.push({
                            startSec: t,
                            durationSec: isEnterCap ? 0.058 : 0.052,
                            kind: downKind,
                            gain: 0.64 * (0.9 + seed2 * 0.2),
                            pan: panForWorldX(scene, wx + 24 * sx, t, fixed),
                            pitch: 0.9 + seed * 0.2,
                            brightness: clamp((kc.theme === 'dark' ? 0.64 : 0.84) + (seed2 - 0.5) * 0.18, 0.45, 1.0),
                            seed,
                        });
                    }
                    else if (prev >= 0.5 && cur < 0.5) {
                        const seed = hashFloat(kc.id, Math.round(t * 100) + 79);
                        const seed2 = hashFloat(kc.id, Math.round(t * 100) + 107);
                        events.push({
                            startSec: t,
                            durationSec: 0.032,
                            kind: AUDIO_EVENT_KIND.keyUp,
                            gain: 0.34 * (0.86 + seed2 * 0.28),
                            pan: panForWorldX(scene, wx + 24 * sx, t, fixed),
                            pitch: 1.24 + seed * 0.22,
                            brightness: clamp(0.84 + seed2 * 0.16, 0.65, 1.0),
                            seed,
                        });
                    }
                    prev = cur;
                }
            }
            continue;
        }
        if (layer.type === 'path') {
            const pl = layer;
            if (Array.isArray(pl.draw) && pl.draw.length >= 2) {
                const sw = pl.strokeWidth ?? 2;
                const firstKf = pl.draw[0];
                const lastKf = pl.draw[pl.draw.length - 1];
                const drawStart = clamp(firstKf.t + timeShift, from, to);
                const drawEnd = clamp(lastKf.t + timeShift, drawStart + 0.02, scene.duration);
                const drawSpan = drawEnd - drawStart;
                const midX = pl.points && pl.points.length > 0
                    ? wx + pl.points[Math.floor(pl.points.length / 2)][0] * sx
                    : wx + scene.width * 0.5;
                const pan = panForWorldX(scene, midX, drawStart, fixed);
                const seed = hashFloat(pl.id, 77);
                if (sw >= 4.5 && drawSpan <= 0.7) {
                    events.push({
                        startSec: drawStart,
                        durationSec: clamp(drawSpan * 1.35, 0.24, 0.52),
                        kind: AUDIO_EVENT_KIND.slashWhoosh,
                        gain: clamp(0.55 + sw * 0.04, 0.6, 0.95),
                        pan,
                        pitch: 0.92 + seed * 0.2,
                        brightness: 0.88,
                        seed,
                    });
                }
                else {
                    events.push({
                        startSec: drawStart,
                        durationSec: 0.036,
                        kind: AUDIO_EVENT_KIND.drawTick,
                        gain: 0.17,
                        pan,
                        pitch: 0.98 + seed * 0.16,
                        brightness: 0.65,
                        seed,
                    });
                }
            }
            continue;
        }
        if (layer.type === 'rect') {
            const rl = layer;
            const rw = evalAnimatable(rl.width, from - timeShift, 0) * sx;
            const rh = evalAnimatable(rl.height, from - timeShift, 0) * sy;
            if (rw >= scene.width * 0.75 &&
                rh >= scene.height * 0.75 &&
                to - from <= 0.85 &&
                Array.isArray(rl.opacity) &&
                rl.opacity.length >= 2) {
                let maxOp = 0;
                let minOp = 1;
                let peakT = from;
                for (let t = from; t <= to; t += 0.01) {
                    const op = evalAnimatable(rl.opacity, t - timeShift, 1);
                    if (op > maxOp) {
                        maxOp = op;
                        peakT = t;
                    }
                    if (op < minOp)
                        minOp = op;
                }
                if (maxOp >= 0.45 && minOp <= 0.2) {
                    const seed = hashFloat(rl.id, 99);
                    events.push({
                        startSec: clamp(peakT, 0, scene.duration),
                        durationSec: 0.36,
                        kind: AUDIO_EVENT_KIND.flashImpact,
                        gain: clamp(0.45 + maxOp * 0.25, 0.45, 0.72),
                        pan: 0,
                        pitch: 0.92 + seed * 0.18,
                        brightness: 0.68,
                        seed,
                    });
                }
            }
            continue;
        }
        if (layer.type === 'text') {
            const tl = layer;
            if (tl.fontFamily === 'pixel' && from > 0.02) {
                const seed = hashFloat(tl.id, 41);
                events.push({
                    startSec: from,
                    durationSec: 0.03,
                    kind: AUDIO_EVENT_KIND.pixelHudBlip,
                    gain: clamp(0.18 + Math.min(0.12, tl.fontSize * 0.004), 0.18, 0.3),
                    pan: panForWorldX(scene, wx, from, fixed),
                    pitch: 0.92 + seed * 0.16,
                    brightness: 0.72,
                    seed,
                });
            }
            continue;
        }
        if (layer.type === 'progressRing' || layer.type === 'barChart' || layer.type === 'counter') {
            const anim = layer.type === 'progressRing'
                ? layer.progress
                : layer.type === 'barChart'
                    ? layer.progress
                    : layer.value;
            if (Array.isArray(anim) && anim.length >= 2) {
                const settleT = clamp(anim[anim.length - 1].t + timeShift, from, to);
                const seed = hashFloat(layer.id, 55);
                events.push({
                    startSec: settleT,
                    durationSec: 0.032,
                    kind: AUDIO_EVENT_KIND.drawTick,
                    gain: 0.18,
                    pan: panForWorldX(scene, wx, settleT, fixed),
                    pitch: 1.08 + seed * 0.14,
                    brightness: 0.74,
                    seed,
                });
            }
            continue;
        }
        if (layer.type === 'particles') {
            const pl = layer;
            const preset = pl.preset;
            const kind = AUDIO_BED_KIND[preset] ?? AUDIO_BED_KIND.fire;
            const countScale = clamp(Math.sqrt((pl.count ?? 48) / 48), 0.4, 1.55);
            const sizeScale = clamp(Math.sqrt((pl.size ?? 10) / 10), 0.55, 1.35);
            const defaultSpd = preset === 'rain' ? 680 : preset === 'aura' ? 340 : 120;
            const rate = clamp((pl.speed ?? defaultSpd) / defaultSpd, 0.5, 2.0);
            const midT = (from + to) * 0.5;
            const pan = panForWorldX(scene, wx, midT, fixed);
            const brightness = clamp(1.0 - Math.log2(Math.max(2, pl.size ?? 10)) * 0.14, 0.25, 0.95);
            beds.push({
                fromSec: from,
                toSec: to,
                kind,
                intensity: clamp(countScale * sizeScale * 0.42, 0.16, 0.64),
                pan,
                rate,
                brightness,
                seed: (pl.seed ?? idx + 1) * 1.37 + hashFloat(pl.id, 11),
            });
            continue;
        }
        if (layer.type === 'gpuParticles') {
            const gp = layer;
            const targets = gp.targets ?? [];
            const centerX = wx + (gp.width ?? scene.width) * 0.5 * sx;
            for (let ti = 0; ti < targets.length; ti++) {
                const target = targets[ti];
                const tt = target.at + timeShift;
                if (tt < from - 0.02 || tt > to + 0.02)
                    continue;
                const tx = target.offsetX !== undefined ? wx + target.offsetX * sx : centerX;
                const pan = panForWorldX(scene, tx, tt, fixed);
                const seed = hashFloat(gp.id, ti * 53 + 19);
                if (target.transition === 'shatter') {
                    events.push({
                        startSec: clamp(tt, 0, scene.duration),
                        durationSec: 0.34,
                        kind: AUDIO_EVENT_KIND.flashImpact,
                        gain: clamp(0.38 + Math.min(0.24, (target.burstImpulse ?? gp.burstImpulse ?? 650) * 0.00025), 0.35, 0.65),
                        pan,
                        pitch: 0.95 + seed * 0.22,
                        brightness: 0.84,
                        seed,
                    });
                }
                else if (target.transition === 'swirl') {
                    events.push({
                        startSec: clamp(tt, 0, scene.duration),
                        durationSec: clamp((target.transitionDuration ?? 0.9) * 0.55, 0.28, 0.58),
                        kind: AUDIO_EVENT_KIND.slashWhoosh,
                        gain: 0.44,
                        pan,
                        pitch: 0.86 + seed * 0.24,
                        brightness: 0.76,
                        seed,
                    });
                }
            }
            const midT = (from + to) * 0.5;
            beds.push({
                fromSec: from,
                toSec: to,
                kind: AUDIO_BED_KIND.aura,
                intensity: 0.18,
                pan: panForWorldX(scene, centerX, midT, fixed),
                rate: 0.85,
                brightness: 0.62,
                seed: (gp.seed ?? idx + 1) * 1.19 + hashFloat(gp.id, 31),
            });
            continue;
        }
        if (layer.type === 'light') {
            const ll = layer;
            const lk = ll.kind;
            const kind = AUDIO_BED_KIND[lk] ?? AUDIO_BED_KIND.torch;
            const midT = (from + to) * 0.5;
            const pan = panForWorldX(scene, wx, midT, fixed);
            const baseIntensity = clamp(ll.intensity ?? 0.55, 0.05, 1.0);
            const scale = lk === 'torch' ? 0.36 : lk === 'beam' ? 0.16 : 0.28;
            beds.push({
                fromSec: from,
                toSec: to,
                kind,
                intensity: baseIntensity * scale,
                pan,
                rate: clamp(ll.speed ?? 1, 0.4, 2.5),
                brightness: lk === 'torch' ? 0.45 : lk === 'beam' ? 0.65 : 0.22,
                seed: (ll.seed ?? idx + 1) * 2.13 + hashFloat(ll.id, 29),
            });
        }
    }
}
function deduplicateEvents(events) {
    const sorted = [...events].sort((a, b) => a.startSec - b.startSec || a.kind - b.kind);
    const out = [];
    let lastPixelT = -1;
    let lastTickT = -1;
    let lastFlashT = -1;
    for (const ev of sorted) {
        if (ev.kind === AUDIO_EVENT_KIND.pixelHudBlip) {
            if (ev.startSec - lastPixelT < 0.09)
                continue;
            lastPixelT = ev.startSec;
        }
        else if (ev.kind === AUDIO_EVENT_KIND.drawTick) {
            if (ev.startSec - lastTickT < 0.08)
                continue;
            lastTickT = ev.startSec;
        }
        else if (ev.kind === AUDIO_EVENT_KIND.flashImpact) {
            if (ev.startSec - lastFlashT < 0.14)
                continue;
            lastFlashT = ev.startSec;
        }
        out.push(ev);
    }
    return out;
}
/**
 * Compiles any MotionScene into flat, 16-byte-aligned TypedArrays ready for both
 * WebGPU WGSL Compute Shader and Rust WebAssembly DSP backends.
 */
export function compileAudioTimeline(scene, options = {}) {
    const cfg = mergeAudioConfig(scene, options.audio);
    const sampleRate = cfg.sampleRate;
    const durationSec = Math.max(0.05, scene.duration);
    const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
    const controlRateHz = AUDIO_CONTROL_RATE_HZ;
    const controlCount = Math.max(2, Math.ceil(durationSec * controlRateHz) + 1);
    const controls = new Float32Array(controlCount * AUDIO_CTRL_FLOATS);
    const rawEvents = [];
    const rawBeds = [];
    extractLayerEventsAndBeds(scene, scene.layers, 0, 0, 1, 1, 0, 0, durationSec, false, rawEvents, rawBeds);
    // Sample 100 Hz control track: camera velocity, 3D tilt rate, rack-focus rate, & resolved Audio Shader uniforms
    const dtCtrl = 1 / controlRateHz;
    let prevTiltX = evalCamera(scene, 0).tiltX;
    let prevTiltY = evalCamera(scene, 0).tiltY;
    let prevFocusBlur = evalCamera(scene, 0).focusBlur;
    let focusPeakArmed = prevFocusBlur > 0.25;
    let lastServoT = -1;
    for (let c = 0; c < controlCount; c++) {
        const t = Math.min(durationSec, c * dtCtrl);
        const cam = evalCamera(scene, t);
        const dTiltX = c > 0 ? (cam.tiltX - prevTiltX) * controlRateHz : 0;
        const dTiltY = c > 0 ? (cam.tiltY - prevTiltY) * controlRateHz : 0;
        const dFocus = c > 0 ? Math.abs(cam.focusBlur - prevFocusBlur) * controlRateHz : 0;
        if (cam.focusBlur > 0.25)
            focusPeakArmed = true;
        if (focusPeakArmed && cam.focusBlur <= 0.04 && t > 0.15 && t - lastServoT > 0.5) {
            focusPeakArmed = false;
            lastServoT = t;
            rawEvents.push({
                startSec: t,
                durationSec: 0.044,
                kind: AUDIO_EVENT_KIND.focusServo,
                gain: 0.62,
                pan: clamp((cam.focusX - 0.5) * 1.2, -0.6, 0.6),
                pitch: 0.94 + hashFloat(scene.id, Math.round(t * 100)) * 0.18,
                brightness: 0.82,
                seed: hashFloat(scene.id, Math.round(t * 100) + 17),
            });
        }
        prevTiltX = cam.tiltX;
        prevTiltY = cam.tiltY;
        prevFocusBlur = cam.focusBlur;
        const panVelNorm = clamp(Math.hypot(cam.vx, cam.vy) / Math.max(1, scene.width), 0, 3.0);
        const zoomVel = clamp(Math.abs(cam.vZoom) + 0.35 * Math.abs(cam.vRotate / 180), 0, 3.0);
        const tiltVelNorm = clamp(Math.hypot(dTiltX, dTiltY) / 24.0, 0, 3.0);
        const focusPullRate = clamp(dFocus / 3.0, 0, 2.0);
        const profile = resolveSceneAudioAtTime(scene, t, options.audio, options.shader);
        const base = c * AUDIO_CTRL_FLOATS;
        controls[base + 0] = panVelNorm;
        controls[base + 1] = zoomVel;
        controls[base + 2] = tiltVelNorm;
        controls[base + 3] = clamp(cam.focusY, 0, 1);
        controls[base + 4] = focusPullRate;
        controls[base + 5] = profile.warmth;
        controls[base + 6] = profile.bitcrush;
        controls[base + 7] = profile.lowpassHz;
        controls[base + 8] = profile.crtHum;
        controls[base + 9] = profile.filmFlutter;
        controls[base + 10] = profile.roomAir;
        controls[base + 11] = profile.reverb;
        controls[base + 12] = profile.stereoWidth;
        controls[base + 13] = profile.subAir;
        controls[base + 14] = profile.highSpark;
        controls[base + 15] = profile.tiltShiftBand;
    }
    // Emit subtle acoustic transition sweeps at [[shaderCues]] boundaries when shader style changes
    if (!options.shader && Array.isArray(scene.shaderCues) && scene.shaderCues.length > 0) {
        const orderedCues = [...scene.shaderCues].sort((a, b) => a.start - b.start);
        let prevStyle = resolveSceneAudioAtTime(scene, 0, options.audio, options.shader).styleId;
        for (let i = 0; i < orderedCues.length; i++) {
            const cue = orderedCues[i];
            if (cue.start <= 0.05 || cue.start >= durationSec - 0.08)
                continue;
            const probeT = Math.min(durationSec, cue.start + Math.max(0.02, (cue.fade ?? 0) * 0.6));
            const nextProf = resolveSceneAudioAtTime(scene, probeT, options.audio, options.shader);
            if (nextProf.styleId !== prevStyle) {
                const seed = hashFloat(scene.id, i * 43 + nextProf.styleId * 17);
                const isCrt = nextProf.crtHum > 0.25;
                const isTilt = nextProf.tiltShiftBand > 0.45;
                const cueDur = isCrt ? 0.085 : isTilt ? 0.075 : 0.11;
                rawEvents.push({
                    startSec: clamp(cue.start, 0, durationSec - 0.02),
                    durationSec: cueDur,
                    kind: AUDIO_EVENT_KIND.shaderCue,
                    gain: isCrt ? 0.28 : 0.24,
                    pan: (seed - 0.5) * 0.35,
                    pitch: isCrt ? 0.78 : isTilt ? 1.24 : 0.92 + (nextProf.styleId % 5) * 0.08,
                    brightness: clamp(nextProf.lowpassHz / 18000, 0.35, 1.0),
                    seed,
                });
                prevStyle = nextProf.styleId;
            }
        }
    }
    const discreteEvents = deduplicateEvents(rawEvents);
    const eventCount = discreteEvents.length;
    const events = new Float32Array(Math.max(1, eventCount) * AUDIO_EVENT_FLOATS);
    for (let i = 0; i < eventCount; i++) {
        const ev = discreteEvents[i];
        const base = i * AUDIO_EVENT_FLOATS;
        events[base + 0] = Math.round(ev.startSec * sampleRate);
        events[base + 1] = Math.max(1, Math.round(ev.durationSec * sampleRate));
        events[base + 2] = ev.kind;
        events[base + 3] = ev.gain;
        events[base + 4] = ev.pan;
        events[base + 5] = ev.pitch;
        events[base + 6] = ev.brightness;
        events[base + 7] = ev.seed;
    }
    // Normalize simultaneous overlapping particle/light beds cleanly to avoid buildup clipping
    const bedCount = rawBeds.length;
    const beds = new Float32Array(Math.max(1, bedCount) * AUDIO_BED_FLOATS);
    for (let i = 0; i < bedCount; i++) {
        const b = rawBeds[i];
        const mid = (b.fromSec + b.toSec) * 0.5;
        let overlap = 0;
        for (let j = 0; j < bedCount; j++) {
            if (rawBeds[j].fromSec <= mid && rawBeds[j].toSec >= mid)
                overlap++;
        }
        const overlapNorm = overlap > 1 ? 1 / Math.sqrt(overlap * 0.65 + 0.35) : 1;
        const base = i * AUDIO_BED_FLOATS;
        beds[base + 0] = Math.round(b.fromSec * sampleRate);
        beds[base + 1] = Math.max(beds[base + 0] + 1, Math.round(b.toSec * sampleRate));
        beds[base + 2] = b.kind;
        beds[base + 3] = b.intensity * overlapNorm;
        beds[base + 4] = b.pan;
        beds[base + 5] = b.rate;
        beds[base + 6] = b.brightness;
        beds[base + 7] = b.seed;
    }
    // Bin discrete events into 0.25s buckets for O(1) per-sample GPU/WASM evaluation
    const binSamples = Math.max(1024, Math.round(sampleRate * AUDIO_BIN_SECONDS));
    const binCount = Math.max(1, Math.ceil(totalSamples / binSamples));
    const binLists = Array.from({ length: binCount }, () => []);
    for (let i = 0; i < eventCount; i++) {
        const s0 = events[i * AUDIO_EVENT_FLOATS + 0];
        const s1 = s0 + events[i * AUDIO_EVENT_FLOATS + 1];
        const b0 = clamp(Math.floor(s0 / binSamples), 0, binCount - 1);
        const b1 = clamp(Math.floor(s1 / binSamples), 0, binCount - 1);
        for (let b = b0; b <= b1; b++) {
            binLists[b].push(i);
        }
    }
    const binMeta = new Uint32Array(binCount * 2);
    let totalBinEntries = 0;
    for (let b = 0; b < binCount; b++) {
        binMeta[b * 2 + 0] = totalBinEntries;
        binMeta[b * 2 + 1] = binLists[b].length;
        totalBinEntries += binLists[b].length;
    }
    const binIndices = new Uint32Array(Math.max(1, totalBinEntries));
    let writePtr = 0;
    for (let b = 0; b < binCount; b++) {
        for (const evIdx of binLists[b]) {
            binIndices[writePtr++] = evIdx;
        }
    }
    const haloSamples = Math.max(1024, Math.round(sampleRate * AUDIO_HALO_SECONDS));
    const header = new Float32Array(AUDIO_HEADER_FLOATS);
    header[0] = sampleRate;
    header[1] = totalSamples;
    header[2] = controlRateHz;
    header[3] = controlCount;
    header[4] = eventCount;
    header[5] = bedCount;
    header[6] = cfg.masterGain;
    header[7] = cfg.shaderGain;
    header[8] = cfg.clickGain;
    header[9] = cfg.keyboardGain;
    header[10] = cfg.particleGain;
    header[11] = cfg.motionGain;
    header[12] = binSamples;
    header[13] = binCount;
    header[14] = 0; // chunkStartSample
    header[15] = totalSamples; // chunkSampleCount
    header[16] = haloSamples;
    header[17] = Math.min(Math.round(sampleRate * 0.01), Math.floor(totalSamples * 0.25));
    header[18] = 0;
    header[19] = 0;
    return {
        sampleRate,
        durationSec,
        totalSamples,
        controlCount,
        eventCount,
        bedCount,
        binCount,
        binSamples,
        header,
        controls,
        events,
        beds,
        binMeta,
        binIndices,
        discreteEvents,
        bedSpecs: rawBeds,
    };
}
//# sourceMappingURL=audioTimeline.js.map