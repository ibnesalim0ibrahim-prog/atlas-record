import React from 'react';
import {ChevronLeft, ChevronRight, X} from 'lucide-react';
import {getUIStrings} from '../data/i18n';
import type {LanguageCode} from '../types/atlas';

interface FixedNavOverlayProps {
  appLanguage: LanguageCode;
  hasBottomTabBar: boolean;
  topOffsetClass: string;
  onNext: () => void;
  onBack: () => void;
  onHome: () => void;
}

export const FixedNavOverlay: React.FC<FixedNavOverlayProps> = ({
  appLanguage,
  hasBottomTabBar,
  topOffsetClass,
  onNext,
  onBack,
  onHome,
}) => {
  const t = getUIStrings(appLanguage);
  const bottomPosClass = hasBottomTabBar ? 'bottom-[72px] md:bottom-4' : 'bottom-3';

  return (
    <div className="pointer-events-none fixed inset-0 z-[90]">
      {/* Top Fixed X Button -> Returns Home */}
      <button
        type="button"
        onClick={onHome}
        aria-label={t.navHome}
        title={t.navHome}
        className={`pointer-events-auto fixed ${topOffsetClass} right-3 w-9 h-9 rounded-full bg-[#1A1A1A]/90 hover:bg-red-600 text-white border border-[#FFC400]/70 shadow-lg shadow-black/50 backdrop-blur-md flex items-center justify-center active:scale-95 transition-colors cursor-pointer`}
      >
        <X className="w-4 h-4 stroke-[2.75]" />
      </button>

      {/* Bottom Right Fixed "التالي >" Button */}
      <button
        type="button"
        onClick={onNext}
        aria-label={t.navNextLabel}
        className={`pointer-events-auto fixed ${bottomPosClass} right-3 min-h-[38px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-xs shadow-xl shadow-black/50 border border-white/25 flex items-center justify-center active:scale-95 transition-transform cursor-pointer`}
      >
        <span dir="ltr" className="inline-flex items-center gap-1">
          <span>{t.navNextLabel}</span>
          <ChevronRight className="w-3.5 h-3.5 stroke-[2.8]" />
        </span>
      </button>

      {/* Bottom Left Fixed "< رجوع" Button */}
      <button
        type="button"
        onClick={onBack}
        aria-label={t.navBackLabel}
        className={`pointer-events-auto fixed ${bottomPosClass} left-3 min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#1A1A1A]/95 hover:bg-[#222222] text-white font-bold text-xs shadow-xl shadow-black/50 border border-white/25 backdrop-blur-md flex items-center justify-center active:scale-95 transition-transform cursor-pointer`}
      >
        <span dir="ltr" className="inline-flex items-center gap-1">
          <ChevronLeft className="w-3.5 h-3.5 stroke-[2.8]" />
          <span>{t.navBackLabel}</span>
        </span>
      </button>
    </div>
  );
};
