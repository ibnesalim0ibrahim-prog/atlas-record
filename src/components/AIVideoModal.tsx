import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  AudioWaveform,
  Camera,
  Clock,
  Copy,
  Crop,
  Film,
  FlipHorizontal,
  Gauge,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Mic,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Smile,
  Snowflake,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  FILTERS,
  getBackgroundTitle,
  recommendBackgroundForTopic,
  TEMPLATES,
} from '../data/backgrounds';
import {getUIStrings} from '../data/i18n';
import {getSurahByNumber} from '../data/surahs';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import {BackgroundThumbnail} from './BackgroundThumbnail';
import {
  InstagramBadgeIcon,
  PlatformRatioSelector,
  TikTokBadgeIcon,
  YouTubeBadgeIcon,
  type PlatformRatioId,
} from './PlatformRatioSelector';
import type {
  AIVideoType,
  AspectRatio,
  BackgroundCategory,
  BackgroundId,
  CanvasBgMode,
  CutoutModeId,
  EaseCurveId,
  EffectId,
  FilterId,
  LanguageCode,
  LogoPosition,
  MaskShapeId,
  StickerType,
  TemplateId,
  TextAnimationId,
  TransitionId,
  VoiceEffectId,
} from '../types/atlas';

export interface AICompositionResult {
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  reciterId: string;
  backgroundId: BackgroundId;
  filterId: FilterId;
  aspectRatio: AspectRatio;
  textColor: '#FFFFFF' | '#C4B5FD' | '#F5F5F5';
  stickers: StickerType[];
  title: string;
  note: string;
  subtitleLanguage?: LanguageCode;
  includeLogo?: boolean;
  transition?: TransitionId;
  customVisualUrl?: string | null;
  customVisualKind?: 'image' | 'video' | null;
  customPhotoUrls?: string[];
  customVideoDurationSec?: number;
  customAudioUrl?: string | null;
  customAudioName?: string | null;
  customAudioDurationSec?: number;
  customLogoUrl?: string | null;
  logoPosition?: LogoPosition;
  // Editor toolbar settings carried from AI Modal
  effectId?: EffectId;
  playbackSpeed?: number;
  reversed?: boolean;
  muted?: boolean;
  audioVolume?: number;
  enhance?: boolean;
  stabilize?: boolean;
  voiceEnhance?: boolean;
  voiceEffect?: VoiceEffectId;
  maskId?: MaskShapeId;
  cutoutMode?: CutoutModeId;
  easeCurve?: EaseCurveId;
  opacity?: number;
  rotation?: 0 | 90 | 180 | 270;
  flipH?: boolean;
  flipV?: boolean;
  cropZoom?: number;
  canvasBgMode?: CanvasBgMode;
  textAnimation?: TextAnimationId;
  targetDurationSec?: number;
  aiSmartCut?: boolean;
  duplicateClip?: boolean;
  freezeEnd?: boolean;
  customScriptLines?: string[];
  translatedLines?: string[];
  customVoiceUrl?: string | null;
  customVoiceName?: string | null;
  // Phase 3: Multi-type AI creator fields
  videoType?: AIVideoType;
  voiceOverScript?: string;
  voiceName?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
  voiceStyle?: string;
  musicMood?: string;
  productName?: string;
  hook?: string;
  benefits?: string[];
  cta?: string;
  trendingStyle?: string;
  captions?: string[];
  hashtags?: string[];
}

interface AIVideoModalProps {
  open: boolean;
  onClose: () => void;
  appLanguage: LanguageCode;
  isOnline: boolean;
  onApplyPlan: (plan: AICompositionResult) => Promise<void>;
}

interface AIEditSettings {
  aspectRatio: AspectRatio;
  canvasBgMode: CanvasBgMode;
  backgroundId: BackgroundId;
  filterId: FilterId;
  effectId: EffectId;
  playbackSpeed: number;
  reversed: boolean;
  muted: boolean;
  audioVolume: number;
  enhance: boolean;
  stabilize: boolean;
  voiceEnhance: boolean;
  voiceEffect: VoiceEffectId;
  maskId: MaskShapeId;
  cutoutMode: CutoutModeId;
  easeCurve: EaseCurveId;
  opacity: number;
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  cropZoom: number;
  textAnimation: TextAnimationId;
  textColor: '#FFFFFF' | '#C4B5FD' | '#F5F5F5';
  stickersEnabled: boolean;
  targetDurationSec: number;
  aiSmartCut: boolean;
  duplicateClip: boolean;
  freezeEnd: boolean;
}

const MAX_DURATION_SEC = 10800; // 3 hours

type SmartFormatPresetId =
  | 'reels'
  | 'shorts'
  | 'tiktok'
  | 'youtube_long'
  | 'ultra_long'
  | 'custom';

function formatSmartDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const DEFAULT_AI_SETTINGS: AIEditSettings = {
  aspectRatio: '9:16',
  canvasBgMode: 'photo',
  backgroundId: 'mountains',
  filterId: 'warm-gold',
  effectId: 'none',
  playbackSpeed: 1,
  reversed: false,
  muted: false,
  audioVolume: 0.9,
  enhance: false,
  stabilize: false,
  voiceEnhance: false,
  voiceEffect: 'none',
  maskId: 'none',
  cutoutMode: 'none',
  easeCurve: 'linear',
  opacity: 1,
  rotation: 0,
  flipH: false,
  flipV: false,
  cropZoom: 1,
  textAnimation: 'fade',
  textColor: '#C4B5FD',
  stickersEnabled: true,
  targetDurationSec: 60,
  aiSmartCut: false,
  duplicateClip: false,
  freezeEnd: false,
};

function fileToBase64(file: File): Promise<{base64: string; dataUrl: string}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      resolve({base64, dataUrl});
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

function probeMediaDuration(url: string, kind: 'audio' | 'video'): Promise<number | undefined> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = 'metadata';
    const done = (val?: number) => {
      el.onloadedmetadata = null;
      el.onerror = null;
      resolve(val && Number.isFinite(val) && val > 0 ? Number(val.toFixed(1)) : undefined);
    };
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(undefined);
    el.src = url;
    window.setTimeout(() => done(undefined), 2500);
  });
}

