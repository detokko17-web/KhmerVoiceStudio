export interface ProcessedAudioResult {
  wavBuffer: Buffer;
  durationSec: number;
  sizeBytes: number;
  waveformPeaks: number[];
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmData: Buffer;
}

function parseWav(wavBuffer: Buffer): ParsedWav {
  if (wavBuffer.length < 44 || wavBuffer.toString('ascii', 0, 4) !== 'RIFF') {
    // Fallback assuming raw 24kHz 16-bit mono PCM
    return {
      sampleRate: 24000,
      numChannels: 1,
      bitsPerSample: 16,
      pcmData: wavBuffer,
    };
  }

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let offset = 12;

  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);

    if (chunkId === 'fmt ') {
      numChannels = wavBuffer.readUInt16LE(offset + 10);
      sampleRate = wavBuffer.readUInt32LE(offset + 12);
      bitsPerSample = wavBuffer.readUInt16LE(offset + 22);
    } else if (chunkId === 'data') {
      const dataStart = offset + 8;
      const dataEnd = Math.min(wavBuffer.length, dataStart + chunkSize);
      return {
        sampleRate,
        numChannels,
        bitsPerSample,
        pcmData: wavBuffer.subarray(dataStart, dataEnd),
      };
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return {
    sampleRate,
    numChannels,
    bitsPerSample,
    pcmData: wavBuffer.subarray(44),
  };
}

function buildWavHeader(
  pcmByteLength: number,
  sampleRate: number,
  numChannels: number,
  bitsPerSample: number
): Buffer {
  const header = Buffer.alloc(44);
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmByteLength, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmByteLength, 40);

  return header;
}

export function processStudioAudio(
  rawWavBuffer: Buffer,
  options: { trimSilence?: boolean; normalize?: boolean; peakTarget?: number } = {}
): ProcessedAudioResult {
  const { trimSilence = true, normalize = true, peakTarget = 0.86 } = options;
  const { sampleRate, numChannels, bitsPerSample, pcmData } = parseWav(rawWavBuffer);

  const sampleCount = Math.floor(pcmData.length / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = pcmData.readInt16LE(i * 2);
  }

  let startIdx = 0;
  let endIdx = sampleCount;

  // Trim leading and trailing silence below ~ -46 dBFS (amplitude ~165) while keeping 80ms studio breath padding
  if (trimSilence && sampleCount > sampleRate * 0.3) {
    const threshold = 165;
    const padSamples = Math.floor(sampleRate * 0.08);

    while (startIdx < sampleCount && Math.abs(samples[startIdx]) < threshold) {
      startIdx++;
    }
    while (endIdx > startIdx && Math.abs(samples[endIdx - 1]) < threshold) {
      endIdx--;
    }

    if (endIdx - startIdx > sampleRate * 0.15) {
      startIdx = Math.max(0, startIdx - padSamples);
      endIdx = Math.min(sampleCount, endIdx + padSamples);
    } else {
      startIdx = 0;
      endIdx = sampleCount;
    }
  }

  const trimmedLength = Math.max(0, endIdx - startIdx);
  const outPcm = Buffer.alloc(trimmedLength * 2);

  let maxAbs = 1;
  for (let i = startIdx; i < endIdx; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > maxAbs) maxAbs = abs;
  }

  const targetAmplitude = 32767 * peakTarget;
  const gain = normalize && maxAbs > 200 ? Math.min(3.5, targetAmplitude / maxAbs) : 1;

  for (let i = 0; i < trimmedLength; i++) {
    const scaled = Math.round(samples[startIdx + i] * gain);
    const clamped = Math.max(-32768, Math.min(32767, scaled));
    outPcm.writeInt16LE(clamped, i * 2);
  }

  // Generate 96 normalized waveform peaks for the studio timeline player
  const numBars = 96;
  const waveformPeaks: number[] = [];
  const step = Math.max(1, Math.floor(trimmedLength / numBars));

  for (let b = 0; b < numBars; b++) {
    const segStart = b * step;
    const segEnd = Math.min(trimmedLength, segStart + step);
    let segPeak = 0;
    for (let j = segStart; j < segEnd; j++) {
      const val = Math.abs(outPcm.readInt16LE(j * 2)) / 32768;
      if (val > segPeak) segPeak = val;
    }
    waveformPeaks.push(Number(segPeak.toFixed(3)));
  }

  const header = buildWavHeader(outPcm.length, sampleRate, numChannels, bitsPerSample);
  const wavBuffer = Buffer.concat([header, outPcm]);
  const durationSec = Number((trimmedLength / (sampleRate * numChannels)).toFixed(2));

  return {
    wavBuffer,
    durationSec,
    sizeBytes: wavBuffer.length,
    waveformPeaks,
  };
}
