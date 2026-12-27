import React from 'react';
import {Crown, Lock} from 'lucide-react';

interface ProBadgeProps {
  locked?: boolean;
  compact?: boolean;
  className?: string;
}

export const ProBadge: React.FC<ProBadgeProps> = ({
  locked = false,
  compact = false,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-0.5 rounded bg-[#2E2A12] border border-[#FFC400]/75 text-[#FFC400] font-extrabold leading-none shrink-0 ${
      compact ? 'px-1 py-[2px] text-[8px]' : 'px-1.5 py-[2px] text-[9px]'
    } ${className}`}
  >
    {locked ? (
      <Lock className={compact ? 'w-2 h-2 shrink-0' : 'w-2.5 h-2.5 shrink-0'} />
    ) : (
      <Crown className={compact ? 'w-2 h-2 shrink-0' : 'w-2.5 h-2.5 shrink-0'} />
    )}
    <span>PRO</span>
  </span>
);
