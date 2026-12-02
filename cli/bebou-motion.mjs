#!/usr/bin/env node
/**
 * bebou-motion CLI (v0.3)
 *
 * Commands:
 *   bebou-motion init [scene.toml]                        Scaffold a TOML + HTML/CSS starter scene
 *   bebou-motion render [scene.toml|json] [options]       Hardware WebGPU + WebCodecs MP4 export
 *   bebou-motion audio [scene.toml|json] [options]        Procedural GPU/WASM stereo WAV SFX export
 *   bebou-motion inspect [scene.toml|json] [options]      Sub-second GPU contact sheet PNG (agent QA)
 *   bebou-motion preview [scene.toml|json] [--port 4410]  Live hot-reloading WebGPU preview in Chrome
 *   bebou-motion demos                                    List built-in showcase demos
 */
import { spawn } from 'node:child_process';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  watch,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { exportSceneAudioToWav } from '../dist/exporter.js';
import { parseSceneSource } from '../dist/format.js';
import { parseAudioShaderPresetSpec } from '../dist/audioTimeline.js';
import { getBuiltInDemos, createDiagramsShowcaseScene } from '../dist/demos/index.js';
import { autoChoreographTake } from '../dist/take.js';
import { resolveSceneTimeRange } from '../dist/timeline.js';
import { parseShaderPresetSpec } from '../dist/webgpu.js';
import { runCompare } from './compare.mjs';

const CLI_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(CLI_DIR, '..');
const BUNDLE_PATH = join(CLI_DIR, 'render-bundle.mjs');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

function findChrome() {
  const candidates = [
    process.env.BEBOU_CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Google Chrome not found. Set BEBOU_CHROME=/path/to/chrome.');
}

function loadSceneFromPath(scenePath) {
  const raw = readFileSync(scenePath, 'utf8');
  const ext = extname(scenePath).toLowerCase();
  return parseSceneSource(raw, ext === '.toml' ? 'toml' : ext === '.json' ? 'json' : 'auto');
}

function parseOptionalFiniteNumber(raw, flagName) {
  if (raw === undefined) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) {
    throw new Error(`Invalid --${flagName} value: "${raw}". Expected seconds as a finite number.`);
  }
  const n = Number(trimmed);
  if (!Number.isFinite(n)) {
    throw new Error(`Invalid --${flagName} value: "${raw}". Expected seconds as a finite number.`);
  }
  return n;
}

function resolveSceneInNode(sceneJson, demoId, takeManifest) {
  if (sceneJson) return sceneJson;
  if (demoId) {
    if (demoId === 'diagrams-showcase' && takeManifest) {
      const evStart = takeManifest.events?.find((e) => e.type === 'dragStart');
      const evEnd = takeManifest.events?.find((e) => e.type === 'dragEnd');
      const drag =
        evStart && evEnd
          ? {
              startX: evStart.x,
              startY: evStart.y,
              endX: evEnd.x,
              endY: evEnd.y,
              label: evStart.label,
            }
          : undefined;
      return createDiagramsShowcaseScene(
        { ...takeManifest.keyframes, ...takeManifest.clips },
        drag
      );
    }
    const demo = getBuiltInDemos().find((d) => d.id === demoId);
    if (!demo) throw new Error(`Unknown demo id: ${demoId}`);
    return demo;
  }
  if (takeManifest) {
    return autoChoreographTake(takeManifest);
  }
  return null;
}

function runInit(positionals) {
  const target = resolve(positionals[0] ?? 'scene.toml');
  if (existsSync(target)) {
    throw new Error(`File already exists: ${target}`);
  }
  mkdirSync(dirname(target), { recursive: true });
  const examplePath = join(ROOT_DIR, 'examples', 'html-bento.toml');
  const template = existsSync(examplePath)
    ? readFileSync(examplePath, 'utf8')
    : `id = "my-scene"\ntitle = "My Scene"\nwidth = 1280\nheight = 720\nfps = 60\nduration = 5.0\nbackground = "#F5F5F7"\nshutterAngle = 180\n\n[shader]\npreset = "cinema"\n`;
  writeFileSync(target, template, 'utf8');
  console.log(`Created ${target}`);
  console.log(`Next:\n  bebou-motion inspect ${target} --out sheet.png\n  bebou-motion render ${target} --out clip.mp4`);
}

