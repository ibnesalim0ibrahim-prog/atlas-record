import type {MediaClip} from '../types/atlas';

export interface ReversedClipFrames {
  clipId: string;
  trimStartSec: number;
  trimEndSec: number;
  fps: number;
  /** Frames ordered in REVERSE playback order: index 0 is trimEndSec, last is trimStartSec */
  frames: HTMLCanvasElement[];
}

/**
 * Pure source timestamp mapping for reversed clips.
 * Exported for deterministic unit testing in Node.
 */
export function computeReversedSourceTime(
  trimStartSec: number,
  trimEndSec: number,
  localTimeSec: number,
  speed: number,
): number {
  const safeStart = Math.max(0, trimStartSec);
  const safeEnd = Math.max(safeStart + 0.05, trimEndSec);
  const raw = safeEnd - Math.max(0, localTimeSec) * Math.max(0.25, speed);
  return Math.max(safeStart, Math.min(safeEnd - 0.02, raw));
}

function seekVideoOnce(vid: HTMLVideoElement, targetSec: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.max(
      0,
      Math.min(
        Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration - 0.01 : targetSec,
        targetSec,
      ),
    );
    if (Math.abs(vid.currentTime - clamped) < 0.01 && vid.readyState >= 2) {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      vid.removeEventListener('seeked', finish);
      resolve();
    };
    const timer = window.setTimeout(finish, 900);
    vid.addEventListener('seeked', finish, {once: true});
    try {
      vid.currentTime = clamped;
    } catch {
      finish();
    }
  });
}

/**
 * Extracts real decoded pixel frames from a reversed video clip via Canvas capture
 * and stores them in reverse order so export outputs genuine reversed video motion.
 * Caps resolution and total frame count to keep browser memory safe.
 */
export async function buildReversedFramesForClips(
  clips: MediaClip[] | undefined,
  clipVideos: Record<string, HTMLVideoElement>,
  targetFps: number,
  onProgress?: (label: string) => void,
): Promise<Record<string, ReversedClipFrames>> {
  const result: Record<string, ReversedClipFrames> = {};
  if (!clips || clips.length === 0) return result;

  const reversedVideos = clips.filter((c) => c.kind === 'video' && c.reversed);
  for (const clip of reversedVideos) {
    const vid = clipVideos[clip.id];
    if (!vid || vid.readyState < 1) continue;

    const trimStart = Math.max(0, clip.trimStartSec || 0);
    const naturalDur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : clip.naturalDurationSec;
    const trimEnd = Math.max(trimStart + 0.1, Math.min(naturalDur, clip.trimEndSec || naturalDur));
    const spanSec = trimEnd - trimStart;

    // Memory-safe frame cap (~240 frames per reversed clip) and resolution cap (max 720px long edge)
    const maxFrames = 240;
    const captureFps = Math.max(6, Math.min(targetFps, 24, Math.floor(maxFrames / Math.max(0.5, spanSec))));
    const frameCount = Math.max(2, Math.min(maxFrames, Math.ceil(spanSec * captureFps)));

    const vw = vid.videoWidth || 640;
    const vh = vid.videoHeight || 360;
    const scale = Math.min(1, 720 / Math.max(vw, vh));
    const fw = Math.max(16, Math.round(vw * scale));
    const fh = Math.max(16, Math.round(vh * scale));

    const frames: HTMLCanvasElement[] = [];
    for (let i = frameCount - 1; i >= 0; i--) {
      const frac = frameCount > 1 ? i / (frameCount - 1) : 0;
      const t = trimStart + frac * spanSec;
      await seekVideoOnce(vid, t);

      const c = document.createElement('canvas');
      c.width = fw;
      c.height = fh;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(vid, 0, 0, fw, fh);
      }
      frames.push(c);

      if (onProgress && (frames.length % 10 === 0 || frames.length === frameCount)) {
        onProgress(`عكس الفيديو ${frames.length}/${frameCount}`);
      }
    }

    result[clip.id] = {
      clipId: clip.id,
      trimStartSec: trimStart,
      trimEndSec: trimEnd,
      fps: captureFps,
      frames,
    };
  }

  return result;
}

/**
 * Picks the exact reversed frame canvas for a given `sourceTimeSec`.
 */
export function pickReversedFrame(
  cache: ReversedClipFrames | undefined,
  sourceTimeSec: number,
): HTMLCanvasElement | null {
  if (!cache || cache.frames.length === 0) return null;
  const span = Math.max(0.05, cache.trimEndSec - cache.trimStartSec);
  const progressFromEnd = Math.max(0, Math.min(1, (cache.trimEndSec - sourceTimeSec) / span));
  const idx = Math.min(
    cache.frames.length - 1,
    Math.max(0, Math.round(progressFromEnd * (cache.frames.length - 1))),
  );
  return cache.frames[idx];
}

export function disposeReversedFrameCache(cache: Record<string, ReversedClipFrames> | undefined): void {
  if (!cache) return;
  for (const key of Object.keys(cache)) {
    for (const c of cache[key].frames) {
      c.width = 0;
      c.height = 0;
    }
    cache[key].frames = [];
  }
}
