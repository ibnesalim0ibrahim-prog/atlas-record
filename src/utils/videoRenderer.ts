import {FILTERS, getBackgroundById} from '../data/backgrounds';
import {getReciterById} from '../data/reciters';
import {getSurahByNumber} from '../data/surahs';
import type {
  LogoWatermark,
  MediaClip,
  PipOverlay,
  TextAnimationId,
  TimelineSegment,
  TransitionId,
  VideoAdjustments,
  VideoProject,
  VideoTransform,
} from '../types/atlas';
import {compositeCutoutFrame, isAiCutoutMode} from './backgroundRemoval';
import {findActiveClipAtTime} from './clips';
import {pickReversedFrame, type ReversedClipFrames} from './reverseFrameCache';
import {drawBackgroundMotif} from './sceneRenderer';
import {STABILIZE_CROP_ZOOM, type MotionStabilizer} from './videoStabilizer';

export interface RenderResources {
  bgImage?: HTMLImageElement | null;
  bgVideo?: HTMLVideoElement | null;
  logoImage?: HTMLImageElement | null;
  pipImage?: HTMLImageElement | null;
  extraImages?: Record<string, HTMLImageElement>;
  clipImages?: Record<string, HTMLImageElement>;
  clipVideos?: Record<string, HTMLVideoElement>;
  reversedFrames?: Record<string, ReversedClipFrames>;
  stabilizer?: MotionStabilizer | null;
  segmentationMask?: HTMLCanvasElement | null;
  cutoutPreviewCheckerboard?: boolean;
  showAppWatermark?: boolean;
}

// Reusable scratch canvas for real AI cutout compositing so we never allocate per frame
let cutoutFgCanvas: HTMLCanvasElement | null = null;

export function computePipBox(
  w: number,
  h: number,
  pip: PipOverlay,
  pipImage?: HTMLImageElement | null,
) {
  const pw = (pip.size / 100) * w;
  const aspect =
    pipImage && pipImage.naturalWidth > 0 && pipImage.naturalHeight > 0
      ? pipImage.naturalWidth / pipImage.naturalHeight
      : 1;
  const ph = pip.rounded ? pw : pw / aspect;
  const px = (pip.x / 100) * w - pw / 2;
  const py = (pip.y / 100) * h - ph / 2;
  const rad = pip.rounded ? pw / 2 : Math.max(8, w * 0.025);
  return {
    px,
    py,
    pw,
    ph,
    rad,
    xPct: (px / w) * 100,
    yPct: (py / h) * 100,
    wPct: (pw / w) * 100,
    hPct: (ph / h) * 100,
  };
}

export function computeLogoBox(
  w: number,
  h: number,
  logo: LogoWatermark,
  logoImage?: HTMLImageElement | null,
) {
  const scaleFactor = w / 540;
  const targetSize = logo.size * scaleFactor;
  const aspect =
    logoImage && logoImage.naturalWidth > 0 && logoImage.naturalHeight > 0
      ? logoImage.naturalWidth / logoImage.naturalHeight
      : 1;
  const lw = aspect >= 1 ? targetSize : targetSize * aspect;
  const lh = aspect >= 1 ? targetSize / aspect : targetSize;
  const margin = w * 0.055;

  let lx = margin;
  let ly = margin;
  if (logo.customX !== undefined && logo.customY !== undefined) {
    lx = Math.max(0, Math.min(w - lw, (logo.customX / 100) * w - lw / 2));
    ly = Math.max(0, Math.min(h - lh, (logo.customY / 100) * h - lh / 2));
  } else if (logo.position === 'top-right') {
    lx = w - lw - margin;
    ly = margin;
  } else if (logo.position === 'bottom-left') {
    lx = margin;
    ly = h - lh - margin;
  } else if (logo.position === 'bottom-right') {
    lx = w - lw - margin;
    ly = h - lh - margin;
  } else if (logo.position === 'center-bottom') {
    lx = (w - lw) / 2;
    ly = h - lh - margin * 1.1;
  }

  return {
    px: lx,
    py: ly,
    pw: lw,
    ph: lh,
    xPct: (lx / w) * 100,
    yPct: (ly / h) * 100,
    wPct: (lw / w) * 100,
    hPct: (lh / h) * 100,
  };
}

const DEFAULT_ADJUSTMENTS: VideoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  shadows: 30,
  sharpness: 0,
};

const DEFAULT_TRANSFORM: VideoTransform = {
  cropZoom: 1,
  cropX: 0,
  cropY: 0,
  rotation: 0,
  flipH: false,
  flipV: false,
};

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// Scene artwork rendering is delegated to ./sceneRenderer.ts (drawBackgroundMotif)

export function findActiveSegment(
  segments: TimelineSegment[],
  timeSec: number,
): TimelineSegment | null {
  if (!segments.length) return null;
  const found = segments.find((s) => timeSec >= s.startSec && timeSec < s.endSec);
  return found || segments[segments.length - 1];
}

