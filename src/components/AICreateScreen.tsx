import React, {useRef, useState} from 'react';
import {
  ArrowRight,
  Check,
  Loader2,
  Mic,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Square,
  Stamp,
  Wand2,
} from 'lucide-react';
import {getUIStrings} from '../data/i18n';
import {useVoiceAndTextPrompt} from '../hooks/useVoiceAndTextPrompt';
import type {AIVideoType, LanguageCode} from '../types/atlas';
import {
  LIMITED_CONNECTION_MESSAGE,
  RETRY_BUTTON_LABEL,
} from '../utils/networkResilience';
import {ProBadge} from './ProBadge';

interface AICreateScreenProps {
  appLanguage: LanguageCode;
  isOnline: boolean;
  isConnectionLimited?: boolean;
  onRecheckConnection?: () => Promise<boolean> | void;
  savedLogoDataUrl?: string | null;
  aiCreatingStatus?: string | null;
  aiCreatingError?: string | null;
  hasProAccess?: boolean;
  aiDailyCount?: number;
  aiDailyLimit?: number;
  onOpenProModal?: () => void;
  onBackHome: () => void;
  onUploadHomeLogo: (dataUrl: string, fileName: string) => void;
  onRunSimpleAICreator: (payload: {
    videoType: AIVideoType;
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => Promise<void>;
  onOpenAIModal?: () => void;
}

export const AICreateScreen: React.FC<AICreateScreenProps> = ({
  appLanguage,
  isOnline,
  isConnectionLimited = false,
  onRecheckConnection,
  savedLogoDataUrl = null,
  aiCreatingStatus = null,
  aiCreatingError = null,
  hasProAccess = false,
  aiDailyCount = 0,
  aiDailyLimit = 3,
  onOpenProModal,
  onBackHome,
  onUploadHomeLogo,
  onRunSimpleAICreator,
  onOpenAIModal,
}) => {
  const t = getUIStrings(appLanguage);
  const preferArabic = appLanguage === 'ar' || appLanguage === 'ur';
  const voiceText = useVoiceAndTextPrompt(appLanguage, isOnline);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [selectedAiType, setSelectedAiType] = useState<AIVideoType | null>(null);
  const [typeSelectionError, setTypeSelectionError] = useState<string | null>(null);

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

  const handleSubmit = async () => {
    if (!hasProAccess && aiDailyCount >= aiDailyLimit) {
      onOpenProModal?.();
      return;
    }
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

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUploadHomeLogo(String(reader.result || ''), file.name);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-2xl mx-auto w-full pb-36 md:pb-14 space-y-5">
      {/* Top Bar: Back to الرئيسية + Title */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            voiceText.stopVoiceCapture();
            onBackHome();
          }}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] hover:border-[#FFC400]/60 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowRight className={`w-4 h-4 text-[#FFC400] ${preferArabic ? '' : 'rotate-180'}`} />
          <span>{preferArabic ? 'الرئيسية' : t.navHome}</span>
        </button>

        {onOpenAIModal && (
          <button
            type="button"
            onClick={onOpenAIModal}
            className="min-h-[40px] px-3 rounded-xl bg-[#2E2A12] border border-[#FFC400]/45 hover:border-[#FFC400] text-[#FFC400] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{preferArabic ? 'خيارات متقدمة' : 'Advanced AI'}</span>
            {!hasProAccess && <ProBadge locked compact />}
          </button>
        )}
      </div>

      {/* Daily Free Quota Banner */}
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#1A1A1A] border border-[#333333] px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sparkles className="w-4 h-4 text-[#FFC400] shrink-0" />
          <span>
            {hasProAccess
              ? 'إنشاء غير محدود مفعّل'
              : `المحاولات المجانية اليوم: ${Math.max(0, aiDailyLimit - aiDailyCount)}/${aiDailyLimit} متبقية`}
          </span>
        </div>
        {hasProAccess ? (
          <ProBadge />
        ) : (
          <button
            type="button"
            onClick={() => onOpenProModal?.()}
            className="inline-flex items-center gap-1 cursor-pointer"
          >
            <ProBadge locked />
            <span className="text-[10px] font-bold text-[#FFC400]">غير محدود</span>
          </button>
        )}
      </div>

      {/* Non-blocking limited-connection notice (*6 / *3 / offline) */}
      {(!isOnline || isConnectionLimited) && (
        <div
          dir="rtl"
          className="rounded-2xl bg-amber-950/50 border border-amber-400/55 px-3.5 py-2.5 flex items-center justify-between gap-2.5"
        >
          <p className="text-xs font-bold text-amber-200 leading-relaxed">
            {LIMITED_CONNECTION_MESSAGE}
          </p>
          {onRecheckConnection && (
            <button
              type="button"
              onClick={() => void onRecheckConnection()}
              className="px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-extrabold shrink-0 cursor-pointer"
            >
              {RETRY_BUTTON_LABEL}
            </button>
          )}
        </div>
      )}

      {/* Standalone AI Video Creation Screen (Black & Gold) */}
      <section className="w-full rounded-3xl bg-gradient-to-br from-[#2E2A12] via-[#1A1A1A] to-[#0A0A0A] border border-[#FFC400]/50 p-5 sm:p-6 shadow-2xl shadow-[#FFC400]/10 space-y-5">
        <div className="flex items-start justify-between gap-3 min-w-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#2E2A12] border border-[#FFC400]/45 flex items-center justify-center shrink-0">
              <Sparkles className="w-6 h-6 text-[#FFC400]" />
            </div>
            <div className="space-y-1 min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold text-[#FFC400] truncate">
                {t.navSmartAiEditor}
              </h1>
              <p className="text-xs sm:text-sm text-[#CCCCCC] leading-relaxed">
                {t.aiCreatorCardHint}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            className={`min-h-[36px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
              savedLogoDataUrl
                ? 'bg-[#2E2A12] border-[#FFC400]/70 text-[#FFC400]'
                : 'bg-[#000000] border-[#333333] hover:border-[#FFC400]/55 text-[#CCCCCC]'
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
            ref={logoInputRef}
            type="file"
            accept="image/*"
            onChange={handleLogoFileChange}
            className="hidden"
          />
        </div>

        {/* 4 Video Type Cards */}
        <div className="space-y-2 min-w-0">
          <p className="text-xs font-bold text-[#FFC400]">
            {preferArabic ? 'اختر نوع الفيديو أولاً:' : 'Choose video type first:'}
          </p>
          <div
            className="grid grid-cols-2 gap-2.5"
            role="radiogroup"
            aria-label={preferArabic ? 'نوع الفيديو' : 'Video type'}
          >
            {aiVideoTypeCards.map((card) => {
              const isSelected = selectedAiType === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={Boolean(aiCreatingStatus)}
                  onClick={() => {
                    setSelectedAiType(card.id);
                    setTypeSelectionError(null);
                  }}
                  className={`min-h-[64px] px-3 py-3 rounded-2xl border-2 text-start flex items-center gap-2.5 transition-all cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-[#2E2A12] border-[#FFC400] text-white shadow-lg shadow-[#FFC400]/20 ring-1 ring-[#FFC400]/60'
                      : 'bg-[#222222] border-[#333333] hover:border-[#FFC400]/55 text-white'
                  }`}
                >
                  <span className="text-xl sm:text-2xl shrink-0 leading-none" aria-hidden="true">
                    {card.emoji}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold leading-snug min-w-0">
                    {card.label}
                  </span>
                  {isSelected && (
                    <Check className="w-4 h-4 text-[#FFC400] shrink-0 ms-auto" />
                  )}
                </button>
              );
            })}
          </div>
          {typeSelectionError && (
            <p className="text-xs font-semibold text-amber-300">{typeSelectionError}</p>
          )}
        </div>

        {/* Voice + Text Prompt Box */}
        <div className="space-y-2.5 min-w-0">
          <div
            className={`relative w-full rounded-2xl bg-[#000000] border-2 transition-colors ${
              voiceText.isListening
                ? 'border-[#FFC400] ring-2 ring-red-500/40'
                : 'border-[#FFC400]/35 focus-within:border-[#FFC400]'
            }`}
          >
            <button
              type="button"
              onClick={voiceText.selectWriteMode}
              disabled={Boolean(aiCreatingStatus)}
              aria-label={t.writeBtn}
              title={t.writeBtn}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer disabled:opacity-50 ${
                voiceText.inputMode === 'write' && !voiceText.isListening
                  ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] shadow-sm'
                  : 'bg-[#1A1A1A] border-[#333333] hover:border-[#FFC400]/60 text-[#FFC400]'
              }`}
            >
              <Pencil className="w-5 h-5" />
            </button>

            <textarea
              ref={voiceText.textareaRef}
              rows={3}
              inputMode="text"
              dir={preferArabic ? 'rtl' : 'auto'}
              value={voiceText.prompt}
              onChange={(e) => {
                voiceText.setPrompt(e.target.value);
                if (voiceText.voiceError) voiceText.setVoiceError(null);
              }}
              onFocus={() => voiceText.setInputMode('write')}
              placeholder={
                activeAiTypeCard
                  ? activeAiTypeCard.placeholder
                  : preferArabic
                    ? 'اختر نوع الفيديو أعلاه ثم اكتب فكرتك أو تكلم...'
                    : 'Select a video type above, then write or speak your idea...'
              }
              className="w-full min-h-[104px] bg-transparent rounded-2xl pr-16 pl-16 py-4 text-sm sm:text-base text-white placeholder-[#8A8A8A] outline-none resize-none leading-relaxed"
            />

            <button
              type="button"
              onClick={voiceText.toggleSpeak}
              disabled={Boolean(aiCreatingStatus)}
              aria-label={voiceText.isListening ? t.stopListeningBtn : t.speakBtn}
              title={voiceText.isListening ? t.stopListeningBtn : t.speakBtn}
              className={`absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-11 h-11 rounded-xl flex items-center justify-center border transition-all cursor-pointer disabled:opacity-50 ${
                voiceText.isListening
                  ? 'bg-red-600 border-red-300 text-white shadow-lg shadow-red-600/40 animate-pulse'
                  : voiceText.inputMode === 'voice'
                    ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] shadow-sm'
                    : 'bg-[#1A1A1A] border-[#333333] hover:border-[#FFC400]/60 text-[#FFC400]'
              }`}
            >
              {voiceText.isListening ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <Mic className="w-5 h-5" />
              )}
            </button>
          </div>

          {voiceText.isListening && (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-950/60 border border-red-400/50 text-xs sm:text-sm font-bold text-red-100 flex items-center justify-center gap-2.5">
              <span className="flex items-end gap-1 h-4" aria-hidden="true">
                <span className="w-1 h-2 bg-[#FFC400] rounded-full animate-bounce" />
                <span className="w-1 h-4 bg-red-300 rounded-full animate-pulse" />
                <span className="w-1 h-2.5 bg-[#FFC400] rounded-full animate-bounce [animation-delay:150ms]" />
              </span>
              <span>{t.listeningStatus}</span>
            </div>
          )}

          {voiceText.isTranscribing && (
            <div className="px-3.5 py-2 rounded-xl bg-[#1A1A1A] border border-[#FFC400]/40 text-xs font-bold text-[#FFC400] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{t.transcribingStatus}</span>
            </div>
          )}

          {(voiceText.voiceError || aiCreatingError) && (
            <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 px-3 py-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-amber-200 leading-relaxed">
                {voiceText.voiceError || aiCreatingError}
              </p>
              <button
                type="button"
                disabled={Boolean(aiCreatingStatus)}
                onClick={() => {
                  if (onRecheckConnection) void onRecheckConnection();
                  void handleSubmit();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
              >
                {RETRY_BUTTON_LABEL}
              </button>
            </div>
          )}

          {aiCreatingStatus && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#2E2A12] border border-[#FFC400]/50 text-xs font-bold text-[#FFC400] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{aiCreatingStatus}</span>
            </div>
          )}
        </div>

        {/* Main Generate Button */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={Boolean(aiCreatingStatus) || voiceText.isTranscribing}
          className="w-full min-h-[56px] px-5 rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl shadow-[#FFC400]/25 hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer"
        >
          {aiCreatingStatus ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin shrink-0" />
              <span className="truncate">{aiCreatingStatus}</span>
            </>
          ) : (
            <>
              <Wand2 className="w-5 h-5 shrink-0" />
              <span className="truncate">{t.createVideoSimpleBtn}</span>
            </>
          )}
        </button>
      </section>
    </div>
  );
};
