import { AUDIO_BED_FLOATS, AUDIO_CTRL_FLOATS, AUDIO_EVENT_FLOATS, } from './audioTimeline.js';
import { getSharedWebGPUDevice } from './webgpu.js';
const GPU_CHUNK_SAMPLES = 262144;
const WORKGROUP_SIZE = 256;
const AUDIO_COMPUTE_WGSL = /* wgsl */ `
const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

// hdr[0]: sampleRate, totalSamples, controlRateHz, controlCount
// hdr[1]: eventCount, bedCount, masterGain, shaderGain
// hdr[2]: clickGain, keyboardGain, particleGain, motionGain
// hdr[3]: binSamples, binCount, chunkStartSample, chunkSampleCount
// hdr[4]: haloSamples, fadeSamples, reserved0, reserved1
@group(0) @binding(0) var<uniform> hdr: array<vec4<f32>, 5>;
@group(0) @binding(1) var<storage, read> ctrl: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> events: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read> beds: array<vec4<f32>>;
@group(0) @binding(4) var<storage, read> binMeta: array<vec2<u32>>;
@group(0) @binding(5) var<storage, read> binIndices: array<u32>;
@group(0) @binding(6) var<storage, read_write> pass1Buf: array<vec2<f32>>;
@group(0) @binding(7) var<storage, read_write> outBuf: array<vec2<f32>>;

fn safeTanh(x: f32) -> f32 {
  if (x > 10.0) { return 1.0; }
  if (x < -10.0) { return -1.0; }
  let e2 = exp(2.0 * x);
  return (e2 - 1.0) / (e2 + 1.0);
}

fn hashU32(xin: u32) -> f32 {
  var h = xin;
  h = h ^ (h >> 16u);
  h = h * 0x7feb352du;
  h = h ^ (h >> 15u);
  h = h * 0x846ca68bu;
  h = h ^ (h >> 16u);
  return f32(h & 0x00ffffffu) * (1.0 / 16777216.0);
}

fn vnoise(x: f32, seed: u32) -> f32 {
  let fi = floor(x);
  let i = i32(fi);
  let f = x - fi;
  let u = f * f * (3.0 - 2.0 * f);
  let h0 = hashU32(bitcast<u32>(i) + seed) * 2.0 - 1.0;
  let h1 = hashU32(bitcast<u32>(i + 1) + seed) * 2.0 - 1.0;
  return mix(h0, h1, u);
}

// True stateless quadrature-modulated bandpass noise centered at fc with bandwidth bw (zero DC/sub bleed).
fn bandNoise(t: f32, fc: f32, bw: f32, seed: u32) -> f32 {
  let rate = max(14.0, bw);
  let ni = vnoise(t * rate, seed);
  let nq = vnoise(t * rate, seed ^ 0x9e3779b9u);
  let tf = t * fc;
  let ph = (tf - floor(tf)) * TAU;
  return (ni * cos(ph) + nq * sin(ph)) * 0.70710678;
}

// Phase-integrated bandpass noise for artifact-free Doppler frequency sweeps (zero phase reversal).
fn bandNoisePhase(t: f32, phaseCycles: f32, bw: f32, seed: u32) -> f32 {
  let rate = max(14.0, bw);
  let ni = vnoise(t * rate, seed);
  let nq = vnoise(t * rate, seed ^ 0x9e3779b9u);
  let ph = (phaseCycles - floor(phaseCycles)) * TAU;
  return (ni * cos(ph) + nq * sin(ph)) * 0.70710678;
}

fn panGains(pan: f32) -> vec2<f32> {
  let a = clamp(pan, -1.0, 1.0) * 0.78539816 + 0.78539816;
  return vec2<f32>(cos(a), sin(a));
}

// Inhomogeneous Poisson dry crackle clusters across 2 irrational micro-grids (zero tonal sine pings).
fn dryCrackles(
  t: f32,
  cellDur: f32,
  prob: f32,
  fLo: f32,
  fHi: f32,
  decay: f32,
  seed: u32,
  clusterRate: f32
) -> vec2<f32> {
  var sum = vec2<f32>(0.0, 0.0);
  var clusterGate = 1.0;
  if (clusterRate > 0.01) {
    let cg = 0.5 + 0.5 * vnoise(t * clusterRate, seed ^ 0x7a1b3c5du);
    clusterGate = smoothstep(0.24, 0.72, cg);
  }
  let effProb = clamp(prob * (0.28 + 0.95 * clusterGate), 0.02, 0.92);

  for (var layer: i32 = 0; layer < 2; layer = layer + 1) {
    let cd = select(cellDur * 1.6180339, cellDur, layer == 0);
    let lSeed = seed ^ select(0x632be59bu, 0u, layer == 0);
    let cellBase = i32(floor(t / cd));
    for (var off: i32 = -1; off <= 0; off = off + 1) {
      let c = cellBase + off;
      if (c < 0) { continue; }
      let ch = (bitcast<u32>(c) * 0x9e3779b1u) ^ lSeed;
      if (hashU32(ch) < effProb) {
        let jitter = hashU32(ch ^ 0x85ebca6bu) * 0.88;
        let tFire = (f32(c) + jitter) * cd;
        let dt = t - tFire;
        if (dt >= 0.0 && dt < 0.016) {
          let uFreq = hashU32(ch ^ 0xc2b2ae35u);
          let pFreq = mix(fLo, fHi, uFreq * uFreq);
          let dec = decay * (0.65 + 0.85 * hashU32(ch ^ 0x3c6ef372u));
          let env = exp(-dt * dec) * clamp(dt * 4500.0, 0.0, 1.0);
          let amp = 0.45 + 0.75 * hashU32(ch ^ 0x27d4eb2fu);
          let b1 = bandNoise(dt, pFreq, pFreq * 0.72, ch);
          let b2 = bandNoise(dt, min(14500.0, pFreq * 1.85), min(6400.0, pFreq * 0.8), ch ^ 0x517cc1b7u);
          let sig = (0.62 * b1 + 0.58 * b2) * env * amp;
          let pan = hashU32(ch ^ 0x165667b1u) * 1.4 - 0.7;
          sum = sum + panGains(pan) * sig;
        }
      }
    }
  }
  return sum;
}

// Stereo Poisson raindrop taps + crisp micro-splash air (zero tonal blips, zero <280 Hz mud).
fn rainDrops(t: f32, rate: f32, seed: u32) -> vec2<f32> {
  var sum = vec2<f32>(0.0, 0.0);
  let baseCell = 0.021 / clamp(rate, 0.45, 2.2);
  for (var layer: i32 = 0; layer < 2; layer = layer + 1) {
    let cd = select(baseCell * 1.531, baseCell, layer == 0);
    let lSeed = seed ^ select(0x517cc1b7u, 0u, layer == 0);
    let cellBase = i32(floor(t / cd));
    for (var off: i32 = -1; off <= 0; off = off + 1) {
      let c = cellBase + off;
      if (c < 0) { continue; }
      let ch = (bitcast<u32>(c) * 0x9e3779b1u) ^ lSeed;
      if (hashU32(ch) < 0.62) {
        let jitter = hashU32(ch ^ 0x85ebca6bu) * 0.9;
        let tFire = (f32(c) + jitter) * cd;
        let dt = t - tFire;
        if (dt >= 0.0 && dt < 0.018) {
          let fTap = mix(2400.0, 7400.0, hashU32(ch ^ 0xc2b2ae35u));
          let fSplash = mix(6400.0, 12800.0, hashU32(ch ^ 0x27d4eb2fu));
          let atk = clamp(dt * 4200.0, 0.0, 1.0);
          let tapEnv = exp(-dt * (520.0 + 480.0 * hashU32(ch ^ 0x19u))) * atk;
          let splEnv = exp(-dt * 155.0) * clamp((dt - 0.0008) * 1800.0, 0.0, 1.0);
          let amp = 0.45 + 0.65 * hashU32(ch ^ 0x41u);
          let tap = bandNoise(dt, fTap, fTap * 0.62, ch) * tapEnv * 0.78;
          let splash = bandNoise(dt, fSplash, 4200.0, ch ^ 0x99u) * splEnv * 0.56;
          let pan = hashU32(ch ^ 0x165667b1u) * 1.6 - 0.8;
          sum = sum + panGains(pan) * ((tap + splash) * amp);
        }
      }
    }
  }
  return sum;
}

// Discrete scattered granular spore air puffs (12-24 ms raised-cosine bursts, zero static hiss).
fn sporePuffs(t: f32, seed: u32) -> vec2<f32> {
  var sum = vec2<f32>(0.0, 0.0);
  for (var layer: i32 = 0; layer < 2; layer = layer + 1) {
    let cd = select(0.145, 0.095, layer == 0);
    let lSeed = seed ^ select(0x41a37b1du, 0u, layer == 0);
    let cellBase = i32(floor(t / cd));
    for (var off: i32 = -1; off <= 0; off = off + 1) {
      let c = cellBase + off;
      if (c < 0) { continue; }
      let ch = (bitcast<u32>(c) * 0x9e3779b1u) ^ lSeed;
      if (hashU32(ch) < 0.68) {
        let jitter = hashU32(ch ^ 0x85ebca6bu) * 0.85;
        let tFire = (f32(c) + jitter) * cd;
        let pDur = 0.014 + 0.014 * hashU32(ch ^ 0x33u);
        let dt = t - tFire;
        if (dt >= 0.0 && dt < pDur) {
          let u = dt / pDur;
          let env = 0.5 - 0.5 * cos(TAU * u);
          let fCenter = mix(2400.0, 8200.0, hashU32(ch ^ 0xc2b2ae35u));
          let amp = 0.45 + 0.65 * hashU32(ch ^ 0x27d4eb2fu);
          let sig = (bandNoise(dt, fCenter, fCenter * 0.85, ch) * 0.72
            + bandNoise(dt, min(11500.0, fCenter * 1.65), fCenter * 0.7, ch ^ 0x77u) * 0.35) * env * amp;
          let pan = hashU32(ch ^ 0x165667b1u) * 1.7 - 0.85;
          sum = sum + panGains(pan) * sig;
        }
      }
    }
  }
  return sum;
}

struct CtrlFrame {
  v0: vec4<f32>,
  v1: vec4<f32>,
  v2: vec4<f32>,
  v3: vec4<f32>,
}

fn readCtrl(t: f32, controlCount: u32, controlRateHz: f32) -> CtrlFrame {
  let maxIdx = controlCount - 1u;
  let pos = clamp(t * controlRateHz, 0.0, f32(maxIdx));
  let c0 = min(maxIdx, u32(pos));
  let c1 = min(maxIdx, c0 + 1u);
  let frac = pos - f32(c0);
  let b0 = c0 * 4u;
  let b1 = c1 * 4u;
  return CtrlFrame(
    mix(ctrl[b0 + 0u], ctrl[b1 + 0u], frac),
    mix(ctrl[b0 + 1u], ctrl[b1 + 1u], frac),
    mix(ctrl[b0 + 2u], ctrl[b1 + 2u], frac),
    mix(ctrl[b0 + 3u], ctrl[b1 + 3u], frac)
  );
}

fn synthEvent(kind: i32, dt: f32, dur: f32, pitch: f32, brightness: f32, seedF: f32) -> vec2<f32> {
  let seed = bitcast<u32>(i32(clamp(seedF * 100000.0, -2.0e9, 2.0e9))) + 0x13579bdfu;
  let m1 = 0.88 + 0.24 * hashU32(seed ^ 0x11u);
  let m2 = 0.86 + 0.28 * hashU32(seed ^ 0x29u);
  let m3 = 0.86 + 0.28 * hashU32(seed ^ 0x47u);
  let atk = clamp(dt / 0.00028, 0.0, 1.0);
  let rel = clamp((dur - dt) / 0.0032, 0.0, 1.0);
  let win = atk * rel;

  var out = vec2<f32>(0.0, 0.0);

  if (kind == 0) {
    // 0: clickDown — crisp Omron microswitch snap + tight ABS shell resonance (zero <180 Hz mud)
    let leaf = bandNoise(dt, 3550.0 * pitch * m1, 1850.0, seed ^ 0x05u) * exp(-dt * 2300.0) * 0.34;
    let d1 = max(0.0, dt - 0.00035);
    let mGate = clamp((dt - 0.00025) * 4500.0, 0.0, 1.0);
    let snapMid = bandNoise(d1, (3650.0 + 1150.0 * brightness) * pitch * m2, 2200.0, seed) * exp(-d1 * 960.0) * 0.92;
    let snapAir = bandNoise(d1, (8200.0 + 2600.0 * brightness) * m3, 5200.0, seed ^ 0x33u) * exp(-d1 * 1280.0) * 0.68;
    let shell = sin(TAU * (520.0 * pitch * m1) * d1) * exp(-d1 * 235.0) * 0.26
      + bandNoise(d1, 1520.0 * pitch * m2, 720.0, seed ^ 0x77u) * exp(-d1 * 380.0) * 0.36;
    let s = leaf + (snapMid + snapAir + shell) * mGate;
    out = vec2<f32>(s, s);
  } else if (kind == 1) {
    // 1: clickUp — lighter higher-pitched microswitch release snap (zero <380 Hz)
    let snap = bandNoise(dt, (4850.0 + 1400.0 * brightness) * pitch * m2, 2500.0, seed) * exp(-dt * 1080.0) * 0.82;
    let air = bandNoise(dt, (9400.0 + 2200.0 * brightness) * m3, 5400.0, seed ^ 0x55u) * exp(-dt * 1420.0) * 0.62;
    let topCase = sin(TAU * (1280.0 * pitch * m1) * dt) * exp(-dt * 420.0) * 0.16;
    let s = snap + air + topCase;
    out = vec2<f32>(s, s);
  } else if (kind == 2) {
    // 2: dragTick — crisp tactile micro-detent + faint desk/trackpad glide
    let det = bandNoise(dt, (3200.0 + 1800.0 * brightness) * pitch * m1, 2200.0, seed) * exp(-dt * 760.0) * 0.72
      + bandNoise(dt, 7800.0 * m2, 4200.0, seed ^ 0x17u) * exp(-dt * 1150.0) * 0.44;
    let glide = bandNoise(dt, 1850.0 * pitch, 1100.0, seed ^ 0x89u) * exp(-dt * 145.0) * 0.2;
    let s = det + glide;
    out = vec2<f32>(s, s);
  } else if (kind == 3) {
    // 3: keyChar — 3-layer tactile mechanical switch (pre-travel leaf + dual HF stem snap + 3-mode PBT/plate thock)
    let leaf = bandNoise(dt, 3550.0 * pitch * m1, 1650.0, seed ^ 0x11u) * exp(-dt * 2100.0) * 0.28;
    let d2 = max(0.0, dt - 0.00065);
    let bGate = clamp((dt - 0.0005) * 4200.0, 0.0, 1.0);
    let snapPres = bandNoise(d2, (3950.0 + 1350.0 * brightness) * pitch * m2, 2400.0, seed) * exp(-d2 * 840.0) * 0.88;
    let snapAir = bandNoise(d2, (8600.0 + 2500.0 * brightness) * m3, 5400.0, seed ^ 0x43u) * exp(-d2 * 1180.0) * 0.64;
    let mode1 = (0.55 * sin(TAU * (258.0 * pitch * m1) * d2) + 0.45 * bandNoise(d2, 295.0 * pitch * m1, 130.0, seed ^ 0x05u)) * exp(-d2 * 125.0) * 0.34;
    let mode2 = (0.42 * sin(TAU * (760.0 * pitch * m2) * d2) + 0.58 * bandNoise(d2, 830.0 * pitch * m2, 360.0, seed ^ 0x17u)) * exp(-d2 * 195.0) * 0.38;
    let mode3 = (0.34 * sin(TAU * (1860.0 * pitch * m3) * d2) + 0.66 * bandNoise(d2, 1980.0 * pitch * m3, 980.0, seed ^ 0x23u)) * exp(-d2 * 320.0) * 0.48;
    let s = leaf + (snapPres + snapAir + mode1 + mode2 + mode3) * bGate;
    out = vec2<f32>(s, s);
  } else if (kind == 4) {
    // 4: keySpace — hollow wide PBT spacebar thock + dual stabilizer wire micro-rattles
    let thock = (0.58 * sin(TAU * (182.0 * pitch * m1) * dt) + 0.42 * bandNoise(dt, 215.0 * pitch * m1, 110.0, seed ^ 0x09u)) * exp(-dt * 95.0) * 0.46;
    let bar = (0.4 * sin(TAU * (610.0 * pitch * m2) * dt) + 0.6 * bandNoise(dt, 680.0 * pitch * m2, 320.0, seed ^ 0x19u)) * exp(-dt * 165.0) * 0.36;
    let clack = bandNoise(dt, 1620.0 * pitch * m3, 860.0, seed ^ 0x27u) * exp(-dt * 280.0) * 0.42;
    let snap = bandNoise(dt, 4100.0 * m2, 2500.0, seed) * exp(-dt * 760.0) * 0.72
      + bandNoise(dt, 8400.0 * m3, 4800.0, seed ^ 0x3bu) * exp(-dt * 1080.0) * 0.48;
    var stab = 0.0;
    if (dt > 0.00085) {
      let ds1 = dt - 0.00085;
      stab = stab + bandNoise(ds1, 3100.0 * m1, 1800.0, seed ^ 0x61u) * exp(-ds1 * 720.0) * 0.36;
    }
    if (dt > 0.0023) {
      let ds2 = dt - 0.0023;
      stab = stab + (bandNoise(ds2, 4200.0 * m3, 2100.0, seed ^ 0x73u) * 0.28 + bandNoise(ds2, 7600.0 * m2, 3600.0, seed ^ 0x85u) * 0.22) * exp(-ds2 * 640.0);
    }
    let s = thock + bar + clack + snap + stab;
    out = vec2<f32>(s, s);
  } else if (kind == 5) {
    // 5: keyReturn — heavy stabilized Enter/Return with secondary clack & faint steel plate ping
    let thock = (0.54 * sin(TAU * (212.0 * pitch * m1) * dt) + 0.46 * bandNoise(dt, 250.0 * pitch * m1, 125.0, seed ^ 0x07u)) * exp(-dt * 105.0) * 0.42;
    let plate = (0.4 * sin(TAU * (740.0 * pitch * m2) * dt) + 0.6 * bandNoise(dt, 820.0 * pitch * m2, 380.0, seed ^ 0x1du)) * exp(-dt * 175.0) * 0.38;
    let snap = bandNoise(dt, 4250.0 * m2, 2400.0, seed) * exp(-dt * 780.0) * 0.86
      + bandNoise(dt, 9100.0 * m3, 5200.0, seed ^ 0x41u) * exp(-dt * 1120.0) * 0.6;
    let ping = sin(TAU * (2880.0 * pitch * m1) * dt) * exp(-dt * 92.0) * 0.07;
    var stab = 0.0;
    if (dt > 0.0018) {
      let ds = dt - 0.0018;
      stab = (bandNoise(ds, 2450.0 * m3, 1400.0, seed ^ 0x77u) * 0.38 + bandNoise(ds, 5600.0 * m1, 2600.0, seed ^ 0x91u) * 0.28) * exp(-ds * 580.0);
    }
    let s = thock + plate + snap + ping + stab;
    out = vec2<f32>(s, s);
  } else if (kind == 6) {
    // 6: keycapPress — close-mic mechanical shortcut keycap press
    let leaf = bandNoise(dt, 3650.0 * pitch * m1, 1750.0, seed ^ 0x13u) * exp(-dt * 2000.0) * 0.3;
    let d2 = max(0.0, dt - 0.00055);
    let bGate = clamp((dt - 0.0004) * 4400.0, 0.0, 1.0);
    let mode1 = (0.52 * sin(TAU * (242.0 * pitch * m1) * d2) + 0.48 * bandNoise(d2, 285.0 * pitch * m1, 140.0, seed ^ 0x0bu)) * exp(-d2 * 118.0) * 0.36;
    let mode2 = (0.4 * sin(TAU * (780.0 * pitch * m2) * d2) + 0.6 * bandNoise(d2, 860.0 * pitch * m2, 380.0, seed ^ 0x1fu)) * exp(-d2 * 185.0) * 0.38;
    let mode3 = bandNoise(d2, 1920.0 * pitch * m3, 1020.0, seed ^ 0x2bu) * exp(-d2 * 310.0) * 0.46;
    let snap = bandNoise(d2, (4100.0 + 1300.0 * brightness) * m2, 2400.0, seed) * exp(-d2 * 820.0) * 0.92
      + bandNoise(d2, (8900.0 + 2400.0 * brightness) * m3, 5400.0, seed ^ 0x4bu) * exp(-d2 * 1160.0) * 0.66;
    let s = leaf + (mode1 + mode2 + mode3 + snap) * bGate;
    out = vec2<f32>(s, s);
  } else if (kind == 12) {
    // 12: keyUp — authentic mechanical key-release UPSTROKE top-housing clack (zero <220 Hz mud!)
    let topBody = (0.42 * sin(TAU * (510.0 * pitch * m1) * dt) + 0.58 * bandNoise(dt, 580.0 * pitch * m1, 240.0, seed ^ 0x15u)) * exp(-dt * 240.0) * 0.24;
    let topClack = bandNoise(dt, (3200.0 + 1400.0 * brightness) * pitch * m2, 2100.0, seed) * exp(-dt * 540.0) * 0.78;
    let springAir = bandNoise(dt, (8200.0 + 2600.0 * brightness) * m3, 5000.0, seed ^ 0x5du) * exp(-dt * 860.0) * 0.64;
    let springTing = sin(TAU * (3650.0 * pitch * m2) * dt) * exp(-dt * 230.0) * 0.08;
    let s = topBody + topClack + springAir + springTing;
    out = vec2<f32>(s, s);
  } else if (kind == 7) {
    // 7: slashWhoosh — 3 tightly overlapping wide-bw analytical Doppler sweeps (fills 250-5500 Hz seamlessly!)
    let u = clamp(dt / dur, 0.0, 1.0);
    let env = pow(sin(PI * u), 1.25) * exp(-u * 0.62);
    let phSub = 150.0 * dt + (440.0 * dur / PI) * (1.0 - cos(PI * u));
    let phMid = 400.0 * dt + (1780.0 * dur / PI) * (1.0 - cos(PI * u));
    let phHi = 1280.0 * dt + (4100.0 * dur / PI) * (1.0 - cos(PI * u));
    let airL = bandNoisePhase(dt, phSub * pitch, 380.0, seed ^ 0x13u) * 0.58
      + bandNoisePhase(dt, phMid * pitch, 1450.0, seed) * 0.88
      + bandNoisePhase(dt, phHi * pitch, 2900.0, seed ^ 0x29u) * 0.46;
    let airR = bandNoisePhase(dt, phSub * pitch, 380.0, seed ^ 0x517cc1bau) * 0.58
      + bandNoisePhase(dt, phMid * pitch, 1450.0, seed ^ 0x517cc1b7u) * 0.88
      + bandNoisePhase(dt, phHi * pitch, 2900.0, seed ^ 0x517cc1d0u) * 0.46;
    let apex = dur * 0.28;
    var edgeL = 0.0;
    var edgeR = 0.0;
    if (dt > apex) {
      let da = dt - apex;
      let edgeEnv = exp(-da * 110.0) * clamp(da * 3000.0, 0.0, 1.0);
      edgeL = bandNoise(da, 5200.0 * pitch, 3800.0, seed ^ 0x99u) * edgeEnv * 0.42
        + sin(TAU * (1950.0 * pitch) * da) * exp(-da * 55.0) * 0.08;
      edgeR = bandNoise(da, 5200.0 * pitch, 3800.0, seed ^ 0x517cc999u) * edgeEnv * 0.42
        + sin(TAU * (1950.0 * pitch) * da) * exp(-da * 55.0) * 0.08;
    }
    out = vec2<f32>(airL * env + edgeL, airR * env + edgeR);
  } else if (kind == 8) {
    // 8: drawTick — crisp vector/metric settle tick (zero <350 Hz)
    let tick = bandNoise(dt, 2800.0 * pitch * m1, 1600.0, seed) * exp(-dt * 420.0) * 0.68
      + bandNoise(dt, 7600.0 * m2, 4200.0, seed ^ 0x21u) * exp(-dt * 760.0) * 0.48
      + sin(TAU * (1480.0 * pitch) * dt) * exp(-dt * 380.0) * 0.22;
    out = vec2<f32>(tick, tick);
  } else if (kind == 9) {
    // 9: flashImpact — tight 28ms punch + 220-780 Hz chest bridge + shutter snap & wide overlapping air tail
    let punchPhase = (58.0 * dt + (64.0 / 34.0) * (1.0 - exp(-34.0 * dt))) * pitch;
    let punch = sin(TAU * punchPhase) * exp(-dt * 34.0) * 0.46;
    let chest = (bandNoise(dt, 340.0 * m1, 300.0, seed ^ 0x15u) * 0.62
      + bandNoise(dt, 780.0 * m2, 680.0, seed ^ 0x25u) * 0.46) * exp(-dt * 23.0);
    let shutter = (bandNoise(dt, 2600.0 * m1, 2200.0, seed) * 0.56
      + bandNoise(dt, 6200.0 * m2, 4800.0, seed ^ 0x35u) * 0.48) * exp(-dt * 115.0);
    let airL = (bandNoise(dt, 1850.0, 1650.0, seed ^ 0x41u) * 0.34
      + bandNoise(dt, 4400.0, 3600.0, seed ^ 0x67u) * 0.28
      + bandNoise(dt, 8400.0, 5200.0, seed ^ 0x89u) * 0.16) * exp(-dt * 11.5);
    let airR = (bandNoise(dt, 1850.0, 1650.0, seed ^ 0x517cc141u) * 0.34
      + bandNoise(dt, 4400.0, 3600.0, seed ^ 0x517cc167u) * 0.28
      + bandNoise(dt, 8400.0, 5200.0, seed ^ 0x517cc189u) * 0.16) * exp(-dt * 11.5);
    out = vec2<f32>(punch + chest + shutter + airL, punch + chest + shutter + airR);
  } else if (kind == 10) {
    // 10: pixelHudBlip — dry bit-stepped retro percussive click (zero <450 Hz, zero sustained melody)
    let dtQ = floor(dt * 12000.0) * (1.0 / 12000.0);
    let stepEnv = exp(-dt * 280.0);
    let ph = (1100.0 * dtQ + (1100.0 / 260.0) * (1.0 - exp(-260.0 * dtQ))) * pitch;
    let crunch = bandNoise(dtQ, 4800.0 * m1, 3200.0, seed) * exp(-dt * 390.0) * 0.64
      + bandNoise(dtQ, 8800.0 * m2, 4200.0, seed ^ 0x2fu) * exp(-dt * 520.0) * 0.42;
    let s = sin(TAU * ph) * stepEnv * 0.36 + crunch;
    out = vec2<f32>(s, s);
  } else if (kind == 11) {
    // 11: focusServo — crisp articulated 4-pulse optical lens stepper burst + metal barrel body
    var s = 0.0;
    for (var k: i32 = 0; k < 4; k = k + 1) {
      let tk = f32(k) * 0.0072;
      if (dt >= tk) {
        let dk = dt - tk;
        let kSeed = seed ^ (bitcast<u32>(k + 1) * 0x9e37u);
        let pEnv = exp(-dk * 680.0) * clamp(dk * 4500.0, 0.0, 1.0);
        let kAmp = 1.0 - f32(k) * 0.12;
        s = s + (bandNoise(dk, (2800.0 + f32(k) * 480.0) * pitch, 2100.0, kSeed) * 0.85
          + bandNoise(dk, 6600.0, 3800.0, kSeed ^ 0x11u) * 0.56
          + bandNoise(dk, 1250.0 * pitch, 950.0, kSeed ^ 0x33u) * 0.42
          + sin(TAU * (660.0 * pitch) * dk) * 0.36) * pEnv * kAmp;
      }
    }
    out = vec2<f32>(s, s);
  } else {
    // 13: shaderCue — subtle acoustic transition air sweep + micro optical/relay click
    let u = clamp(dt / dur, 0.0, 1.0);
    let env = sin(PI * u) * exp(-u * 0.6);
    let phSweep = 1200.0 * dt + (4200.0 * brightness * dur / PI) * (1.0 - cos(PI * u));
    let swL = bandNoisePhase(dt, phSweep * pitch, 1900.0, seed) * 0.48
      + bandNoise(dt, 7800.0 * brightness, 4400.0, seed ^ 0x31u) * 0.26;
    let swR = bandNoisePhase(dt, phSweep * pitch, 1900.0, seed ^ 0x517cc1b7u) * 0.48
      + bandNoise(dt, 7800.0 * brightness, 4400.0, seed ^ 0x517cc131u) * 0.26;
    let relay = (bandNoise(dt, 3600.0 * pitch, 2000.0, seed ^ 0x71u) * 0.44
      + bandNoise(dt, 8600.0, 4600.0, seed ^ 0x83u) * 0.34) * exp(-dt * 740.0);
    out = vec2<f32>(swL * env + relay, swR * env + relay);
  }

  return out * win;
}

fn synthBed(kind: i32, t: f32, rate: f32, seedF: f32) -> vec2<f32> {
  let seed = bitcast<u32>(i32(clamp(seedF * 10000.0, -2.0e9, 2.0e9))) + 0x4f1bbcd1u;
  let seedR = seed ^ 0x517cc1b7u;

  if (kind == 0) {
    // 0: fire — seamless overlapping flame body (zero 500-700 Hz gap) + prominent dry wood crackles
    let lfo1 = 0.54 + 0.46 * vnoise(t * 4.8 * rate, seed ^ 0x09u);
    let lfo2 = 0.64 + 0.36 * vnoise(t * 13.1 * rate, seed ^ 0x2bu);
    let flick = lfo1 * lfo2;
    let cr = clamp(rate, 0.75, 1.35);
    let fL = (bandNoise(t, 200.0 * cr, 190.0, seed) * 0.48
      + bandNoise(t, 415.0 * cr, 390.0, seed ^ 0x0du) * 0.42
      + bandNoise(t, 840.0, 760.0, seed ^ 0x19u) * 0.24
      + bandNoise(t, 1680.0, 1480.0, seed ^ 0x37u) * 0.11) * flick;
    let fR = (bandNoise(t, 200.0 * cr, 190.0, seedR) * 0.48
      + bandNoise(t, 415.0 * cr, 390.0, seedR ^ 0x0du) * 0.42
      + bandNoise(t, 840.0, 760.0, seedR ^ 0x19u) * 0.24
      + bandNoise(t, 1680.0, 1480.0, seedR ^ 0x37u) * 0.11) * flick;
    let cracks = dryCrackles(t, 0.038, clamp(0.38 * rate, 0.12, 0.76), 1750.0, 9600.0, 1250.0, seed, 3.6);
    return vec2<f32>(fL, fR) + cracks * 2.35;
  } else if (kind == 1) {
    // 1: smoke — seamless 4-band counter-panning plume (zero 500-1000 Hz trench, zero sub flutter)
    let swirl = 0.5 + 0.5 * sin(TAU * 0.44 * t + seedF);
    let lfoL = 0.52 + 0.48 * vnoise(t * 1.25 * rate, seed ^ 0x03u) * (0.65 + 0.35 * swirl);
    let lfoR = 0.52 + 0.48 * vnoise(t * 1.25 * rate, seedR ^ 0x03u) * (1.0 - 0.35 * swirl);
    let sL = (bandNoise(t, 165.0, 150.0, seed) * 0.44
      + bandNoise(t, 345.0, 315.0, seed ^ 0x0bu) * 0.42
      + bandNoise(t, 720.0, 650.0, seed ^ 0x15u) * 0.28
      + bandNoise(t, 1480.0, 1280.0, seed ^ 0x29u) * 0.14) * lfoL;
    let sR = (bandNoise(t, 165.0, 150.0, seedR) * 0.44
      + bandNoise(t, 345.0, 315.0, seedR ^ 0x0bu) * 0.42
      + bandNoise(t, 720.0, 650.0, seedR ^ 0x15u) * 0.28
      + bandNoise(t, 1480.0, 1280.0, seedR ^ 0x29u) * 0.14) * lfoR;
    return vec2<f32>(sL, sR);
  } else if (kind == 2) {
    // 2: embers — restrained breathing convection draft + crisp prominent floating ember sparks (zero steam wall)
    let conv = 0.35 + 0.65 * pow(clamp(0.5 + 0.5 * vnoise(t * 1.9 * rate, seed ^ 0x0du), 0.0, 1.0), 1.4);
    let dL = (bandNoise(t, 680.0, 620.0, seed ^ 0x07u) * 0.12
      + bandNoise(t, 1550.0, 1400.0, seed) * 0.11
      + bandNoise(t, 3400.0, 3000.0, seed ^ 0x21u) * 0.08
      + bandNoise(t, 7200.0, 5600.0, seed ^ 0x35u) * 0.05) * conv;
    let dR = (bandNoise(t, 680.0, 620.0, seedR ^ 0x07u) * 0.12
      + bandNoise(t, 1550.0, 1400.0, seedR) * 0.11
      + bandNoise(t, 3400.0, 3000.0, seedR ^ 0x21u) * 0.08
      + bandNoise(t, 7200.0, 5600.0, seedR ^ 0x35u) * 0.05) * conv;
    let sparks = dryCrackles(t, 0.031, clamp(0.42 * rate, 0.14, 0.8), 2400.0, 12400.0, 1650.0, seed, 4.4);
    return vec2<f32>(dL, dR) + sparks * 2.15;
  } else if (kind == 3) {
    // 3: spores — delicate granular raised-cosine stereo air puffs over near-silent floor
    let fl = 0.045 * (0.5 + 0.5 * sin(TAU * 0.62 * t + seedF));
    let baseL = bandNoise(t, 1950.0, 1750.0, seed) * fl;
    let baseR = bandNoise(t, 1950.0, 1750.0, seedR) * fl;
    let puffs = sporePuffs(t, seed ^ 0x17u);
    return vec2<f32>(baseL, baseR) + puffs * 0.85;
  } else if (kind == 4) {
    // 4: aura — seamless overlapping warm-to-shimmer non-musical surge + crisp micro-static sparks
    let m1 = 0.52 + 0.48 * sin(TAU * 0.73 * t + seedF);
    let m2 = 0.52 + 0.48 * sin(TAU * 1.31 * t + seedF * 1.7);
    let m3 = 0.52 + 0.48 * sin(TAU * 2.17 * t + seedF * 2.3);
    let aL = bandNoise(t, 460.0, 430.0, seed) * (0.38 * m1)
      + bandNoise(t, 1020.0, 940.0, seed ^ 0x05u) * (0.34 * m2)
      + bandNoise(t, 2150.0, 1950.0, seed ^ 0x13u) * (0.21 * m3)
      + bandNoise(t, 4500.0, 3800.0, seed ^ 0x27u) * (0.11 * m1);
    let aR = bandNoise(t, 460.0, 430.0, seedR) * (0.38 * m2)
      + bandNoise(t, 1020.0, 940.0, seedR ^ 0x05u) * (0.34 * m3)
      + bandNoise(t, 2150.0, 1950.0, seedR ^ 0x13u) * (0.21 * m1)
      + bandNoise(t, 4500.0, 3800.0, seedR ^ 0x27u) * (0.11 * m2);
    let staticBursts = dryCrackles(t, 0.032, clamp(0.36 * rate, 0.1, 0.75), 3100.0, 11800.0, 2100.0, seed, 4.8);
    return vec2<f32>(aL, aR) + staticBursts * 1.55;
  } else if (kind == 5) {
    // 5: rain — restrained seamless rain sheet + foreground crisp stereo Poisson droplet patters
    let modR = 0.8 + 0.2 * vnoise(t * 1.05, seed ^ 0x44u);
    let shL = (bandNoise(t, 740.0, 680.0, seed ^ 0x03u) * 0.09
      + bandNoise(t, 1520.0, 1380.0, seed) * 0.14
      + bandNoise(t, 3050.0, 2750.0, seed ^ 0x11u) * 0.16
      + bandNoise(t, 6100.0, 5200.0, seed ^ 0x23u) * 0.13
      + bandNoise(t, 10200.0, 6800.0, seed ^ 0x31u) * 0.08) * modR;
    let shR = (bandNoise(t, 740.0, 680.0, seedR ^ 0x03u) * 0.09
      + bandNoise(t, 1520.0, 1380.0, seedR) * 0.14
      + bandNoise(t, 3050.0, 2750.0, seedR ^ 0x11u) * 0.16
      + bandNoise(t, 6100.0, 5200.0, seedR ^ 0x23u) * 0.13
      + bandNoise(t, 10200.0, 6800.0, seedR ^ 0x31u) * 0.08) * modR;
    let drops = rainDrops(t, rate, seed);
    return vec2<f32>(shL, shR) + drops * 2.15;
  } else if (kind == 6) {
    // 6: snow — seamless bridged winter air (zero 2.5-4.2 kHz gap) with ±9 dB asymmetric wind swells
    let g1 = 0.5 + 0.5 * vnoise(t * 0.72, seed ^ 0x07u);
    let g2 = 0.5 + 0.5 * sin(TAU * 0.54 * t + seedF);
    let g3 = 0.5 + 0.5 * sin(TAU * 0.31 * t + seedF * 1.9);
    let gust = 0.16 + 0.84 * pow(clamp(0.45 * g1 + 0.35 * g2 + 0.2 * g3, 0.0, 1.0), 1.85);
    let sL = (bandNoise(t, 760.0, 700.0, seed) * 0.34
      + bandNoise(t, 1540.0, 1420.0, seed ^ 0x13u) * 0.32
      + bandNoise(t, 3100.0, 2800.0, seed ^ 0x25u) * 0.22
      + bandNoise(t, 6200.0, 5000.0, seed ^ 0x39u) * 0.11) * gust;
    let sR = (bandNoise(t, 760.0, 700.0, seedR) * 0.34
      + bandNoise(t, 1540.0, 1420.0, seedR ^ 0x13u) * 0.32
      + bandNoise(t, 3100.0, 2800.0, seedR ^ 0x25u) * 0.22
      + bandNoise(t, 6200.0, 5000.0, seedR ^ 0x39u) * 0.11) * gust;
    let cryst = dryCrackles(t, 0.085, 0.24, 5200.0, 11400.0, 1850.0, seed ^ 0x71u, 1.6);
    return vec2<f32>(sL, sR) + cryst * 0.38;
  } else if (kind == 7) {
    // 7: torch — intimate overlapping close-mic flame flicker + crisp wick crackles
    let flick = 0.6 + 0.4 * vnoise(t * 8.6 * rate, seed ^ 0x12u);
    let cr = clamp(rate, 0.75, 1.35);
    let tL = (bandNoise(t, 210.0 * cr, 195.0, seed) * 0.44
      + bandNoise(t, 450.0 * cr, 410.0, seed ^ 0x17u) * 0.34
      + bandNoise(t, 960.0, 860.0, seed ^ 0x23u) * 0.18) * flick;
    let tR = (bandNoise(t, 210.0 * cr, 195.0, seedR) * 0.44
      + bandNoise(t, 450.0 * cr, 410.0, seedR ^ 0x17u) * 0.34
      + bandNoise(t, 960.0, 860.0, seedR ^ 0x23u) * 0.18) * flick;
    let wick = dryCrackles(t, 0.052, 0.28, 2400.0, 9600.0, 1400.0, seed ^ 0x55u, 3.0);
    return vec2<f32>(tL, tR) + wick * 1.15;
  } else if (kind == 8) {
    // 8: beam — subtle restrained radiant air sheen (zero harsh aerosol wall)
    let sh = 0.65 + 0.35 * sin(TAU * 0.85 * t + seedF);
    let bL = (bandNoise(t, 2250.0, 1980.0, seed) * 0.11 + bandNoise(t, 4700.0, 3900.0, seed ^ 0x19u) * 0.08) * sh;
    let bR = (bandNoise(t, 2250.0, 1980.0, seedR) * 0.11 + bandNoise(t, 4700.0, 3900.0, seedR ^ 0x19u) * 0.08) * sh;
    return vec2<f32>(bL, bR);
  }
  // 9: shadow — warm velvety dark room pressure (200-650 Hz, zero sub flutter)
  let sL = bandNoise(t, 255.0, 225.0, seed) * 0.56 + bandNoise(t, 500.0, 440.0, seed ^ 0x2du) * 0.42;
  let sR = bandNoise(t, 255.0, 225.0, seedR) * 0.56 + bandNoise(t, 500.0, 440.0, seedR ^ 0x2du) * 0.42;
  return vec2<f32>(sL, sR);
}

@compute @workgroup_size(256)
fn pass1_main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let pIdx = gid.x;
  let haloSamples = u32(hdr[4].x);
  let chunkCount = u32(hdr[3].w);
  let totalPass1 = haloSamples + chunkCount;
  if (pIdx >= totalPass1) { return; }

  let totalSamples = u32(hdr[0].y);
  let chunkStart = i32(hdr[3].z);
  let signedN = chunkStart - i32(haloSamples) + i32(pIdx);
  if (signedN < 0 || u32(signedN) >= totalSamples) {
    pass1Buf[pIdx] = vec2<f32>(0.0, 0.0);
    return;
  }

  let sampleRate = hdr[0].x;
  let controlRateHz = hdr[0].z;
  let controlCount = max(2u, u32(hdr[0].w));
  let eventCount = u32(hdr[1].x);
  let bedCount = u32(hdr[1].y);
  let shaderGain = hdr[1].w;
  let clickGain = hdr[2].x;
  let keyboardGain = hdr[2].y;
  let particleGain = hdr[2].z;
  let motionGain = hdr[2].w;
  let binSamples = max(1u, u32(hdr[3].x));
  let binCount = max(1u, u32(hdr[3].y));

  let invSr = 1.0 / sampleRate;
  let n = u32(signedN);
  let nf = f32(n);
  let t = nf * invSr;
  let c = readCtrl(t, controlCount, controlRateHz);

  var acc = vec2<f32>(0.0, 0.0);
  var evActivity = 0.0;

  // 1. Discrete Foley Events in 0.25s bin
  if (eventCount > 0u) {
    let bin = min(binCount - 1u, n / binSamples);
    let bMeta = binMeta[bin];
    let bOff = bMeta.x;
    let bCnt = bMeta.y;
    for (var k: u32 = 0u; k < bCnt; k = k + 1u) {
      let evIdx = binIndices[bOff + k];
      let ev0 = events[evIdx * 2u + 0u];
      let ev1 = events[evIdx * 2u + 1u];
      let s0 = ev0.x;
      let durS = ev0.y;
      if (nf < s0 || nf >= s0 + durS) { continue; }
      let kind = i32(ev0.z);
      let evGain = ev0.w;
      let pan = ev1.x;
      let pitch = ev1.y;
      let bright = ev1.z;
      let seedF = ev1.w;

      var catGain = motionGain;
      if (kind <= 2) { catGain = clickGain; }
      else if (kind <= 6 || kind == 12) { catGain = keyboardGain; }
      else if (kind == 13) { catGain = shaderGain; }
      if (catGain <= 0.0001) { continue; }

      let sig = synthEvent(kind, (nf - s0) * invSr, durS * invSr, pitch, bright, seedF);
      let g = evGain * catGain;
      acc = acc + sig * panGains(pan) * g;
      evActivity = max(evActivity, min(1.0, g));
    }
  }

  // 2. Continuous Particle & Light Beds (gently pocketed by 3 dB when foreground UI/motion fires)
  if (bedCount > 0u && particleGain > 0.0001) {
    let fadeBed = sampleRate * 0.08;
    let bedDuck = 1.0 - 0.3 * evActivity;
    for (var b: u32 = 0u; b < bedCount; b = b + 1u) {
      let b0 = beds[b * 2u + 0u];
      let b1 = beds[b * 2u + 1u];
      let fromS = b0.x;
      let toS = b0.y;
      if (nf < fromS || nf >= toS) { continue; }
      let kind = i32(b0.z);
      let inten = b0.w;
      let pan = b1.x;
      let rate = b1.y;
      let seedF = b1.w;

      let env = min(clamp((nf - fromS) / fadeBed, 0.0, 1.0), clamp((toS - nf) / fadeBed, 0.0, 1.0));
      let sig = synthBed(kind, t, rate, seedF);
      acc = acc + sig * panGains(pan) * (inten * particleGain * env * bedDuck);
    }
  }

  // 3. Camera / 3D Tilt Aerodynamic Doppler Whoosh (seamless 4-band velocity crossfade, zero gaps)
  if (motionGain > 0.0001) {
    let vel = clamp(c.v0.x * 0.55 + c.v0.y * 0.45 + c.v0.z * 0.72, 0.0, 1.5);
    let whooshAmt = smoothstep(0.06, 1.05, vel);
    if (whooshAmt > 0.001) {
      let hiBlend = clamp((vel - 0.12) * 0.92, 0.0, 1.0);
      let airBlend = clamp((vel - 0.3) * 1.08, 0.0, 1.0);
      let wL = bandNoise(t, 240.0, 215.0, 0x202u) * (0.095 * (1.0 - 0.3 * hiBlend))
        + bandNoise(t, 560.0, 510.0, 0x212u) * (0.115 * (0.6 + 0.4 * hiBlend))
        + bandNoise(t, 1320.0, 1200.0, 0x101u) * (0.115 * (0.35 + 0.65 * hiBlend))
        + bandNoise(t, 3100.0, 2650.0, 0x109u) * (0.085 * (0.2 + 0.8 * airBlend));
      let wR = bandNoise(t, 240.0, 215.0, 0x517cc3bfu) * (0.095 * (1.0 - 0.3 * hiBlend))
        + bandNoise(t, 560.0, 510.0, 0x517cc3cfu) * (0.115 * (0.6 + 0.4 * hiBlend))
        + bandNoise(t, 1320.0, 1200.0, 0x517cc2b8u) * (0.115 * (0.35 + 0.65 * hiBlend))
        + bandNoise(t, 3100.0, 2650.0, 0x517cc2c9u) * (0.085 * (0.2 + 0.8 * airBlend));
      let panSwirl = 0.58 * sin(t * 2.4);
      acc = acc + vec2<f32>(wL, wR) * panGains(panSwirl) * (whooshAmt * motionGain);
    }
  }

  // 4. Audio Shader Acoustic Texture & Focus Air (seamless bandlimited air)
  if (shaderGain > 0.0001) {
    let focusY = c.v0.w;
    let focusRate = c.v1.x;
    let crtHum = c.v2.x;
    let filmFlutter = c.v2.y;
    let roomAir = c.v2.z;
    let subAir = c.v3.y;
    let highSpark = c.v3.z;
    let tiltBand = c.v3.w;

    var sh = vec2<f32>(
      bandNoise(t, 1600.0, 1450.0, 0x303u) * 0.6 + bandNoise(t, 3400.0, 2900.0, 0x313u) * 0.45,
      bandNoise(t, 1600.0, 1450.0, 0x517cc4b0u) * 0.6 + bandNoise(t, 3400.0, 2900.0, 0x517cc4c0u) * 0.45
    ) * (0.012 * roomAir);

    if (subAir > 0.005) {
      sh = sh + vec2<f32>(
        bandNoise(t, 135.0, 110.0, 0x404u),
        bandNoise(t, 135.0, 110.0, 0x517cc5b1u)
      ) * (0.024 * subAir);
    }
    if (tiltBand > 0.005) {
      let uF = clamp(1.0 - focusY, 0.0, 1.0);
      let wLo = clamp(1.0 - uF * 2.0, 0.0, 1.0);
      let wHi = clamp(uF * 2.0 - 1.0, 0.0, 1.0);
      let wMid = 1.0 - wLo - wHi;
      let bGain = 0.022 * tiltBand * (1.0 + focusRate * 0.75);
      let tL = bandNoise(t, 960.0, 760.0, 0x505u) * wLo
        + bandNoise(t, 2250.0, 1800.0, 0x506u) * wMid
        + bandNoise(t, 4800.0, 3600.0, 0x507u) * wHi;
      let tR = bandNoise(t, 960.0, 760.0, 0x517cc6b2u) * wLo
        + bandNoise(t, 2250.0, 1800.0, 0x517cc6b3u) * wMid
        + bandNoise(t, 4800.0, 3600.0, 0x517cc6b4u) * wHi;
      sh = sh + vec2<f32>(tL, tR) * bGain;
    }
    if (crtHum > 0.005) {
      let ph120 = (t * 120.0 - floor(t * 120.0)) * TAU;
      let phFly = (t * 15625.0 - floor(t * 15625.0)) * TAU;
      let hum = (sin(ph120) * 0.0048 + sin(phFly) * 0.0034) * crtHum;
      sh = sh + vec2<f32>(
        hum + bandNoise(t, 1650.0, 1450.0, 0x606u) * 0.011 * crtHum,
        hum + bandNoise(t, 1650.0, 1450.0, 0x517cc7b3u) * 0.011 * crtHum
      );
    }
    if (filmFlutter > 0.005) {
      let flutterMod = 0.68 + 0.32 * sin(TAU * (t * 24.0 - floor(t * 24.0))) * (0.7 + 0.3 * sin(TAU * (t * 3.5 - floor(t * 3.5))));
      sh = sh + vec2<f32>(
        bandNoise(t, 1250.0, 1120.0, 0x707u) * 0.016 + bandNoise(t, 3600.0, 3000.0, 0x717u) * 0.01,
        bandNoise(t, 1250.0, 1120.0, 0x517cc8b4u) * 0.016 + bandNoise(t, 3600.0, 3000.0, 0x517cc8c4u) * 0.01
      ) * (filmFlutter * flutterMod);
    }
    if (highSpark > 0.005) {
      sh = sh + vec2<f32>(
        bandNoise(t, 6400.0, 4800.0, 0x808u),
        bandNoise(t, 6400.0, 4800.0, 0x517cc9b5u)
      ) * (0.012 * highSpark);
    }

    acc = acc + sh * shaderGain;
  }

  pass1Buf[pIdx] = acc;
}

@compute @workgroup_size(256)
fn pass2_main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let i = gid.x;
  let chunkCount = u32(hdr[3].w);
  if (i >= chunkCount) { return; }

  let sampleRate = hdr[0].x;
  let totalSamples = u32(hdr[0].y);
  let controlRateHz = hdr[0].z;
  let controlCount = max(2u, u32(hdr[0].w));
  let masterGain = hdr[1].z;
  let chunkStart = u32(hdr[3].z);
  let haloSamples = u32(hdr[4].x);
  let fadeSamples = u32(hdr[4].y);

  let invSr = 1.0 / sampleRate;
  let n = chunkStart + i;
  let t = f32(n) * invSr;
  let c = readCtrl(t, controlCount, controlRateHz);

  let warmth = c.v1.y;
  let bitcrush = c.v1.z;
  let lowpassHz = c.v1.w;
  let crtHum = c.v2.x;
  let filmFlutter = c.v2.y;
  let reverb = c.v2.w;
  let stereoWidth = c.v3.x;
  let highSpark = c.v3.z;
  let tiltBand = c.v3.w;
  let centerIdx = haloSamples + i;

  // 1. Linear-phase 9-tap causal Hann-sinc low-pass FIR
  let fc = clamp(lowpassHz * invSr, 0.025, 0.46);
  var dry = pass1Buf[centerIdx];
  if (fc < 0.42) {
    var sum = vec2<f32>(0.0, 0.0);
    var wSum = 0.0;
    for (var m: i32 = -4; m <= 4; m = m + 1) {
      let tapIdx = u32(max(0, i32(centerIdx) - (4 + m)));
      let mf = f32(m);
      let w = 0.5 * (1.0 + cos(PI * mf / 4.5));
      var h = 2.0 * fc;
      if (m != 0) {
        h = sin(TAU * fc * mf) / (PI * mf);
      }
      let coeff = w * h;
      sum = sum + pass1Buf[tapIdx] * coeff;
      wSum = wSum + coeff;
    }
    let invW = select(1.0, 1.0 / wSum, abs(wSum) > 1e-6);
    dry = sum * invW;
  }

  // 2. Clean 45 Hz Master DC/Sub Blocker (12-tap strided Hann moving average subtraction)
  var dcAvg = vec2<f32>(0.0, 0.0);
  let dcStride = max(1u, u32(sampleRate * 0.002));
  for (var d: u32 = 0u; d < 12u; d = d + 1u) {
    let off = d * dcStride;
    let idx = select(0u, centerIdx - off, centerIdx >= off);
    dcAvg = dcAvg + pass1Buf[idx];
  }
  dry = dry - dcAvg * (1.0 / 12.0) * 0.65;

  // 3. Per-Preset Spectral Contour (Tilt-Shift Miniature Focus / CRT Cabinet / Editorial Presence / Anamorphic Haas)
  if (tiltBand > 0.35 || crtHum > 0.25) {
    // Causal ~360 Hz HPF via short moving-average subtraction
    let hpSpan = select(28u, 20u, tiltBand > 0.35);
    var lpLow = vec2<f32>(0.0, 0.0);
    for (var k: u32 = 0u; k < 8u; k = k + 1u) {
      let off = k * (hpSpan / 4u);
      let idx = select(0u, centerIdx - off, centerIdx >= off);
      lpLow = lpLow + pass1Buf[idx];
    }
    lpLow = lpLow * 0.125;
    let hpAmt = clamp(max(tiltBand * 0.85, crtHum * 0.9), 0.0, 0.92);
    dry = dry - lpLow * hpAmt;

    // Mid-presence focus emphasis (1-sample / 4-sample HF focus boost)
    let p4 = select(0u, centerIdx - 4u, centerIdx >= 4u);
    let midFocus = dry - pass1Buf[p4] * 0.65;
    if (tiltBand > 0.35) {
      dry = dry + midFocus * (0.48 * tiltBand);
    } else {
      // CRT cabinet midrange nasal boost (~950 Hz resonance)
      let p12 = select(0u, centerIdx - 12u, centerIdx >= 12u);
      let cab = (pass1Buf[centerIdx] - pass1Buf[p12]) * 0.34;
      dry = dry + cab * crtHum;
    }
  }

  if (filmFlutter > 0.3) {
    // Editorial / 90s cel close-mic presence + 18 ms tight desk slap
    let p2 = select(0u, centerIdx - 2u, centerIdx >= 2u);
    let pres = dry - pass1Buf[p2] * 0.55;
    let dSlap = u32(0.018 * sampleRate);
    let iSlap = select(0u, centerIdx - dSlap, centerIdx >= dSlap);
    dry = dry + pres * (0.28 * filmFlutter) + pass1Buf[iSlap] * (0.16 * filmFlutter);
  }

  if (stereoWidth > 1.32) {
    // Anamorphic Haas stereo micro-spread (0.65 ms R delay blend) + silky air lift
    let haasD = u32(0.00065 * sampleRate);
    let iHaas = select(0u, centerIdx - haasD, centerIdx >= haasD);
    let p1 = select(0u, centerIdx - 1u, centerIdx >= 1u);
    let air = dry - pass1Buf[p1];
    dry = vec2<f32>(dry.x + air.x * 0.24, mix(dry.y, pass1Buf[iHaas].y, 0.42) + air.y * 0.24);
  }

  // 4. Bitcrush (ZOH decimation + soft bit quantization for HD-2D sparkle & CRT/Retro grit)
  if (bitcrush > 0.01) {
    let step = select(1u + u32(floor(bitcrush * 5.0)), 2u, bitcrush < 0.28);
    let heldN = (n / step) * step;
    let diff = n - heldN;
    let hIdx = select(0u, centerIdx - diff, centerIdx >= diff);
    let levels = mix(1024.0, 64.0, bitcrush);
    let invLevels = 1.0 / levels;
    let held = pass1Buf[hIdx];
    let crushed = round(held * levels) * invLevels;
    dry = mix(dry, crushed, clamp(bitcrush * 0.92, 0.0, 0.72));
  }

  // 5. Stereo Early-Reflections Room Air (with bright shimmer tap emphasis for HD-2D / Manhwa)
  if (reverb > 0.005) {
    let tapMsL = array<f32, 8>(9.7, 17.3, 27.1, 39.7, 51.9, 66.1, 82.3, 99.7);
    let tapMsR = array<f32, 8>(11.9, 20.9, 30.7, 43.3, 57.1, 71.9, 88.7, 106.3);
    let tapGain = array<f32, 8>(0.34, 0.27, 0.22, 0.18, 0.14, 0.11, 0.08, 0.06);
    var wetL = 0.0;
    var wetR = 0.0;
    for (var tap: u32 = 0u; tap < 8u; tap = tap + 1u) {
      let dL = u32(tapMsL[tap] * 0.001 * sampleRate);
      let dR = u32(tapMsR[tap] * 0.001 * sampleRate);
      let iL0 = select(0u, centerIdx - dL, centerIdx >= dL);
      let iL1 = select(0u, centerIdx - (dL + 2u), centerIdx >= (dL + 2u));
      let iR0 = select(0u, centerIdx - dR, centerIdx >= dR);
      let iR1 = select(0u, centerIdx - (dR + 2u), centerIdx >= (dR + 2u));
      let slBase = (pass1Buf[iL0].x + pass1Buf[iL1].x) * 0.5;
      let srBase = (pass1Buf[iR0].y + pass1Buf[iR1].y) * 0.5;
      let slHi = pass1Buf[iL0].x - pass1Buf[iL1].x;
      let srHi = pass1Buf[iR0].y - pass1Buf[iR1].y;
      let sl = slBase + slHi * (0.45 * highSpark);
      let sr = srBase + srHi * (0.45 * highSpark);
      let g = tapGain[tap];
      wetL = wetL + (sl * 0.78 + sr * 0.22) * g;
      wetR = wetR + (sr * 0.78 + sl * 0.22) * g;
    }
    dry = dry + vec2<f32>(wetL, wetR) * (reverb * 0.38);
  }

  // 6. Analog Warmth Saturation
  if (warmth > 0.01) {
    let drive = 1.0 + warmth * 1.55;
    let invNorm = 1.0 / safeTanh(drive);
    dry = vec2<f32>(safeTanh(dry.x * drive), safeTanh(dry.y * drive)) * invNorm;
  }

  // 7. Stereo Width + Master Bus Lift (broadcast foley loudness + soft-knee ceiling)
  let mid = 0.5 * (dry.x + dry.y);
  let side = 0.5 * (dry.x - dry.y) * stereoWidth;
  var finalLR = vec2<f32>(mid + side, mid - side) * (masterGain * 1.48);

  // 8. Edge De-click Fade
  if (fadeSamples > 0u) {
    if (n == 0u) {
      finalLR = vec2<f32>(0.0, 0.0);
    } else if (n < fadeSamples) {
      let f = 0.5 - 0.5 * cos(PI * f32(n) / f32(fadeSamples));
      finalLR = finalLR * f;
    }
    let rem = totalSamples - 1u - n;
    if (rem == 0u) {
      finalLR = vec2<f32>(0.0, 0.0);
    } else if (rem < fadeSamples) {
      let f = 0.5 - 0.5 * cos(PI * f32(rem) / f32(fadeSamples));
      finalLR = finalLR * f;
    }
  }

  // 9. Mastering Soft-Knee Limiter (-2.4 dBFS nominal ceiling) + IEEE-754 NaN/Inf Guard
  let cleanL = select(0.0, finalLR.x, abs(finalLR.x) <= 1e6);
  let cleanR = select(0.0, finalLR.y, abs(finalLR.y) <= 1e6);
  let limL = clamp(safeTanh(cleanL * 1.05) * 0.78, -0.82, 0.82);
  let limR = clamp(safeTanh(cleanR * 1.05) * 0.78, -0.82, 0.82);
  outBuf[i] = vec2<f32>(limL, limR);
}
`;
let cachedPipelines = null;
function getAudioPipelines(device) {
    if (cachedPipelines && cachedPipelines.device === device) {
        return cachedPipelines;
    }
    const module = device.createShaderModule({ code: AUDIO_COMPUTE_WGSL });
    const pass1Pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module, entryPoint: 'pass1_main' },
    });
    const pass2Pipeline = device.createComputePipeline({
        layout: 'auto',
        compute: { module, entryPoint: 'pass2_main' },
    });
    cachedPipelines = { device, pass1Pipeline, pass2Pipeline };
    device.lost?.then(() => {
        if (cachedPipelines?.device === device) {
            cachedPipelines = null;
        }
    });
    return cachedPipelines;
}
const GPU_BUF_UNIFORM = 0x0040 | 0x0008; // UNIFORM | COPY_DST
const GPU_BUF_STORAGE = 0x0080 | 0x0008 | 0x0004; // STORAGE | COPY_DST | COPY_SRC
const GPU_BUF_READBACK = 0x0001 | 0x0008; // MAP_READ | COPY_DST
function createAndWriteBuffer(device, data, usage) {
    const byteSize = Math.max(16, Math.ceil(data.byteLength / 16) * 16);
    const buf = device.createBuffer({
        size: byteSize,
        usage,
    });
    device.queue.writeBuffer(buf, 0, data);
    return buf;
}
/**
 * Renders a compiled MotionScene audio timeline (or sample slice) on the GPU via a 2-pass WebGPU WGSL Compute Shader
 * (`@compute @workgroup_size(256)`). Returns `null` cleanly if WebGPU compute is unavailable.
 */
