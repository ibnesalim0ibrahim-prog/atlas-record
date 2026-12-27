import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Clapperboard,
  Clock,
  Crown,
  Download,
  Film,
  Heart,
  Image as ImageIcon,
  Loader2,
  Lock,
  Mic,
  Pause,
  Pencil,
  Play,
  Search,
  Sparkles,
  Square,
  Stamp,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  GENERAL_VIDEO_PRESETS,
  getBackgroundTitle,
  TEMPLATES,
} from '../data/backgrounds';
import {getUIStrings} from '../data/i18n';
import {getAyahAudioUrl, RECITERS} from '../data/reciters';
import {SURAHS} from '../data/surahs';
import type {ConnectionQuality} from '../hooks/usePWA';
import {useVoiceAndTextPrompt} from '../hooks/useVoiceAndTextPrompt';
import type {
  AIVideoType,
  BackgroundCategory,
  BackgroundId,
  FavoritesState,
  GeneralVideoCategory,
  LanguageCode,
  ProjectMode,
  SavedProjectSummary,
  TemplateId,
  VideoProject,
} from '../types/atlas';
import type {SavedOfflineRegistry, SmartDownloadTaskState} from '../utils/smartDownloadManager';
import {AdMobBanner, NativeAdCard} from './AdsManager';
import {BackgroundThumbnail} from './BackgroundThumbnail';
import {LanguageDropdown} from './LanguageDropdown';

