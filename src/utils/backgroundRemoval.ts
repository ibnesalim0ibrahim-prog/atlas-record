import type {CutoutModeId} from '../types/atlas';

export const OFFLINE_AI_CUTOUT_ERROR = 'يتطلب انترنت لتحميل نموذج AI';

export type SegmentationStatus = 'idle' | 'loading' | 'ready' | 'error';

export function isAiCutoutMode(mode?: CutoutModeId): mode is 'transparent' | 'blur' | 'color' {
  return mode === 'transparent' || mode === 'blur' || mode === 'color';
}

interface MediaPipeSegmentationInstance {
  setOptions: (opts: {modelSelection?: number; selfieMode?: boolean}) => void;
  onResults: (cb: (results: {segmentationMask?: CanvasImageSource; image?: CanvasImageSource}) => void) => void;
  send: (input: {image: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement}) => Promise<void>;
  close?: () => Promise<void>;
}

let modelInstance: MediaPipeSegmentationInstance | null = null;
let modelPromise: Promise<MediaPipeSegmentationInstance> | null = null;
let status: SegmentationStatus = 'idle';
let lastError: string | null = null;
let latestMaskCanvas: HTMLCanvasElement | null = null;
let pendingResolver: ((mask: HTMLCanvasElement | null) => void) | null = null;
let isSendingFrame = false;

export function getSegmentationStatus(): {status: SegmentationStatus; error: string | null} {
  return {status, error: lastError};
}

export function getLatestSegmentationMask(): HTMLCanvasElement | null {
  return latestMaskCanvas;
}

export function clearSegmentationMask(): void {
  latestMaskCanvas = null;
}

function captureMask(maskSource: CanvasImageSource | undefined): HTMLCanvasElement | null {
  if (!maskSource || typeof document === 'undefined') return null;
  const w =
    (maskSource as HTMLVideoElement).videoWidth ||
    (maskSource as HTMLImageElement).naturalWidth ||
    (maskSource as HTMLCanvasElement).width ||
    0;
  const h =
    (maskSource as HTMLVideoElement).videoHeight ||
    (maskSource as HTMLImageElement).naturalHeight ||
    (maskSource as HTMLCanvasElement).height ||
    0;
  if (w <= 0 || h <= 0) return null;

  if (!latestMaskCanvas) {
    latestMaskCanvas = document.createElement('canvas');
  }
  if (latestMaskCanvas.width !== w || latestMaskCanvas.height !== h) {
    latestMaskCanvas.width = w;
    latestMaskCanvas.height = h;
  }
  const mctx = latestMaskCanvas.getContext('2d');
  if (!mctx) return null;
  mctx.clearRect(0, 0, w, h);
  mctx.drawImage(maskSource, 0, 0, w, h);
  return latestMaskCanvas;
}

/**
 * Loads @mediapipe/selfie_segmentation lazily.
 * Fails loudly with exact Arabic message when offline or when model assets cannot be fetched.
 */
export async function ensureSegmentationModel(): Promise<MediaPipeSegmentationInstance> {
  if (modelInstance && status === 'ready') return modelInstance;
  if (modelPromise) return modelPromise;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    status = 'error';
    lastError = OFFLINE_AI_CUTOUT_ERROR;
    throw new Error(OFFLINE_AI_CUTOUT_ERROR);
  }

  status = 'loading';
  lastError = null;

  modelPromise = (async () => {
    try {
      const mod = await import('@mediapipe/selfie_segmentation');
      const SelfieSegmentationCtor =
        mod.SelfieSegmentation ||
        (mod as unknown as {default?: {SelfieSegmentation?: typeof mod.SelfieSegmentation}}).default
          ?.SelfieSegmentation ||
        (window as unknown as {SelfieSegmentation?: typeof mod.SelfieSegmentation}).SelfieSegmentation;

      if (!SelfieSegmentationCtor) {
        throw new Error('SelfieSegmentation constructor unavailable');
      }

      const instance = new SelfieSegmentationCtor({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      }) as MediaPipeSegmentationInstance;

      instance.setOptions({
        modelSelection: 1, // landscape / full-body sharper mask
        selfieMode: false,
      });

      instance.onResults((results) => {
        const mask = captureMask(results.segmentationMask);
        if (pendingResolver) {
          const resolve = pendingResolver;
          pendingResolver = null;
          resolve(mask);
        }
      });

      // Warm up with a tiny blank canvas to force real model download verification right now
      const warmup = document.createElement('canvas');
      warmup.width = 64;
      warmup.height = 64;
      const wctx = warmup.getContext('2d');
      if (wctx) {
        wctx.fillStyle = '#111111';
        wctx.fillRect(0, 0, 64, 64);
      }

      await Promise.race([
        instance.send({image: warmup}),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error('Model load timeout')), 15000),
        ),
      ]);

      modelInstance = instance;
      status = 'ready';
      lastError = null;
      return instance;
    } catch {
      modelPromise = null;
      modelInstance = null;
      status = 'error';
      lastError = OFFLINE_AI_CUTOUT_ERROR;
      throw new Error(OFFLINE_AI_CUTOUT_ERROR);
    }
  })();

  return modelPromise;
}

