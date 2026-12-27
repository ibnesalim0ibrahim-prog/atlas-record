import React, {useCallback, useRef, useState} from 'react';

/**
 * Enables native-feeling swipe-down-to-close on mobile bottom sheets.
 * Attach `handleProps` to the grabber/header bar and apply `sheetStyle` to the sheet container.
 */
export function useSwipeSheet(onClose: () => void, thresholdPx = 90) {
  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    startYRef.current = e.touches[0].clientY;
    startTimeRef.current = Date.now();
    setIsDragging(true);
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (startYRef.current === null || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - startYRef.current;
    setDragY(dy > 0 ? dy : 0);
  }, []);

  const onTouchEnd = useCallback(() => {
    if (startYRef.current === null) return;
    const elapsed = Math.max(1, Date.now() - startTimeRef.current);
    const velocity = dragY / elapsed; // px/ms
    const shouldClose = dragY >= thresholdPx || (dragY >= 40 && velocity >= 0.45);
    startYRef.current = null;
    setIsDragging(false);
    setDragY(0);
    if (shouldClose) onClose();
  }, [dragY, onClose, thresholdPx]);

  const sheetStyle: React.CSSProperties = {
    transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
    transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return {
    handleProps: {onTouchStart, onTouchMove, onTouchEnd},
    sheetStyle,
    dragY,
  };
}

/**
 * Horizontal swipe detector for switching tabs in Library / My Works.
 * Automatically ignores vertical scrolling and swipes inside horizontal scrollers.
 */
export function useHorizontalSwipe(
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
  minDistancePx = 56,
) {
  const startRef = useRef<{x: number; y: number; ignore: boolean} | null>(null);

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      startRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const ignore = Boolean(
      target?.closest('input, textarea, select, [data-no-swipe="true"]'),
    );
    startRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      ignore,
    };
  }, []);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || start.ignore || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      // Require clearly horizontal movement so vertical page scrolls never switch tabs
      if (Math.abs(dx) < minDistancePx || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (dx < 0) onSwipeLeft();
      else onSwipeRight();
    },
    [minDistancePx, onSwipeLeft, onSwipeRight],
  );

  return {onTouchStart, onTouchEnd};
}
