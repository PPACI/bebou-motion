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
export declare function encodeWavPcm16(left: Float32Array, right: Float32Array, sampleRate?: number): EncodedWav;
//# sourceMappingURL=audioWav.d.ts.map