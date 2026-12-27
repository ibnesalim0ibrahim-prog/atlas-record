import {
  ArrayBufferTarget as Mp4ArrayBufferTarget,
  Muxer as Mp4Muxer,
} from 'mp4-muxer';
import {
  ArrayBufferTarget as WebmArrayBufferTarget,
  Muxer as WebmMuxer,
} from 'webm-muxer';
import type {
  AspectRatio,
  ExportFormat,
  ExportFPS,
  ExportResolution,
  MediaClip,
  VideoProject,
} from '../types/atlas';
import {
  ensureSegmentationModel,
  isAiCutoutMode,
  segmentFrameAsync,
} from './backgroundRemoval';
import {findActiveClipAtTime} from './clips';
import {EXPORT_SAMPLE_RATE, mixProjectAudio} from './exportAudioMixer';
import {
  buildReversedFramesForClips,
  disposeReversedFrameCache,
  pickReversedFrame,
} from './reverseFrameCache';
import {
  renderProjectFrame,
  type RenderResources,
} from './videoRenderer';
import {createMotionStabilizer} from './videoStabilizer';

export interface BackgroundExportRequest {
  project: VideoProject;
  exportAspect: AspectRatio;
  exportResolution: ExportResolution;
  exportFps: ExportFPS;
  exportFormat?: ExportFormat;
  effectiveStart: number;
  effectiveEnd: number;
  lowDataMode: boolean;
  showAppWatermark: boolean;
  resources: RenderResources;
  mergingAudioLabel?: string;
}

export interface BackgroundExportResult {
  url: string;
  mimeType: string;
  format: ExportFormat;
  sizeBytes: number;
  durationSec: number;
  hasAudio: boolean;
}

export interface BackgroundExportJob {
  id: string;
  projectId: string;
  projectTitle: string;
  status: 'idle' | 'running' | 'done' | 'error';
  resolution: ExportResolution;
  fps: ExportFPS;
  format: ExportFormat;
  aspectRatio: AspectRatio;
  progress: number;
  remainingSec: number | null;
  stageLabel: string;
  resultUrl: string | null;
  sizeBytes: number | null;
  durationSec: number | null;
  hasAudio: boolean;
  error: string | null;
  minimized: boolean;
}

export const INITIAL_BG_EXPORT_JOB: BackgroundExportJob = {
  id: '',
  projectId: '',
  projectTitle: '',
  status: 'idle',
  resolution: '1080p',
  fps: 30,
  format: 'mp4',
  aspectRatio: '9:16',
  progress: 0,
  remainingSec: null,
  stageLabel: '',
  resultUrl: null,
  sizeBytes: null,
  durationSec: null,
  hasAudio: false,
  error: null,
  minimized: false,
};

/**
 * Yields back to the event loop without hitting Chrome/Android 1000ms timer throttling
 * when the browser tab is backgrounded (`document.hidden === true`).
 */
function createBackgroundYielder(): {yieldNow: (ms?: number) => Promise<void>; dispose: () => void} {
  let worker: Worker | null = null;
  let workerUrl: string | null = null;
  let nextId = 1;
  const pending = new Map<number, () => void>();

  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const code = `self.onmessage = function(e){ var id = e.data.id; var ms = e.data.ms || 0; setTimeout(function(){ self.postMessage(id); }, ms); };`;
      const blob = new Blob([code], {type: 'application/javascript'});
      workerUrl = URL.createObjectURL(blob);
      worker = new Worker(workerUrl);
      worker.onmessage = (ev: MessageEvent<number>) => {
        const resolve = pending.get(ev.data);
        if (resolve) {
          pending.delete(ev.data);
          resolve();
        }
      };
    } catch {
      worker = null;
    }
  }

  const yieldNow = (ms = 0): Promise<void> => {
    if (worker) {
      return new Promise((resolve) => {
        const id = nextId++;
        pending.set(id, resolve);
        worker!.postMessage({id, ms});
      });
    }
    if (ms === 0 && typeof MessageChannel !== 'undefined') {
      return new Promise((resolve) => {
        const ch = new MessageChannel();
        ch.port1.onmessage = () => resolve();
        ch.port2.postMessage(null);
      });
    }
    return new Promise((resolve) => setTimeout(resolve, ms));
  };

  const dispose = () => {
    pending.forEach((res) => res());
    pending.clear();
    if (worker) {
      worker.terminate();
      worker = null;
    }
    if (workerUrl) {
      URL.revokeObjectURL(workerUrl);
      workerUrl = null;
    }
  };

  return {yieldNow, dispose};
}

