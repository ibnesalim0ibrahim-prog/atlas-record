import React, {useState} from 'react';
import {Check, Globe} from 'lucide-react';
import {getUIStrings, LANGUAGES} from '../data/i18n';
import type {LanguageCode} from '../types/atlas';
import {AtlasBrandIcon} from './AtlasBrandIcon';

interface LanguageOnboardingScreenProps {
  initialAppLang: LanguageCode;
  initialSubLang: LanguageCode;
  onSelectionChange?: (appLang: LanguageCode, subLang: LanguageCode) => void;
  onComplete: (appLang: LanguageCode, subLang: LanguageCode) => void;
}

export const LanguageOnboardingScreen: React.FC<LanguageOnboardingScreenProps> = ({
  initialAppLang,
  initialSubLang,
  onSelectionChange,
  onComplete,
}) => {
  const [selectedAppLang, setSelectedAppLang] =
    useState<LanguageCode>(initialAppLang);
  const [selectedSubLang, setSelectedSubLang] =
    useState<LanguageCode>(initialSubLang);

  const t = getUIStrings(selectedAppLang);
  const isRTL =
    LANGUAGES.find((l) => l.code === selectedAppLang)?.rtl || false;

  const handleSelectAppLang = (code: LanguageCode) => {
    setSelectedAppLang(code);
    setSelectedSubLang(code);
    onSelectionChange?.(code, code);
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-screen bg-gradient-to-b from-[#000000] via-[#000000] to-[#000000] text-[#FFFFFF] flex flex-col items-center justify-center p-4 pb-16 sm:p-6 sm:pb-16"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-[#1A1A1A]/95 border border-[#FFC400]/30 p-5 sm:p-8 shadow-2xl space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <AtlasBrandIcon size={56} className="shadow-lg" />
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-white">
            {t.appName}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#FFC400]">{t.tagline}</p>
        </div>

        {/* Title & Guidance */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#FFC400]">
            <Globe className="w-4 h-4" />
            <span>{t.welcomeChooseLanguage}</span>
          </div>
          <p className="text-xs sm:text-sm text-[#CCCCCC] max-w-lg mx-auto">
            {t.welcomeSub}
          </p>
        </div>

        {/* 10 Languages Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {LANGUAGES.map((lang) => {
            const active = selectedAppLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectAppLang(lang.code)}
                className={`min-h-[72px] px-3 py-2.5 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-[#FFC400]/25 to-[#1A1A1A] border-[#FFC400] ring-2 ring-[#FFC400]/30 text-[#000000]'
                    : 'bg-[#000000] border-[#333333] hover:border-white/25 text-[#CCCCCC]'
                }`}
              >
                <span className="text-xl leading-none mb-0.5" aria-hidden="true">
                  {lang.flag}
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-xs sm:text-sm font-bold">{lang.nativeName}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />}
                </div>
                <span className="text-[10px] text-[#CCCCCC]">{lang.name}</span>
              </button>
            );
          })}
        </div>

        {/* Independent Subtitle Translation Selector */}
        <div className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-2">
          <label className="block text-xs font-semibold text-[#FFC400]">
            {t.welcomeSubtitleChoice}
          </label>
          <select
            value={selectedSubLang}
            onChange={(e) => {
              const nextSub = e.target.value as LanguageCode;
              setSelectedSubLang(nextSub);
              onSelectionChange?.(selectedAppLang, nextSub);
            }}
            className="w-full min-h-[46px] rounded-xl bg-[#1A1A1A] border border-[#333333] px-3.5 text-sm text-white focus:outline-none focus:border-[#FFC400]"
          >
            {LANGUAGES.map((lang) => (
              <option key={`sub-${lang.code}`} value={lang.code}>
                {lang.flag} {lang.nativeName} — {lang.name}
              </option>
            ))}
          </select>
        </div>

        {/* Confirm CTA */}
        <button
          type="button"
          onClick={() => onComplete(selectedAppLang, selectedSubLang)}
          className="w-full min-h-[54px] rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-bold text-base shadow-xl shadow-[#FFC400]/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
        >
          {t.continueToStudio}
        </button>
      </div>
    </div>
  );
};
