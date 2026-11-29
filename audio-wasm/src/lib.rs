#![no_std]
#![allow(clippy::too_many_arguments)]

use core::arch::wasm32;
use core::f32::consts::PI;
use core::panic::PanicInfo;

#[panic_handler]
fn panic(_info: &PanicInfo) -> ! {
    loop {}
}

const TAU: f32 = 2.0 * PI;
const LN2: f32 = 0.6931471805599453;

const CTRL_STRIDE: usize = 16;
const EVENT_STRIDE: usize = 8;
const BED_STRIDE: usize = 8;

static mut ARENA_BASE: usize = 0;
static mut ARENA_PTR: usize = 0;

#[no_mangle]
pub extern "C" fn wasm_reset_arena() {
    unsafe {
        if ARENA_BASE == 0 {
            ARENA_BASE = wasm32::memory_size(0) * 65536;
        }
        ARENA_PTR = ARENA_BASE;
    }
}

#[no_mangle]
pub extern "C" fn wasm_alloc(bytes: usize, align: usize) -> *mut u8 {
    unsafe {
        if ARENA_BASE == 0 {
            ARENA_BASE = wasm32::memory_size(0) * 65536;
            ARENA_PTR = ARENA_BASE;
        }
        let a = if align < 4 { 4 } else { align };
        let aligned = (ARENA_PTR + (a - 1)) & !(a - 1);
        let end = aligned + bytes;
        let cur_bytes = wasm32::memory_size(0) * 65536;
        if end > cur_bytes {
            let needed = end - cur_bytes;
            let pages = (needed + 65535) / 65536;
            if wasm32::memory_grow(0, pages) == usize::MAX {
                return core::ptr::null_mut();
            }
        }
        ARENA_PTR = end;
        aligned as *mut u8
    }
}

#[inline(always)]
fn clampf(x: f32, lo: f32, hi: f32) -> f32 {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}

#[inline(always)]
fn floorf(x: f32) -> f32 {
    let i = x as i32;
    let fi = i as f32;
    if fi > x {
        (i - 1) as f32
    } else {
        fi
    }
}

#[inline(always)]
fn roundf(x: f32) -> f32 {
    floorf(x + 0.5)
}

#[inline(always)]
fn mix(a: f32, b: f32, t: f32) -> f32 {
    a + (b - a) * t
}