function cloneLoadedImage(
  srcImg: HTMLImageElement | null | undefined,
): Promise<HTMLImageElement | null> {
  if (!srcImg || !srcImg.src) return Promise.resolve(null);
  if (srcImg.complete && srcImg.naturalWidth > 0) {
    return Promise.resolve(srcImg);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = srcImg.src;
  });
}

async function snapshotRenderResources(res: RenderResources): Promise<RenderResources> {
  const [bgImage, logoImage, pipImage] = await Promise.all([
    cloneLoadedImage(res.bgImage),
    cloneLoadedImage(res.logoImage),
    cloneLoadedImage(res.pipImage),
  ]);

  const extraEntries = await Promise.all(
    Object.entries(res.extraImages || {}).map(async ([k, img]) => {
      const cloned = await cloneLoadedImage(img);
      return [k, cloned] as const;
    }),
  );
  const extraImages: Record<string, HTMLImageElement> = {};
  for (const [k, img] of extraEntries) {
    if (img) extraImages[k] = img;
  }

  return {
    bgImage,
    bgVideo: res.bgVideo,
    logoImage,
    pipImage,
    extraImages,
    clipImages: {...(res.clipImages || {})},
    clipVideos: {...(res.clipVideos || {})},
    showAppWatermark: res.showAppWatermark,
  };
}

function loadClipImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function loadClipVideoElement(src: string): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const vid = document.createElement('video');
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.crossOrigin = 'anonymous';
    let settled = false;
    const done = (result: HTMLVideoElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => done(vid.readyState >= 1 ? vid : null), 4500);
    vid.onloadeddata = () => done(vid);
    vid.onerror = () => done(null);
    vid.src = src;
  });
}

async function preloadExportClipResources(
  clips: MediaClip[] | undefined,
  resSnapshot: RenderResources,
): Promise<HTMLVideoElement[]> {
  if (!clips || clips.length === 0) return [];
  const createdVideos: HTMLVideoElement[] = [];
  const clipImages: Record<string, HTMLImageElement> = {...(resSnapshot.clipImages || {})};
  const clipVideos: Record<string, HTMLVideoElement> = {...(resSnapshot.clipVideos || {})};

  await Promise.all(
    clips.map(async (clip) => {
      if (clip.kind === 'photo') {
        const img = await loadClipImageElement(clip.url);
        if (img) clipImages[clip.id] = img;
      } else {
        const vid = await loadClipVideoElement(clip.url);
        if (vid) {
          clipVideos[clip.id] = vid;
          createdVideos.push(vid);
        }
        if (clip.thumbnailUrl && !clipImages[clip.id]) {
          const thumb = await loadClipImageElement(clip.thumbnailUrl);
          if (thumb) clipImages[clip.id] = thumb;
        }
      }
    }),
  );

  resSnapshot.clipImages = clipImages;
  resSnapshot.clipVideos = clipVideos;
  return createdVideos;
}

