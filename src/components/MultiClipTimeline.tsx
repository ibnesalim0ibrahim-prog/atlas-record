import React, {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Film,
  GripVertical,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Scissors,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import type {LanguageCode, MediaClip, TransitionId} from '../types/atlas';
import {
  getClipOutputDuration,
  getClipTimelineRanges,
  MIN_CLIP_DURATION_SEC,
} from '../utils/clips';

interface MultiClipTimelineProps {
  appLanguage: LanguageCode;
  clips: MediaClip[];
  selectedClipId: string | null;
  currentTime: number;
  onSelectClip: (clipId: string) => void;
  onSeekTo: (timeSec: number) => void;
  onReorder: (fromIdx: number, toIdx: number) => void;
  onUpdateClip: (clipId: string, patch: Partial<MediaClip>) => void;
  onApplyTransitionAll: (transition: TransitionId) => void;
  onDuplicateClip: (clipId: string) => void;
  onSplitClip?: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onAddMediaClick: () => void;
}

const TRANSITION_OPTIONS: Array<{id: TransitionId; label: string; labelAr: string}> = [
  {id: 'fade', label: 'Fade', labelAr: 'تلاشي'},
  {id: 'slide', label: 'Slide', labelAr: 'انزلاق'},
  {id: 'zoom', label: 'Zoom', labelAr: 'تكبير'},
  {id: 'glitch', label: 'Glitch', labelAr: 'جلتش'},
  {id: 'none', label: 'None', labelAr: 'بدون'},
];

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export const MultiClipTimeline: React.FC<MultiClipTimelineProps> = ({
  appLanguage,
  clips,
  selectedClipId,
  currentTime,
  onSelectClip,
  onSeekTo,
  onReorder,
  onUpdateClip,
  onApplyTransitionAll,
  onDuplicateClip,
  onSplitClip,
  onDeleteClip,
  onAddMediaClick,
}) => {
  const isAr = appLanguage === 'ar' || appLanguage === 'ur';
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [transitionPickerClipId, setTransitionPickerClipId] = useState<string | null>(null);
  const [longPressClipId, setLongPressClipId] = useState<string | null>(null);
  const [timelineZoom, setTimelineZoom] = useState<number>(1);
  const [showTrimFocus, setShowTrimFocus] = useState<boolean>(false);

  const longPressTimerRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{x: number; y: number} | null>(null);
  const pinchStartRef = useRef<{dist: number; zoom: number} | null>(null);
  const touchDragIdxRef = useRef<number | null>(null);
  const scrollRowRef = useRef<HTMLDivElement | null>(null);

  const closeMenu = () => setLongPressClipId(null);
  const menuSwipe = useSwipeSheet(closeMenu);

  const ranges = getClipTimelineRanges(clips);
  const activeClip =
    clips.find((c) => c.id === selectedClipId) ||
    ranges.find((r) => currentTime >= r.startSec && currentTime < r.endSec)?.clip ||
    clips[0] ||
    null;
  const activeIdx = activeClip ? clips.findIndex((c) => c.id === activeClip.id) : -1;
  const transitionTargetClip = transitionPickerClipId
    ? clips.find((c) => c.id === transitionPickerClipId) || null
    : null;
  const longPressClip = longPressClipId
    ? clips.find((c) => c.id === longPressClipId) || null
    : null;

  const formatSec = (s: number) => `${Math.max(0, s).toFixed(1)}s`;

  const labelAddBtn = isAr ? 'إضافة فيديو / صورة' : 'Add Video / Photo';
  const labelTransitionTitle = isAr ? 'الانتقال بين المقطعين' : 'Transition';
  const labelApplyAll = isAr ? 'تطبيق على الكل' : 'Apply to all';
  const labelDuration = isAr ? 'المدة' : 'Duration';
  const labelStart = isAr ? 'البداية' : 'Start';
  const labelEnd = isAr ? 'النهاية' : 'End';
  const labelSpeed = isAr ? 'السرعة' : 'Speed';
  const labelVol = isAr ? 'الصوت' : 'Vol';

  const getTransitionShort = (t: TransitionId) => {
    const found = TRANSITION_OPTIONS.find((x) => x.id === t);
    if (!found) return isAr ? 'بدون' : 'None';
    return isAr ? found.labelAr : found.label;
  };

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleRowTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      clearLongPress();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = {
        dist: Math.max(10, Math.hypot(dx, dy)),
        zoom: timelineZoom,
      };
    }
  };

  const handleRowTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = Math.max(
        0.6,
        Math.min(3, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)),
      );
      setTimelineZoom(Number(nextZoom.toFixed(2)));
      return;
    }

    // Finger drag-and-drop reorder when dragging from grip handle
    if (touchDragIdxRef.current !== null && e.touches.length === 1 && scrollRowRef.current) {
      const x = e.touches[0].clientX;
      const nodes = scrollRowRef.current.querySelectorAll<HTMLElement>('[data-clip-idx]');
      nodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        if (x >= rect.left && x <= rect.right) {
          const idx = Number(node.dataset.clipIdx);
          if (Number.isFinite(idx) && idx !== dragOverIdx) {
            setDragOverIdx(idx);
          }
        }
      });
    }
  };

  const handleRowTouchEnd = () => {
    pinchStartRef.current = null;
    if (touchDragIdxRef.current !== null) {
      const from = touchDragIdxRef.current;
      if (dragOverIdx !== null && dragOverIdx !== from) {
        onReorder(from, dragOverIdx);
      }
      touchDragIdxRef.current = null;
      setDragIdx(null);
      setDragOverIdx(null);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="space-y-2 relative"
    >
      {/* Zoom hint & reset pill (shows only when pinched or with multiple clips) */}
      {(Math.abs(timelineZoom - 1) > 0.08 || clips.length >= 3) && (
        <div className="flex items-center justify-between text-xs text-white/65 px-0.5">
          <span className="flex items-center gap-1">
            <ZoomIn className="w-3.5 h-3.5 text-[#FFC400]" />
            <span>
              {isAr
                ? 'اضغط مطولاً على مقطع للخيارات · قرّب/باعد بإصبعين للتكبير'
                : 'Long-press clip for menu · Pinch to zoom'}
            </span>
          </span>
          {Math.abs(timelineZoom - 1) > 0.08 && (
            <button
              type="button"
              onClick={() => setTimelineZoom(1)}
              className="px-2 py-0.5 rounded-lg bg-[#2E2A12] text-[#FFC400] font-mono font-bold cursor-pointer"
            >
              {timelineZoom.toFixed(1)}x
            </button>
          )}
        </div>
      )}

      {/* Transition Picker Popover */}
      {transitionTargetClip && (
        <div className="rounded-2xl bg-[#1A1A1A] border border-[#FFC400]/65 p-3 shadow-2xl space-y-2.5 z-40">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#FFC400] flex items-center gap-1.5">
              <Shuffle className="w-4 h-4" />
              <span>{labelTransitionTitle}</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onApplyTransitionAll(transitionTargetClip.transitionIn);
                  setTransitionPickerClipId(null);
                }}
                className="min-h-[36px] px-2.5 rounded-lg bg-[#2E2A12] border border-[#FFC400]/45 text-xs font-bold text-[#FFC400] cursor-pointer"
              >
                {labelApplyAll}
              </button>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTransitionPickerClipId(null)}
                className="min-w-[36px] min-h-[36px] rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {TRANSITION_OPTIONS.map((opt) => {
              const selected = transitionTargetClip.transitionIn === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onUpdateClip(transitionTargetClip.id, {transitionIn: opt.id});
                    setTransitionPickerClipId(null);
                  }}
                  className={`min-h-[48px] px-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#FFC400] border-[#FFC400] text-[#000000]'
                      : 'bg-[#000000] hover:bg-[#2E2A12] border-[#333333] text-white/85'
                  }`}
                >
                  {isAr ? opt.labelAr : opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Multi-Clip Scrollable Row: Swipe to scroll, Pinch to zoom, Touch-drag reorder, Long-press menu + centered white Playhead */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-0 bottom-2 w-[2px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)] rounded-full z-20"
        />
        <div
          ref={scrollRowRef}
          onTouchStart={handleRowTouchStart}
          onTouchMove={handleRowTouchMove}
          onTouchEnd={handleRowTouchEnd}
          onTouchCancel={handleRowTouchEnd}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x pb-2 pt-0.5 px-0.5"
        >
        {ranges.map((item, idx) => {
          const {clip, startSec, durationSec} = item;
          const isSelected = activeClip?.id === clip.id;
          const isDraggingOver = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;
          const clipCountLabel =
            clip.kind === 'video'
              ? `${isAr ? 'فيديو' : 'V'}${idx + 1}`
              : `${isAr ? 'صورة' : 'P'}${idx + 1}`;
          const clipWidthPx = Math.max(
            78,
            Math.min(280, Math.round(durationSec * 22 * timelineZoom)),
          );

          return (
            <React.Fragment key={clip.id}>
              {idx > 0 && (
                <button
                  type="button"
                  title={`${labelTransitionTitle}: ${getTransitionShort(clip.transitionIn)}`}
                  aria-label={`${labelTransitionTitle}: ${getTransitionShort(clip.transitionIn)}`}
                  onClick={() =>
                    setTransitionPickerClipId((cur) => (cur === clip.id ? null : clip.id))
                  }
                  className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-all cursor-pointer z-10 ${
                    transitionPickerClipId === clip.id
                      ? 'bg-[#FFC400] border-white text-[#000000] scale-110 shadow-lg shadow-[#FFC400]/40'
                      : clip.transitionIn !== 'none'
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] hover:scale-105'
                        : 'bg-[#1A1A1A] border-white/25 text-white/60 hover:text-white hover:border-[#FFC400]/60'
                  }`}
                >
                  <Shuffle className="w-4 h-4" />
                </button>
              )}

              {/* Clip Card: Desktop drag + Mobile long-press menu + Touch grip reorder */}
              <div
                data-clip-idx={idx}
                draggable
                onDragStart={(e) => {
                  setDragIdx(idx);
                  e.dataTransfer.effectAllowed = 'move';
                  try {
                    e.dataTransfer.setData('text/plain', String(idx));
                  } catch {
                    // ignore
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverIdx !== idx) setDragOverIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverIdx === idx) setDragOverIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromRaw = e.dataTransfer.getData('text/plain');
                  const fromIdx =
                    dragIdx !== null ? dragIdx : Number.isFinite(Number(fromRaw)) ? Number(fromRaw) : -1;
                  if (fromIdx >= 0 && fromIdx !== idx) {
                    onReorder(fromIdx, idx);
                  }
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                onDragEnd={() => {
                  setDragIdx(null);
                  setDragOverIdx(null);
                }}
                onTouchStart={(e) => {
                  if (e.touches.length !== 1) return;
                  touchStartPosRef.current = {
                    x: e.touches[0].clientX,
                    y: e.touches[0].clientY,
                  };
                  clearLongPress();
                  longPressTimerRef.current = window.setTimeout(() => {
                    onSelectClip(clip.id);
                    setLongPressClipId(clip.id);
                  }, 450);
                }}
                onTouchMove={(e) => {
                  if (!touchStartPosRef.current || e.touches.length !== 1) {
                    clearLongPress();
                    return;
                  }
                  const dx = Math.abs(e.touches[0].clientX - touchStartPosRef.current.x);
                  const dy = Math.abs(e.touches[0].clientY - touchStartPosRef.current.y);
                  if (dx > 10 || dy > 10) {
                    clearLongPress();
                  }
                }}
                onTouchEnd={() => {
                  clearLongPress();
                  touchStartPosRef.current = null;
                }}
                onTouchCancel={() => {
                  clearLongPress();
                  touchStartPosRef.current = null;
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  onSelectClip(clip.id);
                  setLongPressClipId(clip.id);
                }}
                onClick={() => {
                  onSelectClip(clip.id);
                  onSeekTo(startSec);
                }}
                style={{
                  width: `${clipWidthPx}px`,
                  contentVisibility: 'auto',
                  containIntrinsicSize: '88px 64px',
                }}
                className={`relative h-14 rounded-lg overflow-hidden shrink-0 border-2 cursor-grab active:cursor-grabbing select-none transition-all ${
                  isSelected
                    ? 'border-white shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                    : isDraggingOver
                      ? 'border-[#22C55E] scale-[1.04]'
                      : 'border-white/25 hover:border-white/50'
                }`}
              >
                {clip.thumbnailUrl || clip.kind === 'photo' ? (
                  <img
                    src={clip.thumbnailUrl || clip.url}
                    alt={clip.name}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#FFC400]/15 to-[#1A1A1A] flex items-center justify-center">
                    <Film className="w-5 h-5 text-[#FFC400]/70" />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/45 pointer-events-none" />

                {/* Top badges: type/index + dedicated touch-drag grip */}
                <div className="absolute top-1 inset-x-1 flex items-center justify-between gap-1">
                  <span className="px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-bold text-white flex items-center gap-0.5 leading-none pointer-events-none">
                    {clip.kind === 'video' ? (
                      <Film className="w-3 h-3 text-[#FFC400]" />
                    ) : (
                      <ImageIcon className="w-3 h-3 text-[#FFC400]" />
                    )}
                    <span>{clipCountLabel}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={isAr ? 'اسحب لترتيب المقطع' : 'Drag to reorder'}
                    onClick={(e) => e.stopPropagation()}
                    onTouchStart={(e) => {
                      e.stopPropagation();
                      clearLongPress();
                      touchDragIdxRef.current = idx;
                      setDragIdx(idx);
                    }}
                    className="w-6 h-6 rounded bg-black/65 flex items-center justify-center text-white/85 touch-none"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Bottom duration + reverse/muted badges */}
                <div className="absolute bottom-1 inset-x-1 flex items-center justify-between gap-1 pointer-events-none">
                  <span className="text-[10px] font-mono font-extrabold text-[#FFC400] bg-black/70 px-1.5 rounded leading-tight">
                    {formatSec(durationSec)}
                  </span>
                  <div className="flex items-center gap-1">
                    {clip.reversed && (
                      <RotateCcw className="w-3 h-3 text-[#FFC400]" />
                    )}
                    {clip.kind === 'video' && (clip.volume ?? 1) <= 0.01 && (
                      <VolumeX className="w-3 h-3 text-red-300" />
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}

        {/* Add Video / Photo Button on Timeline */}
        <button
          type="button"
          onClick={onAddMediaClick}
          className="h-16 min-w-[108px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#2F2150] border border-dashed border-[#FFC400]/70 text-[#FFC400] text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer active:scale-95 transition-all ms-1"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{labelAddBtn}</span>
        </button>
        </div>
      </div>

      {/* Selected Clip Controls Bar */}
      {activeClip && (
        <div
          className={`rounded-2xl bg-[#16161A] border px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
            showTrimFocus ? 'border-[#FFC400]' : 'border-[#333333]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {/* Reorder Buttons */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={activeIdx <= 0}
                onClick={() => onReorder(activeIdx, activeIdx - 1)}
                aria-label="Move clip earlier"
                className="w-9 h-9 rounded-xl bg-[#222222] disabled:opacity-35 text-white flex items-center justify-center cursor-pointer"
              >
                {isAr ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
              </button>
              <button
                type="button"
                disabled={activeIdx >= clips.length - 1}
                onClick={() => onReorder(activeIdx, activeIdx + 1)}
                aria-label="Move clip later"
                className="w-9 h-9 rounded-xl bg-[#222222] disabled:opacity-35 text-white flex items-center justify-center cursor-pointer"
              >
                {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            </div>

            {activeClip.kind === 'photo' ? (
              <div className="flex items-center gap-1.5 bg-[#000000] border border-[#333333] rounded-xl px-2 py-1">
                <span className="text-xs text-white/75 font-bold">{labelDuration}</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextDur = Math.max(
                      MIN_CLIP_DURATION_SEC,
                      Number((activeClip.trimEndSec - 0.5).toFixed(1)),
                    );
                    onUpdateClip(activeClip.id, {
                      naturalDurationSec: nextDur,
                      trimStartSec: 0,
                      trimEndSec: nextDur,
                    });
                  }}
                  className="w-8 h-8 rounded-lg bg-white/10 text-white font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono text-[#FFC400] w-10 text-center font-bold">
                  {formatSec(getClipOutputDuration(activeClip))}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextDur = Math.min(60, Number((activeClip.trimEndSec + 0.5).toFixed(1)));
                    onUpdateClip(activeClip.id, {
                      naturalDurationSec: nextDur,
                      trimStartSec: 0,
                      trimEndSec: nextDur,
                    });
                  }}
                  className="w-8 h-8 rounded-lg bg-white/10 text-white font-bold cursor-pointer"
                >
                  +
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5 bg-[#000000] border border-[#333333] rounded-xl px-2 py-1">
                  <span className="text-xs text-white/70">{labelStart}</span>
                  <input
                    type="number"
                    min={0}
                    max={Math.max(0, activeClip.trimEndSec - MIN_CLIP_DURATION_SEC)}
                    step={0.1}
                    value={Number(activeClip.trimStartSec.toFixed(1))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      const clamped = Math.max(
                        0,
                        Math.min(activeClip.trimEndSec - MIN_CLIP_DURATION_SEC, val),
                      );
                      onUpdateClip(activeClip.id, {trimStartSec: Number(clamped.toFixed(1))});
                    }}
                    className="w-12 bg-transparent text-center font-mono text-[#FFC400] font-bold outline-none"
                  />
                  <span className="text-xs text-white/70">{labelEnd}</span>
                  <input
                    type="number"
                    min={activeClip.trimStartSec + MIN_CLIP_DURATION_SEC}
                    max={activeClip.naturalDurationSec}
                    step={0.1}
                    value={Number(activeClip.trimEndSec.toFixed(1))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      const clamped = Math.max(
                        activeClip.trimStartSec + MIN_CLIP_DURATION_SEC,
                        Math.min(activeClip.naturalDurationSec, val),
                      );
                      onUpdateClip(activeClip.id, {trimEndSec: Number(clamped.toFixed(1))});
                    }}
                    className="w-12 bg-transparent text-center font-mono text-[#FFC400] font-bold outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 bg-[#000000] border border-[#333333] rounded-xl px-2.5 py-1">
                  <button
                    type="button"
                    aria-label={labelVol}
                    onClick={() =>
                      onUpdateClip(activeClip.id, {
                        volume: (activeClip.volume ?? 1) > 0.05 ? 0 : 1,
                      })
                    }
                    className="text-[#FFC400] min-w-[28px] min-h-[28px] flex items-center justify-center cursor-pointer"
                  >
                    {(activeClip.volume ?? 1) > 0.05 ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-red-300" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((activeClip.volume ?? 1) * 100)}
                    onChange={(e) =>
                      onUpdateClip(activeClip.id, {volume: Number(e.target.value) / 100})
                    }
                    className="w-20 accent-[#FFC400]"
                  />
                </div>
              </>
            )}

            {/* Per-clip Speed Pills */}
            <div className="flex items-center gap-0.5 bg-[#000000] border border-[#333333] rounded-xl p-0.5">
              <span className="text-[11px] text-white/60 px-1.5">{labelSpeed}</span>
              {SPEED_OPTIONS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onUpdateClip(activeClip.id, {speed: sp})}
                  className={`min-h-[34px] px-2 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                    Math.abs((activeClip.speed || 1) - sp) < 0.05
                      ? 'bg-[#FFC400] text-[#000000]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>

            {/* Per-clip Real Reverse Video Toggle */}
            {activeClip.kind === 'video' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateClip(activeClip.id, {reversed: !activeClip.reversed})
                }
                className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  activeClip.reversed
                    ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                    : 'bg-[#000000] border-[#333333] text-white/85 hover:text-white'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'عكس الفيديو' : 'Reverse'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onDuplicateClip(activeClip.id)}
              aria-label="Duplicate clip"
              className="w-10 h-10 rounded-xl bg-[#222222] hover:bg-[#343440] text-white flex items-center justify-center cursor-pointer"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteClip(activeClip.id)}
              aria-label="Delete clip"
              className="w-10 h-10 rounded-xl bg-red-950/70 hover:bg-red-900/80 border border-red-400/25 text-red-200 flex items-center justify-center cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Long-Press Bottom Sheet Menu (Trim / Split / Duplicate / Delete) */}
      {longPressClip && (
        <div
          onClick={closeMenu}
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-end justify-center p-0 sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={menuSwipe.sheetStyle}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#1A1A1E] border border-[#FFC400]/45 p-5 pb-safe space-y-3 shadow-2xl"
          >
            <div
              {...menuSwipe.handleProps}
              className="sm:hidden pt-1 pb-2 flex justify-center touch-none cursor-grab"
            >
              <div className="w-12 h-1.5 rounded-full bg-white/30" />
            </div>

            <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#333333]">
              <p className="text-base font-extrabold text-white truncate">
                {longPressClip.name}
              </p>
              <button
                type="button"
                onClick={closeMenu}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] rounded-xl text-white/70 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onSelectClip(longPressClip.id);
                  setShowTrimFocus(true);
                  closeMenu();
                  window.setTimeout(() => setShowTrimFocus(false), 2000);
                }}
                className="min-h-[52px] rounded-2xl bg-[#2E2A12] border border-[#FFC400]/55 text-[#FFC400] text-base font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Scissors className="w-5 h-5" />
                <span>{isAr ? 'قص (Trim)' : 'Trim'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSplitClip?.(longPressClip.id);
                  closeMenu();
                }}
                className="min-h-[52px] rounded-2xl bg-[#1F2937] border border-[#333333] text-white text-base font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Scissors className="w-5 h-5 rotate-90" />
                <span>{isAr ? 'تقسيم (Split)' : 'Split'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDuplicateClip(longPressClip.id);
                  closeMenu();
                }}
                className="min-h-[52px] rounded-2xl bg-[#222222] border border-[#333333] text-white text-base font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Copy className="w-5 h-5" />
                <span>{isAr ? 'تكرار' : 'Duplicate'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteClip(longPressClip.id);
                  closeMenu();
                }}
                className="min-h-[52px] rounded-2xl bg-red-950/75 border border-red-400/40 text-red-200 text-base font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                <Trash2 className="w-5 h-5" />
                <span>{isAr ? 'حذف' : 'Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
