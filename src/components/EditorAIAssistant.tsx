import React, {useState} from 'react';
import {
  Check,
  Copy,
  FileText,
  Hash,
  Languages,
  Loader2,
  Mic,
  Music,
  PenLine,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import {getUIStrings} from '../data/i18n';
import {useVoiceAndTextPrompt} from '../hooks/useVoiceAndTextPrompt';
import type {LanguageCode} from '../types/atlas';
import {
  fetchWithRetry,
  LIMITED_CONNECTION_MESSAGE,
  RETRY_BUTTON_LABEL,
} from '../utils/networkResilience';
import {ProBadge} from './ProBadge';

type QuickCardId =
  | 'titles'
  | 'description'
  | 'captions'
  | 'music'
  | 'enhance'
  | 'voice';

interface MusicSuggestion {
  name: string;
  mood: string;
  searchTerm: string;
}

interface EditorAIAssistantProps {
  appLanguage: LanguageCode;
  isOnline: boolean;
  isApplying: boolean;
  errorMsg?: string | null;
  aiNote?: string | null;
  projectTitle: string;
  projectMode?: string;
  captionLines: string[];
  aiActionBusy?: 'script' | 'translate' | 'voice' | null;
  hasProAccess?: boolean;
  onOpenProModal?: () => void;
  onApplyCommand: (payload: {
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => Promise<boolean>;
  onApplyTitle?: (newTitle: string) => void;
  onWriteScript?: () => void;
  onTranslateVideo?: () => void;
  onReadVoice?: () => void;
  onOpenAudioLibrary?: () => void;
  onEnhanceColors?: () => void;
}

const QUICK_EXAMPLES = [
  'Change background to sea',
  'Add French translation',
  'Make text bigger',
];

export const EditorAIAssistant: React.FC<EditorAIAssistantProps> = ({
  appLanguage,
  isOnline,
  isApplying,
  errorMsg = null,
  aiNote = null,
  projectTitle,
  projectMode = 'general',
  captionLines,
  aiActionBusy = null,
  hasProAccess = false,
  onOpenProModal,
  onApplyCommand,
  onApplyTitle,
  onWriteScript,
  onTranslateVideo,
  onReadVoice,
  onOpenAudioLibrary,
  onEnhanceColors,
}) => {
  const t = getUIStrings(appLanguage);
  const [open, setOpen] = useState(false);
  const [selectedCard, setSelectedCard] = useState<QuickCardId | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [helperBusy, setHelperBusy] = useState(false);
  const [helperError, setHelperError] = useState<string | null>(null);
  const [suggestedTitles, setSuggestedTitles] = useState<string[]>([]);
  const [suggestedDesc, setSuggestedDesc] = useState<{
    description: string;
    hashtags: string[];
  } | null>(null);
  const [suggestedMusic, setSuggestedMusic] = useState<MusicSuggestion[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [appliedFeedback, setAppliedFeedback] = useState<string | null>(null);

  const voiceText = useVoiceAndTextPrompt(appLanguage, isOnline);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // clipboard blocked in some embedded contexts
    }
  };

  const showQuickFeedback = (msg: string) => {
    setAppliedFeedback(msg);
    window.setTimeout(() => setAppliedFeedback((prev) => (prev === msg ? null : prev)), 2500);
  };

  const callQuickHelper = async (action: 'titles' | 'description' | 'music') => {
    if (!isOnline) {
      setHelperError(LIMITED_CONNECTION_MESSAGE);
      return;
    }
    setHelperError(null);
    setHelperBusy(true);
    try {
      const res = await fetchWithRetry(
        '/api/ai/quick-helper',
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            action,
            title: projectTitle,
            lines: captionLines,
            language: appLanguage,
            mode: projectMode,
          }),
        },
        {retries: 3, timeoutMs: 10_000},
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || LIMITED_CONNECTION_MESSAGE);
      if (action === 'titles') {
        setSuggestedTitles(Array.isArray(data.titles) ? data.titles : []);
      } else if (action === 'description') {
        setSuggestedDesc({
          description: String(data.description || ''),
          hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
        });
      } else if (action === 'music') {
        setSuggestedMusic(Array.isArray(data.suggestions) ? data.suggestions : []);
      }
    } catch {
      setHelperError(LIMITED_CONNECTION_MESSAGE);
    } finally {
      setHelperBusy(false);
    }
  };

  const handleCardTap = (id: QuickCardId) => {
    if (!hasProAccess) {
      onOpenProModal?.();
      return;
    }
    setSelectedCard(id);
    setHelperError(null);
    if (id === 'titles') {
      void callQuickHelper('titles');
    } else if (id === 'description') {
      void callQuickHelper('description');
    } else if (id === 'music') {
      void callQuickHelper('music');
    }
  };

  const handleSubmit = async () => {
    if (!hasProAccess) {
      onOpenProModal?.();
      return;
    }
    setLocalError(null);
    const payload = await voiceText.prepareSubmission();
    if (!payload) return;
    const ok = await onApplyCommand(payload);
    if (ok) {
      voiceText.setPrompt('');
      showQuickFeedback('تم تطبيق التعديل بنجاح ✨');
    }
  };

  const handleClose = () => {
    voiceText.stopVoiceCapture();
    setOpen(false);
  };

  const quickCards: Array<{
    id: QuickCardId;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'titles',
      title: 'اقترح عنوان للفيديو',
      subtitle: 'عناوين جذابة جاهزة للتطبيق',
      icon: <FileText className="w-4 h-4 text-[#FFC400]" />,
    },
    {
      id: 'description',
      title: 'كتابة وصف وهاشتاغات',
      subtitle: 'وصف احترافي مع هاشتاغات مناسبة',
      icon: <Hash className="w-4 h-4 text-[#FFC400]" />,
    },
    {
      id: 'captions',
      title: 'إنشاء كلمات / ترجمة تلقائية',
      subtitle: 'كتابة سكربت أو ترجمة فورية',
      icon: <Languages className="w-4 h-4 text-[#FFC400]" />,
    },
    {
      id: 'music',
      title: 'اقترح موسيقى مناسبة',
      subtitle: 'أجواء وموسيقى تليق بالفيديو',
      icon: <Music className="w-4 h-4 text-[#FFC400]" />,
    },
    {
      id: 'enhance',
      title: 'حسّن الفيديو / ألوان',
      subtitle: 'تحسين الألوان والإضاءة السينمائية',
      icon: <SlidersHorizontal className="w-4 h-4 text-[#FFC400]" />,
    },
    {
      id: 'voice',
      title: 'قراءة النص بالصوت (Parole IA)',
      subtitle: 'تحويل كلمات الفيديو لتعليق صوتي',
      icon: <Volume2 className="w-4 h-4 text-[#FFC400]" />,
    },
  ];

  return (
    <>
      {/* Floating Round AI Assistant Button at bottom-right of video preview area, above toolbar */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label="مساعد IA"
        title="مساعد IA"
        className="absolute bottom-2 right-2.5 z-40 flex flex-col items-center gap-0.5 cursor-pointer group active:scale-95 transition-transform"
      >
        <span className="w-11 h-11 rounded-full bg-[#1A1A1A] border-2 border-[#FFC400] text-[#FFC400] shadow-lg shadow-black/75 flex items-center justify-center group-hover:bg-[#2E2A12] transition-colors">
          <Sparkles className="w-5 h-5" />
        </span>
        <span className="px-1.5 py-[1px] rounded bg-black/80 border border-[#FFC400]/40 text-[9px] font-bold text-[#FFC400] leading-tight whitespace-nowrap shadow">
          مساعد IA
        </span>
      </button>

      {/* Bottom Drawer Panel inside Editor */}
      {open && (
        <div
          onClick={handleClose}
          className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-[2px] flex items-end justify-center"
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[82dvh] rounded-t-3xl bg-[#1A1A1A] border-t border-x border-[#FFC400]/45 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Drag Handle + Header */}
            <div className="shrink-0 pt-2 pb-2.5 px-4 border-b border-[#333333]">
              <div className="w-10 h-1 rounded-full bg-[#333333] mx-auto mb-2.5" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#2E2A12] border border-[#FFC400]/45 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#FFC400]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-[#FFC400] truncate">
                      مساعد IA ✨
                    </h3>
                    <p className="text-[11px] text-[#CCCCCC] truncate">
                      {t.editorAiHint}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="إغلاق مساعد IA"
                  className="w-8 h-8 rounded-full bg-[#222222] border border-[#333333] hover:border-[#FFC400]/60 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-safe">
              {appliedFeedback && (
                <div className="px-3 py-2 rounded-xl bg-[#2E2A12] border border-[#FFC400]/50 text-xs font-bold text-[#FFC400] flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{appliedFeedback}</span>
                </div>
              )}

              {aiNote && !appliedFeedback && (
                <div className="px-3 py-2 rounded-xl bg-[#2E2A12] border border-[#FFC400]/35 text-[11px] font-medium text-[#FFC400]">
                  {aiNote}
                </div>
              )}

              {/* Quick AI Options Cards Grid */}
              <div className="grid grid-cols-1 gap-2">
                {quickCards.map((card) => {
                  const isSelected = selectedCard === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleCardTap(card.id)}
                      className={`w-full rounded-2xl bg-[#222222] border p-2.5 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#FFC400]'
                          : 'border-[#333333] hover:border-[#FFC400]/55'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-[#2E2A12] border border-[#FFC400]/30 flex items-center justify-center shrink-0">
                        {card.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-bold text-white truncate">
                            {card.title}
                          </span>
                          {!hasProAccess && <ProBadge locked compact />}
                        </div>
                        <div className="text-[11px] text-[#CCCCCC] truncate">
                          {card.subtitle}
                        </div>
                      </div>
                      {isSelected && helperBusy && (
                        <Loader2 className="w-4 h-4 text-[#FFC400] animate-spin shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Panel for Selected Option */}
              {selectedCard && (
                <div className="rounded-2xl bg-[#222222] border border-[#FFC400]/45 p-3 space-y-2.5">
                  {helperError && (
                    <div className="rounded-xl bg-amber-950/50 border border-amber-400/50 p-2.5 space-y-2">
                      <p className="text-xs font-semibold text-amber-200 leading-relaxed">
                        {helperError}
                      </p>
                      {(selectedCard === 'titles' ||
                        selectedCard === 'description' ||
                        selectedCard === 'music') && (
                        <button
                          type="button"
                          disabled={helperBusy}
                          onClick={() => void callQuickHelper(selectedCard)}
                          className="px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                        >
                          {RETRY_BUTTON_LABEL}
                        </button>
                      )}
                    </div>
                  )}

                  {selectedCard === 'titles' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FFC400]">
                          عناوين مقترحة
                        </span>
                        <button
                          type="button"
                          disabled={helperBusy}
                          onClick={() => void callQuickHelper('titles')}
                          className="text-[11px] font-semibold text-[#FFC400] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          إعادة الاقتراح
                        </button>
                      </div>
                      {helperBusy ? (
                        <div className="flex items-center gap-2 text-xs text-[#CCCCCC] py-2">
                          <Loader2 className="w-4 h-4 text-[#FFC400] animate-spin" />
                          <span>جاري اقتراح عناوين مناسبة...</span>
                        </div>
                      ) : (
                        suggestedTitles.map((title, idx) => (
                          <div
                            key={`${title}-${idx}`}
                            className="flex items-center gap-2 rounded-xl bg-[#1A1A1A] border border-[#333333] p-2"
                          >
                            <span className="flex-1 text-xs text-white leading-snug">
                              {title}
                            </span>
                            {onApplyTitle && (
                              <button
                                type="button"
                                onClick={() => {
                                  onApplyTitle(title);
                                  showQuickFeedback('تم تحديث عنوان الفيديو');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[10px] font-extrabold shrink-0 cursor-pointer"
                              >
                                تطبيق
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void copyText(title, `t-${idx}`)}
                              aria-label="نسخ العنوان"
                              className="w-7 h-7 rounded-lg bg-[#222222] border border-[#333333] text-[#CCCCCC] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              {copiedKey === `t-${idx}` ? (
                                <Check className="w-3.5 h-3.5 text-[#FFC400]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {selectedCard === 'description' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FFC400]">
                          الوصف والهاشتاغات
                        </span>
                        <button
                          type="button"
                          disabled={helperBusy}
                          onClick={() => void callQuickHelper('description')}
                          className="text-[11px] font-semibold text-[#FFC400] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          إعادة التوليد
                        </button>
                      </div>
                      {helperBusy ? (
                        <div className="flex items-center gap-2 text-xs text-[#CCCCCC] py-2">
                          <Loader2 className="w-4 h-4 text-[#FFC400] animate-spin" />
                          <span>جاري كتابة الوصف والهاشتاغات...</span>
                        </div>
                      ) : (
                        suggestedDesc && (
                          <div className="space-y-2">
                            <p className="text-xs text-white leading-relaxed bg-[#1A1A1A] border border-[#333333] rounded-xl p-2.5">
                              {suggestedDesc.description}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {suggestedDesc.hashtags.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 rounded-lg bg-[#2E2A12] border border-[#FFC400]/30 text-[11px] font-semibold text-[#FFC400]"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  `${suggestedDesc.description}\n\n${suggestedDesc.hashtags.join(' ')}`,
                                  'desc-all',
                                )
                              }
                              className="w-full min-h-[38px] rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {copiedKey === 'desc-all' ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  <span>تم النسخ</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4" />
                                  <span>نسخ الوصف والهاشتاغات</span>
                                </>
                              )}
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {selectedCard === 'captions' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={aiActionBusy !== null}
                        onClick={() => {
                          onWriteScript?.();
                          setOpen(false);
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {aiActionBusy === 'script' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                        <span>{t.aiWriteScriptBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={aiActionBusy !== null}
                        onClick={() => {
                          onTranslateVideo?.();
                          setOpen(false);
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] border border-[#FFC400]/55 text-[#FFC400] text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {aiActionBusy === 'translate' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Languages className="w-4 h-4" />
                        )}
                        <span>{t.aiTranslateVideoBtn}</span>
                      </button>
                    </div>
                  )}

                  {selectedCard === 'music' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FFC400]">
                          اقتراحات موسيقى وأجواء
                        </span>
                        <button
                          type="button"
                          disabled={helperBusy}
                          onClick={() => void callQuickHelper('music')}
                          className="text-[11px] font-semibold text-[#FFC400] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          اقتراحات أخرى
                        </button>
                      </div>
                      {helperBusy ? (
                        <div className="flex items-center gap-2 text-xs text-[#CCCCCC] py-2">
                          <Loader2 className="w-4 h-4 text-[#FFC400] animate-spin" />
                          <span>جاري اختيار أنسب الأجواء الصوتية...</span>
                        </div>
                      ) : (
                        <>
                          {suggestedMusic.map((item, idx) => (
                            <div
                              key={`${item.name}-${idx}`}
                              className="rounded-xl bg-[#1A1A1A] border border-[#333333] p-2.5 flex items-start justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-[#CCCCCC]">
                                  {item.mood}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded bg-[#2E2A12] border border-[#FFC400]/30 text-[10px] text-[#FFC400] shrink-0">
                                {item.searchTerm}
                              </span>
                            </div>
                          ))}
                          {onOpenAudioLibrary && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpen(false);
                                onOpenAudioLibrary();
                              }}
                              className="w-full min-h-[38px] rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Music className="w-4 h-4" />
                              <span>فتح مكتبة الصوت والموسيقى</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {selectedCard === 'enhance' && (
                    <div className="space-y-2">
                      <p className="text-xs text-[#CCCCCC]">
                        تطبيق فلتر ألوان وتباين سينمائي متوازن فوراً على الفيديو.
                      </p>
                      <button
                        type="button"
                        disabled={isApplying}
                        onClick={() => {
                          if (onEnhanceColors) {
                            onEnhanceColors();
                            showQuickFeedback('تم تحسين ألوان الفيديو');
                          } else {
                            void onApplyCommand({
                              prompt: 'Enhance video colors with warm cinematic contrast and balanced lighting',
                            });
                          }
                        }}
                        className="w-full min-h-[40px] rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {isApplying ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Wand2 className="w-4 h-4" />
                        )}
                        <span>تطبيق التحسين التلقائي</span>
                      </button>
                    </div>
                  )}

                  {selectedCard === 'voice' && (
                    <div className="space-y-2">
                      <p className="text-xs text-[#CCCCCC]">
                        توليد تعليق صوتي بالذكاء الاصطناعي من كلمات الفيديو وإضافته مباشرة للتايملاين.
                      </p>
                      <button
                        type="button"
                        disabled={aiActionBusy === 'voice'}
                        onClick={() => {
                          onReadVoice?.();
                          setOpen(false);
                        }}
                        className="w-full min-h-[40px] rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        {aiActionBusy === 'voice' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                        <span>{t.aiVoiceReadBtn}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Original Restored Voice + Text Free-Form AI Editor Section */}
              <div className="rounded-2xl bg-[#222222] border border-[#333333] p-3 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="w-3.5 h-3.5 text-[#FFC400]" />
                  <span className="text-xs font-bold text-white">
                    {t.editorAiTitle}
                  </span>
                </div>

                {/* Voice + Text Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={voiceText.toggleSpeak}
                    disabled={isApplying}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      voiceText.isListening
                        ? 'bg-red-600 border-red-300 text-white animate-pulse'
                        : voiceText.inputMode === 'voice'
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#1A1A1A] border-[#333333] hover:border-[#FFC400]/60 text-white'
                    }`}
                  >
                    {voiceText.isListening ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>{t.stopListeningBtn}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-[#FFC400]" />
                        <span>{t.speakBtn}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={voiceText.selectWriteMode}
                    disabled={isApplying}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      voiceText.inputMode === 'write'
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#1A1A1A] border-[#333333] hover:border-[#FFC400]/60 text-white'
                    }`}
                  >
                    <PenLine className="w-3.5 h-3.5 text-[#FFC400]" />
                    <span>{t.writeBtn}</span>
                  </button>
                </div>

                {voiceText.isListening && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-red-950/60 border border-red-400/40 text-[11px] font-bold text-red-100 flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-red-300 animate-pulse shrink-0" />
                    <span>{t.listeningStatus}</span>
                  </div>
                )}

                {voiceText.isTranscribing && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#1A1A1A] border border-[#FFC400]/40 text-[11px] font-bold text-[#FFC400] flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>{t.transcribingStatus}</span>
                  </div>
                )}

                <textarea
                  ref={voiceText.textareaRef}
                  rows={2}
                  value={voiceText.prompt}
                  onChange={(e) => {
                    voiceText.setPrompt(e.target.value);
                    if (voiceText.voiceError) voiceText.setVoiceError(null);
                    if (localError) setLocalError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  placeholder={t.editorAiPlaceholder}
                  className="w-full rounded-xl bg-[#000000] border border-[#333333] focus:border-[#FFC400] px-3 py-2 text-xs text-white placeholder-[#8A8A8A] outline-none resize-none"
                />

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EXAMPLES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => voiceText.setPrompt(ex)}
                      className="px-2 py-1 rounded-lg bg-[#1A1A1A] border border-[#333333] hover:border-[#FFC400]/60 text-[10px] text-[#CCCCCC] cursor-pointer"
                    >
                      {ex}
                    </button>
                  ))}
                </div>

                {(voiceText.voiceError || localError || errorMsg) && (
                  <p className="text-[11px] font-semibold text-red-300">
                    {voiceText.voiceError || localError || errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isApplying || voiceText.isTranscribing}
                  className="w-full min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg disabled:opacity-60 cursor-pointer"
                >
                  {isApplying ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.editorAiApplyingMsg}</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      <span>{t.editorAiApplyBtn}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