function getTextAnimTransform(
  anim: TextAnimationId,
  segElapsed: number,
  animTime: number,
  scaleFactor: number,
): {alpha: number; offsetY: number; scale: number} {
  if (anim === 'fade') {
    return {alpha: Math.min(1, Math.max(0.15, segElapsed / 0.55)), offsetY: 0, scale: 1};
  }
  if (anim === 'slide-up') {
    const progress = Math.min(1, Math.max(0, segElapsed / 0.5));
    return {
      alpha: Math.min(1, progress + 0.2),
      offsetY: (1 - progress) * 28 * scaleFactor,
      scale: 1,
    };
  }
  if (anim === 'zoom') {
    const progress = Math.min(1, Math.max(0, segElapsed / 0.45));
    return {alpha: 1, offsetY: 0, scale: 0.84 + 0.16 * progress};
  }
  if (anim === 'float') {
    return {
      alpha: 1,
      offsetY: Math.sin(animTime * 2.2) * 5 * scaleFactor,
      scale: 1,
    };
  }
  return {alpha: 1, offsetY: 0, scale: 1};
}

export function renderProjectFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  project: VideoProject,
  currentTimeSec: number,
  resources: RenderResources,
) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  const bgAsset = getBackgroundById(project.backgroundId);
  const filter = FILTERS.find((f) => f.id === project.filterId) || FILTERS[0];
  const surah = getSurahByNumber(project.surahNumber);
  const reciter = getReciterById(project.reciterId);
  const adj = project.adjustments || DEFAULT_ADJUSTMENTS;
  const transform = project.transform || DEFAULT_TRANSFORM;

  const segment = findActiveSegment(project.segments, currentTimeSec);
  const segElapsed = segment ? Math.max(0, currentTimeSec - segment.startSec) : 1;
  const isReversed = project.reversed || Boolean(segment?.reversed);
  const isFrozen = Boolean(segment?.frozen);
  const totalEnd = project.segments[project.segments.length - 1]?.endSec || 12;

  // Compute ease-adjusted animation clock (supports Reverse, Freeze, Stabilize & Ease curves)
  const ease = project.easeCurve || 'linear';
  const normT = totalEnd > 0 ? Math.max(0, Math.min(1, currentTimeSec / totalEnd)) : 0;
  let easedSec = currentTimeSec;
  if (ease === 'ease-in') easedSec = normT * normT * totalEnd;
  else if (ease === 'ease-out') easedSec = (1 - (1 - normT) * (1 - normT)) * totalEnd;
  else if (ease === 'ease-in-out') {
    const f = normT < 0.5 ? 2 * normT * normT : 1 - Math.pow(-2 * normT + 2, 2) / 2;
    easedSec = f * totalEnd;
  }

  const animTime = isFrozen
    ? segment?.startSec || 0
    : isReversed
      ? Math.max(0, totalEnd - easedSec)
      : easedSec;

  const activeClipInfo = findActiveClipAtTime(project.clips, currentTimeSec);

  const drawMediaCover = (
    media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
    mw: number,
    mh: number,
    extraScale = 1,
  ) => {
    if (mw <= 0 || mh <= 0) return;
    const kenBurns =
      isFrozen || project.stabilize ? 1 : 1 + 0.045 * Math.sin(animTime * 0.25);
    const ratio = Math.max(w / mw, h / mh) * kenBurns * extraScale;
    const dw = mw * ratio;
    const dh = mh * ratio;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(media, dx, dy, dw, dh);
  };

  const drawSingleClip = (clip: MediaClip, extraScale = 1, overrideSourceTime?: number) => {
    if (clip.kind === 'video') {
      if (clip.reversed && resources.reversedFrames?.[clip.id]) {
        const revTime = overrideSourceTime ?? activeClipInfo?.sourceTimeSec ?? clip.trimEndSec;
        const revCanvas = pickReversedFrame(resources.reversedFrames[clip.id], revTime);
        if (revCanvas && revCanvas.width > 0 && revCanvas.height > 0) {
          drawMediaCover(revCanvas, revCanvas.width, revCanvas.height, extraScale);
          return true;
        }
      }
      const vid = resources.clipVideos?.[clip.id];
      if (vid && vid.readyState >= 2) {
        drawMediaCover(vid, vid.videoWidth || w, vid.videoHeight || h, extraScale);
        return true;
      }
      const thumbImg = resources.clipImages?.[clip.id];
      if (thumbImg && thumbImg.complete && thumbImg.naturalWidth > 0) {
        drawMediaCover(thumbImg, thumbImg.naturalWidth, thumbImg.naturalHeight, extraScale);
        return true;
      }
    } else {
      const img = resources.clipImages?.[clip.id];
      if (img && img.complete && img.naturalWidth > 0) {
        drawMediaCover(img, img.naturalWidth, img.naturalHeight, extraScale);
        return true;
      }
    }
    drawBackgroundMotif(ctx, w, h, bgAsset, animTime);
    return false;
  };

  const drawRawVisual = (extraScale = 1) => {
    if (activeClipInfo) {
      drawSingleClip(activeClipInfo.clip, extraScale);
      return;
    }

    if (
      project.customBackgroundKind === 'video' &&
      resources.bgVideo &&
      resources.bgVideo.readyState >= 2
    ) {
      drawMediaCover(
        resources.bgVideo,
        resources.bgVideo.videoWidth || w,
        resources.bgVideo.videoHeight || h,
        extraScale,
      );
    } else if (
      resources.bgImage &&
      resources.bgImage.complete &&
      resources.bgImage.naturalWidth > 0
    ) {
      drawMediaCover(
        resources.bgImage,
        resources.bgImage.naturalWidth,
        resources.bgImage.naturalHeight,
        extraScale,
      );
    } else {
      drawBackgroundMotif(ctx, w, h, bgAsset, animTime);
    }
  };

  // Build combined filter string (Filter preset + Color Adjust + Enhance + Blur Effect)
  const filterParts: string[] = [];
  if (filter.cssFilter !== 'none') filterParts.push(filter.cssFilter);
  const enhanceBrightness = project.enhance ? adj.brightness + 6 : adj.brightness;
  if (enhanceBrightness !== 100) filterParts.push(`brightness(${enhanceBrightness}%)`);
  const effectiveContrast = adj.contrast + adj.sharpness * 0.25 + (project.enhance ? 14 : 0);
  if (effectiveContrast !== 100) {
    filterParts.push(`contrast(${Math.round(effectiveContrast)}%)`);
  }
  const effectiveSat = adj.saturation + (project.enhance ? 16 : 0);
  if (effectiveSat !== 100) filterParts.push(`saturate(${effectiveSat}%)`);
  if (adj.warmth > 0) {
    filterParts.push(`sepia(${(adj.warmth / 100).toFixed(2)})`);
  } else if (adj.warmth < 0) {
    filterParts.push(`hue-rotate(${Math.round(adj.warmth * 0.45)}deg)`);
  }
  if (project.effectId === 'blur') {
    filterParts.push(`blur(${Math.max(4, Math.round(w * 0.012))}px)`);
  }
  const combinedFilter = filterParts.length > 0 ? filterParts.join(' ') : 'none';

  // 1. Canvas Background Mode (Photo / Blur / Color) & Instant Delete support
  const bgMode = project.backgroundHidden ? 'color' : project.canvasBgMode || 'photo';
  if (project.backgroundHidden) {
    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, w, h);
  } else if (bgMode === 'color') {
    ctx.fillStyle = project.canvasBgColor || '#0A0A0A';
    ctx.fillRect(0, 0, w, h);
  } else if (bgMode === 'blur') {
    ctx.save();
    if ('filter' in ctx) {
      ctx.filter = `blur(${Math.max(12, Math.round(w * 0.032))}px) brightness(0.65)`;
    }
    drawRawVisual(1.12);
    ctx.restore();
  }

  // 2. Foreground Visual with Crop, Rotate, Flip, Mask, Opacity, Cutout & Clip Transitions
  const clipTransition: TransitionId =
    activeClipInfo && activeClipInfo.prev
      ? activeClipInfo.clip.transitionIn || 'none'
      : segment?.transition || 'none';
  const transDur = activeClipInfo ? activeClipInfo.transitionDurationSec : 0.65;
  const activeElapsed = activeClipInfo ? activeClipInfo.localTimeSec : segElapsed;
  const hasPrevClipTransition = Boolean(
    activeClipInfo?.prev && clipTransition !== 'none' && transDur > 0 && activeElapsed < transDur,
  );
  const transition: TransitionId = clipTransition;
  const transProgress =
    transition !== 'none' && transDur > 0 && activeElapsed < transDur
      ? Math.max(0, Math.min(1, activeElapsed / transDur))
      : 1;

  ctx.save();
  if (typeof project.opacity === 'number' && project.opacity < 1) {
    ctx.globalAlpha = Math.max(0.08, Math.min(1, project.opacity));
  }
  if (combinedFilter !== 'none' && 'filter' in ctx) {
    ctx.filter = combinedFilter;
  }

  // Clip Masks (Masque)
  const maskId = project.maskId || 'none';
  if (maskId === 'circle') {
    const r = Math.min(w, h) * 0.43;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.clip();
  } else if (maskId === 'rounded') {
    const pad = Math.min(w, h) * 0.06;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.round(Math.min(w, h) * 0.12));
    ctx.clip();
  } else if (maskId === 'arch') {
    const pad = Math.min(w, h) * 0.07;
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    ctx.lineTo(pad, h * 0.34);
    ctx.quadraticCurveTo(w * 0.5, pad * 0.4, w - pad, h * 0.34);
    ctx.lineTo(w - pad, h - pad);
    ctx.closePath();
    ctx.clip();
  } else if (maskId === 'split') {
    ctx.beginPath();
    ctx.rect(0, h * 0.12, w, h * 0.76);
    ctx.clip();
  } else if (maskId === 'vignette') {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.46, h * 0.46, 0, 0, Math.PI * 2);
    ctx.clip();
  }

  // Cutout framing (Découper)
  if (project.cutoutMode === 'portrait-glow') {
    const pad = Math.min(w, h) * 0.09;
    ctx.beginPath();
    ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.round(w * 0.08));
    ctx.clip();
  } else if (project.cutoutMode === 'islamic-frame') {
    const pad = Math.min(w, h) * 0.08;
    ctx.beginPath();
    ctx.moveTo(pad, h - pad);
    ctx.lineTo(pad, h * 0.28);
    ctx.quadraticCurveTo(w * 0.5, pad * 0.45, w - pad, h * 0.28);
    ctx.lineTo(w - pad, h - pad);
    ctx.closePath();
    ctx.clip();
  }

  // Compute real motion stabilization offset + 1.1x crop zoom when enabled
  let stabZoom = 1;
  let stabOffsetX = 0;
  let stabOffsetY = 0;
  if (project.stabilize) {
    stabZoom = STABILIZE_CROP_ZOOM;
    if (resources.stabilizer) {
      let activeSource: CanvasImageSource | null = null;
      if (activeClipInfo?.clip.kind === 'video') {
        if (activeClipInfo.clip.reversed && resources.reversedFrames?.[activeClipInfo.clip.id]) {
          activeSource = pickReversedFrame(
            resources.reversedFrames[activeClipInfo.clip.id],
            activeClipInfo.sourceTimeSec,
          );
        } else {
          const vid = resources.clipVideos?.[activeClipInfo.clip.id];
          if (vid && vid.readyState >= 2) activeSource = vid;
        }
      } else if (
        project.customBackgroundKind === 'video' &&
        resources.bgVideo &&
        resources.bgVideo.readyState >= 2
      ) {
        activeSource = resources.bgVideo;
      }
      const stabKey = `${activeClipInfo?.clip.id || 'bg'}:${Math.round(currentTimeSec * 30)}`;
      const result = resources.stabilizer.analyzeFrame(activeSource, w, h, stabKey);
      stabZoom = result.zoom;
      stabOffsetX = result.offsetX;
      stabOffsetY = result.offsetY;
    }
  }

  const effectZoom =
    project.effectId === 'zoom' && !isFrozen
      ? 1 + 0.08 * Math.abs(Math.sin(animTime * 2.4))
      : 1;

  const panX = (transform.cropX / 100) * w * 0.45;
  const panY = (transform.cropY / 100) * h * 0.45;

  const applyFrameTransform = (extraX = 0, extraScale = 1, extraScaleX = 1) => {
    ctx.translate(w / 2 + panX + extraX + stabOffsetX, h / 2 + panY + stabOffsetY);
    if (transform.rotation !== 0) {
      ctx.rotate((transform.rotation * Math.PI) / 180);
    }
    ctx.scale(
      (transform.flipH ? -1 : 1) * transform.cropZoom * extraScale * extraScaleX * effectZoom * stabZoom,
      (transform.flipV ? -1 : 1) * transform.cropZoom * extraScale * effectZoom * stabZoom,
    );
    ctx.translate(-w / 2, -h / 2);
  };

  if (bgMode === 'blur' && !isAiCutoutMode(project.cutoutMode)) {
    const inset = Math.min(w, h) * 0.04;
    ctx.beginPath();
    ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, Math.round(w * 0.03));
    ctx.clip();
  }

  if (!project.backgroundHidden) {
    if (hasPrevClipTransition && activeClipInfo?.prev) {
      const prevClip = activeClipInfo.prev.clip;
      const curClip = activeClipInfo.clip;
      const baseAlpha = ctx.globalAlpha;

      if (transition === 'fade') {
        ctx.save();
        applyFrameTransform();
        drawSingleClip(prevClip, 1);
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = baseAlpha * transProgress;
        applyFrameTransform();
        drawSingleClip(curClip, 1);
        ctx.restore();
      } else if (transition === 'slide') {
        ctx.save();
        applyFrameTransform(-transProgress * w, 1, 1);
        drawSingleClip(prevClip, 1);
        ctx.restore();

        ctx.save();
        applyFrameTransform((1 - transProgress) * w, 1, 1);
        drawSingleClip(curClip, 1);
        ctx.restore();
      } else if (transition === 'zoom') {
        ctx.save();
        applyFrameTransform(0, 1 + transProgress * 0.35, 1);
        drawSingleClip(prevClip, 1);
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = baseAlpha * transProgress;
        applyFrameTransform(0, 1 + (1 - transProgress) * 0.28, 1);
        drawSingleClip(curClip, 1);
        ctx.restore();
      } else if (transition === 'glitch') {
        const showIncoming = transProgress > 0.45;
        const jitterX = Math.sin(transProgress * Math.PI * 10) * w * 0.045;
        ctx.save();
        applyFrameTransform(jitterX, 1, 1);
        drawSingleClip(showIncoming ? curClip : prevClip, 1);
        ctx.restore();

        // Cross-flash slice band from the opposite clip
        ctx.save();
        const bandY = h * (0.2 + 0.45 * Math.abs(Math.sin(transProgress * 18)));
        ctx.beginPath();
        ctx.rect(0, bandY, w, h * 0.14);
        ctx.clip();
        applyFrameTransform(-jitterX * 1.3, 1, 1);
        drawSingleClip(showIncoming ? prevClip : curClip, 1);
        ctx.restore();
      } else {
        // '3d' flip transition
        const incoming = transProgress >= 0.5;
        const flipScaleX = Math.max(0.08, Math.abs(Math.cos(transProgress * Math.PI)));
        ctx.save();
        applyFrameTransform(0, 1, flipScaleX);
        drawSingleClip(incoming ? curClip : prevClip, 1);
        ctx.restore();
      }
    } else {
      let transSlideX = 0;
      let transScale = 1;
      let transScaleX = 1;
      if (transProgress < 1 && !activeClipInfo) {
        if (transition === 'slide') {
          transSlideX = (1 - transProgress) * w * 0.35;
        } else if (transition === 'zoom') {
          transScale = 1 + (1 - transProgress) * 0.28;
        } else if (transition === '3d') {
          transScaleX = Math.max(0.15, Math.abs(Math.cos((1 - transProgress) * Math.PI * 0.48)));
        }
      }
      ctx.save();
      applyFrameTransform(transSlideX, transScale, transScaleX);
      if (isAiCutoutMode(project.cutoutMode) && resources.segmentationMask) {
        if (!cutoutFgCanvas) cutoutFgCanvas = document.createElement('canvas');
        if (cutoutFgCanvas.width !== w || cutoutFgCanvas.height !== h) {
          cutoutFgCanvas.width = w;
          cutoutFgCanvas.height = h;
        }
        const fgCtx = cutoutFgCanvas.getContext('2d');
        if (fgCtx) {
          fgCtx.clearRect(0, 0, w, h);
          fgCtx.save();
          if (combinedFilter !== 'none' && 'filter' in fgCtx) fgCtx.filter = combinedFilter;
          const drawFgCover = (
            media: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
            mw: number,
            mh: number,
          ) => {
            if (mw <= 0 || mh <= 0) return;
            const ratio = Math.max(w / mw, h / mh);
            const dw = mw * ratio;
            const dh = mh * ratio;
            fgCtx.drawImage(media, (w - dw) / 2, (h - dh) / 2, dw, dh);
          };
          if (activeClipInfo) {
            if (activeClipInfo.clip.kind === 'video') {
              const revFrame = activeClipInfo.clip.reversed
                ? pickReversedFrame(resources.reversedFrames?.[activeClipInfo.clip.id], activeClipInfo.sourceTimeSec)
                : null;
              const vid = resources.clipVideos?.[activeClipInfo.clip.id];
              const thumb = resources.clipImages?.[activeClipInfo.clip.id];
              if (revFrame) drawFgCover(revFrame, revFrame.width, revFrame.height);
              else if (vid && vid.readyState >= 2) drawFgCover(vid, vid.videoWidth || w, vid.videoHeight || h);
              else if (thumb && thumb.complete && thumb.naturalWidth > 0) drawFgCover(thumb, thumb.naturalWidth, thumb.naturalHeight);
            } else {
              const img = resources.clipImages?.[activeClipInfo.clip.id];
              if (img && img.complete && img.naturalWidth > 0) drawFgCover(img, img.naturalWidth, img.naturalHeight);
            }
          } else if (project.customBackgroundKind === 'video' && resources.bgVideo && resources.bgVideo.readyState >= 2) {
            drawFgCover(resources.bgVideo, resources.bgVideo.videoWidth || w, resources.bgVideo.videoHeight || h);
          } else if (resources.bgImage && resources.bgImage.complete && resources.bgImage.naturalWidth > 0) {
            drawFgCover(resources.bgImage, resources.bgImage.naturalWidth, resources.bgImage.naturalHeight);
          }
          fgCtx.restore();

          // Reset filter on main ctx because fgCanvas already has the color filter baked
          if ('filter' in ctx) ctx.filter = 'none';
          compositeCutoutFrame(
            ctx,
            w,
            h,
            cutoutFgCanvas,
            resources.segmentationMask,
            project.cutoutMode,
            project.cutoutBgColor || '#0A0A0A',
            Boolean(resources.cutoutPreviewCheckerboard),
          );
        } else {
          drawRawVisual(1);
        }
      } else {
        drawRawVisual(1);
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // Only draw decorative borders for legacy card/arch framing modes — NEVER fake AI cutout modes!
  if (project.cutoutMode === 'portrait-glow' || project.cutoutMode === 'islamic-frame') {
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 197, 90, 0.72)';
    ctx.lineWidth = Math.max(2, w * 0.005);
    const pad = Math.min(w, h) * (project.cutoutMode === 'portrait-glow' ? 0.09 : 0.08);
    if (project.cutoutMode === 'portrait-glow') {
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.round(w * 0.08));
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(pad, h - pad);
      ctx.lineTo(pad, h * 0.28);
      ctx.quadraticCurveTo(w * 0.5, pad * 0.45, w - pad, h * 0.28);
      ctx.lineTo(w - pad, h - pad);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Transition Fade overlay (single-background mode only; multi-clip does true cross-dissolve above)
  if (!hasPrevClipTransition && transition === 'fade' && transProgress < 1 && !activeClipInfo) {
    ctx.fillStyle = `rgba(3, 14, 10, ${(1 - transProgress).toFixed(2)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 3. Color Tint, Warmth/Shadows & Legibility Scrim
  ctx.fillStyle = filter.overlayTint;
  ctx.fillRect(0, 0, w, h);

  if (adj.warmth > 5) {
    ctx.fillStyle = `rgba(218, 155, 48, ${Math.min(0.25, adj.warmth / 220)})`;
    ctx.fillRect(0, 0, w, h);
  } else if (adj.warmth < -5) {
    ctx.fillStyle = `rgba(38, 128, 168, ${Math.min(0.22, Math.abs(adj.warmth) / 230)})`;
    ctx.fillRect(0, 0, w, h);
  }

  const shadowFactor = Math.min(0.9, filter.vignette + (adj.shadows / 100) * 0.45);
  const scrim = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.15,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.78,
  );
  scrim.addColorStop(0, 'rgba(3, 16, 11, 0.22)');
  scrim.addColorStop(1, `rgba(2, 12, 8, ${shadowFactor.toFixed(2)})`);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // 4. Video Effects Overlay (Glitch / VHS / Neon)
  const activeGlitch =
    project.effectId === 'glitch' || (transition === 'glitch' && transProgress < 1);
  if (activeGlitch) {
    const jitter = Math.sin(animTime * 24) * w * 0.02;
    ctx.fillStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.fillRect(jitter, h * 0.24, w, h * 0.035);
    ctx.fillStyle = 'rgba(255, 45, 140, 0.16)';
    ctx.fillRect(-jitter, h * 0.62, w, h * 0.04);
  } else if (project.effectId === 'vhs') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    const step = Math.max(3, Math.round(h / 110));
    for (let y = 0; y < h; y += step * 2) {
      ctx.fillRect(0, y, w, step);
    }
    ctx.fillStyle = 'rgba(180, 140, 70, 0.08)';
    ctx.fillRect(0, 0, w, h);
  } else if (project.effectId === 'neon') {
    ctx.save();
    const pad = Math.min(w, h) * 0.035;
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = Math.max(12, w * 0.03);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
    ctx.lineWidth = Math.max(2, w * 0.005);
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.restore();
  }

  // 5. Photo Over Video (PIP)
  if (
    project.pip &&
    project.pip.dataUrl &&
    resources.pipImage &&
    resources.pipImage.complete &&
    resources.pipImage.naturalWidth > 0
  ) {
    ctx.save();
    ctx.globalAlpha = project.pip.opacity;
    const {px, py, pw, ph, rad} = computePipBox(w, h, project.pip, resources.pipImage);

    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, rad);
    ctx.clip();
    ctx.drawImage(resources.pipImage, px, py, pw, ph);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = project.pip.opacity;
    ctx.strokeStyle = 'rgba(232, 197, 90, 0.85)';
    ctx.lineWidth = Math.max(1.5, w * 0.004);
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, rad);
    ctx.stroke();
    ctx.restore();
  }

  // 5b. Multiple Extra Photos Layer
  for (const photo of project.extraPhotos || []) {
    const img = photo.id ? resources.extraImages?.[photo.id] : undefined;
    if (!img || !img.complete || img.naturalWidth <= 0) continue;
    ctx.save();
    ctx.globalAlpha = photo.opacity;
    const {px, py, pw, ph, rad} = computePipBox(w, h, photo, img);
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, rad);
    ctx.clip();
    ctx.drawImage(img, px, py, pw, ph);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = photo.opacity;
    ctx.strokeStyle = 'rgba(232, 197, 90, 0.8)';
    ctx.lineWidth = Math.max(1.5, w * 0.0035);
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, rad);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Stickers & Emoji Layer
  for (const sticker of project.stickers) {
    ctx.save();
    ctx.globalAlpha = sticker.opacity;
    const sx = (sticker.x / 100) * w;
    const sy = (sticker.y / 100) * h;
    const baseUnit = Math.min(w, h) * 0.04 * sticker.scale;

    if (sticker.emoji) {
      ctx.font = `${Math.round(baseUnit * 1.45)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sticker.emoji, sx, sy);
    } else if (sticker.type === 'gold-frame' || sticker.type === 'mosque-arch') {
      const pad = Math.min(w, h) * 0.055;
      ctx.strokeStyle = 'rgba(232, 197, 90, 0.65)';
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      if (sticker.type === 'gold-frame') {
        ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
        ctx.strokeStyle = 'rgba(232, 197, 90, 0.28)';
        ctx.strokeRect(pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2);
      } else {
        ctx.beginPath();
        ctx.moveTo(pad, h - pad);
        ctx.lineTo(pad, h * 0.25);
        ctx.quadraticCurveTo(w * 0.5, pad * 0.6, w - pad, h * 0.25);
        ctx.lineTo(w - pad, h - pad);
        ctx.closePath();
        ctx.stroke();
      }
    } else if (sticker.type === 'bismillah') {
      ctx.fillStyle = '#DDD6FE';
      ctx.font = `600 ${Math.round(baseUnit * 1.05)}px "Amiri", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', sx, sy);
    } else if (sticker.type === 'surah-badge') {
      ctx.fillStyle = 'rgba(6, 35, 25, 0.72)';
      const badgeW = w * 0.56;
      const badgeH = baseUnit * 1.7;
      ctx.beginPath();
      ctx.roundRect(sx - badgeW / 2, sy - badgeH / 2, badgeW, badgeH, 999);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 197, 90, 0.55)';
      ctx.lineWidth = Math.max(1, w * 0.002);
      ctx.stroke();
      ctx.fillStyle = '#DDD6FE';
      ctx.font = `600 ${Math.round(baseUnit * 0.62)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${surah.nameTranslit} · ${surah.nameArabic}`, sx, sy);
    } else if (sticker.type === 'crescent') {
      ctx.fillStyle = '#DDD6FE';
      ctx.beginPath();
      ctx.arc(sx, sy, baseUnit * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0A0A0A';
      ctx.beginPath();
      ctx.arc(
        sx - baseUnit * 0.28,
        sy - baseUnit * 0.1,
        baseUnit * 0.68,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    } else if (sticker.type === 'lantern') {
      ctx.strokeStyle = '#DDD6FE';
      ctx.fillStyle = 'rgba(232, 197, 90, 0.28)';
      ctx.lineWidth = Math.max(1.5, w * 0.0025);
      ctx.beginPath();
      ctx.moveTo(sx, sy - baseUnit);
      ctx.lineTo(sx, sy - baseUnit * 0.5);
      ctx.moveTo(sx - baseUnit * 0.4, sy - baseUnit * 0.5);
      ctx.lineTo(sx + baseUnit * 0.4, sy - baseUnit * 0.5);
      ctx.lineTo(sx + baseUnit * 0.55, sy + baseUnit * 0.25);
      ctx.lineTo(sx, sy + baseUnit * 0.75);
      ctx.lineTo(sx - baseUnit * 0.55, sy + baseUnit * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sticker.type === 'reciter-tag') {
      ctx.fillStyle = 'rgba(248, 250, 249, 0.86)';
      ctx.font = `500 ${Math.round(baseUnit * 0.54)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(reciter.name, sx, sy);
    } else if (sticker.type === 'atlas-seal') {
      ctx.fillStyle = 'rgba(232, 197, 90, 0.85)';
      ctx.font = `600 ${Math.round(baseUnit * 0.48)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ATLAS RECORD', sx, sy);
    }
    ctx.restore();
  }

  // 7. Active Ayah Arabic Calligraphy & Translation Subtitle
  const scaleFactor = w / 540;
  if (segment) {
    const textAnim = getTextAnimTransform(
      project.textStyle.animation || 'fade',
      segElapsed,
      animTime,
      scaleFactor,
    );
    const centerY = (project.textStyle.verticalPosition / 100) * h + textAnim.offsetY;
    const textMaxW = w * 0.84;

    ctx.save();
    ctx.globalAlpha = textAnim.alpha;
    ctx.translate(w / 2, centerY);
    ctx.scale(textAnim.scale, textAnim.scale);
    ctx.translate(-w / 2, -centerY);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const arabicPx = Math.round(project.textStyle.arabicSize * scaleFactor);
    const fontFamily = project.textStyle.arabicFont || 'Amiri';
    ctx.font = `700 ${arabicPx}px "${fontFamily}", "Amiri", "Traditional Arabic", serif`;
    ctx.fillStyle = project.textStyle.color;

    if (project.textStyle.glow) {
      ctx.shadowColor = 'rgba(212, 175, 55, 0.45)';
      ctx.shadowBlur = 18 * scaleFactor;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
      ctx.shadowBlur = 10 * scaleFactor;
    }

    const isQuranMode = (project.mode || 'quran') === 'quran';
    const ayahSuffix =
      isQuranMode && project.textStyle.showAyahNumber
        ? ` ﴿${segment.ayahNumber}﴾`
        : '';
    const primaryText = segment.arabic?.trim() || '';
    const arabicLines = primaryText
      ? wrapTextLines(ctx, `${primaryText}${ayahSuffix}`, textMaxW)
      : [];
    const lineHeight = arabicPx * 1.55;
    const blockHeight = arabicLines.length * lineHeight;
    let cursorY = centerY - blockHeight / 2 + lineHeight / 2;

    for (const line of arabicLines) {
      if ((project.textStyle.outlineWidth || 0) > 0) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = project.textStyle.outlineWidth * scaleFactor;
        ctx.strokeStyle = project.textStyle.outlineColor || '#0A0A0A';
        ctx.strokeText(line, w / 2, cursorY);
      }
      ctx.fillText(line, w / 2, cursorY);
      cursorY += lineHeight;
    }

    if (project.textStyle.showTranslation && segment.translation) {
      const transPx = Math.round(project.textStyle.translationSize * scaleFactor);
      ctx.font = `500 ${transPx}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(248, 250, 249, 0.92)';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 8 * scaleFactor;

      const transLines = wrapTextLines(ctx, segment.translation, textMaxW * 0.95);
      let transY = cursorY + transPx * 0.85;
      for (const line of transLines.slice(0, 4)) {
        if ((project.textStyle.outlineWidth || 0) > 0) {
          ctx.lineWidth = Math.max(1, project.textStyle.outlineWidth * 0.6 * scaleFactor);
          ctx.strokeStyle = project.textStyle.outlineColor || '#0A0A0A';
          ctx.strokeText(line, w / 2, transY);
        }
        ctx.fillText(line, w / 2, transY);
        transY += transPx * 1.42;
      }
    }

    if (project.customTextBanner && project.customTextBanner.trim()) {
      const bannerPx = Math.round(14 * scaleFactor);
      ctx.font = `600 ${bannerPx}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#DDD6FE';
      ctx.fillText(project.customTextBanner.trim(), w / 2, h * 0.86);
    }

    ctx.restore();
  }

  // 8. Multiple Custom Text Layers
  for (const layer of project.customTexts || []) {
    if (!layer.text.trim()) continue;
    const anim = getTextAnimTransform(layer.animation, segElapsed, animTime, scaleFactor);
    const lx = (layer.x / 100) * w;
    const ly = (layer.y / 100) * h + anim.offsetY;
    const px = Math.round(layer.size * scaleFactor);

    ctx.save();
    ctx.globalAlpha = anim.alpha;
    ctx.translate(lx, ly);
    ctx.scale(anim.scale, anim.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${px}px "${layer.font}", "Plus Jakarta Sans", serif`;

    if (layer.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 10 * scaleFactor;
    }
    if (layer.outlineWidth > 0) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = layer.outlineWidth * scaleFactor;
      ctx.strokeStyle = layer.outlineColor;
      ctx.strokeText(layer.text, 0, 0);
    }
    ctx.fillStyle = layer.color;
    ctx.fillText(layer.text, 0, 0);
    ctx.restore();
  }

  // 9. Channel Logo Watermark
  if (
    project.logo.dataUrl &&
    resources.logoImage &&
    resources.logoImage.complete &&
    resources.logoImage.naturalWidth > 0
  ) {
    ctx.save();
    ctx.globalAlpha = project.logo.opacity;
    const {px: lx, py: ly, pw: lw, ph: lh} = computeLogoBox(
      w,
      h,
      project.logo,
      resources.logoImage,
    );
    ctx.drawImage(resources.logoImage, lx, ly, lw, lh);
    ctx.restore();
  }

  // 10. Free-Tier Corner Watermark (Removed automatically for PRO users)
  if (resources.showAppWatermark) {
    ctx.save();
    const wmPx = Math.max(12, Math.round(13 * (w / 540)));
    ctx.font = `700 ${wmPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillText('Atlas Record', w - w * 0.04 + 1, h - h * 0.03 + 1);
    ctx.fillStyle = 'rgba(243, 217, 126, 0.78)';
    ctx.fillText('Atlas Record', w - w * 0.04, h - h * 0.03);
    ctx.restore();
  }

  ctx.restore();
}