export const AIVideoModal: React.FC<AIVideoModalProps> = ({
  open,
  onClose,
  appLanguage,
  isOnline,
  onApplyPlan,
}) => {
  const t = getUIStrings(appLanguage);
  const [mode, setMode] = useState<'auto' | 'custom'>('auto');
  const [prompt, setPrompt] = useState(t.quickPrompts[0]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Dark pro editor AI settings + Undo/Redo history
  const [settings, setSettings] = useState<AIEditSettings>(DEFAULT_AI_SETTINGS);
  const undoRef = useRef<AIEditSettings[]>([]);
  const redoRef = useRef<AIEditSettings[]>([]);
  const [historyCounts, setHistoryCounts] = useState({undo: 0, redo: 0});
  const [activeAiTool, setActiveAiTool] = useState<string>('none');
  const [aiBgCategory, setAiBgCategory] = useState<'All' | BackgroundCategory>('All');
  const [userPickedBg, setUserPickedBg] = useState(false);
  const [showClipRows, setShowClipRows] = useState(true);
  const [formatPreset, setFormatPreset] = useState<SmartFormatPresetId>('reels');
  const [selectedPlatformId, setSelectedPlatformId] = useState<PlatformRatioId>('ig_reels');
  const [customHours, setCustomHours] = useState(0);
  const [customMinutes, setCustomMinutes] = useState(1);
  const [customSeconds, setCustomSeconds] = useState(0);

  // Live preview Play / Mute inside AI Modal
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setPrompt(t.quickPrompts[0]);
  }, [appLanguage, t.quickPrompts]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const id = window.setTimeout(() => setFeedbackMsg(null), 2000);
    return () => window.clearTimeout(id);
  }, [feedbackMsg]);

  // Uploaded media shared across Auto & Custom AI modes
  const [photoDataUrls, setPhotoDataUrls] = useState<string[]>([]);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string>('');
  const [videoDurationSec, setVideoDurationSec] = useState<number | undefined>(undefined);

  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioName, setAudioName] = useState<string>('');
  const [audioDurationSec, setAudioDurationSec] = useState<number | undefined>(undefined);

  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoName, setLogoName] = useState<string>('');
  const [customNotes, setCustomNotes] = useState<string>('');

  const [aiActionBusy, setAiActionBusy] = useState<'script' | 'translate' | 'voice' | null>(null);
  const [generatedScriptLines, setGeneratedScriptLines] = useState<string[] | null>(null);
  const [generatedTranslatedLines, setGeneratedTranslatedLines] = useState<string[] | null>(null);
  const [generatedVoiceUrl, setGeneratedVoiceUrl] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const aiSuggestedBg = recommendBackgroundForTopic(
    `${prompt} ${customNotes}`.trim(),
    'quran',
  );

  useEffect(() => {
    if (userPickedBg) return;
    setSettings((prev) =>
      prev.backgroundId === aiSuggestedBg.id
        ? prev
        : {...prev, backgroundId: aiSuggestedBg.id},
    );
  }, [aiSuggestedBg.id, userPickedBg]);

  const updateSettings = (updater: (prev: AIEditSettings) => AIEditSettings) => {
    setSettings((prev) => {
      const next = updater(prev);
      if (next !== prev) {
        undoRef.current = [...undoRef.current.slice(-20), prev];
        redoRef.current = [];
        setHistoryCounts({undo: undoRef.current.length, redo: 0});
      }
      return next;
    });
  };

  const handleUndo = () => {
    const prevSnap = undoRef.current[undoRef.current.length - 1];
    if (!prevSnap) return;
    undoRef.current = undoRef.current.slice(0, -1);
    redoRef.current = [...redoRef.current, settings];
    setHistoryCounts({undo: undoRef.current.length, redo: redoRef.current.length});
    setSettings(prevSnap);
    setFeedbackMsg(t.undoBtn);
  };

  const handleRedo = () => {
    const nextSnap = redoRef.current[redoRef.current.length - 1];
    if (!nextSnap) return;
    redoRef.current = redoRef.current.slice(0, -1);
    undoRef.current = [...undoRef.current, settings];
    setHistoryCounts({undo: undoRef.current.length, redo: redoRef.current.length});
    setSettings(nextSnap);
    setFeedbackMsg(t.redoBtn);
  };

  useEffect(() => {
    if (!open) {
      setPreviewPlaying(false);
      previewAudioRef.current?.pause();
      return;
    }
  }, [open]);

  useEffect(() => {
    const vid = previewVideoRef.current;
    if (vid) {
      vid.muted = settings.muted || Boolean(audioDataUrl);
      vid.playbackRate = Math.max(0.25, Math.min(4, settings.playbackSpeed));
      if (previewPlaying) vid.play().catch(() => {});
      else vid.pause();
    }
    if (audioDataUrl) {
      if (!previewAudioRef.current || previewAudioRef.current.dataset.src !== audioDataUrl) {
        previewAudioRef.current?.pause();
        const aud = new Audio(audioDataUrl);
        aud.dataset.src = audioDataUrl;
        aud.loop = true;
        previewAudioRef.current = aud;
      }
      previewAudioRef.current.muted = settings.muted;
      previewAudioRef.current.volume = settings.audioVolume;
      previewAudioRef.current.playbackRate = Math.max(0.25, Math.min(4, settings.playbackSpeed));
      if (previewPlaying && !settings.muted) previewAudioRef.current.play().catch(() => {});
      else previewAudioRef.current.pause();
    } else {
      previewAudioRef.current?.pause();
    }
  }, [previewPlaying, audioDataUrl, settings.muted, settings.audioVolume, settings.playbackSpeed]);

  const swipe = useSwipeSheet(onClose);

  if (!open) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    setErrorMsg(null);
    const converted = await Promise.all(files.map((f) => fileToBase64(f)));
    setPhotoDataUrls((prev) => [...prev, ...converted.map((c) => c.dataUrl)]);
    if (!photoBase64 && converted[0]) {
      setPhotoBase64(converted[0].base64);
      setPhotoMime(files[0].type || 'image/jpeg');
    }
    setPhotoName(
      files.length === 1
        ? files[0].name
        : `${files.length} ${t.photosSelectedSuffix}`,
    );
    setShowClipRows(true);
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    const url = URL.createObjectURL(file);
    setAudioDataUrl(url);
    setAudioName(file.name);
    const dur = await probeMediaDuration(url, 'audio');
    setAudioDurationSec(dur);
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setVideoName(file.name);
    const dur = await probeMediaDuration(url, 'video');
    setVideoDurationSec(dur);
    if (dur) {
      const clamped = Math.max(4, Math.min(MAX_DURATION_SEC, Math.round(dur)));
      setFormatPreset('custom');
      setCustomHours(Math.floor(clamped / 3600));
      setCustomMinutes(Math.floor((clamped % 3600) / 60));
      setCustomSeconds(clamped % 60);
      updateSettings((prev) => ({
        ...prev,
        targetDurationSec: clamped,
      }));
    }
    setShowClipRows(true);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const {dataUrl} = await fileToBase64(file);
    setLogoDataUrl(dataUrl);
    setLogoName(file.name);
  };

  const resolvedCustomVisualUrl = videoUrl ? videoUrl : photoDataUrls[0] || null;
  const resolvedCustomVisualKind: 'image' | 'video' | null = videoUrl
    ? 'video'
    : photoDataUrls.length > 0
      ? 'image'
      : null;

  const settingsPayload: Partial<AICompositionResult> = {
    effectId: settings.effectId,
    playbackSpeed: settings.playbackSpeed,
    reversed: settings.reversed,
    muted: settings.muted,
    audioVolume: settings.audioVolume,
    enhance: settings.enhance,
    stabilize: settings.stabilize,
    voiceEnhance: settings.voiceEnhance,
    voiceEffect: settings.voiceEffect,
    maskId: settings.maskId,
    cutoutMode: settings.cutoutMode,
    easeCurve: settings.easeCurve,
    opacity: settings.opacity,
    rotation: settings.rotation,
    flipH: settings.flipH,
    flipV: settings.flipV,
    cropZoom: settings.cropZoom,
    canvasBgMode: settings.canvasBgMode,
    textAnimation: settings.textAnimation,
    targetDurationSec: settings.targetDurationSec,
    aiSmartCut: settings.aiSmartCut,
    duplicateClip: settings.duplicateClip,
    freezeEnd: settings.freezeEnd,
    customScriptLines: generatedScriptLines || undefined,
    translatedLines: generatedTranslatedLines || undefined,
    customVoiceUrl: generatedVoiceUrl || undefined,
    customVoiceName: generatedVoiceUrl ? t.aiVoiceReadBtn : undefined,
  };

  const handleWriteScriptAI = async () => {
    if (!isOnline) {
      setErrorMsg(t.enterPromptError);
      return;
    }
    setAiActionBusy('script');
    setErrorMsg(null);
    try {
      const topic = prompt.trim() || customNotes.trim() || t.heroTitle;
      const res = await fetch('/api/ai/write-script', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({topic, language: appLanguage}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.enterPromptError);
      const lines: string[] = Array.isArray(data.lines) ? data.lines : [];
      setGeneratedScriptLines(lines);
      if (lines.length > 0) {
        const joined = lines.join('\n');
        setPrompt(joined);
        setCustomNotes(joined);
      }
      setFeedbackMsg(data.title || t.aiWriteScriptBtn);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleTranslateVideoAI = async () => {
    if (!isOnline) {
      setErrorMsg(t.enterPromptError);
      return;
    }
    setAiActionBusy('translate');
    setErrorMsg(null);
    setFeedbackMsg(t.aiTranslatingMsg);
    try {
      const sourceLines =
        generatedScriptLines && generatedScriptLines.length > 0
          ? generatedScriptLines
          : (prompt.trim() || customNotes.trim() || t.heroTitle)
              .split(/\n+/)
              .filter(Boolean);
      const res = await fetch('/api/ai/translate-video', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({lines: sourceLines, targetLanguage: appLanguage}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.enterPromptError);
      const translated: string[] = Array.isArray(data.translatedLines) ? data.translatedLines : [];
      setGeneratedTranslatedLines(translated);
      if (translated.length > 0) {
        setCustomNotes(translated.join('\n'));
      }
      setFeedbackMsg(t.aiTranslateVideoBtn);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleVoiceReadAI = async () => {
    if (!isOnline) {
      setErrorMsg(t.enterPromptError);
      return;
    }
    setAiActionBusy('voice');
    setErrorMsg(null);
    setFeedbackMsg(t.aiVoiceGeneratingMsg);
    try {
      const text =
        (generatedScriptLines && generatedScriptLines.join('. ')) ||
        prompt.trim() ||
        customNotes.trim() ||
        t.heroTitle;
      const res = await fetch('/api/ai/tts-read', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text, language: appLanguage}),
      });
      const data = await res.json();
      if (!res.ok || !data.audioBase64) throw new Error(data.error || t.enterPromptError);
      const bin = atob(data.audioBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], {type: data.mimeType || 'audio/wav'});
      const wavUrl = URL.createObjectURL(blob);
      setGeneratedVoiceUrl(wavUrl);
      setAudioDataUrl(wavUrl);
      setAudioName(t.aiVoiceReadBtn);
      const dur = await probeMediaDuration(wavUrl, 'audio');
      setAudioDurationSec(dur);
      setFeedbackMsg(t.voiceOverSavedMsg);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleGenerateAuto = async () => {
    if (!prompt.trim() && !videoUrl && photoDataUrls.length === 0 && !audioDataUrl) {
      setErrorMsg(t.enterPromptError);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setPreviewPlaying(false);

    try {
      if (!isOnline) {
        const lower = prompt.toLowerCase();
        const surahNumber =
          lower.includes('maryam') || prompt.includes('مريم')
            ? 19
            : lower.includes('mulk') || prompt.includes('الملك')
              ? 67
              : lower.includes('rahman') || prompt.includes('الرحمن')
                ? 55
                : lower.includes('duha') || prompt.includes('الضحى')
                  ? 93
                  : lower.includes('qadr') || prompt.includes('القدر')
                    ? 97
                    : 1;
        const info = getSurahByNumber(surahNumber);
        await onApplyPlan({
          surahNumber,
          startAyah: 1,
          endAyah: Math.min(6, info.ayahCount),
          reciterId: 'mishary-rashid',
          backgroundId: settings.backgroundId,
          filterId: settings.filterId,
          aspectRatio: settings.aspectRatio,
          textColor: settings.textColor,
          stickers: settings.stickersEnabled ? ['bismillah', 'surah-badge'] : [],
          title:
            appLanguage === 'ar' || appLanguage === 'ur'
              ? info.nameArabic
              : info.nameTranslit,
          note: t.aiReadyToExportBanner,
          customVisualUrl: resolvedCustomVisualUrl,
          customVisualKind: resolvedCustomVisualKind,
          customPhotoUrls: photoDataUrls,
          customVideoDurationSec: videoDurationSec,
          customAudioUrl: audioDataUrl,
          customAudioName: audioName || null,
          customAudioDurationSec: audioDurationSec,
          customLogoUrl: logoDataUrl,
          ...settingsPayload,
        });
        onClose();
        return;
      }

      const res = await fetch('/api/ai/auto-compose', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          prompt: prompt.trim() || customNotes || t.quickPrompts[0],
          preferredAspectRatio: settings.aspectRatio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.enterPromptError);
      }

      await onApplyPlan({
        surahNumber: data.surahNumber,
        startAyah: data.startAyah,
        endAyah: data.endAyah,
        reciterId: data.reciterId,
        backgroundId: userPickedBg ? settings.backgroundId : data.backgroundId || aiSuggestedBg.id,
        filterId: settings.filterId !== 'warm-gold' ? settings.filterId : data.filterId,
        aspectRatio: settings.aspectRatio || data.aspectRatio,
        textColor: settings.textColor || data.textColor,
        stickers: settings.stickersEnabled ? data.stickers : [],
        title: data.title,
        note: data.directorNote,
        customVisualUrl: resolvedCustomVisualUrl,
        customVisualKind: resolvedCustomVisualKind,
        customPhotoUrls: photoDataUrls,
        customVideoDurationSec: videoDurationSec,
        customAudioUrl: audioDataUrl,
        customAudioName: audioName || null,
        customAudioDurationSec: audioDurationSec,
        customLogoUrl: logoDataUrl,
        ...settingsPayload,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCustom = async () => {
    setLoading(true);
    setErrorMsg(null);
    setPreviewPlaying(false);

    try {
      if (!isOnline) {
        await onApplyPlan({
          surahNumber: 55,
          startAyah: 1,
          endAyah: 5,
          reciterId: 'islam-sobhi',
          backgroundId: settings.backgroundId,
          filterId: settings.filterId,
          aspectRatio: settings.aspectRatio,
          textColor: settings.textColor,
          stickers: settings.stickersEnabled ? ['surah-badge'] : [],
          title: t.aiCustomMode,
          note: t.aiReadyToExportBanner,
          customVisualUrl: resolvedCustomVisualUrl,
          customVisualKind: resolvedCustomVisualKind,
          customPhotoUrls: photoDataUrls,
          customVideoDurationSec: videoDurationSec,
          customAudioUrl: audioDataUrl,
          customAudioName: audioName || null,
          customAudioDurationSec: audioDurationSec,
          customLogoUrl: logoDataUrl,
          logoPosition: 'top-right',
          ...settingsPayload,
        });
        onClose();
        return;
      }

      const res = await fetch('/api/ai/custom-analyze', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          imageBase64: photoBase64 || undefined,
          imageMimeType: photoMime || undefined,
          audioName: audioName || undefined,
          videoName: videoName || undefined,
          userNotes: customNotes || undefined,
          hasLogo: !!logoDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t.enterPromptError);
      }

      await onApplyPlan({
        surahNumber: data.surahNumber,
        startAyah: data.startAyah,
        endAyah: data.endAyah,
        reciterId: data.reciterId,
        backgroundId: userPickedBg ? settings.backgroundId : aiSuggestedBg.id,
        filterId: settings.filterId !== 'warm-gold' ? settings.filterId : data.filterId,
        aspectRatio: settings.aspectRatio,
        textColor: settings.textColor || data.textColor,
        stickers: settings.stickersEnabled ? data.stickers : [],
        title: data.title,
        note: data.moodSummary,
        customVisualUrl: resolvedCustomVisualUrl,
        customVisualKind: resolvedCustomVisualKind,
        customPhotoUrls: photoDataUrls,
        customVideoDurationSec: videoDurationSec,
        customAudioUrl: audioDataUrl,
        customAudioName: audioName || null,
        customAudioDurationSec: audioDurationSec,
        customLogoUrl: logoDataUrl,
        logoPosition: data.logoPosition,
        ...settingsPayload,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setLoading(false);
    }
  };

  const toggleAiTool = (id: string) => {
    setActiveAiTool((cur) => (cur === id ? 'none' : id));
  };

  const row1Tools = [
    {id: 'canvas', label: t.canvas, icon: <LayoutGrid className="w-4 h-4" />, active: activeAiTool === 'canvas', onClick: () => toggleAiTool('canvas')},
    {id: 'audio', label: t.audioTool, icon: <AudioWaveform className="w-4 h-4" />, active: Boolean(audioDataUrl), onClick: () => audioInputRef.current?.click()},
    {id: 'sticker', label: t.stickersTool, icon: <Smile className="w-4 h-4" />, active: settings.stickersEnabled, onClick: () => { updateSettings((s) => ({...s, stickersEnabled: !s.stickersEnabled})); setFeedbackMsg(t.stickersTool); }},
    {id: 'text', label: t.textTool, icon: <TypeIcon className="w-4 h-4" />, active: activeAiTool === 'text', onClick: () => toggleAiTool('text')},
    {id: 'effects', label: t.effectsTool, icon: <Wand2 className="w-4 h-4" />, active: activeAiTool === 'effects' || settings.effectId !== 'none', onClick: () => toggleAiTool('effects')},
    {id: 'filter', label: t.filtersTool, icon: <Sparkles className="w-4 h-4" />, active: activeAiTool === 'filter', onClick: () => toggleAiTool('filter')},
    {id: 'pip', label: t.pipTool, icon: <ImagePlus className="w-4 h-4" />, active: photoDataUrls.length > 0, onClick: () => photoInputRef.current?.click()},
  ];

  const row2Tools = [
    {id: 'duration', label: t.durationTool, icon: <Clock className="w-4 h-4" />, active: activeAiTool === 'duration', onClick: () => toggleAiTool('duration')},
    {id: 'split', label: t.splitClipTool, icon: <Scissors className="w-4 h-4" />, active: settings.aiSmartCut, onClick: () => { updateSettings((s) => ({...s, aiSmartCut: !s.aiSmartCut})); setFeedbackMsg(t.splitClipTool); }},
    {id: 'delete', label: t.eraseClipTool, icon: <Trash2 className="w-4 h-4" />, active: false, onClick: () => { setVideoUrl(null); setVideoName(''); setPhotoDataUrls([]); setPhotoName(''); setFeedbackMsg(t.eraseClipTool); }},
    {id: 'volume', label: t.volumeTool, icon: <Volume2 className="w-4 h-4" />, active: activeAiTool === 'volume', onClick: () => toggleAiTool('volume')},
    {id: 'bg', label: t.bgTool, icon: <ImageIcon className="w-4 h-4" />, active: activeAiTool === 'bg', onClick: () => toggleAiTool('bg')},
    {id: 'speed', label: t.speedTool, icon: <Gauge className="w-4 h-4" />, active: activeAiTool === 'speed' || settings.playbackSpeed !== 1, onClick: () => toggleAiTool('speed')},
    {id: 'animation', label: t.animationTool, icon: <Sparkles className="w-4 h-4" />, active: activeAiTool === 'animation', onClick: () => toggleAiTool('animation')},
    {id: 'aicut', label: t.aiCutTool, icon: <Scissors className="w-4 h-4" />, active: settings.aiSmartCut, onClick: () => { updateSettings((s) => ({...s, aiSmartCut: !s.aiSmartCut})); setFeedbackMsg(t.aiCutTool); }},
    {id: 'voiceboost', label: t.voiceEnhanceTool, icon: <Mic className="w-4 h-4" />, active: settings.voiceEnhance, onClick: () => { updateSettings((s) => ({...s, voiceEnhance: !s.voiceEnhance})); setFeedbackMsg(t.voiceEnhanceTool); }},
    {id: 'crop', label: t.cropTool, icon: <Crop className="w-4 h-4" />, active: activeAiTool === 'crop' || settings.cropZoom > 1, onClick: () => toggleAiTool('crop')},
    {id: 'flip', label: t.flipTool, icon: <FlipHorizontal className="w-4 h-4" />, active: settings.flipH || settings.flipV, onClick: () => { updateSettings((s) => ({...s, flipH: !s.flipH})); setFeedbackMsg(t.flipTool); }},
  ];

  const row3Tools = [
    {id: 'enhance', label: t.enhanceTool, icon: <Wand2 className="w-4 h-4" />, active: settings.enhance, onClick: () => { updateSettings((s) => ({...s, enhance: !s.enhance})); setFeedbackMsg(t.enhanceTool); }},
    {id: 'stabilize', label: t.stabilizeTool, icon: <SlidersHorizontal className="w-4 h-4" />, active: settings.stabilize, onClick: () => { updateSettings((s) => ({...s, stabilize: !s.stabilize})); setFeedbackMsg(t.stabilizeTool); }},
    {id: 'cutout', label: t.cutoutTool, icon: <Scissors className="w-4 h-4" />, active: settings.cutoutMode !== 'none', onClick: () => toggleAiTool('cutout')},
    {id: 'mask', label: t.maskTool, icon: <LayoutGrid className="w-4 h-4" />, active: settings.maskId !== 'none', onClick: () => toggleAiTool('mask')},
    {id: 'templates', label: t.templatesTool, icon: <LayoutGrid className="w-4 h-4" />, active: activeAiTool === 'templates', onClick: () => toggleAiTool('templates')},
    {id: 'opacity', label: t.opacityTool, icon: <SlidersHorizontal className="w-4 h-4" />, active: activeAiTool === 'opacity' || settings.opacity < 1, onClick: () => toggleAiTool('opacity')},
    {id: 'replace', label: t.replaceTool, icon: <ArrowLeftRight className="w-4 h-4" />, active: false, onClick: () => videoInputRef.current?.click()},
    {id: 'voicefx', label: t.voiceEffectsTool, icon: <AudioWaveform className="w-4 h-4" />, active: settings.voiceEffect !== 'none', onClick: () => toggleAiTool('voicefx')},
    {id: 'duplicate', label: t.duplicateBtn, icon: <Copy className="w-4 h-4" />, active: settings.duplicateClip, onClick: () => { updateSettings((s) => ({...s, duplicateClip: !s.duplicateClip})); setFeedbackMsg(t.duplicateBtn); }},
    {id: 'rotate', label: t.rotateTool, icon: <RotateCw className="w-4 h-4" />, active: settings.rotation !== 0, onClick: () => { updateSettings((s) => ({...s, rotation: (((s.rotation + 90) % 360) as 0 | 90 | 180 | 270)})); setFeedbackMsg(t.rotateTool); }},
    {id: 'freeze', label: t.freezeTool, icon: <Snowflake className="w-4 h-4" />, active: settings.freezeEnd, onClick: () => { updateSettings((s) => ({...s, freezeEnd: !s.freezeEnd})); setFeedbackMsg(t.freezeTool); }},
    {id: 'capture', label: t.captureTool, icon: <Camera className="w-4 h-4" />, active: false, onClick: () => setFeedbackMsg(t.captureTool)},
    {id: 'reverse', label: t.reverseTool, icon: <RotateCcw className="w-4 h-4" />, active: settings.reversed, onClick: () => { updateSettings((s) => ({...s, reversed: !s.reversed})); setFeedbackMsg(t.reverseTool); }},
    {id: 'ease', label: t.easeTool, icon: <SlidersHorizontal className="w-4 h-4" />, active: settings.easeCurve !== 'linear', onClick: () => toggleAiTool('ease')},
  ];

  const applySmartFormatPreset = (preset: SmartFormatPresetId) => {
    setFormatPreset(preset);
    if (preset === 'reels') {
      setSelectedPlatformId('ig_reels');
      const reelsDur =
        settings.targetDurationSec >= 30 && settings.targetDurationSec <= 90
          ? settings.targetDurationSec
          : 60;
      updateSettings((s) => ({...s, aspectRatio: '9:16', targetDurationSec: reelsDur}));
      setFeedbackMsg(`${t.platformRatioReels} · ${formatSmartDuration(reelsDur)}`);
      return;
    }
    if (preset === 'shorts') {
      setSelectedPlatformId('yt_shorts');
      updateSettings((s) => ({...s, aspectRatio: '9:16', targetDurationSec: 60}));
      setFeedbackMsg(`${t.platformRatioShorts} · 01:00`);
      return;
    }
    if (preset === 'tiktok') {
      setSelectedPlatformId('tiktok');
      updateSettings((s) => ({...s, aspectRatio: '9:16', targetDurationSec: 60}));
      setFeedbackMsg(`${t.platformRatioTiktok} · 01:00`);
      return;
    }
    if (preset === 'youtube_long') {
      setSelectedPlatformId('yt_long');
      updateSettings((s) => ({...s, aspectRatio: '16:9', targetDurationSec: 600}));
      setFeedbackMsg(`${t.platformRatioYoutubeLong} · 10:00`);
      return;
    }
    if (preset === 'ultra_long') {
      setSelectedPlatformId('yt_long');
      updateSettings((s) => ({...s, aspectRatio: '16:9', targetDurationSec: MAX_DURATION_SEC}));
      setFeedbackMsg(`${t.presetUltraLongTitle} · 03:00:00`);
      return;
    }
    const totalCustom = Math.max(
      4,
      Math.min(MAX_DURATION_SEC, customHours * 3600 + customMinutes * 60 + customSeconds),
    );
    updateSettings((s) => ({...s, targetDurationSec: totalCustom}));
    setFeedbackMsg(`${t.presetCustomTitle} · ${formatSmartDuration(totalCustom)}`);
  };

  const applyCustomHMS = (h: number, m: number, sec: number) => {
    const safeH = Math.max(0, Math.min(3, Math.floor(h) || 0));
    const safeM = safeH >= 3 ? 0 : Math.max(0, Math.min(59, Math.floor(m) || 0));
    const safeS = safeH >= 3 ? 0 : Math.max(0, Math.min(59, Math.floor(sec) || 0));
    setCustomHours(safeH);
    setCustomMinutes(safeM);
    setCustomSeconds(safeS);
    const total = Math.max(4, Math.min(MAX_DURATION_SEC, safeH * 3600 + safeM * 60 + safeS));
    setFormatPreset('custom');
    updateSettings((s) => ({...s, targetDurationSec: total}));
  };

  const activeBgPreview =
    BACKGROUNDS.find((b) => b.id === settings.backgroundId) || BACKGROUNDS[0];
  const activeFilterObj =
    FILTERS.find((f) => f.id === settings.filterId) || FILTERS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.navSmartAiEditor}
    >
      <div
        style={swipe.sheetStyle}
        className="w-full sm:max-w-2xl bg-[#1A1A1A] border border-[#333333] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[94dvh] pb-safe flex flex-col overflow-hidden"
      >
        {/* Mobile swipe-down grabber */}
        <div
          {...swipe.handleProps}
          className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#222222] touch-none cursor-grab"
        >
          <div className="w-12 h-1.5 rounded-full bg-white/30" />
        </div>
        {/* TOP BAR (#111111): Close | Undo / Redo / Play / Red-Pink + / Mute */}
        <div
          {...swipe.handleProps}
          className="flex items-center justify-between gap-2 px-3 py-2.5 bg-[#222222] border-b border-[#333333] touch-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FFC400] to-[#EAB308] flex items-center justify-center text-[#000000] shrink-0">
              <Wand2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">{t.navSmartAiEditor}</h2>
              <p className="text-[10px] text-[#FFC400] truncate">{t.fastExportBadge}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyCounts.undo === 0}
              aria-label={t.undoBtn}
              className="w-8 h-8 rounded-full bg-[#222222] text-white flex items-center justify-center disabled:opacity-35"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyCounts.redo === 0}
              aria-label={t.redoBtn}
              className="w-8 h-8 rounded-full bg-[#222222] text-white flex items-center justify-center disabled:opacity-35"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewPlaying((p) => !p)}
              aria-label={previewPlaying ? t.stopBtn : t.previewBtn}
              className="w-8 h-8 rounded-full bg-white text-[#000000] flex items-center justify-center"
            >
              {previewPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ms-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              aria-label={t.addMediaBtn}
              className="w-9 h-9 rounded-full bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] shadow-md flex items-center justify-center"
            >
              <Plus className="w-4 h-4 stroke-[2.8]" />
            </button>
            <button
              type="button"
              onClick={() => updateSettings((s) => ({...s, muted: !s.muted}))}
              aria-label={t.muteLabel}
              className={`w-8 h-8 rounded-full flex items-center justify-center ${
                settings.muted ? 'bg-red-700 text-white' : 'bg-[#222222] text-white'
              }`}
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#222222] hover:bg-[#333333] text-white/80 flex items-center justify-center"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hidden Device File Inputs */}
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handlePhotoUpload}
          className="hidden"
        />
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          onChange={handleAudioUpload}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*"
          onChange={handleVideoUpload}
          className="hidden"
        />
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          onChange={handleLogoUpload}
          className="hidden"
        />

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5">
          {/* SMART VIDEO TYPE & AUTO DURATION SELECTOR (BEGINNER-FRIENDLY + PRO CUSTOM UP TO 3 HOURS) */}
          <div className="rounded-2xl bg-[#1A1A1A] border border-[#FFC400]/30 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-xs font-extrabold text-[#FFC400] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{t.smartDurationSectionTitle}</span>
                </h3>
                <p className="text-[11px] text-white/70 mt-0.5">{t.smartDurationBeginnerNote}</p>
              </div>
              <span
                dir="ltr"
                className="px-2.5 py-1 rounded-lg bg-[#2E2A12] border border-[#FFC400]/50 text-[11px] font-mono font-extrabold text-[#FFC400]"
              >
                {formatSmartDuration(settings.targetDurationSec)} · {settings.aspectRatio}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  {id: 'reels', title: t.presetReelsTitle, desc: t.presetReelsDesc, icon: <InstagramBadgeIcon className="w-4 h-4 shrink-0" />},
                  {id: 'shorts', title: t.presetShortsTitle, desc: t.presetShortsDesc, icon: <YouTubeBadgeIcon className="w-4 h-4 shrink-0" />},
                  {id: 'tiktok', title: t.presetTiktokTitle, desc: t.presetTiktokDesc, icon: <TikTokBadgeIcon className="w-4 h-4 shrink-0" />},
                  {id: 'youtube_long', title: t.presetYoutubeLongTitle, desc: t.presetYoutubeLongDesc, icon: <YouTubeBadgeIcon className="w-4 h-4 shrink-0" />},
                  {id: 'ultra_long', title: t.presetUltraLongTitle, desc: t.presetUltraLongDesc, icon: <Clock className="w-4 h-4 text-[#FFC400] shrink-0" />},
                  {id: 'custom', title: t.presetCustomTitle, desc: t.presetCustomDesc, icon: <SlidersHorizontal className="w-4 h-4 text-[#CCCCCC] shrink-0" />},
                ] as Array<{id: SmartFormatPresetId; title: string; desc: string; icon: React.ReactNode}>
              ).map((preset) => {
                const active = formatPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applySmartFormatPreset(preset.id)}
                    className={`text-start p-2.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] shadow-md shadow-[#FFC400]/15'
                        : 'bg-[#000000] border-[#333333] hover:border-white/30 text-white'
                    }`}
                  >
                    <p className="text-xs font-extrabold truncate flex items-center gap-1.5">
                      {preset.icon}
                      <span className="truncate">{preset.title}</span>
                    </p>
                    <p className="text-[10px] text-white/70 mt-0.5 truncate">{preset.desc}</p>
                  </button>
                );
              })}
            </div>

            {formatPreset === 'reels' && (
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                {[30, 45, 60, 90].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      updateSettings((s) => ({
                        ...s,
                        aspectRatio: '9:16',
                        targetDurationSec: sec,
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                      settings.targetDurationSec === sec
                        ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                        : 'bg-[#000000] text-white/80 border-[#333333]'
                    }`}
                  >
                    {sec}
                    {t.secondsUnitShort}
                  </button>
                ))}
                <input
                  type="range"
                  min={30}
                  max={90}
                  step={5}
                  value={Math.max(30, Math.min(90, settings.targetDurationSec))}
                  onChange={(e) =>
                    updateSettings((s) => ({
                      ...s,
                      aspectRatio: '9:16',
                      targetDurationSec: Number(e.target.value),
                    }))
                  }
                  className="flex-1 min-w-[110px] accent-[#FFC400]"
                />
              </div>
            )}

            {formatPreset === 'ultra_long' && (
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                {[
                  {sec: 3600, label: `1${t.hoursUnitShort}`},
                  {sec: 7200, label: `2${t.hoursUnitShort}`},
                  {sec: 10800, label: `3${t.hoursUnitShort}`},
                ].map((opt) => (
                  <button
                    key={opt.sec}
                    type="button"
                    onClick={() =>
                      updateSettings((s) => ({
                        ...s,
                        aspectRatio: '16:9',
                        targetDurationSec: opt.sec,
                      }))
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                      settings.targetDurationSec === opt.sec
                        ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                        : 'bg-[#000000] text-white/80 border-[#333333]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {formatPreset === 'custom' && (
              <div className="pt-1 space-y-2">
                <div className="grid grid-cols-3 gap-2" dir="ltr">
                  <div className="flex items-center gap-1.5 rounded-xl bg-[#000000] border border-[#333333] px-2.5 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={3}
                      value={customHours}
                      onChange={(e) => applyCustomHMS(Number(e.target.value), customMinutes, customSeconds)}
                      className="w-full bg-transparent text-xs font-mono font-bold text-white text-center outline-none"
                    />
                    <span className="text-[11px] font-bold text-[#FFC400]">{t.hoursUnitShort}</span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl bg-[#000000] border border-[#333333] px-2.5 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={customMinutes}
                      onChange={(e) => applyCustomHMS(customHours, Number(e.target.value), customSeconds)}
                      className="w-full bg-transparent text-xs font-mono font-bold text-white text-center outline-none"
                    />
                    <span className="text-[11px] font-bold text-[#FFC400]">{t.minutesUnitShort}</span>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl bg-[#000000] border border-[#333333] px-2.5 py-1.5">
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={customSeconds}
                      onChange={(e) => applyCustomHMS(customHours, customMinutes, Number(e.target.value))}
                      className="w-full bg-transparent text-xs font-mono font-bold text-white text-center outline-none"
                    />
                    <span className="text-[11px] font-bold text-[#FFC400]">{t.secondsUnitShort}</span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#333333] space-y-1.5">
              <p className="text-[11px] font-bold text-[#FFC400]">{t.canvasFormatTitle}</p>
              <PlatformRatioSelector
                appLanguage={appLanguage}
                value={settings.aspectRatio}
                selectedPlatformId={selectedPlatformId}
                compact
                onChange={(r, platformId) => {
                  setSelectedPlatformId(platformId);
                  updateSettings((s) => ({...s, aspectRatio: r}));
                }}
              />
            </div>
          </div>

          {/* 3 DEVICE UPLOAD BUTTONS AT THE TOP — BEFORE EVERYTHING ELSE */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* 1. Add Photo(s) from Device */}
            <div className="space-y-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className={`w-full min-h-[64px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                    photoDataUrls.length > 0
                      ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#222222] border-dashed border-[#FFC400]/50 hover:border-[#FFC400] text-white'
                  }`}
                >
                  <ImagePlus className="w-4 h-4 text-[#FFC400]" />
                  <span className="text-xs font-bold leading-snug line-clamp-2">
                    {photoDataUrls.length > 0
                      ? `${photoDataUrls.length} ${t.photosSelectedSuffix}`
                      : t.addPhotoFromDeviceBtn}
                  </span>
                </button>
                {photoDataUrls.length > 0 && (
                  <button
                    type="button"
                    aria-label={t.removeBtn}
                    onClick={() => {
                      setPhotoDataUrls([]);
                      setPhotoBase64(null);
                      setPhotoMime(null);
                      setPhotoName('');
                    }}
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-white/60 text-center leading-tight">
                {t.fileResponsibilityNote}
              </p>
            </div>

            {/* 2. Add Video from Device */}
            <div className="space-y-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className={`w-full min-h-[64px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                    videoUrl
                      ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#222222] border-dashed border-white/25 hover:border-[#FFC400] text-white'
                  }`}
                >
                  <Film className="w-4 h-4 text-[#FFC400]" />
                  <span className="text-xs font-bold leading-snug line-clamp-2 max-w-full">
                    {videoName ? videoName : t.addVideoFromDeviceBtn}
                  </span>
                </button>
                {videoUrl && (
                  <button
                    type="button"
                    aria-label={t.removeBtn}
                    onClick={() => {
                      setVideoUrl(null);
                      setVideoName('');
                      setVideoDurationSec(undefined);
                    }}
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-white/60 text-center leading-tight">
                {t.fileResponsibilityNote}
              </p>
            </div>

            {/* 3. Add Audio from Device */}
            <div className="space-y-1">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className={`w-full min-h-[64px] p-2 rounded-2xl border flex flex-col items-center justify-center gap-1 text-center transition-colors ${
                    audioDataUrl
                      ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#222222] border-dashed border-white/25 hover:border-[#FFC400] text-white'
                  }`}
                >
                  <AudioWaveform className="w-4 h-4 text-[#CCCCCC]" />
                  <span className="text-xs font-bold leading-snug line-clamp-2 max-w-full">
                    {audioName ? audioName : t.addAudioFromDeviceBtn}
                  </span>
                </button>
                {audioDataUrl && (
                  <button
                    type="button"
                    aria-label={t.removeBtn}
                    onClick={() => {
                      setAudioDataUrl(null);
                      setAudioName('');
                      setAudioDurationSec(undefined);
                    }}
                    className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-white/60 text-center leading-tight">
                {t.fileResponsibilityNote}
              </p>
            </div>
          </div>

          {/* LIVE COMPACT PREVIEW CARD */}
          <div
            onClick={() => setShowClipRows(true)}
            className="relative rounded-2xl bg-black border border-[#333333] h-32 overflow-hidden flex items-center justify-center cursor-pointer"
          >
            {videoUrl ? (
              <video
                ref={previewVideoRef}
                src={videoUrl}
                loop
                playsInline
                className="w-full h-full object-contain transition-transform"
                style={{
                  filter: activeFilterObj.cssFilter,
                  opacity: settings.opacity,
                  transform: `rotate(${settings.rotation}deg) scale(${settings.cropZoom}) scaleX(${settings.flipH ? -1 : 1}) scaleY(${settings.flipV ? -1 : 1})`,
                }}
              />
            ) : photoDataUrls.length > 0 ? (
              <img
                src={photoDataUrls[0]}
                alt={photoName}
                className="w-full h-full object-cover"
                style={{
                  filter: activeFilterObj.cssFilter,
                  opacity: settings.opacity,
                  transform: `rotate(${settings.rotation}deg) scale(${settings.cropZoom}) scaleX(${settings.flipH ? -1 : 1}) scaleY(${settings.flipV ? -1 : 1})`,
                }}
                referrerPolicy="no-referrer"
              />
            ) : (
              <BackgroundThumbnail
                bg={activeBgPreview}
                alt={getBackgroundTitle(activeBgPreview, appLanguage)}
                className="w-full h-full object-cover opacity-85"
              />
            )}

            <div className="absolute inset-0 bg-black/25 pointer-events-none flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-black/55 text-[11px] font-semibold text-[#FFC400] border border-[#FFC400]/30">
                {settings.aspectRatio} · {formatSmartDuration(settings.targetDurationSec)} · {t.filters[settings.filterId]}
              </span>
            </div>

            {feedbackMsg && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#2E2A12] border border-[#FFC400] text-[11px] font-bold text-[#FFC400]">
                {feedbackMsg}
              </div>
            )}
          </div>

          {/* CAPCUT-STYLE 3-ROW DARK TOOLBAR IN AI MODAL */}
          <div className="rounded-2xl overflow-hidden border border-[#333333] bg-[#1A1A1A]">
            {/* Inline Sub-panel for active AI tool */}
            {activeAiTool !== 'none' && (
              <div className="p-2.5 bg-[#000000] border-b border-[#333333] space-y-2">
                {activeAiTool === 'canvas' && (
                  <PlatformRatioSelector
                    appLanguage={appLanguage}
                    value={settings.aspectRatio}
                    selectedPlatformId={selectedPlatformId}
                    compact
                    onChange={(r, platformId) => {
                      setSelectedPlatformId(platformId);
                      updateSettings((s) => ({...s, aspectRatio: r}));
                    }}
                  />
                )}

                {activeAiTool === 'filter' && (
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, filterId: f.id}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 border ${
                          settings.filterId === f.id
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white/85 border-[#333333]'
                        }`}
                      >
                        {t.filters[f.id]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'effects' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'glitch', 'blur', 'zoom', 'vhs', 'neon'] as EffectId[]).map((ef) => (
                      <button
                        key={ef}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, effectId: ef}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.effectId === ef
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white/85 border-[#333333]'
                        }`}
                      >
                        {t.effects[ef]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'speed' && (
                  <div className="flex flex-wrap gap-1.5">
                    {[0.5, 0.75, 1, 1.5, 2, 3].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, playbackSpeed: spd}))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
                          settings.playbackSpeed === spd
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white/85 border-[#333333]'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'duration' && (
                  <div className="flex items-center gap-2 text-xs text-white flex-wrap">
                    <span>{t.durationTool}:</span>
                    <input
                      type="number"
                      min={4}
                      max={MAX_DURATION_SEC}
                      value={settings.targetDurationSec}
                      onChange={(e) => {
                        const val = Math.max(
                          4,
                          Math.min(MAX_DURATION_SEC, Number(e.target.value) || 60),
                        );
                        setFormatPreset('custom');
                        setCustomHours(Math.floor(val / 3600));
                        setCustomMinutes(Math.floor((val % 3600) / 60));
                        setCustomSeconds(val % 60);
                        updateSettings((s) => ({...s, targetDurationSec: val}));
                      }}
                      className="w-24 rounded-lg bg-[#222222] border border-white/20 px-2 py-1 text-center font-mono"
                    />
                    <span className="text-white/60">
                      {t.secondsUnitShort} ({formatSmartDuration(settings.targetDurationSec)})
                    </span>
                  </div>
                )}

                {activeAiTool === 'volume' && (
                  <div className="flex items-center gap-2 text-xs text-white">
                    <span>{t.volumeTool}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.audioVolume}
                      onChange={(e) =>
                        updateSettings((s) => ({...s, audioVolume: Number(e.target.value)}))
                      }
                      className="flex-1 accent-[#FFC400]"
                    />
                    <span className="font-mono">{Math.round(settings.audioVolume * 100)}%</span>
                  </div>
                )}

                {activeAiTool === 'bg' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#FFC400] font-semibold flex items-center gap-1 truncate">
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {t.aiSuggestedBgLabel}: {getBackgroundTitle(aiSuggestedBg, appLanguage)}
                        </span>
                      </span>
                      {userPickedBg && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserPickedBg(false);
                            updateSettings((s) => ({...s, backgroundId: aiSuggestedBg.id}));
                          }}
                          className="px-2 py-0.5 rounded bg-[#2E2A12] text-[#FFC400] border border-[#FFC400]/40 shrink-0"
                        >
                          {t.aiAutoMode}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      <button
                        type="button"
                        onClick={() => setAiBgCategory('All')}
                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold shrink-0 border ${
                          aiBgCategory === 'All'
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white/80 border-[#333333]'
                        }`}
                      >
                        {t.allFilter} ({BACKGROUNDS.length})
                      </button>
                      {BACKGROUND_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setAiBgCategory(cat.id)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-semibold shrink-0 border flex items-center gap-1 ${
                            aiBgCategory === cat.id
                              ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                              : 'bg-[#222222] text-white/80 border-[#333333]'
                          }`}
                        >
                          <span>{cat.emoji}</span>
                          <span>{t.categories[cat.id]}</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                      {BACKGROUNDS.filter(
                        (b) => aiBgCategory === 'All' || b.category === aiBgCategory,
                      ).map((b) => {
                        const title = getBackgroundTitle(b, appLanguage);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setUserPickedBg(true);
                              updateSettings((s) => ({...s, backgroundId: b.id}));
                            }}
                            className={`w-24 shrink-0 rounded-xl overflow-hidden border text-start ${
                              settings.backgroundId === b.id
                                ? 'border-[#FFC400] ring-1 ring-[#FFC400]'
                                : 'border-[#333333]'
                            }`}
                          >
                            <div className="h-11 w-full">
                              <BackgroundThumbnail bg={b} alt={title} className="w-full h-full object-cover" />
                            </div>
                            <div className="px-1.5 py-1 bg-[#1A1A1A]">
                              <span className="block text-[10px] font-semibold text-white truncate">
                                {title}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeAiTool === 'text' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['#FFFFFF', '#C4B5FD', '#F5F5F5'] as const).map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, textColor: col}))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                          settings.textColor === col
                            ? 'border-[#FFC400] bg-[#2E2A12] text-[#FFC400]'
                            : 'border-[#333333] bg-[#222222] text-white'
                        }`}
                      >
                        {col === '#FFFFFF' ? t.colorWhite : col === '#C4B5FD' ? t.colorGold : t.colorMint}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'animation' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'fade', 'slide-up', 'zoom', 'float'] as TextAnimationId[]).map((an) => (
                      <button
                        key={an}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, textAnimation: an}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.textAnimation === an
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white border-[#333333]'
                        }`}
                      >
                        {t.textAnimations[an]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'crop' && (
                  <div className="flex items-center gap-2 text-xs text-white">
                    <span>{t.cropZoomLabel}</span>
                    <input
                      type="range"
                      min={1}
                      max={2.2}
                      step={0.1}
                      value={settings.cropZoom}
                      onChange={(e) =>
                        updateSettings((s) => ({...s, cropZoom: Number(e.target.value)}))
                      }
                      className="flex-1 accent-[#FFC400]"
                    />
                    <span className="font-mono">{settings.cropZoom}x</span>
                  </div>
                )}

                {activeAiTool === 'opacity' && (
                  <div className="flex items-center gap-2 text-xs text-white">
                    <span>{t.opacityTool}</span>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={settings.opacity}
                      onChange={(e) =>
                        updateSettings((s) => ({...s, opacity: Number(e.target.value)}))
                      }
                      className="flex-1 accent-[#FFC400]"
                    />
                    <span className="font-mono">{Math.round(settings.opacity * 100)}%</span>
                  </div>
                )}

                {activeAiTool === 'mask' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'circle', 'rounded', 'arch', 'vignette', 'split'] as MaskShapeId[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, maskId: m}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.maskId === m
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white border-[#333333]'
                        }`}
                      >
                        {t.maskShapes[m]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'cutout' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'portrait-glow', 'islamic-frame'] as CutoutModeId[]).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, cutoutMode: c}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.cutoutMode === c
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white border-[#333333]'
                        }`}
                      >
                        {t.cutoutModes[c]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'voicefx' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'mosque', 'warm', 'deep', 'radio'] as VoiceEffectId[]).map((vf) => (
                      <button
                        key={vf}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, voiceEffect: vf}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.voiceEffect === vf
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white border-[#333333]'
                        }`}
                      >
                        {t.voiceEffectNames[vf]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'ease' && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['linear', 'ease-in', 'ease-out', 'ease-in-out'] as EaseCurveId[]).map((ec) => (
                      <button
                        key={ec}
                        type="button"
                        onClick={() => updateSettings((s) => ({...s, easeCurve: ec}))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          settings.easeCurve === ec
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white border-[#333333]'
                        }`}
                      >
                        {t.easeCurves[ec]}
                      </button>
                    ))}
                  </div>
                )}

                {activeAiTool === 'templates' && (
                  <div className="flex flex-wrap gap-1.5">
                    {TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          updateSettings((s) => ({
                            ...s,
                            backgroundId: tpl.backgroundId,
                            filterId: tpl.filterId,
                            textColor: tpl.textColor,
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border bg-[#222222] hover:border-[#FFC400] text-white border-[#333333]"
                      >
                        {t.templatesData[tpl.id as TemplateId].name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ROW 1 (Always Visible) */}
            <div className="flex items-center gap-1.5 px-2 py-1.5 overflow-x-auto no-scrollbar border-b border-[#333333]">
              {row1Tools.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="min-w-[58px] px-1 py-0.5 flex flex-col items-center gap-1 shrink-0"
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      item.active ? 'bg-[#FFC400] text-[#000000]' : 'bg-[#222222] text-white'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[10px] font-medium whitespace-nowrap text-white">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            {/* ROW 2 & ROW 3 (Clip Tools) */}
            {showClipRows && (
              <>
                <div className="flex items-center gap-1.5 px-2 py-1.5 overflow-x-auto no-scrollbar bg-[#171717] border-b border-[#333333]">
                  {row2Tools.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="min-w-[58px] px-1 py-0.5 flex flex-col items-center gap-1 shrink-0"
                    >
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          item.active ? 'bg-[#FFC400] text-[#000000]' : 'bg-[#262626] text-white'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="text-[10px] font-medium whitespace-nowrap text-white">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 px-2 py-1.5 overflow-x-auto no-scrollbar bg-[#1A1A1A]">
                  {row3Tools.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="min-w-[60px] px-1 py-0.5 flex flex-col items-center gap-1 shrink-0"
                    >
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${
                          item.active ? 'bg-[#FFC400] text-[#000000]' : 'bg-[#222222] text-white'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span className="text-[10px] font-medium whitespace-nowrap text-white">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* MINI TIMELINE IN AI MODAL (00:00 - 00:02 - 00:04 + Video & Audio Tracks) */}
          <div dir="ltr" className="rounded-2xl bg-[#222222] border border-[#333333] p-2.5 space-y-1.5">
            <div className="flex justify-between text-[10px] font-mono text-white/60 px-1">
              <span>00:00</span>
              <span>00:02</span>
              <span>00:04</span>
              <span>{formatSmartDuration(settings.targetDurationSec)}</span>
            </div>
            <div className="h-7 rounded-lg bg-[#222222] border border-[#FFC400]/50 px-2 flex items-center justify-between text-[10px] text-[#FFC400]">
              <span className="truncate font-semibold">
                {videoName || photoName || getBackgroundTitle(settings.backgroundId, appLanguage)}
              </span>
              <span className="font-mono">{formatSmartDuration(settings.targetDurationSec)}</span>
            </div>
            <div
              onClick={() => audioInputRef.current?.click()}
              className="h-6 rounded-lg bg-[#1A1A1A] border border-[#AAAAAA]/40 px-2 flex items-center justify-between text-[10px] text-[#CCCCCC] cursor-pointer"
            >
              <span className="truncate flex items-center gap-1">
                <AudioWaveform className="w-3 h-3 shrink-0" />
                <span>{audioName || `${t.audioTrackLabel} · + ${t.addAudioFromDeviceBtn}`}</span>
              </span>
              {audioDurationSec && <span className="font-mono">{audioDurationSec}s</span>}
            </div>
          </div>

          {/* 2 Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#1A1A1A] rounded-xl border border-[#333333]">
            <button
              onClick={() => setMode('auto')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                mode === 'auto'
                  ? 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] shadow-sm'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.aiAutoMode}
            </button>
            <button
              onClick={() => setMode('custom')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                mode === 'custom'
                  ? 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] shadow-sm'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              {t.aiCustomMode}
            </button>
          </div>

          {mode === 'auto' ? (
            <>
              <div>
                <label className="block text-xs font-medium text-[#FFC400] mb-1.5">
                  {t.describePromptLabel}
                </label>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={2}
                  placeholder={t.autoPromptPlaceholder}
                  className="w-full rounded-2xl bg-[#1A1A1A] border border-[#333333] px-3.5 py-2.5 text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#FFC400]"
                />
              </div>

              <div>
                <p className="text-[11px] text-white/60 mb-1.5">{t.tapExamplePrompt}</p>
                <div className="flex flex-wrap gap-1.5">
                  {t.quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setPrompt(q)}
                      className="text-start text-[11px] px-2.5 py-1.5 rounded-xl bg-[#222222] hover:bg-[#2C2C2C] text-white/90 border border-[#333333] transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="w-full min-h-[48px] p-2.5 rounded-2xl bg-[#1A1A1A] border border-dashed border-white/25 hover:border-[#FFC400] flex items-center justify-center gap-2 text-center transition-colors"
              >
                {logoDataUrl ? (
                  <img
                    src={logoDataUrl}
                    alt={t.channelLogoLabel}
                    className="w-6 h-6 object-contain rounded"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <Upload className="w-4 h-4 text-[#FFC400]" />
                )}
                <span className="text-xs font-medium text-white truncate max-w-full">
                  {logoName ? logoName : t.channelLogoLabel}
                </span>
              </button>

              <div>
                <label className="block text-xs font-medium text-white/75 mb-1">
                  {t.optionalNotesLabel}
                </label>
                <input
                  type="text"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder={t.optionalNotesPlaceholder}
                  className="w-full rounded-xl bg-[#1A1A1A] border border-[#333333] px-3.5 py-2 text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#FFC400]"
                />
              </div>
            </>
          )}

          {/* 3 AI POWER BUTTONS: Write Script, Translate Video, AI Voiceover */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              disabled={aiActionBusy !== null}
              onClick={handleWriteScriptAI}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#FFC400]/40 text-xs font-bold text-[#FFC400] flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {aiActionBusy === 'script' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{t.aiWriteScriptBtn}</span>
            </button>

            <button
              type="button"
              disabled={aiActionBusy !== null}
              onClick={handleTranslateVideoAI}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {aiActionBusy === 'translate' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <TypeIcon className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
              )}
              <span className="truncate">{t.aiTranslateVideoBtn}</span>
            </button>

            <button
              type="button"
              disabled={aiActionBusy !== null}
              onClick={handleVoiceReadAI}
              className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#AAAAAA]/35 text-xs font-bold text-[#CCCCCC] flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {aiActionBusy === 'voice' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Mic className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{t.aiVoiceReadBtn}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/30 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-4 pt-3 pb-14 border-t border-[#333333] bg-[#222222]">
          <button
            type="button"
            disabled={loading}
            onClick={mode === 'auto' ? handleGenerateAuto : handleGenerateCustom}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FFC400]/20 active:scale-[0.99] transition-transform disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t.analyzing}
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                {t.generateVideo}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
