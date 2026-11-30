import type { CompiledAudioScene } from './audioTimeline.js';
import { AUDIO_WASM_BASE64 } from './audioWasmBinary.js';

interface WasmAudioExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  wasm_reset_arena: () => void;
  wasm_alloc: (bytes: number, align: number) => number;
  wasm_audio_render_chunk: (
    hdrPtr: number,
    ctrlPtr: number,
    evPtr: number,
    bedPtr: number,
    binMetaPtr: number,
    binIdxPtr: number,
    pass1Ptr: number,
    outLPtr: number,
    outRPtr: number
  ) => void;
}

const WASM_CHUNK_SAMPLES = 65536;

let wasmInstancePromise: Promise<WasmAudioExports> | null = null;

function decodeBase64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(b64, 'base64');
    const out = new Uint8Array(buf.byteLength);
    out.set(buf);
    return out;
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function getWasmExports(): Promise<WasmAudioExports> {
  if (!wasmInstancePromise) {
    wasmInstancePromise = (async () => {
      const bytes = decodeBase64ToBytes(AUDIO_WASM_BASE64);
      const { instance } = await WebAssembly.instantiate(bytes, {});
      return instance.exports as WasmAudioExports;
    })().catch((err) => {
      wasmInstancePromise = null;
      throw err;
    });
  }
  return wasmInstancePromise;
}

/**
 * Renders a compiled MotionScene audio timeline (or sample slice) using the pure `#![no_std]`
 * Rust WebAssembly Audio Shader DSP backend (`audio-wasm`).
 */
export async function renderAudioWasm(
  compiled: CompiledAudioScene,
  slice?: { startSample: number; sampleCount: number }
): Promise<{ left: Float32Array; right: Float32Array }> {
  const wasm = await getWasmExports();
  const { totalSamples, header, controls, events, beds, binMeta, binIndices } = compiled;
  const startSample = slice
    ? Math.max(0, Math.min(Math.max(0, totalSamples - 1), Math.round(slice.startSample)))
    : 0;
  const sampleCount = slice
    ? Math.max(1, Math.min(totalSamples - startSample, Math.round(slice.sampleCount)))
    : totalSamples;
  const haloSamples = Math.max(1024, Math.round(header[16]));
  const chunkCap = Math.min(WASM_CHUNK_SAMPLES, sampleCount);

  wasm.wasm_reset_arena();

  const hdrPtr = wasm.wasm_alloc(header.byteLength, 16);
  const ctrlPtr = wasm.wasm_alloc(controls.byteLength, 16);
  const evPtr = wasm.wasm_alloc(events.byteLength, 16);
  const bedPtr = wasm.wasm_alloc(beds.byteLength, 16);
  const binMetaPtr = wasm.wasm_alloc(binMeta.byteLength, 8);
  const binIdxPtr = wasm.wasm_alloc(binIndices.byteLength, 4);
  const pass1Ptr = wasm.wasm_alloc((haloSamples + chunkCap) * 2 * 4, 16);
  const outLPtr = wasm.wasm_alloc(chunkCap * 4, 16);
  const outRPtr = wasm.wasm_alloc(chunkCap * 4, 16);

  if (
    !hdrPtr ||
    !ctrlPtr ||
    !evPtr ||
    !bedPtr ||
    !binMetaPtr ||
    !binIdxPtr ||
    !pass1Ptr ||
    !outLPtr ||
    !outRPtr
  ) {
    throw new Error('WASM audio arena out of memory.');
  }

  // Acquire typed views AFTER all wasm_alloc() calls (in case memory.grow detached prior buffers)
  const memBuf = wasm.memory.buffer;
  const hdrView = new Float32Array(memBuf, hdrPtr, header.length);
  hdrView.set(header);
  new Float32Array(memBuf, ctrlPtr, controls.length).set(controls);
  new Float32Array(memBuf, evPtr, events.length).set(events);
  new Float32Array(memBuf, bedPtr, beds.length).set(beds);
  new Uint32Array(memBuf, binMetaPtr, binMeta.length).set(binMeta);
  new Uint32Array(memBuf, binIdxPtr, binIndices.length).set(binIndices);

  const outLView = new Float32Array(memBuf, outLPtr, chunkCap);
  const outRView = new Float32Array(memBuf, outRPtr, chunkCap);

  const left = new Float32Array(sampleCount);
  const right = new Float32Array(sampleCount);

  for (let offset = 0; offset < sampleCount; offset += chunkCap) {
    const count = Math.min(chunkCap, sampleCount - offset);
    hdrView[14] = startSample + offset;
    hdrView[15] = count;

    wasm.wasm_audio_render_chunk(
      hdrPtr,
      ctrlPtr,
      evPtr,
      bedPtr,
      binMetaPtr,
      binIdxPtr,
      pass1Ptr,
      outLPtr,
      outRPtr
    );

    left.set(outLView.subarray(0, count), offset);
    right.set(outRView.subarray(0, count), offset);
  }

  return { left, right };
}
