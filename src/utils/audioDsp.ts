import type {AudioEqConfig, ReverbPresetId} from '../types/atlas';

export const DEFAULT_AUDIO_EQ: AudioEqConfig = {
  bass: 0,
  mid: 0,
  treble: 0,
};

export interface ReverbPresetMeta {
  id: ReverbPresetId;
  durationSec: number;
  decay: number;
  wetGain: number;
  dryGain: number;
  lpfHz: number;
}

export const REVERB_PRESETS: Record<ReverbPresetId, ReverbPresetMeta> = {
  none: {id: 'none', durationSec: 0, decay: 1, wetGain: 0, dryGain: 1, lpfHz: 20000},
  mosque: {id: 'mosque', durationSec: 2.8, decay: 2.6, wetGain: 0.42, dryGain: 0.85, lpfHz: 3600},
  studio: {id: 'studio', durationSec: 0.38, decay: 3.4, wetGain: 0.22, dryGain: 0.94, lpfHz: 6800},
  warm: {id: 'warm', durationSec: 1.15, decay: 2.9, wetGain: 0.3, dryGain: 0.9, lpfHz: 2400},
};

export const VOICE_ENHANCE_GAIN = 1.15;

/**
 * Deterministic PRNG (Mulberry32) so generated reverb impulse responses
 * are identical between live preview and OfflineAudioContext export.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pure sample-array generator for a stereo exponentially decaying impulse response.
 * Split out so it can be unit-tested in Node without a Web Audio AudioContext.
 */
export function generateImpulseResponseSamples(
  sampleRate: number,
  preset: ReverbPresetId,
): {left: Float32Array; right: Float32Array; length: number} {
  const meta = REVERB_PRESETS[preset] || REVERB_PRESETS.none;
  if (meta.durationSec <= 0) {
    return {left: new Float32Array(0), right: new Float32Array(0), length: 0};
  }
  const length = Math.max(1, Math.floor(sampleRate * meta.durationSec));
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const randL = mulberry32(preset === 'mosque' ? 101 : preset === 'studio' ? 202 : 303);
  const randR = mulberry32(preset === 'mosque' ? 404 : preset === 'studio' ? 505 : 606);

  // Simple 1-pole low-pass coefficient to darken long tails naturally
  const rc = 1 / (2 * Math.PI * meta.lpfHz);
  const dt = 1 / Math.max(1, sampleRate);
  const alpha = dt / (rc + dt);
  let lpL = 0;
  let lpR = 0;

  // Pre-delay for mosque/hall depth
  const preDelaySamples = preset === 'mosque' ? Math.floor(sampleRate * 0.028) : preset === 'warm' ? Math.floor(sampleRate * 0.012) : 0;

  for (let i = 0; i < length; i++) {
    if (i < preDelaySamples) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }
    const progress = (i - preDelaySamples) / Math.max(1, length - preDelaySamples);
    const env = Math.pow(1 - progress, meta.decay);
    const rawL = (randL() * 2 - 1) * env;
    const rawR = (randR() * 2 - 1) * env;
    lpL += alpha * (rawL - lpL);
    lpR += alpha * (rawR - lpR);
    left[i] = lpL;
    right[i] = lpR;
  }

  return {left, right, length};
}

/**
 * Generates a real Web Audio AudioBuffer impulse response for ConvolverNode.
 */
export function generateReverbImpulseResponse(
  ctx: BaseAudioContext,
  preset: ReverbPresetId,
): AudioBuffer | null {
  const {left, right, length} = generateImpulseResponseSamples(ctx.sampleRate, preset);
  if (length === 0) return null;
  const ir = ctx.createBuffer(2, length, ctx.sampleRate);
  ir.copyToChannel(left as Float32Array<ArrayBuffer>, 0);
  ir.copyToChannel(right as Float32Array<ArrayBuffer>, 1);
  return ir;
}

/**
 * Pure RMS envelope noise gate that attenuates quiet background hiss/noise.
 * Split out so it can be unit-tested in Node without an AudioBuffer.
 */
export function applyNoiseGateToSamples(
  samples: Float32Array,
  sampleRate: number,
  options?: {
    thresholdDb?: number; // e.g. -38 dB
    reductionDb?: number; // e.g. -18 dB floor when closed
    windowMs?: number;
  },
): Float32Array {
  const thresholdDb = options?.thresholdDb ?? -38;
  const reductionDb = options?.reductionDb ?? -18;
  const windowMs = options?.windowMs ?? 12;

  const thresholdLin = Math.pow(10, thresholdDb / 20);
  const floorGain = Math.pow(10, reductionDb / 20);
  const winSize = Math.max(16, Math.round((sampleRate * windowMs) / 1000));

  const out = new Float32Array(samples.length);
  const attackCoeff = Math.exp(-1 / Math.max(1, sampleRate * 0.006)); // ~6ms fast open
  const releaseCoeff = Math.exp(-1 / Math.max(1, sampleRate * 0.09)); // ~90ms smooth close

  let envGain = 1;
  let runningSq = 0;

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    runningSq += s * s;
    if (i >= winSize) {
      const old = samples[i - winSize];
      runningSq = Math.max(0, runningSq - old * old);
    }
    const denom = Math.min(i + 1, winSize);
    const rms = Math.sqrt(runningSq / denom);
    const targetGain = rms >= thresholdLin ? 1 : floorGain;
    const coeff = targetGain > envGain ? attackCoeff : releaseCoeff;
    envGain = coeff * envGain + (1 - coeff) * targetGain;
    out[i] = s * envGain;
  }

  return out;
}