async function runGpuJob(mode, args, positionals) {
  if (!existsSync(BUNDLE_PATH)) {
    throw new Error(`Missing ${BUNDLE_PATH}. Run "npm run build" first.`);
  }

  const audioOnly = mode === 'audio' || Boolean(args['audio-only']);
  const fromSec = parseOptionalFiniteNumber(args.from, 'from');
  const toSec = parseOptionalFiniteNumber(args.to, 'to');
  const defaultOut = mode === 'inspect' ? 'contact-sheet.png' : audioOnly ? 'sfx.wav' : 'clip.mp4';
  const outPath = resolve(args.out ?? (audioOnly && args['audio-out'] ? args['audio-out'] : defaultOut));
  const audioOutPath = !audioOnly && args['audio-out'] ? resolve(args['audio-out']) : null;

  let sceneJson = null;
  let assetBaseDir = process.cwd();

  if (positionals[0]) {
    const scenePath = resolve(positionals[0]);
    sceneJson = loadSceneFromPath(scenePath);
    assetBaseDir = dirname(scenePath);
  }
  if (args.take) {
    assetBaseDir = resolve(args.take);
  }

  const demoId = args.demo ?? (!sceneJson ? 'motion-flagship-reel' : null);
  const fps = args.fps ? Number(args.fps) : undefined;
  const shutterAngle = args.shutter !== undefined ? Number(args.shutter) : undefined;
  const shaderPreset = args.shader ?? undefined;
  const audioShaderSpec = args['audio-shader'] ?? undefined;
  const audioEngine =
    args['audio-engine'] === 'wasm' || args['audio-engine'] === 'webgpu'
      ? args['audio-engine']
      : args['no-webgpu']
        ? 'wasm'
        : 'auto';
  const audioFlag = args['no-audio']
    ? false
    : args.audio || Boolean(audioShaderSpec)
      ? true
      : undefined;
  const resolution = args.resolution ? String(args.resolution).toLowerCase() : undefined;
  const scale = args.scale ? Number(args.scale) : undefined;
  const quality = args.quality === 'very-high' ? 'very-high' : 'high';
  const preferWebGPU = !args['no-webgpu'];
  const timestamps = args.at
    ? args.at
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n))
    : null;
  const cols = args.cols ? Number(args.cols) : 3;

  let takeManifest = null;
  if (args.take) {
    const manifestPath = join(assetBaseDir, 'meta.json');
    if (existsSync(manifestPath)) {
      takeManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    }
  }

  const nodeScene = resolveSceneInNode(sceneJson, demoId, takeManifest);
  if ((mode === 'render' || mode === 'audio') && nodeScene) {
    resolveSceneTimeRange(nodeScene.duration, fromSec, toSec);
  }

  mkdirSync(dirname(outPath), { recursive: true });
  if (audioOutPath) mkdirSync(dirname(audioOutPath), { recursive: true });

  // Fast direct Node path when rendering standalone WAV exclusively with WASM
  if (audioOnly && audioEngine === 'wasm') {
    if (!nodeScene) throw new Error('No scene or demo specified');

    const shaderOverride = shaderPreset ? parseShaderPresetSpec(shaderPreset) : undefined;
    const audioOverride = audioShaderSpec
      ? { ...parseAudioShaderPresetSpec(audioShaderSpec), enabled: true }
      : { enabled: true };
    const wavRes = await exportSceneAudioToWav(nodeScene, {
      audio: audioOverride,
      shader: shaderOverride,
      audioEngine: 'wasm',
      from: fromSec,
      to: toSec,
    });
    writeFileSync(outPath, Buffer.from(wavRes.buffer));
    const m = wavRes.metrics;
    const kb = (m.bytes / 1024).toFixed(1);
    console.error(
      `Synthesized ${outPath} (${m.sampleRate} Hz stereo WAV, ${m.durationSec}s, ${kb} KB) in ${m.renderMs} ms (backend=${m.backend}, events=${m.eventCount}, beds=${m.bedCount}, peak=${m.peak.toFixed(3)}, rms=${m.rms.toFixed(4)})`
    );
    console.log(outPath);
    return;
  }

  const jobPayload = {
    mode: audioOnly ? 'audio' : mode,
    scene: sceneJson,
    demoId,
    takeManifest,
    fps,
    fromSec,
    toSec,
    shutterAngle,
    shaderPreset,
    audioShaderSpec,
    audioEngine,
    audioFlag,
    wantSeparateAudioWav: Boolean(audioOutPath),
    resolution,
    scale,
    quality,
    preferWebGPU,
    timestamps,
    cols,
  };

  let resolveDone;
  let rejectDone;
  const donePromise = new Promise((res, rej) => {
    resolveDone = res;
    rejectDone = rej;
  });

  const renderHtml = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>bebou-motion GPU host</title></head>
