#!/usr/bin/env node
/**
 * bebou-motion CLI (v2.0-alpha)
 *
 * Commands:
 *   bebou-motion render [scene.json] [options]       Hardware WebGPU + WebCodecs MP4 export
 *   bebou-motion inspect [scene.json] [options]      Sub-second GPU contact sheet PNG (agent QA)
 *   bebou-motion preview [scene.json] [--port 4410]  Live hot-reloading WebGPU preview in Chrome
 *   bebou-motion compare <target.mp4> <candidate.mp4>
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
import { autoChoreographTake } from '../dist/take.js';
import { resolveSceneTimeRange } from '../dist/timeline.js';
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
  '.mp3': 'audio/mpeg',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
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
  return JSON.parse(raw);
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

async function runGpuJob(mode, args, positionals) {
  if (!existsSync(BUNDLE_PATH)) {
    throw new Error(`Missing ${BUNDLE_PATH}. Run "npm run build" first.`);
  }

  const fromSec = parseOptionalFiniteNumber(args.from, 'from');
  const toSec = parseOptionalFiniteNumber(args.to, 'to');
  const defaultOut = mode === 'inspect' ? 'contact-sheet.png' : 'clip.mp4';
  const outPath = resolve(args.out ?? defaultOut);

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

  let takeManifest = null;
  if (args.take) {
    const manifestPath = join(assetBaseDir, 'meta.json');
    if (existsSync(manifestPath)) {
      takeManifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    }
  }

  const nodeScene = sceneJson ?? (takeManifest ? autoChoreographTake(takeManifest) : null);
  if (!nodeScene) {
    throw new Error('No scene JSON or --take directory specified.');
  }
  if (mode === 'render') {
    resolveSceneTimeRange(nodeScene.duration, fromSec, toSec);
  }

  const soundtrackPath = args.soundtrack ? resolve(args.soundtrack) : null;
  if (soundtrackPath && !existsSync(soundtrackPath)) {
    throw new Error(`Soundtrack file not found: ${soundtrackPath}`);
  }

  mkdirSync(dirname(outPath), { recursive: true });

  const jobPayload = {
    mode,
    scene: sceneJson,
    takeManifest,
    fps: args.fps ? Number(args.fps) : undefined,
    fromSec,
    toSec,
    shutterAngle: args.shutter !== undefined ? Number(args.shutter) : undefined,
    shaderPreset: args.shader ?? undefined,
    soundtrackUrl: soundtrackPath ? '/soundtrack' : undefined,
    resolution: args.resolution ? String(args.resolution).toLowerCase() : undefined,
    scale: args.scale ? Number(args.scale) : undefined,
    quality: args.quality === 'very-high' ? 'very-high' : 'high',
    preferWebGPU: !args['no-webgpu'],
    timestamps: args.at
      ? args.at
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n))
      : null,
    cols: args.cols ? Number(args.cols) : 3,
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
  renderContactSheetPng,
  decodeVideoClip,
  autoChoreographTake,
  parseShaderPresetSpec,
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
  let scene = job.scene ?? (job.takeManifest ? autoChoreographTake(job.takeManifest) : null);
  if (!scene) throw new Error('No scene specified');

  const shaderOverride = job.shaderPreset ? parseShaderPresetSpec(job.shaderPreset) : undefined;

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

  log('Rendering ' + scene.id + ' (' + outW + 'x' + outH + ')...');
  const result = await exportSceneToMp4(scene, {
    fps: job.fps,
    from: job.fromSec,
    to: job.toSec,
    pixelScale,
    shutterAngle: job.shutterAngle,
    shader: shaderOverride,
    soundtrack: job.soundtrackUrl,
    quality: job.quality,
    preferWebGPU: job.preferWebGPU,
    assets,
    onProgress: (p, f, total) => log('Encoding frame ' + f + '/' + total + ' (' + Math.round(p * 100) + '%)'),
  });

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
    if (urlPath === '/soundtrack' && soundtrackPath) {
      const ext = extname(soundtrackPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
      createReadStream(soundtrackPath).pipe(res);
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
    } else {
      const mb = ((m.bytes ?? 0) / (1024 * 1024)).toFixed(2);
      const dims = m.width && m.height ? `, ${m.width}x${m.height}` : '';
      const audioTag = m.soundtrackMuxed ? ', soundtrack=aac' : ', soundtrack=none';
      console.error(
        `Rendered ${result.outPath} (${m.frames} frames, ${m.durationSec}s${dims}, ${mb} MB) in ${m.encodeMs} ms (${m.effectiveFps} fps, WebGPU=${m.usedWebGPU}${audioTag})`
      );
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
  if (!scenePath) {
    throw new Error('Usage: bebou-motion preview <scene.json> [--port 4410]');
  }
  const assetBaseDir = dirname(scenePath);
  const port = Number(args.port ?? 4410);
  let revision = 1;

  watch(scenePath, () => {
    revision++;
  });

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
import { MotionCompositor, prepareSceneHtmlAssets } from '/render-bundle.mjs';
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
  scene = data.scene;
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
        const scene = loadSceneFromPath(scenePath);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ revision, scene }));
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
  console.log(`Live WebGPU preview running at http://127.0.0.1:${port} (watching ${scenePath})`);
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
    console.log(`bebou-motion v2.0.0-alpha.1 — Shader-native 3D TypeScript & WebGPU motion CLI

Usage:
  bebou-motion inspect [scene.json] [--at 0,2,4,6] [--cols 3] [--shader clean|studio|cinema|crt16] [--out sheet.png]
  bebou-motion render  [scene.json] [--take <dir>] [--fps 60|120] [--from <sec>] [--to <sec>] [--resolution 720p|1080p|4k] [--shutter 180] [--shader ...] [--soundtrack track.mp3] [--out clip.mp4]
  bebou-motion preview [scene.json] [--port 4410]
  bebou-motion compare <target.mp4> <candidate.mp4> [--from <sec>] [--to <sec>] [--fps 12] [--sheet diff.png] [--bokeh-sheet bokeh.png] [--stack stacked.mp4] [--json report.json]`);
    return;
  }

  if (cmd === 'render' || cmd === 'inspect') {
    const { values, positionals } = parseArgs({
      args: normalizeCliArgs(process.argv.slice(3)),
      allowPositionals: true,
      options: {
        take: { type: 'string' },
        fps: { type: 'string' },
        from: { type: 'string' },
        to: { type: 'string' },
        resolution: { type: 'string' },
        scale: { type: 'string' },
        shutter: { type: 'string' },
        shader: { type: 'string' },
        soundtrack: { type: 'string' },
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
