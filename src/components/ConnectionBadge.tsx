import React, {useState} from 'react';
import type {ConnectionBadgeKind} from '../hooks/usePWA';

interface ConnectionBadgeProps {
  kind: ConnectionBadgeKind;
  compact?: boolean;
  onRecheck?: () => Promise<boolean> | void;
}

const PROBLEM_LABELS: Partial<Record<ConnectionBadgeKind, string>> = {
  star6: 'اتصال محدود *6',
  star3: 'اتصال محدود *3',
  '3g': 'اتصال ضعيف 3G',
  offline: 'لا يوجد اتصال',
};

export const ConnectionBadge: React.FC<ConnectionBadgeProps> = ({
  kind,
  compact = false,
  onRecheck,
}) => {
  const [checking, setChecking] = useState(false);

  // Smart mode: hide completely when connection is good (Wi-Fi, 5G, 4G, normal VPN)
  const problemLabel = PROBLEM_LABELS[kind];
  if (!problemLabel) return null;

  const isOffline = kind === 'offline';

  const colorClasses = isOffline
    ? 'bg-red-950/75 border-red-500/80 text-red-300'
    : 'bg-amber-950/70 border-amber-400/75 text-amber-300';

  const handleClick = async () => {
    if (!onRecheck || checking) return;
    setChecking(true);
    try {
      await onRecheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void handleClick();
      }}
      title={problemLabel}
      aria-label={problemLabel}
      className={`inline-flex items-center gap-1 rounded-lg border font-bold leading-none shrink-0 transition-colors cursor-pointer whitespace-nowrap ${colorClasses} ${
        compact ? 'px-1.5 py-1 text-[10px]' : 'px-2 py-1 text-[10px] sm:text-[11px]'
      } ${checking ? 'opacity-65 animate-pulse' : ''}`}
    >
      <span>⚠ {problemLabel}</span>
    </button>
  );
};
