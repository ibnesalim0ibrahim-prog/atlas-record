import React, {useEffect, useRef, useState} from 'react';
import type {BackgroundAsset} from '../types/atlas';
import {drawBackgroundMotif} from '../utils/sceneRenderer';

const THUMB_CACHE = new Map<string, string>();

function generateThumbnailDataUrl(bg: BackgroundAsset): string {
  const existing = THUMB_CACHE.get(bg.id);
  if (existing) return existing;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 125;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawBackgroundMotif(ctx, canvas.width, canvas.height, bg, 1.35);
      const url = canvas.toDataURL('image/jpeg', 0.78);
      THUMB_CACHE.set(bg.id, url);
      return url;
    }
  } catch {
    // ignore canvas failure
  }
  return '';
}

interface BackgroundThumbnailProps {
  bg: BackgroundAsset;
  alt: string;
  className?: string;
}

/**
 * Lazy-loaded background thumbnail using IntersectionObserver so only visible
 * thumbnails (out of 108+) are decoded or rendered on mobile devices.
 */
export const BackgroundThumbnail: React.FC<BackgroundThumbnailProps> = ({
  bg,
  alt,
  className = 'w-full h-full object-cover',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState<boolean>(() => THUMB_CACHE.has(bg.id));
  const [imgFailed, setImgFailed] = useState(false);
  const [thumbSrc, setThumbSrc] = useState<string>(() => THUMB_CACHE.get(bg.id) || '');

  useEffect(() => {
    if (isVisible) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {rootMargin: '140px 0px', threshold: 0.01},
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;
    setImgFailed(false);
    if (bg.imageUrl) return;
    const cached = THUMB_CACHE.get(bg.id);
    if (cached) {
      setThumbSrc(cached);
      return;
    }
    const timer = window.setTimeout(() => {
      const generated = generateThumbnailDataUrl(bg);
      if (generated) setThumbSrc(generated);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [bg, isVisible]);

  if (!isVisible) {
    return (
      <div
        ref={containerRef}
        className={className}
        style={{background: bg.gradientFallback}}
        aria-label={alt}
      />
    );
  }

  if (bg.imageUrl && !imgFailed) {
    return (
      <img
        src={bg.imageUrl}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={className}
        referrerPolicy="no-referrer"
        onError={() => {
          setImgFailed(true);
          const generated = generateThumbnailDataUrl(bg);
          if (generated) setThumbSrc(generated);
        }}
      />
    );
  }

  if (thumbSrc) {
    return (
      <img
        src={thumbSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={className}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{background: bg.gradientFallback}}
      aria-label={alt}
    />
  );
};