/**
 * Awaits a real segmentation mask for a specific frame (used during video export).
 */
export async function segmentFrameAsync(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
): Promise<HTMLCanvasElement> {
  const instance = await ensureSegmentationModel();
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (pendingResolver) pendingResolver = null;
      reject(new Error(OFFLINE_AI_CUTOUT_ERROR));
    }, 8000);

    pendingResolver = (mask) => {
      window.clearTimeout(timer);
      if (mask) {
        resolve(mask);
      } else {
        reject(new Error(OFFLINE_AI_CUTOUT_ERROR));
      }
    };

    instance.send({image: source}).catch(() => {
      window.clearTimeout(timer);
      pendingResolver = null;
      status = 'error';
      lastError = OFFLINE_AI_CUTOUT_ERROR;
      reject(new Error(OFFLINE_AI_CUTOUT_ERROR));
    });
  });
}

/**
 * Non-blocking preview segmentation: sends a frame only when the previous one finishes.
 */
export function requestPreviewSegmentation(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  onMaskReady?: () => void,
): void {
  if (isSendingFrame || status !== 'ready' || !modelInstance) return;
  isSendingFrame = true;
  pendingResolver = (mask) => {
    isSendingFrame = false;
    if (mask && onMaskReady) onMaskReady();
  };
  modelInstance.send({image: source}).catch(() => {
    isSendingFrame = false;
    pendingResolver = null;
  });
}

// Reusable scratch canvases for zero-GC compositing
let scratchFg: HTMLCanvasElement | null = null;
let scratchBg: HTMLCanvasElement | null = null;

function ensureScratch(w: number, h: number): {
  fg: HTMLCanvasElement;
  fgCtx: CanvasRenderingContext2D;
  bg: HTMLCanvasElement;
  bgCtx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!scratchFg) scratchFg = document.createElement('canvas');
  if (!scratchBg) scratchBg = document.createElement('canvas');
  if (scratchFg.width !== w || scratchFg.height !== h) {
    scratchFg.width = w;
    scratchFg.height = h;
  }
  if (scratchBg.width !== w || scratchBg.height !== h) {
    scratchBg.width = w;
    scratchBg.height = h;
  }
  const fgCtx = scratchFg.getContext('2d');
  const bgCtx = scratchBg.getContext('2d');
  if (!fgCtx || !bgCtx) return null;
  return {fg: scratchFg, fgCtx, bg: scratchBg, bgCtx};
}

/**
 * Composites a foreground render canvas with a real MediaPipe person segmentation mask.
 * Supports: 'transparent' | 'blur' | 'color'.
 * For 'transparent' in preview mode, draws a subtle checkerboard behind so alpha is clearly visible.
 */
export function compositeCutoutFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fgSource: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  mode: 'transparent' | 'blur' | 'color',
  bgColor = '#0A0A0A',
  drawTransparencyCheckerboard = false,
): void {
  const scratch = ensureScratch(w, h);
  if (!scratch) {
    ctx.drawImage(fgSource, 0, 0, w, h);
    return;
  }

  // Isolate the segmented person onto scratch.fg using destination-in mask alpha
  scratch.fgCtx.clearRect(0, 0, w, h);
  scratch.fgCtx.globalCompositeOperation = 'source-over';
  scratch.fgCtx.drawImage(fgSource, 0, 0, w, h);
  scratch.fgCtx.globalCompositeOperation = 'destination-in';
  scratch.fgCtx.drawImage(mask, 0, 0, w, h);
  scratch.fgCtx.globalCompositeOperation = 'source-over';

  if (mode === 'transparent') {
    ctx.clearRect(0, 0, w, h);
    if (drawTransparencyCheckerboard) {
      const tile = Math.max(12, Math.round(Math.min(w, h) / 28));
      for (let y = 0; y < h; y += tile) {
        for (let x = 0; x < w; x += tile) {
          ctx.fillStyle = ((x / tile + y / tile) & 1) === 0 ? '#1f1f24' : '#2d2d34';
          ctx.fillRect(x, y, tile, tile);
        }
      }
    }
    ctx.drawImage(scratch.fg, 0, 0, w, h);
    return;
  }

  if (mode === 'color') {
    ctx.fillStyle = bgColor || '#0A0A0A';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(scratch.fg, 0, 0, w, h);
    return;
  }

  // mode === 'blur': real blurred background + crisp segmented foreground person
  scratch.bgCtx.clearRect(0, 0, w, h);
  if ('filter' in scratch.bgCtx) {
    scratch.bgCtx.filter = `blur(${Math.max(10, Math.round(Math.min(w, h) * 0.025))}px) brightness(0.82)`;
  }
  scratch.bgCtx.drawImage(fgSource, 0, 0, w, h);
  if ('filter' in scratch.bgCtx) {
    scratch.bgCtx.filter = 'none';
  }
  ctx.drawImage(scratch.bg, 0, 0, w, h);
  ctx.drawImage(scratch.fg, 0, 0, w, h);
}
