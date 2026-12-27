import type {MediaClip, TimelineSegment, TransitionId} from '../types/atlas';

export const DEFAULT_PHOTO_DURATION_SEC = 3;
export const DEFAULT_VIDEO_FALLBACK_DURATION_SEC = 5;
export const MIN_CLIP_DURATION_SEC = 0.5;
export const MAX_CLIP_DURATION_SEC = 10800;
export const CLIP_TRANSITION_DURATION_SEC = 0.65;

export interface ClipTimelineRange {
  clip: MediaClip;
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface ActiveClipInfo extends ClipTimelineRange {
  localTimeSec: number;
  sourceTimeSec: number;
  prev: ClipTimelineRange | null;
  transitionDurationSec: number;
}

export function getClipSpeed(clip: MediaClip): number {
  return Math.max(0.25, Math.min(4, Number.isFinite(clip.speed) ? clip.speed : 1));
}

export function getClipSourceSpan(clip: MediaClip): number {
  const safeStart = Math.max(0, Number.isFinite(clip.trimStartSec) ? clip.trimStartSec : 0);
  const rawEnd = Number.isFinite(clip.trimEndSec) ? clip.trimEndSec : clip.naturalDurationSec;
  const safeEnd = Math.max(safeStart + MIN_CLIP_DURATION_SEC, rawEnd || DEFAULT_PHOTO_DURATION_SEC);
  return safeEnd - safeStart;
}

export function getClipOutputDuration(clip: MediaClip): number {
  const sourceSpan = getClipSourceSpan(clip);
  const speed = getClipSpeed(clip);
  return Math.max(MIN_CLIP_DURATION_SEC, Number((sourceSpan / speed).toFixed(2)));
}

export function getClipTimelineRanges(clips: MediaClip[] | undefined): ClipTimelineRange[] {
  if (!clips || clips.length === 0) return [];
  const ranges: ClipTimelineRange[] = [];
  let cursor = 0;
  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const durationSec = getClipOutputDuration(clip);
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + durationSec).toFixed(2));
    ranges.push({clip, index: i, startSec, endSec, durationSec});
    cursor += durationSec;
  }
  return ranges;
}

export function getTotalClipsDuration(clips: MediaClip[] | undefined): number {
  const ranges = getClipTimelineRanges(clips);
  return ranges.length > 0 ? ranges[ranges.length - 1].endSec : 0;
}

export function findActiveClipAtTime(
  clips: MediaClip[] | undefined,
  timeSec: number,
): ActiveClipInfo | null {
  const ranges = getClipTimelineRanges(clips);
  if (ranges.length === 0) return null;

  let chosenIdx = ranges.findIndex((r) => timeSec >= r.startSec && timeSec < r.endSec);
  if (chosenIdx < 0) {
    chosenIdx = timeSec <= ranges[0].startSec ? 0 : ranges.length - 1;
  }

  const active = ranges[chosenIdx];
  const prev = chosenIdx > 0 ? ranges[chosenIdx - 1] : null;
  const localTimeSec = Math.max(0, Math.min(active.durationSec, timeSec - active.startSec));
  const speed = getClipSpeed(active.clip);
  const safeTrimStart = Math.max(0, active.clip.trimStartSec || 0);
  const maxSource = Math.max(
    safeTrimStart + MIN_CLIP_DURATION_SEC,
    active.clip.trimEndSec || active.clip.naturalDurationSec || active.durationSec,
  );
  const sourceTimeSec =
    active.clip.kind === 'video'
      ? active.clip.reversed
        ? Math.max(safeTrimStart, Math.min(maxSource - 0.02, maxSource - localTimeSec * speed))
        : Math.max(safeTrimStart, Math.min(maxSource - 0.02, safeTrimStart + localTimeSec * speed))
      : 0;

  const transitionDurationSec = prev
    ? Math.min(
        CLIP_TRANSITION_DURATION_SEC,
        active.durationSec * 0.45,
        prev.durationSec * 0.45,
      )
    : 0;

  return {
    ...active,
    localTimeSec,
    sourceTimeSec,
    prev,
    transitionDurationSec,
  };
}

