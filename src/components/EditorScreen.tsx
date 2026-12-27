import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  AudioWaveform,
  Camera,
  Captions,
  Check,
  ChevronDown,
  ChevronLeft,
  Circle,
  Clock,
  Copy,
  Crop,
  Crown,
  Film,
  FlipHorizontal,
  FlipVertical,
  Focus,
  Frame,
  Gauge,
  HelpCircle,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutGrid,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  Mic,
  Minimize2,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  Scissors,
  Share2,
  Sliders,
  SlidersHorizontal,
  Smile,
  Snowflake,
  Sparkles,
  Square,
  Stamp,
  Star,
  Trash2,
  Type,
  Undo2,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  BACKGROUND_CATEGORIES,
  BACKGROUNDS,
  EMOJI_STICKERS,
  FILTERS,
  getBackgroundById,
  getBackgroundTitle,
  STICKER_CATALOG,
  TEMPLATES,
} from '../data/backgrounds';
import {getUIStrings} from '../data/i18n';
import {getAyahAudioUrl, getReciterById, RECITERS} from '../data/reciters';
import {getSurahByNumber} from '../data/surahs';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import type {ConnectionBadgeKind, ConnectionQuality} from '../hooks/usePWA';
import type {
  ActiveSticker,
  AspectRatio,
  BackgroundCategory,
  BackgroundId,
  CanvasBgMode,
  CustomTextLayer,
  CutoutModeId,
  EaseCurveId,
  EffectId,
  ExportFormat,
  ExportFPS,
  ExportResolution,
  LanguageCode,
  LogoPosition,
  MaskShapeId,
  MediaClip,
  ReverbPresetId,
  SoundEffectId,
  StickerType,
  TemplateId,
  TextAnimationId,
  TextFontId,
  TransitionId,
  VideoProject,
  VoiceEffectId,
} from '../types/atlas';
import {
  buildAudioDspChain,
  DEFAULT_AUDIO_EQ,
  type AudioDspChainHandle,
} from '../utils/audioDsp';
import {ambientAudioEngine} from '../utils/audioSynth';
import {
  runBackgroundVideoExport,
  type BackgroundExportJob,
  type BackgroundExportRequest,
} from '../utils/backgroundExporter';
import {
  clearSegmentationMask,
  ensureSegmentationModel,
  getLatestSegmentationMask,
  isAiCutoutMode,
  OFFLINE_AI_CUTOUT_ERROR,
  requestPreviewSegmentation,
} from '../utils/backgroundRemoval';
import {
  findActiveClipAtTime,
  getClipSpeed,
  getTotalClipsDuration,
  probeMediaFiles,
  reorderClips,
  syncSegmentsToDuration,
} from '../utils/clips';
import {
  computeLogoBox,
  computePipBox,
  findActiveSegment,
  renderProjectFrame,
  type RenderResources,
} from '../utils/videoRenderer';
import {
  createMotionStabilizer,
  type MotionStabilizer,
} from '../utils/videoStabilizer';
import traditionalManPortrait from '../assets/images/traditional_man_portrait_1798109579159.jpg';
import {
  AudioLibraryModal,
  type AudioLibraryTab,
  type LocalAudioEntry,
} from './AudioLibraryModal';
import {WatermarkAdModal} from './AdsManager';
import {BackgroundThumbnail} from './BackgroundThumbnail';
import {ConnectionBadge} from './ConnectionBadge';
import {EditorAIAssistant} from './EditorAIAssistant';
import {PlatformRatioSelector, type PlatformRatioId} from './PlatformRatioSelector';
import {ProBadge} from './ProBadge';
import {
  fetchWithRetry,
  LIMITED_CONNECTION_MESSAGE,
} from '../utils/networkResilience';

interface EditorScreenProps {
  project: VideoProject;
  appLanguage: LanguageCode;
  lowDataMode: boolean;
  isOnline?: boolean;
  connectionQuality?: ConnectionQuality;
  connectionBadge?: ConnectionBadgeKind;
  isConnectionLimited?: boolean;
  onRecheckConnection?: () => Promise<boolean> | void;
  lastAutoSaveAt?: number;
  aiNote?: string | null;
  editorAiApplying?: boolean;
  editorAiError?: string | null;
  onApplyInEditorAI?: (payload: {
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => Promise<boolean>;
  isAdFree: boolean;
  unlockedProRewards: boolean;
  unlocked4KFree?: boolean;
  isProActive?: boolean;
  isPermanentPro?: boolean;
  proSingleVideoActive?: boolean;
  proAdsWatchedCount?: number;
  proRemainingShortText?: string | null;
  proExpiringSoon?: boolean;
  bgExportJob?: BackgroundExportJob;
  onStartBackgroundExport?: (req: BackgroundExportRequest) => void;
  onOpenReadyExportModal?: () => void;
  onUpdateProject: (updater: (prev: VideoProject) => VideoProject) => void;
  onBackHome: () => void;
  onWatchRewardedAd: () => void;
  onWatchRewarded4K?: () => void;
  onOpenRemoveAds: () => void;
  onSaveProject?: () => void;
  openExportSignal?: number;
  onStartNewVideo?: () => void;
  onExportSuccess: () => void;
}

type EditorTool =
  | 'none'
  | 'canvas'
  | 'audio'
  | 'sticker'
  | 'text'
  | 'effects'
  | 'filter'
  | 'pip'
  | 'duration'
  | 'volume'
  | 'background'
  | 'speed'
  | 'animation'
  | 'crop'
  | 'flip'
  | 'cutout'
  | 'mask'
  | 'templates'
  | 'opacity'
  | 'voicefx'
  | 'ease'
  | 'logo'
  | 'export';

interface ToolbarItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}

const IconCanvasFrames = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="6" width="5" height="12" rx="1" />
    <rect x="9.5" y="4" width="5.5" height="16" rx="1" />
    <rect x="17" y="7" width="4.5" height="10" rx="1" />
  </svg>
);

const IconStickerStar = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21a9 9 0 1 0-9-9c0 1.488.36 2.891 1 4.127" />
    <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
    <path d="M9.5 14.5c1.5 1.2 3.5 1.2 5 0" />
    <path d="M19 3l.8 1.8L21.5 5.5l-1.7.7L19 8l-.8-1.8L16.5 5.5l1.7-.7z" fill="currentColor" stroke="none" />
  </svg>
);

const IconTextT = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 6h14" />
    <path d="M12 6v13" />
    <path d="M9 19h6" />
  </svg>
);

const IconFilterCircles = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="8.5" r="4.5" />
    <circle cx="8.5" cy="14.5" r="4.5" />
    <circle cx="15.5" cy="14.5" r="4.5" />
  </svg>
);

const IconPipFrames = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <rect x="11.5" y="10.5" width="7" height="6" rx="1" fill="currentColor" fillOpacity="0.35" />
  </svg>
);

const IconSplitLine = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="3" x2="12" y2="21" strokeDasharray="2.5 2.5" />
    <circle cx="6.5" cy="8" r="2.2" />
    <circle cx="6.5" cy="16" r="2.2" />
    <path d="M8.3 9.4L18 15.5" />
    <path d="M8.3 14.6L18 8.5" />
  </svg>
);

const IconAnimationStar = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 5l1.6 3.5L20 10l-3.9 1.5L14.5 15l-1.6-3.5L9 10l3.9-1.5z" />
    <path d="M4 15c2.2 0 4.5-.8 6-2.2" />
    <path d="M3 18.5c2.5 0 5-.9 6.8-2.5" />
  </svg>
);

const IconAiCut = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6.5" cy="8" r="2.2" />
    <circle cx="6.5" cy="16" r="2.2" />
    <path d="M8.3 9.4L16 14.5" />
    <path d="M8.3 14.6L16 9.5" />
    <path d="M18.5 4l.7 1.8L21 6.5l-1.8.7L18.5 9l-.7-1.8L16 6.5l1.8-.7z" fill="currentColor" stroke="none" />
  </svg>
);

const IconMicWave = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="4" width="5" height="9" rx="2.5" />
    <path d="M4 10.5a4.5 4.5 0 0 0 9 0" />
    <path d="M8.5 15v4" />
    <path d="M6 19h5" />
    <path d="M16 8.5v7" />
    <path d="M19 6.5v11" />
  </svg>
);

const IconStabilizePhone = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="7.5" y="4" width="9" height="16" rx="1.8" />
    <path d="M4 9c-.8 1.8-.8 4.2 0 6" />
    <path d="M20 9c.8 1.8.8 4.2 0 6" />
    <line x1="10.5" y1="17" x2="13.5" y2="17" />
  </svg>
);

const IconMaskLayers = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="11" height="11" rx="2" />
    <circle cx="14.5" cy="14.5" r="5.5" fill="currentColor" fillOpacity="0.28" />
  </svg>
);

const IconOpacityCircle = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="8" />
    <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
  </svg>
);

const TEXT_FONTS: TextFontId[] = [
  'Amiri',
  'Scheherazade New',
  'Cairo',
  'Plus Jakarta Sans',
  'Playfair Display',
];

const TEXT_ANIMATIONS: TextAnimationId[] = ['none', 'fade', 'slide-up', 'zoom', 'float'];
const VIDEO_EFFECTS: EffectId[] = ['none', 'glitch', 'blur', 'zoom', 'vhs', 'neon'];
const CLIP_TRANSITIONS: TransitionId[] = ['none', 'fade', 'slide', 'zoom', 'glitch', '3d'];
const SFX_OPTIONS: SoundEffectId[] = ['none', 'rain', 'wind', 'chime', 'birds', 'night'];
const CANVAS_COLORS = ['#0A0A0A', '#000000', '#0C2D48', '#3B2314', '#1F1B24', '#FFFFFF'];
const MASK_SHAPES: MaskShapeId[] = ['none', 'circle', 'rounded', 'arch', 'vignette', 'split'];
const VOICE_EFFECTS: VoiceEffectId[] = ['none', 'mosque', 'warm', 'deep', 'radio'];
const REVERB_PRESET_LIST: ReverbPresetId[] = ['none', 'mosque', 'studio', 'warm'];
const EASE_CURVES: EaseCurveId[] = ['linear', 'ease-in', 'ease-out', 'ease-in-out'];
const CUTOUT_MODES: CutoutModeId[] = ['none', 'transparent', 'blur', 'color'];
const CUTOUT_BG_COLORS = ['#0A0A0A', '#FFFFFF', '#00B140', '#1D4ED8', '#7C3AED', '#B91C1C'];