export async function renderAudioWebGPU(compiled, slice) {
    const device = await getSharedWebGPUDevice();
    if (!device || typeof device.createComputePipeline !== 'function') {
        return null;
    }
    const { pass1Pipeline, pass2Pipeline } = getAudioPipelines(device);
    const { totalSamples, header, controls, events, beds, binMeta, binIndices } = compiled;
    const startSample = slice
        ? Math.max(0, Math.min(Math.max(0, totalSamples - 1), Math.round(slice.startSample)))
        : 0;
    const sampleCount = slice
        ? Math.max(1, Math.min(totalSamples - startSample, Math.round(slice.sampleCount)))
        : totalSamples;
    const haloSamples = Math.max(1024, Math.round(header[16]));
    const chunkCap = Math.min(GPU_CHUNK_SAMPLES, sampleCount);
    const pass1Frames = haloSamples + chunkCap;
    const hdrBuf = createAndWriteBuffer(device, header, GPU_BUF_UNIFORM);
    const ctrlBuf = createAndWriteBuffer(device, controls.length >= AUDIO_CTRL_FLOATS ? controls : new Float32Array(AUDIO_CTRL_FLOATS * 2), GPU_BUF_STORAGE);
    const evBuf = createAndWriteBuffer(device, events.length >= AUDIO_EVENT_FLOATS ? events : new Float32Array(AUDIO_EVENT_FLOATS), GPU_BUF_STORAGE);
    const bedBuf = createAndWriteBuffer(device, beds.length >= AUDIO_BED_FLOATS ? beds : new Float32Array(AUDIO_BED_FLOATS), GPU_BUF_STORAGE);
    const binMetaBuf = createAndWriteBuffer(device, binMeta, GPU_BUF_STORAGE);
    const binIdxBuf = createAndWriteBuffer(device, binIndices, GPU_BUF_STORAGE);
    const pass1Buf = device.createBuffer({
        size: pass1Frames * 8,
        usage: 0x0080, // STORAGE
    });
    const outBuf = device.createBuffer({
        size: Math.max(16, chunkCap * 8),
        usage: 0x0080 | 0x0004, // STORAGE | COPY_SRC
    });
    const readbackBuf = device.createBuffer({
        size: Math.max(16, chunkCap * 8),
        usage: GPU_BUF_READBACK,
    });
    const pass1BindGroup = device.createBindGroup({
        layout: pass1Pipeline.getBindGroupLayout(0),
        entries: [
            { binding: 0, resource: { buffer: hdrBuf } },
            { binding: 1, resource: { buffer: ctrlBuf } },
            { binding: 2, resource: { buffer: evBuf } },
            { binding: 3, resource: { buffer: bedBuf } },
            { binding: 4, resource: { buffer: binMetaBuf } },
            { binding: 5, resource: { buffer: binIdxBuf } },
            { binding: 6, resource: { buffer: pass1Buf } },
        ],
    });
    const pass2BindGroup = device.createBindGroup({
        layout: pass2Pipeline.getBindGroupLayout(0),
        entries: [
            { binding: 0, resource: { buffer: hdrBuf } },
            { binding: 1, resource: { buffer: ctrlBuf } },
            { binding: 6, resource: { buffer: pass1Buf } },
            { binding: 7, resource: { buffer: outBuf } },
        ],
    });
    const left = new Float32Array(sampleCount);
    const right = new Float32Array(sampleCount);
    const hdrScratch = new Float32Array(header);
    try {
        for (let offset = 0; offset < sampleCount; offset += chunkCap) {
            const count = Math.min(chunkCap, sampleCount - offset);
            hdrScratch[14] = startSample + offset;
            hdrScratch[15] = count;
            device.queue.writeBuffer(hdrBuf, 0, hdrScratch);
            const encoder = device.createCommandEncoder();
            const cPass1 = encoder.beginComputePass();
            cPass1.setPipeline(pass1Pipeline);
            cPass1.setBindGroup(0, pass1BindGroup);
            cPass1.dispatchWorkgroups(Math.ceil((haloSamples + count) / WORKGROUP_SIZE));
            cPass1.end();
            const cPass2 = encoder.beginComputePass();
            cPass2.setPipeline(pass2Pipeline);
            cPass2.setBindGroup(0, pass2BindGroup);
            cPass2.dispatchWorkgroups(Math.ceil(count / WORKGROUP_SIZE));
            cPass2.end();
            encoder.copyBufferToBuffer(outBuf, 0, readbackBuf, 0, count * 8);
            device.queue.submit([encoder.finish()]);
            await readbackBuf.mapAsync(1, 0, count * 8);
            const mapped = new Float32Array(readbackBuf.getMappedRange(0, count * 8));
            for (let j = 0; j < count; j++) {
                left[offset + j] = mapped[j * 2];
                right[offset + j] = mapped[j * 2 + 1];
            }
            readbackBuf.unmap();
        }
        return { left, right };
    }
    finally {
        try {
            hdrBuf.destroy();
            ctrlBuf.destroy();
            evBuf.destroy();
            bedBuf.destroy();
            binMetaBuf.destroy();
            binIdxBuf.destroy();
            pass1Buf.destroy();
            outBuf.destroy();
            readbackBuf.destroy();
        }
        catch {
            // ignore GPU teardown errors
        }
    }
}
//# sourceMappingURL=audioWebgpu.js.map