function seekVideoElement(video: HTMLVideoElement, targetSec: number): Promise<void> {
  const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : targetSec + 1;
  const clamped = Math.max(0, Math.min(Math.max(0, dur - 0.02), targetSec));
  if (video.readyState >= 2 && Math.abs(video.currentTime - clamped) < 0.03) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeEventListener('seeked', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, 350);
    video.addEventListener('seeked', finish, {once: true});
    try {
      video.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

async function syncClipVideosForTime(
  clips: MediaClip[] | undefined,
  resSnapshot: RenderResources,
  timeSec: number,
): Promise<void> {
  if (!clips || clips.length === 0) return;
  const active = findActiveClipAtTime(clips, timeSec);
  if (!active) return;

  const tasks: Promise<void>[] = [];
  if (active.clip.kind === 'video') {
    const vid = resSnapshot.clipVideos?.[active.clip.id];
    if (vid) tasks.push(seekVideoElement(vid, active.sourceTimeSec));
  }
  // Keep outgoing clip video positioned at its exit frame during transitions
  if (
    active.prev &&
    active.prev.clip.kind === 'video' &&
    active.clip.transitionIn !== 'none' &&
    active.localTimeSec < active.transitionDurationSec
  ) {
    const prevVid = resSnapshot.clipVideos?.[active.prev.clip.id];
    if (prevVid) {
      const prevEnd = Math.max(
        active.prev.clip.trimStartSec || 0,
        (active.prev.clip.trimEndSec || active.prev.clip.naturalDurationSec) - 0.03,
      );
      tasks.push(seekVideoElement(prevVid, prevEnd));
    }
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

/**
 * Always preserves real FPS:
 *  - Videos under 90s: at least 30fps (honors 30fps or 60fps selection)
 *  - Long videos (>= 90s): minimum 24fps ALWAYS (never drops to 4fps or 2fps)
 */
function resolveExportFps(clipSpan: number, requestedFps: ExportFPS): number {
  if (clipSpan < 90) {
    return requestedFps >= 60 ? 60 : 30;
  }
  return Math.max(24, Math.min(requestedFps, 30));
}

async function encodeAudioBufferWithWebCodecs(
  audioBuffer: AudioBuffer,
  codec: 'mp4a.40.2' | 'opus',
  bitrate: number,
  onChunk: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void,
): Promise<void> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') {
    throw new Error('AudioEncoder unavailable');
  }

  let encodeError: Error | null = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => onChunk(chunk, meta),
    error: (err) => {
      encodeError = err instanceof Error ? err : new Error('Audio encoder failure');
    },
  });

  const numberOfChannels = Math.min(2, Math.max(1, audioBuffer.numberOfChannels));
  const sampleRate = audioBuffer.sampleRate;
  encoder.configure({
    codec,
    numberOfChannels,
    sampleRate,
    bitrate,
  });

  const frameSize = 1024;
  const totalFrames = audioBuffer.length;
  const chData: Float32Array[] = [];
  for (let ch = 0; ch < numberOfChannels; ch++) {
    chData.push(audioBuffer.getChannelData(ch));
  }

  for (let offset = 0; offset < totalFrames; offset += frameSize) {
    if (encodeError) throw encodeError;
    const count = Math.min(frameSize, totalFrames - offset);
    const planar = new Float32Array(count * numberOfChannels);
    for (let ch = 0; ch < numberOfChannels; ch++) {
      planar.set(chData[ch].subarray(offset, offset + count), ch * count);
    }
    const timestamp = Math.round((offset / sampleRate) * 1_000_000);
    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: count,
      numberOfChannels,
      timestamp,
      data: planar,
    });
    encoder.encode(audioData);
    audioData.close();
  }

  await encoder.flush();
  encoder.close();
  if (encodeError) throw encodeError;
}

async function pickSupportedAvcCodec(
  width: number,
  height: number,
  bitrate: number,
  framerate: number,
): Promise<string | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const candidates = ['avc1.640028', 'avc1.4d002a', 'avc1.42001f'];
  for (const codec of candidates) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate,
      });
      if (res.supported) return codec;
    } catch {
      // try next profile
    }
  }
  return null;
}