interface HomeScreenProps {
  appLanguage: LanguageCode;
  activeMode: ProjectMode;
  selectedSurah: number;
  startAyah: number;
  endAyah: number;
  selectedReciterId: string;
  selectedBackgroundId: BackgroundId;
  selectedGeneralCategory?: GeneralVideoCategory;
  favorites: FavoritesState;
  drafts: VideoProject[];
  savedProjects?: SavedProjectSummary[];
  onOpenSavedProject?: (id: string) => void;
  onDeleteSavedProject?: (id: string) => void;
  isAdFree: boolean;
  hasProAccess?: boolean;
  isOnline: boolean;
  connectionQuality?: ConnectionQuality;
  lowDataMode?: boolean;
  onToggleLowData?: (val: boolean) => void;
  smartDownloadTask?: SmartDownloadTaskState | null;
  offlineRegistry?: SavedOfflineRegistry;
  onStartSmartDownload?: (audioOnly: boolean) => void;
  onPauseSmartDownload?: () => void;
  onResumeSmartDownload?: () => void;
  savedLogoDataUrl?: string | null;
  aiCreatingStatus?: string | null;
  aiCreatingError?: string | null;
  onSelectMode: (mode: ProjectMode) => void;
  onSelectSurah: (num: number, startAyah: number, endAyah: number) => void;
  onSelectReciter: (id: string) => void;
  onSelectBackground: (id: BackgroundId) => void;
  onSelectGeneralCategory: (cat: GeneralVideoCategory) => void;
  onUploadGeneralMedia: (file: File) => void;
  onUploadGeneralMediaBatch?: (files: File[]) => void;
  onToggleFavSurah: (num: number) => void;
  onToggleFavReciter: (id: string) => void;
  onOpenAIModal?: () => void;
  onOpenAICreateScreen?: () => void;
  onLaunchEditor: () => void;
  onApplyTemplate: (templateId: TemplateId) => void;
  onLoadDraft: (draft: VideoProject) => void;
  onDeleteDraft: (id: string) => void;
  onOpenRemoveAds: () => void;
  onSelectLanguage: (lang: LanguageCode) => void;
  onRunSimpleAICreator: (payload: {
    videoType: AIVideoType;
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => Promise<void>;
  onUploadHomeLogo: (dataUrl: string, fileName: string) => void;
  onOpenLibrary?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  appLanguage,
  activeMode,
  selectedSurah,
  startAyah,
  endAyah,
  selectedReciterId,
  selectedBackgroundId,
  selectedGeneralCategory = 'tiktok',
  favorites,
  drafts,
  savedProjects = [],
  onOpenSavedProject,
  onDeleteSavedProject,
  isAdFree,
  hasProAccess = false,
  isOnline,
  connectionQuality = 'wifi',
  lowDataMode = false,
  onToggleLowData,
  smartDownloadTask = null,
  offlineRegistry,
  onStartSmartDownload,
  onPauseSmartDownload,
  onResumeSmartDownload,
  savedLogoDataUrl = null,
  aiCreatingStatus = null,
  aiCreatingError = null,
  onSelectMode,
  onSelectSurah,
  onSelectReciter,
  onSelectBackground,
  onSelectGeneralCategory,
  onUploadGeneralMedia,
  onUploadGeneralMediaBatch,
  onToggleFavSurah,
  onToggleFavReciter,
  onOpenAICreateScreen,
  onLaunchEditor,
  onApplyTemplate,
  onLoadDraft,
  onDeleteDraft,
  onOpenRemoveAds,
  onSelectLanguage,
  onRunSimpleAICreator,
  onUploadHomeLogo,
  onOpenLibrary,
}) => {
  const t = getUIStrings(appLanguage);
  const preferArabic = appLanguage === 'ar' || appLanguage === 'ur';
  const voiceText = useVoiceAndTextPrompt(appLanguage, isOnline);
  const homeLogoInputRef = useRef<HTMLInputElement>(null);

  const [surahQuery, setSurahQuery] = useState('');
  const [reciterQuery, setReciterQuery] = useState('');
  const [bgCategory, setBgCategory] = useState<'All' | BackgroundCategory>('All');
  const [bgQuery, setBgQuery] = useState('');
  const [selectedAiType, setSelectedAiType] = useState<AIVideoType | null>(null);
  const [typeSelectionError, setTypeSelectionError] = useState<string | null>(null);
  const [showAllSurahs, setShowAllSurahs] = useState(false);
  const [showAllReciters, setShowAllReciters] = useState(false);
  const [showAllBgs, setShowAllBgs] = useState(false);
  const [previewReciterId, setPreviewReciterId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const generalMediaRef = useRef<HTMLInputElement>(null);
  const videoPickerRef = useRef<HTMLInputElement>(null);
  const photoPickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      previewAudioRef.current?.pause();
    };
  }, []);

  const aiVideoTypeCards: Array<{
    id: AIVideoType;
    emoji: string;
    label: string;
    placeholder: string;
  }> = [
    {
      id: 'quran',
      emoji: '📖',
      label: preferArabic ? 'قرآني' : 'Quran',
      placeholder: preferArabic
        ? 'اكتب السورة أو القارئ... مثال: سورة الكهف بصوت ماهر المعيقلي'
        : 'Write surah or reciter... e.g. Surah Al-Kahf with Maher Al-Muaiqly',
    },
    {
      id: 'motivation',
      emoji: '🔥',
      label: preferArabic ? 'تحفيزي' : 'Motivational',
      placeholder: preferArabic
        ? 'اكتب فكرة الفيديو التحفيزي... مثال: فيديو عن الانضباط والنجاح'
        : 'Write your motivational idea... e.g. discipline and never giving up',
    },
    {
      id: 'ad',
      emoji: '🛍️',
      label: preferArabic ? 'إعلان منتج' : 'Product Ad',
      placeholder: preferArabic
        ? 'اكتب اسم المنتج ومميزاته... مثال: عطر عود فاخر يدوم 24 ساعة'
        : 'Enter product name and key benefits... e.g. Luxury oud perfume lasting 24h',
    },
    {
      id: 'general',
      emoji: '🎬',
      label: preferArabic ? 'محتوى عام / سوشيال ميديا' : 'General / Social Media',
      placeholder: preferArabic
        ? 'اكتب فكرة المحتوى... مثال: 3 نصائح للتصوير بالهاتف لريلز'
        : 'Write your content idea... e.g. 3 smartphone filming tips for Reels',
    },
  ];

  const activeAiTypeCard = aiVideoTypeCards.find((c) => c.id === selectedAiType) || null;

  const handleSimpleCreateSubmit = async () => {
    if (!selectedAiType) {
      setTypeSelectionError(
        preferArabic
          ? 'يرجى اختيار نوع الفيديو أولاً قبل إنشاء الفيديو.'
          : 'Please select a video type first before generating.',
      );
      return;
    }
    setTypeSelectionError(null);
    const payload = await voiceText.prepareSubmission();
    if (!payload) return;
    await onRunSimpleAICreator({
      ...payload,
      videoType: selectedAiType,
    });
  };

  const handleHomeLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUploadHomeLogo(String(reader.result || ''), file.name);
    };
    reader.readAsDataURL(file);
  };

  const activeSurah = useMemo(
    () => SURAHS.find((s) => s.number === selectedSurah) || SURAHS[0],
    [selectedSurah],
  );
  const activeReciter = useMemo(
    () => RECITERS.find((r) => r.id === selectedReciterId) || RECITERS[0],
    [selectedReciterId],
  );
  const activeBg = useMemo(
    () => BACKGROUNDS.find((b) => b.id === selectedBackgroundId) || BACKGROUNDS[0],
    [selectedBackgroundId],
  );

  const filteredSurahs = useMemo(() => {
    const q = surahQuery.trim().toLowerCase();
    const list = q
      ? SURAHS.filter(
          (s) =>
            s.nameTranslit.toLowerCase().includes(q) ||
            s.nameEnglish.toLowerCase().includes(q) ||
            s.nameArabic.includes(q) ||
            String(s.number) === q,
        )
      : SURAHS;
    return showAllSurahs || q ? list : list.slice(0, 12);
  }, [surahQuery, showAllSurahs]);

  const filteredReciters = useMemo(() => {
    const q = reciterQuery.trim().toLowerCase();
    const list = q
      ? RECITERS.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.nameArabic.includes(q) ||
            r.country.toLowerCase().includes(q),
        )
      : RECITERS;
    return showAllReciters || q ? list : list.slice(0, 14);
  }, [reciterQuery, showAllReciters]);

  const filteredBackgrounds = useMemo(() => {
    const q = bgQuery.trim().toLowerCase();
    const list = BACKGROUNDS.filter((bg) => {
      const catOk = bgCategory === 'All' || bg.category === bgCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        bg.name.toLowerCase().includes(q) ||
        bg.nameAr.toLowerCase().includes(q) ||
        (bg.nameFr || '').toLowerCase().includes(q) ||
        (bg.nameEs || '').toLowerCase().includes(q) ||
        bg.keywords.some((kw) => kw.toLowerCase().includes(q))
      );
    });
    if (showAllBgs || bgCategory !== 'All' || q) return list;

    // Showcase a diverse mix across all 6 categories (not mosques only)
    const sampleIds: string[] = [];
    for (const cat of BACKGROUND_CATEGORIES) {
      const catItems = BACKGROUNDS.filter((b) => b.category === cat.id).slice(0, 2);
      catItems.forEach((b) => sampleIds.push(b.id));
    }
    if (!sampleIds.includes(selectedBackgroundId)) {
      sampleIds.unshift(selectedBackgroundId);
    }
    return sampleIds
      .map((id) => BACKGROUNDS.find((b) => b.id === id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b))
      .slice(0, 12);
  }, [bgCategory, bgQuery, showAllBgs, selectedBackgroundId]);

  const toggleReciterPreview = (reciterId: string) => {
    const reciter = RECITERS.find((r) => r.id === reciterId);
    if (!reciter) return;

    if (previewReciterId === reciterId && previewAudioRef.current) {
      previewAudioRef.current.pause();
      setPreviewReciterId(null);
      return;
    }

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    const audio = new Audio(getAyahAudioUrl(reciter, 1, 1));
    previewAudioRef.current = audio;
    setPreviewReciterId(reciterId);
    audio.onended = () => setPreviewReciterId(null);
    audio.onerror = () => setPreviewReciterId(null);
    audio.play().catch(() => setPreviewReciterId(null));
  };

  const smartPct =
    smartDownloadTask && smartDownloadTask.totalSteps > 0
      ? Math.min(
          100,
          Math.round((smartDownloadTask.doneSteps / smartDownloadTask.totalSteps) * 100),
        )
      : 0;

  const modeCards: Array<{
    id: ProjectMode;
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: 'quran',
      title: t.modeQuranTitle,
      desc: t.modeQuranDesc,
      icon: <BookOpen className="w-6 h-6 text-[#FFC400]" />,
      accent: 'from-[#FFC400]/15 to-[#1A1A1A]',
    },
    {
      id: 'general',
      title: t.modeGeneralTitle,
      desc: t.modeGeneralDesc,
      icon: <Clapperboard className="w-6 h-6 text-[#FFC400]" />,
      accent: 'from-[#222222] to-[#1A1A1A]',
    },
  ];

  return (
    <div className="space-y-6 pb-40 md:pb-12 overflow-x-clip">
      {/* COMPACT LANGUAGE DROPDOWN CURTAIN */}
      <div className="flex items-center justify-end">
        <LanguageDropdown
          appLanguage={appLanguage}
          onSelectLanguage={onSelectLanguage}
          alignEnd
        />
      </div>

      {/* 2 SEPARATE BIG CARDS: 1) Manual Video Creation | 2) AI Video Creation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* CARD 1: إنشاء فيديو (Manual Editor like InShot) */}
        <section
          id="manual-create-card"
          className="scroll-mt-20 w-full rounded-3xl bg-gradient-to-br from-[#2E2A12] via-[#1A1A1A] to-[#0A0A0A] border border-[#FFC400]/40 hover:border-[#FFC400]/70 p-5 sm:p-6 shadow-2xl shadow-black/50 flex flex-col justify-between gap-5 transition-colors overflow-hidden"
        >
          <div className="space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center">
              <Clapperboard className="w-6 h-6 text-[#FFC400]" />
            </div>
            <h2 className="text-lg sm:text-2xl font-extrabold text-white pt-1">
              {t.navEditor}
            </h2>
            <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">
              {t.manualCreateSubtitle}
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => videoPickerRef.current?.click()}
                className="min-h-[54px] px-4 rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-[#FFC400]/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Clapperboard className="w-5 h-5 shrink-0" />
                <span className="truncate">{t.chooseVideoBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => photoPickerRef.current?.click()}
                className="min-h-[54px] px-4 rounded-2xl bg-[#000000] hover:bg-[#2E2A12] border border-[#FFC400]/45 text-white font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
              >
                <ImageIcon className="w-5 h-5 shrink-0 text-[#FFC400]" />
                <span className="truncate">{t.choosePhotosBtn}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onLaunchEditor}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#FFC400]/40 text-[#FFC400] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
            >
              <Clapperboard className="w-4 h-4 shrink-0" />
              <span className="truncate">{t.navEditor}</span>
            </button>
          </div>
        </section>

        {/* CARD 2: إنشاء فيديو بالذكاء الاصطناعي (Opens Dedicated AI Creation Screen) */}
        <section
          id="ai-create-card"
          className="scroll-mt-20 w-full rounded-3xl bg-gradient-to-br from-[#2E2A12] via-[#1A1A1A] to-[#0A0A0A] border border-[#FFC400]/50 p-5 sm:p-6 shadow-2xl shadow-[#FFC400]/10 flex flex-col justify-between gap-5 overflow-hidden"
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-[#FFC400]" />
              </div>

              <button
                type="button"
                onClick={() => homeLogoInputRef.current?.click()}
                className={`min-h-[34px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  savedLogoDataUrl
                    ? 'bg-[#2E2A12] border-[#FFC400]/70 text-[#FFC400]'
                    : 'bg-[#000000] border-[#333333] hover:border-white/35 text-[#CCCCCC]'
                }`}
              >
                {savedLogoDataUrl ? (
                  <img
                    src={savedLogoDataUrl}
                    alt={t.attachLogoBadge}
                    className="w-4 h-4 rounded object-cover"
                  />
                ) : (
                  <Stamp className="w-3.5 h-3.5 text-[#FFC400]" />
                )}
                <span>{t.attachLogoBadge}</span>
              </button>
              <input
                ref={homeLogoInputRef}
                type="file"
                accept="image/*"
                onChange={handleHomeLogoFileChange}
                className="hidden"
              />
            </div>

            <h2 className="text-lg sm:text-2xl font-extrabold text-white pt-1 truncate">
              {t.navSmartAiEditor}
            </h2>
            <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">
              {t.aiCreatorCardHint}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (onOpenAICreateScreen) {
                onOpenAICreateScreen();
              } else {
                handleSimpleCreateSubmit();
              }
            }}
            className="w-full min-h-[54px] px-5 rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl shadow-[#FFC400]/25 hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
          >
            <Wand2 className="w-5 h-5 shrink-0" />
            <span className="truncate">{t.navSmartAiEditor}</span>
          </button>
        </section>
      </div>

      {/* 2 VIDEO MODES + REMOVE ADS BUTTON */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#FFC400]">
            {t.chooseModeLabel}
          </h2>
          <button
            type="button"
            onClick={onOpenRemoveAds}
            className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer ${
              isAdFree
                ? 'bg-[#2E2A12]/60 border border-[#FFC400]/40 text-[#FFC400]'
                : 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] shadow-md'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{isAdFree ? t.adFreeActiveLabel : t.removeAdsBtn}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {modeCards.map((m) => {
            const active = activeMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                className={`text-start rounded-2xl p-4 sm:p-5 border-2 bg-gradient-to-br ${m.accent} transition-all flex items-start gap-3.5 cursor-pointer ${
                  active
                    ? 'border-[#FFC400] ring-2 ring-[#FFC400]/30 shadow-lg shadow-[#FFC400]/15'
                    : 'border-[#333333] hover:border-white/30'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#000000]/80 border border-[#FFC400]/30 flex items-center justify-center shrink-0">
                  {m.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white truncate">{m.title}</h3>
                    {active && <Check className="w-4 h-4 text-[#FFC400] shrink-0" />}
                  </div>
                  <p className="mt-1 text-xs text-[#CCCCCC] line-clamp-2">{m.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ACTIVE SETUP PREVIEW CARD (no duplicate AI section) */}
      <section className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1 min-w-0 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs text-[#CCCCCC]">{t.currentSetup}</span>
            {activeMode === 'quran' ? (
              <>
                <h3 className="mt-1 text-base sm:text-lg font-bold text-white truncate">
                  {activeSurah.number}.{' '}
                  {preferArabic ? activeSurah.nameArabic : activeSurah.nameTranslit}
                </h3>
                <p className="text-xs text-[#CCCCCC] mt-0.5 truncate">
                  {t.ayahsUnit} {startAyah}–{endAyah} ·{' '}
                  {preferArabic ? activeReciter.nameArabic : activeReciter.name}
                </p>
              </>
            ) : (
              <>
                <h3 className="mt-1 text-base sm:text-lg font-bold text-white truncate">
                  {t.generalCategories[selectedGeneralCategory]}
                </h3>
                <p className="text-xs text-[#CCCCCC] mt-0.5 truncate">{t.modeGeneralDesc}</p>
              </>
            )}
          </div>
          {activeMode === 'quran' ? (
            <span className="font-arabic text-2xl text-[#FFC400] shrink-0">
              {activeSurah.nameArabic}
            </span>
          ) : (
            <Clapperboard className="w-7 h-7 text-[#FFC400] shrink-0" />
          )}
        </div>

        <div className="relative h-24 sm:w-64 rounded-2xl overflow-hidden border border-[#333333] shrink-0">
          <BackgroundThumbnail
            bg={activeBg}
            alt={getBackgroundTitle(activeBg, appLanguage)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end justify-between gap-2 p-2.5">
            <div className="text-xs text-white font-medium truncate">
              {getBackgroundTitle(activeBg, appLanguage)}
            </div>
            <button
              type="button"
              onClick={onLaunchEditor}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFC400] text-[#000000] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.editNow}
            </button>
          </div>
        </div>
      </section>

      <input
        ref={generalMediaRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onUploadGeneralMedia(f);
        }}
      />
      <input
        ref={videoPickerRef}
        type="file"
        accept="video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (!files.length) return;
          if (onUploadGeneralMediaBatch) {
            onUploadGeneralMediaBatch(files);
          } else {
            onUploadGeneralMedia(files[0]);
          }
        }}
      />
      <input
        ref={photoPickerRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (!files.length) return;
          if (onUploadGeneralMediaBatch) {
            onUploadGeneralMediaBatch(files);
          } else {
            onUploadGeneralMedia(files[0]);
          }
        }}
      />

      {/* READY TEMPLATES: Ramadan, Eid, Wedding, Birthday, Motivation, Business */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-white">{t.templates}</h2>
          <span className="text-xs text-[#CCCCCC]">{t.quickTemplatesHint}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TEMPLATES.map((tpl) => {
            const tplCopy = t.templatesData[tpl.id];
            const locked = Boolean(tpl.isPro) && !hasProAccess;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => (locked ? onOpenRemoveAds() : onApplyTemplate(tpl.id))}
                className="group text-start rounded-2xl bg-[#1A1A1A] hover:bg-[#1A1A1A] border border-[#333333] hover:border-[#FFC400]/50 p-4 transition-all flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#FFC400] shrink-0" />
                    <h3 className="text-sm font-semibold text-white truncate">
                      {tplCopy.name}
                    </h3>
                    {locked && (
                      <span className="px-1.5 py-0.5 rounded bg-[#2E2A12] text-[#FFC400] text-[9px] font-bold flex items-center gap-0.5 shrink-0">
                        <Lock className="w-2.5 h-2.5" />
                        {t.premiumLockLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#CCCCCC] line-clamp-1">
                    {tplCopy.subtitle}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#CCCCCC] group-hover:text-[#FFC400] shrink-0 rtl:rotate-180" />
              </button>
            );
          })}
        </div>
      </section>

      {/* MODE 1: QURAN VIDEOS STUDIO */}
      {activeMode === 'quran' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 1. CHOOSE SURAH */}
            <section className="lg:col-span-6 rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">{t.chooseSurah}</h2>
                <span className="text-xs font-mono tabular-nums text-[#CCCCCC]">
                  {t.surahsCountLabel}
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#CCCCCC] absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={surahQuery}
                  onChange={(e) => setSurahQuery(e.target.value)}
                  placeholder={t.searchSurah}
                  className="w-full min-h-[44px] rounded-xl bg-[#000000] border border-white/12 ps-10 pe-4 text-sm text-white placeholder-[#8A8A8A] focus:outline-none focus:border-[#FFC400]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#000000] border border-[#333333] px-3.5 py-2.5 text-xs">
                <span className="text-[#CCCCCC] font-medium">
                  {t.ayahRangeLabel} (
                  {preferArabic ? activeSurah.nameArabic : activeSurah.nameTranslit}):
                </span>
                <div className="flex items-center gap-2">
                  <label className="text-[#CCCCCC]">{t.fromLabel}</label>
                  <input
                    type="number"
                    min={1}
                    max={activeSurah.ayahCount}
                    value={startAyah}
                    onChange={(e) => {
                      const v = Math.max(
                        1,
                        Math.min(activeSurah.ayahCount, Number(e.target.value) || 1),
                      );
                      onSelectSurah(activeSurah.number, v, Math.max(v, endAyah));
                    }}
                    className="w-14 rounded-lg bg-[#1A1A1A] border border-[#333333] px-2 py-1 text-center text-white font-mono tabular-nums"
                  />
                  <label className="text-[#CCCCCC]">{t.toLabel}</label>
                  <input
                    type="number"
                    min={startAyah}
                    max={activeSurah.ayahCount}
                    value={endAyah}
                    onChange={(e) => {
                      const v = Math.max(
                        startAyah,
                        Math.min(
                          activeSurah.ayahCount,
                          Number(e.target.value) || startAyah,
                        ),
                      );
                      onSelectSurah(activeSurah.number, startAyah, v);
                    }}
                    className="w-14 rounded-lg bg-[#1A1A1A] border border-[#333333] px-2 py-1 text-center text-white font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1.5 pe-1">
                {filteredSurahs.map((s) => {
                  const isSelected = s.number === selectedSurah;
                  const isFav = favorites.surahs.includes(s.number);
                  return (
                    <div
                      key={s.number}
                      className={`flex items-center justify-between rounded-xl px-3 py-2.5 border transition-colors ${
                        isSelected
                          ? 'bg-[#2E2A12] border-[#FFC400]'
                          : 'bg-[#000000]/70 border-white/5 hover:border-white/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelectSurah(s.number, 1, Math.min(6, s.ayahCount))
                        }
                        className="flex-1 flex items-center gap-3 text-start min-h-[40px]"
                      >
                        <span className="w-8 h-8 rounded-lg bg-[#1A1A1A] border border-[#333333] text-xs font-mono tabular-nums text-[#FFC400] flex items-center justify-center shrink-0">
                          {s.number}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {preferArabic ? s.nameArabic : s.nameTranslit}
                          </p>
                          <p className="text-xs text-[#CCCCCC] truncate">
                            {preferArabic ? s.nameTranslit : s.nameEnglish} · {s.ayahCount}{' '}
                            {t.ayahsUnit}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-arabic text-lg text-[#FFC400]">
                          {s.nameArabic}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFavSurah(s.number)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#CCCCCC] hover:text-[#FFC400]"
                          aria-label={s.nameTranslit}
                        >
                          <Heart
                            className={`w-4 h-4 ${isFav ? 'fill-[#FFC400] text-[#FFC400]' : ''}`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!surahQuery && (
                <button
                  type="button"
                  onClick={() => setShowAllSurahs(!showAllSurahs)}
                  className="w-full min-h-[44px] rounded-xl bg-[#000000] hover:bg-[#1A1A1A] text-xs font-semibold text-[#FFC400] border border-[#333333] transition-colors"
                >
                  {showAllSurahs ? t.showTop12 : t.browseAll114}
                </button>
              )}
            </section>

            {/* 2. CHOOSE RECITER (54+) */}
            <section className="lg:col-span-6 rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-[#FFC400]" />
                  <h2 className="text-base font-semibold text-white">{t.chooseReciter}</h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#CCCCCC] hidden sm:inline">
                  {t.recitersCountLabel}
                </span>
              </div>

              {/* SMART DOWNLOAD BAR: Pause / Resume + Audio-Only option without any connection text */}
              <div className="rounded-2xl bg-[#000000] border border-[#FFC400]/25 p-3 space-y-2.5">
                {onToggleLowData && (
                  <label className="flex items-center justify-between gap-2 rounded-xl bg-[#1A1A1A] border border-[#333333] px-3 py-2 cursor-pointer">
                    <span className="text-[11px] font-medium text-[#CCCCCC]">
                      {t.downloadAudioOnlyBtn}
                    </span>
                    <input
                      type="checkbox"
                      checked={lowDataMode}
                      onChange={(e) => onToggleLowData(e.target.checked)}
                      className="w-4 h-4 accent-[#FFC400] shrink-0"
                    />
                  </label>
                )}

                {smartDownloadTask &&
                (smartDownloadTask.status === 'downloading' ||
                  smartDownloadTask.status === 'paused') ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-white">
                        {smartDownloadTask.status === 'paused'
                          ? t.downloadPauseBtn
                          : `${t.downloadingAudioLabel} (${smartPct}%)`}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {smartDownloadTask.status === 'downloading' ? (
                          <button
                            type="button"
                            onClick={onPauseSmartDownload}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Pause className="w-3 h-3" />
                            <span>{t.downloadPauseBtn}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={onResumeSmartDownload}
                            className="px-2.5 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>{t.downloadResumeBtn}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-black/60 overflow-hidden border border-[#333333]">
                      <div
                        className="h-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] transition-all duration-200"
                        style={{width: `${smartPct}%`}}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onStartSmartDownload?.(lowDataMode || connectionQuality === 'weak')}
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#222222] border border-[#FFC400]/40 text-xs font-bold text-[#FFC400] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {lowDataMode || connectionQuality === 'weak'
                          ? t.downloadAudioOnlyBtn
                          : t.downloadForOfflineBtn}
                      </span>
                    </button>
                    {!lowDataMode && (
                      <button
                        type="button"
                        onClick={() => onStartSmartDownload?.(true)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] text-[11px] font-semibold text-[#CCCCCC] cursor-pointer"
                      >
                        {t.downloadAudioOnlyBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#CCCCCC] absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={reciterQuery}
                  onChange={(e) => setReciterQuery(e.target.value)}
                  placeholder={t.searchReciter}
                  className="w-full min-h-[44px] rounded-xl bg-[#000000] border border-white/12 ps-10 pe-4 text-sm text-white placeholder-[#8A8A8A] focus:outline-none focus:border-[#FFC400]"
                />
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1.5 pe-1">
                {filteredReciters.map((r) => {
                  const isSelected = r.id === selectedReciterId;
                  const isFav = favorites.reciters.includes(r.id);
                  const isPlaying = previewReciterId === r.id;
                  return (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between rounded-xl px-3 py-2.5 border transition-colors ${
                        isSelected
                          ? 'bg-[#2E2A12] border-[#FFC400]'
                          : 'bg-[#000000]/70 border-white/5 hover:border-white/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectReciter(r.id)}
                        className="flex-1 text-start min-w-0 pe-2"
                      >
                        <p className="text-sm font-semibold text-white truncate">
                          {preferArabic ? r.nameArabic : r.name}
                        </p>
                        <p className="text-xs text-[#CCCCCC] truncate">
                          {preferArabic ? r.name : r.nameArabic} · {t.styles[r.style]}
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleReciterPreview(r.id)}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#1A1A1A] border border-[#333333] text-[#FFC400] hover:bg-[#222222]"
                          aria-label={r.name}
                        >
                          {isPlaying ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavReciter(r.id)}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#CCCCCC] hover:text-[#FFC400]"
                          aria-label={r.name}
                        >
                          <Heart
                            className={`w-4 h-4 ${isFav ? 'fill-[#FFC400] text-[#FFC400]' : ''}`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!reciterQuery && (
                <button
                  type="button"
                  onClick={() => setShowAllReciters(!showAllReciters)}
                  className="w-full min-h-[44px] rounded-xl bg-[#000000] hover:bg-[#1A1A1A] text-xs font-semibold text-[#FFC400] border border-[#333333] transition-colors"
                >
                  {showAllReciters ? t.showFeaturedReciters : t.viewAllReciters}
                </button>
              )}
            </section>
          </div>
        </>
      )}

      {/* MODE 2: GENERAL VIDEOS STUDIO */}
      {activeMode === 'general' && (
        <section className="rounded-3xl bg-[#1A1A1A] border border-[#333333] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">{t.generalStudioTitle}</h2>
              <p className="text-xs text-[#CCCCCC]">{t.generalStudioDesc}</p>
            </div>
            <button
              type="button"
              onClick={() => generalMediaRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-[#FFC400] text-[#000000] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t.uploadPhotoVideoBtn}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {GENERAL_VIDEO_PRESETS.map((preset) => {
              const selected = selectedGeneralCategory === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectGeneralCategory(preset.id)}
                  className={`rounded-2xl p-3.5 border text-center space-y-1.5 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#2E2A12] border-[#FFC400] ring-2 ring-[#FFC400]/30'
                      : 'bg-[#000000] border-[#333333] hover:border-white/30'
                  }`}
                >
                  <div className="text-2xl">{preset.emoji}</div>
                  <p className="text-xs font-bold text-white">
                    {t.generalCategories[preset.id]}
                  </p>
                  <p className="text-[10px] font-mono text-[#FFC400]">
                    {preset.aspectRatio}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* SHARED: CHOOSE BACKGROUND (108 Diverse Categorized Scenes) */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#FFC400]" />
              <h2 className="text-base font-semibold text-white">
                {t.chooseBackground} ({BACKGROUNDS.length})
              </h2>
            </div>
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="min-h-[40px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#2E224A] border border-[#FFC400]/40 text-xs font-bold text-[#FFC400] shrink-0 cursor-pointer"
              >
                {t.navLibrary}
              </button>
            )}
          </div>
          <span className="text-xs text-[#CCCCCC]">{t.scenesHint}</span>
        </div>

        {/* Category Filter Tabs + Quick Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setBgCategory('All')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                bgCategory === 'All'
                  ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                  : 'bg-[#1A1A1A] text-[#CCCCCC] border-[#333333] hover:border-white/25'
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
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors flex items-center gap-1.5 cursor-pointer ${
                    bgCategory === cat.id
                      ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                      : 'bg-[#1A1A1A] text-[#CCCCCC] border-[#333333] hover:border-white/25'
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
            <Search className="w-3.5 h-3.5 text-[#CCCCCC] absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bgQuery}
              onChange={(e) => setBgQuery(e.target.value)}
              placeholder={t.searchBackgroundPlaceholder}
              className="w-full min-h-[36px] rounded-xl bg-[#1A1A1A] border border-white/12 ps-8 pe-3 text-xs text-white placeholder-[#8A8A8A] focus:outline-none focus:border-[#FFC400]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {filteredBackgrounds.map((bg, idx) => {
            const isSelected = bg.id === selectedBackgroundId;
            const title = getBackgroundTitle(bg, appLanguage);
            return (
              <React.Fragment key={bg.id}>
                <button
                  type="button"
                  onClick={() => onSelectBackground(bg.id)}
                  className={`group relative h-32 sm:h-36 rounded-2xl overflow-hidden border-2 transition-all text-start cursor-pointer ${
                    isSelected
                      ? 'border-[#FFC400] ring-2 ring-[#FFC400]/30'
                      : 'border-[#333333] hover:border-white/30'
                  }`}
                >
                  <BackgroundThumbnail
                    bg={bg}
                    alt={title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-2.5">
                    <span className="text-xs font-semibold text-white leading-tight line-clamp-1">
                      {title}
                    </span>
                    <span className="text-[11px] text-[#CCCCCC]">
                      {t.categories[bg.category]}
                    </span>
                  </div>
                </button>
                {!isAdFree && (idx + 1) % 6 === 0 && (
                  <NativeAdCard
                    appLanguage={appLanguage}
                    isAdFree={isAdFree}
                    variant="home"
                    onClick={onOpenRemoveAds}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {bgCategory === 'All' && !bgQuery.trim() && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setShowAllBgs((v) => !v)}
              className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#FFC400]/40 text-sm font-bold text-[#FFC400] cursor-pointer"
            >
              {showAllBgs
                ? t.showLessBackgroundsBtn
                : t.showAllBackgroundsBtn.replace('{n}', String(BACKGROUNDS.length))}
            </button>
          </div>
        )}
      </section>

      {/* RECENT SAVED PROJECTS (FROM INDEXEDDB / MY WORKS) */}
      {(savedProjects.length > 0 || (drafts.length > 0 && !onOpenSavedProject)) && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FFC400]" />
              <h2 className="text-base font-semibold text-white">{t.recentDrafts}</h2>
            </div>
            <span className="text-xs text-[#CCCCCC]">{t.savedAuto}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedProjects.length > 0
              ? savedProjects.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[#1A1A1A] border border-[#333333] p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSavedProject?.(item.id)}
                      className="flex items-center gap-3 flex-1 text-start min-w-0 cursor-pointer"
                    >
                      {item.thumbnailDataUrl ? (
                        <img
                          src={item.thumbnailDataUrl}
                          alt={item.title}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#333333]"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#2E2A12] border border-[#FFC400]/30 flex items-center justify-center shrink-0">
                          <Film className="w-5 h-5 text-[#FFC400]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#CCCCCC] mt-0.5 font-mono">
                          {item.aspectRatio} · {Math.max(1, Math.round(item.durationSec))}s
                          {item.clipCount > 0 ? ` · ${item.clipCount}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedProject?.(item.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-red-300 hover:bg-red-950/40 cursor-pointer"
                      aria-label={t.removeBtn}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              : drafts.map((draft) => (
                  <div
                    key={draft.id}
                    className="rounded-2xl bg-[#1A1A1A] border border-[#333333] p-3.5 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadDraft(draft)}
                      className="flex-1 text-start min-w-0"
                    >
                      <p className="text-sm font-semibold text-white truncate">
                        {draft.title}
                      </p>
                      <p className="text-xs text-[#CCCCCC] mt-0.5">
                        {draft.aspectRatio} · {draft.segments.length}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(draft.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-red-300 hover:bg-red-950/40"
                      aria-label={t.removeBtn}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
          </div>
        </section>
      )}

      {/* ADMOB BANNER AD AT BOTTOM OF HOME */}
      <AdMobBanner
        appLanguage={appLanguage}
        isAdFree={isAdFree}
        onOpenRemoveAds={onOpenRemoveAds}
      />
    </div>
  );
};