<body style="margin:0;background:#111;color:#fff;font:13px monospace;padding:16px">
<div id="log">Starting bebou-motion WebGPU engine...</div>
<script type="module">
import {
  exportSceneToMp4,
  exportSceneAudioToWav,
  renderContactSheetPng,
  decodeVideoClip,
  getBuiltInDemos,
  autoChoreographTake,
  createDiagramsShowcaseScene,
  parseShaderPresetSpec,
  parseAudioShaderPresetSpec,
} from '/render-bundle.mjs';

const logEl = document.getElementById('log');
const log = (msg) => { logEl.textContent = msg; };

async function loadImage(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  return img;
}

async function run() {
  const job = await (await fetch('/job.json')).json();
  let scene = job.scene;

  if (!scene && job.demoId) {
    if (job.demoId === 'diagrams-showcase' && job.takeManifest) {
      const evStart = job.takeManifest.events?.find((e) => e.type === 'dragStart');
      const evEnd = job.takeManifest.events?.find((e) => e.type === 'dragEnd');
      const drag = evStart && evEnd
        ? { startX: evStart.x, startY: evStart.y, endX: evEnd.x, endY: evEnd.y, label: evStart.label }
        : undefined;
      scene = createDiagramsShowcaseScene(
        { ...job.takeManifest.keyframes, ...job.takeManifest.clips },
        drag
      );
    } else {
      const demos = getBuiltInDemos();
      scene = demos.find((d) => d.id === job.demoId);
      if (!scene) throw new Error('Unknown demo id: ' + job.demoId);
      if (job.takeManifest) {
        scene = {
          ...scene,
          assets: { ...scene.assets, ...job.takeManifest.keyframes, ...job.takeManifest.clips },
        };
      }
    }
  } else if (!scene && job.takeManifest) {
    scene = autoChoreographTake(job.takeManifest);
  }
  if (!scene) throw new Error('No scene or demo specified');

  const shaderOverride = job.shaderPreset ? parseShaderPresetSpec(job.shaderPreset) : undefined;
  const audioShaderParsed = job.audioShaderSpec ? parseAudioShaderPresetSpec(job.audioShaderSpec) : undefined;

  if (job.mode === 'audio') {
    log('Synthesizing procedural SFX (' + job.audioEngine + ')...');
    const audioOverride = audioShaderParsed
      ? { ...audioShaderParsed, enabled: true }
      : { enabled: true };
    const wavRes = await exportSceneAudioToWav(scene, {
      audio: audioOverride,
      shader: shaderOverride,
      audioEngine: job.audioEngine,
      from: job.fromSec,
      to: job.toSec,
    });
    const resp = await fetch('/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'audio/wav',
        'X-Metrics': JSON.stringify(wavRes.metrics),
      },
      body: wavRes.buffer,
    });
    if (!resp.ok) throw new Error('Upload failed: ' + resp.status);
    log('Audio WAV ready!');
    return;
  }

  if (Array.isArray(scene.fonts) && scene.fonts.length > 0) {
    scene = {
      ...scene,
      fonts: scene.fonts.map((f) => ({
        ...f,
        src:
          f.src.startsWith('data:') || f.src.startsWith('http://') || f.src.startsWith('https://') || f.src.startsWith('/')
            ? f.src
            : '/assets/' + encodeURIComponent(f.src),
      })),
    };
  }

  const images = new Map();
  const videoMap = new Map();
  for (const [key, relPath] of Object.entries(scene.assets ?? {})) {
    const url = relPath.startsWith('data:') || relPath.startsWith('http')
      ? relPath
      : '/assets/' + encodeURIComponent(relPath);
    if (/\\.(mp4|webm)(\\?|$)/i.test(relPath)) {
      log('Decoding clip ' + key + ' via WebCodecs...');
      videoMap.set(key, await decodeVideoClip(url));
    } else if (/\\.(png|jpg|jpeg|webp|svg)(\\?|$)/i.test(relPath) || relPath.startsWith('data:image')) {
      images.set(key, await loadImage(url));
    }
  }

  const assets = {
    images,
    videoFrameAt: (assetId, timeSec) => videoMap.get(assetId)?.frameAt(timeSec) ?? null,
  };

  if (job.mode === 'inspect') {
    const t0 = performance.now();
    const times = job.timestamps && job.timestamps.length > 0
      ? job.timestamps
      : Array.from({ length: 9 }, (_, i) => Number(((scene.duration * i) / 8).toFixed(2)));
    const sheet = await renderContactSheetPng(scene, times, {
      cols: job.cols,
      shutterAngle: job.shutterAngle,
      shader: shaderOverride,
      preferWebGPU: job.preferWebGPU,
      assets,
    });
    const elapsedMs = Math.round(performance.now() - t0);
    const resp = await fetch('/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        'X-Metrics': JSON.stringify({
          tiles: times.length,
          width: sheet.width,
          height: sheet.height,
          elapsedMs,
          bytes: sheet.buffer.byteLength,
          usedWebGPU: sheet.usedWebGPU,
        }),
      },
      body: sheet.buffer,
    });
    if (!resp.ok) throw new Error('Upload failed: ' + resp.status);
    log('Contact sheet ready!');
    return;
  }

  const targetH =
    job.resolution === '4k' || job.resolution === '2160p'
      ? 2160
      : job.resolution === '1080p'
        ? 1080
        : job.resolution === '720p'
          ? 720
          : null;
  const pixelScale =
    Number.isFinite(job.scale) && job.scale > 0
      ? Math.min(4, Math.max(0.5, job.scale))
      : targetH
        ? Math.min(4, Math.max(0.5, targetH / Math.max(1, scene.height)))
        : 1;
  const outW = Math.max(2, Math.round((scene.width * pixelScale) / 2) * 2);
  const outH = Math.max(2, Math.round((scene.height * pixelScale) / 2) * 2);

  let audioOpt = undefined;
  if (job.audioFlag === false) {
    audioOpt = false;
  } else if (job.audioFlag === true) {
    audioOpt = audioShaderParsed ? { ...audioShaderParsed, enabled: true } : true;
  } else if (audioShaderParsed) {
    audioOpt = audioShaderParsed;
  }

  log('Rendering ' + scene.id + ' (' + outW + 'x' + outH + ')...');
  const result = await exportSceneToMp4(scene, {
    fps: job.fps,
    from: job.fromSec,
    to: job.toSec,
    pixelScale,
    shutterAngle: job.shutterAngle,
    shader: shaderOverride,
    audio: audioOpt,
    audioShader: audioShaderParsed,
    audioEngine: job.audioEngine,
    separateAudioWav: job.wantSeparateAudioWav,
    quality: job.quality,
    preferWebGPU: job.preferWebGPU,
    assets,
    onProgress: (p, f, total) => log('Encoding frame ' + f + '/' + total + ' (' + Math.round(p * 100) + '%)'),
  });

  if (result.audioWav) {
    const aResp = await fetch('/upload-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: result.audioWav.buffer,
    });
    if (!aResp.ok) throw new Error('Audio WAV upload failed: ' + aResp.status);
  }

  const resp = await fetch('/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'video/mp4',
      'X-Metrics': JSON.stringify({ ...result.metrics, width: outW, height: outH }),
    },
    body: result.buffer,
  });
  if (!resp.ok) throw new Error('Upload failed: ' + resp.status);
  log('Done!');
}