/**
 * Returns a new AudioBuffer with a real RMS noise gate applied to every channel.
 * Leaves the input buffer untouched so caches remain valid.
 */
export function applyNoiseGateToBuffer(
  ctx: BaseAudioContext,
  buffer: AudioBuffer,
  thresholdDb = -38,
): AudioBuffer {
  const gated = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const srcData = buffer.getChannelData(ch);
    const filtered = applyNoiseGateToSamples(srcData, buffer.sampleRate, {thresholdDb});
    gated.copyToChannel(filtered as Float32Array<ArrayBuffer>, ch);
  }
  return gated;
}

/**
 * Returns a new AudioBuffer with every channel reversed in place (for reversed video clips).
 */
export function reverseAudioBuffer(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBuffer {
  const rev = ctx.createBuffer(buffer.numberOfChannels, buffer.length, buffer.sampleRate);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const src = buffer.getChannelData(ch);
    const dst = rev.getChannelData(ch);
    const last = src.length - 1;
    for (let i = 0; i < src.length; i++) {
      dst[i] = src[last - i];
    }
  }
  return rev;
}

export interface DspChainOptions {
  eq?: AudioEqConfig;
  reverbPreset?: ReverbPresetId;
  voiceEnhance?: boolean;
}

export interface AudioDspChainHandle {
  update: (opts: DspChainOptions) => void;
  dispose: () => void;
}

/**
 * Builds the real shared Web Audio DSP processing graph:
 *   input -> [HPF 90Hz (when voiceEnhance)] -> Bass (lowshelf 180Hz)
 *         -> Mid (peaking 1000Hz) -> Treble (highshelf 4500Hz)
 *         -> VoiceEnhance Compressor + 1.15x Gain
 *         -> Parallel Dry + ConvolverNode Reverb Wet Bus -> output
 *
 * Works identically inside AudioContext (live preview) and OfflineAudioContext (export).
 */
export function buildAudioDspChain(
  ctx: BaseAudioContext,
  input: AudioNode,
  output: AudioNode,
  initial: DspChainOptions,
): AudioDspChainHandle {
  // 1. Optional gentle rumble high-pass filter for voice clarity
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.value = initial.voiceEnhance ? 90 : 20;
  hpf.Q.value = 0.7;

  // 2. Real 3-band EQ
  const eqBass = ctx.createBiquadFilter();
  eqBass.type = 'lowshelf';
  eqBass.frequency.value = 180;

  const eqMid = ctx.createBiquadFilter();
  eqMid.type = 'peaking';
  eqMid.frequency.value = 1000;
  eqMid.Q.value = 1.1;

  const eqTreble = ctx.createBiquadFilter();
  eqTreble.type = 'highshelf';
  eqTreble.frequency.value = 4500;

  // 3. Real Voice Enhance: DynamicsCompressor + Gain 1.15x
  const compressor = ctx.createDynamicsCompressor();
  const enhanceGain = ctx.createGain();

  // 4. Real Reverb: ConvolverNode dry/wet parallel bus
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();
  const convolver = ctx.createConvolver();
  let currentReverb: ReverbPresetId = 'none';
  const irCache = new Map<ReverbPresetId, AudioBuffer | null>();

  // Wire series chain
  input.connect(hpf);
  hpf.connect(eqBass);
  eqBass.connect(eqMid);
  eqMid.connect(eqTreble);
  eqTreble.connect(compressor);
  compressor.connect(enhanceGain);

  // Wire dry/wet parallel reverb bus
  enhanceGain.connect(dryGain);
  dryGain.connect(output);
  enhanceGain.connect(convolver);
  convolver.connect(wetGain);
  wetGain.connect(output);

  const applyParams = (opts: DspChainOptions) => {
    const eq = opts.eq || DEFAULT_AUDIO_EQ;
    const clampDb = (v: number) => Math.max(-12, Math.min(12, Number.isFinite(v) ? v : 0));

    eqBass.gain.value = clampDb(eq.bass);
    eqMid.gain.value = clampDb(eq.mid);
    eqTreble.gain.value = clampDb(eq.treble);

    if (opts.voiceEnhance) {
      hpf.frequency.value = 90;
      compressor.threshold.value = -24;
      compressor.knee.value = 14;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.14;
      enhanceGain.gain.value = VOICE_ENHANCE_GAIN;
    } else {
      hpf.frequency.value = 20;
      compressor.threshold.value = -1;
      compressor.knee.value = 0;
      compressor.ratio.value = 1;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.1;
      enhanceGain.gain.value = 1;
    }

    const nextReverb: ReverbPresetId = opts.reverbPreset || 'none';
    const meta = REVERB_PRESETS[nextReverb] || REVERB_PRESETS.none;
    if (nextReverb !== currentReverb) {
      currentReverb = nextReverb;
      if (nextReverb === 'none') {
        convolver.buffer = null;
      } else {
        if (!irCache.has(nextReverb)) {
          irCache.set(nextReverb, generateReverbImpulseResponse(ctx, nextReverb));
        }
        convolver.buffer = irCache.get(nextReverb) || null;
      }
    }
    dryGain.gain.value = meta.dryGain;
    wetGain.gain.value = nextReverb === 'none' ? 0 : meta.wetGain;
  };

  applyParams(initial);

  return {
    update: applyParams,
    dispose: () => {
      try {
        hpf.disconnect();
        eqBass.disconnect();
        eqMid.disconnect();
        eqTreble.disconnect();
        compressor.disconnect();
        enhanceGain.disconnect();
        convolver.disconnect();
        dryGain.disconnect();
        wetGain.disconnect();
      } catch {
        // ignore disconnect errors
      }
    },
  };
}
