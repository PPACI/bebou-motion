import { evaluateGpuParticleTargetsAtStep, fnv1aHash, GPU_PARTICLE_COLOR_MODE_INDEX, GPU_PARTICLE_FIXED_DT, GPU_PARTICLE_POINTER_MODE_INDEX, GPU_PARTICLE_SHAPE_INDEX, GPU_PARTICLE_TARGET_KIND_INDEX, resolveGpuParticlesConfig, sampleGpuParticleTarget, } from './gpuParticlesSampler.js';
import { clamp } from './math.js';
import { evalAnimatable } from './timeline.js';
import { getSharedWebGPUDevice, parseHexRgb01 } from './webgpu.js';
const WORKGROUP_SIZE = 256;
const PARTICLE_BYTES = 64; // 4 x vec4<f32>
const STEP_UNIFORM_FLOATS = 80; // 20 x vec4<f32> = 320 bytes
const STEP_UNIFORM_STRIDE_BYTES = 512; // 256-byte aligned dynamic offset stride
const STEP_UNIFORM_STRIDE_FLOATS = STEP_UNIFORM_STRIDE_BYTES / 4; // 128 floats
const MAX_STEPS_PER_BATCH = 240;
const SNAPSHOT_INTERVAL = 120; // 1.0 s at 120 Hz fixed step
// WebGPU usage bitmasks (avoids requiring @webgpu/types in consumer projects)
const BUF_COPY_SRC = 0x0004;
const BUF_COPY_DST = 0x0008;
const BUF_UNIFORM = 0x0040;
const BUF_STORAGE = 0x0080;
const TEX_TEXTURE_BINDING = 0x04;
const TEX_RENDER_ATTACHMENT = 0x10;
const STAGE_VERTEX = 0x1;
const STAGE_COMPUTE = 0x4;
const COMPUTE_WGSL = /* wgsl */ `
const PI: f32 = 3.14159265359;
const TAU: f32 = 6.28318530718;

struct Particle {
  posVel: vec4<f32>, // xy = pos (layer px), zw = vel (px/s)
  color:  vec4<f32>, // rgb = color [0..1], a = alpha/intensity
  kin:    vec4<f32>, // x = seed01, y = rotAngle, z = angVel, w = shapeId + (isShard ? 16.0 : 0.0)
  extra:  vec4<f32>, // x = lifePhase, y = speedSmooth, z = targetRank01, w = sizeJitter
};

struct TargetSample {
  posWeight: vec4<f32>, // xy = target pos (layer px), z = edgeWeight (0..1), w = activeMask (0 or 1)
  rgba:      vec4<f32>, // source pixel RGBA [0..1]
};

struct SimUniforms {
  u: array<vec4<f32>, 20>,
};

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<storage, read_write> particles: array<Particle>;
@group(0) @binding(2) var<storage, read> targetPrev: array<TargetSample>;
@group(0) @binding(3) var<storage, read> targetCurr: array<TargetSample>;

fn hashU32(xin: u32) -> f32 {
  var h = xin;
  h = h ^ (h >> 16u);
  h = h * 0x7feb352du;
  h = h ^ (h >> 15u);
  h = h * 0x846ca68bu;
  h = h ^ (h >> 16u);
  return f32(h & 0x00ffffffu) * (1.0 / 16777216.0);
}

fn hash2(ix: i32, iy: i32, seed: u32) -> f32 {
  let hx = bitcast<u32>(ix) * 0x27d4eb2du;
  let hy = bitcast<u32>(iy) * 0x165667b1u;
  return hashU32((hx ^ hy) + seed);
}

fn valueNoise2D(p: vec2<f32>, seed: u32) -> f32 {
  let fl = floor(p);
  let i = vec2<i32>(i32(fl.x), i32(fl.y));
  let f = p - fl;
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  let a = hash2(i.x,     i.y,     seed);
  let b = hash2(i.x + 1, i.y,     seed);
  let c = hash2(i.x,     i.y + 1, seed);
  let d = hash2(i.x + 1, i.y + 1, seed);

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 2.0 - 1.0;
}

fn psiField(q: vec2<f32>, seed: u32) -> f32 {
  let n1 = valueNoise2D(q, seed);
  let n2 = valueNoise2D(q * 2.03 + vec2<f32>(17.3, -11.7), seed ^ 0x9e3779b9u);
  return n1 + 0.45 * n2;
}

fn curlNoise2D(pos: vec2<f32>, scale: f32, time: f32, seed: u32) -> vec2<f32> {
  let q = pos * scale + vec2<f32>(time * 0.08, time * 0.18);
  let eps = 0.015;
  let dPsiDy = (psiField(q + vec2<f32>(0.0, eps), seed) - psiField(q - vec2<f32>(0.0, eps), seed)) / (2.0 * eps);
  let dPsiDx = (psiField(q + vec2<f32>(eps, 0.0), seed) - psiField(q - vec2<f32>(eps, 0.0), seed)) / (2.0 * eps);
  return vec2<f32>(dPsiDy, -dPsiDx);
}

fn samplePalette(tIn: f32) -> vec3<f32> {
  let palCount = max(1.0, sim.u[10].w);
  let t = clamp(tIn, 0.0, 1.0) * (palCount - 1.0);
  let i = u32(floor(t));
  let f = fract(t);

  let c0 = sim.u[10].xyz;
  let c1 = sim.u[11].xyz;
  let c2 = sim.u[12].xyz;
  let c3 = sim.u[13].xyz;
  let c4 = sim.u[18].xyz;

  if (i == 0u) { return mix(c0, c1, f); }
  if (i == 1u) { return mix(c1, c2, f); }
  if (i == 2u) { return mix(c2, c3, f); }
  return mix(c3, c4, f);
}

fn sampleShardPalette(tIn: f32) -> vec3<f32> {
  let palCount = max(1.0, sim.u[11].w);
  let t = clamp(tIn, 0.0, 1.0) * (palCount - 1.0);
  let i = u32(floor(t));
  let f = fract(t);

  let c0 = sim.u[14].xyz;
  let c1 = sim.u[15].xyz;
  let c2 = sim.u[16].xyz;
  let c3 = sim.u[17].xyz;

  if (i == 0u) { return mix(c0, c1, f); }
  if (i == 1u) { return mix(c1, c2, f); }
  return mix(c2, c3, f);
}

@compute @workgroup_size(256)
fn init_particles(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let count = u32(sim.u[0].x);
  if (idx >= count) { return; }

  let seedU = u32(sim.u[0].y);
  let w = sim.u[1].y;
  let h = sim.u[1].z;
  let cx = sim.u[12].w;
  let cy = sim.u[13].w;
  let repR = sim.u[2].z;
  let shardRatio = sim.u[6].y;
  let baseShape = sim.u[6].z;
  let shardPoolCount = max(1u, u32(sim.u[6].w));
  let initMode = sim.u[19].w; // 1.0 = start near targetCurr, 0.0 = start in field/vortex

  let h0 = hashU32(seedU ^ (idx * 0x9e3779b9u + 1u));
  let h1 = hashU32(seedU ^ (idx * 0x85ebca6bu + 17u));
  let h2 = hashU32(seedU ^ (idx * 0xc2b2ae35u + 53u));
  let h3 = hashU32(seedU ^ (idx * 0x27d4eb2fu + 97u));
  let h4 = hashU32(seedU ^ (idx * 0x165667b1u + 131u));

  let tCurr = targetCurr[idx];
  var pos = vec2<f32>(0.0, 0.0);

  if (initMode > 0.5 && tCurr.posWeight.w > 0.5) {
    let jitAng = h2 * TAU;
    let jitRad = (h3 * 22.0);
    pos = tCurr.posWeight.xy + vec2<f32>(cos(jitAng), sin(jitAng)) * jitRad;
  } else {
    let minDim = min(w, h);
    let ang = (f32(idx) + h0) / f32(max(1u, count)) * TAU;
    if (repR > 1.0) {
      let rMin = repR * 1.08;
      let rMax = minDim * 0.48;
      let r = rMin + pow(h1, 0.78) * max(32.0, rMax - rMin);
      pos = vec2<f32>(cx + cos(ang) * r * 1.15, cy + sin(ang) * r * 0.96);
    } else {
      pos = vec2<f32>(w * (0.04 + h0 * 0.92), h * (0.04 + h1 * 0.92));
    }
  }

  let d = pos - vec2<f32>(cx, cy);
  let r = length(d);
  var vel = vec2<f32>(0.0, 0.0);
  if (r > 1.0) {
    let tanDir = vec2<f32>(-d.y, d.x) / r;
    let swirlSpd = sim.u[2].y * 0.35 * (0.65 + 0.7 * h3);
    vel = tanDir * swirlSpd;
  }

  let isShard = h4 < shardRatio;
  var shapeId = baseShape;
  if (isShard) {
    let poolSlot = u32(floor(h2 * f32(shardPoolCount))) % shardPoolCount;
    if (poolSlot == 0u) { shapeId = sim.u[7].x; }
    else if (poolSlot == 1u) { shapeId = sim.u[7].y; }
    else if (poolSlot == 2u) { shapeId = sim.u[7].z; }
    else { shapeId = sim.u[7].w; }
  }
  let packedMeta = shapeId + select(0.0, 16.0, isShard);

  let rotAngle = h1 * TAU;
  let angVel = (h3 - 0.5) * 2.8;
  let sizeJitter = select(0.72 + h2 * 0.62, 0.68 + h2 * 0.75, isShard);

  var col = vec3<f32>(1.0, 1.0, 1.0);
  let colorMode = u32(round(sim.u[6].x));
  if (colorMode == 1u && tCurr.posWeight.w > 0.5) {
    col = tCurr.rgba.xyz;
  } else if (isShard) {
    col = sampleShardPalette(fract(h0 * 1.73));
  } else {
    col = samplePalette(h0);
  }

  var p: Particle;
  p.posVel = vec4<f32>(pos, vel);
  p.color = vec4<f32>(col, 1.0);
  p.kin = vec4<f32>(h0, rotAngle, angVel, packedMeta);
  p.extra = vec4<f32>(h1, length(vel), f32(idx) / f32(max(1u, count)), sizeJitter);
  particles[idx] = p;
}

@compute @workgroup_size(256)
fn step_particles(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let count = u32(sim.u[0].x);
  if (idx >= count) { return; }

  let seedU = u32(sim.u[0].y);
  let dt = sim.u[0].z;
  let simTime = sim.u[0].w;
  let stepU = u32(sim.u[1].x);
  let w = sim.u[1].y;
  let h = sim.u[1].z;
  let curlStrength = sim.u[1].w;

  let curlScale = sim.u[2].x;
  let vortex = sim.u[2].y;
  let repellerRadius = sim.u[2].z;
  let repellerStrength = sim.u[2].w;

  let gravity = sim.u[3].x;
  let drag = sim.u[3].y;
  let springStiffness = sim.u[3].z;
  let springDamping = sim.u[3].w;

  let turbulence = sim.u[4].x;
  let targetBlend = sim.u[4].y;
  let springEnvelope = sim.u[4].z;
  let springStrengthScale = sim.u[4].w;

  let burstKind = u32(round(sim.u[5].x));
  let burstImpulse = sim.u[5].y;
  let burstCx = sim.u[5].z;
  let burstCy = sim.u[5].w;

  let colorMode = u32(round(sim.u[6].x));
  let targetCx = sim.u[12].w;
  let targetCy = sim.u[13].w;
  let activeInnerR = sim.u[19].x;

  let pointerPos = sim.u[8].xy;
  let pointerVel = sim.u[8].zw;
  let pointerActive = sim.u[9].x;
  let pointerMode = u32(round(sim.u[9].y));
  let pointerRadius = sim.u[9].z;
  let pointerStrength = sim.u[9].w;

  var p = particles[idx];
  var pos = p.posVel.xy;
  var vel = p.posVel.zw;
  let seed01 = p.kin.x;
  var rotAngle = p.kin.y;
  let angVel = p.kin.z;
  let isShard = p.kin.w >= 15.5;

  let tPrev = targetPrev[idx];
  let tCurr = targetCurr[idx];

  let springLock = clamp(springEnvelope * springStrengthScale, 0.0, 1.0);
  let isTightTarget = springStrengthScale > 0.85;
  let isOuterDust = !isTightTarget && seed01 > 0.85;
  let flowDamp = select(
    clamp(1.0 - 0.52 * springEnvelope * min(1.0, springStrengthScale * 1.8), 0.58, 1.0),
    1.0 - 0.96 * springLock,
    isTightTarget
  );

  var acc = vec2<f32>(0.0, 0.0);

  // 1. 2D divergence-free curl noise field
  let curl = curlNoise2D(pos, curlScale, simTime, seedU);
  acc = acc + curl * curlStrength * flowDamp * select(1.0, 1.18, isOuterDust);

  // 2. Tangential vortex torque & gentle outer elliptical containment
  let center = vec2<f32>(targetCx, targetCy);
  let dCenter = pos - center;
  let rCenter = length(dCenter);
  let invR = 1.0 / max(rCenter, 1.0);
  if (abs(vortex) > 0.01) {
    let tangent = vec2<f32>(-dCenter.y, dCenter.x) * invR;
    let falloff = smoothstep(12.0, 96.0, rCenter) / (1.0 + rCenter * 0.002);
    acc = acc + tangent * vortex * falloff * flowDamp;
  }

  let dustExpand = select(1.0, 1.48, isOuterDust);
  let rxBound = max(64.0, w * 0.47 * dustExpand);
  let ryBound = max(64.0, h * 0.47 * dustExpand);
  let normEllip = length(vec2<f32>(dCenter.x / rxBound, dCenter.y / ryBound));
  if (normEllip > 1.0 && springLock < 0.7) {
    let pullDir = select(vec2<f32>(0.0, 0.0), -dCenter * invR, rCenter > 1.0);
    let containStr = select(680.0, 220.0, isOuterDust);
    acc = acc + pullDir * (normEllip - 1.0) * containStr * (1.0 - springLock);
  }

  // 3. Smooth central repeller void (suppressed during text/image/HTML/figure8 targets unless innerRadius set)
  let effRepR = activeInnerR;
  if (effRepR > 1.0 && repellerStrength > 0.1 && springLock < 0.78) {
    let outerVoid = effRepR * 1.45;
    if (rCenter < outerVoid) {
      let push = smoothstep(outerVoid, effRepR * 0.55, rCenter);
      let fallbackAng = seed01 * TAU;
      let radialOut = select(vec2<f32>(cos(fallbackAng), sin(fallbackAng)), dCenter * invR, rCenter > 0.5);
      let voidGate = 1.0 - smoothstep(0.35, 0.76, springLock);
      acc = acc + radialOut * push * repellerStrength * voidGate;
    }
  }

  // 4. Target spring-damper attraction
  if (springEnvelope > 0.001 && springStrengthScale > 0.001 && tCurr.posWeight.w > 0.5) {
    var tPos = tCurr.posWeight.xy;
    if (tPrev.posWeight.w > 0.5) {
      tPos = mix(tPrev.posWeight.xy, tCurr.posWeight.xy, targetBlend);
    }
    let tightBoost = select(select(1.0, 0.28, isOuterDust), 1.0 + 1.6 * smoothstep(0.75, 1.0, springLock), isTightTarget);
    let k = springStiffness * springEnvelope * springStrengthScale * tightBoost;
    let dampScale = select(0.28, 1.0, isTightTarget);
    let c = 2.0 * sqrt(max(0.01, k)) * springDamping * dampScale;
    acc = acc + (tPos - pos) * k - vel * c * springEnvelope;
  }

  // 5. One-shot exact-step transition impulse ('shatter' / 'swirl')
  if (burstKind > 0u && burstImpulse > 0.1) {
    let db = pos - vec2<f32>(burstCx, burstCy);
    let rb = length(db);
    let bRand = hashU32(seedU ^ (idx * 0x9e3779b9u) ^ (stepU * 0x85ebca6bu));
    let fallbackAng = seed01 * TAU;
    let radDir = select(vec2<f32>(cos(fallbackAng), sin(fallbackAng)), db / rb, rb > 1.0);
    if (burstKind == 1u) {
      vel = vel + (radDir * (0.62 + 0.76 * bRand) + curl * 0.42) * burstImpulse;
    } else if (burstKind == 2u) {
      let tanDir = vec2<f32>(-radDir.y, radDir.x);
      vel = vel + (tanDir * (0.72 + 0.56 * bRand) + radDir * 0.28) * burstImpulse;
    }
  }

  // 6. Gravity & micro-turbulence
  acc.y = acc.y + gravity * (1.0 - 0.86 * springLock);
  if (turbulence > 0.05) {
    let jx = hashU32((idx * 0x27d4eb2du) ^ (stepU * 0x9e3779b9u) ^ seedU) * 2.0 - 1.0;
    let jy = hashU32((idx * 0x165667b1u) ^ (stepU * 0xc2b2ae35u) ^ (seedU + 37u)) * 2.0 - 1.0;
    acc = acc + vec2<f32>(jx, jy) * turbulence * mix(1.0, 0.25, springLock);
  }

  // 7. Live pointer force (strictly disabled when pointerActive <= 0.5)
  if (pointerActive > 0.5 && pointerRadius > 1.0) {
    let dp = pos - pointerPos;
    let dist = length(dp);
    if (dist < pointerRadius) {
      let fall0 = 1.0 - smoothstep(0.0, pointerRadius, dist);
      let fall = fall0 * fall0;
      let radDir = select(vec2<f32>(1.0, 0.0), dp / dist, dist > 0.5);
      let tanDir = vec2<f32>(-radDir.y, radDir.x);
      if (pointerMode == 0u) {
        acc = acc + radDir * pointerStrength * fall;
      } else if (pointerMode == 1u) {
        acc = acc - radDir * pointerStrength * fall;
      } else if (pointerMode == 2u) {
        acc = acc + (tanDir * 0.92 + radDir * 0.36) * pointerStrength * fall;
      } else {
        acc = acc + (pointerVel * 2.6 + tanDir * pointerStrength * 0.65) * fall;
      }
    }
  }

  // 8. Semi-implicit Euler integration & safe clamping
  vel = (vel + acc * dt) * exp(-drag * dt);
  var spd = length(vel);
  let maxSpeed = 2400.0;
  if (spd > maxSpeed) {
    vel = vel * (maxSpeed / spd);
    spd = maxSpeed;
  }
  pos = pos + vel * dt;

  // Keep runaway particles gently within generous outer margin
  let padX = w * 0.32;
  let padY = h * 0.32;
  if (pos.x < -padX) { pos.x = -padX; vel.x = abs(vel.x) * 0.4; }
  else if (pos.x > w + padX) { pos.x = w + padX; vel.x = -abs(vel.x) * 0.4; }
  if (pos.y < -padY) { pos.y = -padY; vel.y = abs(vel.y) * 0.4; }
  else if (pos.y > h + padY) { pos.y = h + padY; vel.y = -abs(vel.y) * 0.4; }

  let curlCross = vel.x * curl.y - vel.y * curl.x;
  rotAngle = rotAngle + (angVel + clamp(curlCross * 0.002, -4.0, 4.0)) * dt;

  let speedSmooth = mix(p.extra.y, spd, 0.14);
  let lifePhase = p.extra.x + dt;

  // 9. Color update
  var col = p.color.xyz;
  var alpha = p.color.w;
  if (colorMode == 1u) {
    if (tCurr.posWeight.w > 0.5) {
      let mixRate = clamp(dt * 7.5 + springEnvelope * 0.22, 0.04, 1.0);
      col = mix(col, tCurr.rgba.xyz, mixRate);
      alpha = mix(alpha, tCurr.rgba.w, mixRate);
    } else {
      let targetPal = select(samplePalette(clamp(speedSmooth / 480.0 * 0.6 + seed01 * 0.4, 0.0, 1.0)), sampleShardPalette(fract(seed01 * 1.73)), isShard);
      col = mix(col, targetPal, dt * 3.0);
    }
  } else if (colorMode == 2u) {
    let tVel = clamp(speedSmooth / 520.0, 0.0, 1.0);
    let baseC = samplePalette(tVel);
    let hotC = mix(baseC, vec3<f32>(1.0, 0.98, 0.93), smoothstep(0.62, 1.0, tVel) * 0.55);
    col = mix(col, hotC, dt * 8.0);
    alpha = 1.0;
  } else {
    let targetC = select(
      samplePalette(clamp(speedSmooth / 460.0 * 0.62 + seed01 * 0.38, 0.0, 1.0)),
      sampleShardPalette(fract(seed01 * 1.73 + lifePhase * 0.05)),
      isShard
    );
    col = mix(col, targetC, clamp(dt * 6.5, 0.02, 1.0));
    alpha = 1.0;
  }

  p.posVel = vec4<f32>(pos, vel);
  p.color = vec4<f32>(col, alpha);
  p.kin.y = rotAngle;
  p.extra.x = lifePhase;
  p.extra.y = speedSmooth;
  particles[idx] = p;
}
`;
const RENDER_WGSL = /* wgsl */ `
struct Particle {
  posVel: vec4<f32>,
  color:  vec4<f32>,
  kin:    vec4<f32>,
  extra:  vec4<f32>,
};

struct RenderUniforms {
  r: array<vec4<f32>, 6>,
  // r[0]: sceneW, sceneH, srcW, srcH
  // r[1]: camX, camY, camZoom, camRotRad
  // r[2]: layerX, layerY, layerScaleX, layerScaleY
  // r[3]: layerRotRad, layerOpacity, isFixed, blendMode (0 additive, 1 alpha)
  // r[4]: size, shardSize, stretch, shardStroke
  // r[5]: microGain, shardGain, count, reserved
};

@group(0) @binding(0) var<uniform> ru: RenderUniforms;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) localUv: vec2<f32>,
  @location(1) color: vec4<f32>,
  @location(2) shapeInfo: vec4<f32>, // x = shapeId, y = aspect, z = strokeHalf, w = aaWidth
};

@vertex
fn vs_particle(
  @builtin(vertex_index) vid: u32,
  @builtin(instance_index) iid: u32
) -> VsOut {
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>( 1.0,  1.0)
  );
  let corner = corners[vid];
  let p = particles[iid];

  let sceneW = ru.r[0].x;
  let sceneH = ru.r[0].y;
  let srcW = ru.r[0].z;
  let srcH = ru.r[0].w;

  let camX = ru.r[1].x;
  let camY = ru.r[1].y;
  let camZoom = ru.r[1].z;
  let camRot = ru.r[1].w;

  let layerX = ru.r[2].x;
  let layerY = ru.r[2].y;
  let layerSx = ru.r[2].z;
  let layerSy = ru.r[2].w;

  let layerRot = ru.r[3].x;
  let layerOpacity = ru.r[3].y;
  let isFixed = ru.r[3].z > 0.5;
  let isAlphaBlend = ru.r[3].w > 0.5;

  let baseSize = ru.r[4].x;
  let shardSize = ru.r[4].y;
  let stretch = ru.r[4].z;
  let shardStroke = ru.r[4].w;

  let microGain = ru.r[5].x;
  let shardGain = ru.r[5].y;
  let tightLock = ru.r[5].w;

  let isShard = p.kin.w >= 15.5;
  let shapeId = round(p.kin.w - select(0.0, 16.0, isShard));
  let sizeJitter = max(0.35, p.extra.w);
  let effShardSize = mix(shardSize, max(baseSize * 1.75, shardSize * 0.36), tightLock);
  let radius = select(baseSize, effShardSize, isShard) * sizeJitter;

  // Compute local oriented quad offset in layer px
  let vel = p.posVel.zw;
  let spd = length(vel);
  let rotAngle = p.kin.y;

  var axisX = vec2<f32>(cos(rotAngle), sin(rotAngle));
  var halfLen = radius;
  var halfWid = radius;
  var aspect = 1.0;

  if (shapeId < 0.5) {
    // Velocity-aligned capsule streak ('spark')
    if (spd > 6.0) {
      axisX = vel / spd;
    }
    halfLen = radius * clamp(1.0 + spd * stretch * 0.0045, 1.0, 9.0);
    halfWid = radius * 0.82;
    aspect = halfLen / max(halfWid, 0.001);
  }

  let axisY = vec2<f32>(-axisX.y, axisX.x);
  let localPos = p.posVel.xy + axisX * (corner.x * halfLen) + axisY * (corner.y * halfWid);

  // Layer transform: scale -> rotate -> translate
  let lsx = localPos.x * layerSx;
  let lsy = localPos.y * layerSy;
  let cl = cos(layerRot);
  let sl = sin(layerRot);
  let worldPos = vec2<f32>(layerX + lsx * cl - lsy * sl, layerY + lsx * sl + lsy * cl);

  // Camera transform (matches renderer2d.ts exact order) unless layer.fixed === true
  var screenPos = worldPos;
  var effZoom = 1.0;
  if (!isFixed) {
    let d = worldPos - vec2<f32>(camX, camY);
    let cc = cos(camRot);
    let sc = sin(camRot);
    let rotD = vec2<f32>(d.x * cc - d.y * sc, d.x * sc + d.y * cc);
    screenPos = vec2<f32>(sceneW * 0.5, sceneH * 0.5) + rotD * camZoom;
    effZoom = camZoom;
  }

  let ndcX = (screenPos.x / max(sceneW, 1.0)) * 2.0 - 1.0;
  let ndcY = 1.0 - (screenPos.y / max(sceneH, 1.0)) * 2.0;

  // Screen-space AA half-width in normalized [-1..1] local quad units (uniform-safe, no fwidth!)
  let pxScale = (srcW / max(sceneW, 1.0) + srcH / max(sceneH, 1.0)) * 0.5;
  let quadPx = max(1.0, halfWid * max(abs(layerSx), abs(layerSy)) * effZoom * pxScale);
  let aaWidth = clamp(1.35 / quadPx, 0.015, 0.45);

  // Tame additive energy during high-velocity burst overlap so shatter waves keep rich color gradients
  let velAtten = select(1.0 / (1.0 + spd * 0.00055), 1.0, isShard || isAlphaBlend);
  let gain = select(
    select(microGain * velAtten, shardGain, isShard),
    1.0,
    isAlphaBlend
  );

  let useLinearAlpha = ru.r[3].w > 1.5;
  var outRgb = p.color.xyz;
  if (useLinearAlpha) {
    let clamped = clamp(outRgb, vec3<f32>(0.0), vec3<f32>(1.0));
    let lo = clamped / 12.92;
    let hi = pow((clamped + vec3<f32>(0.055)) / 1.055, vec3<f32>(2.4));
    let emissiveGain = max(1.0, ru.r[5].z);
    outRgb = select(lo, hi, clamped > vec3<f32>(0.04045)) * emissiveGain;
  }

  var out: VsOut;
  out.pos = vec4<f32>(ndcX, ndcY, 0.0, 1.0);
  out.localUv = corner;
  out.color = vec4<f32>(outRgb, p.color.w * layerOpacity * gain);
  out.shapeInfo = vec4<f32>(shapeId, aspect, shardStroke * 0.5, aaWidth);
  return out;
}

fn sdEquilateralTriangle(pIn: vec2<f32>, r: f32) -> f32 {
  let k = 1.7320508;
  var p = pIn;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) {
    p = vec2<f32>(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  }
  p.x = p.x - clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

fn evalShapeAlpha(uv: vec2<f32>, shapeId: u32, aspect: f32, strokeHalf: f32, aa: f32) -> f32 {
  if (shapeId == 0u) {
    // Oriented luminous capsule ('spark')
    let pa = vec2<f32>(uv.x * aspect, uv.y);
    let h = max(0.0, aspect - 1.0);
    let d = length(vec2<f32>(max(0.0, abs(pa.x) - h), pa.y));
    let core = 1.0 - smoothstep(max(0.0, 0.42 - aa), 0.92 + aa * 0.5, d);
    let halo = exp(-d * d * 2.8) * 0.48 * (1.0 - smoothstep(0.75, 1.05, d));
    return clamp(core + halo, 0.0, 1.0);
  }
  if (shapeId == 1u) {
    // Crisp AA disc ('dot')
    let d = length(uv);
    return 1.0 - smoothstep(max(0.0, 0.86 - aa), 0.86 + aa, d);
  }
  if (shapeId == 2u) {
    // Soft Gaussian glow ('soft')
    let r2 = dot(uv, uv);
    let r = sqrt(r2);
    return exp(-3.2 * r2) * (1.0 - smoothstep(0.76, 1.0, r));
  }
  if (shapeId == 3u) {
    // Hollow equilateral triangle ('tri')
    let sd = sdEquilateralTriangle(uv * vec2<f32>(1.0, -1.0) + vec2<f32>(0.0, 0.1), 0.72);
    let d = abs(sd) - strokeHalf;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeId == 4u) {
    // Hollow square ('square')
    let q = abs(uv) - vec2<f32>(0.64, 0.64);
    let sd = length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0);
    let d = abs(sd) - strokeHalf;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeId == 5u) {
    // Hollow diamond ('diamond')
    let sd = (abs(uv.x) + abs(uv.y)) * 0.70710678 - 0.54;
    let d = abs(sd) - strokeHalf;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  if (shapeId == 6u) {
    // Hollow ring ('ring')
    let sd = length(uv) - 0.68;
    let d = abs(sd) - strokeHalf;
    return 1.0 - smoothstep(-aa, aa, d);
  }
  // Crisp wireframe cross ('cross')
  let p = abs(uv);
  let q1 = p - vec2<f32>(0.74, strokeHalf);
  let q2 = p - vec2<f32>(strokeHalf, 0.74);
  let b1 = length(max(q1, vec2<f32>(0.0))) + min(max(q1.x, q1.y), 0.0);
  let b2 = length(max(q2, vec2<f32>(0.0))) + min(max(q2.x, q2.y), 0.0);
  let sd = min(b1, b2);
  return 1.0 - smoothstep(-aa, aa, sd);
}

@fragment
fn fs_particle_additive(inp: VsOut) -> @location(0) vec4<f32> {
  let shapeId = u32(round(inp.shapeInfo.x));
  let a = evalShapeAlpha(inp.localUv, shapeId, inp.shapeInfo.y, inp.shapeInfo.z, inp.shapeInfo.w);
  if (a <= 0.002) { discard; }
  let energy = a * inp.color.w;
  return vec4<f32>(inp.color.xyz * energy, energy);
}

@fragment
fn fs_particle_alpha(inp: VsOut) -> @location(0) vec4<f32> {
  let shapeId = u32(round(inp.shapeInfo.x));
  let a = evalShapeAlpha(inp.localUv, shapeId, inp.shapeInfo.y, inp.shapeInfo.z, inp.shapeInfo.w);
  if (a <= 0.002) { discard; }
  let alpha = clamp(a * inp.color.w, 0.0, 1.0);
  return vec4<f32>(inp.color.xyz * alpha, alpha);
}
`;
const HDR_COMPOSITE_WGSL = /* wgsl */ `
struct CompositeUniforms {
  // x = exposure, y = isHdrLinear (0 or 1), z = emissiveBoost (0..8), w = reserved
  params: vec4<f32>,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var hdrTex: texture_2d<f32>;
@group(0) @binding(2) var<uniform> cu: CompositeUniforms;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_full(@builtin(vertex_index) idx: u32) -> VsOut {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 3.0, -1.0),
    vec2<f32>(-1.0,  3.0)
  );
  let p = positions[idx];
  var out: VsOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  out.uv = vec2<f32>((p.x + 1.0) * 0.5, (1.0 - p.y) * 0.5);
  return out;
}

fn srgbToLinearC(c: vec3<f32>) -> vec3<f32> {
  let clamped = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));
  let lo = clamped / 12.92;
  let hi = pow((clamped + vec3<f32>(0.055)) / 1.055, vec3<f32>(2.4));
  return select(lo, hi, clamped > vec3<f32>(0.04045));
}

@fragment
fn fs_tonemap(inp: VsOut) -> @location(0) vec4<f32> {
  let hdr = max(textureSampleLevel(hdrTex, samp, inp.uv, 0.0).rgb, vec3<f32>(0.0));
  let effExp = max(0.05, cu.params.x) * 0.74;
  let lum = max(hdr.r, max(hdr.g, hdr.b));
  let mappedLum = 1.0 - exp(-lum * effExp);
  let huePreserved = hdr * (mappedLum / max(lum, 1e-4));
  // Subtle incandescent hot-core lift only in extreme overlap hotspots (preserves rich hue gradients during bursts)
  let hotCore = smoothstep(3.2, 9.5, lum * effExp) * 0.30;
  let mapped = clamp(mix(huePreserved, vec3<f32>(1.0, 0.99, 0.96), hotCore * mappedLum), vec3<f32>(0.0), vec3<f32>(1.0));
  if (cu.params.y > 0.5) {
    // Convert perceptual tone-shaped particle field to linear HDR + allow hotspots & emissive to exceed 1.0 for Kawase bloom
    let emissive = max(0.0, cu.params.z);
    let hdrTail = smoothstep(1.2, 5.0, lum * effExp) * 0.65;
    let lin = srgbToLinearC(mapped) * (1.0 + emissive + hdrTail);
    return vec4<f32>(lin, 1.0);
  }
  return vec4<f32>(mapped, 1.0);
}
`;
const sharedPipelinesByDevice = new WeakMap();
function getOrCreatePipelines(device) {
    const existing = sharedPipelinesByDevice.get(device);
    if (existing)
        return existing;
    const computeBindGroupLayout = device.createBindGroupLayout({
        entries: [
            {
                binding: 0,
                visibility: STAGE_COMPUTE,
                buffer: {
                    type: 'uniform',
                    hasDynamicOffset: true,
                    minBindingSize: STEP_UNIFORM_FLOATS * 4,
                },
            },
            { binding: 1, visibility: STAGE_COMPUTE, buffer: { type: 'storage' } },
            { binding: 2, visibility: STAGE_COMPUTE, buffer: { type: 'read-only-storage' } },
            { binding: 3, visibility: STAGE_COMPUTE, buffer: { type: 'read-only-storage' } },
        ],
    });
    const computePipelineLayout = device.createPipelineLayout({
        bindGroupLayouts: [computeBindGroupLayout],
    });
    const computeModule = device.createShaderModule({ code: COMPUTE_WGSL });
    const initPipeline = device.createComputePipeline({
        layout: computePipelineLayout,
        compute: { module: computeModule, entryPoint: 'init_particles' },
    });
    const stepPipeline = device.createComputePipeline({
        layout: computePipelineLayout,
        compute: { module: computeModule, entryPoint: 'step_particles' },
    });
    const renderBindGroupLayout = device.createBindGroupLayout({
        entries: [
            { binding: 0, visibility: STAGE_VERTEX, buffer: { type: 'uniform', minBindingSize: 96 } },
            { binding: 1, visibility: STAGE_VERTEX, buffer: { type: 'read-only-storage' } },
        ],
    });
    const renderPipelineLayout = device.createPipelineLayout({
        bindGroupLayouts: [renderBindGroupLayout],
    });
    const renderModule = device.createShaderModule({ code: RENDER_WGSL });
    const renderAdditivePipeline = device.createRenderPipeline({
        layout: renderPipelineLayout,
        vertex: { module: renderModule, entryPoint: 'vs_particle' },
        fragment: {
            module: renderModule,
            entryPoint: 'fs_particle_additive',
            targets: [
                {
                    format: 'rgba16float',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
                        alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const renderAlphaPipeline = device.createRenderPipeline({
        layout: renderPipelineLayout,
        vertex: { module: renderModule, entryPoint: 'vs_particle' },
        fragment: {
            module: renderModule,
            entryPoint: 'fs_particle_alpha',
            targets: [
                {
                    format: 'rgba8unorm',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                        alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const renderAlphaHdrPipeline = device.createRenderPipeline({
        layout: renderPipelineLayout,
        vertex: { module: renderModule, entryPoint: 'vs_particle' },
        fragment: {
            module: renderModule,
            entryPoint: 'fs_particle_alpha',
            targets: [
                {
                    format: 'rgba16float',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                        alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const compositeModule = device.createShaderModule({ code: HDR_COMPOSITE_WGSL });
    const compositePipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: compositeModule, entryPoint: 'vs_full' },
        fragment: {
            module: compositeModule,
            entryPoint: 'fs_tonemap',
            targets: [
                {
                    format: 'rgba8unorm',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one-minus-src', operation: 'add' },
                        alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const compositeHdrSdrPipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: compositeModule, entryPoint: 'vs_full' },
        fragment: {
            module: compositeModule,
            entryPoint: 'fs_tonemap',
            targets: [
                {
                    format: 'rgba16float',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one-minus-src', operation: 'add' },
                        alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const compositeHdrPipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: compositeModule, entryPoint: 'vs_full' },
        fragment: {
            module: compositeModule,
            entryPoint: 'fs_tonemap',
            targets: [
                {
                    format: 'rgba16float',
                    blend: {
                        color: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
                        alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' },
                    },
                },
            ],
        },
        primitive: { topology: 'triangle-list' },
    });
    const sampler = device.createSampler({
        magFilter: 'linear',
        minFilter: 'linear',
        addressModeU: 'clamp-to-edge',
        addressModeV: 'clamp-to-edge',
    });
    const bundle = {
        device,
        computeBindGroupLayout,
        renderBindGroupLayout,
        initPipeline,
        stepPipeline,
        renderAdditivePipeline,
        renderAlphaPipeline,
        renderAlphaHdrPipeline,
        compositePipeline,
        compositeHdrSdrPipeline,
        compositeHdrPipeline,
        sampler,
    };
    sharedPipelinesByDevice.set(device, bundle);
    return bundle;
}
function buildConfigSignature(config, layerFrom) {
    return fnv1aHash(JSON.stringify({
        from: layerFrom,
        w: config.width,
        h: config.height,
        count: config.count,
        shape: config.shape,
        sr: config.shardRatio,
        ss: config.shardShapes,
        curl: config.curlStrength,
        cs: config.curlScale,
        v: config.vortex,
        rr: config.repellerRadius,
        rs: config.repellerStrength,
        g: config.gravity,
        d: config.drag,
        sk: config.springStiffness,
        sd: config.springDamping,
        tb: config.turbulence,
        bi: config.burstImpulse,
        seed: config.seed,
        cm: config.colorMode,
        pal: config.palette,
        spal: config.shardPalette,
        targets: config.targets.map((t) => ({
            at: t.at,
            kind: t.kind,
            tr: t.transition,
            td: t.transitionDuration,
            hold: t.hold,
            ox: t.offsetX,
            oy: t.offsetY,
            w: t.width,
            h: t.height,
            r: t.radius,
            ir: t.innerRadius,
            ls: t.lobeSpread,
            txt: t.text,
            fs: t.fontSize,
            fw: t.fontWeight,
            ff: t.fontFamily,
            aid: t.assetId,
            fit: t.fit,
            htmlLen: t.html?.length ?? 0,
            cssLen: t.css?.length ?? 0,
            cm: t.colorMode,
            pal: t.palette,
            bi: t.burstImpulse,
        })),
    }));
}
function writePaletteColors(dst, offset, palette, shardPalette, targetCx, targetCy) {
    const palLen = Math.min(5, Math.max(1, palette.length));
    const c0 = parseHexRgb01(palette[0] ?? '#FFFFFF');
    const c1 = parseHexRgb01(palette[Math.min(1, palLen - 1)] ?? palette[0] ?? '#FFFFFF');
    const c2 = parseHexRgb01(palette[Math.min(2, palLen - 1)] ?? palette[0] ?? '#FFFFFF');
    const c3 = parseHexRgb01(palette[Math.min(3, palLen - 1)] ?? palette[0] ?? '#FFFFFF');
    const c4 = parseHexRgb01(palette[Math.min(4, palLen - 1)] ?? palette[0] ?? '#FFFFFF');
    const sLen = Math.min(4, Math.max(1, shardPalette.length));
    const s0 = parseHexRgb01(shardPalette[0] ?? '#38BDF8');
    const s1 = parseHexRgb01(shardPalette[Math.min(1, sLen - 1)] ?? shardPalette[0] ?? '#38BDF8');
    const s2 = parseHexRgb01(shardPalette[Math.min(2, sLen - 1)] ?? shardPalette[0] ?? '#38BDF8');
    const s3 = parseHexRgb01(shardPalette[Math.min(3, sLen - 1)] ?? shardPalette[0] ?? '#38BDF8');
    // u[10..13]
    dst[offset + 40] = c0[0];
    dst[offset + 41] = c0[1];
    dst[offset + 42] = c0[2];
    dst[offset + 43] = palLen;
    dst[offset + 44] = c1[0];
    dst[offset + 45] = c1[1];
    dst[offset + 46] = c1[2];
    dst[offset + 47] = sLen;
    dst[offset + 48] = c2[0];
    dst[offset + 49] = c2[1];
    dst[offset + 50] = c2[2];
    dst[offset + 51] = targetCx;
    dst[offset + 52] = c3[0];
    dst[offset + 53] = c3[1];
    dst[offset + 54] = c3[2];
    dst[offset + 55] = targetCy;
    // u[14..17] shardPalette
    dst[offset + 56] = s0[0];
    dst[offset + 57] = s0[1];
    dst[offset + 58] = s0[2];
    dst[offset + 59] = 0;
    dst[offset + 60] = s1[0];
    dst[offset + 61] = s1[1];
    dst[offset + 62] = s1[2];
    dst[offset + 63] = 0;
    dst[offset + 64] = s2[0];
    dst[offset + 65] = s2[1];
    dst[offset + 66] = s2[2];
    dst[offset + 67] = 0;
    dst[offset + 68] = s3[0];
    dst[offset + 69] = s3[1];
    dst[offset + 70] = s3[2];
    dst[offset + 71] = 0;
    // u[18] palette4
    dst[offset + 72] = c4[0];
    dst[offset + 73] = c4[1];
    dst[offset + 74] = c4[2];
    dst[offset + 75] = 0;
}
/**
 * Shared-device WebGPU Compute + Instanced SDF Particle Engine.
 * Zero CPU readback: renders directly onto WebGPUPostProcessor's `srcTexture` (with reusable
 * `rgba16float` HDR accumulation + soft-shoulder composite for additive layers).
 */
export class GpuParticlesEngine {
    device;
    pipelines;
    layers = new Map();
    hdrTexture = null;
    hdrView = null;
    hdrW = 0;
    hdrH = 0;
    compositeBindGroups = new Map();
    constructor(device) {
        this.device = device;
        this.pipelines = getOrCreatePipelines(device);
    }
    static async create() {
        const device = await getSharedWebGPUDevice();
        if (!device)
            return null;
        return new GpuParticlesEngine(device);
    }
    ensureHdrTexture(w, h) {
        if (!this.hdrTexture || this.hdrW !== w || this.hdrH !== h) {
            try {
                this.hdrTexture?.destroy();
            }
            catch {
                // ignore
            }
            this.hdrTexture = this.device.createTexture({
                size: [w, h, 1],
                format: 'rgba16float',
                usage: TEX_RENDER_ATTACHMENT | TEX_TEXTURE_BINDING,
            });
            this.hdrView = this.hdrTexture.createView();
            this.hdrW = w;
            this.hdrH = h;
            this.compositeBindGroups.clear();
        }
        return this.hdrView;
    }
    getCompositeBindGroup(state, pipe, pipeKey) {
        const key = `${state.layerId}:${this.hdrW}x${this.hdrH}:${pipeKey}`;
        let bg = this.compositeBindGroups.get(key);
        if (!bg) {
            bg = this.device.createBindGroup({
                layout: pipe.getBindGroupLayout(0),
                entries: [
                    { binding: 0, resource: this.pipelines.sampler },
                    { binding: 1, resource: this.hdrView },
                    { binding: 2, resource: { buffer: state.compositeUniformBuffer } },
                ],
            });
            this.compositeBindGroups.set(key, bg);
        }
        return bg;
    }
    disposeLayerState(state) {
        try {
            state.particleBuffer?.destroy();
            state.stepUniformRingBuffer?.destroy();
            state.renderUniformBuffer?.destroy();
            state.compositeUniformBuffer?.destroy();
            for (const snap of state.snapshots) {
                snap.buffer?.destroy();
            }
            for (const tb of state.targetBuffers.values()) {
                tb.buffer?.destroy();
            }
        }
        catch {
            // ignore cleanup errors
        }
        state.snapshots.length = 0;
        state.targetBuffers.clear();
        state.stepBindGroups.clear();
    }
    getOrCreateLayerState(layerId, config, layerFrom) {
        const sig = buildConfigSignature(config, layerFrom);
        const existing = this.layers.get(layerId);
        if (existing && existing.configSignature === sig) {
            return existing;
        }
        if (existing) {
            this.disposeLayerState(existing);
            this.layers.delete(layerId);
        }
        const count = config.count;
        const particleBuffer = this.device.createBuffer({
            size: count * PARTICLE_BYTES,
            usage: BUF_STORAGE | BUF_COPY_SRC | BUF_COPY_DST,
        });
        const stepUniformRingBuffer = this.device.createBuffer({
            size: MAX_STEPS_PER_BATCH * STEP_UNIFORM_STRIDE_BYTES,
            usage: BUF_UNIFORM | BUF_COPY_DST,
        });
        const renderUniformBuffer = this.device.createBuffer({
            size: 6 * 16, // 6 x vec4<f32> = 96 bytes
            usage: BUF_UNIFORM | BUF_COPY_DST,
        });
        const compositeUniformBuffer = this.device.createBuffer({
            size: 16,
            usage: BUF_UNIFORM | BUF_COPY_DST,
        });
        const renderBindGroup = this.device.createBindGroup({
            layout: this.pipelines.renderBindGroupLayout,
            entries: [
                { binding: 0, resource: { buffer: renderUniformBuffer } },
                { binding: 1, resource: { buffer: particleBuffer } },
            ],
        });
        const state = {
            layerId,
            configSignature: sig,
            count,
            particleBuffer,
            stepUniformRingBuffer,
            stepStaging: new Float32Array(MAX_STEPS_PER_BATCH * STEP_UNIFORM_STRIDE_FLOATS),
            renderUniformBuffer,
            renderBindGroup,
            compositeUniformBuffer,
            snapshots: [],
            snapshotUseCounter: 0,
            targetBuffers: new Map(),
            stepBindGroups: new Map(),
            currentStep: -1,
            initialized: false,
            hadLivePointerPerturbation: false,
        };
        this.layers.set(layerId, state);
        return state;
    }
    getTargetGpuBuffer(state, config, targetIdx, assets) {
        const target = targetIdx >= 0 && targetIdx < config.targets.length ? config.targets[targetIdx] : null;
        const sampled = sampleGpuParticleTarget(state.layerId, target, config, assets, state.count);
        const cached = state.targetBuffers.get(sampled.key);
        if (cached)
            return cached;
        // Limit GPU target buffer cache per layer
        if (state.targetBuffers.size >= 10) {
            const oldestKey = state.targetBuffers.keys().next().value;
            if (oldestKey !== undefined) {
                const old = state.targetBuffers.get(oldestKey);
                try {
                    old?.buffer?.destroy();
                }
                catch {
                    // ignore
                }
                state.targetBuffers.delete(oldestKey);
                state.stepBindGroups.clear();
            }
        }
        const buf = this.device.createBuffer({
            size: sampled.data.byteLength,
            usage: BUF_STORAGE | BUF_COPY_DST,
        });
        this.device.queue.writeBuffer(buf, 0, sampled.data);
        const entry = { key: sampled.key, buffer: buf, count: sampled.count };
        state.targetBuffers.set(sampled.key, entry);
        return entry;
    }
    getStepBindGroup(state, prevTargetBuf, currTargetBuf) {
        const key = `${prevTargetBuf.key}|${currTargetBuf.key}`;
        let bg = state.stepBindGroups.get(key);
        if (!bg) {
            bg = this.device.createBindGroup({
                layout: this.pipelines.computeBindGroupLayout,
                entries: [
                    {
                        binding: 0,
                        resource: {
                            buffer: state.stepUniformRingBuffer,
                            offset: 0,
                            size: STEP_UNIFORM_FLOATS * 4,
                        },
                    },
                    { binding: 1, resource: { buffer: state.particleBuffer } },
                    { binding: 2, resource: { buffer: prevTargetBuf.buffer } },
                    { binding: 3, resource: { buffer: currTargetBuf.buffer } },
                ],
            });
            state.stepBindGroups.set(key, bg);
        }
        return bg;
    }
    captureSnapshot(encoder, state, step) {
        const maxSnapshots = state.count > 150_000 ? 6 : 12;
        const byteSize = state.count * PARTICLE_BYTES;
        const existing = state.snapshots.find((s) => s.step === step);
        if (existing) {
            existing.lastUsed = ++state.snapshotUseCounter;
            encoder.copyBufferToBuffer(state.particleBuffer, 0, existing.buffer, 0, byteSize);
            return;
        }
        let buf;
        if (state.snapshots.length >= maxSnapshots) {
            // Reuse the least-recently-used snapshot buffer (preserving the most recent steps)
            let victimIdx = 0;
            let minUse = Number.POSITIVE_INFINITY;
            for (let i = 0; i < state.snapshots.length; i++) {
                if (state.snapshots[i].lastUsed < minUse) {
                    minUse = state.snapshots[i].lastUsed;
                    victimIdx = i;
                }
            }
            buf = state.snapshots[victimIdx].buffer;
            state.snapshots.splice(victimIdx, 1);
        }
        else {
            buf = this.device.createBuffer({
                size: byteSize,
                usage: BUF_COPY_SRC | BUF_COPY_DST,
            });
        }
        encoder.copyBufferToBuffer(state.particleBuffer, 0, buf, 0, byteSize);
        state.snapshots.push({ step, buffer: buf, lastUsed: ++state.snapshotUseCounter });
    }
    fillStepUniforms(dst, slotIndex, config, layerFrom, step, pointerLocal) {
        const off = slotIndex * STEP_UNIFORM_STRIDE_FLOATS;
        const evalT = evaluateGpuParticleTargetsAtStep(config, layerFrom, step);
        const simTime = step * GPU_PARTICLE_FIXED_DT;
        // u[0]
        dst[off + 0] = config.count;
        dst[off + 1] = config.seed;
        dst[off + 2] = GPU_PARTICLE_FIXED_DT;
        dst[off + 3] = simTime;
        // u[1]
        dst[off + 4] = step;
        dst[off + 5] = config.width;
        dst[off + 6] = config.height;
        dst[off + 7] = config.curlStrength;
        // u[2]
        dst[off + 8] = config.curlScale;
        dst[off + 9] = config.vortex;
        dst[off + 10] = config.repellerRadius;
        dst[off + 11] = config.repellerStrength;
        // u[3]
        dst[off + 12] = config.gravity;
        dst[off + 13] = config.drag;
        dst[off + 14] = config.springStiffness;
        dst[off + 15] = config.springDamping;
        // u[4]
        dst[off + 16] = config.turbulence;
        dst[off + 17] = evalT.targetBlend;
        dst[off + 18] = evalT.springEnvelope;
        dst[off + 19] = evalT.springStrengthScale;
        // u[5]
        dst[off + 20] = evalT.burstKind;
        dst[off + 21] = evalT.burstImpulse;
        dst[off + 22] = evalT.burstCx;
        dst[off + 23] = evalT.burstCy;
        // u[6]
        const shardPool = config.shardShapes;
        const poolCount = Math.min(4, Math.max(1, shardPool.length));
        dst[off + 24] = GPU_PARTICLE_COLOR_MODE_INDEX[evalT.colorMode] ?? 0;
        dst[off + 25] = config.shardRatio;
        dst[off + 26] = GPU_PARTICLE_SHAPE_INDEX[config.shape] ?? 0;
        dst[off + 27] = poolCount;
        // u[7]
        dst[off + 28] = GPU_PARTICLE_SHAPE_INDEX[shardPool[0] ?? 'tri'] ?? 3;
        dst[off + 29] = GPU_PARTICLE_SHAPE_INDEX[shardPool[1 % poolCount] ?? 'square'] ?? 4;
        dst[off + 30] = GPU_PARTICLE_SHAPE_INDEX[shardPool[2 % poolCount] ?? 'diamond'] ?? 5;
        dst[off + 31] = GPU_PARTICLE_SHAPE_INDEX[shardPool[3 % poolCount] ?? 'ring'] ?? 6;
        // u[8..9] pointer
        if (pointerLocal && pointerLocal.active) {
            dst[off + 32] = pointerLocal.x;
            dst[off + 33] = pointerLocal.y;
            dst[off + 34] = pointerLocal.vx;
            dst[off + 35] = pointerLocal.vy;
            dst[off + 36] = 1.0;
            dst[off + 37] = GPU_PARTICLE_POINTER_MODE_INDEX[config.interactive.mode] ?? 2;
            dst[off + 38] = config.interactive.radius;
            dst[off + 39] = pointerLocal.strength;
        }
        else {
            dst[off + 32] = 0;
            dst[off + 33] = 0;
            dst[off + 34] = 0;
            dst[off + 35] = 0;
            dst[off + 36] = 0;
            dst[off + 37] = 0;
            dst[off + 38] = 0;
            dst[off + 39] = 0;
        }
        writePaletteColors(dst, off, evalT.palette, evalT.shardPalette, evalT.targetCx, evalT.targetCy);
        // u[19]: activeInnerRadius, activeOuterRadius, targetKindId, initMode
        const currKind = evalT.currTarget?.kind ?? 'field';
        const initNearTarget = step === 0 &&
            evalT.currTarget !== null &&
            (currKind === 'vortex' || currKind === 'ring' || currKind === 'figure8');
        dst[off + 76] = evalT.activeInnerRadius;
        dst[off + 77] = evalT.activeOuterRadius;
        dst[off + 78] = GPU_PARTICLE_TARGET_KIND_INDEX[currKind] ?? 0;
        dst[off + 79] = initNearTarget ? 1.0 : 0.0;
        return { prevIdx: evalT.prevIdx, activeIdx: evalT.activeIdx };
    }
    /**
     * Advances simulation to `tSec` (using deterministic fixed 120 Hz steps and 1 s GPU snapshots)
     * and encodes the instanced SDF render (+ HDR soft-shoulder composite for additive) directly
     * onto `srcTextureView` inside `frameEncoder` with zero CPU readback.
     */
    encodeLayer(frameEncoder, args) {
        const { scene, layer, tSec, cam, srcTextureView, srcW, srcH, assets, pointer, deterministic } = args;
        const layerFrom = layer.from ?? 0;
        const layerTo = layer.to ?? Number.POSITIVE_INFINITY;
        if (tSec < layerFrom || tSec > layerTo)
            return;
        const opacity = clamp(evalAnimatable(layer.opacity, tSec, 1), 0, 1);
        if (opacity <= 0.002)
            return;
        const config = resolveGpuParticlesConfig(layer, scene.width, scene.height);
        const state = this.getOrCreateLayerState(layer.id, config, layerFrom);
        const targetStep = Math.max(0, Math.round((tSec - layerFrom) * 120));
        // Transform layer properties
        const lx = evalAnimatable(layer.x, tSec, 0);
        const ly = evalAnimatable(layer.y, tSec, 0);
        const ls = evalAnimatable(layer.scale, tSec, 1);
        const lsx = layer.scaleX !== undefined ? evalAnimatable(layer.scaleX, tSec, 1) : ls;
        const lsy = layer.scaleY !== undefined ? evalAnimatable(layer.scaleY, tSec, 1) : ls;
        const lrotDeg = evalAnimatable(layer.rotate, tSec, 0);
        const lrotRad = (lrotDeg * Math.PI) / 180;
        // Resolve live pointer in layer-local pixels (STRICTLY ignored when deterministic === true)
        let pointerLocal = null;
        if (!deterministic && config.interactive.enabled && pointer && pointer.active) {
            const screenX = pointer.x * scene.width;
            const screenY = pointer.y * scene.height;
            const screenVx = pointer.vx * scene.width;
            const screenVy = pointer.vy * scene.height;
            let wx = screenX;
            let wy = screenY;
            let wvx = screenVx;
            let wvy = screenVy;
            if (!layer.fixed) {
                const invZoom = 1 / Math.max(0.05, cam.zoom);
                const cr = Math.cos((-cam.rotate * Math.PI) / 180);
                const sr = Math.sin((-cam.rotate * Math.PI) / 180);
                const dx = (screenX - scene.width * 0.5) * invZoom;
                const dy = (screenY - scene.height * 0.5) * invZoom;
                wx = cam.x + dx * cr - dy * sr;
                wy = cam.y + dx * sr + dy * cr;
                wvx = (screenVx * invZoom) * cr - (screenVy * invZoom) * sr;
                wvy = (screenVx * invZoom) * sr + (screenVy * invZoom) * cr;
            }
            const cl = Math.cos(-lrotRad);
            const sl = Math.sin(-lrotRad);
            const rlx = (wx - lx) * cl - (wy - ly) * sl;
            const rly = (wx - lx) * sl + (wy - ly) * cl;
            const invSx = Math.abs(lsx) > 1e-4 ? 1 / lsx : 1;
            const invSy = Math.abs(lsy) > 1e-4 ? 1 / lsy : 1;
            pointerLocal = {
                active: true,
                x: rlx * invSx,
                y: rly * invSy,
                vx: (wvx * cl - wvy * sl) * invSx,
                vy: (wvx * sl + wvy * cl) * invSy,
                strength: config.interactive.strength * (pointer.down ? config.interactive.dragBoost : 1.0),
            };
        }
        // Determine whether we must restore a clean snapshot or re-initialize
        let needInit = !state.initialized;
        let restoreSnapshot = null;
        const mustRestoreClean = (deterministic && state.hadLivePointerPerturbation) ||
            targetStep < state.currentStep ||
            (targetStep - state.currentStep > 24 && state.initialized);
        if (mustRestoreClean && state.initialized) {
            // Find latest clean snapshot with step <= targetStep
            let best = null;
            for (const snap of state.snapshots) {
                if (snap.step <= targetStep && (!best || snap.step > best.step)) {
                    best = snap;
                }
            }
            // If jumping forward and current clean state is already closer than any snapshot, keep current state
            const canContinueCurrent = !state.hadLivePointerPerturbation &&
                targetStep >= state.currentStep &&
                (!best || state.currentStep >= best.step);
            if (!canContinueCurrent) {
                if (best) {
                    restoreSnapshot = best;
                    best.lastUsed = ++state.snapshotUseCounter;
                    state.currentStep = best.step;
                }
                else {
                    needInit = true;
                    state.currentStep = -1;
                }
                state.hadLivePointerPerturbation = false;
            }
        }
        // Build operation list: optional init at step 0, followed by steps (startStep + 1 .. targetStep)
        const startStep = needInit ? 0 : Math.max(0, state.currentStep);
        const totalSimSteps = Math.max(0, targetStep - startStep);
        const totalDispatches = (needInit ? 1 : 0) + totalSimSteps;
        // Apply pointer force ONLY during live incremental frames (not during historical catch-up seeks)
        const applyPointerInBatch = pointerLocal !== null && totalSimSteps <= 24 && !needInit && !restoreSnapshot;
        const cleanRun = !applyPointerInBatch && !state.hadLivePointerPerturbation;
        if (applyPointerInBatch) {
            state.hadLivePointerPerturbation = true;
        }
        const workgroups = Math.ceil(state.count / WORKGROUP_SIZE);
        if (restoreSnapshot && totalDispatches === 0) {
            frameEncoder.copyBufferToBuffer(restoreSnapshot.buffer, 0, state.particleBuffer, 0, state.count * PARTICLE_BYTES);
            state.currentStep = restoreSnapshot.step;
        }
        else if (totalDispatches > 0) {
            // Process in chunks <= MAX_STEPS_PER_BATCH (240) so stepUniformRingBuffer never overflows
            // and long cold seeks never hit GPU watchdog timeouts.
            let dispatchIdx = 0;
            let didRestore = false;
            while (dispatchIdx < totalDispatches) {
                const chunkCount = Math.min(MAX_STEPS_PER_BATCH, totalDispatches - dispatchIdx);
                const isFinalChunk = dispatchIdx + chunkCount >= totalDispatches;
                const enc = isFinalChunk ? frameEncoder : this.device.createCommandEncoder();
                if (restoreSnapshot && !didRestore) {
                    enc.copyBufferToBuffer(restoreSnapshot.buffer, 0, state.particleBuffer, 0, state.count * PARTICLE_BYTES);
                    didRestore = true;
                }
                const chunkOps = [];
                for (let slot = 0; slot < chunkCount; slot++) {
                    const globalOp = dispatchIdx + slot;
                    const isInit = needInit && globalOp === 0;
                    const step = isInit ? 0 : startStep + (globalOp - (needInit ? 1 : 0)) + 1;
                    const stepPointer = !isInit && applyPointerInBatch ? pointerLocal : null;
                    const { prevIdx, activeIdx } = this.fillStepUniforms(state.stepStaging, slot, config, layerFrom, step, stepPointer);
                    const currBuf = this.getTargetGpuBuffer(state, config, activeIdx, assets);
                    const prevBuf = prevIdx >= 0 ? this.getTargetGpuBuffer(state, config, prevIdx, assets) : currBuf;
                    const bg = this.getStepBindGroup(state, prevBuf, currBuf);
                    chunkOps.push({ slot, isInit, step, bg });
                }
                this.device.queue.writeBuffer(state.stepUniformRingBuffer, 0, state.stepStaging, 0, chunkCount * STEP_UNIFORM_STRIDE_FLOATS);
                for (const op of chunkOps) {
                    const pass = enc.beginComputePass();
                    pass.setPipeline(op.isInit ? this.pipelines.initPipeline : this.pipelines.stepPipeline);
                    pass.setBindGroup(0, op.bg, [op.slot * STEP_UNIFORM_STRIDE_BYTES]);
                    pass.dispatchWorkgroups(workgroups);
                    pass.end();
                    if (cleanRun && !op.isInit && op.step > 0 && op.step % SNAPSHOT_INTERVAL === 0) {
                        this.captureSnapshot(enc, state, op.step);
                    }
                }
                if (!isFinalChunk) {
                    this.device.queue.submit([enc.finish()]);
                }
                dispatchIdx += chunkCount;
            }
            state.initialized = true;
            state.currentStep = targetStep;
        }
        // Upload render uniforms
        const targetFormat = args.targetFormat ?? 'rgba8unorm';
        const isHdrTarget = targetFormat === 'rgba16float';
        const hdrLinear = isHdrTarget && (args.hdrLinear ?? true);
        const layerEmissive = clamp(evalAnimatable(layer.emissive, tSec, 0), 0, 8.0);
        const isAdditive = config.blend === 'additive';
        const evalFinal = evaluateGpuParticleTargetsAtStep(config, layerFrom, targetStep);
        const springLockNow = clamp(evalFinal.springEnvelope * evalFinal.springStrengthScale, 0, 1);
        const tightLockRaw = clamp((springLockNow - 0.72) / 0.26, 0, 1);
        const tightLock = tightLockRaw * tightLockRaw * (3 - 2 * tightLockRaw);
        const microGain = clamp(0.075 / Math.sqrt(Math.max(config.count, 10000) / 80000), 0.036, 0.18);
        const shardGain = 0.85;
        const ruData = new Float32Array([
            scene.width,
            scene.height,
            srcW,
            srcH,
            cam.x,
            cam.y,
            cam.zoom,
            (cam.rotate * Math.PI) / 180,
            lx,
            ly,
            lsx,
            lsy,
            lrotRad,
            opacity,
            layer.fixed ? 1.0 : 0.0,
            isAdditive ? 0.0 : hdrLinear ? 2.0 : 1.0,
            config.size,
            config.shardSize,
            config.stretch,
            config.shardStroke,
            microGain,
            shardGain,
            hdrLinear ? 1.0 + layerEmissive : 1.0,
            tightLock,
        ]);
        this.device.queue.writeBuffer(state.renderUniformBuffer, 0, ruData);
        if (isAdditive) {
            const hdrView = this.ensureHdrTexture(srcW, srcH);
            // Pass 1: HDR additive particle accumulation into rgba16float
            const accumPass = frameEncoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: hdrView,
                        loadOp: 'clear',
                        clearValue: { r: 0, g: 0, b: 0, a: 0 },
                        storeOp: 'store',
                    },
                ],
            });
            accumPass.setPipeline(this.pipelines.renderAdditivePipeline);
            accumPass.setBindGroup(0, state.renderBindGroup);
            accumPass.draw(6, state.count, 0, 0);
            accumPass.end();
            // Pass 2: Soft-shoulder tone-map composite into srcTexture (gated strictly on hdrLinear, not targetFormat!)
            this.device.queue.writeBuffer(state.compositeUniformBuffer, 0, new Float32Array([config.exposure, hdrLinear ? 1.0 : 0.0, layerEmissive, 0]));
            const compPipe = isHdrTarget
                ? hdrLinear
                    ? this.pipelines.compositeHdrPipeline
                    : this.pipelines.compositeHdrSdrPipeline
                : this.pipelines.compositePipeline;
            const compKey = isHdrTarget ? (hdrLinear ? 'hdr16' : 'sdr16') : 'sdr8';
            const compPass = frameEncoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: srcTextureView,
                        loadOp: 'load',
                        storeOp: 'store',
                    },
                ],
            });
            compPass.setPipeline(compPipe);
            compPass.setBindGroup(0, this.getCompositeBindGroup(state, compPipe, compKey));
            compPass.draw(3, 1, 0, 0);
            compPass.end();
        }
        else {
            // Alpha blend directly onto srcTexture (loadOp: 'load', premultiplied alpha)
            const alphaPass = frameEncoder.beginRenderPass({
                colorAttachments: [
                    {
                        view: srcTextureView,
                        loadOp: 'load',
                        storeOp: 'store',
                    },
                ],
            });
            alphaPass.setPipeline(isHdrTarget ? this.pipelines.renderAlphaHdrPipeline : this.pipelines.renderAlphaPipeline);
            alphaPass.setBindGroup(0, state.renderBindGroup);
            alphaPass.draw(6, state.count, 0, 0);
            alphaPass.end();
        }
    }
    dispose() {
        for (const state of this.layers.values()) {
            this.disposeLayerState(state);
        }
        this.layers.clear();
        this.compositeBindGroups.clear();
        try {
            this.hdrTexture?.destroy();
        }
        catch {
            // ignore
        }
        this.hdrTexture = null;
        this.hdrView = null;
        this.hdrW = 0;
        this.hdrH = 0;
    }
}
//# sourceMappingURL=gpuParticlesEngine.js.map