run().catch(async (err) => {
  log('ERROR: ' + (err?.stack ?? err));
  await fetch('/error', { method: 'POST', body: String(err?.stack ?? err) });
});
</script>
</body>
</html>`;

  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/render.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderHtml);
      return;
    }
    if (urlPath === '/render-bundle.mjs') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      createReadStream(BUNDLE_PATH).pipe(res);
      return;
    }
    if (urlPath === '/job.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(jobPayload));
      return;
    }
    if (urlPath.startsWith('/assets/')) {
      const rel = decodeURIComponent(urlPath.slice('/assets/'.length));
      const localAbs = resolve(assetBaseDir, rel);
      const builtinRoot = join(ROOT_DIR, 'assets');
      const builtinAbs = resolve(builtinRoot, rel);
      const abs =
        localAbs.startsWith(assetBaseDir) && existsSync(localAbs) && statSync(localAbs).isFile()
          ? localAbs
          : builtinAbs.startsWith(builtinRoot) && existsSync(builtinAbs) && statSync(builtinAbs).isFile()
            ? builtinAbs
            : null;
      if (!abs) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = extname(abs).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      createReadStream(abs).pipe(res);
      return;
    }
    if (urlPath === '/upload-audio' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        if (audioOutPath) {
          writeFileSync(audioOutPath, Buffer.concat(chunks));
        }
        res.writeHead(200);
        res.end('OK');
      });
      return;
    }
    if (urlPath === '/upload' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        writeFileSync(outPath, Buffer.concat(chunks));
        const metrics = JSON.parse(String(req.headers['x-metrics'] ?? '{}'));
        res.writeHead(200);
        res.end('OK');
        resolveDone({ outPath, metrics });
      });
      return;
    }
    if (urlPath === '/error' && req.method === 'POST') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        res.writeHead(200);
        res.end('ACK');
        rejectDone(new Error(Buffer.concat(chunks).toString('utf8')));
      });
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const profile = mkdtempSync(join(tmpdir(), 'bebou-motion-chrome-'));
  const chromeBin = findChrome();

  const chrome = spawn(
    chromeBin,
    [
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--enable-unsafe-webgpu',
      '--window-size=420,160',
      '--window-position=20,20',
      `http://127.0.0.1:${port}/render.html`,
    ],
    { stdio: 'ignore' }
  );

  const timeout = setTimeout(() => rejectDone(new Error('GPU job timed out after 120s')), 120_000);

  try {
    const result = await donePromise;
    clearTimeout(timeout);
    const m = result.metrics;
    if (mode === 'inspect') {
      console.error(
        `Inspected ${result.outPath} (${m.tiles} tiles, ${m.width}x${m.height}) in ${m.elapsedMs} ms (WebGPU=${m.usedWebGPU})`
      );
    } else if (audioOnly) {
      const kb = ((m.bytes ?? 0) / 1024).toFixed(1);
      console.error(
        `Synthesized ${result.outPath} (${m.sampleRate} Hz stereo WAV, ${m.durationSec}s, ${kb} KB) in ${m.renderMs} ms (backend=${m.backend}, events=${m.eventCount}, beds=${m.bedCount}, peak=${Number(m.peak ?? 0).toFixed(3)}, rms=${Number(m.rms ?? 0).toFixed(4)})`
      );
    } else {
      const mb = ((m.bytes ?? 0) / (1024 * 1024)).toFixed(2);
      const dims = m.width && m.height ? `, ${m.width}x${m.height}` : '';
      const audioTag = m.audioBackend
        ? `, audio=${m.audioBackend} (${m.audioRenderMs} ms, ${m.audioEvents} ev, ${m.audioBeds} beds)`
        : ', audio=off';
      console.error(
        `Rendered ${result.outPath} (${m.frames} frames, ${m.durationSec}s${dims}, ${mb} MB) in ${m.encodeMs} ms (${m.effectiveFps} fps, WebGPU=${m.usedWebGPU}${audioTag})`
      );
      if (audioOutPath && m.audioBytes) {
        console.error(`Separated WAV SFX written to ${audioOutPath} (${(m.audioBytes / 1024).toFixed(1)} KB)`);
      }
    }
    console.log(result.outPath);
  } finally {
    clearTimeout(timeout);
    chrome.kill();
    server.close();
    await new Promise((r) => setTimeout(r, 200));
    rmSync(profile, { recursive: true, force: true });
  }
}

