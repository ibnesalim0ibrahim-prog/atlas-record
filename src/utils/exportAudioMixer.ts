import {getAyahAudioUrl, getReciterById} from '../data/reciters';
import type {SoundEffectId, VideoProject} from '../types/atlas';
import {
  applyNoiseGateToBuffer,
  buildAudioDspChain,
  reverseAudioBuffer,
} from './audioDsp';
import {getClipSpeed, getClipTimelineRanges} from './clips';

export const EXPORT_SAMPLE_RATE = 48000;

export interface MixedExportAudio {
  hasAudio: boolean;
  audioBuffer: AudioBuffer | null;
  wavBlob: Blob | null;
  durationSec: number;
  layersIncluded: string[];
}

function getVoiceEffectRate(voiceEffect?: VideoProject['voiceEffect']): number {
  switch (voiceEffect) {
    case 'deep':
      return 0.92;
    case 'mosque':
      return 0.97;
    case 'warm':
      return 0.98;
    case 'radio':
      return 1.03;
    default:
      return 1;
  }
}

function isExternalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url, window.location.href);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      parsed.origin !== window.location.origin
    );
  } catch {
    return false;
  }
}

async function fetchAudioBytes(url: string): Promise<ArrayBuffer> {
  // 1) Try Cache API first ONLY if the stored response is non-opaque (readable bytes).
  if (typeof caches !== 'undefined' && isExternalHttpUrl(url)) {
    try {
      const cacheNames = await caches.keys();
      for (const name of cacheNames) {
        const cache = await caches.open(name);
        const cached = await cache.match(url);
        if (cached && cached.ok && cached.type !== 'opaque') {
          const buf = await cached.arrayBuffer();
          if (buf.byteLength > 128) return buf;
        }
      }
    } catch {
      // Ignore cache read errors and fall through to network fetch
    }
  }

  // 2) For same-origin, blob:, or data: URLs fetch directly.
  if (!isExternalHttpUrl(url)) {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} while loading audio`);
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength < 64) {
      throw new Error('Audio file is empty');
    }
    return buf;
  }

  // 3) For external URLs, try direct CORS fetch first, then fall back to server audio proxy.
  try {
    const direct = await fetch(url, {mode: 'cors'});
    if (direct.ok && direct.type !== 'opaque') {
      const buf = await direct.arrayBuffer();
      if (buf.byteLength > 128) return buf;
    }
  } catch {
    // Expected for hosts without Access-Control-Allow-Origin; fall back to proxy below
  }

  const proxyUrl = `/api/audio-proxy?url=${encodeURIComponent(url)}`;
  const proxied = await fetch(proxyUrl);
  if (!proxied.ok) {
    let reason = `HTTP ${proxied.status}`;
    try {
      const payload = (await proxied.json()) as {error?: string};
      if (payload?.error) reason = payload.error;
    } catch {
      // Ignore non-JSON body
    }
    throw new Error(`Failed to fetch external audio (${reason})`);
  }
  const buf = await proxied.arrayBuffer();
  if (buf.byteLength < 64) {
    throw new Error('Proxied audio file is empty');
  }
  return buf;
}

function createAmbientNoiseBuffer(
  ctx: BaseAudioContext,
  sfx: Extract<SoundEffectId, 'rain' | 'wind' | 'night'>,
): AudioBuffer {
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  const multiplier = sfx === 'rain' ? 2.2 : sfx === 'wind' ? 1.6 : 0.8;

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = Math.max(-1, Math.min(1, lastOut * multiplier));
    }
  }
  return buffer;
}

function scheduleAmbientSfx(
  ctx: OfflineAudioContext,
  destination: AudioNode,
  sfx: SoundEffectId,
  volume: number,
  clipSpan: number,
) {
  if (sfx === 'none' || volume <= 0.01) return;

  const gain = ctx.createGain();
  gain.gain.value = Math.min(0.35, volume * 0.35);
  gain.connect(destination);

  if (sfx === 'rain' || sfx === 'wind' || sfx === 'night') {
    const noise = ctx.createBufferSource();
    noise.buffer = createAmbientNoiseBuffer(ctx, sfx);
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = sfx === 'rain' ? 'bandpass' : 'lowpass';
    filter.frequency.value = sfx === 'rain' ? 1100 : sfx === 'wind' ? 420 : 280;

    noise.connect(filter);
    filter.connect(gain);
    noise.start(0);
    noise.stop(clipSpan);
    return;
  }

  const freqs = sfx === 'chime' ? [528, 660, 792, 1056] : [1320, 1584, 1760];
  const intervalSec = sfx === 'chime' ? 2.6 : 1.9;
  for (let t = 0; t < clipSpan; t += intervalSec) {
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freqs[Math.floor(Math.random() * freqs.length)];
    const noteEnd = Math.min(clipSpan, t + 1.45);
    if (noteEnd <= t + 0.09) break;
    noteGain.gain.setValueAtTime(0.001, t);
    noteGain.gain.exponentialRampToValueAtTime(0.18, t + 0.08);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(clipSpan, t + 1.4));
    osc.connect(noteGain);
    noteGain.connect(gain);
    osc.start(t);
    osc.stop(noteEnd);
  }
}

export function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true,
      );
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], {type: 'audio/wav'});
}

function scheduleLoopedTrimmedBuffer(
  ctx: OfflineAudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  volume: number,
  playbackRate: number,
  trimStartSec: number,
  trimEndSec: number,
  clipSpan: number,
) {
  const safeRate = Math.max(0.25, Math.min(4, playbackRate));
  const safeStart = Math.max(0, Math.min(Math.max(0, buffer.duration - 0.1), trimStartSec));
  const rawEnd = trimEndSec > safeStart + 0.1 ? trimEndSec : buffer.duration;
  const safeEnd = Math.min(buffer.duration, Math.max(safeStart + 0.1, rawEnd));
  const segDur = Math.max(0.1, safeEnd - safeStart);
  const segTimelineDur = segDur / safeRate;

  const gain = ctx.createGain();
  gain.gain.value = Math.min(1, Math.max(0, volume));
  gain.connect(destination);

  let cursor = 0;
  let guard = 0;
  while (cursor < clipSpan && guard < 1000) {
    guard++;
    const remaining = clipSpan - cursor;
    const playTimelineDur = Math.min(remaining, segTimelineDur);
    const playSourceDur = playTimelineDur * safeRate;
    if (playTimelineDur <= 0.01 || playSourceDur <= 0.01) break;

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = safeRate;
    src.connect(gain);
    src.start(cursor, safeStart, Math.min(playSourceDur, buffer.duration - safeStart));
    cursor += playTimelineDur;
  }
}

/**
 * Mixes all 4 audio layers into one stereo 48kHz AudioBuffer + WAV Blob:
 *  1. Quran reciter audio (or project.customAudioUrl)
 *  2. Uploaded music / audio track (with trim & loop)
 *  3. Voice Over recording (looped)
 *  4. Ambient synthesized SFX (rain, wind, night, chime, birds)
 *
 * Matches EditorScreen preview volume levels, voiceEnhance boost, playbackSpeed * voiceEffect rate,
 * muted flags, and 1.2s Fade In / Fade Out ramps.
 *
 * Throws a descriptive Error if any unmuted expected audio layer fails to load or decode,
 * so export never silently drops audio.
 */
export async function mixProjectAudio(
  project: VideoProject,
  effectiveStart: number,
  effectiveEnd: number,
): Promise<MixedExportAudio> {
  const clipSpan = Math.max(2, Math.min(10800, effectiveEnd - effectiveStart));

  if (project.muted) {
    return {
      hasAudio: false,
      audioBuffer: null,
      wavBlob: null,
      durationSec: clipSpan,
      layersIncluded: [],
    };
  }

  const mix = project.audioMix;
  const reciterVol = Math.min(1, Math.max(0, mix.reciterVolume ?? project.audioVolume ?? 0));
  const musicVol = Math.min(1, Math.max(0, mix.musicVolume ?? 0));
  const sfxVol = Math.min(1, Math.max(0, mix.sfxVolume ?? 0));
  const voiceFxRate = getVoiceEffectRate(project.voiceEffect);
  const resolvedReverb =
    project.reverbPreset ??
    (project.voiceEffect === 'mosque' ? 'mosque' : project.voiceEffect === 'warm' ? 'warm' : 'none');

  const hasCustomPrimaryAudio = Boolean(project.customAudioUrl) && reciterVol > 0.005;
  const clipRanges = getClipTimelineRanges(project.clips).filter(
    (r) =>
      r.clip.kind === 'video' &&
      (r.clip.volume ?? 1) > 0.005 &&
      r.endSec > effectiveStart + 0.02 &&
      r.startSec < effectiveEnd - 0.02,
  );
  const hasVideoClipAudio = clipRanges.length > 0;
  const overlappingQuranSegments =
    !hasCustomPrimaryAudio && project.mode === 'quran' && reciterVol > 0.005
      ? project.segments.filter(
          (seg) =>
            !seg.frozen &&
            seg.endSec > effectiveStart + 0.02 &&
            seg.startSec < effectiveEnd - 0.02,
        )
      : [];
  const hasQuranAudio = overlappingQuranSegments.length > 0;
  const hasMusicAudio = Boolean(mix.musicTrackUrl) && musicVol > 0.005;
  const hasVoiceOver = Boolean(mix.voiceOverUrl);
  const hasSfx = mix.sfxId !== 'none' && sfxVol > 0.01;

  if (
    !hasVideoClipAudio &&
    !hasCustomPrimaryAudio &&
    !hasQuranAudio &&
    !hasMusicAudio &&
    !hasVoiceOver &&
    !hasSfx
  ) {
    return {
      hasAudio: false,
      audioBuffer: null,
      wavBlob: null,
      durationSec: clipSpan,
      layersIncluded: [],
    };
  }

  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as {webkitOfflineAudioContext?: typeof OfflineAudioContext})
      .webkitOfflineAudioContext;
  if (!OfflineCtx) {
    throw new Error('OfflineAudioContext is not supported in this browser for audio merging.');
  }

  const totalFrames = Math.max(1, Math.ceil(clipSpan * EXPORT_SAMPLE_RATE));
  const offlineCtx = new OfflineCtx(2, totalFrames, EXPORT_SAMPLE_RATE);

  // Master fade bus (exact match to EditorScreen.tsx:671-679: 1.2s ramp between 0.15 and 1.0)
  const masterBus = offlineCtx.createGain();
  masterBus.gain.value = 1;

  // Real shared DSP bus: 3-band EQ (BiquadFilter) + Voice Enhance (HPF + DynamicsCompressor + 1.15x Gain) + ConvolverNode Reverb
  const dspPostGain = offlineCtx.createGain();
  dspPostGain.gain.value = 1;
  buildAudioDspChain(offlineCtx, masterBus, dspPostGain, {
    eq: project.audioEq,
    reverbPreset: resolvedReverb,
    voiceEnhance: Boolean(project.voiceEnhance),
  });

  let busTail: AudioNode = dspPostGain;
  if (mix.fadeIn) {
    const fadeInGain = offlineCtx.createGain();
    const fadeInDur = Math.min(1.2, clipSpan);
    fadeInGain.gain.setValueAtTime(0.15, 0);
    fadeInGain.gain.linearRampToValueAtTime(1, fadeInDur);
    busTail.connect(fadeInGain);
    busTail = fadeInGain;
  }
  if (mix.fadeOut) {
    const fadeOutGain = offlineCtx.createGain();
    const fadeOutStart = Math.max(0, clipSpan - 1.2);
    fadeOutGain.gain.setValueAtTime(1, 0);
    fadeOutGain.gain.setValueAtTime(1, fadeOutStart);
    fadeOutGain.gain.linearRampToValueAtTime(0.15, clipSpan);
    busTail.connect(fadeOutGain);
    busTail = fadeOutGain;
  }

  // Gentle master safety limiter prevents clipping when all layers play together
  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.value = -1.5;
  compressor.knee.value = 6;
  compressor.ratio.value = 6;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.1;
  busTail.connect(compressor);
  compressor.connect(offlineCtx.destination);

  const decodedCache = new Map<string, AudioBuffer>();
  const decodeFromUrl = async (url: string, layerLabel: string): Promise<AudioBuffer> => {
    const cached = decodedCache.get(url);
    if (cached) return cached;
    try {
      const bytes = await fetchAudioBytes(url);
      const buffer = await offlineCtx.decodeAudioData(bytes.slice(0));
      decodedCache.set(url, buffer);
      return buffer;
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Unable to decode audio';
      throw new Error(`Audio merge failed (${layerLabel}): ${detail}`);
    }
  };

  const layersIncluded: string[] = [];

  // Layer 0: Original audio from every video clip in the multi-clip timeline
  if (hasVideoClipAudio) {
    let addedAnyClipAudio = false;
    for (const range of clipRanges) {
      const clip = range.clip;
      let clipBuf: AudioBuffer | null = decodedCache.get(clip.url) || null;
      if (!clipBuf) {
        let bytes: ArrayBuffer;
        try {
          bytes = await fetchAudioBytes(clip.url);
        } catch (err) {
          const detail = err instanceof Error ? err.message : 'Unable to load clip media';
          throw new Error(`Audio merge failed (Clip "${clip.name}"): ${detail}`);
        }
        try {
          clipBuf = await offlineCtx.decodeAudioData(bytes.slice(0));
          decodedCache.set(clip.url, clipBuf);
        } catch {
          // Some video clips genuinely contain no audio track (video-only). Skip silently.
          clipBuf = null;
        }
      }
      if (!clipBuf) continue;

      const overlapStart = Math.max(range.startSec, effectiveStart);
      const overlapEnd = Math.min(range.endSec, effectiveEnd);
      const timelineDur = Math.max(0, overlapEnd - overlapStart);
      if (timelineDur <= 0.02) continue;

      const safeRate = getClipSpeed(clip);
      const startAt = Math.max(0, overlapStart - effectiveStart);
      const sourceOffset =
        Math.max(0, clip.trimStartSec || 0) + (overlapStart - range.startSec) * safeRate;
      if (sourceOffset >= clipBuf.duration - 0.03) continue;

      const maxSourceDur = clipBuf.duration - sourceOffset;
      const desiredSourceDur = timelineDur * safeRate;
      const finalSourceDur = Math.min(maxSourceDur, desiredSourceDur);
      if (finalSourceDur <= 0.02) continue;

      const clipGain = offlineCtx.createGain();
      clipGain.gain.value = Math.min(1, Math.max(0, clip.volume));
      clipGain.connect(masterBus);

      let playBuf = project.voiceEnhance
        ? applyNoiseGateToBuffer(offlineCtx, clipBuf, -38)
        : clipBuf;
      let playOffset = sourceOffset;
      if (clip.reversed) {
        playBuf = reverseAudioBuffer(offlineCtx, playBuf);
        playOffset = Math.max(0, playBuf.duration - sourceOffset - finalSourceDur);
      }

      const src = offlineCtx.createBufferSource();
      src.buffer = playBuf;
      src.playbackRate.value = safeRate;
      src.connect(clipGain);
      src.start(startAt, playOffset, finalSourceDur);
      addedAnyClipAudio = true;
    }
    if (addedAnyClipAudio) {
      layersIncluded.push('video-clips');
    }
  }

  // Layer 1A: Custom primary audio (overrides reciter just like preview)
  if (hasCustomPrimaryAudio && project.customAudioUrl) {
    const buf = await decodeFromUrl(project.customAudioUrl, 'Primary Audio');
    const rawSpeed = project.playbackSpeed || 1;
    const safeRate = Math.max(0.25, Math.min(4, rawSpeed * voiceFxRate));
    const gain = offlineCtx.createGain();
    gain.gain.value = reciterVol;
    gain.connect(masterBus);

    const gatedPrimary = project.voiceEnhance
      ? applyNoiseGateToBuffer(offlineCtx, buf, -38)
      : buf;
    const src = offlineCtx.createBufferSource();
    src.buffer = gatedPrimary;
    src.playbackRate.value = safeRate;
    src.connect(gain);

    const offsetSec = Math.max(0, effectiveStart) * safeRate;
    if (offsetSec < buf.duration - 0.05) {
      const remainingSource = buf.duration - offsetSec;
      const playTimelineDur = Math.min(clipSpan, remainingSource / safeRate);
      if (playTimelineDur > 0.02) {
        src.start(0, offsetSec, Math.min(remainingSource, playTimelineDur * safeRate));
      }
    }
    layersIncluded.push('primary-audio');
  }

  // Layer 1B: Quran reciter audio per segment
  if (hasQuranAudio) {
    const reciterInfo = getReciterById(project.reciterId);
    const loadedSegs = await Promise.all(
      overlappingQuranSegments.map(async (seg) => {
        const url = getAyahAudioUrl(reciterInfo, project.surahNumber, seg.ayahNumber);
        const buf = await decodeFromUrl(url, `Quran Ayah ${project.surahNumber}:${seg.ayahNumber}`);
        return {seg, buf};
      }),
    );

    for (const {seg, buf} of loadedSegs) {
      const segStartOnTimeline = Math.max(seg.startSec, effectiveStart);
      const segEndOnTimeline = Math.min(seg.endSec, effectiveEnd);
      const startAt = Math.max(0, segStartOnTimeline - effectiveStart);
      const timelineDur = Math.max(0, segEndOnTimeline - segStartOnTimeline);
      if (timelineDur <= 0.02) continue;

      const rawSpeed = seg.speed || project.playbackSpeed || 1;
      const safeRate = Math.max(0.25, Math.min(4, rawSpeed * voiceFxRate));
      const sourceOffset = Math.max(0, segStartOnTimeline - seg.startSec) * safeRate;
      if (sourceOffset >= buf.duration - 0.03) continue;

      const maxSourceDur = buf.duration - sourceOffset;
      const desiredSourceDur = timelineDur * safeRate;
      const finalSourceDur = Math.min(maxSourceDur, desiredSourceDur);
      if (finalSourceDur <= 0.02) continue;

      const segGain = offlineCtx.createGain();
      segGain.gain.value = reciterVol;
      segGain.connect(masterBus);

      const gatedSeg = project.voiceEnhance
        ? applyNoiseGateToBuffer(offlineCtx, buf, -38)
        : buf;
      const src = offlineCtx.createBufferSource();
      src.buffer = gatedSeg;
      src.playbackRate.value = safeRate;
      src.connect(segGain);
      src.start(startAt, sourceOffset, finalSourceDur);
    }
    layersIncluded.push('quran-reciter');
  }

  // Layer 2: Uploaded music / audio file (with trim + loop)
  if (hasMusicAudio && mix.musicTrackUrl) {
    const musicBuf = await decodeFromUrl(mix.musicTrackUrl, 'Music Track');
    const trimStart = Math.max(0, mix.musicTrimStartSec ?? 0);
    const naturalDur = mix.musicDurationSec ?? musicBuf.duration;
    const trimEnd = Math.max(trimStart + 0.5, mix.musicTrimEndSec ?? naturalDur);
    const rawSpeed = project.playbackSpeed || 1;

    scheduleLoopedTrimmedBuffer(
      offlineCtx,
      masterBus,
      musicBuf,
      musicVol,
      rawSpeed,
      trimStart,
      Math.min(musicBuf.duration, trimEnd),
      clipSpan,
    );
    layersIncluded.push('music');
  }

  // Layer 3: Voice Over recording (looped at volume 1.0, matching preview)
  if (hasVoiceOver && mix.voiceOverUrl) {
    const rawVoBuf = await decodeFromUrl(mix.voiceOverUrl, 'Voice Over');
    const voBuf = project.voiceEnhance
      ? applyNoiseGateToBuffer(offlineCtx, rawVoBuf, -38)
      : rawVoBuf;
    scheduleLoopedTrimmedBuffer(
      offlineCtx,
      masterBus,
      voBuf,
      1,
      1,
      0,
      voBuf.duration,
      clipSpan,
    );
    layersIncluded.push('voice-over');
  }

  // Layer 4: Ambient sound effects (rain, wind, night, chime, birds)
  if (hasSfx) {
    scheduleAmbientSfx(offlineCtx, masterBus, mix.sfxId, sfxVol, clipSpan);
    layersIncluded.push(`sfx:${mix.sfxId}`);
  }

  if (layersIncluded.length === 0) {
    return {
      hasAudio: false,
      audioBuffer: null,
      wavBlob: null,
      durationSec: clipSpan,
      layersIncluded: [],
    };
  }

  const rendered = await offlineCtx.startRendering();
  const wavBlob = audioBufferToWav(rendered);

  return {
    hasAudio: true,
    audioBuffer: rendered,
    wavBlob,
    durationSec: rendered.duration,
    layersIncluded,
  };
}