async function pickSupportedAudioCodec(
  codec: 'mp4a.40.2' | 'opus',
  sampleRate: number,
  numberOfChannels: number,
  bitrate: number,
): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  try {
    const res = await AudioEncoder.isConfigSupported({
      codec,
      sampleRate,
      numberOfChannels,
      bitrate,
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}

async function muxViaServerFfmpeg(params: {
  videoBlob: Blob;
  audioWavBlob: Blob | null;
  format: ExportFormat;
  fps: number;
  bitrate: number;
  videoCopy: boolean;
  hasExpectedAudio: boolean;
}): Promise<Blob> {
  const form = new FormData();
  const ext = params.videoBlob.type.includes('mp4') ? 'mp4' : 'webm';
  form.append('video', params.videoBlob, `video.${ext}`);
  if (params.audioWavBlob) {
    form.append('audio', params.audioWavBlob, 'audio.wav');
  }
  form.append('format', params.format);
  form.append('fps', String(params.fps));
  form.append('bitrate', String(params.bitrate));
  form.append('videoCopy', params.videoCopy ? 'true' : 'false');
  form.append('hasExpectedAudio', params.hasExpectedAudio ? 'true' : 'false');

  const res = await fetch('/api/export/mux', {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    let reason = `HTTP ${res.status}`;
    try {
      const data = (await res.json()) as {error?: string};
      if (data?.error) reason = data.error;
    } catch {
      // non-JSON response
    }
    throw new Error(`Audio/video merge failed: ${reason}`);
  }

  const outBlob = await res.blob();
  if (!outBlob.size || outBlob.size < 1024) {
    throw new Error('Merged export file is empty.');
  }
  return outBlob;
}

export async function runBackgroundVideoExport(
  req: BackgroundExportRequest,
  onProgress: (progress: number, remainingSec: number | null, stageLabel?: string) => void,
): Promise<BackgroundExportResult> {
  const {
    project,
    exportAspect,
    exportResolution,
    exportFps,
    exportFormat = 'mp4',
    effectiveStart,
    effectiveEnd,
    showAppWatermark,
    resources,
    mergingAudioLabel = 'Merging audio...',
  } = req;

  const yielder = createBackgroundYielder();
  let wakeLock: {release: () => Promise<void>} | null = null;
  let exportClipVideos: HTMLVideoElement[] = [];
  let reversedFramesCache: Record<string, import('./reverseFrameCache').ReversedClipFrames> | undefined;
  const navWithWakeLock = navigator as Navigator & {
    wakeLock?: {request: (type: 'screen') => Promise<{release: () => Promise<void>}>};
  };

  try {
    if (navWithWakeLock.wakeLock && !document.hidden) {
      try {
        wakeLock = await navWithWakeLock.wakeLock.request('screen');
      } catch {
        wakeLock = null;
      }
    }

    const resSnapshot = await snapshotRenderResources({
      ...resources,
      showAppWatermark,
    });
    exportClipVideos = await preloadExportClipResources(project.clips, resSnapshot);

    const useAiCutout = isAiCutoutMode(project.cutoutMode);
    if (useAiCutout) {
      onProgress(1, null, 'جاري تحميل نموذج AI...');
      await ensureSegmentationModel();
    }

    const dimTable: Record<AspectRatio, Record<ExportResolution, [number, number]>> = {
      '9:16': {'720p': [720, 1280], '1080p': [1080, 1920], '4K': [2160, 3840]},
      '16:9': {'720p': [1280, 720], '1080p': [1920, 1080], '4K': [3840, 2160]},
      '1:1': {'720p': [720, 720], '1080p': [1080, 1080], '4K': [2160, 2160]},
      '4:5': {'720p': [720, 900], '1080p': [1080, 1350], '4K': [1728, 2160]},
    };
    const [targetW, targetH] = dimTable[exportAspect][exportResolution];
    // Never reduce export quality on weak connections or low-data mode: always export full 720p / 1080p / 4K.
    const encW = Math.max(2, Math.floor(targetW / 2) * 2);
    const encH = Math.max(2, Math.floor(targetH / 2) * 2);

    const bitrate =
      exportResolution === '4K'
        ? 12_000_000
        : exportResolution === '1080p'
          ? 5_500_000
          : 2_800_000;

    const exportProject: VideoProject = {
      ...project,
      aspectRatio: exportAspect,
    };

    const clipSpan = Math.max(2, Math.min(10800, effectiveEnd - effectiveStart));
    const muxerFps = resolveExportFps(clipSpan, exportFps);
    const exportStartedAt = performance.now();

    // Pre-extract real reversed video frames before encoding when any clip has reversed=true
    const hasReversedVideoClip = Boolean(
      exportProject.clips?.some((c) => c.kind === 'video' && c.reversed),
    );
    if (hasReversedVideoClip) {
      onProgress(2, null, 'جاري عكس إطارات الفيديو...');
      resSnapshot.reversedFrames = await buildReversedFramesForClips(
        exportProject.clips,
        resSnapshot.clipVideos || {},
        muxerFps,
        (lbl) => onProgress(2, null, lbl),
      );
      reversedFramesCache = resSnapshot.reversedFrames;
    }

    // Real motion stabilizer instance scoped to this export run
    if (exportProject.stabilize) {
      resSnapshot.stabilizer = createMotionStabilizer();
    }

    // Prepare frame (sync video seek if not reversed-cached, and run MediaPipe segmentation if cutout enabled)
    const prepareFrameAt = async (tSec: number) => {
      const active = findActiveClipAtTime(exportProject.clips, tSec);
      const hasCachedRev = Boolean(
        active?.clip.kind === 'video' &&
          active.clip.reversed &&
          resSnapshot.reversedFrames?.[active.clip.id],
      );
      if (!hasCachedRev) {
        await syncClipVideosForTime(exportProject.clips, resSnapshot, tSec);
      }
      if (useAiCutout) {
        let segSource: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement | null = null;
        if (active) {
          if (active.clip.kind === 'video') {
            if (hasCachedRev) {
              segSource = pickReversedFrame(
                resSnapshot.reversedFrames?.[active.clip.id],
                active.sourceTimeSec,
              );
            } else {
              const v = resSnapshot.clipVideos?.[active.clip.id];
              if (v && v.readyState >= 2) segSource = v;
            }
          } else {
            const img = resSnapshot.clipImages?.[active.clip.id];
            if (img && img.complete && img.naturalWidth > 0) segSource = img;
          }
        } else if (
          exportProject.customBackgroundKind === 'video' &&
          resSnapshot.bgVideo &&
          resSnapshot.bgVideo.readyState >= 2
        ) {
          segSource = resSnapshot.bgVideo;
        } else if (resSnapshot.bgImage && resSnapshot.bgImage.complete && resSnapshot.bgImage.naturalWidth > 0) {
          segSource = resSnapshot.bgImage;
        }
        if (segSource) {
          resSnapshot.segmentationMask = await segmentFrameAsync(segSource);
        } else {
          resSnapshot.segmentationMask = null;
        }
        resSnapshot.cutoutPreviewCheckerboard = false;
      }
    };

    // STEP 1: Mix ALL audio layers (including real EQ + Reverb + Voice Enhance + reversed clip audio)
    // Throws loudly if any unmuted expected layer fails — never exports a silent video.
    onProgress(3, null, mergingAudioLabel);
    const mixedAudio = await mixProjectAudio(exportProject, effectiveStart, effectiveEnd);
    const hasAudio = mixedAudio.hasAudio && Boolean(mixedAudio.audioBuffer) && Boolean(mixedAudio.wavBlob);
    const audioSampleRate = mixedAudio.audioBuffer?.sampleRate || EXPORT_SAMPLE_RATE;
    const audioChannels = Math.min(2, Math.max(1, mixedAudio.audioBuffer?.numberOfChannels || 2));

    const offscreen = document.createElement('canvas');
    offscreen.width = encW;
    offscreen.height = encH;
    const ctx = offscreen.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    const totalFrames = Math.max(2, Math.round(clipSpan * muxerFps));
    const frameStepSec = clipSpan / totalFrames;

    // PATH A: Pure client-side WebCodecs muxing (zero server upload, works offline)
    if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
      if (exportFormat === 'mp4') {
        const avcCodec = await pickSupportedAvcCodec(encW, encH, bitrate, muxerFps);
        const aacOk = !hasAudio
          ? true
          : await pickSupportedAudioCodec('mp4a.40.2', audioSampleRate, audioChannels, 192_000);

        if (avcCodec && aacOk) {
          try {
            const target = new Mp4ArrayBufferTarget();
            const muxer = new Mp4Muxer({
              target,
              fastStart: 'in-memory',
              video: {
                codec: 'avc',
                width: encW,
                height: encH,
              },
              ...(hasAudio
                ? {
                    audio: {
                      codec: 'aac',
                      sampleRate: audioSampleRate,
                      numberOfChannels: audioChannels,
                    },
                  }
                : {}),
            });

            let encoderError: Error | null = null;
            const encoder = new VideoEncoder({
              output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
              error: (err) => {
                encoderError = err instanceof Error ? err : new Error('MP4 video encoder failure');
              },
            });

            encoder.configure({
              codec: avcCodec,
              width: encW,
              height: encH,
              bitrate,
              framerate: muxerFps,
            });

            for (let f = 0; f < totalFrames; f++) {
              if (encoderError) throw encoderError;
              const tOffsetSec = f * frameStepSec;
              const tSec = effectiveStart + tOffsetSec;
              await prepareFrameAt(tSec);
              renderProjectFrame(ctx, encW, encH, exportProject, tSec, resSnapshot);

              const frame = new VideoFrame(offscreen, {
                timestamp: Math.round(tOffsetSec * 1_000_000),
                duration: Math.round(frameStepSec * 1_000_000),
              });
              encoder.encode(frame, {keyFrame: f % muxerFps === 0});
              frame.close();

              if (f % 8 === 0 || f === totalFrames - 1) {
                const frac = (f + 1) / totalFrames;
                const pct = 6 + Math.round(frac * 78);
                const elapsedSec = (performance.now() - exportStartedAt) / 1000;
                const remSec =
                  frac > 0.04 && elapsedSec >= 0.2
                    ? Math.max(1, Math.ceil(elapsedSec / frac - elapsedSec))
                    : null;
                onProgress(pct, remSec, `${exportResolution} · ${muxerFps}fps · MP4`);
                while (encoder.encodeQueueSize > 8) {
                  await yielder.yieldNow(4);
                }
                await yielder.yieldNow(0);
              }
            }

            await encoder.flush();
            encoder.close();

            if (hasAudio && mixedAudio.audioBuffer) {
              onProgress(90, 2, mergingAudioLabel);
              await encodeAudioBufferWithWebCodecs(
                mixedAudio.audioBuffer,
                'mp4a.40.2',
                192_000,
                (chunk, meta) => muxer.addAudioChunk(chunk, meta),
              );
            }

            muxer.finalize();
            const blob = new Blob([target.buffer], {type: 'video/mp4'});
            onProgress(100, null, mergingAudioLabel);
            return {
              url: URL.createObjectURL(blob),
              mimeType: 'video/mp4',
              format: 'mp4',
              sizeBytes: blob.size,
              durationSec: clipSpan,
              hasAudio,
            };
          } catch (err) {
            // Fall through to Path B server FFmpeg mux if client WebCodecs MP4 fails
            console.warn('Client WebCodecs MP4 fallback to server mux:', err);
          }
        }
      } else {
        const vp8Support = await VideoEncoder.isConfigSupported({
          codec: 'vp8',
          width: encW,
          height: encH,
          bitrate,
          framerate: muxerFps,
        }).catch(() => ({supported: false}));
        const opusOk = !hasAudio
          ? true
          : await pickSupportedAudioCodec('opus', audioSampleRate, audioChannels, 128_000);

        if (vp8Support.supported && opusOk) {
          try {
            const target = new WebmArrayBufferTarget();
            const muxer = new WebmMuxer({
              target,
              video: {
                codec: 'V_VP8',
                width: encW,
                height: encH,
                frameRate: muxerFps,
              },
              ...(hasAudio
                ? {
                    audio: {
                      codec: 'A_OPUS',
                      sampleRate: audioSampleRate,
                      numberOfChannels: audioChannels,
                    },
                  }
                : {}),
            });

            let encoderError: Error | null = null;
            const encoder = new VideoEncoder({
              output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
              error: (err) => {
                encoderError = err instanceof Error ? err : new Error('WebM video encoder failure');
              },
            });

            encoder.configure({
              codec: 'vp8',
              width: encW,
              height: encH,
              bitrate,
              framerate: muxerFps,
            });

            for (let f = 0; f < totalFrames; f++) {
              if (encoderError) throw encoderError;
              const tOffsetSec = f * frameStepSec;
              const tSec = effectiveStart + tOffsetSec;
              await prepareFrameAt(tSec);
              renderProjectFrame(ctx, encW, encH, exportProject, tSec, resSnapshot);

              const frame = new VideoFrame(offscreen, {
                timestamp: Math.round(tOffsetSec * 1_000_000),
                duration: Math.round(frameStepSec * 1_000_000),
              });
              encoder.encode(frame, {keyFrame: f % muxerFps === 0});
              frame.close();

              if (f % 8 === 0 || f === totalFrames - 1) {
                const frac = (f + 1) / totalFrames;
                const pct = 6 + Math.round(frac * 78);
                const elapsedSec = (performance.now() - exportStartedAt) / 1000;
                const remSec =
                  frac > 0.04 && elapsedSec >= 0.2
                    ? Math.max(1, Math.ceil(elapsedSec / frac - elapsedSec))
                    : null;
                onProgress(pct, remSec, `${exportResolution} · ${muxerFps}fps · WebM`);
                while (encoder.encodeQueueSize > 8) {
                  await yielder.yieldNow(4);
                }
                await yielder.yieldNow(0);
              }
            }

            await encoder.flush();
            encoder.close();

            if (hasAudio && mixedAudio.audioBuffer) {
              onProgress(90, 2, mergingAudioLabel);
              await encodeAudioBufferWithWebCodecs(
                mixedAudio.audioBuffer,
                'opus',
                128_000,
                (chunk, meta) => muxer.addAudioChunk(chunk, meta),
              );
            }

            muxer.finalize();
            const blob = new Blob([target.buffer], {type: 'video/webm'});
            onProgress(100, null, mergingAudioLabel);
            return {
              url: URL.createObjectURL(blob),
              mimeType: 'video/webm',
              format: 'webm',
              sizeBytes: blob.size,
              durationSec: clipSpan,
              hasAudio,
            };
          } catch (err) {
            console.warn('Client WebCodecs WebM fallback to server mux:', err);
          }
        }
      }
    }

    // PATH B: Encode silent video track (WebCodecs VP8 preferred for exact FPS, else MediaRecorder),
    // then mux video + mixed WAV audio on server with FFmpeg into real MP4 (H.264+AAC) or WebM (VP8+Opus).
    let rawVideoBlob: Blob | null = null;
    let rawVideoIsVp8 = false;

    if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
      try {
        const vp8Support = await VideoEncoder.isConfigSupported({
          codec: 'vp8',
          width: encW,
          height: encH,
          bitrate,
          framerate: muxerFps,
        });
        if (vp8Support.supported) {
          const target = new WebmArrayBufferTarget();
          const muxer = new WebmMuxer({
            target,
            video: {
              codec: 'V_VP8',
              width: encW,
              height: encH,
              frameRate: muxerFps,
            },
          });

          let encoderError: Error | null = null;
          const encoder = new VideoEncoder({
            output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
            error: (err) => {
              encoderError = err instanceof Error ? err : new Error('Encoder failure');
            },
          });

          encoder.configure({
            codec: 'vp8',
            width: encW,
            height: encH,
            bitrate,
            framerate: muxerFps,
          });

          for (let f = 0; f < totalFrames; f++) {
            if (encoderError) throw encoderError;
            const tOffsetSec = f * frameStepSec;
            const tSec = effectiveStart + tOffsetSec;
            await prepareFrameAt(tSec);
            renderProjectFrame(ctx, encW, encH, exportProject, tSec, resSnapshot);

            const frame = new VideoFrame(offscreen, {
              timestamp: Math.round(tOffsetSec * 1_000_000),
              duration: Math.round(frameStepSec * 1_000_000),
            });
            encoder.encode(frame, {keyFrame: f % muxerFps === 0});
            frame.close();

            if (f % 8 === 0 || f === totalFrames - 1) {
              const frac = (f + 1) / totalFrames;
              const pct = 6 + Math.round(frac * 72);
              const elapsedSec = (performance.now() - exportStartedAt) / 1000;
              const remSec =
                frac > 0.04 && elapsedSec >= 0.2
                  ? Math.max(1, Math.ceil(elapsedSec / frac - elapsedSec))
                  : null;
              onProgress(pct, remSec, `${exportResolution} · ${muxerFps}fps · ${exportFormat.toUpperCase()}`);
              while (encoder.encodeQueueSize > 8) {
                await yielder.yieldNow(4);
              }
              await yielder.yieldNow(0);
            }
          }

          await encoder.flush();
          encoder.close();
          muxer.finalize();
          rawVideoBlob = new Blob([target.buffer], {type: 'video/webm'});
          rawVideoIsVp8 = true;
        }
      } catch {
        rawVideoBlob = null;
      }
    }

    if (!rawVideoBlob) {
      if (typeof MediaRecorder === 'undefined' || !offscreen.captureStream) {
        throw new Error('Video encoder unavailable on this device.');
      }

      const stream = offscreen.captureStream(muxerFps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
          ? 'video/webm;codecs=vp9'
          : MediaRecorder.isTypeSupported('video/webm')
            ? 'video/webm'
            : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, {mimeType, videoBitsPerSecond: bitrate})
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, {type: mimeType || 'video/webm'}));
        };
      });

      const recorderFrames = Math.max(2, Math.round(clipSpan * muxerFps));
      recorder.start(250);
      for (let f = 0; f < recorderFrames; f++) {
        const tSec = effectiveStart + (f / recorderFrames) * clipSpan;
        await prepareFrameAt(tSec);
        renderProjectFrame(ctx, encW, encH, exportProject, tSec, resSnapshot);
        const frac = (f + 1) / recorderFrames;
        const pct = 6 + Math.round(frac * 72);
        const elapsedSec = (performance.now() - exportStartedAt) / 1000;
        const remSec =
          frac > 0.03 && elapsedSec >= 0.25
            ? Math.max(1, Math.ceil(elapsedSec / frac - elapsedSec))
            : Math.max(1, Math.ceil(clipSpan * (1 - frac)));
        onProgress(pct, remSec, `${exportResolution} · ${muxerFps}fps · ${exportFormat.toUpperCase()}`);
        await yielder.yieldNow(1000 / muxerFps);
      }
      recorder.stop();
      rawVideoBlob = await recordingDone;
      rawVideoIsVp8 = mimeType.includes('vp8');
    }

    onProgress(86, 3, mergingAudioLabel);
    const finalBlob = await muxViaServerFfmpeg({
      videoBlob: rawVideoBlob,
      audioWavBlob: hasAudio ? mixedAudio.wavBlob : null,
      format: exportFormat,
      fps: muxerFps,
      bitrate,
      videoCopy: exportFormat === 'webm' && rawVideoIsVp8,
      hasExpectedAudio: hasAudio,
    });

    const mimeType = exportFormat === 'mp4' ? 'video/mp4' : 'video/webm';
    onProgress(100, null, mergingAudioLabel);
    return {
      url: URL.createObjectURL(finalBlob),
      mimeType,
      format: exportFormat,
      sizeBytes: finalBlob.size,
      durationSec: clipSpan,
      hasAudio,
    };
  } finally {
    disposeReversedFrameCache(reversedFramesCache);
    for (const vid of exportClipVideos) {
      try {
        vid.pause();
        vid.removeAttribute('src');
        vid.load();
      } catch {
        // ignore cleanup errors
      }
    }
    yielder.dispose();
    if (wakeLock) {
      try {
        await wakeLock.release();
      } catch {
        // ignore wakeLock release error
      }
    }
  }
}