function formatTime(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatTimeTenths(sec: number): string {
  const clamped = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const totalTenths = Math.round(clamped * 10);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const m = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}.${tenths}`;
}

function formatShortTenths(sec: number): string {
  const clamped = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const totalTenths = Math.round(clamped * 10);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const m = Math.floor(totalSec / 60);
  const rem = totalSec % 60;
  return `${m}:${String(rem).padStart(2, '0')}.${tenths}`;
}

const IconFilterPlus = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="9.5" cy="9.5" r="4" />
    <circle cx="6.8" cy="14.5" r="4" />
    <circle cx="12.5" cy="14.5" r="4" />
    <line x1="18.5" y1="5" x2="18.5" y2="11" />
    <line x1="15.5" y1="8" x2="21.5" y2="8" />
  </svg>
);

const IconNavTriangle = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[18px] h-[18px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinejoin="round"
  >
    <polygon points="16,5 6,12 16,19" />
  </svg>
);

const IconScribble = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[21px] h-[21px]"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 17c2-4 5-10 7-10s-1 9 2 9 4-6 6-4-1 5 2 5" />
  </svg>
);

function parseTimeInput(raw: string): number | null {
  const cleaned = raw.trim().replace(/[^\d:.,]/g, '').replace(',', '.');
  if (!cleaned) return null;
  if (cleaned.includes(':')) {
    const parts = cleaned.split(':').map((p) => Number(p));
    if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
    if (parts.length === 2) {
      return parts[0] * 60 + parts[1];
    }
    if (parts.length === 3) {
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    return null;
  }
  const num = Number(cleaned);
  if (Number.isNaN(num) || num < 0) return null;
  return num;
}

export const EditorScreen: React.FC<EditorScreenProps> = ({
  project,
  appLanguage,
  lowDataMode,
  isOnline = true,
  connectionQuality = 'wifi',
  connectionBadge = 'wifi',
  isConnectionLimited = false,
  onRecheckConnection,
  lastAutoSaveAt,
  aiNote,
  editorAiApplying = false,
  editorAiError = null,
  onApplyInEditorAI,
  isAdFree,
  unlockedProRewards,
  unlocked4KFree = false,
  isProActive: isProActiveProp = false,
  isPermanentPro = false,
  proSingleVideoActive = false,
  proAdsWatchedCount = 0,
  proRemainingShortText = null,
  proExpiringSoon = false,
  bgExportJob,
  onStartBackgroundExport,
  onOpenReadyExportModal,
  onUpdateProject: rawOnUpdateProject,
  onBackHome,
  onWatchRewardedAd,
  onWatchRewarded4K,
  onOpenRemoveAds,
  onSaveProject,
  openExportSignal,
  onStartNewVideo,
  onExportSuccess,
}) => {
  const t = getUIStrings(appLanguage);
  const preferArabic = appLanguage === 'ar' || appLanguage === 'ur';
  const hasProAccess = Boolean(isProActiveProp || isAdFree || unlockedProRewards);
  const canUse4K = hasProAccess || Boolean(unlocked4KFree);

  const undoStackRef = useRef<VideoProject[]>([]);
  const redoStackRef = useRef<VideoProject[]>([]);
  const lastPushTsRef = useRef(0);
  const [historyCounts, setHistoryCounts] = useState({undo: 0, redo: 0});

  const onUpdateProject = React.useCallback(
    (updater: (prev: VideoProject) => VideoProject) => {
      rawOnUpdateProject((prev) => {
        const next = updater(prev);
        if (next !== prev) {
          const now = Date.now();
          if (now - lastPushTsRef.current > 280) {
            undoStackRef.current = [...undoStackRef.current.slice(-24), prev];
            lastPushTsRef.current = now;
          }
          redoStackRef.current = [];
          window.setTimeout(() => {
            setHistoryCounts({
              undo: undoStackRef.current.length,
              redo: 0,
            });
          }, 0);
        }
        return next;
      });
    },
    [rawOnUpdateProject],
  );

  const [activeTool, setActiveTool] = useState<EditorTool>('none');
  const [overlaySubMode, setOverlaySubMode] = useState<
    'none' | 'sticker' | 'text' | 'subtitles' | 'detail' | 'doodle'
  >('none');
  const [isOverlayLinked, setIsOverlayLinked] = useState(false);
  const [doodleOverlayUrl, setDoodleOverlayUrl] = useState<string | null>(null);
  const [doodleColor, setDoodleColor] = useState('#FFFFFF');
  const [doodleSize, setDoodleSize] = useState(5);
  const doodleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const doodleDrawingRef = useRef(false);
  const doodleHistoryRef = useRef<string[]>([]);
  const [audioLibOpen, setAudioLibOpen] = useState(false);
  const [audioLibTab, setAudioLibTab] = useState<AudioLibraryTab>('vedette');
  const [showAudioAdvanced, setShowAudioAdvanced] = useState(false);
  const [localAudioLibrary, setLocalAudioLibrary] = useState<LocalAudioEntry[]>([]);
  useEffect(() => {
    if (openExportSignal && openExportSignal > 0) {
      setActiveTool('export');
    }
  }, [openExportSignal]);
  const [isClipSelected, setIsClipSelected] = useState(true);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [activeAudioFocus, setActiveAudioFocus] = useState<'none' | 'eq' | 'reverb'>('none');
  const eqSectionRef = useRef<HTMLDivElement | null>(null);
  const toolSheetSwipe = useSwipeSheet(() => {
    setActiveTool('none');
    setActiveAudioFocus('none');
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(project.trimStartSec || 0);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(
    project.stickers[0]?.id || null,
  );
  const [selectedTextLayerId, setSelectedTextLayerId] = useState<string | null>(
    project.customTexts[0]?.id || null,
  );
  const [reciterSearch, setReciterSearch] = useState('');
  const [bgCategory, setBgCategory] = useState<'All' | BackgroundCategory>('All');
  const [bgSearchQuery, setBgSearchQuery] = useState('');
  const [isRecordingVO, setIsRecordingVO] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(() => Array(28).fill(0.12));
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [pendingRecording, setPendingRecording] = useState<{
    url: string;
    durationSec: number;
    name: string;
  } | null>(null);
  const [isPreviewingRecording, setIsPreviewingRecording] = useState(false);
  const [previewRecProgress, setPreviewRecProgress] = useState(0);

  // Fast non-blocking Parole IA progress & client cache state
  const [ttsProgress, setTtsProgress] = useState(0);
  const [ttsEtaSec, setTtsEtaSec] = useState<number | null>(null);
  const [ttsStatusText, setTtsStatusText] = useState<string | null>(null);

  // Simple Cut Bar & Time Input state
  const [durationInput, setDurationInput] = useState('');
  const [startTimeInput, setStartTimeInput] = useState('00:00');
  const [endTimeInput, setEndTimeInput] = useState('00:30');
  const [cutFeedback, setCutFeedback] = useState<string | null>(null);
  const [draggingHandle, setDraggingHandle] = useState<'start' | 'end' | 'playhead' | null>(null);
  const cutBarRef = useRef<HTMLDivElement | null>(null);

  // Interactive Image / Logo Overlay Selection, Move & Resize
  const [selectedVisual, setSelectedVisual] = useState<
    'bg' | 'pip' | 'logo' | {kind: 'extra'; id: string} | null
  >(null);
  const [visualDrag, setVisualDrag] = useState<{
    layer: 'bg' | 'pip' | 'logo' | 'extra';
    id?: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    initX: number;
    initY: number;
    initSize: number;
  } | null>(null);
  const [, setMediaLoadTick] = useState(0);
  const previewFrameRef = useRef<HTMLDivElement | null>(null);

  // Audio track trim input state (HH:MM or MM:SS)
  const [audioTrimStartInput, setAudioTrimStartInput] = useState('00:00');
  const [audioTrimEndInput, setAudioTrimEndInput] = useState('00:30');

  // Export & AI / Direct Share state
  const [exportResolution, setExportResolution] = useState<ExportResolution>(
    hasProAccess ? '1080p' : '720p',
  );
  const [watermarkRemovedThisExport, setWatermarkRemovedThisExport] = useState(false);
  const [watermarkAdOpen, setWatermarkAdOpen] = useState(false);
  const [watermarkAdWarning, setWatermarkAdWarning] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('mp4');
  const [exportFps, setExportFps] = useState<ExportFPS>(30);
  const [exportAspect, setExportAspect] = useState<AspectRatio>(project.aspectRatio);
  const [selectedPlatformId, setSelectedPlatformId] = useState<PlatformRatioId>('yt_shorts');

  const prevUnlocked4KRef = useRef(unlocked4KFree);
  useEffect(() => {
    if (!prevUnlocked4KRef.current && unlocked4KFree) {
      setExportResolution('4K');
    }
    prevUnlocked4KRef.current = unlocked4KFree;
  }, [unlocked4KFree]);

  useEffect(() => {
    if (!hasProAccess && exportResolution === '1080p') {
      setExportResolution('720p');
    } else if (!canUse4K && exportResolution === '4K') {
      setExportResolution(hasProAccess ? '1080p' : '720p');
    }
  }, [canUse4K, hasProAccess, exportResolution]);
  const [localExporting, setLocalExporting] = useState(false);
  const [localExportProgress, setLocalExportProgress] = useState(0);
  const [localExportRemainingSec, setLocalExportRemainingSec] = useState<number | null>(null);
  const [localExportStageLabel, setLocalExportStageLabel] = useState<string>('');
  const [localExportFormat, setLocalExportFormat] = useState<ExportFormat>('mp4');
  const [localExportDoneUrl, setLocalExportDoneUrl] = useState<string | null>(null);
  const [localExportError, setLocalExportError] = useState<string | null>(null);
  const exporting = bgExportJob ? bgExportJob.status === 'running' : localExporting;
  const exportProgress = bgExportJob ? bgExportJob.progress : localExportProgress;
  const exportRemainingSec = bgExportJob ? bgExportJob.remainingSec : localExportRemainingSec;
  const exportStageLabel = bgExportJob ? bgExportJob.stageLabel : localExportStageLabel;
  const exportDoneFormat: ExportFormat = bgExportJob ? bgExportJob.format : localExportFormat;
  const exportDoneUrl = bgExportJob ? bgExportJob.resultUrl : localExportDoneUrl;
  const exportError = bgExportJob ? bgExportJob.error : localExportError;
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [aiTopicInput, setAiTopicInput] = useState('');
  const [aiActionBusy, setAiActionBusy] = useState<'script' | 'translate' | 'voice' | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const pipImgRef = useRef<HTMLImageElement | null>(null);
  const extraPhotoImgsRef = useRef<Record<string, HTMLImageElement>>({});
  const clipImagesRef = useRef<Record<string, HTMLImageElement>>({});
  const clipVideosRef = useRef<Record<string, HTMLVideoElement>>({});
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const voAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioDspCtxRef = useRef<AudioContext | null>(null);
  const audioDspBusRef = useRef<GainNode | null>(null);
  const audioDspChainRef = useRef<AudioDspChainHandle | null>(null);
  const dspAttachedElsRef = useRef<WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>>(
    new WeakMap(),
  );
  const stabilizerRef = useRef<MotionStabilizer | null>(null);
  const [cutoutLoading, setCutoutLoading] = useState(false);
  const [cutoutError, setCutoutError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voStreamRef = useRef<MediaStream | null>(null);
  const voAnalyserCtxRef = useRef<AudioContext | null>(null);
  const voAnalyserRafRef = useRef<number | null>(null);
  const voTimerRef = useRef<number | null>(null);
  const voStartTimeRef = useRef<number>(0);
  const previewRecAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsClientCacheRef = useRef<Map<string, {url: string; mimeType: string}>>(new Map());
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsProgressTimerRef = useRef<number | null>(null);
  const lastLoadedAyahRef = useRef<number | null>(null);

  const logoFileRef = useRef<HTMLInputElement>(null);
  const bgFileRef = useRef<HTMLInputElement>(null);
  const pipFileRef = useRef<HTMLInputElement>(null);
  const multiPhotoFileRef = useRef<HTMLInputElement>(null);
  const videoOnlyFileRef = useRef<HTMLInputElement>(null);
  const multiClipFileRef = useRef<HTMLInputElement>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);

  const clips = project.clips || [];

  const totalDuration = useMemo(() => {
    if (clips.length > 0) {
      return Math.max(1, getTotalClipsDuration(clips));
    }
    const last = project.segments[project.segments.length - 1];
    return Math.max(4, last ? last.endSec : 12);
  }, [clips, project.segments]);

  const effectiveEnd =
    clips.length > 0
      ? totalDuration
      : Math.min(totalDuration, project.trimEndSec || totalDuration);
  const effectiveStart =
    clips.length > 0
      ? 0
      : Math.max(0, Math.min(effectiveEnd - 1, project.trimStartSec));

  const surahInfo = getSurahByNumber(project.surahNumber);
  const reciterInfo = getReciterById(project.reciterId);
  const activeBgAsset = getBackgroundById(project.backgroundId);

  const previewDimensions = useMemo(() => {
    if (project.aspectRatio === '16:9') return {w: 640, h: 360};
    if (project.aspectRatio === '1:1') return {w: 480, h: 480};
    if (project.aspectRatio === '4:5') return {w: 432, h: 540};
    return {w: 360, h: 640};
  }, [project.aspectRatio]);

  const isWeakPreview = connectionQuality === 'weak' || lowDataMode;
  const [isPhoneViewport, setIsPhoneViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 767 : false,
  );
  useEffect(() => {
    const onResize = () => setIsPhoneViewport(window.innerWidth <= 767);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const canvasPreviewDimensions = useMemo(() => {
    // Cap preview memory on phones to max 720p; 4K stays strictly for export
    const maxLongEdge = isWeakPreview ? 420 : isPhoneViewport ? 720 : 720;
    const baseLong = Math.max(previewDimensions.w, previewDimensions.h);
    const scale = Math.min(1, maxLongEdge / Math.max(1, baseLong));
    return {
      w: Math.max(180, Math.round(previewDimensions.w * scale)),
      h: Math.max(180, Math.round(previewDimensions.h * scale)),
    };
  }, [previewDimensions, isWeakPreview, isPhoneViewport]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasPinchRef = useRef<{dist: number; zoom: number} | null>(null);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFs);
    return () => document.removeEventListener('fullscreenchange', syncFs);
  }, []);

  const handleToggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
      } else {
        void document.documentElement.requestFullscreen?.();
      }
    } catch {
      // ignore unsupported fullscreen API
    }
  };

  const handleSplitClipById = (clipId: string) => {
    onUpdateProject((prev) => {
      const list = prev.clips || [];
      const idx = list.findIndex((c) => c.id === clipId);
      if (idx < 0) return prev;
      const target = list[idx];
      const span = target.trimEndSec - target.trimStartSec;
      if (span < 1) return prev;
      const mid = Number((target.trimStartSec + span / 2).toFixed(2));
      const first: MediaClip = {...target, trimEndSec: mid};
      const second: MediaClip = {
        ...target,
        id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trimStartSec: mid,
        naturalDurationSec: target.naturalDurationSec,
        transitionIn: 'none',
      };
      const next = [...list];
      next.splice(idx, 1, first, second);
      return {...prev, clips: next};
    });
    setCutFeedback(t.splitClipTool);
  };

  useEffect(() => {
    if (project.backgroundHidden) {
      bgVideoRef.current = null;
      bgImgRef.current = null;
      return;
    }

    const bgAsset = getBackgroundById(project.backgroundId);
    const src = project.customBackgroundUrl || bgAsset.imageUrl;

    if (project.customBackgroundKind === 'video' && src) {
      const vid = document.createElement('video');
      vid.src = src;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.onloadeddata = () => setMediaLoadTick((n) => n + 1);
      bgVideoRef.current = vid;
      bgImgRef.current = null;
      return;
    }

    bgVideoRef.current = null;
    if (src) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => setMediaLoadTick((n) => n + 1);
      img.onerror = () => {
        if (bgImgRef.current === img) {
          bgImgRef.current = null;
          setMediaLoadTick((n) => n + 1);
        }
      };
      img.src = src;
      bgImgRef.current = img;
    } else {
      bgImgRef.current = null;
    }
  }, [
    project.backgroundId,
    project.backgroundHidden,
    project.customBackgroundUrl,
    project.customBackgroundKind,
  ]);

  // Keep background video synced with timeline playback & scrubbing
  useEffect(() => {
    if (clips.length > 0) return;
    const vid = bgVideoRef.current;
    if (!vid || project.customBackgroundKind !== 'video') return;
    vid.playbackRate = Math.max(0.25, Math.min(4, project.playbackSpeed || 1));
    const dur = Number.isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 0;
    const targetTime = dur > 0 ? currentTime % dur : currentTime;
    if (Math.abs(vid.currentTime - targetTime) > 0.35) {
      try {
        vid.currentTime = targetTime;
      } catch {
        // ignore seek before readyState
      }
    }
    if (isPlaying) {
      if (vid.paused) vid.play().catch(() => {});
    } else if (!vid.paused) {
      vid.pause();
    }
  }, [clips.length, isPlaying, currentTime, project.customBackgroundKind, project.playbackSpeed]);

  // Preload all multi-clip images & videos into refs for instant preview + transitions
  useEffect(() => {
    const activeIds = new Set(clips.map((c) => c.id));

    for (const id of Object.keys(clipImagesRef.current)) {
      if (!activeIds.has(id)) {
        delete clipImagesRef.current[id];
      }
    }
    for (const id of Object.keys(clipVideosRef.current)) {
      if (!activeIds.has(id)) {
        try {
          clipVideosRef.current[id].pause();
          clipVideosRef.current[id].removeAttribute('src');
        } catch {
          // ignore
        }
        delete clipVideosRef.current[id];
      }
    }

    for (const clip of clips) {
      if (clip.kind === 'photo') {
        if (!clipImagesRef.current[clip.id] || clipImagesRef.current[clip.id].dataset.src !== clip.url) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.dataset.src = clip.url;
          img.onload = () => setMediaLoadTick((n) => n + 1);
          img.src = clip.url;
          clipImagesRef.current[clip.id] = img;
        }
      } else {
        if (!clipVideosRef.current[clip.id] || clipVideosRef.current[clip.id].dataset.src !== clip.url) {
          const vid = document.createElement('video');
          vid.src = clip.url;
          vid.dataset.src = clip.url;
          vid.playsInline = true;
          vid.preload = 'auto';
          vid.onloadeddata = () => setMediaLoadTick((n) => n + 1);
          clipVideosRef.current[clip.id] = vid;
        }
        if (
          clip.thumbnailUrl &&
          (!clipImagesRef.current[clip.id] || clipImagesRef.current[clip.id].dataset.src !== clip.thumbnailUrl)
        ) {
          const thumb = new Image();
          thumb.dataset.src = clip.thumbnailUrl;
          thumb.onload = () => setMediaLoadTick((n) => n + 1);
          thumb.src = clip.thumbnailUrl;
          clipImagesRef.current[clip.id] = thumb;
        }
      }
    }
  }, [clips]);

  // Sync active multi-clip video playback, trim bounds, speed, REAL reverse scrub, and per-clip audio
  useEffect(() => {
    if (clips.length === 0) return;
    const active = findActiveClipAtTime(clips, currentTime);
    const activeId = active?.clip.kind === 'video' ? active.clip.id : null;

    for (const clip of clips) {
      if (clip.kind !== 'video') continue;
      const vid = clipVideosRef.current[clip.id];
      if (!vid) continue;

      if (clip.id === activeId && active) {
        if (clip.reversed) {
          // Real backward frame playback via currentTime stepping (pause forward native play)
          if (!vid.paused) vid.pause();
          vid.muted = true;
          if (!vid.seeking && Math.abs(vid.currentTime - active.sourceTimeSec) > 0.04) {
            try {
              vid.currentTime = active.sourceTimeSec;
            } catch {
              // ignore before loaded
            }
          }
        } else {
          const clipVol = project.muted ? 0 : Math.min(1, Math.max(0, clip.volume ?? 1));
          vid.volume = clipVol;
          vid.muted = clipVol <= 0.005;
          vid.playbackRate = getClipSpeed(clip);
          if (!vid.seeking && Math.abs(vid.currentTime - active.sourceTimeSec) > 0.35) {
            try {
              vid.currentTime = active.sourceTimeSec;
            } catch {
              // ignore before loaded
            }
          }
          if (isPlaying) {
            if (vid.paused) vid.play().catch(() => {});
          } else if (!vid.paused) {
            vid.pause();
          }
        }
      } else {
        if (!vid.paused) vid.pause();
        vid.muted = true;
      }
    }
  }, [clips, isPlaying, currentTime, project.muted]);

  // Reset light motion stabilizer whenever toggled
  useEffect(() => {
    if (project.stabilize) {
      if (!stabilizerRef.current) {
        stabilizerRef.current = createMotionStabilizer();
      } else {
        stabilizerRef.current.reset();
      }
    } else {
      stabilizerRef.current?.reset();
    }
  }, [project.stabilize]);

  // Lazily load real @mediapipe/selfie_segmentation when an AI cutout mode is selected
  useEffect(() => {
    if (!isAiCutoutMode(project.cutoutMode)) {
      setCutoutLoading(false);
      setCutoutError(null);
      clearSegmentationMask();
      return;
    }
    let cancelled = false;
    setCutoutLoading(true);
    setCutoutError(null);
    ensureSegmentationModel()
      .then(() => {
        if (!cancelled) {
          setCutoutLoading(false);
          setCutoutError(null);
          setMediaLoadTick((n) => n + 1);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCutoutLoading(false);
          setCutoutError(OFFLINE_AI_CUTOUT_ERROR);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [project.cutoutMode]);

  useEffect(() => {
    if (!project.logo.dataUrl) {
      logoImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => setMediaLoadTick((n) => n + 1);
    img.src = project.logo.dataUrl;
    logoImgRef.current = img;
  }, [project.logo.dataUrl]);

  useEffect(() => {
    if (!project.pip?.dataUrl) {
      pipImgRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => setMediaLoadTick((n) => n + 1);
    img.src = project.pip.dataUrl;
    pipImgRef.current = img;
  }, [project.pip?.dataUrl]);

  useEffect(() => {
    const list = project.extraPhotos || [];
    const activeIds = new Set(list.map((p) => p.id).filter(Boolean) as string[]);
    for (const k of Object.keys(extraPhotoImgsRef.current)) {
      if (!activeIds.has(k)) delete extraPhotoImgsRef.current[k];
    }
    for (const p of list) {
      if (!p.id || !p.dataUrl) continue;
      const existing = extraPhotoImgsRef.current[p.id];
      if (!existing || existing.dataset?.src !== p.dataUrl) {
        const img = new Image();
        img.dataset.src = p.dataUrl;
        img.onload = () => setMediaLoadTick((n) => n + 1);
        img.src = p.dataUrl;
        extraPhotoImgsRef.current[p.id] = img;
      }
    }
  }, [project.extraPhotos]);

  useEffect(() => {
    const aStart = project.audioMix.musicTrimStartSec ?? 0;
    const aEnd =
      project.audioMix.musicTrimEndSec ??
      project.audioMix.musicDurationSec ??
      Math.max(15, totalDuration);
    setAudioTrimStartInput(formatTime(aStart));
    setAudioTrimEndInput(formatTime(aEnd));
  }, [
    project.audioMix.musicTrimStartSec,
    project.audioMix.musicTrimEndSec,
    project.audioMix.musicDurationSec,
    totalDuration,
  ]);

  useEffect(() => {
    setExportAspect(project.aspectRatio);
  }, [project.aspectRatio]);

  // Helper to attach HTMLAudioElement into the real shared Web Audio DSP preview chain
  const ensureAudioDspChain = () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioDspCtxRef.current) {
      const ctx = new AudioCtx();
      const bus = ctx.createGain();
      bus.gain.value = 1;
      const resolvedReverb: ReverbPresetId =
        project.reverbPreset ??
        (project.voiceEffect === 'mosque'
          ? 'mosque'
          : project.voiceEffect === 'warm'
            ? 'warm'
            : 'none');
      audioDspChainRef.current = buildAudioDspChain(ctx, bus, ctx.destination, {
        eq: project.audioEq || DEFAULT_AUDIO_EQ,
        reverbPreset: resolvedReverb,
        voiceEnhance: Boolean(project.voiceEnhance),
      });
      audioDspCtxRef.current = ctx;
      audioDspBusRef.current = bus;
    }
    if (audioDspCtxRef.current.state === 'suspended') {
      audioDspCtxRef.current.resume().catch(() => {});
    }
    return {
      ctx: audioDspCtxRef.current,
      bus: audioDspBusRef.current!,
      chain: audioDspChainRef.current!,
    };
  };

  const connectElToDsp = (el: HTMLAudioElement) => {
    const dsp = ensureAudioDspChain();
    if (!dsp) return;
    if (!dspAttachedElsRef.current.has(el)) {
      try {
        const srcNode = dsp.ctx.createMediaElementSource(el);
        srcNode.connect(dsp.bus);
        dspAttachedElsRef.current.set(el, srcNode);
      } catch {
        // Fallback: browser keeps playing element directly if already connected or blocked
      }
    }
  };

  const resolvePreviewAudioUrl = (rawUrl: string): string => {
    try {
      const parsed = new URL(rawUrl, window.location.href);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        parsed.origin !== window.location.origin
      ) {
        return `/api/audio-proxy?url=${encodeURIComponent(rawUrl)}`;
      }
    } catch {
      // ignore
    }
    return rawUrl;
  };

  // Live-update EQ, Reverb & Voice Enhance DSP nodes whenever sliders/presets move
  useEffect(() => {
    if (!audioDspChainRef.current) return;
    const resolvedReverb: ReverbPresetId =
      project.reverbPreset ??
      (project.voiceEffect === 'mosque'
        ? 'mosque'
        : project.voiceEffect === 'warm'
          ? 'warm'
          : 'none');
    audioDspChainRef.current.update({
      eq: project.audioEq || DEFAULT_AUDIO_EQ,
      reverbPreset: resolvedReverb,
      voiceEnhance: Boolean(project.voiceEnhance),
    });
  }, [project.audioEq, project.reverbPreset, project.voiceEnhance, project.voiceEffect]);

  // Multi-track Audio & Ambient SFX Playback Engine (with REAL EQ + Reverb + Voice Enhance DSP)
  useEffect(() => {
    if (!isPlaying || project.muted) {
      audioRef.current?.pause();
      musicAudioRef.current?.pause();
      voAudioRef.current?.pause();
      ambientAudioEngine.stopAll();
      return;
    }

    ensureAudioDspChain();

    const mix = project.audioMix;
    const activeSeg = findActiveSegment(project.segments, currentTime);
    const rawSpeed = activeSeg?.speed || project.playbackSpeed || 1;
    const voiceFxRate =
      project.voiceEffect === 'deep'
        ? 0.92
        : project.voiceEffect === 'mosque'
          ? 0.97
          : project.voiceEffect === 'warm'
            ? 0.98
            : project.voiceEffect === 'radio'
              ? 1.03
              : 1;
    const safeRate = Math.max(0.25, Math.min(4, rawSpeed * voiceFxRate));

    let fadeGain = 1;
    const elapsedFromStart = Math.max(0, currentTime - effectiveStart);
    const remainToEnd = Math.max(0, effectiveEnd - currentTime);
    if (mix.fadeIn && elapsedFromStart < 1.2) {
      fadeGain = Math.min(fadeGain, Math.max(0.15, elapsedFromStart / 1.2));
    }
    if (mix.fadeOut && remainToEnd < 1.2) {
      fadeGain = Math.min(fadeGain, Math.max(0.15, remainToEnd / 1.2));
    }

    if (mix.sfxId !== 'none') {
      ambientAudioEngine.startSFX(mix.sfxId, mix.sfxVolume * fadeGain);
    } else {
      ambientAudioEngine.stop();
    }

    if (mix.musicTrackUrl) {
      if (!musicAudioRef.current || musicAudioRef.current.dataset.src !== mix.musicTrackUrl) {
        musicAudioRef.current?.pause();
        const mAudio = new Audio(resolvePreviewAudioUrl(mix.musicTrackUrl));
        mAudio.crossOrigin = 'anonymous';
        mAudio.dataset.src = mix.musicTrackUrl;
        mAudio.loop = false;
        connectElToDsp(mAudio);
        musicAudioRef.current = mAudio;
      }
      const mAudio = musicAudioRef.current;
      const aStart = Math.max(0, mix.musicTrimStartSec ?? 0);
      const naturalDur =
        mix.musicDurationSec ??
        (Number.isFinite(mAudio.duration) && mAudio.duration > 0 ? mAudio.duration : 180);
      const aEnd = Math.max(aStart + 0.5, mix.musicTrimEndSec ?? naturalDur);
      const aSpan = Math.max(0.5, aEnd - aStart);
      const offsetInTrim = Math.max(0, currentTime - effectiveStart) % aSpan;
      const desiredTime = aStart + offsetInTrim;

      if (Math.abs(mAudio.currentTime - desiredTime) > 0.45) {
        try {
          mAudio.currentTime = desiredTime;
        } catch {
          // ignore
        }
      }
      mAudio.volume = Math.min(1, mix.musicVolume * fadeGain);
      mAudio.playbackRate = Math.max(0.25, Math.min(4, rawSpeed));
      if (mAudio.paused) {
        mAudio.play().catch(() => {});
      }
    } else {
      musicAudioRef.current?.pause();
    }

    if (mix.voiceOverUrl) {
      if (!voAudioRef.current || voAudioRef.current.dataset.src !== mix.voiceOverUrl) {
        voAudioRef.current?.pause();
        const vAudio = new Audio(resolvePreviewAudioUrl(mix.voiceOverUrl));
        vAudio.crossOrigin = 'anonymous';
        vAudio.dataset.src = mix.voiceOverUrl;
        vAudio.loop = true;
        connectElToDsp(vAudio);
        voAudioRef.current = vAudio;
      }
      voAudioRef.current.volume = Math.min(1, fadeGain);
      if (voAudioRef.current.paused) {
        voAudioRef.current.play().catch(() => {});
      }
    }

    const recVol = Math.min(1, (mix.reciterVolume ?? project.audioVolume) * fadeGain);
    if (project.customAudioUrl) {
      if (!audioRef.current || audioRef.current.dataset.src !== project.customAudioUrl) {
        const audio = new Audio(resolvePreviewAudioUrl(project.customAudioUrl));
        audio.crossOrigin = 'anonymous';
        audio.dataset.src = project.customAudioUrl;
        connectElToDsp(audio);
        audioRef.current = audio;
      }
      audioRef.current.volume = recVol;
      audioRef.current.playbackRate = safeRate;
      if (audioRef.current.paused) audioRef.current.play().catch(() => {});
      return;
    }

    if (project.mode !== 'quran' || !activeSeg || activeSeg.frozen) {
      audioRef.current?.pause();
      return;
    }

    if (lastLoadedAyahRef.current !== activeSeg.ayahNumber || !audioRef.current) {
      lastLoadedAyahRef.current = activeSeg.ayahNumber;
      audioRef.current?.pause();
      const url = getAyahAudioUrl(reciterInfo, project.surahNumber, activeSeg.ayahNumber);
      const audio = new Audio(resolvePreviewAudioUrl(url));
      audio.crossOrigin = 'anonymous';
      audio.volume = recVol;
      audio.playbackRate = safeRate;
      connectElToDsp(audio);
      audioRef.current = audio;
      audio.play().catch(() => {});
    } else if (audioRef.current) {
      audioRef.current.volume = recVol;
      audioRef.current.playbackRate = safeRate;
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [
    isPlaying,
    currentTime,
    effectiveStart,
    effectiveEnd,
    project.mode,
    project.surahNumber,
    project.customAudioUrl,
    project.audioVolume,
    project.playbackSpeed,
    project.segments,
    project.audioMix,
    project.muted,
    project.voiceEnhance,
    project.voiceEffect,
    project.audioEq,
    project.reverbPreset,
    reciterInfo,
  ]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      musicAudioRef.current?.pause();
      voAudioRef.current?.pause();
      ambientAudioEngine.stopAll();
      audioDspChainRef.current?.dispose();
      audioDspChainRef.current = null;
      if (audioDspCtxRef.current) {
        audioDspCtxRef.current.close().catch(() => {});
        audioDspCtxRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setStartTimeInput(formatTime(effectiveStart));
    setEndTimeInput(formatTime(effectiveEnd));
    setDurationInput(formatTime(Math.max(1, effectiveEnd - effectiveStart)));
  }, [effectiveStart, effectiveEnd]);

  useEffect(() => {
    if (!cutFeedback) return;
    const timer = window.setTimeout(() => setCutFeedback(null), 2400);
    return () => window.clearTimeout(timer);
  }, [cutFeedback]);

  // Real-time Canvas Preview Loop (stops cleanly at effectiveEnd)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (isPlaying) {
        setCurrentTime((prev) => {
          let step = dt;
          if (clips.length === 0) {
            const seg = findActiveSegment(project.segments, prev);
            const segSpeed = seg?.speed || project.playbackSpeed || 1;
            step = dt * Math.min(100, Math.max(0.2, segSpeed));
          }
          const next = prev + step;
          if (next >= effectiveEnd) {
            setIsPlaying(false);
            return effectiveEnd;
          }
          return next;
        });
      }

      const drawIntervalMs = isWeakPreview ? 42 : 0;
      if (now - lastDrawTs >= drawIntervalMs) {
        lastDrawTs = now;
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const useCutout = isAiCutoutMode(project.cutoutMode);
            if (useCutout && !cutoutError) {
              const activeClip = findActiveClipAtTime(project.clips, currentTime);
              let segSrc: HTMLVideoElement | HTMLImageElement | null = null;
              if (activeClip) {
                if (activeClip.clip.kind === 'video') {
                  const v = clipVideosRef.current[activeClip.clip.id];
                  if (v && v.readyState >= 2) segSrc = v;
                } else {
                  const img = clipImagesRef.current[activeClip.clip.id];
                  if (img && img.complete && img.naturalWidth > 0) segSrc = img;
                }
              } else if (
                project.customBackgroundKind === 'video' &&
                bgVideoRef.current &&
                bgVideoRef.current.readyState >= 2
              ) {
                segSrc = bgVideoRef.current;
              } else if (
                bgImgRef.current &&
                bgImgRef.current.complete &&
                bgImgRef.current.naturalWidth > 0
              ) {
                segSrc = bgImgRef.current;
              }
              if (segSrc) {
                requestPreviewSegmentation(segSrc);
              }
            }

            const res: RenderResources = {
              bgImage: bgImgRef.current,
              bgVideo: bgVideoRef.current,
              logoImage: logoImgRef.current,
              pipImage: pipImgRef.current,
              extraImages: extraPhotoImgsRef.current,
              clipImages: clipImagesRef.current,
              clipVideos: clipVideosRef.current,
              stabilizer: project.stabilize ? stabilizerRef.current : null,
              segmentationMask: useCutout && !cutoutError ? getLatestSegmentationMask() : null,
              cutoutPreviewCheckerboard: project.cutoutMode === 'transparent',
              showAppWatermark: !(hasProAccess || watermarkRemovedThisExport),
            };
            renderProjectFrame(
              ctx,
              canvas.width,
              canvas.height,
              project,
              currentTime,
              res,
            );
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, project, clips.length, currentTime, effectiveStart, effectiveEnd, hasProAccess, watermarkRemovedThisExport, isWeakPreview]);

  const activeSeg = findActiveSegment(project.segments, currentTime);

  const toggleToolDrawer = (tool: EditorTool) => {
    setActiveTool((cur) => {
      const next = cur === tool ? 'none' : tool;
      if (next === 'sticker' || next === 'text') {
        setOverlaySubMode('none');
      } else {
        setOverlaySubMode('none');
      }
      return next;
    });
  };

  const isOverlayPanel = activeTool === 'sticker' || activeTool === 'text';

  const commitDoodleCanvas = () => {
    const dc = doodleCanvasRef.current;
    if (!dc) return;
    const url = dc.toDataURL('image/png');
    doodleHistoryRef.current = [...doodleHistoryRef.current.slice(-15), url];
    setDoodleOverlayUrl(url);
  };

  const handleClearDoodle = () => {
    const dc = doodleCanvasRef.current;
    if (dc) {
      const ctx = dc.getContext('2d');
      ctx?.clearRect(0, 0, dc.width, dc.height);
    }
    doodleHistoryRef.current = [];
    setDoodleOverlayUrl(null);
  };

  const handleUndoDoodle = () => {
    const dc = doodleCanvasRef.current;
    if (!dc) return;
    const ctx = dc.getContext('2d');
    if (!ctx) return;
    const nextStack = doodleHistoryRef.current.slice(0, -1);
    doodleHistoryRef.current = nextStack;
    ctx.clearRect(0, 0, dc.width, dc.height);
    const prevUrl = nextStack[nextStack.length - 1];
    if (!prevUrl) {
      setDoodleOverlayUrl(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, dc.width, dc.height);
      setDoodleOverlayUrl(prevUrl);
    };
    img.src = prevUrl;
  };

  const handleTogglePlay = () => {
    if (!isPlaying && currentTime >= effectiveEnd - 0.15) {
      setCurrentTime(effectiveStart);
    }
    setIsPlaying((p) => !p);
  };

  const reindexSegments = (segs: VideoProject['segments']) => {
    let cursor = 0;
    const updated = segs.map((seg) => {
      const dur = Math.max(1.5, seg.endSec - seg.startSec);
      const item = {
        ...seg,
        startSec: Number(cursor.toFixed(2)),
        endSec: Number((cursor + dur).toFixed(2)),
      };
      cursor += dur;
      return item;
    });
    return {updated, total: Number(cursor.toFixed(2))};
  };

  const applyExactCut = (rawStart: number, rawEnd: number) => {
    const targetStart = Math.max(0, Math.min(10795, Math.round(rawStart * 10) / 10));
    const targetEnd = Math.max(targetStart + 1, Math.min(10800, Math.round(rawEnd * 10) / 10));

    onUpdateProject((prev) => {
      const currentLast = prev.segments[prev.segments.length - 1];
      const currentTotal = Math.max(4, currentLast ? currentLast.endSec : 12);
      let nextSegments = prev.segments;

      if (targetEnd > currentTotal && prev.segments.length > 0) {
        const scale = targetEnd / currentTotal;
        let cursor = 0;
        nextSegments = prev.segments.map((seg, idx) => {
          const scaledDur = (seg.endSec - seg.startSec) * scale;
          const startSec = Number(cursor.toFixed(2));
          cursor += scaledDur;
          const endSec =
            idx === prev.segments.length - 1
              ? Number(targetEnd.toFixed(2))
              : Number(cursor.toFixed(2));
          return {...seg, startSec, endSec};
        });
      }

      return {
        ...prev,
        segments: nextSegments,
        trimStartSec: targetStart,
        trimEndSec: targetEnd,
      };
    });

    setIsPlaying(false);
    setCurrentTime(targetStart);
    setCutFeedback(`${t.cutAppliedMsg} (${formatTime(targetStart)} - ${formatTime(targetEnd)})`);
  };

  const handleApplyDurationInput = () => {
    const parsed = parseTimeInput(durationInput);
    if (parsed === null || parsed < 1) return;
    const startSec = Math.max(0, parseTimeInput(startTimeInput) ?? effectiveStart);
    applyExactCut(startSec, startSec + parsed);
  };

  const handleCommitStartEndInputs = () => {
    const parsedStart = parseTimeInput(startTimeInput);
    const parsedEnd = parseTimeInput(endTimeInput);
    if (parsedStart === null && parsedEnd === null) return;
    const nextStart = parsedStart !== null ? Math.max(0, parsedStart) : effectiveStart;
    const nextEnd =
      parsedEnd !== null ? Math.max(nextStart + 1, parsedEnd) : Math.max(nextStart + 1, effectiveEnd);
    applyExactCut(nextStart, nextEnd);
  };

  // Dragging START / END / playhead on the bottom thumbnail timeline
  useEffect(() => {
    if (!draggingHandle) return;

    const handleMove = (ev: PointerEvent) => {
      const bar = cutBarRef.current;
      if (!bar) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const timeAtCursor = Number((ratio * totalDuration).toFixed(1));

      if (draggingHandle === 'start') {
        const clamped = Math.max(0, Math.min(effectiveEnd - 1, timeAtCursor));
        onUpdateProject((prev) => ({...prev, trimStartSec: clamped}));
        setCurrentTime(clamped);
      } else if (draggingHandle === 'end') {
        const clamped = Math.min(totalDuration, Math.max(effectiveStart + 1, timeAtCursor));
        onUpdateProject((prev) => ({...prev, trimEndSec: clamped}));
        setCurrentTime(clamped);
      } else if (draggingHandle === 'playhead') {
        const clamped = Math.max(effectiveStart, Math.min(effectiveEnd, timeAtCursor));
        setCurrentTime(clamped);
      }
    };

    const handleUp = () => {
      setDraggingHandle(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingHandle, totalDuration, effectiveStart, effectiveEnd, onUpdateProject]);

  const handleSimpleCutAtPlayhead = () => {
    if (currentTime > effectiveStart + 1 && currentTime < effectiveEnd - 0.4) {
      applyExactCut(effectiveStart, currentTime);
    } else {
      handleCommitStartEndInputs();
    }
  };

  const handleSplitAtPlayhead = () => {
    let segIdx = project.segments.findIndex(
      (s) => currentTime > s.startSec + 0.4 && currentTime < s.endSec - 0.4,
    );
    let splitAt = currentTime;

    if (segIdx === -1 && activeSeg) {
      segIdx = project.segments.findIndex((s) => s.id === activeSeg.id);
      if (segIdx !== -1 && activeSeg.endSec - activeSeg.startSec >= 1.6) {
        splitAt = Number(((activeSeg.startSec + activeSeg.endSec) / 2).toFixed(2));
      } else {
        segIdx = -1;
      }
    }

    if (segIdx === -1) return;
    const target = project.segments[segIdx];
    const partA = {
      ...target,
      id: `${target.id}-a-${Date.now()}`,
      endSec: Number(splitAt.toFixed(2)),
    };
    const partB = {
      ...target,
      id: `${target.id}-b-${Date.now()}`,
      startSec: Number(splitAt.toFixed(2)),
    };
    onUpdateProject((prev) => ({
      ...prev,
      segments: [
        ...prev.segments.slice(0, segIdx),
        partA,
        partB,
        ...prev.segments.slice(segIdx + 1),
      ],
    }));
    setCutFeedback(`${t.splitClipTool} (${formatTime(splitAt)})`);
  };

  const handleDuplicateClip = () => {
    if (!activeSeg) return;
    const idx = project.segments.findIndex((s) => s.id === activeSeg.id);
    if (idx === -1) return;
    const copy = {
      ...activeSeg,
      id: `${activeSeg.id}-dup-${Date.now()}`,
    };
    const nextList = [
      ...project.segments.slice(0, idx + 1),
      copy,
      ...project.segments.slice(idx + 1),
    ];
    const {updated, total} = reindexSegments(nextList);
    onUpdateProject((prev) => ({
      ...prev,
      segments: updated,
      trimEndSec: total,
    }));
    setCutFeedback(t.duplicateBtn);
  };

  const handleFreezeFrame = () => {
    if (!activeSeg) return;
    const idx = project.segments.findIndex((s) => s.id === activeSeg.id);
    if (idx === -1) return;
    const freezeClip = {
      ...activeSeg,
      id: `${activeSeg.id}-freeze-${Date.now()}`,
      startSec: 0,
      endSec: 3,
      frozen: true,
    };
    const nextList = [
      ...project.segments.slice(0, idx + 1),
      freezeClip,
      ...project.segments.slice(idx + 1),
    ];
    const {updated, total} = reindexSegments(nextList);
    onUpdateProject((prev) => ({
      ...prev,
      segments: updated,
      trimEndSec: total,
    }));
    setCutFeedback(`${t.freezeTool} (+3s)`);
  };

  const handleDeleteCutOrSegment = () => {
    if (project.segments.length > 1 && activeSeg) {
      const remaining = project.segments.filter((s) => s.id !== activeSeg.id);
      const {updated, total} = reindexSegments(remaining);
      onUpdateProject((prev) => ({
        ...prev,
        segments: updated,
        trimStartSec: 0,
        trimEndSec: total,
      }));
      setIsPlaying(false);
      setCurrentTime(0);
      setCutFeedback(t.eraseClipTool);
      return;
    }
    onUpdateProject((prev) => ({
      ...prev,
      trimStartSec: 0,
      trimEndSec: totalDuration,
    }));
    setIsPlaying(false);
    setCurrentTime(0);
    setCutFeedback(t.eraseClipTool);
  };

  const handleAICut = () => {
    onUpdateProject((prev) => {
      let cursor = 0;
      const tightened = prev.segments.map((seg) => {
        const dur = Math.max(2.5, Math.min(3.5, (seg.endSec - seg.startSec) * 0.75));
        const next = {
          ...seg,
          startSec: Number(cursor.toFixed(2)),
          endSec: Number((cursor + dur).toFixed(2)),
          transition: seg.transition || ('fade' as TransitionId),
        };
        cursor += dur;
        return next;
      });
      const total = Math.max(4, Number(cursor.toFixed(2)));
      return {
        ...prev,
        segments: tightened,
        trimStartSec: 0,
        trimEndSec: total,
      };
    });
    setIsPlaying(false);
    setCurrentTime(0);
    setCutFeedback(t.aiCutTool);
  };

  const handleApplyTemplateInEditor = (tplId: TemplateId) => {
    const tpl = TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    onStartNewVideo?.();
    onUpdateProject((prev) => ({
      ...prev,
      backgroundId: tpl.backgroundId,
      backgroundHidden: false,
      customBackgroundUrl: null,
      customBackgroundKind: null,
      filterId: tpl.filterId,
      textStyle: {...prev.textStyle, color: tpl.textColor},
    }));
    setCutFeedback(t.templatesData[tplId].name);
  };

  const handleDoneCut = () => {
    setIsPlaying(false);
    setCutFeedback(`${t.doneBtn} · ${formatTime(effectiveEnd - effectiveStart)}`);
    setActiveTool('none');
  };

  const handleToggleSticker = (type: StickerType) => {
    const label = t.stickers[type];
    const exists = project.stickers.find((s) => s.type === type && !s.emoji);
    if (exists) {
      onUpdateProject((prev) => ({
        ...prev,
        stickers: prev.stickers.filter((s) => s.id !== exists.id),
      }));
      if (selectedStickerId === exists.id) setSelectedStickerId(null);
      return;
    }

    const defaultPos: Record<StickerType, {x: number; y: number}> = {
      bismillah: {x: 50, y: 16},
      'gold-frame': {x: 50, y: 50},
      'mosque-arch': {x: 50, y: 50},
      crescent: {x: 82, y: 14},
      'surah-badge': {x: 50, y: 12},
      lantern: {x: 16, y: 18},
      'reciter-tag': {x: 50, y: 88},
      'atlas-seal': {x: 50, y: 93},
    };
    const newSticker: ActiveSticker = {
      id: `stk-${type}-${Date.now()}`,
      type,
      label,
      x: defaultPos[type].x,
      y: defaultPos[type].y,
      scale: 1,
      opacity: 0.92,
    };
    onUpdateProject((prev) => ({
      ...prev,
      stickers: [...prev.stickers, newSticker],
    }));
    setSelectedStickerId(newSticker.id);
  };

  const handleAddEmojiSticker = (emoji: string) => {
    const newSticker: ActiveSticker = {
      id: `emoji-${Date.now()}`,
      type: 'crescent',
      label: emoji,
      emoji,
      x: 50,
      y: 24,
      scale: 1.2,
      opacity: 1,
    };
    onUpdateProject((prev) => ({
      ...prev,
      stickers: [...prev.stickers, newSticker],
    }));
    setSelectedStickerId(newSticker.id);
  };

  const handleAddCustomTextLayer = () => {
    const newLayer: CustomTextLayer = {
      id: `txt-${Date.now()}`,
      text: t.extraTextPlaceholder,
      font: 'Cairo',
      color: '#C4B5FD',
      outlineColor: '#0A0A0A',
      outlineWidth: 2,
      shadow: true,
      size: 20,
      x: 50,
      y: 26,
      animation: 'fade',
    };
    onUpdateProject((prev) => ({
      ...prev,
      customTexts: [...prev.customTexts, newLayer],
    }));
    setSelectedTextLayerId(newLayer.id);
  };

  // Interactive pointer drag/resize on preview for Background, PIP Photo & Logo
  useEffect(() => {
    if (!visualDrag) return;

    const handleMove = (ev: PointerEvent) => {
      const frame = previewFrameRef.current;
      if (!frame) return;
      const rect = frame.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const dxPct = ((ev.clientX - visualDrag.startClientX) / rect.width) * 100;
      const dyPct = ((ev.clientY - visualDrag.startClientY) / rect.height) * 100;

      if (visualDrag.layer === 'pip') {
        if (visualDrag.mode === 'move') {
          const nextX = Math.max(8, Math.min(92, Math.round(visualDrag.initX + dxPct)));
          const nextY = Math.max(8, Math.min(92, Math.round(visualDrag.initY + dyPct)));
          onUpdateProject((prev) =>
            prev.pip ? {...prev, pip: {...prev.pip, x: nextX, y: nextY}} : prev,
          );
        } else {
          const nextSize = Math.max(15, Math.min(85, Math.round(visualDrag.initSize + dxPct)));
          onUpdateProject((prev) =>
            prev.pip ? {...prev, pip: {...prev.pip, size: nextSize}} : prev,
          );
        }
      } else if (visualDrag.layer === 'logo') {
        if (visualDrag.mode === 'move') {
          const nextX = Math.max(6, Math.min(94, Math.round(visualDrag.initX + dxPct)));
          const nextY = Math.max(6, Math.min(94, Math.round(visualDrag.initY + dyPct)));
          onUpdateProject((prev) => ({
            ...prev,
            logo: {...prev.logo, customX: nextX, customY: nextY},
          }));
        } else {
          const nextSize = Math.max(24, Math.min(180, Math.round(visualDrag.initSize + dxPct * 1.4)));
          onUpdateProject((prev) => ({
            ...prev,
            logo: {...prev.logo, size: nextSize},
          }));
        }
      } else if (visualDrag.layer === 'extra' && visualDrag.id) {
        if (visualDrag.mode === 'move') {
          const nextX = Math.max(8, Math.min(92, Math.round(visualDrag.initX + dxPct)));
          const nextY = Math.max(8, Math.min(92, Math.round(visualDrag.initY + dyPct)));
          onUpdateProject((prev) => ({
            ...prev,
            extraPhotos: (prev.extraPhotos || []).map((p) =>
              p.id === visualDrag.id ? {...p, x: nextX, y: nextY} : p,
            ),
          }));
        } else {
          const nextSize = Math.max(12, Math.min(90, Math.round(visualDrag.initSize + dxPct)));
          onUpdateProject((prev) => ({
            ...prev,
            extraPhotos: (prev.extraPhotos || []).map((p) =>
              p.id === visualDrag.id ? {...p, size: nextSize} : p,
            ),
          }));
        }
      } else if (visualDrag.layer === 'bg') {
        if (visualDrag.mode === 'move') {
          const nextCropX = Math.max(-75, Math.min(75, Math.round(visualDrag.initX + dxPct)));
          const nextCropY = Math.max(-75, Math.min(75, Math.round(visualDrag.initY + dyPct)));
          onUpdateProject((prev) => ({
            ...prev,
            transform: {...prev.transform, cropX: nextCropX, cropY: nextCropY},
          }));
        } else {
          const nextZoom = Math.max(
            1,
            Math.min(2.5, Number((visualDrag.initSize + dxPct * 0.015).toFixed(2))),
          );
          onUpdateProject((prev) => ({
            ...prev,
            transform: {...prev.transform, cropZoom: nextZoom},
          }));
        }
      }
    };

    const handleUp = () => setVisualDrag(null);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [visualDrag, onUpdateProject]);

  const handleDeleteBackgroundImage = () => {
    onUpdateProject((prev) => ({
      ...prev,
      customBackgroundUrl: null,
      customBackgroundKind: null,
      backgroundHidden: true,
      transform: {...prev.transform, cropX: 0, cropY: 0, cropZoom: 1},
    }));
    setSelectedVisual(null);
  };

  const handleDeletePipImage = () => {
    onUpdateProject((prev) => ({...prev, pip: null}));
    if (selectedVisual === 'pip') setSelectedVisual(null);
  };

  const handleDeleteLogoImage = () => {
    onUpdateProject((prev) => ({
      ...prev,
      logo: {
        ...prev.logo,
        dataUrl: null,
        fileName: undefined,
        customX: undefined,
        customY: undefined,
      },
    }));
    if (selectedVisual === 'logo') setSelectedVisual(null);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateProject((prev) => ({
        ...prev,
        logo: {
          ...prev.logo,
          dataUrl: String(reader.result || ''),
          fileName: file.name,
        },
      }));
      setSelectedVisual('logo');
    };
    reader.readAsDataURL(file);
  };

  const handlePipUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateProject((prev) => ({
        ...prev,
        pip: {
          dataUrl: String(reader.result || ''),
          x: prev.pip?.x ?? 75,
          y: prev.pip?.y ?? 25,
          size: prev.pip?.size ?? 28,
          opacity: prev.pip?.opacity ?? 0.95,
          rounded: prev.pip?.rounded ?? true,
        },
      }));
      setSelectedVisual('pip');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteExtraPhoto = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      extraPhotos: (prev.extraPhotos || []).filter((p) => p.id !== id),
    }));
    if (typeof selectedVisual === 'object' && selectedVisual?.id === id) {
      setSelectedVisual(null);
    }
  };

  const commitClipList = (nextClips: MediaClip[], selectId?: string | null) => {
    const normalized = nextClips.map((c, idx) =>
      idx === 0 ? {...c, transitionIn: 'none' as TransitionId} : c,
    );
    const totalDur = Math.max(1, getTotalClipsDuration(normalized));
    onUpdateProject((prev) => ({
      ...prev,
      mode: prev.mode === 'quran' && normalized.length > 0 && prev.segments.length === 0 ? 'general' : prev.mode,
      clips: normalized,
      backgroundHidden: false,
      canvasBgMode: prev.canvasBgMode === 'color' ? 'photo' : prev.canvasBgMode,
      segments: syncSegmentsToDuration(prev.segments, totalDur),
      trimStartSec: 0,
      trimEndSec: totalDur,
    }));
    if (selectId !== undefined) setSelectedClipId(selectId);
  };

  const handleAddClipFiles = async (files: File[]) => {
    if (!files.length) return;
    setIsPlaying(false);
    const newClips = await probeMediaFiles(files, clips.length);
    const merged = [...clips, ...newClips];
    commitClipList(merged, newClips[0]?.id || null);
    setCutFeedback(
      files.length === 1
        ? files[0].name
        : `${merged.length} clips`,
    );
  };

  const handleMultiClipInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    e.target.value = '';
    await handleAddClipFiles(files);
  };

  const handleUpdateClip = (clipId: string, patch: Partial<MediaClip>) => {
    const nextClips = clips.map((c) => (c.id === clipId ? {...c, ...patch} : c));
    commitClipList(nextClips, clipId);
  };

  const handleReorderClipList = (fromIdx: number, toIdx: number) => {
    const reordered = reorderClips(clips, fromIdx, toIdx);
    commitClipList(reordered, reordered[toIdx]?.id || selectedClipId);
  };

  const handleDuplicateClipById = (clipId: string) => {
    const idx = clips.findIndex((c) => c.id === clipId);
    if (idx < 0) return;
    const orig = clips[idx];
    const clone: MediaClip = {
      ...orig,
      id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      transitionIn: orig.transitionIn === 'none' ? 'fade' : orig.transitionIn,
    };
    const nextClips = [...clips.slice(0, idx + 1), clone, ...clips.slice(idx + 1)];
    commitClipList(nextClips, clone.id);
  };

  const handleDeleteClipById = (clipId: string) => {
    const remaining = clips.filter((c) => c.id !== clipId);
    if (remaining.length === 0) {
      onUpdateProject((prev) => ({...prev, clips: []}));
      setSelectedClipId(null);
      setCurrentTime(0);
      return;
    }
    commitClipList(remaining, remaining[0].id);
    setCurrentTime((t) => Math.min(t, Math.max(0, getTotalClipsDuration(remaining) - 0.1)));
  };

  const handleApplyTransitionAllClips = (transition: TransitionId) => {
    const nextClips = clips.map((c, idx) =>
      idx === 0 ? {...c, transitionIn: 'none' as TransitionId} : {...c, transitionIn: transition},
    );
    commitClipList(nextClips, selectedClipId);
  };

  const handleMultiPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    await handleAddClipFiles(files);
    setCutFeedback(
      files.length === 1
        ? t.addPhotoFromDeviceBtn
        : `${files.length} ${t.photosSelectedSuffix}`,
    );
  };

  const handleVideoOnlyUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    if (clips.length === 0) {
      onStartNewVideo?.();
    }
    await handleAddClipFiles(files);
    setCurrentTime(0);
    setIsClipSelected(true);
    setSelectedVisual('bg');
  };

  const handleCustomBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onStartNewVideo?.();
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);
    onUpdateProject((prev) => ({
      ...prev,
      customBackgroundUrl: url,
      customBackgroundKind: isVideo ? 'video' : 'image',
      backgroundHidden: false,
      canvasBgMode: prev.canvasBgMode === 'color' ? 'photo' : prev.canvasBgMode,
    }));
    setSelectedVisual('bg');
  };

  const registerLocalAudio = (name: string, url: string, durationSec: number) => {
    setLocalAudioLibrary((prev) => {
      if (prev.some((entry) => entry.name === name && entry.durationSec === durationSec)) {
        return prev;
      }
      return [
        {
          id: `loc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          url,
          durationSec,
          addedAt: Date.now(),
        },
        ...prev,
      ];
    });
  };

  const applyMusicTrack = (name: string, url: string, durationSec?: number) => {
    const cleanDur =
      durationSec && Number.isFinite(durationSec) && durationSec > 0.5
        ? Number(durationSec.toFixed(1))
        : totalDuration;
    onUpdateProject((prev) => ({
      ...prev,
      audioMix: {
        ...prev.audioMix,
        musicTrackUrl: url,
        musicTrackName: name,
        musicDurationSec: cleanDur,
        musicTrimStartSec: 0,
        musicTrimEndSec: cleanDur,
        musicVolume: Math.max(0.85, prev.audioMix.musicVolume),
      },
    }));
    registerLocalAudio(name, url, cleanDur);
    setCutFeedback(name);
  };

  const handleCustomAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Audio(url);
    probe.onloadedmetadata = () => applyMusicTrack(file.name, url, probe.duration);
    probe.onerror = () => applyMusicTrack(file.name, url, undefined);
  };

  const handleExtractAudioFromVideo = (file: File) => {
    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.preload = 'metadata';
    vid.src = url;
    const cleanName = `${file.name.replace(/\.[^.]+$/, '')} (audio)`;
    vid.onloadedmetadata = () => applyMusicTrack(cleanName, url, vid.duration);
    vid.onerror = () => applyMusicTrack(cleanName, url, undefined);
  };

  const handleCommitAudioTrim = () => {
    const s = parseTimeInput(audioTrimStartInput);
    const e = parseTimeInput(audioTrimEndInput);
    const maxDur = project.audioMix.musicDurationSec ?? Math.max(15, totalDuration);
    const nextStart = Math.max(0, Math.min(maxDur - 0.5, s ?? (project.audioMix.musicTrimStartSec ?? 0)));
    const nextEnd = Math.max(nextStart + 0.5, Math.min(maxDur, e ?? (project.audioMix.musicTrimEndSec ?? maxDur)));
    onUpdateProject((prev) => ({
      ...prev,
      audioMix: {
        ...prev.audioMix,
        musicTrimStartSec: Number(nextStart.toFixed(1)),
        musicTrimEndSec: Number(nextEnd.toFixed(1)),
      },
    }));
    setCutFeedback(`${t.trimAudioLabel} (${formatTime(nextStart)} - ${formatTime(nextEnd)})`);
  };

  const handleCutAudioAtPlayhead = () => {
    const aStart = project.audioMix.musicTrimStartSec ?? 0;
    const maxDur = project.audioMix.musicDurationSec ?? Math.max(15, totalDuration);
    const rel = Math.max(0, currentTime - effectiveStart);
    const targetEnd = Math.max(aStart + 0.8, Math.min(maxDur, aStart + rel));
    onUpdateProject((prev) => ({
      ...prev,
      audioMix: {
        ...prev.audioMix,
        musicTrimStartSec: aStart,
        musicTrimEndSec: Number(targetEnd.toFixed(1)),
      },
    }));
    setCutFeedback(`${t.trimAudioLabel} (${formatTime(aStart)} - ${formatTime(targetEnd)})`);
  };

  const formatRecTimer = (totalSec: number): string => {
    const safe = Math.max(0, Math.floor(totalSec));
    const mm = String(Math.floor(safe / 60)).padStart(2, '0');
    const ss = String(safe % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const cleanupRecordingResources = () => {
    if (voTimerRef.current !== null) {
      window.clearInterval(voTimerRef.current);
      voTimerRef.current = null;
    }
    if (voAnalyserRafRef.current !== null) {
      cancelAnimationFrame(voAnalyserRafRef.current);
      voAnalyserRafRef.current = null;
    }
    if (voAnalyserCtxRef.current) {
      void voAnalyserCtxRef.current.close().catch(() => {});
      voAnalyserCtxRef.current = null;
    }
    if (voStreamRef.current) {
      voStreamRef.current.getTracks().forEach((tr) => tr.stop());
      voStreamRef.current = null;
    }
  };

  const stopPendingRecPreview = () => {
    if (previewRecAudioRef.current) {
      previewRecAudioRef.current.pause();
      previewRecAudioRef.current.currentTime = 0;
      previewRecAudioRef.current = null;
    }
    setIsPreviewingRecording(false);
    setPreviewRecProgress(0);
  };

  const handleDiscardPendingRecording = () => {
    stopPendingRecPreview();
    if (pendingRecording?.url) {
      try {
        URL.revokeObjectURL(pendingRecording.url);
      } catch {
        // ignore revoke failures
      }
    }
    setPendingRecording(null);
    setRecordingSec(0);
  };

  const handleTogglePreviewRecording = () => {
    if (!pendingRecording?.url) return;
    if (isPreviewingRecording && previewRecAudioRef.current) {
      previewRecAudioRef.current.pause();
      setIsPreviewingRecording(false);
      return;
    }
    setIsPlaying(false);
    let audio = previewRecAudioRef.current;
    if (!audio || audio.dataset.src !== pendingRecording.url) {
      if (audio) {
        audio.pause();
      }
      audio = new Audio(pendingRecording.url);
      audio.dataset.src = pendingRecording.url;
      audio.ontimeupdate = () => {
        if (!audio) return;
        const dur =
          Number.isFinite(audio.duration) && audio.duration > 0
            ? audio.duration
            : Math.max(1, pendingRecording.durationSec);
        setPreviewRecProgress(Math.max(0, Math.min(1, audio.currentTime / dur)));
      };
      audio.onended = () => {
        setIsPreviewingRecording(false);
        setPreviewRecProgress(1);
      };
      previewRecAudioRef.current = audio;
    }
    audio.play().catch(() => {
      setIsPreviewingRecording(false);
    });
    setIsPreviewingRecording(true);
  };

  const handleConfirmPendingRecording = () => {
    if (!pendingRecording) return;
    stopPendingRecPreview();
    const {url, name} = pendingRecording;
    setPendingRecording(null);
    setRecordingSec(0);
    onUpdateProject((prev) => ({
      ...prev,
      audioMix: {
        ...prev.audioMix,
        voiceOverUrl: url,
        voiceOverName: name,
      },
    }));
    setCutFeedback('Enregistrement ajouté à la timeline');
  };

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingResources();
      stopPendingRecPreview();
      if (ttsProgressTimerRef.current !== null) {
        window.clearInterval(ttsProgressTimerRef.current);
        ttsProgressTimerRef.current = null;
      }
      ttsAbortRef.current?.abort();
    };
  }, []);

  const handleToggleVoiceOver = async () => {
    if (isRecordingVO && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          cleanupRecordingResources();
          setIsRecordingVO(false);
        }
      }
      return;
    }

    setRecordingError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordingError('Micro non disponible sur cet appareil.');
      return;
    }

    // Clear any previous uncommitted preview take before starting a fresh recording
    if (pendingRecording) {
      handleDiscardPendingRecording();
    }
    setIsPlaying(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      voStreamRef.current = stream;

      // Pick the most widely supported MIME type (mobile Safari + Chrome + desktop)
      let mimeType = '';
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      if (typeof MediaRecorder.isTypeSupported === 'function') {
        mimeType = candidates.find((c) => MediaRecorder.isTypeSupported(c)) || '';
      }
      const rec = mimeType ? new MediaRecorder(stream, {mimeType}) : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      rec.onstop = () => {
        const elapsedSec = Math.max(1, Math.round((Date.now() - voStartTimeRef.current) / 1000));
        cleanupRecordingResources();
        setIsRecordingVO(false);
        setWaveformLevels(Array(28).fill(0.12));
        if (chunks.length === 0) {
          setRecordingError('Aucun son capté. Réessayez.');
          return;
        }
        const blob = new Blob(chunks, {type: rec.mimeType || mimeType || 'audio/webm'});
        const url = URL.createObjectURL(blob);
        setRecordingSec(elapsedSec);
        setPreviewRecProgress(0);
        setPendingRecording({
          url,
          durationSec: elapsedSec,
          name: `Voix (${formatRecTimer(elapsedSec)})`,
        });
      };

      // Live real-time microphone waveform via Web Audio AnalyserNode
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (AudioCtxCtor) {
        try {
          const actx = new AudioCtxCtor();
          voAnalyserCtxRef.current = actx;
          const src = actx.createMediaStreamSource(stream);
          const analyser = actx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.65;
          src.connect(analyser);
          const dataArr = new Uint8Array(analyser.frequencyBinCount);
          let lastFrame = 0;

          const tickWaveform = (now: number) => {
            if (now - lastFrame >= 55) {
              lastFrame = now;
              analyser.getByteFrequencyData(dataArr);
              const bars: number[] = [];
              let energy = 0;
              for (let i = 0; i < 28; i++) {
                const idx = i % dataArr.length;
                const val = dataArr[idx] / 255;
                energy += val;
                // Subtle center-weighted visual response that reacts immediately to voice
                const shaped = Math.max(0.1, Math.min(1, val * 1.35 + (val > 0.04 ? Math.random() * 0.14 : 0)));
                bars.push(shaped);
              }
              if (energy < 0.12) {
                const pulse = 0.12 + Math.abs(Math.sin(now / 260)) * 0.08;
                setWaveformLevels(
                  Array.from({length: 28}, (_, idx) =>
                    Math.max(0.08, pulse + Math.abs(Math.sin(now / 180 + idx * 0.55)) * 0.06),
                  ),
                );
              } else {
                setWaveformLevels(bars);
              }
            }
            voAnalyserRafRef.current = requestAnimationFrame(tickWaveform);
          };
          voAnalyserRafRef.current = requestAnimationFrame(tickWaveform);
        } catch {
          // Waveform falls back smoothly if AudioContext is blocked
        }
      }

      voStartTimeRef.current = Date.now();
      setRecordingSec(0);
      voTimerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - voStartTimeRef.current) / 1000);
        setRecordingSec(secs);
      }, 250);

      mediaRecorderRef.current = rec;
      rec.start(100);
      setIsRecordingVO(true);
    } catch {
      cleanupRecordingResources();
      setIsRecordingVO(false);
      setRecordingError("Accès au microphone refusé. Autorisez le micro.");
    }
  };

  const formatRemainingExportTime = (sec: number | null): string => {
    const safe = Math.max(1, sec ?? 1);
    if (safe >= 60) {
      const m = Math.floor(safe / 60);
      const remS = safe % 60;
      return t.exportRemainingMinutes
        .replace('{m}', String(m))
        .replace('{s}', String(remS));
    }
    return t.exportRemainingSeconds.replace('{s}', String(safe));
  };

  const effectiveShowWatermark = !(hasProAccess || watermarkRemovedThisExport);

  const buildExportRequest = (): BackgroundExportRequest => ({
    project: {
      ...project,
      aspectRatio: exportAspect,
    },
    exportAspect,
    exportResolution: hasProAccess ? exportResolution : '720p',
    exportFps,
    exportFormat,
    effectiveStart,
    effectiveEnd,
    lowDataMode,
    showAppWatermark: effectiveShowWatermark,
    mergingAudioLabel: t.mergingAudioStep,
    resources: {
      bgImage: bgImgRef.current,
      bgVideo: bgVideoRef.current,
      logoImage: logoImgRef.current,
      pipImage: pipImgRef.current,
      extraImages: extraPhotoImgsRef.current,
      clipImages: clipImagesRef.current,
      clipVideos: clipVideosRef.current,
      showAppWatermark: effectiveShowWatermark,
    },
  });

  const performExportRender = async () => {
    setShareFeedback(null);
    setWatermarkAdWarning(null);
    setIsPlaying(false);
    const req = buildExportRequest();
    const usedOneTimeNoWatermark = !hasProAccess && watermarkRemovedThisExport;

    if (onStartBackgroundExport) {
      onStartBackgroundExport(req);
      if (usedOneTimeNoWatermark) {
        setWatermarkRemovedThisExport(false);
      }
      return;
    }

    setLocalExporting(true);
    setLocalExportProgress(0);
    setLocalExportRemainingSec(null);
    setLocalExportStageLabel(t.mergingAudioStep);
    setLocalExportFormat(exportFormat);
    setLocalExportDoneUrl(null);
    setLocalExportError(null);
    try {
      const result = await runBackgroundVideoExport(req, (pct, remSec, stageLabel) => {
        setLocalExportProgress(pct);
        setLocalExportRemainingSec(remSec);
        if (stageLabel) setLocalExportStageLabel(stageLabel);
      });
      setLocalExportFormat(result.format);
      setLocalExportDoneUrl(result.url);
      if (usedOneTimeNoWatermark) {
        setWatermarkRemovedThisExport(false);
      }
      onExportSuccess();
    } catch (err: unknown) {
      setLocalExportError(err instanceof Error ? err.message : t.exportTool);
    } finally {
      setLocalExporting(false);
      setLocalExportRemainingSec(null);
    }
  };

  const handleExportVideo = () => {
    void performExportRender();
  };

  const handleDirectShare = async (platform: 'TikTok' | 'YouTube' | 'Instagram' | 'WhatsApp') => {
    const shareText = `${project.title} — ${t.appName}`;
    const ext = exportDoneFormat === 'webm' ? 'webm' : 'mp4';
    const fallbackMime = ext === 'webm' ? 'video/webm' : 'video/mp4';
    try {
      await navigator.clipboard?.writeText(shareText);
    } catch {
      // ignore clipboard restrictions
    }

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (exportDoneUrl) {
          const blobRes = await fetch(exportDoneUrl);
          const blob = await blobRes.blob();
          const file = new File([blob], `${project.title.replace(/\s+/g, '_')}.${ext}`, {
            type: blob.type || fallbackMime,
          });
          if (navigator.canShare && navigator.canShare({files: [file]})) {
            await navigator.share({title: project.title, text: shareText, files: [file]});
            setShareFeedback(`${platform} · ${t.shareReadyMsg}`);
            return;
          }
        }
        await navigator.share({title: project.title, text: shareText});
        setShareFeedback(`${platform} · ${t.shareReadyMsg}`);
        return;
      } catch {
        // user cancelled or unsupported in iframe; fall back cleanly below
      }
    }

    if (exportDoneUrl) {
      const link = document.createElement('a');
      link.href = exportDoneUrl;
      link.download = `${project.title.replace(/\s+/g, '_')}_${exportResolution}.${ext}`;
      link.click();
    }
    setShareFeedback(`${platform} · ${t.shareReadyMsg}`);
  };

  const handleAIWriteScriptInEditor = async () => {
    setAiActionBusy('script');
    try {
      const topic = aiTopicInput.trim() || project.title || t.heroTitle;
      const res = await fetchWithRetry(
        '/api/ai/write-script',
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({topic, language: appLanguage}),
        },
        {retries: 3, timeoutMs: 10_000},
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.aiWriteScriptBtn);
      const lines: string[] = Array.isArray(data.lines) ? data.lines : [];
      if (lines.length > 0) {
        let cursor = 0;
        const nextSegs = lines.map((line, idx) => {
          const startSec = Number(cursor.toFixed(2));
          cursor += 4;
          return {
            id: `ai-seg-${Date.now()}-${idx}`,
            ayahNumber: idx + 1,
            arabic: line,
            translation: '',
            startSec,
            endSec: Number(cursor.toFixed(2)),
            transition: 'fade' as const,
          };
        });
        onUpdateProject((prev) => ({
          ...prev,
          title: data.title || prev.title,
          segments: nextSegs,
          trimStartSec: 0,
          trimEndSec: cursor,
        }));
      }
      setCutFeedback(data.title || t.aiWriteScriptBtn);
    } catch {
      setCutFeedback(LIMITED_CONNECTION_MESSAGE);
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleAITranslateVideoInEditor = async () => {
    if (!hasProAccess) {
      onOpenRemoveAds();
      return;
    }
    setAiActionBusy('translate');
    setCutFeedback(t.aiTranslatingMsg);
    try {
      const sourceLines = project.segments.map((s) => s.arabic).filter(Boolean);
      const res = await fetchWithRetry(
        '/api/ai/translate-video',
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            lines: sourceLines.length > 0 ? sourceLines : [project.title],
            targetLanguage: appLanguage,
          }),
        },
        {retries: 3, timeoutMs: 10_000},
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t.aiTranslateVideoBtn);
      const translated: string[] = Array.isArray(data.translatedLines) ? data.translatedLines : [];
      if (translated.length > 0) {
        onUpdateProject((prev) => ({
          ...prev,
          textStyle: {...prev.textStyle, showTranslation: true},
          segments: prev.segments.map((seg, idx) => ({
            ...seg,
            translation: translated[idx] ?? seg.translation,
          })),
        }));
      }
      setCutFeedback(t.aiTranslateVideoBtn);
    } catch {
      setCutFeedback(t.enterPromptError);
    } finally {
      setAiActionBusy(null);
    }
  };

  const handleCancelAIVoice = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (ttsProgressTimerRef.current !== null) {
      window.clearInterval(ttsProgressTimerRef.current);
      ttsProgressTimerRef.current = null;
    }
    setAiActionBusy((prev) => (prev === 'voice' ? null : prev));
    setTtsProgress(0);
    setTtsEtaSec(null);
    setTtsStatusText(null);
    setCutFeedback('Parole IA annulée');
  };

  const handleAIVoiceReadInEditor = async () => {
    if (aiActionBusy === 'voice') return;
    const text = (
      project.segments
        .map((s) => s.arabic)
        .filter(Boolean)
        .join('. ') ||
      project.customTextBanner ||
      project.title ||
      ''
    ).trim();

    if (!text) {
      setCutFeedback(t.enterPromptError);
      return;
    }

    // 1. Instant client-side cache hit (0ms, zero network request)
    const cacheKey = `${text}|${appLanguage}|Kore`;
    const cached = ttsClientCacheRef.current.get(cacheKey);
    if (cached) {
      onUpdateProject((prev) => ({
        ...prev,
        audioMix: {
          ...prev.audioMix,
          voiceOverUrl: cached.url,
          voiceOverName: 'Parole IA',
        },
      }));
      setCutFeedback('Parole IA ajoutée instantanément');
      return;
    }

    // 2. Non-blocking background generation with live percentage & ETA
    const estimatedSec = Math.max(2.5, Math.min(14, 2 + text.length * 0.015));
    const startedAt = Date.now();
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    setAiActionBusy('voice');
    setTtsProgress(8);
    setTtsEtaSec(Math.ceil(estimatedSec));
    setTtsStatusText('Génération de la voix IA...');

    if (ttsProgressTimerRef.current !== null) {
      window.clearInterval(ttsProgressTimerRef.current);
    }
    ttsProgressTimerRef.current = window.setInterval(() => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      const ratio = elapsedSec / estimatedSec;
      const pct =
        ratio < 1
          ? Math.min(88, Math.round(8 + ratio * 76))
          : Math.min(96, Math.round(84 + (1 - Math.exp(-(ratio - 1) * 0.9)) * 12));
      const remaining = Math.max(1, Math.ceil(estimatedSec - elapsedSec));
      setTtsProgress(pct);
      setTtsEtaSec(ratio < 1 ? remaining : Math.max(2, Math.ceil(elapsedSec * 0.25)));
    }, 180);

    try {
      const res = await fetchWithRetry(
        '/api/ai/tts-read',
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({text, language: appLanguage, verify: false}),
          signal: controller.signal,
        },
        {retries: 3, timeoutMs: 12_000},
      );
      const data = await res.json();
      if (!res.ok || !data.audioBase64) throw new Error(data.error || t.aiVoiceReadBtn);

      setTtsProgress(97);
      const mimeType = data.mimeType || 'audio/wav';
      // Native browser base64 decoding avoids blocking the JS thread with byte loops
      const blob = await fetch(`data:${mimeType};base64,${data.audioBase64}`).then((r) => r.blob());
      const wavUrl = URL.createObjectURL(blob);

      // Save in client cache (cap at 25 clips)
      const cache = ttsClientCacheRef.current;
      cache.set(cacheKey, {url: wavUrl, mimeType});
      while (cache.size > 25) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey === undefined) break;
        cache.delete(oldestKey);
      }

      if (ttsProgressTimerRef.current !== null) {
        window.clearInterval(ttsProgressTimerRef.current);
        ttsProgressTimerRef.current = null;
      }
      setTtsProgress(100);
      setTtsEtaSec(0);
      onUpdateProject((prev) => ({
        ...prev,
        audioMix: {
          ...prev.audioMix,
          voiceOverUrl: wavUrl,
          voiceOverName: 'Parole IA',
        },
      }));
      setCutFeedback(data.cached ? 'Parole IA ajoutée (cache)' : 'Parole IA ajoutée à la timeline');
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setCutFeedback('Échec de la génération vocale. Réessayez.');
    } finally {
      if (ttsProgressTimerRef.current !== null) {
        window.clearInterval(ttsProgressTimerRef.current);
        ttsProgressTimerRef.current = null;
      }
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
      setAiActionBusy((prev) => (prev === 'voice' ? null : prev));
      setTtsStatusText(null);
      setTtsEtaSec(null);
      setTtsProgress(0);
    }
  };

  const handleDownloadPoster = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${project.title.replace(/\s+/g, '_')}_frame.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setCutFeedback(t.captureTool);
  };

  const handleUndo = () => {
    const prevSnap = undoStackRef.current[undoStackRef.current.length - 1];
    if (!prevSnap) return;
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current, project];
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
    rawOnUpdateProject(() => prevSnap);
    setCutFeedback(t.undoBtn);
  };

  const handleRedo = () => {
    const nextSnap = redoStackRef.current[redoStackRef.current.length - 1];
    if (!nextSnap) return;
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current, project];
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
    rawOnUpdateProject(() => nextSnap);
    setCutFeedback(t.redoBtn);
  };

  const selectedSticker =
    project.stickers.find((s) => s.id === selectedStickerId) ||
    project.stickers[0] ||
    null;

  const selectedTextLayer =
    project.customTexts.find((l) => l.id === selectedTextLayerId) ||
    project.customTexts[0] ||
    null;

  const filteredReciters = useMemo(() => {
    const q = reciterSearch.trim().toLowerCase();
    return q
      ? RECITERS.filter(
          (r) => r.name.toLowerCase().includes(q) || r.nameArabic.includes(q),
        )
      : RECITERS.slice(0, 24);
  }, [reciterSearch]);

  const isArabicUI = appLanguage === 'ar' || appLanguage === 'ur';

  const openAudioDspFocus = (section: 'eq' | 'reverb') => {
    setActiveAudioFocus(section);
    setShowAudioAdvanced(true);
    setActiveTool('audio');
    window.setTimeout(() => {
      eqSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }, 120);
  };

  const editorToolbarTools: Array<
    ToolbarItem & {
      dot?: boolean;
      plusBadge?: boolean;
      iconColorClass?: string;
      labelColorClass?: string;
    }
  > = [
    {
      id: 't-canvas',
      label: 'Toile',
      icon: <Frame className="w-[21px] h-[21px]" strokeWidth={1.65} />,
      active: activeTool === 'canvas',
      onClick: () => toggleToolDrawer('canvas'),
    },
    {
      id: 't-audio',
      label: 'Audio',
      icon: <Music className="w-[21px] h-[21px]" strokeWidth={1.65} />,
      active: activeTool === 'audio' && activeAudioFocus === 'none',
      onClick: () => {
        setActiveAudioFocus('none');
        toggleToolDrawer('audio');
      },
    },
    {
      id: 't-sticker',
      label: 'Sticker',
      icon: <Smile className="w-[21px] h-[21px]" strokeWidth={1.85} />,
      plusBadge: true,
      iconColorClass: 'text-[#FACC15]',
      labelColorClass: 'text-[#FDE047]',
      active: activeTool === 'sticker',
      onClick: () => {
        setActiveTool('sticker');
        setOverlaySubMode('none');
      },
    },
    {
      id: 't-text',
      label: 'Texte',
      icon: <Type className="w-[21px] h-[21px]" strokeWidth={2.0} />,
      plusBadge: true,
      dot: true,
      iconColorClass: 'text-[#22C55E]',
      labelColorClass: 'text-[#4ADE80]',
      active: activeTool === 'text' && overlaySubMode === 'none',
      onClick: () => {
        setActiveTool('text');
        setOverlaySubMode('none');
      },
    },
    {
      id: 't-subtitles',
      label: 'Sous-Titres',
      icon: <Captions className="w-[21px] h-[21px]" strokeWidth={1.85} />,
      plusBadge: true,
      dot: true,
      iconColorClass: 'text-[#14B8A6]',
      labelColorClass: 'text-[#2DD4BF]',
      active: isOverlayPanel && overlaySubMode === 'subtitles',
      onClick: () => {
        setActiveTool('text');
        setOverlaySubMode('subtitles');
      },
    },
    {
      id: 't-detail',
      label: 'Détail',
      icon: <Focus className="w-[21px] h-[21px]" strokeWidth={1.85} />,
      plusBadge: true,
      iconColorClass: 'text-[#FB923C]',
      labelColorClass: 'text-[#FDBA74]',
      active: isOverlayPanel && overlaySubMode === 'detail',
      onClick: () => {
        setActiveTool('text');
        setOverlaySubMode('detail');
      },
    },
    {
      id: 't-doodle',
      label: 'Gribouiller',
      icon: <IconScribble />,
      plusBadge: true,
      iconColorClass: 'text-[#EC4899]',
      labelColorClass: 'text-[#F472B6]',
      active: isOverlayPanel && overlaySubMode === 'doodle',
      onClick: () => {
        setActiveTool('text');
        setOverlaySubMode('doodle');
      },
    },
    {
      id: 't-effect',
      label: 'Effet',
      icon: <Star className="w-[21px] h-[21px]" strokeWidth={1.65} />,
      dot: true,
      active: activeTool === 'effects',
      onClick: () => toggleToolDrawer('effects'),
    },
    {
      id: 't-filter',
      label: 'Filtre',
      icon: <IconFilterCircles />,
      active: activeTool === 'filter',
      onClick: () => toggleToolDrawer('filter'),
    },
    {
      id: 't-pip',
      label: 'PIP',
      icon: <IconPipFrames />,
      active: activeTool === 'pip',
      onClick: () => toggleToolDrawer('pip'),
    },
    {
      id: 't-duration',
      label: 'Durée',
      icon: <Clock className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'duration',
      onClick: () => toggleToolDrawer('duration'),
    },
    {
      id: 't-split',
      label: 'Diviser',
      icon: <Scissors className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleSplitAtPlayhead,
    },
    {
      id: 't-delete',
      label: 'Suppr.',
      icon: <Trash2 className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleDeleteCutOrSegment,
    },
    {
      id: 't-bg',
      label: 'Fond',
      icon: <ImageIcon className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'background',
      onClick: () => toggleToolDrawer('background'),
    },
    {
      id: 't-speed',
      label: 'Vitesse',
      icon: <Gauge className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'speed',
      onClick: () => toggleToolDrawer('speed'),
    },
    {
      id: 't-animation',
      label: 'Anim.',
      icon: <IconAnimationStar />,
      active: activeTool === 'animation',
      onClick: () => toggleToolDrawer('animation'),
    },
    {
      id: 't-crop',
      label: 'Recadrer',
      icon: <Crop className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'crop',
      onClick: () => toggleToolDrawer('crop'),
    },
    {
      id: 't-rotate',
      label: 'Pivoter',
      icon: <RotateCw className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: project.transform.rotation !== 0,
      onClick: () => {
        onUpdateProject((prev) => ({
          ...prev,
          transform: {
            ...prev.transform,
            rotation: (((prev.transform.rotation + 90) % 360) as 0 | 90 | 180 | 270),
          },
        }));
        setCutFeedback(t.rotateTool);
      },
    },
    {
      id: 't-flip',
      label: 'Miroir',
      icon: <FlipHorizontal className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'flip' || project.transform.flipH || project.transform.flipV,
      onClick: () => toggleToolDrawer('flip'),
    },
    {
      id: 't-volume',
      label: 'Volume',
      icon: <Volume2 className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'volume',
      onClick: () => toggleToolDrawer('volume'),
    },
    {
      id: 't-stabilize',
      label: 'Stabil.',
      icon: <IconStabilizePhone />,
      active: Boolean(project.stabilize),
      onClick: () => {
        onUpdateProject((prev) => ({...prev, stabilize: !prev.stabilize}));
        setCutFeedback(t.stabilizeTool);
      },
    },
    {
      id: 't-reverse',
      label: 'Inverser',
      icon: <RotateCcw className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: Boolean(project.reversed),
      onClick: () => {
        onUpdateProject((prev) => ({...prev, reversed: !prev.reversed}));
        setCutFeedback(t.reverseTool);
      },
    },
    {
      id: 't-cutout',
      label: 'Découpe',
      icon: <Sparkles className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'cutout' || (project.cutoutMode ?? 'none') !== 'none',
      onClick: () => toggleToolDrawer('cutout'),
    },
    {
      id: 't-eq',
      label: 'EQ',
      icon: <SlidersHorizontal className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'audio' && activeAudioFocus === 'eq',
      onClick: () => openAudioDspFocus('eq'),
    },
    {
      id: 't-reverb',
      label: 'Reverb',
      icon: <AudioWaveform className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'audio' && activeAudioFocus === 'reverb',
      onClick: () => openAudioDspFocus('reverb'),
    },
    {
      id: 't-mask',
      label: 'Masque',
      icon: <IconMaskLayers />,
      active: activeTool === 'mask' || (project.maskId ?? 'none') !== 'none',
      onClick: () => toggleToolDrawer('mask'),
    },
    {
      id: 't-opacity',
      label: 'Opacité',
      icon: <IconOpacityCircle />,
      active: activeTool === 'opacity',
      onClick: () => toggleToolDrawer('opacity'),
    },
    {
      id: 't-templates',
      label: 'Modèles',
      icon: <LayoutGrid className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'templates',
      onClick: () => toggleToolDrawer('templates'),
    },
    {
      id: 't-aicut',
      label: 'IA Cut',
      icon: <Film className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleAICut,
    },
    {
      id: 't-enhance',
      label: 'HD',
      icon: <Wand2 className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: Boolean(project.enhance),
      onClick: () => {
        onUpdateProject((prev) => ({...prev, enhance: !prev.enhance}));
        setCutFeedback(t.enhanceTool);
      },
    },
    {
      id: 't-voiceboost',
      label: 'Voix+',
      icon: <Mic className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: Boolean(project.voiceEnhance),
      onClick: () => {
        onUpdateProject((prev) => ({...prev, voiceEnhance: !prev.voiceEnhance}));
        setCutFeedback(t.voiceEnhanceTool);
      },
    },
    {
      id: 't-voicefx',
      label: 'Voix FX',
      icon: <AudioWaveform className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'voicefx' || (project.voiceEffect ?? 'none') !== 'none',
      onClick: () => toggleToolDrawer('voicefx'),
    },
    {
      id: 't-ease',
      label: 'Courbe',
      icon: <Sliders className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'ease' || (project.easeCurve ?? 'linear') !== 'linear',
      onClick: () => toggleToolDrawer('ease'),
    },
    {
      id: 't-logo',
      label: 'Logo',
      icon: <Stamp className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: activeTool === 'logo',
      onClick: () => toggleToolDrawer('logo'),
    },
    {
      id: 't-replace',
      label: 'Rempl.',
      icon: <ArrowLeftRight className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: () => bgFileRef.current?.click(),
    },
    {
      id: 't-freeze',
      label: 'Geler',
      icon: <Snowflake className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleFreezeFrame,
    },
    {
      id: 't-capture',
      label: 'Capture',
      icon: <Camera className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleDownloadPoster,
    },
    {
      id: 't-duplicate',
      label: 'Copier',
      icon: <Copy className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleDuplicateClip,
    },
    {
      id: 't-undo',
      label: 'Annuler',
      icon: <Undo2 className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleUndo,
    },
    {
      id: 't-redo',
      label: 'Rétablir',
      icon: <Redo2 className="w-[20px] h-[20px]" strokeWidth={1.65} />,
      active: false,
      onClick: handleRedo,
    },
  ];

  const rulerTicks = useMemo(() => {
    const dur = Math.max(4, totalDuration);
    if (dur <= 8) return ['00:00', '00:02', '00:04'];
    const step = Math.max(2, Math.round(dur / 4));
    const list: string[] = [];
    for (let s = 0; s < dur; s += step) {
      list.push(formatTime(s));
      if (list.length >= 4) break;
    }
    return list.length >= 3 ? list : ['00:00', '00:02', '00:04'];
  }, [totalDuration]);

  const pipOverlayBox =
    project.pip && project.pip.dataUrl
      ? computePipBox(previewDimensions.w, previewDimensions.h, project.pip, pipImgRef.current)
      : null;

  const logoOverlayBox = project.logo.dataUrl
    ? computeLogoBox(previewDimensions.w, previewDimensions.h, project.logo, logoImgRef.current)
    : null;

  const thumbSrc = project.backgroundHidden
    ? null
    : project.customBackgroundKind === 'image' && project.customBackgroundUrl
      ? project.customBackgroundUrl
      : clips.length > 0 && clips[0]?.thumbnailUrl
        ? clips[0].thumbnailUrl
        : traditionalManPortrait;

  const showDefaultPortrait =
    !isPlaying &&
    !project.backgroundHidden &&
    !project.customBackgroundUrl &&
    clips.length === 0 &&
    project.customTexts.length === 0 &&
    project.stickers.length === 0 &&
    project.filterId === 'natural' &&
    project.effectId === 'none';

  const timelineThumbs = useMemo(() => {
    if (clips.length > 0) {
      const list = clips
        .map((c) => c.thumbnailUrl || thumbSrc || traditionalManPortrait)
        .filter(Boolean);
      if (list.length >= 8) return list.slice(0, 12);
      return Array.from({length: 10}, (_, idx) => list[idx % list.length]);
    }
    const base = thumbSrc || traditionalManPortrait;
    return Array.from({length: 10}, () => base);
  }, [clips, thumbSrc]);

  const activeToolTitle = useMemo(() => {
    const map: Record<EditorTool, string> = {
      none: '',
      canvas: t.canvasFormatTitle,
      audio: t.recitationAudioTitle,
      sticker: t.stickersFramesTitle,
      text: t.arabicTextSubtitlesTitle,
      effects: t.effectsAdjustTitle,
      filter: t.filtersScenesTitle,
      pip: t.pipTitle,
      duration: t.durationTool,
      volume: t.volumeTool,
      background: t.bgTool,
      speed: t.speedTool,
      animation: t.animationTool,
      crop: t.cropRotateFlipTitle,
      flip: t.flipTool,
      cutout: t.cutoutTool,
      mask: t.maskTool,
      templates: t.templatesTool,
      opacity: t.opacityTool,
      voicefx: t.voiceEffectsTool,
      ease: t.easeTool,
      logo: t.logoWatermarkTitle,
      export: t.exportQuranVideoTitle,
    };
    return map[activeTool];
  }, [activeTool, t]);

  return (
    <div dir="ltr" className="editor-theme-scope flex flex-col h-[100dvh] w-full bg-[#000000] text-white overflow-hidden select-none">
      {/* Global Hidden File Inputs */}
      <input
        ref={bgFileRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleCustomBgUpload}
        className="hidden"
      />
      <input
        ref={pipFileRef}
        type="file"
        accept="image/*"
        onChange={handlePipUpload}
        className="hidden"
      />
      <input
        ref={multiPhotoFileRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleMultiPhotoUpload}
        className="hidden"
      />
      <input
        ref={videoOnlyFileRef}
        type="file"
        accept="video/*"
        multiple
        onChange={handleVideoOnlyUpload}
        className="hidden"
      />
      <input
        ref={multiClipFileRef}
        type="file"
        accept="video/*,image/*"
        multiple
        onChange={handleMultiClipInput}
        className="hidden"
      />
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*"
        onChange={handleCustomAudioUpload}
        className="hidden"
      />
      <input
        ref={logoFileRef}
        type="file"
        accept="image/*"
        onChange={handleLogoUpload}
        className="hidden"
      />

      {/* 1. TOP BAR (#1A1A1A): Back arrow + circled ? on left | white "Exporter" on far right */}
      <header className="pt-safe shrink-0 bg-[#1A1A1A] flex items-center justify-between px-3 min-h-[48px] w-full">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onBackHome();
            }}
            aria-label="Retour"
            className="w-10 h-10 flex items-center justify-center text-white active:opacity-70 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            aria-label="Aide"
            className="w-9 h-9 flex items-center justify-center text-white active:opacity-70 cursor-pointer shrink-0"
          >
            <HelpCircle className="w-5 h-5" strokeWidth={1.8} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ConnectionBadge
            kind={connectionBadge}
            compact
            onRecheck={onRecheckConnection}
          />
          {hasProAccess && (
            <button
              type="button"
              onClick={onOpenRemoveAds}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-extrabold font-mono leading-none cursor-pointer transition-colors shrink-0 ${
                !isPermanentPro && proExpiringSoon
                  ? 'bg-red-950/80 border-red-500 text-red-300 animate-pulse'
                  : 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
              }`}
              title="PRO"
            >
              <span>👑</span>
              <span>{!isPermanentPro && proRemainingShortText ? proRemainingShortText : 'PRO'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (onSaveProject) {
                onSaveProject();
              }
              toggleToolDrawer('export');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] text-[14px] font-semibold tracking-tight active:scale-95 transition-all cursor-pointer shrink-0"
          >
            Exporter
          </button>
        </div>
      </header>

      {/* 2. AD BANNER PLACEHOLDER: Hidden whenever PRO is active (timer or subscription) */}
      {!hasProAccess && (
        <div className="shrink-0 bg-[#000000] px-2.5 py-1.5">
          <button
            type="button"
            onClick={onOpenRemoveAds}
            aria-label="Bannière publicitaire"
            className="w-full h-[46px] bg-white rounded-[2px] flex items-center justify-center text-[11px] font-medium tracking-wide text-neutral-400 cursor-pointer active:opacity-95"
          >
            <span>AD</span>
          </button>
        </div>
      )}

      {/* 3. CENTER VIDEO PREVIEW: Large vertical 9:16 preview taking most of screen height */}
      <div
        onClick={() => {
          setSelectedVisual(null);
        }}
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 bg-[#000000] flex items-center justify-center p-2'
            : 'relative flex-1 min-h-0 w-full bg-[#000000] flex items-center justify-center px-3 py-2 overflow-hidden'
        }
      >
        {cutFeedback && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-[55] px-3.5 py-1.5 rounded-full bg-black/80 border border-[#333333] text-[11px] font-medium text-white shadow-lg whitespace-nowrap max-w-[90%] truncate">
            {cutFeedback}
          </div>
        )}
        {aiActionBusy === 'voice' && activeTool !== 'audio' && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-[56] flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1A1A1A]/95 border border-[#FFC400]/45 text-[11px] font-medium text-white shadow-lg max-w-[92%]">
            <Loader2 className="w-3.5 h-3.5 text-[#FFC400] animate-spin shrink-0" />
            <span className="truncate">
              Parole IA {ttsProgress}%{ttsEtaSec ? ` · ~${ttsEtaSec}s` : ''}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCancelAIVoice();
              }}
              className="text-[10px] font-semibold text-white/70 hover:text-white px-1.5 py-0.5 rounded bg-white/10 cursor-pointer shrink-0"
            >
              Annuler
            </button>
          </div>
        )}
        {isFullscreen && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsFullscreen(false);
            }}
            aria-label="Quitter plein écran"
            className="absolute top-4 right-4 z-[60] w-10 h-10 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
          >
            <Minimize2 className="w-5 h-5" />
          </button>
        )}
        <div
          ref={previewFrameRef}
          onClick={(e) => {
            e.stopPropagation();
            if (selectedVisual === 'bg') {
              setSelectedVisual(null);
            }
            handleTogglePlay();
          }}
          onPointerDown={(e) => {
            if (selectedVisual === 'bg' && !project.backgroundHidden) {
              setVisualDrag({
                layer: 'bg',
                mode: 'move',
                startClientX: e.clientX,
                startClientY: e.clientY,
                initX: project.transform.cropX,
                initY: project.transform.cropY,
                initSize: project.transform.cropZoom,
              });
            }
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              canvasPinchRef.current = {
                dist: Math.max(12, Math.hypot(dx, dy)),
                zoom: project.transform.cropZoom || 1,
              };
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && canvasPinchRef.current) {
              e.preventDefault();
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const nextZoom = Math.max(
                1,
                Math.min(2.5, canvasPinchRef.current.zoom * (Math.hypot(dx, dy) / canvasPinchRef.current.dist)),
              );
              onUpdateProject((prev) => ({
                ...prev,
                transform: {...prev.transform, cropZoom: Number(nextZoom.toFixed(2))},
              }));
            }
          }}
          onTouchEnd={() => {
            canvasPinchRef.current = null;
          }}
          className="relative overflow-hidden bg-black flex items-center justify-center touch-none select-none cursor-pointer h-full max-w-full"
          style={{
            aspectRatio:
              project.aspectRatio === '9:16'
                ? '9 / 16'
                : project.aspectRatio === '16:9'
                  ? '16 / 9'
                  : project.aspectRatio === '4:5'
                    ? '4 / 5'
                    : '1 / 1',
          }}
        >
          <canvas
            ref={canvasRef}
            width={canvasPreviewDimensions.w}
            height={canvasPreviewDimensions.h}
            className="w-full h-full object-contain pointer-events-none"
          />

          {showDefaultPortrait && (
            <img
              src={traditionalManPortrait}
              alt=""
              className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none"
            />
          )}

          {doodleOverlayUrl && overlaySubMode !== 'doodle' && (
            <img
              src={doodleOverlayUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-contain pointer-events-none z-10"
            />
          )}

          {isOverlayPanel && overlaySubMode === 'doodle' && (
            <canvas
              ref={doodleCanvasRef}
              width={canvasPreviewDimensions.w}
              height={canvasPreviewDimensions.h}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => {
                e.stopPropagation();
                const dc = doodleCanvasRef.current;
                if (!dc) return;
                const ctx = dc.getContext('2d');
                if (!ctx) return;
                if (doodleOverlayUrl && doodleHistoryRef.current.length === 0) {
                  const img = new Image();
                  img.onload = () => ctx.drawImage(img, 0, 0, dc.width, dc.height);
                  img.src = doodleOverlayUrl;
                }
                const rect = dc.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * dc.width;
                const y = ((e.clientY - rect.top) / rect.height) * dc.height;
                ctx.strokeStyle = doodleColor;
                ctx.lineWidth = doodleSize * (dc.width / 320);
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(x, y);
                doodleDrawingRef.current = true;
                (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!doodleDrawingRef.current) return;
                e.stopPropagation();
                const dc = doodleCanvasRef.current;
                if (!dc) return;
                const ctx = dc.getContext('2d');
                if (!ctx) return;
                const rect = dc.getBoundingClientRect();
                const x = ((e.clientX - rect.left) / rect.width) * dc.width;
                const y = ((e.clientY - rect.top) / rect.height) * dc.height;
                ctx.lineTo(x, y);
                ctx.stroke();
              }}
              onPointerUp={(e) => {
                if (!doodleDrawingRef.current) return;
                e.stopPropagation();
                doodleDrawingRef.current = false;
                commitDoodleCanvas();
              }}
              className="absolute inset-0 w-full h-full object-contain touch-none cursor-crosshair z-30"
            />
          )}

          {activeTool === 'audio' && !isPlaying && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleTogglePlay();
              }}
              aria-label="Lecture"
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/50 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center z-20 active:scale-95 cursor-pointer"
            >
              <Play className="w-7 h-7 fill-white ms-0.5" />
            </button>
          )}

          {/* Delete background image button shown only when bg is selected */}
          {!project.backgroundHidden && selectedVisual === 'bg' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteBackgroundImage();
              }}
              aria-label={t.deleteImageBtn}
              title={t.deleteImageBtn}
              className="absolute top-2.5 right-2.5 z-30 min-h-[32px] px-2.5 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white text-xs font-extrabold shadow-lg border-2 border-white/85 flex items-center gap-1"
            >
              <X className="w-4 h-4 stroke-[3]" />
              <span>{t.deleteBtn}</span>
            </button>
          )}

          {/* WHEN BACKGROUND IMAGE IS SELECTED: SHOW [Change] (Blue), [Move], [Resize] */}
          {!project.backgroundHidden && selectedVisual === 'bg' && (
            <>
              <div
                dir="ltr"
                onClick={(e) => e.stopPropagation()}
                className="absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    bgFileRef.current?.click();
                  }}
                  className="min-h-[32px] px-3 rounded-full bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold shadow-lg border border-white/80 flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.changeBtn}</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setVisualDrag({
                      layer: 'bg',
                      mode: 'move',
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      initX: project.transform.cropX,
                      initY: project.transform.cropY,
                      initSize: project.transform.cropZoom,
                    });
                  }}
                  className="min-h-[32px] px-3 rounded-full bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] text-xs font-extrabold shadow-lg border border-white/80 flex items-center gap-1 cursor-move touch-none"
                >
                  <Move className="w-3.5 h-3.5" />
                  <span>{t.moveBtn}</span>
                </button>
              </div>

              <button
                type="button"
                aria-label={t.resizeBtn}
                title={t.resizeBtn}
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setVisualDrag({
                    layer: 'bg',
                    mode: 'resize',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    initX: project.transform.cropX,
                    initY: project.transform.cropY,
                    initSize: project.transform.cropZoom,
                  });
                }}
                className="absolute bottom-3 start-3 z-30 min-h-[30px] px-2.5 rounded-full bg-[#000000]/90 border border-[#FFC400] text-[#FFC400] text-[11px] font-bold flex items-center gap-1 shadow-lg cursor-nwse-resize touch-none"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{t.resizeBtn}</span>
              </button>
            </>
          )}

          {/* WHEN BACKGROUND IMAGE IS DELETED: SHOW BIG "Add Image" BUTTON */}
          {project.backgroundHidden && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                bgFileRef.current?.click();
              }}
              className="absolute top-3 left-1/2 -translate-x-1/2 z-30 min-h-[42px] px-5 rounded-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] hover:brightness-105 active:scale-95 text-white text-sm font-extrabold shadow-xl border-2 border-white/75 flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>{t.addImageBtn}</span>
            </button>
          )}

          {/* INTERACTIVE PIP PHOTO OVERLAY BOX */}
          {project.pip && pipOverlayBox && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setSelectedVisual('pip');
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelectedVisual('pip');
                setVisualDrag({
                  layer: 'pip',
                  mode: 'move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  initX: project.pip?.x ?? 75,
                  initY: project.pip?.y ?? 25,
                  initSize: project.pip?.size ?? 28,
                });
              }}
              style={{
                left: `${pipOverlayBox.xPct}%`,
                top: `${pipOverlayBox.yPct}%`,
                width: `${pipOverlayBox.wPct}%`,
                height: `${pipOverlayBox.hPct}%`,
              }}
              className={`absolute z-30 cursor-move touch-none ${
                selectedVisual === 'pip'
                  ? 'ring-2 ring-[#FFC400] bg-[#2E2A12]'
                  : 'hover:ring-2 hover:ring-white/50'
              } ${project.pip.rounded ? 'rounded-full' : 'rounded-xl'}`}
            >
              <button
                type="button"
                aria-label={t.deleteImageBtn}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeletePipImage();
                }}
                className="absolute -top-3 -right-3 z-40 w-8 h-8 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white border-2 border-white shadow-lg flex items-center justify-center"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>

              {selectedVisual === 'pip' && (
                <>
                  <div
                    dir="ltr"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -bottom-9 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        pipFileRef.current?.click();
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow border border-white/80 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{t.changeBtn}</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setVisualDrag({
                          layer: 'pip',
                          mode: 'move',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          initX: project.pip?.x ?? 75,
                          initY: project.pip?.y ?? 25,
                          initSize: project.pip?.size ?? 28,
                        });
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-[#FFC400] text-[#000000] text-[11px] font-extrabold shadow border border-white/80 flex items-center gap-1 cursor-move"
                    >
                      <Move className="w-3 h-3" />
                      <span>{t.moveBtn}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={t.resizeBtn}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setVisualDrag({
                        layer: 'pip',
                        mode: 'resize',
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        initX: project.pip?.x ?? 75,
                        initY: project.pip?.y ?? 25,
                        initSize: project.pip?.size ?? 28,
                      });
                    }}
                    className="absolute -bottom-2.5 -right-2.5 z-40 w-7 h-7 rounded-full bg-[#FFC400] text-[#000000] border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* INTERACTIVE MULTI-PHOTO OVERLAY BOXES (Move, Resize, Delete Each) */}
          {(project.extraPhotos || []).map((photo) => {
            if (!photo.id || !photo.dataUrl) return null;
            const photoImg = extraPhotoImgsRef.current[photo.id] || null;
            const box = computePipBox(previewDimensions.w, previewDimensions.h, photo, photoImg);
            const isSel =
              typeof selectedVisual === 'object' &&
              selectedVisual?.kind === 'extra' &&
              selectedVisual.id === photo.id;

            return (
              <div
                key={photo.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedVisual({kind: 'extra', id: photo.id!});
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedVisual({kind: 'extra', id: photo.id!});
                  setVisualDrag({
                    layer: 'extra',
                    id: photo.id,
                    mode: 'move',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    initX: photo.x,
                    initY: photo.y,
                    initSize: photo.size,
                  });
                }}
                style={{
                  left: `${box.xPct}%`,
                  top: `${box.yPct}%`,
                  width: `${box.wPct}%`,
                  height: `${box.hPct}%`,
                }}
                className={`absolute z-[32] cursor-move touch-none ${
                  isSel
                    ? 'ring-2 ring-[#FFC400] bg-[#2E2A12]'
                    : 'hover:ring-2 hover:ring-white/50'
                } rounded-xl`}
              >
                {/* Red [X] Delete Button */}
                <button
                  type="button"
                  aria-label={t.deleteImageBtn}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteExtraPhoto(photo.id!);
                  }}
                  className="absolute -top-3 -right-3 z-40 w-8 h-8 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white border-2 border-white shadow-lg flex items-center justify-center"
                >
                  <X className="w-4 h-4 stroke-[3]" />
                </button>

                {isSel && (
                  <>
                    <div
                      dir="ltr"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute -bottom-8 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setVisualDrag({
                            layer: 'extra',
                            id: photo.id,
                            mode: 'move',
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            initX: photo.x,
                            initY: photo.y,
                            initSize: photo.size,
                          });
                        }}
                        className="min-h-[28px] px-2.5 rounded-full bg-[#FFC400] text-[#000000] text-[10px] font-extrabold shadow border border-white/80 flex items-center gap-1 cursor-move"
                      >
                        <Move className="w-3 h-3" />
                        <span>{t.moveBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateProject((prev) => ({
                            ...prev,
                            extraPhotos: (prev.extraPhotos || []).map((p) =>
                              p.id === photo.id ? {...p, size: Math.min(90, p.size + 8)} : p,
                            ),
                          }));
                        }}
                        className="min-h-[28px] px-2 rounded-full bg-[#222222] text-white text-xs font-bold border border-white/60"
                        aria-label="Enlarge"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateProject((prev) => ({
                            ...prev,
                            extraPhotos: (prev.extraPhotos || []).map((p) =>
                              p.id === photo.id ? {...p, size: Math.max(12, p.size - 8)} : p,
                            ),
                          }));
                        }}
                        className="min-h-[28px] px-2 rounded-full bg-[#222222] text-white text-xs font-bold border border-white/60"
                        aria-label="Shrink"
                      >
                        −
                      </button>
                    </div>

                    <button
                      type="button"
                      aria-label={t.resizeBtn}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setVisualDrag({
                          layer: 'extra',
                          id: photo.id,
                          mode: 'resize',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          initX: photo.x,
                          initY: photo.y,
                          initSize: photo.size,
                        });
                      }}
                      className="absolute -bottom-2.5 -right-2.5 z-40 w-7 h-7 rounded-full bg-[#FFC400] text-[#000000] border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            );
          })}

          {/* INTERACTIVE CHANNEL LOGO OVERLAY BOX */}
          {project.logo.dataUrl && logoOverlayBox && (
            <div
              onClick={(e) => {
                e.stopPropagation();
                setSelectedVisual('logo');
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setSelectedVisual('logo');
                setVisualDrag({
                  layer: 'logo',
                  mode: 'move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  initX:
                    project.logo.customX ??
                    logoOverlayBox.xPct + logoOverlayBox.wPct / 2,
                  initY:
                    project.logo.customY ??
                    logoOverlayBox.yPct + logoOverlayBox.hPct / 2,
                  initSize: project.logo.size,
                });
              }}
              style={{
                left: `${logoOverlayBox.xPct}%`,
                top: `${logoOverlayBox.yPct}%`,
                width: `${logoOverlayBox.wPct}%`,
                height: `${logoOverlayBox.hPct}%`,
              }}
              className={`absolute z-[35] rounded-lg cursor-move touch-none ${
                selectedVisual === 'logo'
                  ? 'ring-2 ring-[#FFC400] bg-[#2E2A12]'
                  : 'hover:ring-2 hover:ring-white/50'
              }`}
            >
              <button
                type="button"
                aria-label={t.deleteLogoBtn}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteLogoImage();
                }}
                className="absolute -top-3 -right-3 z-40 w-8 h-8 rounded-full bg-red-600 hover:bg-red-500 active:scale-95 text-white border-2 border-white shadow-lg flex items-center justify-center"
              >
                <X className="w-4 h-4 stroke-[3]" />
              </button>

              {selectedVisual === 'logo' && (
                <>
                  <div
                    dir="ltr"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute -bottom-9 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        logoFileRef.current?.click();
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold shadow border border-white/80 flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>{t.changeBtn}</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setVisualDrag({
                          layer: 'logo',
                          mode: 'move',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          initX:
                            project.logo.customX ??
                            logoOverlayBox.xPct + logoOverlayBox.wPct / 2,
                          initY:
                            project.logo.customY ??
                            logoOverlayBox.yPct + logoOverlayBox.hPct / 2,
                          initSize: project.logo.size,
                        });
                      }}
                      className="min-h-[30px] px-2.5 rounded-full bg-[#FFC400] text-[#000000] text-[11px] font-extrabold shadow border border-white/80 flex items-center gap-1 cursor-move"
                    >
                      <Move className="w-3 h-3" />
                      <span>{t.moveBtn}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={t.resizeBtn}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setVisualDrag({
                        layer: 'logo',
                        mode: 'resize',
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        initX:
                          project.logo.customX ??
                          logoOverlayBox.xPct + logoOverlayBox.wPct / 2,
                        initY:
                          project.logo.customY ??
                          logoOverlayBox.yPct + logoOverlayBox.hPct / 2,
                        initSize: project.logo.size,
                      });
                    }}
                    className="absolute -bottom-2.5 -right-2.5 z-40 w-7 h-7 rounded-full bg-[#FFC400] text-[#000000] border-2 border-white shadow-lg flex items-center justify-center cursor-nwse-resize"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        {!isFullscreen && onApplyInEditorAI && (
          <EditorAIAssistant
            appLanguage={appLanguage}
            isOnline={isOnline}
            isApplying={editorAiApplying}
            errorMsg={editorAiError}
            aiNote={aiNote}
            projectTitle={project.title}
            projectMode={project.mode}
            captionLines={project.segments.map((s) => s.arabic).filter(Boolean)}
            aiActionBusy={aiActionBusy}
            hasProAccess={hasProAccess}
            onOpenProModal={onOpenRemoveAds}
            onApplyCommand={onApplyInEditorAI}
            onApplyTitle={(newTitle) =>
              onUpdateProject((prev) => ({
                ...prev,
                title: newTitle,
                updatedAt: Date.now(),
              }))
            }
            onWriteScript={handleAIWriteScriptInEditor}
            onTranslateVideo={handleAITranslateVideoInEditor}
            onReadVoice={handleAIVoiceReadInEditor}
            onOpenAudioLibrary={() => {
              setActiveTool('audio');
              setAudioLibTab('vedette');
              setAudioLibOpen(true);
            }}
            onEnhanceColors={() => {
              onUpdateProject((prev) => ({
                ...prev,
                filterId: prev.filterId === 'warm-gold' ? 'crisp-daylight' : 'warm-gold',
                updatedAt: Date.now(),
              }));
              setCutFeedback('تم تحسين ألوان الفيديو');
            }}
          />
        )}
      </div>

      {/* 4. CONTROL ROW BELOW PREVIEW (Switches cleanly to Overlay control row with Link + Filter+ + ✓ when Sticker/Texte panel is open) */}
      <div className="shrink-0 bg-[#1A1A1A] h-10 px-4 grid grid-cols-3 items-center border-t border-white/5">
        <div className="flex items-center gap-3 justify-self-start">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyCounts.undo === 0}
            aria-label="Annuler"
            className={`w-7 h-7 flex items-center justify-center cursor-pointer active:opacity-70 ${
              historyCounts.undo === 0 ? 'text-[#555555]' : 'text-[#CCCCCC]'
            }`}
          >
            <Undo2 className="w-[17px] h-[17px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyCounts.redo === 0}
            aria-label="Rétablir"
            className={`w-7 h-7 flex items-center justify-center cursor-pointer active:opacity-70 ${
              historyCounts.redo === 0 ? 'text-[#555555]' : 'text-[#CCCCCC]'
            }`}
          >
            <Redo2 className="w-[17px] h-[17px]" strokeWidth={1.8} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? 'Pause' : 'Lecture'}
          className="justify-self-center w-8 h-8 flex items-center justify-center text-white active:opacity-70 cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="w-[18px] h-[18px] fill-white" strokeWidth={1.5} />
          ) : (
            <Play className="w-[18px] h-[18px] fill-white ms-0.5" strokeWidth={1.5} />
          )}
        </button>

        {isOverlayPanel ? (
          <div className="flex items-center gap-3 justify-self-end">
            <button
              type="button"
              onClick={() => {
                setIsOverlayLinked((prev) => !prev);
                setCutFeedback(isOverlayLinked ? 'Calques déliés' : 'Calques liés au clip');
              }}
              aria-label="Lier"
              className={`w-7 h-7 flex items-center justify-center active:opacity-70 cursor-pointer ${
                isOverlayLinked ? 'text-[#FFC400]' : 'text-white/85'
              }`}
            >
              <Link2 className="w-[17px] h-[17px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => {
                setOverlaySubMode('none');
                setActiveTool('filter');
              }}
              aria-label="Ajouter filtre"
              className="w-7 h-7 flex items-center justify-center text-white active:opacity-70 cursor-pointer"
            >
              <IconFilterPlus />
            </button>
            <button
              type="button"
              onClick={() => {
                setOverlaySubMode('none');
                setActiveTool('none');
              }}
              aria-label="Valider"
              className="w-7 h-7 flex items-center justify-center text-[#FFC400] active:opacity-70 cursor-pointer"
            >
              <Check className="w-[19px] h-[19px]" strokeWidth={2.6} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 justify-self-end">
            <button
              type="button"
              onClick={() => toggleToolDrawer('filter')}
              aria-label="Ajouter filtre"
              className="w-7 h-7 flex items-center justify-center text-white active:opacity-70 cursor-pointer"
            >
              <IconFilterPlus />
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((prev) => !prev)}
              aria-label="Plein écran"
              className="w-7 h-7 flex items-center justify-center text-white active:opacity-70 cursor-pointer"
            >
              <Maximize2 className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </button>
          </div>
        )}
      </div>

      {/* Docked tool sheet slides up cleanly for non-audio tools (and inside overlay panel only when user taps Sticker or Texte) */}
      {activeTool !== 'none' &&
        activeTool !== 'audio' &&
        (!isOverlayPanel || overlaySubMode === 'sticker' || overlaySubMode === 'text') && (
        <div
          style={toolSheetSwipe.sheetStyle}
          className="shrink-0 w-full rounded-t-2xl bg-[#1A1A1A] border-t border-[#333333] shadow-[0_-10px_30px_rgba(0,0,0,0.75)] flex flex-col max-h-[34dvh] sm:max-h-[38dvh] z-30"
        >
          <div
            {...toolSheetSwipe.handleProps}
            className="pt-2 pb-1 flex justify-center touch-none cursor-grab shrink-0"
          >
            <span className="w-10 h-1 rounded-full bg-white/20" />
          </div>
          <div className="flex items-center justify-between px-4 py-1.5 border-b border-[#333333] shrink-0">
            <h3 className="text-sm font-semibold text-white truncate">
              {activeToolTitle}
            </h3>
            <button
              type="button"
              onClick={() => {
                setActiveTool('none');
                setActiveAudioFocus('none');
              }}
              aria-label={t.doneBtn}
              className="min-w-[38px] min-h-[32px] px-3 rounded-lg bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] flex items-center justify-center font-bold cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>

            <div className="p-4 overflow-y-auto space-y-4">
            {/* DURÉE (Enter Duration + Start/End + Cut/Split/Delete/Done) */}
            {activeTool === 'duration' && (
              <div className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <label className="text-xs font-bold text-[#FFC400] shrink-0">
                    {t.enterDurationLabel}
                  </label>
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={durationInput}
                      onChange={(e) => setDurationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleApplyDurationInput();
                      }}
                      placeholder={t.durationPlaceholder}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#222222] border-2 border-[#FFC400]/50 focus:border-[#FFC400] outline-none px-3 text-base font-mono font-bold text-white text-center"
                    />
                    <button
                      type="button"
                      onClick={handleApplyDurationInput}
                      className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-white text-sm font-extrabold"
                    >
                      {t.okBtn}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-white/75 mb-1">{t.startTimeLabel}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={startTimeInput}
                      onChange={(e) => setStartTimeInput(e.target.value)}
                      onBlur={handleCommitStartEndInputs}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitStartEndInputs();
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#222222] border border-white/20 px-3 text-base font-mono font-bold text-white text-center"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/75 mb-1">{t.endTimeLabel}</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={endTimeInput}
                      onChange={(e) => setEndTimeInput(e.target.value)}
                      onBlur={handleCommitStartEndInputs}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitStartEndInputs();
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#222222] border border-white/20 px-3 text-base font-mono font-bold text-white text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleSimpleCutAtPlayhead}
                    className="min-h-[44px] rounded-xl bg-[#222222] border border-[#FFC400]/40 text-xs font-bold text-[#FFC400] flex items-center justify-center gap-1.5"
                  >
                    <Scissors className="w-4 h-4" />
                    <span>{t.cutTrimBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSplitAtPlayhead}
                    className="min-h-[44px] rounded-xl bg-[#222222] border border-[#333333] text-xs font-bold text-white flex items-center justify-center gap-1.5"
                  >
                    <Layers className="w-4 h-4 text-[#FFC400]" />
                    <span>{t.splitBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCutOrSegment}
                    className="min-h-[44px] rounded-xl bg-red-950/60 border border-red-400/30 text-xs font-bold text-red-200 flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{t.deleteBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDoneCut}
                    className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>{t.doneBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TOILE (CANVAS) */}
            {activeTool === 'canvas' && (
              <div className="space-y-4">
                <PlatformRatioSelector
                  appLanguage={appLanguage}
                  value={project.aspectRatio}
                  selectedPlatformId={selectedPlatformId}
                  onChange={(ratio, platformId) => {
                    setSelectedPlatformId(platformId);
                    onUpdateProject((prev) => ({...prev, aspectRatio: ratio}));
                  }}
                />

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'photo', label: t.bgModePhoto},
                      {id: 'blur', label: t.bgModeBlur},
                      {id: 'color', label: t.bgModeColor},
                    ] as Array<{id: CanvasBgMode; label: string}>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({...prev, canvasBgMode: m.id}))
                      }
                      className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                        project.canvasBgMode === m.id
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {project.canvasBgMode === 'color' && (
                  <div className="flex items-center gap-2.5 bg-[#222222] p-3 rounded-xl border border-[#333333]">
                    {CANVAS_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({...prev, canvasBgColor: col}))
                        }
                        className={`w-8 h-8 rounded-full border-2 ${
                          project.canvasBgColor === col
                            ? 'border-[#FFC400] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{backgroundColor: col}}
                        aria-label={col}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* FOND (BACKGROUND SCENES + DELETE / CHANGE IMAGE) */}
            {activeTool === 'background' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  {project.backgroundHidden ? (
                    <button
                      type="button"
                      onClick={() => bgFileRef.current?.click()}
                      className="col-span-2 min-h-[48px] rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-sm font-extrabold text-white flex items-center justify-center gap-2"
                    >
                      <Plus className="w-5 h-5" />
                      {t.addImageBtn}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => bgFileRef.current?.click()}
                        className="min-h-[46px] px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-4 h-4" />
                        {t.changeImageBtn}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeleteBackgroundImage}
                        className="min-h-[46px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <X className="w-4 h-4" />
                        {t.deleteImageBtn}
                      </button>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {id: 'photo', label: t.bgModePhoto},
                      {id: 'blur', label: t.bgModeBlur},
                      {id: 'color', label: t.bgModeColor},
                    ] as Array<{id: CanvasBgMode; label: string}>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({...prev, canvasBgMode: m.id}))
                      }
                      className={`min-h-[40px] rounded-xl border text-xs font-semibold ${
                        project.canvasBgMode === m.id
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {project.canvasBgMode === 'color' && (
                  <div className="flex items-center gap-2.5 bg-[#222222] p-3 rounded-xl border border-[#333333]">
                    {CANVAS_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({...prev, canvasBgColor: col}))
                        }
                        className={`w-8 h-8 rounded-full border-2 ${
                          project.canvasBgColor === col
                            ? 'border-[#FFC400] scale-110'
                            : 'border-white/25'
                        }`}
                        style={{backgroundColor: col}}
                        aria-label={col}
                      />
                    ))}
                  </div>
                )}

                <div className="space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-white/75">
                      {t.switchBackgroundScene} ({BACKGROUNDS.length})
                    </p>
                    <input
                      type="text"
                      value={bgSearchQuery}
                      onChange={(e) => setBgSearchQuery(e.target.value)}
                      placeholder={t.searchBackgroundPlaceholder}
                      className="sm:w-56 min-h-[34px] rounded-xl bg-[#222222] border border-[#333333] px-3 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#FFC400]"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    <button
                      type="button"
                      onClick={() => setBgCategory('All')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border ${
                        bgCategory === 'All'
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
                        onClick={() => setBgCategory(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border flex items-center gap-1 ${
                          bgCategory === cat.id
                            ? 'bg-[#FFC400] text-[#000000] border-[#FFC400]'
                            : 'bg-[#222222] text-white/80 border-[#333333]'
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span>{t.categories[cat.id]}</span>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-56 overflow-y-auto pe-1">
                    {BACKGROUNDS.filter((bg) => {
                      if (bgCategory !== 'All' && bg.category !== bgCategory) return false;
                      const q = bgSearchQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        bg.name.toLowerCase().includes(q) ||
                        bg.nameAr.toLowerCase().includes(q) ||
                        bg.keywords.some((kw) => kw.toLowerCase().includes(q))
                      );
                    }).map((bg) => {
                      const title = getBackgroundTitle(bg, appLanguage);
                      return (
                        <button
                          key={bg.id}
                          type="button"
                          onClick={() =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              backgroundId: bg.id as BackgroundId,
                              backgroundHidden: false,
                              customBackgroundUrl: null,
                              customBackgroundKind: null,
                            }))
                          }
                          title={title}
                          className={`relative h-16 rounded-xl overflow-hidden border-2 text-start ${
                            project.backgroundId === bg.id &&
                            !project.customBackgroundUrl &&
                            !project.backgroundHidden
                              ? 'border-[#FFC400]'
                              : 'border-[#333333]'
                          }`}
                        >
                          <BackgroundThumbnail
                            bg={bg}
                            alt={title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-0.5">
                            <span className="block text-[9px] font-semibold text-white truncate">
                              {title}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* LA VITESSE (SPEED 0.2x - 100x) */}
            {activeTool === 'speed' && (
              <div className="space-y-3">
                <div className="flex justify-between text-xs text-white/85">
                  <span>{t.playbackSpeed}</span>
                  <span className="font-mono font-bold text-[#FFC400]">
                    {project.playbackSpeed}x
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={4}
                  step={0.1}
                  value={Math.min(4, project.playbackSpeed)}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      playbackSpeed: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#FFC400]"
                />
                <div className="grid grid-cols-4 gap-2">
                  {[0.2, 0.5, 1, 1.5, 2, 4, 10, 50].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({...prev, playbackSpeed: spd}))
                      }
                      className={`min-h-[40px] rounded-xl text-xs font-mono font-bold border ${
                        project.playbackSpeed === spd
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* VOLUME */}
            {activeTool === 'volume' && (
              <div className="space-y-3.5">
                <button
                  type="button"
                  onClick={() => onUpdateProject((prev) => ({...prev, muted: !prev.muted}))}
                  className={`w-full min-h-[42px] rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                    project.muted
                      ? 'bg-red-900/50 border-red-400 text-red-100'
                      : 'bg-[#222222] border-[#333333] text-white'
                  }`}
                >
                  {project.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  <span>
                    {t.muteLabel}: {project.muted ? t.onLabel : t.offLabel}
                  </span>
                </button>

                <div>
                  <div className="flex justify-between text-xs text-white/85 mb-1">
                    <span>{t.audioVolumeLabel}</span>
                    <span className="font-mono">
                      {Math.round((project.audioMix.reciterVolume ?? project.audioVolume) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={project.audioMix.reciterVolume ?? project.audioVolume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      onUpdateProject((prev) => ({
                        ...prev,
                        muted: false,
                        audioVolume: v,
                        audioMix: {...prev.audioMix, reciterVolume: v},
                      }));
                    }}
                    className="w-full accent-[#FFC400]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-white/75 mb-1">
                      <span>{t.musicVolumeLabel}</span>
                      <span className="font-mono">
                        {Math.round(project.audioMix.musicVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={project.audioMix.musicVolume}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          audioMix: {...prev.audioMix, musicVolume: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-white/75 mb-1">
                      <span>{t.sfxVolumeLabel}</span>
                      <span className="font-mono">
                        {Math.round(project.audioMix.sfxVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={project.audioMix.sfxVolume}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          audioMix: {...prev.audioMix, sfxVolume: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        audioMix: {...prev.audioMix, fadeIn: !prev.audioMix.fadeIn},
                      }))
                    }
                    className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                      project.audioMix.fadeIn
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/75'
                    }`}
                  >
                    {t.fadeInLabel}: {project.audioMix.fadeIn ? t.onLabel : t.offLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        audioMix: {...prev.audioMix, fadeOut: !prev.audioMix.fadeOut},
                      }))
                    }
                    className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                      project.audioMix.fadeOut
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/75'
                    }`}
                  >
                    {t.fadeOutLabel}: {project.audioMix.fadeOut ? t.onLabel : t.offLabel}
                  </button>
                </div>
              </div>
            )}

            {/* ANIMATION & TRANSITIONS */}
            {activeTool === 'animation' && (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-white/75 mb-2">{t.animationLabel}</p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {TEXT_ANIMATIONS.map((anim) => (
                      <button
                        key={anim}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            textStyle: {...prev.textStyle, animation: anim},
                          }))
                        }
                        className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                          project.textStyle.animation === anim
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        {t.textAnimations[anim]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs text-white/75 mb-2">{t.transitionsTitle}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {CLIP_TRANSITIONS.map((tr) => {
                      const isActive = (activeSeg?.transition || 'none') === tr;
                      return (
                        <button
                          key={tr}
                          type="button"
                          onClick={() => {
                            if (!activeSeg) return;
                            onUpdateProject((prev) => ({
                              ...prev,
                              segments: prev.segments.map((s) =>
                                s.id === activeSeg.id ? {...s, transition: tr} : s,
                              ),
                            }));
                          }}
                          className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                            isActive
                              ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                              : 'bg-[#222222] border-[#333333] text-white/80'
                          }`}
                        >
                          {t.transitions[tr]}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const chosen = activeSeg?.transition || 'fade';
                      onUpdateProject((prev) => ({
                        ...prev,
                        segments: prev.segments.map((s) => ({...s, transition: chosen})),
                      }));
                    }}
                    className="mt-2 w-full min-h-[40px] rounded-xl bg-[#1A1A1A] border border-[#FFC400]/40 text-xs font-semibold text-[#FFC400]"
                  >
                    {t.applyToAllBtn}
                  </button>
                </div>
              </div>
            )}

            {/* BASCULER (FLIP) */}
            {activeTool === 'flip' && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      transform: {...prev.transform, flipH: !prev.transform.flipH},
                    }))
                  }
                  className={`min-h-[50px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    project.transform.flipH
                      ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#222222] border-[#333333] text-white/85'
                  }`}
                >
                  <FlipHorizontal className="w-4 h-4" />
                  {t.flipHBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      transform: {...prev.transform, flipV: !prev.transform.flipV},
                    }))
                  }
                  className={`min-h-[50px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                    project.transform.flipV
                      ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                      : 'bg-[#222222] border-[#333333] text-white/85'
                  }`}
                >
                  <FlipVertical className="w-4 h-4" />
                  {t.flipVBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      transform: {
                        ...prev.transform,
                        rotation: (((prev.transform.rotation + 90) % 360) as 0 | 90 | 180 | 270),
                      },
                    }))
                  }
                  className="min-h-[50px] rounded-xl bg-[#222222] border border-[#333333] text-xs font-semibold text-[#FFC400] flex items-center justify-center gap-1.5"
                >
                  <RotateCw className="w-4 h-4" />
                  {t.rotate90Btn}
                </button>
              </div>
            )}

            {/* إزالة الخلفية (REAL AI BACKGROUND REMOVAL - @mediapipe/selfie_segmentation) */}
            {activeTool === 'cutout' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-white/80">
                  <span className="font-bold">
                    {preferArabic ? 'إزالة الخلفية' : 'Background Removal'}
                  </span>
                  {cutoutLoading && (
                    <span className="text-[11px] text-[#FFC400]">
                      {preferArabic ? 'جاري تحميل نموذج AI...' : 'Loading AI model...'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {CUTOUT_MODES.map((mode) => {
                    const lockedCutout = !hasProAccess && mode !== 'none';
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          if (lockedCutout) {
                            onOpenRemoveAds();
                            return;
                          }
                          onUpdateProject((prev) => ({...prev, cutoutMode: mode}));
                        }}
                        className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                          (project.cutoutMode || 'none') === mode
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/85'
                        }`}
                      >
                        <span className="truncate max-w-full">{t.cutoutModes[mode]}</span>
                        {lockedCutout && <ProBadge locked compact />}
                      </button>
                    );
                  })}
                </div>
                {project.cutoutMode === 'color' && (
                  <div className="flex items-center gap-2 pt-1">
                    {CUTOUT_BG_COLORS.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({...prev, cutoutBgColor: col}))
                        }
                        aria-label={col}
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                          (project.cutoutBgColor || '#0A0A0A') === col
                            ? 'border-[#FFC400] scale-110'
                            : 'border-white/30'
                        }`}
                        style={{backgroundColor: col}}
                      />
                    ))}
                    <input
                      type="color"
                      value={project.cutoutBgColor || '#0A0A0A'}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({...prev, cutoutBgColor: e.target.value}))
                      }
                      className="w-8 h-7 rounded border border-white/20 bg-transparent cursor-pointer"
                    />
                  </div>
                )}
                {cutoutError && (
                  <div className="rounded-xl bg-amber-950/60 border border-amber-500/40 px-3 py-2 text-xs text-amber-200 font-semibold">
                    {cutoutError}
                  </div>
                )}
              </div>
            )}

            {/* MASQUE (MASK SHAPES) */}
            {activeTool === 'mask' && (
              <div className="grid grid-cols-3 gap-2">
                {MASK_SHAPES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => onUpdateProject((prev) => ({...prev, maskId: shape}))}
                    className={`min-h-[46px] px-2 rounded-xl border text-xs font-semibold ${
                      (project.maskId || 'none') === shape
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/85'
                    }`}
                  >
                    {t.maskShapes[shape]}
                  </button>
                ))}
              </div>
            )}

            {/* MODÈLES (TEMPLATES: Ramadan, Eid, Wedding, Birthday, Motivation, Business + Quick Name/Photo Edit) */}
            {activeTool === 'templates' && (
              <div className="space-y-3">
                <div className="rounded-xl bg-[#1A1A1A]/70 border border-[#FFC400]/40 p-3 space-y-2.5">
                  <p className="text-xs font-bold text-[#FFC400]">{t.quickEditTemplateTitle}</p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex-1">
                      <label className="block text-[10px] text-white/70 mb-1">
                        {t.templateNameInputLabel}
                      </label>
                      <input
                        type="text"
                        dir="auto"
                        value={project.customTextBanner ?? project.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateProject((prev) => ({
                            ...prev,
                            title: val || prev.title,
                            customTextBanner: val,
                            segments:
                              prev.mode === 'general' && prev.segments.length > 0
                                ? prev.segments.map((s, idx) =>
                                    idx === 0 ? {...s, arabic: val} : s,
                                  )
                                : prev.segments,
                          }));
                        }}
                        className="w-full min-h-[38px] rounded-lg bg-[#222222] border border-white/20 px-2.5 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => bgFileRef.current?.click()}
                      className="sm:self-end min-h-[38px] px-3 rounded-lg bg-[#FFC400] text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>{t.templatePhotoChangeBtn}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {TEMPLATES.map((tpl) => {
                    const locked = Boolean(tpl.isPro) && !hasProAccess;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          locked ? onOpenRemoveAds() : handleApplyTemplateInEditor(tpl.id)
                        }
                        className="w-full p-3 rounded-xl bg-[#222222] hover:bg-[#1A1A1A] border border-[#333333] flex items-center justify-between text-start"
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-[#FFC400]">
                              {t.templatesData[tpl.id].name}
                            </p>
                            {locked && (
                              <span className="px-1.5 py-0.5 rounded bg-[#2E2A12] text-[#FFC400] text-[9px] font-bold flex items-center gap-0.5">
                                <Lock className="w-2.5 h-2.5" />
                                {t.premiumLockLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/70">
                            {t.templatesData[tpl.id].subtitle}
                          </p>
                        </div>
                        <span className="px-3 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-xs font-bold shrink-0">
                          {locked ? t.removeAdsBtn : t.useBtn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* OPACITÉ (OPACITY) */}
            {activeTool === 'opacity' && (
              <div className="space-y-3">
                <div className="flex justify-between text-xs text-white/85">
                  <span>{t.opacityTool}</span>
                  <span className="font-mono font-bold text-[#FFC400]">
                    {Math.round((project.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={project.opacity ?? 1}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      opacity: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#FFC400]"
                />
              </div>
            )}

            {/* EFFETS VOCAUX (VOICE EFFECTS) */}
            {activeTool === 'voicefx' && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {VOICE_EFFECTS.map((vfx) => (
                  <button
                    key={vfx}
                    type="button"
                    onClick={() => onUpdateProject((prev) => ({...prev, voiceEffect: vfx}))}
                    className={`min-h-[46px] px-2 rounded-xl border text-xs font-semibold ${
                      (project.voiceEffect || 'none') === vfx
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/85'
                    }`}
                  >
                    {t.voiceEffectNames[vfx]}
                  </button>
                ))}
              </div>
            )}

            {/* FACILITER (EASE CURVE) */}
            {activeTool === 'ease' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {EASE_CURVES.map((curve) => (
                  <button
                    key={curve}
                    type="button"
                    onClick={() => onUpdateProject((prev) => ({...prev, easeCurve: curve}))}
                    className={`min-h-[46px] px-2 rounded-xl border text-xs font-semibold ${
                      (project.easeCurve || 'linear') === curve
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/85'
                    }`}
                  >
                    {t.easeCurves[curve]}
                  </button>
                ))}
              </div>
            )}

            {/* CROP */}
            {activeTool === 'crop' && (
              <div className="space-y-3.5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        transform: {
                          cropZoom: 1,
                          cropX: 0,
                          cropY: 0,
                          rotation: 0,
                          flipH: false,
                          flipV: false,
                        },
                      }))
                    }
                    className="px-3 py-1 rounded-lg bg-[#222222] border border-[#333333] text-xs text-[#FFC400]"
                  >
                    {t.resetTransformBtn}
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-xs text-white/85">
                    <span>{t.cropZoomLabel}</span>
                    <span className="font-mono">{project.transform.cropZoom.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.5}
                    step={0.1}
                    value={project.transform.cropZoom}
                    onChange={(e) =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        transform: {...prev.transform, cropZoom: Number(e.target.value)},
                      }))
                    }
                    className="w-full accent-[#FFC400]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[11px] text-white/75">{t.panXLabel}</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={project.transform.cropX}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          transform: {...prev.transform, cropX: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-white/75">{t.panYLabel}</span>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={project.transform.cropY}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          transform: {...prev.transform, cropY: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TEXTE */}
            {activeTool === 'text' && (
              <div className="space-y-3.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  {TEXT_FONTS.map((f, idx) => {
                    const lockedFont = !hasProAccess && idx >= 2;
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => {
                          if (lockedFont) {
                            onOpenRemoveAds();
                            return;
                          }
                          onUpdateProject((prev) => ({
                            ...prev,
                            textStyle: {...prev.textStyle, arabicFont: f},
                          }));
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs shrink-0 flex items-center gap-1 cursor-pointer ${
                          project.textStyle.arabicFont === f
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                        style={{fontFamily: f}}
                      >
                        <span>{f}</span>
                        {lockedFont && <ProBadge locked compact />}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {color: '#FFFFFF', label: t.colorWhite},
                      {color: '#C4B5FD', label: t.colorGold},
                      {color: '#F5F5F5', label: t.colorMint},
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.color}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          textStyle: {...prev.textStyle, color: c.color},
                        }))
                      }
                      className={`min-h-[40px] rounded-xl border text-xs font-medium flex items-center justify-center gap-2 ${
                        project.textStyle.color === c.color
                          ? 'bg-[#2E2A12] border-[#FFC400] text-white'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/25"
                        style={{backgroundColor: c.color}}
                      />
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-[11px] text-white/80">
                  <div>
                    <span>{t.arabicFontSize} ({project.textStyle.arabicSize}px)</span>
                    <input
                      type="range"
                      min={20}
                      max={46}
                      value={project.textStyle.arabicSize}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          textStyle: {...prev.textStyle, arabicSize: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <span>{t.verticalPlacement} ({project.textStyle.verticalPosition}%)</span>
                    <input
                      type="range"
                      min={25}
                      max={75}
                      value={project.textStyle.verticalPosition}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          textStyle: {
                            ...prev.textStyle,
                            verticalPosition: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <span>{t.outlineLabel} ({project.textStyle.outlineWidth}px)</span>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={0.5}
                      value={project.textStyle.outlineWidth}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          textStyle: {
                            ...prev.textStyle,
                            outlineWidth: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        textStyle: {
                          ...prev.textStyle,
                          showTranslation: !prev.textStyle.showTranslation,
                        },
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                      project.textStyle.showTranslation
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/75'
                    }`}
                  >
                    {t.subtitlesToggle}: {project.textStyle.showTranslation ? t.onLabel : t.offLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        textStyle: {...prev.textStyle, glow: !prev.textStyle.glow},
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                      project.textStyle.glow
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/75'
                    }`}
                  >
                    {t.goldGlowToggle}: {project.textStyle.glow ? t.onLabel : t.offLabel}
                  </button>
                  {project.mode === 'quran' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          textStyle: {
                            ...prev.textStyle,
                            showAyahNumber: !prev.textStyle.showAyahNumber,
                          },
                        }))
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                        project.textStyle.showAyahNumber
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/75'
                      }`}
                    >
                      {t.ayahSealToggle}: {project.textStyle.showAyahNumber ? t.onLabel : t.offLabel}
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  dir="auto"
                  value={project.customTextBanner || ''}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      customTextBanner: e.target.value,
                    }))
                  }
                  placeholder={t.customBannerPlaceholder}
                  className="w-full min-h-[40px] rounded-xl bg-[#222222] border border-[#333333] px-3 text-xs text-white placeholder-white/40"
                />

                {/* 3 AI POWER BUTTONS INSIDE TEXT DRAWER */}
                <div className="bg-[#222222] rounded-xl p-2.5 border border-[#FFC400]/30 space-y-2">
                  <input
                    type="text"
                    dir="auto"
                    value={aiTopicInput}
                    onChange={(e) => setAiTopicInput(e.target.value)}
                    placeholder={t.aiScriptTopicPlaceholder}
                    className="w-full min-h-[36px] rounded-lg bg-[#1B1B1B] border border-[#333333] px-2.5 text-xs text-white placeholder-white/40"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={aiActionBusy !== null}
                      onClick={handleAIWriteScriptInEditor}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#2E2A12] hover:bg-[#222222] border border-[#FFC400]/40 text-[11px] font-bold text-[#FFC400] flex items-center justify-center gap-1 disabled:opacity-50"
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
                      onClick={handleAITranslateVideoInEditor}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] text-[11px] font-bold text-white flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {aiActionBusy === 'translate' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Wand2 className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
                      )}
                      <span className="truncate">{t.aiTranslateVideoBtn}</span>
                    </button>
                    <button
                      type="button"
                      disabled={aiActionBusy !== null}
                      onClick={handleAIVoiceReadInEditor}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#1A1A1A] hover:bg-[#222222] border border-[#AAAAAA]/35 text-[11px] font-bold text-[#CCCCCC] flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {aiActionBusy === 'voice' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{t.aiVoiceReadBtn}</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleAddCustomTextLayer}
                  className="w-full min-h-[40px] rounded-xl bg-[#1A1A1A] border border-[#FFC400]/40 text-xs font-semibold text-[#FFC400] flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  {t.addExtraTextBtn}
                </button>

                {selectedTextLayer && (
                  <div className="bg-[#222222] rounded-xl p-3 border border-[#333333] space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="auto"
                        value={selectedTextLayer.text}
                        onChange={(e) =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            customTexts: prev.customTexts.map((l) =>
                              l.id === selectedTextLayer.id ? {...l, text: e.target.value} : l,
                            ),
                          }))
                        }
                        className="flex-1 min-h-[36px] rounded-lg bg-[#222222] border border-[#333333] px-2.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            customTexts: prev.customTexts.filter(
                              (l) => l.id !== selectedTextLayer.id,
                            ),
                          }))
                        }
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-red-950/60 text-red-200 flex items-center justify-center"
                        aria-label={t.removeBtn}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* FILTRE */}
            {activeTool === 'filter' && (
              <div className="space-y-3">
                {!hasProAccess && (
                  <button
                    type="button"
                    onClick={onWatchRewardedAd}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#2E2A12] border border-[#FFC400]/40 text-xs font-semibold text-[#FFC400] flex items-center justify-center gap-2"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{t.watchAdUnlockBtn}</span>
                  </button>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FILTERS.map((f) => {
                    const locked = Boolean(f.premium) && !hasProAccess;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (locked) {
                            onWatchRewardedAd();
                            return;
                          }
                          onUpdateProject((prev) => ({...prev, filterId: f.id}));
                        }}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1.5 ${
                          project.filterId === f.id
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        <span className="truncate">{t.filters[f.id]}</span>
                        {locked ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#2E2A12] text-[#FFC400] text-[9px] font-bold flex items-center gap-0.5 shrink-0">
                            <Lock className="w-2.5 h-2.5" />
                            {t.premiumLockLabel}
                          </span>
                        ) : (
                          project.filterId === f.id && <Check className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* EFFET (VIDEO EFFECTS & COLOR ADJUST) */}
            {activeTool === 'effects' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {VIDEO_EFFECTS.map((ef, idx) => {
                    const lockedEffect = !hasProAccess && idx >= 2;
                    return (
                      <button
                        key={ef}
                        type="button"
                        onClick={() => {
                          if (lockedEffect) {
                            onOpenRemoveAds();
                            return;
                          }
                          onUpdateProject((prev) => ({...prev, effectId: ef}));
                        }}
                        className={`min-h-[40px] px-1.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                          project.effectId === ef
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        <span className="truncate max-w-full">{t.effects[ef]}</span>
                        {lockedEffect && <ProBadge locked compact />}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 text-[11px] text-white/80 bg-[#222222] p-3 rounded-xl border border-[#333333]">
                  <div>
                    <div className="flex justify-between">
                      <span>{t.brightnessLabel}</span>
                      <span className="font-mono">{project.adjustments.brightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={project.adjustments.brightness}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          adjustments: {
                            ...prev.adjustments,
                            brightness: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>{t.contrastLabel}</span>
                      <span className="font-mono">{project.adjustments.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={150}
                      value={project.adjustments.contrast}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          adjustments: {
                            ...prev.adjustments,
                            contrast: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>{t.saturationLabel}</span>
                      <span className="font-mono">{project.adjustments.saturation}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={project.adjustments.saturation}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          adjustments: {
                            ...prev.adjustments,
                            saturation: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between">
                      <span>{t.warmthLabel}</span>
                      <span className="font-mono">{project.adjustments.warmth}</span>
                    </div>
                    <input
                      type="range"
                      min={-50}
                      max={50}
                      value={project.adjustments.warmth}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          adjustments: {
                            ...prev.adjustments,
                            warmth: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STICKER */}
            {activeTool === 'sticker' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STICKER_CATALOG.map((item, idx) => {
                    const active = project.stickers.some(
                      (s) => s.type === item.type && !s.emoji,
                    );
                    const lockedSticker = !hasProAccess && idx >= 3;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => {
                          if (lockedSticker) {
                            onOpenRemoveAds();
                            return;
                          }
                          handleToggleSticker(item.type);
                        }}
                        className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium text-start flex items-center justify-between gap-1 cursor-pointer ${
                          active
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        <span className="truncate">{t.stickers[item.type]}</span>
                        {lockedSticker ? (
                          <ProBadge locked compact />
                        ) : (
                          active && <Check className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                  {EMOJI_STICKERS.map((emoji, idx) => {
                    const lockedEmoji = !hasProAccess && idx >= 8;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          if (lockedEmoji) {
                            onOpenRemoveAds();
                            return;
                          }
                          handleAddEmojiSticker(emoji);
                        }}
                        className="relative min-h-[48px] rounded-xl bg-[#222222] hover:bg-[#2E2A12] border border-[#333333] text-xl flex items-center justify-center cursor-pointer"
                      >
                        <span>{emoji}</span>
                        {lockedEmoji && (
                          <Lock className="w-3 h-3 text-[#FFC400] absolute top-1 right-1" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedSticker && (
                  <div className="bg-[#222222] rounded-xl p-3 border border-[#333333] space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#FFC400]">
                        {selectedSticker.emoji || t.stickers[selectedSticker.type]}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            stickers: prev.stickers.filter((s) => s.id !== selectedSticker.id),
                          }))
                        }
                        className="text-xs text-red-300"
                      >
                        {t.removeBtn}
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] text-white/75">
                      <div>
                        <span>{t.xPosLabel}</span>
                        <input
                          type="range"
                          min={10}
                          max={90}
                          value={selectedSticker.x}
                          onChange={(e) =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              stickers: prev.stickers.map((s) =>
                                s.id === selectedSticker.id
                                  ? {...s, x: Number(e.target.value)}
                                  : s,
                              ),
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                      <div>
                        <span>{t.yPosLabel}</span>
                        <input
                          type="range"
                          min={8}
                          max={94}
                          value={selectedSticker.y}
                          onChange={(e) =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              stickers: prev.stickers.map((s) =>
                                s.id === selectedSticker.id
                                  ? {...s, y: Number(e.target.value)}
                                  : s,
                              ),
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                      <div>
                        <span>{t.scaleLabel}</span>
                        <input
                          type="range"
                          min={0.6}
                          max={2.2}
                          step={0.1}
                          value={selectedSticker.scale}
                          onChange={(e) =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              stickers: prev.stickers.map((s) =>
                                s.id === selectedSticker.id
                                  ? {...s, scale: Number(e.target.value)}
                                  : s,
                              ),
                            }))
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PIP */}
            {activeTool === 'pip' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => pipFileRef.current?.click()}
                    className={`min-h-[48px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      project.pip
                        ? 'bg-blue-600 hover:bg-blue-500 text-white'
                        : 'col-span-2 bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-white'
                    }`}
                  >
                    {project.pip ? <RefreshCw className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    {project.pip ? t.changeImageBtn : t.addImageBtn}
                  </button>
                  {project.pip && (
                    <button
                      type="button"
                      onClick={handleDeletePipImage}
                      className="min-h-[48px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      {t.deleteImageBtn}
                    </button>
                  )}
                </div>

                {project.pip && (
                  <div className="bg-[#222222] rounded-xl p-3 border border-[#333333] space-y-3">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) =>
                          prev.pip
                            ? {...prev, pip: {...prev.pip, rounded: !prev.pip.rounded}}
                            : prev,
                        )
                      }
                      className={`w-full min-h-[38px] rounded-xl border text-xs font-semibold ${
                        project.pip.rounded
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {t.pipCircleLabel}: {project.pip.rounded ? t.onLabel : t.offLabel}
                    </button>
                    <div className="grid grid-cols-2 gap-3 text-[11px] text-white/75">
                      <div>
                        <span>{t.logoSizeLabel}</span>
                        <input
                          type="range"
                          min={15}
                          max={60}
                          value={project.pip.size}
                          onChange={(e) =>
                            onUpdateProject((prev) =>
                              prev.pip
                                ? {...prev, pip: {...prev.pip, size: Number(e.target.value)}}
                                : prev,
                            )
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                      <div>
                        <span>{t.watermarkOpacityLabel}</span>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={project.pip.opacity}
                          onChange={(e) =>
                            onUpdateProject((prev) =>
                              prev.pip
                                ? {...prev, pip: {...prev.pip, opacity: Number(e.target.value)}}
                                : prev,
                            )
                          }
                          className="w-full accent-[#FFC400]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LOGO */}
            {activeTool === 'logo' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => logoFileRef.current?.click()}
                    className={`min-h-[46px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                      project.logo.dataUrl
                        ? 'bg-blue-600 hover:bg-blue-500 text-white'
                        : 'col-span-2 bg-[#222222] border border-dashed border-[#FFC400]/60 text-[#FFC400]'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    {project.logo.dataUrl ? t.changeLogoBtn : t.uploadLogoBtn}
                  </button>
                  {project.logo.dataUrl && (
                    <button
                      type="button"
                      onClick={handleDeleteLogoImage}
                      className="min-h-[46px] px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    >
                      <X className="w-4 h-4" />
                      {t.deleteLogoBtn}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      'top-left',
                      'top-right',
                      'bottom-left',
                      'bottom-right',
                      'center-bottom',
                    ] as LogoPosition[]
                  ).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          logo: {
                            ...prev.logo,
                            position: pos,
                            customX: undefined,
                            customY: undefined,
                          },
                        }))
                      }
                      className={`min-h-[38px] px-2 rounded-xl border text-xs font-medium ${
                        project.logo.position === pos
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {t.logoPositions[pos]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs text-white/80 bg-[#222222] p-3 rounded-xl border border-[#333333]">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>{t.logoSizeLabel}</span>
                      <span className="font-mono">{project.logo.size}px</span>
                    </div>
                    <input
                      type="range"
                      min={28}
                      max={150}
                      value={project.logo.size}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          logo: {...prev.logo, size: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span>{t.watermarkOpacityLabel}</span>
                      <span className="font-mono">{Math.round(project.logo.opacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={project.logo.opacity}
                      onChange={(e) =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          logo: {...prev.logo, opacity: Number(e.target.value)},
                        }))
                      }
                      className="w-full accent-[#FFC400]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* AUDIO placeholder inside standard sheet (handled by dedicated InShot Audio panel below) */}
            {false && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => audioFileRef.current?.click()}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#222222] hover:bg-[#1a1a1a] border border-dashed border-[#FFC400]/50 text-xs sm:text-sm font-semibold text-[#FFC400] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.addAudioFromDeviceBtn}</span>
                  </button>
                  <p className="text-[11px] text-white/60 text-center">
                    {t.fileResponsibilityNote}
                  </p>
                  {project.audioMix.musicTrackUrl && (
                    <div className="space-y-2 rounded-xl bg-[#1A1A1A]/70 border border-[#FFC400]/30 p-2.5 text-xs text-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-[#FFC400]">
                          {project.audioMix.musicTrackName || t.customAudioPrefix}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject((prev) => ({
                              ...prev,
                              audioMix: {
                                ...prev.audioMix,
                                musicTrackUrl: null,
                                musicTrackName: null,
                                musicDurationSec: undefined,
                                musicTrimStartSec: 0,
                                musicTrimEndSec: undefined,
                              },
                            }))
                          }
                          className="text-red-300 hover:text-red-200 p-1 shrink-0"
                          aria-label={t.removeBtn}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2" dir="ltr">
                        <input
                          type="text"
                          value={audioTrimStartInput}
                          onChange={(e) => setAudioTrimStartInput(e.target.value)}
                          className="w-20 min-h-[34px] rounded-lg bg-[#222222] border border-white/20 px-2 text-xs font-mono text-center text-white"
                          aria-label={t.startTimeLabel}
                        />
                        <span className="text-white/50">-</span>
                        <input
                          type="text"
                          value={audioTrimEndInput}
                          onChange={(e) => setAudioTrimEndInput(e.target.value)}
                          className="w-20 min-h-[34px] rounded-lg bg-[#222222] border border-white/20 px-2 text-xs font-mono text-center text-white"
                          aria-label={t.endTimeLabel}
                        />
                        <button
                          type="button"
                          onClick={handleCommitAudioTrim}
                          className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#FFC400] text-[#000000] font-bold text-xs flex items-center justify-center gap-1"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          <span>{t.trimAudioLabel}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleVoiceOver}
                    className={`flex-1 min-h-[42px] rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${
                      isRecordingVO
                        ? 'bg-red-700/80 border-red-400 text-white'
                        : 'bg-[#1A1A1A] border-[#FFC400]/40 text-[#FFC400]'
                    }`}
                  >
                    <Mic className="w-4 h-4" />
                    {isRecordingVO
                      ? t.stopVoiceOverBtn
                      : project.audioMix.voiceOverUrl
                        ? t.voiceOverSavedMsg
                        : t.voiceOverBtn}
                  </button>
                  {project.audioMix.voiceOverUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          audioMix: {
                            ...prev.audioMix,
                            voiceOverUrl: null,
                            voiceOverName: null,
                          },
                        }))
                      }
                      className="min-h-[42px] px-3 rounded-xl bg-red-950/60 border border-red-400/20 text-xs text-red-200"
                    >
                      {t.removeBtn}
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-white/75 mb-1.5">{t.sfxTitle}</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SFX_OPTIONS.map((sfx) => (
                      <button
                        key={sfx}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            audioMix: {...prev.audioMix, sfxId: sfx},
                          }))
                        }
                        className={`min-h-[36px] rounded-lg border text-[11px] font-medium ${
                          project.audioMix.sfxId === sfx
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        {t.sfxNames[sfx]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* REAL 3-BAND EQ (Bass / Mid / Treble via BiquadFilter) + Reverb (ConvolverNode) + Voice Enhance */}
                <div
                  ref={eqSectionRef}
                  className={`rounded-xl bg-[#1A1A1A]/75 border p-3 space-y-3 ${
                    activeAudioFocus === 'eq' || activeAudioFocus === 'reverb'
                      ? 'border-[#22C55E]/75 ring-1 ring-[#22C55E]/35'
                      : 'border-[#FFC400]/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#FFC400]">
                      {preferArabic ? 'معادل الصوت (EQ) والصدى' : 'EQ & Reverb Studio'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((prev) => ({
                          ...prev,
                          audioEq: {bass: 0, mid: 0, treble: 0},
                          reverbPreset: 'none',
                        }))
                      }
                      className="text-[10px] text-white/60 hover:text-white underline cursor-pointer"
                    >
                      {preferArabic ? 'إعادة ضبط' : 'Reset'}
                    </button>
                  </div>

                  {/* Bass / Mid / Treble Sliders */}
                  <div className="space-y-2">
                    {([
                      {key: 'bass', label: preferArabic ? 'بيس (Bass)' : 'Bass (180Hz)'},
                      {key: 'mid', label: preferArabic ? 'ميد (Mid)' : 'Mid (1kHz)'},
                      {key: 'treble', label: preferArabic ? 'تريبل (Treble)' : 'Treble (4.5kHz)'},
                    ] as const).map((band) => {
                      const val = (project.audioEq || DEFAULT_AUDIO_EQ)[band.key] ?? 0;
                      return (
                        <div key={band.key} className="space-y-0.5">
                          <div className="flex justify-between text-[11px] text-white/80">
                            <span>{band.label}</span>
                            <span className="font-mono text-[#FFC400]">
                              {val > 0 ? `+${val}` : val} dB
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-12}
                            max={12}
                            step={1}
                            value={val}
                            onChange={(e) => {
                              const num = Number(e.target.value);
                              onUpdateProject((prev) => ({
                                ...prev,
                                audioEq: {
                                  ...(prev.audioEq || DEFAULT_AUDIO_EQ),
                                  [band.key]: num,
                                },
                              }));
                            }}
                            className="w-full accent-[#FFC400]"
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Real ConvolverNode Reverb Presets */}
                  <div className="space-y-1.5">
                    <span className="block text-[11px] text-white/75">
                      {preferArabic ? 'الصدى (Reverb)' : 'Reverb'}
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {REVERB_PRESET_LIST.map((preset) => {
                        const active = (project.reverbPreset || 'none') === preset;
                        const labelMap: Record<ReverbPresetId, string> = preferArabic
                          ? {none: 'بدون', mosque: 'مسجد', studio: 'استوديو', warm: 'دافئ'}
                          : {none: 'None', mosque: 'Mosque', studio: 'Studio', warm: 'Warm'};
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              onUpdateProject((prev) => ({...prev, reverbPreset: preset}))
                            }
                            className={`min-h-[34px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              active
                                ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                                : 'bg-[#222222] border-[#333333] text-white/80'
                            }`}
                          >
                            {labelMap[preset]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Real Voice Enhance: DynamicsCompressor + Noise Gate + 1.15x Gain */}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        voiceEnhance: !prev.voiceEnhance,
                      }))
                    }
                    className={`w-full min-h-[38px] rounded-lg border text-xs font-semibold flex items-center justify-between px-3 cursor-pointer ${
                      project.voiceEnhance
                        ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                        : 'bg-[#222222] border-[#333333] text-white/80'
                    }`}
                  >
                    <span>
                      {preferArabic
                        ? 'تحسين الصوت (ضغط + تقليل ضوضاء + 1.15x)'
                        : 'Voice Enhance (Compressor + Noise Gate + 1.15x)'}
                    </span>
                    <span className="font-mono text-[10px]">
                      {project.voiceEnhance ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                {project.mode === 'quran' && (
                  <>
                    <input
                      type="text"
                      value={reciterSearch}
                      onChange={(e) => setReciterSearch(e.target.value)}
                      placeholder={t.switchReciterPlaceholder}
                      className="w-full min-h-[38px] rounded-xl bg-[#222222] border border-[#333333] px-3 text-xs text-white placeholder-white/40"
                    />

                    <div className="max-h-32 overflow-y-auto space-y-1.5">
                      {filteredReciters.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            lastLoadedAyahRef.current = null;
                            onUpdateProject((prev) => ({
                              ...prev,
                              reciterId: r.id,
                              customAudioUrl: null,
                              customAudioName: null,
                            }));
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-start text-xs border flex items-center justify-between ${
                            project.reciterId === r.id && !project.customAudioUrl
                              ? 'bg-[#2E2A12] border-[#FFC400] text-white'
                              : 'bg-[#222222] border-[#333333] text-white/80'
                          }`}
                        >
                          <span className="truncate">
                            {preferArabic ? r.nameArabic : r.name}
                          </span>
                          <span className="font-arabic text-sm text-[#FFC400] shrink-0">
                            {r.nameArabic}
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* EXPORT */}
            {activeTool === 'export' && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: '720p' as ExportResolution,
                        title: t.quality720Label,
                        desc: t.quality720Desc,
                        icon: <Zap className="w-4 h-4 text-[#FFC400] shrink-0" />,
                      },
                      {
                        id: '1080p' as ExportResolution,
                        title: t.quality1080Label,
                        desc: t.quality1080Desc,
                        icon: <Star className="w-4 h-4 text-[#FFC400] shrink-0" />,
                      },
                      {
                        id: '4K' as ExportResolution,
                        title: t.quality4kLabel,
                        desc: t.quality4kDesc,
                        icon: <Crown className="w-4 h-4 text-amber-300 shrink-0" />,
                      },
                    ]
                  ).map((q) => {
                    const locked1080 = q.id === '1080p' && !hasProAccess;
                    const locked4K = q.id === '4K' && !canUse4K;
                    const isLocked = locked1080 || locked4K;
                    const active = exportResolution === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          if (isLocked) {
                            onOpenRemoveAds();
                            return;
                          }
                          setExportResolution(q.id);
                        }}
                        className={`min-h-[58px] p-2.5 rounded-xl border text-start flex items-center gap-2.5 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400] shadow-md shadow-[#FFC400]/15'
                            : 'bg-[#222222] hover:bg-[#191919] border-[#333333] text-white/85'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            active ? 'bg-[#2E2A12]' : 'bg-white/5'
                          }`}
                        >
                          {isLocked ? <Lock className="w-4 h-4 text-[#FFC400]" /> : q.icon}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-extrabold truncate">{q.title}</span>
                            {isLocked ? (
                              <ProBadge locked compact />
                            ) : (
                              active && <Check className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
                            )}
                          </div>
                          <p className="text-[10px] text-white/70 leading-snug mt-0.5 line-clamp-2">
                            {isLocked ? '👑 ميزة PRO · افتح بـ 3 إعلانات أو اشتراك' : q.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {(!canUse4K || !hasProAccess) && (
                  <div className={`grid gap-2 ${!canUse4K && !hasProAccess ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {!canUse4K && (
                      <button
                        type="button"
                        onClick={() => (onWatchRewarded4K || onWatchRewardedAd)()}
                        className="min-h-[38px] px-2.5 rounded-xl bg-[#2E2A12] border border-[#FFC400]/40 text-[11px] font-semibold text-[#FFC400] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="truncate">{t.watch30sAdBtn}</span>
                      </button>
                    )}
                    {!hasProAccess && (
                      <button
                        type="button"
                        onClick={onOpenRemoveAds}
                        className="min-h-[38px] px-2.5 rounded-xl bg-[#222222] border border-[#333333] text-[11px] font-semibold text-white flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Crown className="w-3 h-3 text-[#FFC400] shrink-0" />
                        <span className="truncate">{t.removeAdsBtn}</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white/75 px-0.5">
                    <span>{t.exportFormatLabel}</span>
                    <span className="font-mono text-[#FFC400]">
                      {exportFormat === 'mp4' ? 'H.264 + AAC' : 'VP8 + Opus'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['mp4', 'webm'] as ExportFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setExportFormat(fmt)}
                        className={`min-h-[40px] rounded-xl border text-xs font-mono font-extrabold uppercase cursor-pointer ${
                          exportFormat === fmt
                            ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                            : 'bg-[#222222] border-[#333333] text-white/80'
                        }`}
                      >
                        {fmt === 'mp4' ? 'MP4 (H.264)' : 'WebM'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {([30, 60] as ExportFPS[]).map((fps) => (
                    <button
                      key={fps}
                      type="button"
                      onClick={() => setExportFps(fps)}
                      className={`min-h-[40px] rounded-xl border text-xs font-mono font-semibold cursor-pointer ${
                        exportFps === fps
                          ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                          : 'bg-[#222222] border-[#333333] text-white/80'
                      }`}
                    >
                      {fps} fps
                    </button>
                  ))}
                </div>

                <PlatformRatioSelector
                  appLanguage={appLanguage}
                  value={exportAspect}
                  selectedPlatformId={selectedPlatformId}
                  compact
                  onChange={(ratio, platformId) => {
                    setSelectedPlatformId(platformId);
                    setExportAspect(ratio);
                  }}
                />

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#222222] border border-[#333333] px-3 py-2 text-xs">
                  <span className="font-semibold text-[#FFC400] flex items-center gap-1.5 min-w-0">
                    {hasProAccess || watermarkRemovedThisExport ? (
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {hasProAccess
                        ? t.noWatermarkProBadge
                        : watermarkRemovedThisExport
                          ? 'تمت إزالة العلامة المائية لهذا التصدير فقط (720p)'
                          : 'سيتم التصدير بجودة 720p مع علامة Atlas Record المائية'}
                    </span>
                  </span>
                  {!hasProAccess && (
                    <button
                      type="button"
                      onClick={onOpenRemoveAds}
                      className="px-2 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      PRO
                    </button>
                  )}
                </div>

                {watermarkAdWarning && !hasProAccess && (
                  <div className="rounded-xl bg-red-950/55 border border-red-400/45 px-3 py-2 text-xs font-bold text-red-200 text-center">
                    {watermarkAdWarning}
                  </div>
                )}

                {exporting ? (
                  <div className="rounded-2xl bg-[#222222] border border-[#FFC400]/45 p-3.5 space-y-2.5 shadow-lg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white flex items-center gap-2 min-w-0">
                        <Loader2 className="w-4 h-4 animate-spin text-[#FFC400] shrink-0" />
                        <span className="truncate">{exportStageLabel || t.exportingWaitTitle}</span>
                      </span>
                      <span className="text-xs font-mono font-bold text-[#FFC400] shrink-0">
                        {exportProgress}%
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-[#000000] overflow-hidden border border-[#333333]">
                      <div
                        className="h-full bg-[#FFC400] transition-all duration-200"
                        style={{width: `${exportProgress}%`}}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#CCCCCC]">
                      <span className="flex items-center gap-1 font-semibold text-[#FFC400]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatRemainingExportTime(exportRemainingSec)}</span>
                      </span>
                      <span className="font-mono text-[#CCCCCC] uppercase">
                        {exportFormat} · {exportResolution} · {exportFps}fps
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleExportVideo}
                      className={`w-full min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                        hasProAccess || watermarkRemovedThisExport
                          ? 'bg-[#FFC400] hover:bg-[#EAB308] text-[#000000]'
                          : 'bg-[#222222] hover:bg-[#2E2A12] border border-[#333333] text-white'
                      }`}
                    >
                      <Film className="w-4 h-4" />
                      <span>
                        {hasProAccess
                          ? `${t.renderAndExportBtn} ${exportFormat.toUpperCase()} · ${exportResolution} · ${exportFps}fps`
                          : watermarkRemovedThisExport
                            ? `تصدير 720p بدون علامة مائية (مرة واحدة)`
                            : `تصدير 720p مع علامة Atlas Record المائية (مجاني)`}
                      </span>
                    </button>

                    {!hasProAccess && (
                      <>
                        {!watermarkRemovedThisExport && (
                          <button
                            type="button"
                            onClick={() => {
                              setWatermarkAdWarning(null);
                              setWatermarkAdOpen(true);
                            }}
                            className="w-full min-h-[46px] px-4 rounded-xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] hover:brightness-105 text-[#000000] font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FFC400]/20 cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-current shrink-0" />
                            <span>إزالة العلامة المائية - شاهد إعلاناً واحداً</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={onOpenRemoveAds}
                          className="w-full min-h-[42px] px-4 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#FFC400]/55 text-[#FFC400] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Crown className="w-4 h-4 shrink-0" />
                          <span>فتح PRO - شاهد 3 إعلانات لمدة ساعتين</span>
                        </button>
                      </>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="w-full min-h-[40px] rounded-xl bg-[#222222] border border-[#333333] text-xs font-medium text-white/80 flex items-center justify-center gap-2"
                >
                  <ImageIcon className="w-4 h-4 text-[#FFC400]" />
                  {t.saveFramePngBtn}
                </button>

                {exportDoneUrl && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a
                      href={exportDoneUrl}
                      download={`${project.title.replace(/\s+/g, '_')}_${exportResolution}_${exportFps}fps.${exportDoneFormat}`}
                      className="flex-1 text-center py-2.5 px-3 rounded-xl bg-[#2E2A12] border border-[#FFC400] text-sm font-bold text-[#FFC400]"
                    >
                      {exportDoneFormat === 'webm' ? t.downloadWebmBtn : t.downloadMp4Btn}
                    </a>
                    {onOpenReadyExportModal && (
                      <button
                        type="button"
                        onClick={onOpenReadyExportModal}
                        className="py-2.5 px-3 rounded-xl bg-[#2E2A12] border border-[#FFC400]/50 text-xs font-bold text-[#FFC400] cursor-pointer"
                      >
                        {t.readyVideoModalTitle}
                      </button>
                    )}
                  </div>
                )}

                {/* DIRECT SHARE: TikTok, YouTube, Instagram, WhatsApp */}
                <div className="rounded-xl bg-[#222222] border border-[#333333] p-3 space-y-2">
                  <p className="text-xs font-bold text-[#FFC400] flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{t.directShareTitle}</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['TikTok', 'YouTube', 'Instagram', 'WhatsApp'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => handleDirectShare(plat)}
                        className="min-h-[38px] px-2 rounded-lg bg-[#222222] hover:bg-[#2E2A12] border border-[#333333] text-xs font-bold text-white flex items-center justify-center gap-1.5"
                      >
                        <Share2 className="w-3 h-3 text-[#FFC400]" />
                        <span>{plat}</span>
                      </button>
                    ))}
                  </div>
                  {shareFeedback && (
                    <p className="text-[11px] text-[#CCCCCC] font-medium">{shareFeedback}</p>
                  )}
                </div>

                {exportError && (
                  <p className="text-xs text-red-300 bg-red-950/50 rounded-xl p-2.5 border border-red-400/20">
                    {exportError}
                  </p>
                )}
              </div>
            )}
            </div>
        </div>
      )}

      {/* DEDICATED INSHOT-STYLE AUDIO BOTTOM PANEL (Matches Image 1) */}
      {activeTool === 'audio' && (
        <div className="shrink-0 bg-[#1A1A1A] border-t border-[#333333] flex flex-col">
          {/* Top action bar: Checkmark ✓ on right */}
          <div className="flex items-center justify-between px-3.5 h-10 border-b border-white/5">
            <button
              type="button"
              onClick={() => setShowAudioAdvanced((v) => !v)}
              className="text-[11px] font-medium text-[#CCCCCC] hover:text-white px-2.5 py-1 rounded-lg bg-[#222222] cursor-pointer"
            >
              {showAudioAdvanced ? 'Masquer EQ & outils' : 'EQ · Reverb · Récitateurs'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAudioAdvanced(false);
                setActiveAudioFocus('none');
                setActiveTool('none');
              }}
              aria-label="Valider"
              className="w-9 h-9 flex items-center justify-center text-[#FFC400] active:opacity-70 cursor-pointer"
            >
              <Check className="w-5 h-5" strokeWidth={2.6} />
            </button>
          </div>

          {/* 4 equally spaced colored Audio action buttons */}
          <div className="grid grid-cols-4 gap-1 px-2 pt-3 pb-2.5">
            <button
              type="button"
              onClick={() => {
                setAudioLibTab('vedette');
                setAudioLibOpen(true);
              }}
              className="flex flex-col items-center justify-center gap-1.5 py-1 active:opacity-75 cursor-pointer"
            >
              <span className="relative flex items-center justify-center w-8 h-8 text-[#A855F7]">
                <Music className="w-[22px] h-[22px]" strokeWidth={1.9} />
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FFC400]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[#C084FC] leading-none">
                Musique
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAudioLibTab('effets');
                setAudioLibOpen(true);
              }}
              className="flex flex-col items-center justify-center gap-1.5 py-1 active:opacity-75 cursor-pointer"
            >
              <span className="relative flex items-center justify-center w-8 h-8 text-[#EC4899]">
                <Sparkles className="w-[22px] h-[22px]" strokeWidth={1.9} />
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FFC400]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[#F472B6] leading-none">
                Effets
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleVoiceOver}
              className="flex flex-col items-center justify-center gap-1.5 py-1 active:opacity-75 cursor-pointer"
            >
              <span
                className={`relative flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
                  isRecordingVO
                    ? 'bg-red-500/20 text-red-400 ring-2 ring-red-500/70'
                    : 'text-[#EF4444]'
                }`}
              >
                {isRecordingVO ? (
                  <Square className="w-3.5 h-3.5 fill-[#EF4444] text-[#EF4444]" />
                ) : (
                  <>
                    <Mic className="w-[22px] h-[22px]" strokeWidth={1.9} />
                    <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FFC400]">
                      <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                    </span>
                  </>
                )}
              </span>
              <span
                className={`text-[11px] font-medium leading-none ${
                  isRecordingVO ? 'text-red-400' : 'text-[#F87171]'
                }`}
              >
                {isRecordingVO ? 'Arrêter' : 'Enregistrer'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleAIVoiceReadInEditor}
              disabled={aiActionBusy === 'voice'}
              className="flex flex-col items-center justify-center gap-1.5 py-1 active:opacity-75 cursor-pointer disabled:opacity-75"
            >
              <span className="relative flex items-center justify-center w-8 h-8 text-[#F97316]">
                {aiActionBusy === 'voice' ? (
                  <Loader2 className="w-[20px] h-[20px] text-[#FFC400] animate-spin" />
                ) : (
                  <User className="w-[22px] h-[22px]" strokeWidth={1.9} />
                )}
                {aiActionBusy !== 'voice' && (
                  <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FFC400]">
                    <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="text-[11px] font-medium text-[#FB923C] leading-none">
                {aiActionBusy === 'voice' ? `${ttsProgress}%` : 'Parole IA'}
              </span>
            </button>
          </div>

          {/* LIVE RECORDING FEEDBACK: Blinking red dot + Timer + Live Waveform + Stop */}
          {isRecordingVO && (
            <div className="mx-3 mb-2 rounded-xl bg-[#221214] border border-red-500/45 px-3 py-2.5 space-y-2 shadow-[0_0_20px_rgba(239,68,68,0.16)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-85" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
                  </span>
                  <span className="text-xs font-semibold text-red-100 truncate">
                    Enregistrement en cours...
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-bold text-red-300 tabular-nums">
                    {formatRecTimer(recordingSec)}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleVoiceOver}
                    aria-label="Arrêter l'enregistrement"
                    className="h-7 px-2.5 rounded-full bg-red-500 hover:bg-red-600 active:scale-95 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Square className="w-2.5 h-2.5 fill-white" />
                    <span>Stop</span>
                  </button>
                </div>
              </div>
              <div className="h-8 w-full flex items-center justify-between gap-[3px] px-1">
                {waveformLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className="flex-1 rounded-full bg-gradient-to-t from-red-500 to-rose-300 transition-[height] duration-75"
                    style={{height: `${Math.max(14, Math.round(lvl * 100))}%`}}
                  />
                ))}
              </div>
            </div>
          )}

          {/* POST-RECORDING REVIEW BAR: Play Preview, Delete, Checkmark ✓ to add to timeline */}
          {!isRecordingVO && pendingRecording && (
            <div className="mx-3 mb-2 rounded-xl bg-[#222222] border border-[#333333] px-2.5 py-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePreviewRecording}
                aria-label={isPreviewingRecording ? 'Mettre en pause' : 'Écouter'}
                className="w-9 h-9 rounded-full bg-white text-[#000000] flex items-center justify-center shrink-0 active:scale-95 cursor-pointer"
              >
                {isPreviewingRecording ? (
                  <Pause className="w-4 h-4 fill-[#000000]" />
                ) : (
                  <Play className="w-4 h-4 fill-[#000000] ms-0.5" />
                )}
              </button>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-white truncate">
                    {pendingRecording.name}
                  </span>
                  <span className="font-mono text-[#CCCCCC] shrink-0">
                    {formatRecTimer(pendingRecording.durationSec)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#000000] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#FFC400] transition-[width] duration-100"
                    style={{width: `${Math.round(previewRecProgress * 100)}%`}}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleDiscardPendingRecording}
                aria-label="Supprimer l'enregistrement"
                className="w-9 h-9 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-300 flex items-center justify-center shrink-0 active:scale-95 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleConfirmPendingRecording}
                aria-label="Ajouter à la timeline"
                className="w-9 h-9 rounded-full bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] flex items-center justify-center shrink-0 active:scale-95 cursor-pointer"
              >
                <Check className="w-5 h-5" strokeWidth={2.6} />
              </button>
            </div>
          )}

          {/* RECORDING ERROR MESSAGE */}
          {!isRecordingVO && recordingError && (
            <div className="mx-3 mb-2 rounded-lg bg-red-950/60 border border-red-400/30 px-2.5 py-1.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-red-200">{recordingError}</span>
              <button
                type="button"
                onClick={() => setRecordingError(null)}
                className="text-red-200/80 hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* NON-BLOCKING PAROLE IA PROGRESS BAR (live %, ETA, Cancel) */}
          {aiActionBusy === 'voice' && (
            <div className="mx-3 mb-2 rounded-xl bg-[#222222] border border-[#FFC400]/40 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Loader2 className="w-3.5 h-3.5 text-[#FFC400] animate-spin shrink-0" />
                  <span className="text-[11px] font-semibold text-white truncate">
                    {ttsStatusText || 'Génération de la voix IA...'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] font-bold text-[#FFC400] tabular-nums">
                    {ttsProgress}%
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelAIVoice}
                    className="text-[10px] font-semibold text-white/80 hover:text-white px-2 py-0.5 rounded-full bg-white/10 cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#000000] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#FFC400] transition-[width] duration-200"
                  style={{width: `${ttsProgress}%`}}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#CCCCCC]">
                <span>Vous pouvez continuer à naviguer sur la timeline</span>
                {ttsEtaSec !== null && ttsEtaSec > 0 && (
                  <span className="font-mono shrink-0">~{ttsEtaSec} s restantes</span>
                )}
              </div>
            </div>
          )}

          {/* Expandable existing Atlas Record Audio Studio (Device upload, Trim, VO, SFX, 3-Band EQ, Reverb, Voice Enhance, Reciters) */}
          {showAudioAdvanced && (
            <div className="max-h-[26dvh] overflow-y-auto px-3.5 py-3 border-t border-[#333333] bg-[#1A1A1A] space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => audioFileRef.current?.click()}
                  className="flex-1 min-h-[38px] rounded-lg bg-[#222222] hover:bg-[#222222] text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t.addAudioFromDeviceBtn}</span>
                </button>
                {project.audioMix.voiceOverUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        audioMix: {
                          ...prev.audioMix,
                          voiceOverUrl: null,
                          voiceOverName: null,
                        },
                      }))
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-red-950/60 border border-red-400/25 text-xs text-red-200 cursor-pointer"
                  >
                    {t.removeBtn}
                  </button>
                )}
              </div>

              {/* Volume Slider for Audio Strip */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-white/80">
                  <span>Volume</span>
                  <span className="font-mono text-[#FFC400]">
                    {Math.round((project.audioMix.musicVolume ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={project.audioMix.musicVolume ?? 1}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onUpdateProject((prev) => ({
                      ...prev,
                      audioMix: {...prev.audioMix, musicVolume: val},
                    }));
                  }}
                  className="w-full accent-[#FFC400]"
                />
              </div>

              {project.audioMix.musicTrackUrl && (
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    type="text"
                    value={audioTrimStartInput}
                    onChange={(e) => setAudioTrimStartInput(e.target.value)}
                    className="w-16 h-8 rounded bg-[#222222] border border-[#333333] px-1.5 text-[11px] font-mono text-center text-white"
                    aria-label={t.startTimeLabel}
                  />
                  <span className="text-white/40">-</span>
                  <input
                    type="text"
                    value={audioTrimEndInput}
                    onChange={(e) => setAudioTrimEndInput(e.target.value)}
                    className="w-16 h-8 rounded bg-[#222222] border border-[#333333] px-1.5 text-[11px] font-mono text-center text-white"
                    aria-label={t.endTimeLabel}
                  />
                  <button
                    type="button"
                    onClick={handleCommitAudioTrim}
                    className="flex-1 h-8 rounded bg-[#FFC400] text-[#000000] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Scissors className="w-3 h-3" />
                    <span>{t.trimAudioLabel}</span>
                  </button>
                </div>
              )}

              {/* EQ & Reverb */}
              <div ref={eqSectionRef} className="space-y-2 pt-1 border-t border-[#333333]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-white">EQ & Reverb</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        audioEq: {bass: 0, mid: 0, treble: 0},
                        reverbPreset: 'none',
                      }))
                    }
                    className="text-[10px] text-white/60 underline cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
                {([
                  {key: 'bass', label: 'Bass'},
                  {key: 'mid', label: 'Mid'},
                  {key: 'treble', label: 'Treble'},
                ] as const).map((band) => {
                  const val = (project.audioEq || DEFAULT_AUDIO_EQ)[band.key] ?? 0;
                  return (
                    <div key={band.key} className="flex items-center gap-2 text-[11px]">
                      <span className="w-12 text-white/75">{band.label}</span>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={1}
                        value={val}
                        onChange={(e) => {
                          const num = Number(e.target.value);
                          onUpdateProject((prev) => ({
                            ...prev,
                            audioEq: {
                              ...(prev.audioEq || DEFAULT_AUDIO_EQ),
                              [band.key]: num,
                            },
                          }));
                        }}
                        className="flex-1 accent-[#FFC400]"
                      />
                      <span className="w-10 text-right font-mono text-white/70">
                        {val > 0 ? `+${val}` : val}dB
                      </span>
                    </div>
                  );
                })}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {REVERB_PRESET_LIST.map((preset) => {
                    const active = (project.reverbPreset || 'none') === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({...prev, reverbPreset: preset}))
                        }
                        className={`h-7 rounded text-[10px] font-medium capitalize cursor-pointer ${
                          active ? 'bg-white text-black' : 'bg-[#222222] text-white/80'
                        }`}
                      >
                        {preset === 'none' ? 'Aucun' : preset === 'mosque' ? 'Mosquée' : preset}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({...prev, voiceEnhance: !prev.voiceEnhance}))
                  }
                  className={`w-full h-8 rounded px-2.5 text-[11px] font-medium flex items-center justify-between cursor-pointer ${
                    project.voiceEnhance ? 'bg-white text-black' : 'bg-[#222222] text-white/85'
                  }`}
                >
                  <span>Voice Enhance (+1.15x)</span>
                  <span className="font-mono text-[10px]">{project.voiceEnhance ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {/* Quran Reciters */}
              {project.mode === 'quran' && (
                <div className="space-y-1.5 pt-1 border-t border-[#333333]">
                  <input
                    type="text"
                    value={reciterSearch}
                    onChange={(e) => setReciterSearch(e.target.value)}
                    placeholder={t.switchReciterPlaceholder}
                    className="w-full h-8 rounded bg-[#222222] px-2.5 text-xs text-white placeholder-white/40"
                  />
                  <div className="max-h-24 overflow-y-auto space-y-1">
                    {filteredReciters.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          lastLoadedAyahRef.current = null;
                          onUpdateProject((prev) => ({
                            ...prev,
                            reciterId: r.id,
                            customAudioUrl: null,
                            customAudioName: null,
                          }));
                        }}
                        className={`w-full px-2.5 py-1.5 rounded text-start text-[11px] flex items-center justify-between cursor-pointer ${
                          project.reciterId === r.id && !project.customAudioUrl
                            ? 'bg-white/15 text-white'
                            : 'bg-[#222222] text-white/75'
                        }`}
                      >
                        <span className="truncate">{preferArabic ? r.nameArabic : r.name}</span>
                        <span className="font-arabic text-xs text-white/80">{r.nameArabic}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Audio Timeline Strip with speaker icon & "100%" + emerald vertical playhead */}
          <div className="bg-[#1A1A1A] px-3 pt-2 pb-1">
            <div
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setCurrentTime(
                  Math.max(
                    effectiveStart,
                    Math.min(effectiveEnd, Number((ratio * Math.max(0.1, totalDuration)).toFixed(1))),
                  ),
                );
              }}
              className="relative h-11 rounded-lg bg-[#222222] border border-[#333333] flex items-center px-2.5 overflow-visible cursor-pointer select-none"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAudioAdvanced(true);
                }}
                className="flex items-center gap-1 text-white text-[11px] font-semibold z-10 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#FFC400]" strokeWidth={2.2} />
                <span>{Math.round((project.audioMix.musicVolume ?? 1) * 100)}%</span>
              </button>

              {(project.audioMix.musicTrackName || project.audioMix.voiceOverName) && (
                <span className="ms-2 text-[11px] font-medium text-[#CCCCCC] truncate max-w-[55%]">
                  {project.audioMix.musicTrackName || project.audioMix.voiceOverName}
                </span>
              )}

              {/* Thin emerald green vertical playhead line */}
              <div
                className="pointer-events-none absolute -top-2 -bottom-2 w-[2px] bg-[#FFC400] rounded-full shadow-[0_0_6px_rgba(255, 196, 0,0.85)] z-20"
                style={{
                  left: `${Math.max(0, Math.min(100, (currentTime / Math.max(0.1, totalDuration)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Timestamps: 00:00, 00:02, 00:04 + 0:00.0 / 0:05.0 */}
          <div className="bg-[#1A1A1A] px-3 pb-2 pt-1 space-y-0.5 pb-safe">
            <div className="flex items-center justify-between text-[9.5px] font-mono text-[#CCCCCC]">
              {rulerTicks.map((lbl, idx) => (
                <span key={`${lbl}-${idx}`}>{lbl}</span>
              ))}
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[#CCCCCC]">
              <span>{formatShortTenths(effectiveStart)}</span>
              <span>{formatShortTenths(effectiveEnd)}</span>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED OVERLAY PANEL (Sticker, Texte, Sous-Titres, Parole IA, Détail, Gribouiller) */}
      {isOverlayPanel && (
        <div className="shrink-0 bg-[#1A1A1A] border-t border-[#333333] flex flex-col">
          {/* Sub-drawer for Sous-Titres */}
          {overlaySubMode === 'subtitles' && (
            <div className="px-3.5 py-2.5 bg-[#1A1A1A] border-b border-[#333333] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#2DD4BF]">Sous-Titres (CC)</span>
                <button
                  type="button"
                  onClick={() => setOverlaySubMode('none')}
                  className="text-white/60 hover:text-white cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <textarea
                rows={2}
                value={project.customTextBanner || ''}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    customTextBanner: e.target.value,
                  }))
                }
                placeholder="Saisir le sous-titre affiché sur la vidéo..."
                className="w-full rounded-lg bg-[#222222] border border-[#333333] px-2.5 py-1.5 text-xs text-white placeholder-white/40 outline-none resize-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      textStyle: {
                        ...prev.textStyle,
                        showTranslation: !prev.textStyle.showTranslation,
                      },
                    }))
                  }
                  className={`flex-1 h-8 rounded-lg text-[11px] font-medium cursor-pointer ${
                    project.textStyle.showTranslation
                      ? 'bg-[#14B8A6] text-black'
                      : 'bg-[#222222] text-white/80'
                  }`}
                >
                  Traduction : {project.textStyle.showTranslation ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({...prev, customTextBanner: ''}))
                  }
                  className="h-8 px-3 rounded-lg bg-[#222222] text-xs text-white/75 cursor-pointer"
                >
                  Effacer
                </button>
              </div>
            </div>
          )}

          {/* Sub-drawer for Détail (Focus / Vignette / Sharpness / Contrast) */}
          {overlaySubMode === 'detail' && (
            <div className="px-3.5 py-2.5 bg-[#1A1A1A] border-b border-[#333333] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#FDBA74]">Détail & Focus</span>
                <button
                  type="button"
                  onClick={() => setOverlaySubMode('none')}
                  className="text-white/60 hover:text-white cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['none', 'vignette', 'circle', 'rounded'] as MaskShapeId[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateProject((prev) => ({...prev, maskId: m}))}
                    className={`h-7 rounded text-[10px] font-medium capitalize cursor-pointer ${
                      (project.maskId || 'none') === m
                        ? 'bg-[#FB923C] text-black'
                        : 'bg-[#222222] text-white/80'
                    }`}
                  >
                    {m === 'none' ? 'Aucun' : m}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="w-16 text-white/75">Netteté</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={project.adjustments.sharpness}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onUpdateProject((prev) => ({
                      ...prev,
                      adjustments: {...prev.adjustments, sharpness: v},
                    }));
                  }}
                  className="flex-1 accent-[#FB923C]"
                />
                <span className="w-8 text-right font-mono text-white/70">
                  {project.adjustments.sharpness}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="w-16 text-white/75">Contraste</span>
                <input
                  type="range"
                  min={50}
                  max={150}
                  value={project.adjustments.contrast}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    onUpdateProject((prev) => ({
                      ...prev,
                      adjustments: {...prev.adjustments, contrast: v},
                    }));
                  }}
                  className="flex-1 accent-[#FB923C]"
                />
                <span className="w-8 text-right font-mono text-white/70">
                  {project.adjustments.contrast}
                </span>
              </div>
            </div>
          )}

          {/* Sub-drawer for Gribouiller (Freehand Drawing on preview) */}
          {overlaySubMode === 'doodle' && (
            <div className="px-3.5 py-2.5 bg-[#1A1A1A] border-b border-[#333333] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F472B6]">
                  Gribouiller sur la vidéo
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUndoDoodle}
                    className="h-6 px-2 rounded bg-[#222222] text-[10px] text-white/85 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={handleClearDoodle}
                    className="h-6 px-2 rounded bg-[#222222] text-[10px] text-red-300 cursor-pointer"
                  >
                    Effacer
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverlaySubMode('none')}
                    className="h-6 px-2.5 rounded bg-[#EC4899] text-[10px] font-semibold text-white cursor-pointer"
                  >
                    OK
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {['#FFFFFF', '#FACC15', '#EF4444', '#22C55E', '#38BDF8', '#EC4899', '#000000'].map(
                  (col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setDoodleColor(col)}
                      aria-label={col}
                      className={`w-6 h-6 rounded-full cursor-pointer border ${
                        doodleColor === col ? 'border-white scale-110' : 'border-white/25'
                      }`}
                      style={{backgroundColor: col}}
                    />
                  ),
                )}
                <input
                  type="range"
                  min={2}
                  max={18}
                  value={doodleSize}
                  onChange={(e) => setDoodleSize(Number(e.target.value))}
                  className="flex-1 ms-1 accent-[#EC4899]"
                />
              </div>
            </div>
          )}

          {/* Horizontally scrollable colored toolbar strip in exact requested order */}
          <nav
            aria-label="Outils de superposition"
            data-no-swipe="true"
            className="bg-[#1A1A1A] px-1.5 py-2 flex flex-nowrap items-center gap-1 overflow-x-auto touch-pan-x scroll-smooth tools-strip-scroll"
          >
            {/* 1. Sticker - yellow smiley face */}
            <button
              type="button"
              onClick={() => {
                setActiveTool('sticker');
                setOverlaySubMode((cur) => (cur === 'sticker' ? 'none' : 'sticker'));
              }}
              className={`min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer ${
                overlaySubMode === 'sticker' ? 'bg-white/10' : ''
              }`}
            >
              <span className="relative flex items-center justify-center w-7 h-7 text-[#FACC15]">
                <Smile className="w-[21px] h-[21px]" strokeWidth={1.9} />
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FACC15]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[10px] font-medium text-[#FDE047] leading-none whitespace-nowrap">
                Sticker
              </span>
            </button>

            {/* 2. Texte - green T with yellow dot */}
            <button
              type="button"
              onClick={() => {
                setActiveTool('text');
                setOverlaySubMode((cur) => (cur === 'text' ? 'none' : 'text'));
              }}
              className={`min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer ${
                overlaySubMode === 'text' ? 'bg-white/10' : ''
              }`}
            >
              <span className="relative flex items-center justify-center w-7 h-7 text-[#22C55E]">
                <Type className="w-[21px] h-[21px]" strokeWidth={2.1} />
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#22C55E]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
                <span className="w-[5px] h-[5px] rounded-full bg-[#FACC15] absolute -top-0.5 left-0" />
              </span>
              <span className="text-[10px] font-medium text-[#4ADE80] leading-none whitespace-nowrap">
                Texte
              </span>
            </button>

            {/* 3. Sous-Titres - teal CC with yellow dot (Auto captions = PRO) */}
            <button
              type="button"
              onClick={() => {
                if (!hasProAccess) {
                  onOpenRemoveAds();
                  return;
                }
                setOverlaySubMode((cur) => (cur === 'subtitles' ? 'none' : 'subtitles'));
              }}
              className={`relative min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer ${
                overlaySubMode === 'subtitles' ? 'bg-white/10' : ''
              }`}
            >
              {!hasProAccess && (
                <ProBadge locked compact className="absolute top-0.5 left-0.5 z-10" />
              )}
              <span className="relative flex items-center justify-center w-7 h-7 text-[#14B8A6]">
                <Captions className="w-[21px] h-[21px]" strokeWidth={1.9} />
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#14B8A6]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
                <span className="w-[5px] h-[5px] rounded-full bg-[#FACC15] absolute -top-0.5 left-0" />
              </span>
              <span className="text-[10px] font-medium text-[#2DD4BF] leading-none whitespace-nowrap">
                Sous-Titres
              </span>
            </button>

            {/* 4. Parole IA - orange head icon */}
            <button
              type="button"
              onClick={handleAIVoiceReadInEditor}
              disabled={aiActionBusy === 'voice'}
              className="min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer disabled:opacity-60"
            >
              <span className="relative flex items-center justify-center w-7 h-7 text-[#F97316]">
                {aiActionBusy === 'voice' ? (
                  <Loader2 className="w-[19px] h-[19px] animate-spin" />
                ) : (
                  <User className="w-[21px] h-[21px]" strokeWidth={1.9} />
                )}
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#F97316]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[10px] font-medium text-[#FB923C] leading-none whitespace-nowrap">
                Parole IA
              </span>
            </button>

            {/* 5. Détail - light orange focus/frame icon */}
            <button
              type="button"
              onClick={() => setOverlaySubMode((cur) => (cur === 'detail' ? 'none' : 'detail'))}
              className={`min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer ${
                overlaySubMode === 'detail' ? 'bg-white/10' : ''
              }`}
            >
              <span className="relative flex items-center justify-center w-7 h-7 text-[#FB923C]">
                <Focus className="w-[21px] h-[21px]" strokeWidth={1.9} />
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#FB923C]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[10px] font-medium text-[#FDBA74] leading-none whitespace-nowrap">
                Détail
              </span>
            </button>

            {/* 6. Gribouiller - pink scribble icon */}
            <button
              type="button"
              onClick={() => setOverlaySubMode((cur) => (cur === 'doodle' ? 'none' : 'doodle'))}
              className={`min-w-[66px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-75 cursor-pointer ${
                overlaySubMode === 'doodle' ? 'bg-white/10' : ''
              }`}
            >
              <span className="relative flex items-center justify-center w-7 h-7 text-[#EC4899]">
                <IconScribble />
                <span className="absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#EC4899]">
                  <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                </span>
              </span>
              <span className="text-[10px] font-medium text-[#F472B6] leading-none whitespace-nowrap">
                Gribouiller
              </span>
            </button>

            {/* All remaining original Atlas Record tools stay right here in the same scrollable strip */}
            {editorToolbarTools
              .filter(
                (item) =>
                  ![
                    't-sticker',
                    't-text',
                    't-subtitles',
                    't-detail',
                    't-doodle',
                  ].includes(item.id),
              )
              .map((item) => (
                <button
                  key={`ov-${item.id}`}
                  type="button"
                  onClick={() => {
                    setOverlaySubMode('none');
                    item.onClick();
                  }}
                  className={`min-w-[60px] h-[56px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-70 transition-colors cursor-pointer ${
                    item.active ? 'bg-[#2E2A12] text-[#FFC400]' : 'text-white'
                  }`}
                >
                  <span className="relative flex items-center justify-center w-7 h-7">
                    {item.icon}
                    {item.dot && (
                      <span className="w-[5px] h-[5px] rounded-full bg-[#FACC15] absolute -top-0.5 -right-0.5" />
                    )}
                  </span>
                  <span
                    className={`text-[10px] leading-none font-normal whitespace-nowrap ${
                      item.active ? 'text-[#FFC400]' : 'text-[#CCCCCC]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}
          </nav>

          {/* Timeline area: video thumbnail strip on the right + thin emerald vertical playhead */}
          <div className="bg-[#1A1A1A] px-3 pt-2 pb-1">
            <div
              onPointerDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setCurrentTime(
                  Math.max(
                    effectiveStart,
                    Math.min(effectiveEnd, Number((ratio * Math.max(0.1, totalDuration)).toFixed(1))),
                  ),
                );
              }}
              className="relative h-12 rounded-lg bg-[#222222] flex items-center overflow-visible cursor-pointer select-none"
            >
              {/* Video thumbnail strip offset to the right side */}
              <div className="ms-[28%] flex-1 h-10 rounded overflow-hidden flex pointer-events-none">
                {timelineThumbs.slice(0, 6).map((src, idx) => (
                  <div
                    key={idx}
                    className="flex-1 h-full border-r border-black/30 last:border-r-0 overflow-hidden bg-[#000000]"
                  >
                    <img
                      src={src}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-cover object-top"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ))}
              </div>

              {/* Thin emerald green vertical playhead line */}
              <div
                className="pointer-events-none absolute -top-1.5 -bottom-1.5 w-[2px] bg-[#FFC400] rounded-full shadow-[0_0_6px_rgba(255, 196, 0,0.85)] z-20"
                style={{
                  left: `${28 + Math.max(0, Math.min(1, currentTime / Math.max(0.1, totalDuration))) * 72}%`,
                }}
              />
            </div>
          </div>

          {/* Timestamps: 00:00, 00:02, 00:04 + 0:00.0 left / 0:05.0 right */}
          <div className="bg-[#1A1A1A] px-3 pb-2 pt-1 space-y-0.5 pb-safe">
            <div className="flex items-center justify-between text-[9.5px] font-mono text-[#CCCCCC]">
              {rulerTicks.map((lbl, idx) => (
                <span key={`${lbl}-${idx}`}>{lbl}</span>
              ))}
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono text-[#CCCCCC]">
              <span>{formatShortTenths(effectiveStart)}</span>
              <span>{formatShortTenths(effectiveEnd)}</span>
            </div>
          </div>
        </div>
      )}

      {/* 5. MAIN TOOLS TOOLBAR + 6. TIMELINE ROW + 7. TIME RULER + 8. ANDROID NAV BAR */}
      {activeTool !== 'audio' && !isOverlayPanel && (
      <div className="shrink-0 bg-[#1A1A1A] flex flex-col">
        {/* 5. Horizontally scrollable single-row toolbar with ALL tools */}
        <nav
          aria-label="Outils de montage"
          data-no-swipe="true"
          className="bg-[#1A1A1A] border-t border-white/5 h-[62px] flex flex-nowrap items-center gap-0.5 px-1.5 overflow-x-auto touch-pan-x scroll-smooth tools-strip-scroll"
        >
          {editorToolbarTools.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`min-w-[62px] h-[54px] px-1 flex flex-col items-center justify-center gap-1 shrink-0 rounded-lg active:opacity-70 transition-colors cursor-pointer ${
                item.active ? 'bg-[#2E2A12] text-[#FFC400]' : 'text-white'
              }`}
            >
              <span
                className={`relative flex items-center justify-center w-7 h-6 ${
                  item.iconColorClass || ''
                }`}
              >
                {item.icon}
                {item.plusBadge && (
                  <span
                    className={`absolute -top-0.5 -right-1 w-3.5 h-3.5 rounded-full bg-[#1A1A1A] flex items-center justify-center ${
                      item.iconColorClass || 'text-[#FFC400]'
                    }`}
                  >
                    <Plus className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                )}
                {item.dot && (
                  <span
                    className={`w-[5px] h-[5px] rounded-full bg-[#FACC15] absolute -top-0.5 ${
                      item.plusBadge ? 'left-0' : '-right-0.5'
                    }`}
                  />
                )}
              </span>
              <span
                className={`text-[10px] leading-none whitespace-nowrap ${
                  item.active
                    ? 'text-[#FFC400] font-medium'
                    : item.labelColorClass
                      ? `${item.labelColorClass} font-medium`
                      : 'text-[#CCCCCC] font-normal'
                }`}
              >
                {item.label}
              </span>
            </button>
          ))}
        </nav>

        {/* 6. TIMELINE ROW: rounded-square emerald green + button | Muet button | video clip thumbnails with white trim handles & emerald vertical playhead */}
        <div className="bg-[#1A1A1A] px-2.5 pt-2.5 pb-1.5 flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              multiClipFileRef.current?.click();
            }}
            aria-label="Ajouter un clip"
            className="w-[44px] h-[44px] rounded-xl bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] flex items-center justify-center shrink-0 active:scale-95 cursor-pointer"
          >
            <Plus className="w-6 h-6" strokeWidth={2.5} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpdateProject((prev) => ({...prev, muted: !prev.muted}));
            }}
            aria-label="Muet"
            className={`w-[38px] h-[44px] flex flex-col items-center justify-center gap-0.5 shrink-0 active:opacity-70 cursor-pointer ${
              project.muted ? 'text-[#FFC400]' : 'text-[#CCCCCC]'
            }`}
          >
            {project.muted ? (
              <VolumeX className="w-[17px] h-[17px]" strokeWidth={1.8} />
            ) : (
              <Volume2 className="w-[17px] h-[17px]" strokeWidth={1.8} />
            )}
            <span className="text-[9px] leading-none font-normal">Muet</span>
          </button>

          {(() => {
            const safeDur = Math.max(0.1, totalDuration);
            const startPct = Math.max(0, Math.min(88, (effectiveStart / safeDur) * 100));
            const endPct = Math.max(startPct + 8, Math.min(100, (effectiveEnd / safeDur) * 100));
            const playheadPct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

            return (
              <div
                ref={cutBarRef}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsClipSelected(true);
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setIsClipSelected(true);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const nextT = Math.max(
                    effectiveStart,
                    Math.min(effectiveEnd, Number((ratio * safeDur).toFixed(1))),
                  );
                  setCurrentTime(nextT);
                  setDraggingHandle('playhead');
                }}
                className="relative flex-1 h-[44px] bg-[#222222] rounded-lg overflow-visible select-none touch-none cursor-pointer"
              >
                {/* Video Clip Thumbnails */}
                <div className="absolute inset-0 rounded-lg overflow-hidden flex pointer-events-none">
                  {timelineThumbs.slice(0, 7).map((src, idx) => (
                    <div
                      key={idx}
                      className="flex-1 h-full border-r border-black/30 last:border-r-0 overflow-hidden bg-[#000000]"
                    >
                      <img
                        src={src}
                        alt=""
                        draggable={false}
                        className="w-full h-full object-cover object-top"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ))}
                </div>

                {/* Dimmed trimmed outside areas */}
                <div
                  className="absolute inset-y-0 left-0 bg-black/60 rounded-l-lg pointer-events-none"
                  style={{width: `${startPct}%`}}
                />
                <div
                  className="absolute inset-y-0 right-0 bg-black/60 rounded-r-lg pointer-events-none"
                  style={{width: `${100 - endPct}%`}}
                />

                {/* Active white border */}
                <div
                  className="absolute inset-y-0 border-y-2 border-white pointer-events-none"
                  style={{
                    left: `${startPct}%`,
                    width: `${endPct - startPct}%`,
                  }}
                />

                {/* Left white trim handle */}
                <button
                  type="button"
                  aria-label="Début du clip"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setIsClipSelected(true);
                    setDraggingHandle('start');
                  }}
                  style={{left: `calc(${startPct}% - 1px)`}}
                  className="absolute top-0 bottom-0 w-3 rounded-l-lg bg-white text-black flex items-center justify-center z-20 cursor-ew-resize touch-none"
                >
                  <span className="w-[1.5px] h-4 rounded-full bg-black/70" />
                </button>

                {/* Right white trim handle */}
                <button
                  type="button"
                  aria-label="Fin du clip"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setIsClipSelected(true);
                    setDraggingHandle('end');
                  }}
                  style={{left: `calc(${endPct}% - 11px)`}}
                  className="absolute top-0 bottom-0 w-3 rounded-r-lg bg-white text-black flex items-center justify-center z-20 cursor-ew-resize touch-none"
                >
                  <span className="w-[1.5px] h-4 rounded-full bg-black/70" />
                </button>

                {/* Thin emerald green vertical playhead line */}
                <div
                  className="pointer-events-none absolute -top-1.5 -bottom-1.5 w-[2px] bg-[#FFC400] rounded-full z-30 shadow-[0_0_6px_rgba(255, 196, 0,0.85)]"
                  style={{left: `calc(${Math.max(startPct, playheadPct)}% - 1px)`}}
                />
              </div>
            );
          })()}
        </div>

        {/* 7. TIME RULER BELOW TIMELINE: 00:00, 00:02, 00:04 + 0:00.0 left / 0:05.0 right */}
        <div className="bg-[#1A1A1A] px-2.5 pb-1.5 pt-0.5 space-y-0.5">
          <div className="flex items-center justify-between text-[9.5px] font-mono text-[#CCCCCC] ps-[92px] pe-1">
            {rulerTicks.map((lbl, idx) => (
              <span key={`${lbl}-${idx}`}>{lbl}</span>
            ))}
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-[#CCCCCC] px-0.5">
            <span>{formatShortTenths(effectiveStart)}</span>
            <span>{formatShortTenths(effectiveEnd)}</span>
          </div>
        </div>

        {/* 8. BOTTOM ANDROID NAVIGATION BAR: Square, Circle, Triangle */}
        <div className="bg-[#000000] pb-safe h-11 flex items-center justify-around px-12 text-[#CCCCCC]">
          <button
            type="button"
            onClick={() => setActiveTool('none')}
            aria-label="Récents"
            className="w-10 h-10 flex items-center justify-center active:opacity-60 cursor-pointer"
          >
            <Square className="w-[14px] h-[14px] rounded-[2px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool('none')}
            aria-label="Accueil"
            className="w-10 h-10 flex items-center justify-center active:opacity-60 cursor-pointer"
          >
            <Circle className="w-[15px] h-[15px]" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onBackHome();
            }}
            aria-label="Retour"
            className="w-10 h-10 flex items-center justify-center active:opacity-60 cursor-pointer"
          >
            <IconNavTriangle />
          </button>
        </div>
      </div>
      )}

      {/* FULL-SCREEN AUDIO LIBRARY MODAL (Vedette, Ma Musique, Effets) */}
      <AudioLibraryModal
        open={audioLibOpen}
        initialTab={audioLibTab}
        activeSfxId={project.audioMix.sfxId}
        activeMusicName={project.audioMix.musicTrackName ?? null}
        localFiles={localAudioLibrary}
        onClose={() => setAudioLibOpen(false)}
        onSelectMusicTrack={({name, url, durationSec}) =>
          applyMusicTrack(name, url, durationSec)
        }
        onSelectSfx={(sfxId, name) => {
          onUpdateProject((prev) => ({
            ...prev,
            audioMix: {...prev.audioMix, sfxId},
          }));
          setCutFeedback(name);
        }}
        onOpenDevicePicker={() => audioFileRef.current?.click()}
        onExtractFromVideo={handleExtractAudioFromVideo}
        hasProAccess={hasProAccess}
        onOpenProModal={onOpenRemoveAds}
      />

      <WatermarkAdModal
        open={watermarkAdOpen}
        appLanguage={appLanguage}
        isOnline={isOnline}
        isConnectionLimited={isConnectionLimited}
        onRecheckConnection={onRecheckConnection}
        onClose={() => setWatermarkAdOpen(false)}
        onUnlocked={() => {
          setWatermarkAdWarning(null);
          setWatermarkRemovedThisExport(true);
          if (!hasProAccess) {
            setExportResolution('720p');
          }
          setCutFeedback('تمت إزالة العلامة المائية لهذا التصدير فقط (720p)');
        }}
        onIncomplete={() => {
          setWatermarkRemovedThisExport(false);
          setWatermarkAdWarning('أكمل مشاهدة الإعلان لإزالة العلامة المائية');
        }}
      />



      {/* Export Progress Overlay is managed globally in App.tsx so it stays alive in the background across all screens */}

      {/* HELP MODAL (Opens as Bottom Sheet on Mobile) */}
      {showHelpModal && (
        <div
          onClick={() => setShowHelpModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#222222] border border-[#FFC400]/40 p-5 pb-safe space-y-4 shadow-2xl"
          >
            <div className="sm:hidden w-12 h-1.5 rounded-full bg-white/30 mx-auto" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FFC400]">{t.helpGuideTitle}</h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="min-w-[48px] min-h-[48px] rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-white/85 leading-relaxed">{t.helpGuideBody}</p>
            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-white text-base font-extrabold cursor-pointer"
            >
              {t.okBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
