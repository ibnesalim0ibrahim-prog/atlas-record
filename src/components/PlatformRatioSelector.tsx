import React from 'react';
import {getUIStrings} from '../data/i18n';
import type {AspectRatio, LanguageCode} from '../types/atlas';

export type PlatformRatioId =
  | 'yt_shorts'
  | 'tiktok'
  | 'ig_reels'
  | 'yt_long'
  | 'fb_post';

export interface PlatformRatioOption {
  id: PlatformRatioId;
  ratio: AspectRatio;
  labelKey:
    | 'platformRatioShorts'
    | 'platformRatioTiktok'
    | 'platformRatioReels'
    | 'platformRatioYoutubeLong'
    | 'platformRatioFacebookPost';
}

export const PLATFORM_RATIO_OPTIONS: PlatformRatioOption[] = [
  {id: 'yt_shorts', ratio: '9:16', labelKey: 'platformRatioShorts'},
  {id: 'tiktok', ratio: '9:16', labelKey: 'platformRatioTiktok'},
  {id: 'ig_reels', ratio: '9:16', labelKey: 'platformRatioReels'},
  {id: 'yt_long', ratio: '16:9', labelKey: 'platformRatioYoutubeLong'},
  {id: 'fb_post', ratio: '1:1', labelKey: 'platformRatioFacebookPost'},
];

export function resolveDefaultPlatformId(ratio: AspectRatio): PlatformRatioId {
  if (ratio === '16:9') return 'yt_long';
  if (ratio === '1:1') return 'fb_post';
  return 'yt_shorts';
}

export const YouTubeBadgeIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="2" y="4.5" width="20" height="15" rx="4.2" fill="#FF0000" />
    <path d="M10 8.75v6.5L15.8 12 10 8.75z" fill="#FFFFFF" />
  </svg>
);

export const TikTokBadgeIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0B0B0F" stroke="#2AF0EA" strokeWidth="1.2" />
    <path
      d="M14.4 6.2c.6 1.2 1.6 2 2.9 2.2v2.2c-1.1-.1-2.1-.5-2.9-1.1v4.4a4.1 4.1 0 1 1-4.1-4.1c.3 0 .6 0 .9.1v2.2a1.9 1.9 0 1 0 1.1 1.8V6.2h2.1z"
      fill="#FFFFFF"
    />
  </svg>
);

export const InstagramBadgeIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="atlasIgGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#F58529" />
        <stop offset="50%" stopColor="#DD2A7B" />
        <stop offset="100%" stopColor="#8134AF" />
      </linearGradient>
    </defs>
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="url(#atlasIgGrad)" />
    <circle cx="12" cy="12" r="4.1" fill="none" stroke="#FFFFFF" strokeWidth="1.9" />
    <circle cx="16.9" cy="7.2" r="1.2" fill="#FFFFFF" />
  </svg>
);

export const FacebookBadgeIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="#1877F2" />
    <path
      d="M13.6 19.5v-6.2h2.1l.3-2.4h-2.4V9.4c0-.7.2-1.2 1.2-1.2h1.3V6c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.1-3.2 3.3v1.7H8.9v2.4H11v6.2h2.6z"
      fill="#FFFFFF"
    />
  </svg>
);

export function renderPlatformIcon(id: PlatformRatioId, className = 'w-5 h-5') {
  switch (id) {
    case 'yt_shorts':
    case 'yt_long':
      return <YouTubeBadgeIcon className={className} />;
    case 'tiktok':
      return <TikTokBadgeIcon className={className} />;
    case 'ig_reels':
      return <InstagramBadgeIcon className={className} />;
    case 'fb_post':
      return <FacebookBadgeIcon className={className} />;
  }
}

interface PlatformRatioSelectorProps {
  appLanguage: LanguageCode;
  value: AspectRatio;
  selectedPlatformId?: PlatformRatioId;
  onChange: (ratio: AspectRatio, platformId: PlatformRatioId) => void;
  compact?: boolean;
}

export const PlatformRatioSelector: React.FC<PlatformRatioSelectorProps> = ({
  appLanguage,
  value,
  selectedPlatformId,
  onChange,
  compact = false,
}) => {
  const t = getUIStrings(appLanguage);
  const activeId =
    selectedPlatformId &&
    PLATFORM_RATIO_OPTIONS.some(
      (opt) => opt.id === selectedPlatformId && opt.ratio === value,
    )
      ? selectedPlatformId
      : resolveDefaultPlatformId(value);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {PLATFORM_RATIO_OPTIONS.map((opt) => {
        const active = opt.id === activeId;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.ratio, opt.id)}
            className={`w-full rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 text-start ${
              compact ? 'min-h-[44px] px-3 py-2' : 'min-h-[50px] px-3.5 py-2.5'
            } ${
              active
                ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] shadow-md shadow-[#FFC400]/15'
                : 'bg-[#222222] hover:bg-[#1A1A1A] border-[#333333] text-white/90'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="shrink-0 flex items-center justify-center">
                {renderPlatformIcon(opt.id, compact ? 'w-5 h-5' : 'w-6 h-6')}
              </span>
              <span className="text-xs font-extrabold truncate">
                {t[opt.labelKey]}
              </span>
            </span>
            <span
              dir="ltr"
              className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold shrink-0 ${
                active
                  ? 'bg-[#FFC400] text-[#000000]'
                  : 'bg-white/10 text-white/75'
              }`}
            >
              {opt.ratio}
            </span>
          </button>
        );
      })}
    </div>
  );
};