#[inline(always)]
fn smoothstep(edge0: f32, edge1: f32, x: f32) -> f32 {
    let t = clampf((x - edge0) / (edge1 - edge0), 0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

#[inline(always)]
fn sinf(x: f32) -> f32 {
    let mut y = x - floorf((x + PI) / TAU) * TAU;
    if y > PI {
        y -= TAU;
    } else if y < -PI {
        y += TAU;
    }
    if y > PI * 0.5 {
        y = PI - y;
    } else if y < -PI * 0.5 {
        y = -PI - y;
    }
    let y2 = y * y;
    y * (1.0 - y2 * (1.0 / 6.0 - y2 * (1.0 / 120.0 - y2 / 5040.0)))
}

#[inline(always)]
fn cosf(x: f32) -> f32 {
    sinf(x + PI * 0.5)
}

#[inline(always)]
fn expf(x: f32) -> f32 {
    let xc = clampf(x, -80.0, 20.0);
    let k_f = floorf(xc / LN2);
    let f = xc - k_f * LN2;
    let poly = 1.0 + f * (1.0 + f * (0.5 + f * (1.0 / 6.0 + f * (1.0 / 24.0 + f / 120.0))));
    let k = k_f as i32;
    let pow2k = f32::from_bits(((k + 127) as u32) << 23);
    poly * pow2k
}

#[inline(always)]
fn lnf(x: f32) -> f32 {
    let xc = if x < 1e-20 { 1e-20 } else { x };
    let bits = xc.to_bits();
    let exp = ((bits >> 23) as i32) - 127;
    let m = f32::from_bits((bits & 0x007f_ffff) | 0x3f80_0000);
    let u = (m - 1.0) / (m + 1.0);
    let u2 = u * u;
    let ln_m = 2.0 * u * (1.0 + u2 * (1.0 / 3.0 + u2 * (1.0 / 5.0 + u2 * (1.0 / 7.0))));
    ln_m + (exp as f32) * LN2
}

#[inline(always)]
fn powf(base: f32, p: f32) -> f32 {
    if base <= 0.0 {
        0.0
    } else {
        expf(p * lnf(base))
    }
}

#[inline(always)]
fn tanhf(x: f32) -> f32 {
    if x > 10.0 {
        1.0
    } else if x < -10.0 {
        -1.0
    } else {
        let e2 = expf(2.0 * x);
        (e2 - 1.0) / (e2 + 1.0)
    }
}

#[inline(always)]
fn hash_u32(mut h: u32) -> f32 {
    h ^= h >> 16;
    h = h.wrapping_mul(0x7feb_352d);
    h ^= h >> 15;
    h = h.wrapping_mul(0x846c_a68b);
    h ^= h >> 16;
    ((h & 0x00ff_ffff) as f32) * (1.0 / 16_777_216.0)
}

#[inline(always)]
fn vnoise(x: f32, seed: u32) -> f32 {
    let fi = floorf(x);
    let i = fi as i32;
    let f = x - fi;
    let u = f * f * (3.0 - 2.0 * f);
    let h0 = hash_u32((i as u32).wrapping_add(seed)) * 2.0 - 1.0;
    let h1 = hash_u32(((i + 1) as u32).wrapping_add(seed)) * 2.0 - 1.0;
    mix(h0, h1, u)
}

// True stateless quadrature-modulated bandpass noise centered at fc with bandwidth bw (zero DC/sub bleed).
#[inline(always)]
fn band_noise(t: f32, fc: f32, bw: f32, seed: u32) -> f32 {
    let rate = if bw > 14.0 { bw } else { 14.0 };
    let ni = vnoise(t * rate, seed);
    let nq = vnoise(t * rate, seed ^ 0x9e37_79b9);
    let tf = t * fc;
    let ph = (tf - floorf(tf)) * TAU;
    (ni * cosf(ph) + nq * sinf(ph)) * 0.70710678
}

// Phase-integrated bandpass noise for artifact-free Doppler frequency sweeps.
#[inline(always)]
fn band_noise_phase(t: f32, phase_cycles: f32, bw: f32, seed: u32) -> f32 {
    let rate = if bw > 14.0 { bw } else { 14.0 };
    let ni = vnoise(t * rate, seed);
    let nq = vnoise(t * rate, seed ^ 0x9e37_79b9);
    let ph = (phase_cycles - floorf(phase_cycles)) * TAU;
    (ni * cosf(ph) + nq * sinf(ph)) * 0.70710678
}

#[inline(always)]
fn pan_gains(pan: f32) -> (f32, f32) {
    let a = clampf(pan, -1.0, 1.0) * 0.78539816 + 0.78539816;
    (cosf(a), sinf(a))
}

#[inline(always)]
fn dry_crackles(
    t: f32,
    cell_dur: f32,
    prob: f32,
    f_lo: f32,
    f_hi: f32,
    decay: f32,
    seed: u32,
    cluster_rate: f32,
) -> (f32, f32) {
    let mut sum_l = 0.0f32;
    let mut sum_r = 0.0f32;
    let cluster_gate = if cluster_rate > 0.01 {
        let cg = 0.5 + 0.5 * vnoise(t * cluster_rate, seed ^ 0x7a1b_3c5d);
        smoothstep(0.24, 0.72, cg)
    } else {
        1.0
    };
    let eff_prob = clampf(prob * (0.28 + 0.95 * cluster_gate), 0.02, 0.92);

    for layer in 0..2 {
        let cd = if layer == 0 { cell_dur } else { cell_dur * 1.6180339 };
        let l_seed = seed ^ if layer == 0 { 0u32 } else { 0x632b_e59b };
        let cell_base = floorf(t / cd) as i32;
        for off in -1..=0 {
            let c = cell_base + off;
            if c < 0 {
                continue;
            }
            let ch = (c as u32).wrapping_mul(0x9e37_79b1) ^ l_seed;
            if hash_u32(ch) < eff_prob {
                let jitter = hash_u32(ch ^ 0x85eb_ca6b) * 0.88;
                let t_fire = (c as f32 + jitter) * cd;
                let dt = t - t_fire;
                if dt >= 0.0 && dt < 0.016 {
                    let u_freq = hash_u32(ch ^ 0xc2b2_ae35);
                    let p_freq = mix(f_lo, f_hi, u_freq * u_freq);
                    let dec = decay * (0.65 + 0.85 * hash_u32(ch ^ 0x3c6e_f372));
                    let env = expf(-dt * dec) * clampf(dt * 4500.0, 0.0, 1.0);
                    let amp = 0.45 + 0.75 * hash_u32(ch ^ 0x27d4_eb2f);
                    let b1 = band_noise(dt, p_freq, p_freq * 0.72, ch);
                    let f2 = (p_freq * 1.85).min(14500.0);
                    let bw2 = (p_freq * 0.8).min(6400.0);
                    let b2 = band_noise(dt, f2, bw2, ch ^ 0x517c_c1b7);
                    let sig = (0.62 * b1 + 0.58 * b2) * env * amp;
                    let pan = hash_u32(ch ^ 0x1656_67b1) * 1.4 - 0.7;
                    let (gl, gr) = pan_gains(pan);
                    sum_l += sig * gl;
                    sum_r += sig * gr;
                }
            }
        }
    }
    (sum_l, sum_r)
}

#[inline(always)]
fn rain_drops(t: f32, rate: f32, seed: u32) -> (f32, f32) {
    let mut sum_l = 0.0f32;
    let mut sum_r = 0.0f32;
    let base_cell = 0.021 / clampf(rate, 0.45, 2.2);
    for layer in 0..2 {
        let cd = if layer == 0 { base_cell } else { base_cell * 1.531 };
        let l_seed = seed ^ if layer == 0 { 0u32 } else { 0x517c_c1b7 };
        let cell_base = floorf(t / cd) as i32;
        for off in -1..=0 {
            let c = cell_base + off;
            if c < 0 {
                continue;
            }
            let ch = (c as u32).wrapping_mul(0x9e37_79b1) ^ l_seed;
            if hash_u32(ch) < 0.62 {
                let jitter = hash_u32(ch ^ 0x85eb_ca6b) * 0.9;
                let t_fire = (c as f32 + jitter) * cd;
                let dt = t - t_fire;
                if dt >= 0.0 && dt < 0.018 {
                    let f_tap = mix(2400.0, 7400.0, hash_u32(ch ^ 0xc2b2_ae35));
                    let f_splash = mix(6400.0, 12800.0, hash_u32(ch ^ 0x27d4_eb2f));
                    let atk = clampf(dt * 4200.0, 0.0, 1.0);
                    let tap_env = expf(-dt * (520.0 + 480.0 * hash_u32(ch ^ 0x19))) * atk;
                    let spl_env = expf(-dt * 155.0) * clampf((dt - 0.0008) * 1800.0, 0.0, 1.0);
                    let amp = 0.45 + 0.65 * hash_u32(ch ^ 0x41);
                    let tap = band_noise(dt, f_tap, f_tap * 0.62, ch) * tap_env * 0.78;
                    let splash = band_noise(dt, f_splash, 4200.0, ch ^ 0x99) * spl_env * 0.56;
                    let pan = hash_u32(ch ^ 0x1656_67b1) * 1.6 - 0.8;
                    let (gl, gr) = pan_gains(pan);
                    let sig = (tap + splash) * amp;
                    sum_l += sig * gl;
                    sum_r += sig * gr;
                }
            }
        }
    }
    (sum_l, sum_r)
}

#[inline(always)]
fn spore_puffs(t: f32, seed: u32) -> (f32, f32) {
    let mut sum_l = 0.0f32;
    let mut sum_r = 0.0f32;
    for layer in 0..2 {
        let cd = if layer == 0 { 0.095f32 } else { 0.145f32 };
        let l_seed = seed ^ if layer == 0 { 0u32 } else { 0x41a3_7b1d };
        let cell_base = floorf(t / cd) as i32;
        for off in -1..=0 {
            let c = cell_base + off;
            if c < 0 {
                continue;
            }
            let ch = (c as u32).wrapping_mul(0x9e37_79b1) ^ l_seed;
            if hash_u32(ch) < 0.68 {
                let jitter = hash_u32(ch ^ 0x85eb_ca6b) * 0.85;
                let t_fire = (c as f32 + jitter) * cd;
                let p_dur = 0.014 + 0.014 * hash_u32(ch ^ 0x33);
                let dt = t - t_fire;
                if dt >= 0.0 && dt < p_dur {
                    let u = dt / p_dur;
                    let env = 0.5 - 0.5 * cosf(TAU * u);
                    let f_center = mix(2400.0, 8200.0, hash_u32(ch ^ 0xc2b2_ae35));
                    let amp = 0.45 + 0.65 * hash_u32(ch ^ 0x27d4_eb2f);
                    let f2 = (f_center * 1.65).min(11500.0);
                    let sig = (band_noise(dt, f_center, f_center * 0.85, ch) * 0.72
                        + band_noise(dt, f2, f_center * 0.7, ch ^ 0x77) * 0.35)
                        * env
                        * amp;
                    let pan = hash_u32(ch ^ 0x1656_67b1) * 1.7 - 0.85;
                    let (gl, gr) = pan_gains(pan);
                    sum_l += sig * gl;
                    sum_r += sig * gr;
                }
            }
        }
    }
    (sum_l, sum_r)
}

#[inline(always)]
fn read_ctrl(ctrl: &[f32], control_count: usize, control_rate_hz: f32, t: f32, out: &mut [f32; CTRL_STRIDE]) {
    let pos = clampf(t * control_rate_hz, 0.0, (control_count - 1) as f32);
    let c0 = (pos as usize).min(control_count - 1);
    let c1 = (c0 + 1).min(control_count - 1);
    let frac = pos - (c0 as f32);
    let b0 = c0 * CTRL_STRIDE;
    let b1 = c1 * CTRL_STRIDE;
    for k in 0..CTRL_STRIDE {
        out[k] = mix(ctrl[b0 + k], ctrl[b1 + k], frac);
    }
}

#[inline(always)]
fn synth_event(
    kind: i32,
    dt: f32,
    dur: f32,
    pitch: f32,
    brightness: f32,
    seed_f: f32,
) -> (f32, f32) {
    let seed = ((clampf(seed_f * 100_000.0, -2.0e9, 2.0e9) as i32) as u32).wrapping_add(0x1357_9bdf);
    let m1 = 0.88 + 0.24 * hash_u32(seed ^ 0x11);
    let m2 = 0.86 + 0.28 * hash_u32(seed ^ 0x29);
    let m3 = 0.86 + 0.28 * hash_u32(seed ^ 0x47);
    let atk = clampf(dt / 0.00028, 0.0, 1.0);
    let rel = clampf((dur - dt) / 0.0032, 0.0, 1.0);
    let win = atk * rel;

    let (l, r) = match kind {
        // 0: clickDown — crisp Omron microswitch snap + tight ABS shell resonance
        0 => {
            let leaf = band_noise(dt, 3550.0 * pitch * m1, 1850.0, seed ^ 0x05) * expf(-dt * 2300.0) * 0.34;
            let d1 = if dt > 0.00035 { dt - 0.00035 } else { 0.0 };
            let m_gate = clampf((dt - 0.00025) * 4500.0, 0.0, 1.0);
            let snap_mid = band_noise(d1, (3650.0 + 1150.0 * brightness) * pitch * m2, 2200.0, seed) * expf(-d1 * 960.0) * 0.92;
            let snap_air = band_noise(d1, (8200.0 + 2600.0 * brightness) * m3, 5200.0, seed ^ 0x33) * expf(-d1 * 1280.0) * 0.68;
            let shell = sinf(TAU * (520.0 * pitch * m1) * d1) * expf(-d1 * 235.0) * 0.26
                + band_noise(d1, 1520.0 * pitch * m2, 720.0, seed ^ 0x77) * expf(-d1 * 380.0) * 0.36;
            let s = leaf + (snap_mid + snap_air + shell) * m_gate;
            (s, s)
        }
        // 1: clickUp — lighter higher-pitched microswitch release snap
        1 => {
            let snap = band_noise(dt, (4850.0 + 1400.0 * brightness) * pitch * m2, 2500.0, seed) * expf(-dt * 1080.0) * 0.82;
            let air = band_noise(dt, (9400.0 + 2200.0 * brightness) * m3, 5400.0, seed ^ 0x55) * expf(-dt * 1420.0) * 0.62;
            let top_case = sinf(TAU * (1280.0 * pitch * m1) * dt) * expf(-dt * 420.0) * 0.16;
            let s = snap + air + top_case;
            (s, s)
        }
        // 2: dragTick — crisp tactile micro-detent + faint glide
        2 => {
            let det = band_noise(dt, (3200.0 + 1800.0 * brightness) * pitch * m1, 2200.0, seed) * expf(-dt * 760.0) * 0.72
                + band_noise(dt, 7800.0 * m2, 4200.0, seed ^ 0x17) * expf(-dt * 1150.0) * 0.44;
            let glide = band_noise(dt, 1850.0 * pitch, 1100.0, seed ^ 0x89) * expf(-dt * 145.0) * 0.2;
            let s = det + glide;
            (s, s)
        }
        // 3: keyChar — 3-layer tactile mechanical switch
        3 => {
            let leaf = band_noise(dt, 3550.0 * pitch * m1, 1650.0, seed ^ 0x11) * expf(-dt * 2100.0) * 0.28;
            let d2 = if dt > 0.00065 { dt - 0.00065 } else { 0.0 };
            let b_gate = clampf((dt - 0.0005) * 4200.0, 0.0, 1.0);
            let snap_pres = band_noise(d2, (3950.0 + 1350.0 * brightness) * pitch * m2, 2400.0, seed) * expf(-d2 * 840.0) * 0.88;
            let snap_air = band_noise(d2, (8600.0 + 2500.0 * brightness) * m3, 5400.0, seed ^ 0x43) * expf(-d2 * 1180.0) * 0.64;
            let mode1 = (0.55 * sinf(TAU * (258.0 * pitch * m1) * d2) + 0.45 * band_noise(d2, 295.0 * pitch * m1, 130.0, seed ^ 0x05)) * expf(-d2 * 125.0) * 0.34;
            let mode2 = (0.42 * sinf(TAU * (760.0 * pitch * m2) * d2) + 0.58 * band_noise(d2, 830.0 * pitch * m2, 360.0, seed ^ 0x17)) * expf(-d2 * 195.0) * 0.38;
            let mode3 = (0.34 * sinf(TAU * (1860.0 * pitch * m3) * d2) + 0.66 * band_noise(d2, 1980.0 * pitch * m3, 980.0, seed ^ 0x23)) * expf(-d2 * 320.0) * 0.48;
            let s = leaf + (snap_pres + snap_air + mode1 + mode2 + mode3) * b_gate;
            (s, s)
        }
        // 4: keySpace — wide PBT spacebar thock + dual stabilizer rattles
        4 => {
            let thock = (0.58 * sinf(TAU * (182.0 * pitch * m1) * dt) + 0.42 * band_noise(dt, 215.0 * pitch * m1, 110.0, seed ^ 0x09)) * expf(-dt * 95.0) * 0.46;
            let bar = (0.4 * sinf(TAU * (610.0 * pitch * m2) * dt) + 0.6 * band_noise(dt, 680.0 * pitch * m2, 320.0, seed ^ 0x19)) * expf(-dt * 165.0) * 0.36;
            let clack = band_noise(dt, 1620.0 * pitch * m3, 860.0, seed ^ 0x27) * expf(-dt * 280.0) * 0.42;
            let snap = band_noise(dt, 4100.0 * m2, 2500.0, seed) * expf(-dt * 760.0) * 0.72
                + band_noise(dt, 8400.0 * m3, 4800.0, seed ^ 0x3b) * expf(-dt * 1080.0) * 0.48;
            let mut stab = 0.0f32;
            if dt > 0.00085 {
                let ds1 = dt - 0.00085;
                stab += band_noise(ds1, 3100.0 * m1, 1800.0, seed ^ 0x61) * expf(-ds1 * 720.0) * 0.36;
            }
            if dt > 0.0023 {
                let ds2 = dt - 0.0023;
                stab += (band_noise(ds2, 4200.0 * m3, 2100.0, seed ^ 0x73) * 0.28
                    + band_noise(ds2, 7600.0 * m2, 3600.0, seed ^ 0x85) * 0.22)
                    * expf(-ds2 * 640.0);
            }
            let s = thock + bar + clack + snap + stab;
            (s, s)
        }
        // 5: keyReturn — heavy stabilized Enter + secondary clack & faint plate ping
        5 => {
            let thock = (0.54 * sinf(TAU * (212.0 * pitch * m1) * dt) + 0.46 * band_noise(dt, 250.0 * pitch * m1, 125.0, seed ^ 0x07)) * expf(-dt * 105.0) * 0.42;
            let plate = (0.4 * sinf(TAU * (740.0 * pitch * m2) * dt) + 0.6 * band_noise(dt, 820.0 * pitch * m2, 380.0, seed ^ 0x1d)) * expf(-dt * 175.0) * 0.38;
            let snap = band_noise(dt, 4250.0 * m2, 2400.0, seed) * expf(-dt * 780.0) * 0.86
                + band_noise(dt, 9100.0 * m3, 5200.0, seed ^ 0x41) * expf(-dt * 1120.0) * 0.6;
            let ping = sinf(TAU * (2880.0 * pitch * m1) * dt) * expf(-dt * 92.0) * 0.07;
            let mut stab = 0.0f32;
            if dt > 0.0018 {
                let ds = dt - 0.0018;
                stab = (band_noise(ds, 2450.0 * m3, 1400.0, seed ^ 0x77) * 0.38
                    + band_noise(ds, 5600.0 * m1, 2600.0, seed ^ 0x91) * 0.28)
                    * expf(-ds * 580.0);
            }
            let s = thock + plate + snap + ping + stab;
            (s, s)
        }
        // 6: keycapPress — close-mic mechanical shortcut keycap press
        6 => {
            let leaf = band_noise(dt, 3650.0 * pitch * m1, 1750.0, seed ^ 0x13) * expf(-dt * 2000.0) * 0.3;
            let d2 = if dt > 0.00055 { dt - 0.00055 } else { 0.0 };
            let b_gate = clampf((dt - 0.0004) * 4400.0, 0.0, 1.0);
            let mode1 = (0.52 * sinf(TAU * (242.0 * pitch * m1) * d2) + 0.48 * band_noise(d2, 285.0 * pitch * m1, 140.0, seed ^ 0x0b)) * expf(-d2 * 118.0) * 0.36;
            let mode2 = (0.4 * sinf(TAU * (780.0 * pitch * m2) * d2) + 0.6 * band_noise(d2, 860.0 * pitch * m2, 380.0, seed ^ 0x1f)) * expf(-d2 * 185.0) * 0.38;
            let mode3 = band_noise(d2, 1920.0 * pitch * m3, 1020.0, seed ^ 0x2b) * expf(-d2 * 310.0) * 0.46;
            let snap = band_noise(d2, (4100.0 + 1300.0 * brightness) * m2, 2400.0, seed) * expf(-d2 * 820.0) * 0.92
                + band_noise(d2, (8900.0 + 2400.0 * brightness) * m3, 5400.0, seed ^ 0x4b) * expf(-d2 * 1160.0) * 0.66;
            let s = leaf + (mode1 + mode2 + mode3 + snap) * b_gate;
            (s, s)
        }
        // 12: keyUp — authentic mechanical key-release upstroke top-housing clack
        12 => {
            let top_body = (0.42 * sinf(TAU * (510.0 * pitch * m1) * dt) + 0.58 * band_noise(dt, 580.0 * pitch * m1, 240.0, seed ^ 0x15)) * expf(-dt * 240.0) * 0.24;
            let top_clack = band_noise(dt, (3200.0 + 1400.0 * brightness) * pitch * m2, 2100.0, seed) * expf(-dt * 540.0) * 0.78;
            let spring_air = band_noise(dt, (8200.0 + 2600.0 * brightness) * m3, 5000.0, seed ^ 0x5d) * expf(-dt * 860.0) * 0.64;
            let spring_ting = sinf(TAU * (3650.0 * pitch * m2) * dt) * expf(-dt * 230.0) * 0.08;
            let s = top_body + top_clack + spring_air + spring_ting;
            (s, s)
        }
        // 7: slashWhoosh — 3 tightly overlapping wide-bw analytical Doppler sweeps
        7 => {
            let u = clampf(dt / dur, 0.0, 1.0);
            let env = powf(sinf(PI * u).max(0.0), 1.25) * expf(-u * 0.62);
            let ph_sub = 150.0 * dt + (440.0 * dur / PI) * (1.0 - cosf(PI * u));
            let ph_mid = 400.0 * dt + (1780.0 * dur / PI) * (1.0 - cosf(PI * u));
            let ph_hi = 1280.0 * dt + (4100.0 * dur / PI) * (1.0 - cosf(PI * u));
            let air_l = band_noise_phase(dt, ph_sub * pitch, 380.0, seed ^ 0x13) * 0.58
                + band_noise_phase(dt, ph_mid * pitch, 1450.0, seed) * 0.88
                + band_noise_phase(dt, ph_hi * pitch, 2900.0, seed ^ 0x29) * 0.46;
            let air_r = band_noise_phase(dt, ph_sub * pitch, 380.0, seed ^ 0x517c_c1ba) * 0.58
                + band_noise_phase(dt, ph_mid * pitch, 1450.0, seed ^ 0x517c_c1b7) * 0.88
                + band_noise_phase(dt, ph_hi * pitch, 2900.0, seed ^ 0x517c_c1d0) * 0.46;
            let apex = dur * 0.28;
            let mut edge_l = 0.0f32;
            let mut edge_r = 0.0f32;
            if dt > apex {
                let da = dt - apex;
                let edge_env = expf(-da * 110.0) * clampf(da * 3000.0, 0.0, 1.0);
                let ring = sinf(TAU * (1950.0 * pitch) * da) * expf(-da * 55.0) * 0.08;
                edge_l = band_noise(da, 5200.0 * pitch, 3800.0, seed ^ 0x99) * edge_env * 0.42 + ring;
                edge_r = band_noise(da, 5200.0 * pitch, 3800.0, seed ^ 0x517c_c999) * edge_env * 0.42 + ring;
            }
            (air_l * env + edge_l, air_r * env + edge_r)
        }
        // 8: drawTick — crisp vector/metric settle tick
        8 => {
            let tick = band_noise(dt, 2800.0 * pitch * m1, 1600.0, seed) * expf(-dt * 420.0) * 0.68
                + band_noise(dt, 7600.0 * m2, 4200.0, seed ^ 0x21) * expf(-dt * 760.0) * 0.48
                + sinf(TAU * (1480.0 * pitch) * dt) * expf(-dt * 380.0) * 0.22;
            (tick, tick)
        }
        // 9: flashImpact — tight 28ms punch + 220-780 Hz chest bridge + shutter snap & wide air tail
        9 => {
            let punch_phase = (58.0 * dt + (64.0 / 34.0) * (1.0 - expf(-34.0 * dt))) * pitch;
            let punch = sinf(TAU * punch_phase) * expf(-dt * 34.0) * 0.46;
            let chest = (band_noise(dt, 340.0 * m1, 300.0, seed ^ 0x15) * 0.62
                + band_noise(dt, 780.0 * m2, 680.0, seed ^ 0x25) * 0.46)
                * expf(-dt * 23.0);
            let shutter = (band_noise(dt, 2600.0 * m1, 2200.0, seed) * 0.56
                + band_noise(dt, 6200.0 * m2, 4800.0, seed ^ 0x35) * 0.48)
                * expf(-dt * 115.0);
            let air_l = (band_noise(dt, 1850.0, 1650.0, seed ^ 0x41) * 0.34
                + band_noise(dt, 4400.0, 3600.0, seed ^ 0x67) * 0.28
                + band_noise(dt, 8400.0, 5200.0, seed ^ 0x89) * 0.16)
                * expf(-dt * 11.5);
            let air_r = (band_noise(dt, 1850.0, 1650.0, seed ^ 0x517c_c141) * 0.34
                + band_noise(dt, 4400.0, 3600.0, seed ^ 0x517c_c167) * 0.28
                + band_noise(dt, 8400.0, 5200.0, seed ^ 0x517c_c189) * 0.16)
                * expf(-dt * 11.5);
            (punch + chest + shutter + air_l, punch + chest + shutter + air_r)
        }
        // 10: pixelHudBlip — dry bit-stepped retro percussive click (zero melody)
        10 => {
            let dt_q = floorf(dt * 12000.0) * (1.0 / 12000.0);
            let step_env = expf(-dt * 280.0);
            let ph = (1100.0 * dt_q + (1100.0 / 260.0) * (1.0 - expf(-260.0 * dt_q))) * pitch;
            let crunch = band_noise(dt_q, 4800.0 * m1, 3200.0, seed) * expf(-dt * 390.0) * 0.64
                + band_noise(dt_q, 8800.0 * m2, 4200.0, seed ^ 0x2f) * expf(-dt * 520.0) * 0.42;
            let s = sinf(TAU * ph) * step_env * 0.36 + crunch;
            (s, s)
        }
        // 11: focusServo — crisp articulated 4-pulse optical lens stepper burst
        11 => {
            let mut s = 0.0f32;
            for k in 0..4 {
                let tk = (k as f32) * 0.0072;
                if dt >= tk {
                    let dk = dt - tk;
                    let k_seed = seed ^ (((k + 1) as u32).wrapping_mul(0x9e37));
                    let p_env = expf(-dk * 680.0) * clampf(dk * 4500.0, 0.0, 1.0);
                    let k_amp = 1.0 - (k as f32) * 0.12;
                    s += (band_noise(dk, (2800.0 + (k as f32) * 480.0) * pitch, 2100.0, k_seed) * 0.85
                        + band_noise(dk, 6600.0, 3800.0, k_seed ^ 0x11) * 0.56
                        + band_noise(dk, 1250.0 * pitch, 950.0, k_seed ^ 0x33) * 0.42
                        + sinf(TAU * (660.0 * pitch) * dk) * 0.36)
                        * p_env
                        * k_amp;
                }
            }
            (s, s)
        }
        // 13: shaderCue — subtle acoustic transition air sweep + micro optical/relay click
        _ => {
            let u = clampf(dt / dur, 0.0, 1.0);
            let env = sinf(PI * u) * expf(-u * 0.6);
            let ph_sweep = 1200.0 * dt + (4200.0 * brightness * dur / PI) * (1.0 - cosf(PI * u));
            let sw_l = band_noise_phase(dt, ph_sweep * pitch, 1900.0, seed) * 0.48
                + band_noise(dt, 7800.0 * brightness, 4400.0, seed ^ 0x31) * 0.26;
            let sw_r = band_noise_phase(dt, ph_sweep * pitch, 1900.0, seed ^ 0x517c_c1b7) * 0.48
                + band_noise(dt, 7800.0 * brightness, 4400.0, seed ^ 0x517c_c131) * 0.26;
            let relay = (band_noise(dt, 3600.0 * pitch, 2000.0, seed ^ 0x71) * 0.44
                + band_noise(dt, 8600.0, 4600.0, seed ^ 0x83) * 0.34)
                * expf(-dt * 740.0);
            (sw_l * env + relay, sw_r * env + relay)
        }
    };
    (l * win, r * win)
}

#[inline(always)]
fn synth_bed(
    kind: i32,
    t: f32,
    rate: f32,
    seed_f: f32,
) -> (f32, f32) {
    let seed = ((clampf(seed_f * 10_000.0, -2.0e9, 2.0e9) as i32) as u32).wrapping_add(0x4f1b_bcd1);
    let seed_r = seed ^ 0x517c_c1b7;
    match kind {
        // 0: fire
        0 => {
            let lfo1 = 0.54 + 0.46 * vnoise(t * 4.8 * rate, seed ^ 0x09);
            let lfo2 = 0.64 + 0.36 * vnoise(t * 13.1 * rate, seed ^ 0x2b);
            let flick = lfo1 * lfo2;
            let cr = clampf(rate, 0.75, 1.35);
            let fl = (band_noise(t, 200.0 * cr, 190.0, seed) * 0.48
                + band_noise(t, 415.0 * cr, 390.0, seed ^ 0x0d) * 0.42
                + band_noise(t, 840.0, 760.0, seed ^ 0x19) * 0.24
                + band_noise(t, 1680.0, 1480.0, seed ^ 0x37) * 0.11)
                * flick;
            let fr = (band_noise(t, 200.0 * cr, 190.0, seed_r) * 0.48
                + band_noise(t, 415.0 * cr, 390.0, seed_r ^ 0x0d) * 0.42
                + band_noise(t, 840.0, 760.0, seed_r ^ 0x19) * 0.24
                + band_noise(t, 1680.0, 1480.0, seed_r ^ 0x37) * 0.11)
                * flick;
            let (cl, crk) = dry_crackles(t, 0.038, clampf(0.38 * rate, 0.12, 0.76), 1750.0, 9600.0, 1250.0, seed, 3.6);
            (fl + cl * 2.35, fr + crk * 2.35)
        }
        // 1: smoke
        1 => {
            let swirl = 0.5 + 0.5 * sinf(TAU * 0.44 * t + seed_f);
            let lfo_l = 0.52 + 0.48 * vnoise(t * 1.25 * rate, seed ^ 0x03) * (0.65 + 0.35 * swirl);
            let lfo_r = 0.52 + 0.48 * vnoise(t * 1.25 * rate, seed_r ^ 0x03) * (1.0 - 0.35 * swirl);
            let sl = (band_noise(t, 165.0, 150.0, seed) * 0.44
                + band_noise(t, 345.0, 315.0, seed ^ 0x0b) * 0.42
                + band_noise(t, 720.0, 650.0, seed ^ 0x15) * 0.28
                + band_noise(t, 1480.0, 1280.0, seed ^ 0x29) * 0.14)
                * lfo_l;
            let sr = (band_noise(t, 165.0, 150.0, seed_r) * 0.44
                + band_noise(t, 345.0, 315.0, seed_r ^ 0x0b) * 0.42
                + band_noise(t, 720.0, 650.0, seed_r ^ 0x15) * 0.28
                + band_noise(t, 1480.0, 1280.0, seed_r ^ 0x29) * 0.14)
                * lfo_r;
            (sl, sr)
        }
        // 2: embers
        2 => {
            let conv = 0.35 + 0.65 * powf(clampf(0.5 + 0.5 * vnoise(t * 1.9 * rate, seed ^ 0x0d), 0.0, 1.0), 1.4);
            let dl = (band_noise(t, 680.0, 620.0, seed ^ 0x07) * 0.12
                + band_noise(t, 1550.0, 1400.0, seed) * 0.11
                + band_noise(t, 3400.0, 3000.0, seed ^ 0x21) * 0.08
                + band_noise(t, 7200.0, 5600.0, seed ^ 0x35) * 0.05)
                * conv;
            let dr = (band_noise(t, 680.0, 620.0, seed_r ^ 0x07) * 0.12
                + band_noise(t, 1550.0, 1400.0, seed_r) * 0.11
                + band_noise(t, 3400.0, 3000.0, seed_r ^ 0x21) * 0.08
                + band_noise(t, 7200.0, 5600.0, seed_r ^ 0x35) * 0.05)
                * conv;
            let (sl, sr) = dry_crackles(t, 0.031, clampf(0.42 * rate, 0.14, 0.8), 2400.0, 12400.0, 1650.0, seed, 4.4);
            (dl + sl * 2.15, dr + sr * 2.15)
        }
        // 3: spores
        3 => {
            let fl = 0.045 * (0.5 + 0.5 * sinf(TAU * 0.62 * t + seed_f));
            let base_l = band_noise(t, 1950.0, 1750.0, seed) * fl;
            let base_r = band_noise(t, 1950.0, 1750.0, seed_r) * fl;
            let (pl, pr) = spore_puffs(t, seed ^ 0x17);
            (base_l + pl * 0.85, base_r + pr * 0.85)
        }
        // 4: aura
        4 => {
            let m1 = 0.52 + 0.48 * sinf(TAU * 0.73 * t + seed_f);
            let m2 = 0.52 + 0.48 * sinf(TAU * 1.31 * t + seed_f * 1.7);
            let m3 = 0.52 + 0.48 * sinf(TAU * 2.17 * t + seed_f * 2.3);
            let al = band_noise(t, 460.0, 430.0, seed) * (0.38 * m1)
                + band_noise(t, 1020.0, 940.0, seed ^ 0x05) * (0.34 * m2)
                + band_noise(t, 2150.0, 1950.0, seed ^ 0x13) * (0.21 * m3)
                + band_noise(t, 4500.0, 3800.0, seed ^ 0x27) * (0.11 * m1);
            let ar = band_noise(t, 460.0, 430.0, seed_r) * (0.38 * m2)
                + band_noise(t, 1020.0, 940.0, seed_r ^ 0x05) * (0.34 * m3)
                + band_noise(t, 2150.0, 1950.0, seed_r ^ 0x13) * (0.21 * m1)
                + band_noise(t, 4500.0, 3800.0, seed_r ^ 0x27) * (0.11 * m2);
            let (sl, sr) = dry_crackles(t, 0.032, clampf(0.36 * rate, 0.1, 0.75), 3100.0, 11800.0, 2100.0, seed, 4.8);
            (al + sl * 1.55, ar + sr * 1.55)
        }
        // 5: rain
        5 => {
            let mod_r = 0.8 + 0.2 * vnoise(t * 1.05, seed ^ 0x44);
            let sh_l = (band_noise(t, 740.0, 680.0, seed ^ 0x03) * 0.09
                + band_noise(t, 1520.0, 1380.0, seed) * 0.14
                + band_noise(t, 3050.0, 2750.0, seed ^ 0x11) * 0.16
                + band_noise(t, 6100.0, 5200.0, seed ^ 0x23) * 0.13
                + band_noise(t, 10200.0, 6800.0, seed ^ 0x31) * 0.08)
                * mod_r;
            let sh_r = (band_noise(t, 740.0, 680.0, seed_r ^ 0x03) * 0.09
                + band_noise(t, 1520.0, 1380.0, seed_r) * 0.14
                + band_noise(t, 3050.0, 2750.0, seed_r ^ 0x11) * 0.16
                + band_noise(t, 6100.0, 5200.0, seed_r ^ 0x23) * 0.13
                + band_noise(t, 10200.0, 6800.0, seed_r ^ 0x31) * 0.08)
                * mod_r;
            let (dl, dr) = rain_drops(t, rate, seed);
            (sh_l + dl * 2.15, sh_r + dr * 2.15)
        }
        // 6: snow
        6 => {
            let g1 = 0.5 + 0.5 * vnoise(t * 0.72, seed ^ 0x07);
            let g2 = 0.5 + 0.5 * sinf(TAU * 0.54 * t + seed_f);
            let g3 = 0.5 + 0.5 * sinf(TAU * 0.31 * t + seed_f * 1.9);
            let gust = 0.16 + 0.84 * powf(clampf(0.45 * g1 + 0.35 * g2 + 0.2 * g3, 0.0, 1.0), 1.85);
            let sl = (band_noise(t, 760.0, 700.0, seed) * 0.34
                + band_noise(t, 1540.0, 1420.0, seed ^ 0x13) * 0.32
                + band_noise(t, 3100.0, 2800.0, seed ^ 0x25) * 0.22
                + band_noise(t, 6200.0, 5000.0, seed ^ 0x39) * 0.11)
                * gust;
            let sr = (band_noise(t, 760.0, 700.0, seed_r) * 0.34
                + band_noise(t, 1540.0, 1420.0, seed_r ^ 0x13) * 0.32
                + band_noise(t, 3100.0, 2800.0, seed_r ^ 0x25) * 0.22
                + band_noise(t, 6200.0, 5000.0, seed_r ^ 0x39) * 0.11)
                * gust;
            let (cl, cr) = dry_crackles(t, 0.085, 0.24, 5200.0, 11400.0, 1850.0, seed ^ 0x71, 1.6);
            (sl + cl * 0.38, sr + cr * 0.38)
        }
        // 7: torch
        7 => {
            let flick = 0.6 + 0.4 * vnoise(t * 8.6 * rate, seed ^ 0x12);
            let cr = clampf(rate, 0.75, 1.35);
            let tl = (band_noise(t, 210.0 * cr, 195.0, seed) * 0.44
                + band_noise(t, 450.0 * cr, 410.0, seed ^ 0x17) * 0.34
                + band_noise(t, 960.0, 860.0, seed ^ 0x23) * 0.18)
                * flick;
            let tr = (band_noise(t, 210.0 * cr, 195.0, seed_r) * 0.44
                + band_noise(t, 450.0 * cr, 410.0, seed_r ^ 0x17) * 0.34
                + band_noise(t, 960.0, 860.0, seed_r ^ 0x23) * 0.18)
                * flick;
            let (wl, wr) = dry_crackles(t, 0.052, 0.28, 2400.0, 9600.0, 1400.0, seed ^ 0x55, 3.0);
            (tl + wl * 1.15, tr + wr * 1.15)
        }
        // 8: beam
        8 => {
            let sh = 0.65 + 0.35 * sinf(TAU * 0.85 * t + seed_f);
            let bl = (band_noise(t, 2250.0, 1980.0, seed) * 0.11
                + band_noise(t, 4700.0, 3900.0, seed ^ 0x19) * 0.08)
                * sh;
            let br = (band_noise(t, 2250.0, 1980.0, seed_r) * 0.11
                + band_noise(t, 4700.0, 3900.0, seed_r ^ 0x19) * 0.08)
                * sh;
            (bl, br)
        }
        // 9: shadow
        _ => {
            let sl = band_noise(t, 255.0, 225.0, seed) * 0.56
                + band_noise(t, 500.0, 440.0, seed ^ 0x2d) * 0.42;
            let sr = band_noise(t, 255.0, 225.0, seed_r) * 0.56
                + band_noise(t, 500.0, 440.0, seed_r ^ 0x2d) * 0.42;
            (sl, sr)
        }
    }
}

#[no_mangle]
pub extern "C" fn wasm_audio_render_chunk(
    hdr_ptr: *const f32,
    ctrl_ptr: *const f32,
    ev_ptr: *const f32,
    bed_ptr: *const f32,
    bin_meta_ptr: *const u32,
    bin_idx_ptr: *const u32,
    pass1_ptr: *mut f32,
    out_l_ptr: *mut f32,
    out_r_ptr: *mut f32,
) {
    unsafe {
        let hdr = core::slice::from_raw_parts(hdr_ptr, 20);
        let sample_rate = hdr[0];
        let total_samples = hdr[1] as usize;
        let control_rate_hz = hdr[2];
        let control_count = (hdr[3] as usize).max(2);
        let event_count = hdr[4] as usize;
        let bed_count = hdr[5] as usize;
        let master_gain = hdr[6];
        let shader_gain = hdr[7];
        let click_gain = hdr[8];
        let keyboard_gain = hdr[9];
        let particle_gain = hdr[10];
        let motion_gain = hdr[11];
        let bin_samples = (hdr[12] as usize).max(1);
        let bin_count = (hdr[13] as usize).max(1);
        let chunk_start = hdr[14] as usize;
        let chunk_count = hdr[15] as usize;
        let halo_samples = hdr[16] as usize;
        let fade_samples = hdr[17] as usize;

        let ctrl = core::slice::from_raw_parts(ctrl_ptr, control_count * CTRL_STRIDE);
        let events = core::slice::from_raw_parts(ev_ptr, event_count.max(1) * EVENT_STRIDE);
        let beds = core::slice::from_raw_parts(bed_ptr, bed_count.max(1) * BED_STRIDE);
        let bin_meta = core::slice::from_raw_parts(bin_meta_ptr, bin_count * 2);
        let total_pass1 = halo_samples + chunk_count;
        let pass1 = core::slice::from_raw_parts_mut(pass1_ptr, total_pass1 * 2);
        let out_l = core::slice::from_raw_parts_mut(out_l_ptr, chunk_count);
        let out_r = core::slice::from_raw_parts_mut(out_r_ptr, chunk_count);

        let inv_sr = 1.0 / sample_rate;
        let mut cvals = [0.0f32; CTRL_STRIDE];

        // PASS 1: Parallel per-sample synthesis over [chunk_start - halo_samples .. chunk_start + chunk_count)
        for p_idx in 0..total_pass1 {
            let signed_n = (chunk_start as isize) - (halo_samples as isize) + (p_idx as isize);
            if signed_n < 0 || (signed_n as usize) >= total_samples {
                pass1[p_idx * 2] = 0.0;
                pass1[p_idx * 2 + 1] = 0.0;
                continue;
            }
            let n = signed_n as usize;
            let nf = n as f32;
            let t = nf * inv_sr;
            read_ctrl(ctrl, control_count, control_rate_hz, t, &mut cvals);

            let mut acc_l = 0.0f32;
            let mut acc_r = 0.0f32;
            let mut ev_activity = 0.0f32;

            // 1. Discrete Foley Events in this 0.25s bin
            if event_count > 0 {
                let bin = (n / bin_samples).min(bin_count - 1);
                let b_off = bin_meta[bin * 2] as usize;
                let b_cnt = bin_meta[bin * 2 + 1] as usize;
                if b_cnt > 0 {
                    let bin_slice = core::slice::from_raw_parts(bin_idx_ptr.add(b_off), b_cnt);
                    for &ev_idx in bin_slice {
                        let eb = (ev_idx as usize) * EVENT_STRIDE;
                        let s0 = events[eb];
                        let dur_s = events[eb + 1];
                        if nf < s0 || nf >= s0 + dur_s {
                            continue;
                        }
                        let kind = events[eb + 2] as i32;
                        let ev_gain = events[eb + 3];
                        let pan = events[eb + 4];
                        let pitch = events[eb + 5];
                        let bright = events[eb + 6];
                        let seed_f = events[eb + 7];

                        let cat_gain = match kind {
                            0 | 1 | 2 => click_gain,
                            3 | 4 | 5 | 6 | 12 => keyboard_gain,
                            13 => shader_gain,
                            _ => motion_gain,
                        };
                        if cat_gain <= 0.0001 {
                            continue;
                        }
                        let (el, er) = synth_event(
                            kind,
                            (nf - s0) * inv_sr,
                            dur_s * inv_sr,
                            pitch,
                            bright,
                            seed_f,
                        );
                        let (pl, pr) = pan_gains(pan);
                        let g = ev_gain * cat_gain;
                        acc_l += el * pl * g;
                        acc_r += er * pr * g;
                        let act = if g > 1.0 { 1.0 } else { g };
                        if act > ev_activity {
                            ev_activity = act;
                        }
                    }
                }
            }

            // 2. Continuous Particle & Light Beds (gently pocketed by 3 dB during foreground events)
            if bed_count > 0 && particle_gain > 0.0001 {
                let bed_duck = 1.0 - 0.3 * ev_activity;
                for b in 0..bed_count {
                    let bb = b * BED_STRIDE;
                    let from_s = beds[bb];
                    let to_s = beds[bb + 1];
                    if nf < from_s || nf >= to_s {
                        continue;
                    }
                    let kind = beds[bb + 2] as i32;
                    let inten = beds[bb + 3];
                    let pan = beds[bb + 4];
                    let rate = beds[bb + 5];
                    let seed_f = beds[bb + 7];

                    let fade_samples_bed = sample_rate * 0.08;
                    let edge_in = clampf((nf - from_s) / fade_samples_bed, 0.0, 1.0);
                    let edge_out = clampf((to_s - nf) / fade_samples_bed, 0.0, 1.0);
                    let env = edge_in.min(edge_out);

                    let (bl, br) = synth_bed(kind, t, rate, seed_f);
                    let (pl, pr) = pan_gains(pan);
                    let g = inten * particle_gain * env * bed_duck;
                    acc_l += bl * pl * g;
                    acc_r += br * pr * g;
                }
            }

            // 3. Camera / 3D Tilt Aerodynamic Doppler Whoosh (seamless 4-band crossfade)
            if motion_gain > 0.0001 {
                let vel = clampf(
                    cvals[0] * 0.55 + cvals[1] * 0.45 + cvals[2] * 0.72,
                    0.0,
                    1.5,
                );
                let whoosh_amt = smoothstep(0.06, 1.05, vel);
                if whoosh_amt > 0.001 {
                    let hi_blend = clampf((vel - 0.12) * 0.92, 0.0, 1.0);
                    let air_blend = clampf((vel - 0.3) * 1.08, 0.0, 1.0);
                    let wl = band_noise(t, 240.0, 215.0, 0x202) * (0.095 * (1.0 - 0.3 * hi_blend))
                        + band_noise(t, 560.0, 510.0, 0x212) * (0.115 * (0.6 + 0.4 * hi_blend))
                        + band_noise(t, 1320.0, 1200.0, 0x101) * (0.115 * (0.35 + 0.65 * hi_blend))
                        + band_noise(t, 3100.0, 2650.0, 0x109) * (0.085 * (0.2 + 0.8 * air_blend));
                    let wr = band_noise(t, 240.0, 215.0, 0x517c_c3bf) * (0.095 * (1.0 - 0.3 * hi_blend))
                        + band_noise(t, 560.0, 510.0, 0x517c_c3cf) * (0.115 * (0.6 + 0.4 * hi_blend))
                        + band_noise(t, 1320.0, 1200.0, 0x517c_c2b8) * (0.115 * (0.35 + 0.65 * hi_blend))
                        + band_noise(t, 3100.0, 2650.0, 0x517c_c2c9) * (0.085 * (0.2 + 0.8 * air_blend));
                    let pan_swirl = 0.58 * sinf(t * 2.4);
                    let (pl, pr) = pan_gains(pan_swirl);
                    let wg = whoosh_amt * motion_gain;
                    acc_l += wl * pl * wg;
                    acc_r += wr * pr * wg;
                }
            }

            // 4. Audio Shader Acoustic Texture & Focus Air
            if shader_gain > 0.0001 {
                let focus_y = cvals[3];
                let focus_rate = cvals[4];
                let crt_hum = cvals[8];
                let film_flutter = cvals[9];
                let room_air = cvals[10];
                let sub_air = cvals[13];
                let high_spark = cvals[14];
                let tilt_band = cvals[15];

                let mut sh_l = (band_noise(t, 1600.0, 1450.0, 0x303) * 0.6
                    + band_noise(t, 3400.0, 2900.0, 0x313) * 0.45)
                    * 0.012
                    * room_air;
                let mut sh_r = (band_noise(t, 1600.0, 1450.0, 0x517c_c4b0) * 0.6
                    + band_noise(t, 3400.0, 2900.0, 0x517c_c4c0) * 0.45)
                    * 0.012
                    * room_air;

                if sub_air > 0.005 {
                    sh_l += band_noise(t, 135.0, 110.0, 0x404) * 0.024 * sub_air;
                    sh_r += band_noise(t, 135.0, 110.0, 0x517c_c5b1) * 0.024 * sub_air;
                }
                if tilt_band > 0.005 {
                    let u_f = clampf(1.0 - focus_y, 0.0, 1.0);
                    let w_lo = clampf(1.0 - u_f * 2.0, 0.0, 1.0);
                    let w_hi = clampf(u_f * 2.0 - 1.0, 0.0, 1.0);
                    let w_mid = 1.0 - w_lo - w_hi;
                    let b_gain = 0.022 * tilt_band * (1.0 + focus_rate * 0.75);
                    let tl = band_noise(t, 960.0, 760.0, 0x505) * w_lo
                        + band_noise(t, 2250.0, 1800.0, 0x506) * w_mid
                        + band_noise(t, 4800.0, 3600.0, 0x507) * w_hi;
                    let tr = band_noise(t, 960.0, 760.0, 0x517c_c6b2) * w_lo
                        + band_noise(t, 2250.0, 1800.0, 0x517c_c6b3) * w_mid
                        + band_noise(t, 4800.0, 3600.0, 0x517c_c6b4) * w_hi;
                    sh_l += tl * b_gain;
                    sh_r += tr * b_gain;
                }
                if crt_hum > 0.005 {
                    let tf120 = t * 120.0;
                    let ph120 = (tf120 - floorf(tf120)) * TAU;
                    let tffly = t * 15625.0;
                    let ph_fly = (tffly - floorf(tffly)) * TAU;
                    let hum = (sinf(ph120) * 0.0048 + sinf(ph_fly) * 0.0034) * crt_hum;
                    sh_l += hum + band_noise(t, 1650.0, 1450.0, 0x606) * 0.011 * crt_hum;
                    sh_r += hum + band_noise(t, 1650.0, 1450.0, 0x517c_c7b3) * 0.011 * crt_hum;
                }
                if film_flutter > 0.005 {
                    let tf24 = t * 24.0;
                    let tf35 = t * 3.5;
                    let flutter_mod = 0.68
                        + 0.32
                            * sinf(TAU * (tf24 - floorf(tf24)))
                            * (0.7 + 0.3 * sinf(TAU * (tf35 - floorf(tf35))));
                    sh_l += (band_noise(t, 1250.0, 1120.0, 0x707) * 0.016
                        + band_noise(t, 3600.0, 3000.0, 0x717) * 0.01)
                        * film_flutter
                        * flutter_mod;
                    sh_r += (band_noise(t, 1250.0, 1120.0, 0x517c_c8b4) * 0.016
                        + band_noise(t, 3600.0, 3000.0, 0x517c_c8c4) * 0.01)
                        * film_flutter
                        * flutter_mod;
                }
                if high_spark > 0.005 {
                    sh_l += band_noise(t, 6400.0, 4800.0, 0x808) * 0.012 * high_spark;
                    sh_r += band_noise(t, 6400.0, 4800.0, 0x517c_c9b5) * 0.012 * high_spark;
                }

                acc_l += sh_l * shader_gain;
                acc_r += sh_r * shader_gain;
            }

            pass1[p_idx * 2] = acc_l;
            pass1[p_idx * 2 + 1] = acc_r;
        }

        const TAP_MS_L: [f32; 8] = [9.7, 17.3, 27.1, 39.7, 51.9, 66.1, 82.3, 99.7];
        const TAP_MS_R: [f32; 8] = [11.9, 20.9, 30.7, 43.3, 57.1, 71.9, 88.7, 106.3];
        const TAP_GAIN: [f32; 8] = [0.34, 0.27, 0.22, 0.18, 0.14, 0.11, 0.08, 0.06];
        let dc_stride = ((sample_rate * 0.002) as usize).max(1);

        // PASS 2: Lowpass, Master 45Hz HPF, Per-Preset Spectral Contour, Bitcrush, Early Reflections, Warmth & Limiter
        for i in 0..chunk_count {
            let n = chunk_start + i;
            let t = (n as f32) * inv_sr;
            read_ctrl(ctrl, control_count, control_rate_hz, t, &mut cvals);

            let warmth = cvals[5];
            let bitcrush = cvals[6];
            let lowpass_hz = cvals[7];
            let crt_hum = cvals[8];
            let film_flutter = cvals[9];
            let reverb = cvals[11];
            let stereo_width = cvals[12];
            let high_spark = cvals[14];
            let tilt_band = cvals[15];
            let center_idx = halo_samples + i;

            // 1. Low-pass 9-tap causal Hann-sinc FIR on pass1
            let fc = clampf(lowpass_hz * inv_sr, 0.025, 0.46);
            let (mut dry_l, mut dry_r) = if fc >= 0.42 {
                (pass1[center_idx * 2], pass1[center_idx * 2 + 1])
            } else {
                let mut sum_l = 0.0f32;
                let mut sum_r = 0.0f32;
                let mut w_sum = 0.0f32;
                for m in -4isize..=4 {
                    let tap_i = (center_idx as isize - (4 + m)).max(0) as usize;
                    let w = 0.5 * (1.0 + cosf(PI * (m as f32) / 4.5));
                    let h = if m == 0 {
                        2.0 * fc
                    } else {
                        let mf = m as f32;
                        sinf(TAU * fc * mf) / (PI * mf)
                    };
                    let coeff = w * h;
                    sum_l += pass1[tap_i * 2] * coeff;
                    sum_r += pass1[tap_i * 2 + 1] * coeff;
                    w_sum += coeff;
                }
                let inv_w = if w_sum.abs() > 1e-6 { 1.0 / w_sum } else { 1.0 };
                (sum_l * inv_w, sum_r * inv_w)
            };

            // 2. Clean 45 Hz Master DC/Sub Blocker
            let mut dc_l = 0.0f32;
            let mut dc_r = 0.0f32;
            for d in 0..12 {
                let idx = center_idx.saturating_sub(d * dc_stride);
                dc_l += pass1[idx * 2];
                dc_r += pass1[idx * 2 + 1];
            }
            dry_l -= dc_l * (0.65 / 12.0);
            dry_r -= dc_r * (0.65 / 12.0);

            // 3. Per-Preset Spectral Contour
            if tilt_band > 0.35 || crt_hum > 0.25 {
                let hp_step = if tilt_band > 0.35 { 5usize } else { 7usize };
                let mut lp_l = 0.0f32;
                let mut lp_r = 0.0f32;
                for k in 0..8 {
                    let idx = center_idx.saturating_sub(k * hp_step);
                    lp_l += pass1[idx * 2];
                    lp_r += pass1[idx * 2 + 1];
                }
                lp_l *= 0.125;
                lp_r *= 0.125;
                let hp_amt = clampf((tilt_band * 0.85).max(crt_hum * 0.9), 0.0, 0.92);
                dry_l -= lp_l * hp_amt;
                dry_r -= lp_r * hp_amt;

                let p4 = center_idx.saturating_sub(4);
                let mf_l = dry_l - pass1[p4 * 2] * 0.65;
                let mf_r = dry_r - pass1[p4 * 2 + 1] * 0.65;
                if tilt_band > 0.35 {
                    dry_l += mf_l * (0.48 * tilt_band);
                    dry_r += mf_r * (0.48 * tilt_band);
                } else {
                    let p12 = center_idx.saturating_sub(12);
                    let cab_l = (pass1[center_idx * 2] - pass1[p12 * 2]) * 0.34;
                    let cab_r = (pass1[center_idx * 2 + 1] - pass1[p12 * 2 + 1]) * 0.34;
                    dry_l += cab_l * crt_hum;
                    dry_r += cab_r * crt_hum;
                }
            }

            if film_flutter > 0.3 {
                let p2 = center_idx.saturating_sub(2);
                let pres_l = dry_l - pass1[p2 * 2] * 0.55;
                let pres_r = dry_r - pass1[p2 * 2 + 1] * 0.55;
                let d_slap = (0.018 * sample_rate) as usize;
                let i_slap = center_idx.saturating_sub(d_slap);
                dry_l += pres_l * (0.28 * film_flutter) + pass1[i_slap * 2] * (0.16 * film_flutter);
                dry_r += pres_r * (0.28 * film_flutter) + pass1[i_slap * 2 + 1] * (0.16 * film_flutter);
            }

            if stereo_width > 1.32 {
                let haas_d = (0.00065 * sample_rate) as usize;
                let i_haas = center_idx.saturating_sub(haas_d);
                let p1 = center_idx.saturating_sub(1);
                let air_l = dry_l - pass1[p1 * 2];
                let air_r = dry_r - pass1[p1 * 2 + 1];
                dry_l += air_l * 0.24;
                dry_r = mix(dry_r, pass1[i_haas * 2 + 1], 0.42) + air_r * 0.24;
            }

            // 4. Bitcrush
            if bitcrush > 0.01 {
                let step = if bitcrush < 0.28 {
                    2usize
                } else {
                    1 + (floorf(bitcrush * 5.0) as usize)
                };
                let held_n = (n / step) * step;
                let diff = n - held_n;
                let h_idx = center_idx.saturating_sub(diff);
                let levels = mix(1024.0, 64.0, bitcrush);
                let inv_levels = 1.0 / levels;
                let cl = roundf(pass1[h_idx * 2] * levels) * inv_levels;
                let cr = roundf(pass1[h_idx * 2 + 1] * levels) * inv_levels;
                let mix_b = clampf(bitcrush * 0.92, 0.0, 0.72);
                dry_l = mix(dry_l, cl, mix_b);
                dry_r = mix(dry_r, cr, mix_b);
            }

            // 5. Stereo Early-Reflections Room Air
            if reverb > 0.005 {
                let mut wet_l = 0.0f32;
                let mut wet_r = 0.0f32;
                for tap in 0..8 {
                    let d_l = (TAP_MS_L[tap] * 0.001 * sample_rate) as usize;
                    let d_r = (TAP_MS_R[tap] * 0.001 * sample_rate) as usize;
                    let idx_l = center_idx.saturating_sub(d_l);
                    let idx_l2 = center_idx.saturating_sub(d_l + 2);
                    let idx_r = center_idx.saturating_sub(d_r);
                    let idx_r2 = center_idx.saturating_sub(d_r + 2);
                    let sl_base = (pass1[idx_l * 2] + pass1[idx_l2 * 2]) * 0.5;
                    let sr_base = (pass1[idx_r * 2 + 1] + pass1[idx_r2 * 2 + 1]) * 0.5;
                    let sl_hi = pass1[idx_l * 2] - pass1[idx_l2 * 2];
                    let sr_hi = pass1[idx_r * 2 + 1] - pass1[idx_r2 * 2 + 1];
                    let sl = sl_base + sl_hi * (0.45 * high_spark);
                    let sr_val = sr_base + sr_hi * (0.45 * high_spark);
                    let g = TAP_GAIN[tap];
                    wet_l += (sl * 0.78 + sr_val * 0.22) * g;
                    wet_r += (sr_val * 0.78 + sl * 0.22) * g;
                }
                let mix_r = reverb * 0.38;
                dry_l += wet_l * mix_r;
                dry_r += wet_r * mix_r;
            }

            // 6. Analog Warmth Saturation
            if warmth > 0.01 {
                let drive = 1.0 + warmth * 1.55;
                let inv_norm = 1.0 / tanhf(drive);
                dry_l = tanhf(dry_l * drive) * inv_norm;
                dry_r = tanhf(dry_r * drive) * inv_norm;
            }

            // 7. Stereo Width + Master Bus Lift
            let mid = 0.5 * (dry_l + dry_r);
            let side = 0.5 * (dry_l - dry_r) * stereo_width;
            let mut fl = (mid + side) * (master_gain * 1.48);
            let mut fr = (mid - side) * (master_gain * 1.48);

            // 8. Edge De-click Fade
            if fade_samples > 0 {
                if n == 0 {
                    fl = 0.0;
                    fr = 0.0;
                } else if n < fade_samples {
                    let f = 0.5 - 0.5 * cosf(PI * (n as f32) / (fade_samples as f32));
                    fl *= f;
                    fr *= f;
                }
                let rem = total_samples - 1 - n;
                if rem == 0 {
                    fl = 0.0;
                    fr = 0.0;
                } else if rem < fade_samples {
                    let f = 0.5 - 0.5 * cosf(PI * (rem as f32) / (fade_samples as f32));
                    fl *= f;
                    fr *= f;
                }
            }

            // 9. Mastering Soft-Knee Limiter (-2.4 dBFS nominal ceiling) + NaN/Inf Guard
            fl = if fl.is_finite() { clampf(tanhf(fl * 1.05) * 0.78, -0.82, 0.82) } else { 0.0 };
            fr = if fr.is_finite() { clampf(tanhf(fr * 1.05) * 0.78, -0.82, 0.82) } else { 0.0 };

            out_l[i] = fl;
            out_r[i] = fr;
        }
    }
}
