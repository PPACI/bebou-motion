import { clamp } from './math.js';

export interface EncodedWav {
  buffer: ArrayBuffer;
  blob: Blob;
  sampleRate: number;
  channels: 2;
  frames: number;
  bytes: number;
}

/**
 * Encodes stereo Float32 PCM (-1..1) into a standard 48 kHz 16-bit stereo RIFF/WAVE file.
 */
export function encodeWavPcm16(
  left: Float32Array,
  right: Float32Array,
  sampleRate = 48000
): EncodedWav {
  const frames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bitsPerSample = 16;
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const dataBytes = frames * blockAlign;
  const totalBytes = 44 + dataBytes;

  const buffer = new ArrayBuffer(totalBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let pos = 44;
  for (let i = 0; i < frames; i++) {
    const sl = Number.isFinite(left[i]) ? clamp(left[i], -1, 1) : 0;
    const sr = Number.isFinite(right[i]) ? clamp(right[i], -1, 1) : 0;
    const il = sl < 0 ? Math.round(sl * 32768) : Math.round(sl * 32767);
    const ir = sr < 0 ? Math.round(sr * 32768) : Math.round(sr * 32767);
    view.setInt16(pos, clamp(il, -32768, 32767), true);
    view.setInt16(pos + 2, clamp(ir, -32768, 32767), true);
    pos += 4;
  }

  return {
    buffer,
    blob: new Blob([buffer], { type: 'audio/wav' }),
    sampleRate,
    channels: 2,
    frames,
    bytes: totalBytes,
  };
}