async function runPreview(args, positionals) {
  if (!existsSync(BUNDLE_PATH)) {
    throw new Error(`Missing ${BUNDLE_PATH}. Run "npm run build" first.`);
  }
  const scenePath = positionals[0] ? resolve(positionals[0]) : null;
  const assetBaseDir = scenePath ? dirname(scenePath) : process.cwd();
  const demoId = args.demo ?? (!scenePath ? 'webgpu-cinema' : null);
  const port = Number(args.port ?? 4410);
  let revision = 1;

  if (scenePath) {
    watch(scenePath, () => {
      revision++;
    });
  }

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>bebou-motion preview</title>
<style>
  body { margin:0; background:#F5F5F7; color:#18181B; font:14px -apple-system,system-ui,sans-serif; display:grid; place-items:center; min-height:100vh; padding:24px; box-sizing:border-box; }
  .shell { width:min(1120px,100%); display:grid; gap:12px; }
  canvas { width:100%; aspect-ratio:16/9; border-radius:16px; background:#fff; box-shadow:0 20px 50px rgba(15,23,42,.12); display:block; }
  .bar { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
  button { border:0; background:#E4E4E7; border-radius:10px; padding:7px 14px; font:600 13px inherit; cursor:pointer; }
  button.primary { background:#FFD23F; color:#2B1A10; }
  input[type=range] { flex:1; min-width:200px; accent-color:#D3336A; }
  .meta { font:600 12.5px ui-monospace,monospace; color:#52525B; }
</style>
</head>
<body>
<div class="shell">
  <canvas id="c" width="1280" height="720"></canvas>
  <div class="bar">
    <button id="play" class="primary">Pause</button>
    <button id="restart">Restart</button>
    <input id="scrub" type="range" min="0" max="10" step="0.016" value="0">
    <span class="meta" id="meta">Loading...</span>
  </div>
</div>
<script type="module">
import { MotionCompositor, prepareSceneHtmlAssets, getBuiltInDemos } from '/render-bundle.mjs';
const canvas = document.getElementById('c');
const playBtn = document.getElementById('play');
const scrub = document.getElementById('scrub');
const meta = document.getElementById('meta');
const comp = await MotionCompositor.create(canvas, { preferWebGPU: true });
const assets = { images: new Map() };
let scene = null, rev = 0, playing = true, t = 0, last = 0;

async function reload() {
  const data = await (await fetch('/scene.json')).json();
  if (data.error) { meta.textContent = 'Error: ' + data.error; return; }
  rev = data.revision;
  scene = data.scene ?? getBuiltInDemos().find((d) => d.id === data.demoId) ?? getBuiltInDemos()[0];
  scrub.max = String(scene.duration);
  await prepareSceneHtmlAssets(scene, assets);
  meta.textContent = scene.id + ' · ' + (comp.usingWebGPU ? 'WebGPU' : 'Canvas2D') + ' · hot-reload active';
}
await reload();
setInterval(async () => {
  const r = await (await fetch('/rev')).json();
  if (r.revision !== rev) await reload();
}, 300);

playBtn.onclick = () => { playing = !playing; playBtn.textContent = playing ? 'Pause' : 'Play'; };
document.getElementById('restart').onclick = () => { t = 0; };
scrub.oninput = () => { t = Number(scrub.value); };

function loop(now) {
  if (!last) last = now;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (scene) {
    if (playing) t = (t + dt) % scene.duration;
    comp.renderFrame(scene, t, assets);
    scrub.value = String(t);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>`;

  const server = createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0];
    if (urlPath === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }
    if (urlPath === '/render-bundle.mjs') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
      createReadStream(BUNDLE_PATH).pipe(res);
      return;
    }
    if (urlPath === '/rev') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ revision }));
      return;
    }
    if (urlPath === '/scene.json') {
      try {
        const scene = scenePath ? loadSceneFromPath(scenePath) : null;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ revision, scene, demoId }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ revision, error: err?.message ?? String(err) }));
      }
      return;
    }
    if (urlPath.startsWith('/assets/')) {
      const rel = decodeURIComponent(urlPath.slice('/assets/'.length));
      const localAbs = resolve(assetBaseDir, rel);
      const builtinRoot = join(ROOT_DIR, 'assets');
      const builtinAbs = resolve(builtinRoot, rel);
      const abs =
        localAbs.startsWith(assetBaseDir) && existsSync(localAbs) && statSync(localAbs).isFile()
          ? localAbs
          : builtinAbs.startsWith(builtinRoot) && existsSync(builtinAbs) && statSync(builtinAbs).isFile()
            ? builtinAbs
            : null;
      if (abs) {
        res.writeHead(200, { 'Content-Type': MIME_TYPES[extname(abs).toLowerCase()] ?? 'application/octet-stream' });
        createReadStream(abs).pipe(res);
        return;
      }
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  console.log(`Live WebGPU preview running at http://127.0.0.1:${port}${scenePath ? ` (watching ${scenePath})` : ''}`);
}

function normalizeCliArgs(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '--from' || arg === '--to') && i + 1 < argv.length && /^-(?:\d+(?:\.\d*)?|\.\d+)$/.test(argv[i + 1])) {
      out.push(`${arg}=${argv[i + 1]}`);
      i++;
    } else {
      out.push(arg);
    }
  }
  return out;
}

async function main() {
  const cmd = process.argv[2];
  if (!cmd || cmd === '--help' || cmd === '-h') {
    console.log(`bebou-motion v0.9.1 — WebGPU + WebCodecs programmatic trailer, video & procedural audio shader CLI

Usage:
  bebou-motion init [scene.toml]
  bebou-motion inspect [scene.toml|json] [--demo <id>] [--at 0,2,4,6] [--cols 3] [--shader hd2d+crt16|cinema|...] [--out sheet.png]
  bebou-motion render  [scene.toml|json] [--demo <id>] [--take <dir>] [--fps 60|120] [--from <sec>] [--to <sec>] [--resolution 720p|1080p|4k] [--shutter 180] [--shader hd2d+crt16|cinema|...] [--audio|--no-audio] [--audio-shader auto|cinema|...] [--audio-engine auto|webgpu|wasm] [--audio-out sfx.wav] [--audio-only] [--out clip.mp4]
  bebou-motion audio   [scene.toml|json] [--demo <id>] [--from <sec>] [--to <sec>] [--shader ...] [--audio-shader auto|cinema|crt16|...] [--audio-engine auto|webgpu|wasm] [--out sfx.wav]
  bebou-motion preview [scene.toml|json] [--demo <id>] [--port 4410]
  bebou-motion compare <target.mp4> <candidate.mp4> [--from <sec>] [--to <sec>] [--fps 12] [--sheet diff.png] [--bokeh-sheet bokeh.png] [--stack stacked.mp4] [--json report.json]
  bebou-motion demos`);
    return;
  }

  if (cmd === 'demos') {
    console.log(`Built-in demos:
  motion-flagship-reel Bebou Motion — 60s 4K 7-Act Flagship Reel (Code + HTML/CSS, PR diff, HD-2D, CRT stack, Apple-Bento, 60.0s)
  gpu-particles       WebGPU Compute Particles — 100k shards vortex, kinetic typography morph & shader fusion (9.5s)
  indie-game-trailer  Ashen Crown — Steam Indie Game Promo Trailer (try --shader hd2d|hd2d+crt16|gothic16|indiePixel, 14.0s)
  anime-pv-trailer    Eclipse Protocol — Anime & Manhwa Action PV (try --shader manhwa+anamorphic|cel90s|olympus, 13.5s)
  webgpu-cinema       3D perspective tilt, analytical floor shadows, rack-focus DoF, 25-tap IGN blur (11.5s)
  command-center      Multi-pane HTML/CSS Grid SaaS dashboard + live Canvas sparkline + ⌘K modal (12.0s)
  ai-pr-review        GitHub PR unified code diff + inline agent review + GPU benchmark + merge (11.5s)
  launch-reel         Kinetic typography + strikethrough replace + Apple Bento metrics (11.0s)
  bento-metrics       90° SmoothStep architecture diagram + moving pulses + rolling telemetry (10.0s)
  code-to-motion      Split-screen declarative JSON editor synced live to spring preview (10.5s)
  diagrams-showcase   Hybrid deterministic Topo capture + auto-zoom + Swiss ↔ Sketch wipe (11.0s)`);
    return;
  }

  if (cmd === 'init') {
    runInit(process.argv.slice(3));
    return;
  }

  if (cmd === 'render' || cmd === 'inspect' || cmd === 'audio') {
    const { values, positionals } = parseArgs({
      args: normalizeCliArgs(process.argv.slice(3)),
      allowPositionals: true,
      options: {
        demo: { type: 'string' },
        take: { type: 'string' },
        fps: { type: 'string' },
        from: { type: 'string' },
        to: { type: 'string' },
        resolution: { type: 'string' },
        scale: { type: 'string' },
        shutter: { type: 'string' },
        shader: { type: 'string' },
        audio: { type: 'boolean' },
        'no-audio': { type: 'boolean' },
        'audio-shader': { type: 'string' },
        'audio-engine': { type: 'string' },
        'audio-out': { type: 'string' },
        'audio-only': { type: 'boolean', default: false },
        quality: { type: 'string', default: 'high' },
        out: { type: 'string' },
        at: { type: 'string' },
        cols: { type: 'string' },
        'no-webgpu': { type: 'boolean', default: false },
      },
    });
    await runGpuJob(cmd, values, positionals);
    return;
  }

  if (cmd === 'preview') {
    const { values, positionals } = parseArgs({
      args: process.argv.slice(3),
      allowPositionals: true,
      options: {
        demo: { type: 'string' },
        port: { type: 'string', default: '4410' },
      },
    });
    await runPreview(values, positionals);
    return;
  }

  if (cmd === 'compare') {
    const { values, positionals } = parseArgs({
      args: process.argv.slice(3),
      allowPositionals: true,
      options: {
        from: { type: 'string' },
        to: { type: 'string' },
        fps: { type: 'string' },
        width: { type: 'string' },
        window: { type: 'string' },
        worst: { type: 'string' },
        sheet: { type: 'string' },
        'bokeh-sheet': { type: 'string' },
        stack: { type: 'string' },
        json: { type: 'string' },
      },
    });
    await runCompare(values, positionals);
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

main().catch((err) => {
  console.error(err?.message ?? err);
  process.exit(1);
});
