import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  Heart,
  Image as ImageIcon,
  Layers,
  Lock,
  Pause,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  getBackgroundTitle,
  TEMPLATES,
} from '../data/backgrounds';
import {getUIStrings} from '../data/i18n';
import {getAyahAudioUrl, RECITERS} from '../data/reciters';
import {SURAHS} from '../data/surahs';
import {useHorizontalSwipe} from '../hooks/useMobileGestures';
import type {
  BackgroundCategory,
  BackgroundId,
  FavoritesState,
  LanguageCode,
  LibraryTab,
  TemplateId,
} from '../types/atlas';
import {AdMobBanner, NativeAdCard} from './AdsManager';
import {BackgroundThumbnail} from './BackgroundThumbnail';

interface LibraryScreenProps {
  appLanguage: LanguageCode;
  activeTab: LibraryTab;
  selectedReciterId: string;
  selectedBackgroundId: BackgroundId;
  favorites: FavoritesState;
  isAdFree: boolean;
  hasProAccess?: boolean;
  onChangeTab: (tab: LibraryTab) => void;
  onUseReciter: (id: string) => void;
  onUseBackground: (id: BackgroundId) => void;
  onUseSurah: (num: number) => void;
  onApplyTemplate: (id: TemplateId) => void;
  onToggleFavReciter: (id: string) => void;
  onToggleFavBackground: (id: BackgroundId) => void;
  onToggleFavSurah: (num: number) => void;
  onOpenRemoveAds: () => void;
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({
  appLanguage,
  activeTab,
  selectedReciterId,
  selectedBackgroundId,
  favorites,
  isAdFree,
  hasProAccess = false,
  onChangeTab,
  onUseReciter,
  onUseBackground,
  onUseSurah,
  onApplyTemplate,
  onToggleFavReciter,
  onToggleFavBackground,
  onToggleFavSurah,
  onOpenRemoveAds,
}) => {
  const t = getUIStrings(appLanguage);
  const preferArabic = appLanguage === 'ar' || appLanguage === 'ur';
  const [reciterFilter, setReciterFilter] = useState<'All' | 'Murattal' | 'Mujawwad' | 'Warsh'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [bgCategory, setBgCategory] = useState<'All' | BackgroundCategory>('All');
  const [bgSearchQuery, setBgSearchQuery] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const filteredReciters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RECITERS.filter((r) => {
      const styleOk = reciterFilter === 'All' || r.style === reciterFilter;
      const qOk =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.nameArabic.includes(q) ||
        r.country.toLowerCase().includes(q);
      return styleOk && qOk;
    });
  }, [reciterFilter, searchQuery]);

  const filteredBackgrounds = useMemo(() => {
    const q = bgSearchQuery.trim().toLowerCase();
    return BACKGROUNDS.filter((b) => {
      if (bgCategory !== 'All' && b.category !== bgCategory) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.nameAr.toLowerCase().includes(q) ||
        (b.nameFr || '').toLowerCase().includes(q) ||
        (b.nameEs || '').toLowerCase().includes(q) ||
        b.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
  }, [bgCategory, bgSearchQuery]);

  const togglePlay = (id: string) => {
    const reciter = RECITERS.find((r) => r.id === id);
    if (!reciter) return;
    if (playingId === id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }
    audioRef.current?.pause();
    const audio = new Audio(getAyahAudioUrl(reciter, 1, 1));
    audioRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  };

  const tabs: Array<{id: LibraryTab; label: string}> = [
    {id: 'reciters', label: `${t.recitersTab} (${RECITERS.length})`},
    {id: 'backgrounds', label: `${t.imagesTab} (${BACKGROUNDS.length})`},
    {id: 'favorites', label: t.favoritesTab},
    {id: 'templates', label: t.templatesTab},
  ];
  const isRTL = appLanguage === 'ar' || appLanguage === 'ur';
  const shiftTab = (delta: number) => {
    const idx = tabs.findIndex((x) => x.id === activeTab);
    if (idx < 0) return;
    const nextIdx = Math.max(0, Math.min(tabs.length - 1, idx + delta));
    if (nextIdx !== idx) onChangeTab(tabs[nextIdx].id);
  };
  const swipeHandlers = useHorizontalSwipe(
    () => shiftTab(isRTL ? -1 : 1),
    () => shiftTab(isRTL ? 1 : -1),
  );

  return (
    <div {...swipeHandlers} className="space-y-6 pb-32 lg:pb-12">
      {/* Sub-navigation Tabs */}
      <div
        data-no-swipe="true"
        className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#1A1A1A] border border-[#333333] overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`min-h-[48px] px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000]'
                : 'text-[#CCCCCC] hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ALL RECITERS */}
      {activeTab === 'reciters' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#CCCCCC] absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchReciter}
                className="w-full min-h-[44px] rounded-xl bg-[#1A1A1A] border border-white/12 ps-10 pe-4 text-sm text-white placeholder-[#8A8A8A] focus:outline-none focus:border-[#FFC400]"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1A1A1A] border border-[#333333]">
              {(['All', 'Murattal', 'Mujawwad', 'Warsh'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setReciterFilter(style)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    reciterFilter === style
                      ? 'bg-[#2E2A12] text-[#FFC400]'
                      : 'text-[#CCCCCC] hover:text-white'
                  }`}
                >
                  {style === 'All' ? t.allFilter : t.styles[style]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredReciters.map((r) => {
              const isSelected = r.id === selectedReciterId;
              const isFav = favorites.reciters.includes(r.id);
              const isPlaying = playingId === r.id;
              return (
                <div
                  key={r.id}
                  className={`rounded-2xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-[#2E2A12] border-[#FFC400]'
                      : 'bg-[#1A1A1A] border-[#333333]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">
                        {preferArabic ? r.nameArabic : r.name}
                      </h3>
                      <p className="font-arabic text-base text-[#FFC400] mt-0.5">
                        {preferArabic ? r.name : r.nameArabic}
                      </p>
                      <p className="text-xs text-[#CCCCCC] mt-1">
                        {t.styles[r.style]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavReciter(r.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-[#FFC400]"
                      aria-label={r.name}
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-[#FFC400] text-[#FFC400]' : ''}`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => togglePlay(r.id)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#000000] border border-[#333333] text-xs font-medium text-[#FFC400] flex items-center gap-1.5"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlaying ? t.stopBtn : t.previewBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseReciter(r.id)}
                      className="flex-1 min-h-[40px] rounded-xl bg-[#FFC400] text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      {isSelected ? t.selectedBtn : t.useReciterBtn}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ALL IMAGES & SCENES (108+ Diverse Scenes across 6 Categories) */}
      {activeTab === 'backgrounds' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#1A1A1A] border border-[#333333] overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setBgCategory('All')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  bgCategory === 'All'
                    ? 'bg-[#2E2A12] text-[#FFC400]'
                    : 'text-[#CCCCCC] hover:text-white'
                }`}
              >
                {t.allFilter} ({BACKGROUNDS.length})
              </button>
              {BACKGROUND_CATEGORIES.map((cat) => {
                const count = BACKGROUNDS.filter((b) => b.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setBgCategory(cat.id)}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
                      bgCategory === cat.id
                        ? 'bg-[#2E2A12] text-[#FFC400]'
                        : 'text-[#CCCCCC] hover:text-white'
                    }`}
                  >
                    <span>{cat.emoji}</span>
                    <span>{t.categories[cat.id]}</span>
                    <span className="opacity-75 font-mono text-[10px]">({count})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative md:w-64 shrink-0">
              <Search className="w-4 h-4 text-[#CCCCCC] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bgSearchQuery}
                onChange={(e) => setBgSearchQuery(e.target.value)}
                placeholder={t.searchBackgroundPlaceholder}
                className="w-full min-h-[40px] rounded-xl bg-[#1A1A1A] border border-white/12 ps-9 pe-3 text-xs text-white placeholder-[#8A8A8A] focus:outline-none focus:border-[#FFC400]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {filteredBackgrounds.map((bg, idx) => {
              const isSelected = bg.id === selectedBackgroundId;
              const isFav = favorites.backgrounds.includes(bg.id);
              const title = getBackgroundTitle(bg, appLanguage);
              return (
                <React.Fragment key={bg.id}>
                  <div
                    className={`rounded-2xl overflow-hidden border-2 bg-[#1A1A1A] flex flex-col ${
                      isSelected ? 'border-[#FFC400]' : 'border-[#333333]'
                    }`}
                  >
                    <div className="relative h-40">
                      <BackgroundThumbnail
                        bg={bg}
                        alt={title}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onToggleFavBackground(bg.id)}
                        className="absolute top-2 end-2 w-9 h-9 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white"
                        aria-label={title}
                      >
                        <Heart
                          className={`w-4 h-4 ${isFav ? 'fill-[#FFC400] text-[#FFC400]' : ''}`}
                        />
                      </button>
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {title}
                        </p>
                        <p className="text-[11px] text-[#CCCCCC]">
                          {t.categories[bg.category]}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onUseBackground(bg.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        {t.useBtn}
                      </button>
                    </div>
                  </div>
                  {!isAdFree && (idx + 1) % 6 === 0 && (
                    <NativeAdCard
                      appLanguage={appLanguage}
                      isAdFree={isAdFree}
                      variant="library"
                      onClick={onOpenRemoveAds}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* FAVORITES */}
      {activeTab === 'favorites' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#FFC400]">
              {t.favSurahsTitle} ({favorites.surahs.length})
            </h3>
            {favorites.surahs.length === 0 ? (
              <p className="text-xs text-[#CCCCCC]">{t.emptyFavSurahs}</p>
            ) : (
              favorites.surahs.map((num) => {
                const s = SURAHS.find((x) => x.number === num);
                if (!s) return null;
                return (
                  <div
                    key={s.number}
                    className="flex items-center justify-between rounded-xl bg-[#000000] px-3 py-2.5 border border-[#333333]"
                  >
                    <button
                      type="button"
                      onClick={() => onUseSurah(s.number)}
                      className="text-start flex-1"
                    >
                      <p className="text-xs font-semibold text-white">
                        {s.number}. {preferArabic ? s.nameArabic : s.nameTranslit}
                      </p>
                      <p className="text-[11px] text-[#CCCCCC]">
                        {s.ayahCount} {t.ayahsUnit}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavSurah(s.number)}
                      className="text-[#FFC400] p-1"
                    >
                      <Heart className="w-4 h-4 fill-[#FFC400]" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#FFC400]">
              {t.favRecitersTitle} ({favorites.reciters.length})
            </h3>
            {favorites.reciters.map((id) => {
              const r = RECITERS.find((x) => x.id === id);
              if (!r) return null;
              return (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl bg-[#000000] px-3 py-2.5 border border-[#333333]"
                >
                  <button
                    type="button"
                    onClick={() => onUseReciter(r.id)}
                    className="text-start flex-1 min-w-0 pe-2"
                  >
                    <p className="text-xs font-semibold text-white truncate">
                      {preferArabic ? r.nameArabic : r.name}
                    </p>
                    <p className="text-[11px] text-[#CCCCCC]">{t.styles[r.style]}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavReciter(r.id)}
                    className="text-[#FFC400] p-1"
                  >
                    <Heart className="w-4 h-4 fill-[#FFC400]" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 space-y-3">
            <h3 className="text-sm font-semibold text-[#FFC400]">
              {t.favScenesTitle} ({favorites.backgrounds.length})
            </h3>
            {favorites.backgrounds.map((id) => {
              const b = BACKGROUNDS.find((x) => x.id === id);
              if (!b) return null;
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-[#000000] px-3 py-2.5 border border-[#333333]"
                >
                  <button
                    type="button"
                    onClick={() => onUseBackground(b.id)}
                    className="flex items-center gap-2.5 text-start flex-1"
                  >
                    <ImageIcon className="w-4 h-4 text-[#FFC400]" />
                    <span className="text-xs font-semibold text-white">
                      {getBackgroundTitle(b, appLanguage)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavBackground(b.id)}
                    className="text-[#FFC400] p-1"
                  >
                    <Heart className="w-4 h-4 fill-[#FFC400]" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TEMPLATES: Ramadan, Eid, Wedding, Birthday, Motivation, Business */}
      {activeTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TEMPLATES.map((tpl) => {
            const bg = BACKGROUNDS.find((b) => b.id === tpl.backgroundId) || BACKGROUNDS[0];
            const tplCopy = t.templatesData[tpl.id];
            const locked = Boolean(tpl.isPro) && !hasProAccess;
            return (
              <div
                key={tpl.id}
                className="rounded-3xl overflow-hidden bg-[#1A1A1A] border border-[#333333] flex flex-col justify-between"
              >
                <div className="relative h-48">
                  <BackgroundThumbnail
                    bg={bg}
                    alt={tplCopy.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent p-4 flex flex-col justify-end">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[#FFC400] text-xs font-semibold">
                        <Layers className="w-3.5 h-3.5" />
                        {t.templateBadge}
                      </div>
                      {locked && (
                        <span className="px-2 py-0.5 rounded bg-[#2E2A12] border border-[#FFC400]/50 text-[#FFC400] text-[10px] font-bold flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          {t.premiumLockLabel}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white mt-0.5">
                      {tplCopy.name}
                    </h3>
                    <p className="text-xs text-[#CCCCCC] mt-1">{tplCopy.subtitle}</p>
                  </div>
                </div>
                <div className="p-4">
                  <button
                    type="button"
                    onClick={() => (locked ? onOpenRemoveAds() : onApplyTemplate(tpl.id))}
                    className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-bold text-xs flex items-center justify-center gap-2"
                  >
                    {locked ? <Lock className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                    {locked ? t.removeAdsBtn : `${t.useTemplatePrefix} ${tplCopy.name}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ADMOB BANNER AD AT BOTTOM OF LIBRARY */}
      <AdMobBanner
        appLanguage={appLanguage}
        isAdFree={isAdFree}
        onOpenRemoveAds={onOpenRemoveAds}
      />
    </div>
  );
};
