export const STABILIZE_CROP_ZOOM = 1.1;

const GRID_W = 64;
const GRID_H = 36;
const MAX_SEARCH_CELLS = 6;

export interface StabilizationOffset {
  zoom: number;
  offsetX: number; // px in output canvas space
  offsetY: number; // px in output canvas space
}

/**
 * Pure 1D projection cross-correlation shift estimator.
 * Finds integer shift `dx` where `curr[i]` best aligns with `prev[i - dx]`.
 * Exported for deterministic unit testing in Node.
 */
export function estimate1DShift(
  prev: Float32Array,
  curr: Float32Array,
  maxSearch = MAX_SEARCH_CELLS,
): number {
  const n = Math.min(prev.length, curr.length);
  if (n < maxSearch * 2 + 4) return 0;

  let bestShift = 0;
  let bestError = Number.POSITIVE_INFINITY;

  for (let shift = -maxSearch; shift <= maxSearch; shift++) {
    let err = 0;
    let count = 0;
    const start = Math.max(0, maxSearch, maxSearch + shift);
    const end = Math.min(n - maxSearch, n - maxSearch + shift);
    for (let i = start; i < end; i++) {
      const diff = curr[i] - prev[i - shift];
      err += diff * diff;
      count++;
    }
    if (count > 0) {
      const mse = err / count;
      // Tiny bias toward 0 to avoid jittering on flat/static scenes
      const regularized = mse + Math.abs(shift) * 1e-4;
      if (regularized < bestError) {
        bestError = regularized;
        bestShift = shift;
      }
    }
  }

  return bestShift;
}

/**
 * Computes smoothed camera shake correction clamped strictly inside the 1.1x crop margin
 * so stabilization never introduces black edges.
 */
export function computeStabilizedOffset(
  accumDxNorm: number,
  accumDyNorm: number,
  smoothDxNorm: number,
  smoothDyNorm: number,
  outputW: number,
  outputH: number,
  zoom = STABILIZE_CROP_ZOOM,
  alpha = 0.14,
): {
  nextSmoothX: number;
  nextSmoothY: number;
  offsetX: number;
  offsetY: number;
} {
  const nextSmoothX = smoothDxNorm + (accumDxNorm - smoothDxNorm) * alpha;
  const nextSmoothY = smoothDyNorm + (accumDyNorm - smoothDyNorm) * alpha;

  // High-frequency shake is (current trajectory - smoothed trajectory)
  const correctionXNorm = nextSmoothX - accumDxNorm;
  const correctionYNorm = nextSmoothY - accumDyNorm;

  // Maximum safe shift allowed by crop zoom without exposing empty borders
  const maxShiftNorm = Math.max(0, (zoom - 1) / (2 * zoom) - 0.002);
  const clampedXNorm = Math.max(-maxShiftNorm, Math.min(maxShiftNorm, correctionXNorm));
  const clampedYNorm = Math.max(-maxShiftNorm, Math.min(maxShiftNorm, correctionYNorm));

  return {
    nextSmoothX,
    nextSmoothY,
    offsetX: clampedXNorm * outputW,
    offsetY: clampedYNorm * outputH,
  };
}

export interface MotionStabilizer {
  analyzeFrame: (
    source: CanvasImageSource | null | undefined,
    outputW: number,
    outputH: number,
    frameKey: string,
  ) => StabilizationOffset;
  reset: () => void;
}

function computeProjections(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): {projX: Float32Array; projY: Float32Array} {
  const projX = new Float32Array(w);
  const projY = new Float32Array(h);

  for (let y = 0; y < h; y++) {
    let rowSum = 0;
    const rowOff = y * w * 4;
    for (let x = 0; x < w; x++) {
      const i = rowOff + x * 4;
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      projX[x] += luma;
      rowSum += luma;
    }
    projY[y] = rowSum / w;
  }

  for (let x = 0; x < w; x++) {
    projX[x] /= h;
  }

  // Zero-mean normalize so global brightness changes do not affect matching
  let meanX = 0;
  for (let x = 0; x < w; x++) meanX += projX[x];
  meanX /= w;
  for (let x = 0; x < w; x++) projX[x] -= meanX;

  let meanY = 0;
  for (let y = 0; y < h; y++) meanY += projY[y];
  meanY /= h;
  for (let y = 0; y < h; y++) projY[y] -= meanY;

  return {projX, projY};
}

export function createMotionStabilizer(): MotionStabilizer {
  let offCanvas: HTMLCanvasElement | null = null;
  let offCtx: CanvasRenderingContext2D | null = null;
  let prevProjX: Float32Array | null = null;
  let prevProjY: Float32Array | null = null;
  let lastFrameKey = '';
  let accumX = 0;
  let accumY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let lastResult: StabilizationOffset = {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};

  const reset = () => {
    prevProjX = null;
    prevProjY = null;
    lastFrameKey = '';
    accumX = 0;
    accumY = 0;
    smoothX = 0;
    smoothY = 0;
    lastResult = {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};
  };

  const analyzeFrame = (
    source: CanvasImageSource | null | undefined,
    outputW: number,
    outputH: number,
    frameKey: string,
  ): StabilizationOffset => {
    if (!source || typeof document === 'undefined') {
      return {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};
    }

    // Avoid double-integrating when the same video timestamp is re-rendered
    if (frameKey === lastFrameKey) {
      return lastResult;
    }

    if (!offCanvas) {
      offCanvas = document.createElement('canvas');
      offCanvas.width = GRID_W;
      offCanvas.height = GRID_H;
      offCtx = offCanvas.getContext('2d', {willReadFrequently: true});
    }
    if (!offCtx) {
      return {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};
    }

    try {
      offCtx.clearRect(0, 0, GRID_W, GRID_H);
      offCtx.drawImage(source, 0, 0, GRID_W, GRID_H);
      const imageData = offCtx.getImageData(0, 0, GRID_W, GRID_H);
      const {projX, projY} = computeProjections(imageData.data, GRID_W, GRID_H);

      if (!prevProjX || !prevProjY) {
        prevProjX = projX;
        prevProjY = projY;
        lastFrameKey = frameKey;
        lastResult = {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};
        return lastResult;
      }

      const dxCells = estimate1DShift(prevProjX, projX, MAX_SEARCH_CELLS);
      const dyCells = estimate1DShift(prevProjY, projY, MAX_SEARCH_CELLS);
      prevProjX = projX;
      prevProjY = projY;
      lastFrameKey = frameKey;

      // Gently decay accumulated drift back toward 0 for long clips
      accumX = accumX * 0.94 + dxCells / GRID_W;
      accumY = accumY * 0.94 + dyCells / GRID_H;

      const step = computeStabilizedOffset(
        accumX,
        accumY,
        smoothX,
        smoothY,
        outputW,
        outputH,
        STABILIZE_CROP_ZOOM,
        0.14,
      );
      smoothX = step.nextSmoothX;
      smoothY = step.nextSmoothY;

      lastResult = {
        zoom: STABILIZE_CROP_ZOOM,
        offsetX: step.offsetX,
        offsetY: step.offsetY,
      };
      return lastResult;
    } catch {
      // Cross-origin tainted canvas: still apply gentle 1.1x framing without crashing
      return {zoom: STABILIZE_CROP_ZOOM, offsetX: 0, offsetY: 0};
    }
  };

  return {analyzeFrame, reset};
}
