import React, {useEffect, useRef, useState} from 'react';
import {Check, ChevronDown, X} from 'lucide-react';
import {getUIStrings, LANGUAGES} from '../data/i18n';
import type {LanguageCode} from '../types/atlas';

interface LanguageDropdownProps {
  appLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  compact?: boolean;
  alignEnd?: boolean;
}

export const LanguageDropdown: React.FC<LanguageDropdownProps> = ({
  appLanguage,
  onSelectLanguage,
  compact = false,
  alignEnd = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentLang = LANGUAGES.find((l) => l.code === appLanguage) || LANGUAGES[0];
  const t = getUIStrings(appLanguage);

  // Close immediately on click/tap outside or Escape key
  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const el = containerRef.current;
      if (el && !el.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleChoose = (code: LanguageCode) => {
    setOpen(false);
    onSelectLanguage(code);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Trigger Button: ONLY Current Flag + Language Name + Small Arrow */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={t.appLanguage}
        className={
          compact
            ? 'min-h-[38px] px-2.5 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#FFC400]/35 text-xs font-bold text-[#FFC400] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            : 'min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#FFC400]/45 text-xs sm:text-sm font-bold text-[#FFC400] flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-sm transition-colors'
        }
      >
        <span className="text-base leading-none shrink-0" aria-hidden="true">
          {currentLang.flag}
        </span>
        <span>{compact ? currentLang.code.toUpperCase() : currentLang.nativeName}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#FFC400] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : 'rotate-0'
          }`}
        />
      </button>

      {/* Dropdown Curtain Menu (max 50vh height, smooth slide down / slide up, scrollable) */}
      <div
        role="listbox"
        aria-label={t.appLanguage}
        aria-hidden={!open}
        className={`absolute top-full mt-1.5 ${
          alignEnd ? 'end-0' : 'start-0'
        } z-50 w-64 sm:w-72 rounded-2xl bg-[#1A1A1A]/98 backdrop-blur-md border border-[#FFC400]/50 shadow-2xl overflow-hidden origin-top transition-all duration-200 ease-out ${
          open
            ? 'opacity-100 translate-y-0 max-h-[50vh] pointer-events-auto'
            : 'opacity-0 -translate-y-2 max-h-0 border-transparent pointer-events-none'
        }`}
      >
        {/* Top bar with X Close Button */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#333333] bg-[#000000]/90 sticky top-0 z-10">
          <span className="text-xs font-bold text-[#FFC400]">{t.appLanguage}</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t.cancelBtn}
            className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable 10-Language List (capped inside max-h-[50vh]) */}
        <div className="max-h-[calc(50vh-44px)] overflow-y-auto p-1.5 space-y-1">
          {LANGUAGES.map((lang) => {
            const active = lang.code === appLanguage;
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleChoose(lang.code)}
                className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-start text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2E2A12] border border-[#FFC400]/70 text-[#FFC400]'
                    : 'bg-[#000000]/80 hover:bg-[#1A1A1A] border border-transparent text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base leading-none shrink-0" aria-hidden="true">
                    {lang.flag}
                  </span>
                  <span className="truncate font-bold">{lang.nativeName}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-[#CCCCCC]">{lang.name}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#FFC400]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