export function reorderClips(clips: MediaClip[], fromIdx: number, toIdx: number): MediaClip[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= clips.length || toIdx >= clips.length) {
    return clips;
  }
  const next = [...clips];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export function syncSegmentsToDuration(
  segments: TimelineSegment[],
  targetDurationSec: number,
): TimelineSegment[] {
  const safeTarget = Math.max(2, Math.min(MAX_CLIP_DURATION_SEC, Number(targetDurationSec.toFixed(2))));
  if (!segments.length) return segments;
  const currentTotal = segments[segments.length - 1]?.endSec || 0;
  if (currentTotal <= 0.1) {
    const perSeg = safeTarget / segments.length;
    let cursor = 0;
    return segments.map((seg, idx) => {
      const startSec = Number(cursor.toFixed(2));
      cursor += perSeg;
      const endSec = idx === segments.length - 1 ? safeTarget : Number(cursor.toFixed(2));
      return {...seg, startSec, endSec};
    });
  }
  const scale = safeTarget / currentTotal;
  let cursor = 0;
  return segments.map((seg, idx) => {
    const span = Math.max(0.4, seg.endSec - seg.startSec) * scale;
    const startSec = Number(cursor.toFixed(2));
    cursor += span;
    const endSec = idx === segments.length - 1 ? safeTarget : Number(cursor.toFixed(2));
    return {...seg, startSec, endSec};
  });
}

function captureVideoPoster(video: HTMLVideoElement): string | null {
  try {
    const w = video.videoWidth || 320;
    const h = video.videoHeight || 180;
    if (w <= 0 || h <= 0) return null;
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(16, Math.round(w * scale));
    canvas.height = Math.max(16, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}

function probeSingleVideoFile(
  file: File,
  id: string,
  defaultTransition: TransitionId,
): Promise<MediaClip> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    let settled = false;

    const finish = (durSec?: number, thumb?: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const cleanDur =
        durSec && Number.isFinite(durSec) && durSec >= MIN_CLIP_DURATION_SEC
          ? Number(Math.min(MAX_CLIP_DURATION_SEC, durSec).toFixed(2))
          : DEFAULT_VIDEO_FALLBACK_DURATION_SEC;
      resolve({
        id,
        kind: 'video',
        name: file.name.replace(/\.[^.]+$/, '') || 'Video',
        url,
        thumbnailUrl: thumb || null,
        naturalDurationSec: cleanDur,
        trimStartSec: 0,
        trimEndSec: cleanDur,
        volume: 1,
        speed: 1,
        transitionIn: defaultTransition,
      });
    };

    const timer = window.setTimeout(() => finish(video.duration, captureVideoPoster(video)), 3500);

    video.onloadedmetadata = () => {
      const targetSeek = Number.isFinite(video.duration) && video.duration > 0.3 ? 0.15 : 0;
      try {
        video.currentTime = targetSeek;
      } catch {
        finish(video.duration, null);
      }
    };
    video.onseeked = () => finish(video.duration, captureVideoPoster(video));
    video.onloadeddata = () => {
      if (video.currentTime === 0 && video.duration <= 0.3) {
        finish(video.duration, captureVideoPoster(video));
      }
    };
    video.onerror = () => finish(undefined, null);
    video.src = url;
  });
}

function probeSinglePhotoFile(
  file: File,
  id: string,
  defaultTransition: TransitionId,
): Promise<MediaClip> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' && reader.result.length > 0
        ? reader.result
        : URL.createObjectURL(file);
      resolve({
        id,
        kind: 'photo',
        name: file.name.replace(/\.[^.]+$/, '') || 'Photo',
        url: dataUrl,
        thumbnailUrl: dataUrl,
        naturalDurationSec: DEFAULT_PHOTO_DURATION_SEC,
        trimStartSec: 0,
        trimEndSec: DEFAULT_PHOTO_DURATION_SEC,
        volume: 0,
        speed: 1,
        transitionIn: defaultTransition,
      });
    };
    reader.onerror = () => {
      const url = URL.createObjectURL(file);
      resolve({
        id,
        kind: 'photo',
        name: file.name.replace(/\.[^.]+$/, '') || 'Photo',
        url,
        thumbnailUrl: url,
        naturalDurationSec: DEFAULT_PHOTO_DURATION_SEC,
        trimStartSec: 0,
        trimEndSec: DEFAULT_PHOTO_DURATION_SEC,
        volume: 0,
        speed: 1,
        transitionIn: defaultTransition,
      });
    };
    reader.readAsDataURL(file);
  });
}

export async function probeMediaFiles(
  files: File[],
  startingCount = 0,
): Promise<MediaClip[]> {
  const now = Date.now();
  const tasks = files.map((file, idx) => {
    const id = `clip-${now}-${idx}-${Math.random().toString(36).slice(2, 7)}`;
    const defaultTransition: TransitionId = startingCount + idx > 0 ? 'fade' : 'none';
    if (file.type.startsWith('video/')) {
      return probeSingleVideoFile(file, id, defaultTransition);
    }
    return probeSinglePhotoFile(file, id, defaultTransition);
  });
  return Promise.all(tasks);
}
