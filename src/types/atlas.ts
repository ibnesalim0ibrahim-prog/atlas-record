export type LanguageCode =
  | 'en'
  | 'ar'
  | 'fr'
  | 'es'
  | 'tr'
  | 'ur'
  | 'id'
  | 'de'
  | 'it'
  | 'pt';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  flag: string;
  rtl: boolean;
  quranEdition: string;
}

export interface SurahInfo {
  number: number;
  nameArabic: string;
  nameTranslit: string;
  nameEnglish: string;
  ayahCount: number;
  revelationType: 'Meccan' | 'Medinan';
}

export interface AyahItem {
  numberInSurah: number;
  arabic: string;
  translation: string;
  durationSec: number;
}

export interface Reciter {
  id: string;
  name: string;
  nameArabic: string;
  country: string;
  style: 'Murattal' | 'Mujawwad' | 'Hadr' | 'Warsh';
  everyAyahFolder: string;
  quranComId?: number;
  surahAudioBase?: string;
  featured?: boolean;
}

export type BackgroundCategory =
  | 'nature'
  | 'sky'
  | 'islamic'
  | 'city'
  | 'calm'
  | 'stories';

export type BackgroundMotif =
  | 'sea'
  | 'beach'
  | 'mountains'
  | 'forest'
  | 'waterfall'
  | 'desert'
  | 'sunset'
  | 'sunrise'
  | 'stars'
  | 'moon'
  | 'clouds'
  | 'rain'
  | 'lightning'
  | 'snow'
  | 'mosque'
  | 'kaaba'
  | 'quran-mushaf'
  | 'tasbih'
  | 'lantern'
  | 'calligraphy'
  | 'city-night'
  | 'old-street'
  | 'city-lights'
  | 'palace'
  | 'luxury-gold'
  | 'luxury-emerald'
  | 'luxury-noir'
  | 'luxury-pearl'
  | 'ship'
  | 'tent'
  | 'well'
  | 'ancient-palace'
  | 'travel-road';

export type BackgroundId = string;

export interface BackgroundAsset {
  id: BackgroundId;
  name: string;
  nameAr: string;
  nameFr?: string;
  nameEs?: string;
  category: BackgroundCategory;
  motif: BackgroundMotif;
  palette: [string, string, string, string, string]; // [top, mid, bottom, accent, silhouette]
  variant?: number;
  keywords: string[];
  imageUrl?: string;
  procedural?: BackgroundMotif;
  gradientFallback: string;
  accentColor: string;
}

export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type ExportResolution = '720p' | '1080p' | '4K';
export type ExportFPS = 30 | 60;
export type ExportFormat = 'mp4' | 'webm';

export type CanvasBgMode = 'photo' | 'blur' | 'color';

export type FilterId =
  | 'natural'
  | 'warm-gold'
  | 'emerald-medina'
  | 'night-tahajjud'
  | 'desert-dawn'
  | 'soft-rain'
  | 'bw-classic'
  | 'vintage-film'
  | 'crisp-daylight';

export type EffectId = 'none' | 'glitch' | 'blur' | 'zoom' | 'vhs' | 'neon';

export type TransitionId = 'none' | 'fade' | 'slide' | 'zoom' | 'glitch' | '3d';
export type MaskShapeId = 'none' | 'circle' | 'rounded' | 'arch' | 'vignette' | 'split';
export type VoiceEffectId = 'none' | 'mosque' | 'warm' | 'deep' | 'radio';
export type ReverbPresetId = 'none' | 'mosque' | 'studio' | 'warm';
export type EaseCurveId = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';
export type CutoutModeId =
  | 'none'
  | 'transparent'
  | 'blur'
  | 'color'
  | 'portrait-glow'
  | 'islamic-frame';

export interface AudioEqConfig {
  bass: number; // -12..+12 dB
  mid: number; // -12..+12 dB
  treble: number; // -12..+12 dB
}

export interface VideoAdjustments {
  brightness: number; // 50..150
  contrast: number; // 50..150
  saturation: number; // 0..200
  warmth: number; // -50..50
  shadows: number; // 0..100
  sharpness: number; // 0..100
}

export interface VideoTransform {
  cropZoom: number; // 1..2.5
  cropX: number; // -50..50
  cropY: number; // -50..50
  rotation: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
}

export type ProjectMode = 'quran' | 'general';
export type AIVideoType = 'quran' | 'motivation' | 'ad' | 'general';
export type GeneralVideoCategory =
  | 'vlogs'
  | 'tiktok'
  | 'reels'
  | 'youtube'
  | 'birthday'
  | 'travel'
  | 'business';

export interface FilterPreset {
  id: FilterId;
  name: string;
  cssFilter: string;
  overlayTint: string;
  vignette: number;
  premium?: boolean;
}

export type StickerType =
  | 'bismillah'
  | 'gold-frame'
  | 'crescent'
  | 'surah-badge'
  | 'mosque-arch'
  | 'lantern'
  | 'reciter-tag'
  | 'atlas-seal';

export interface ActiveSticker {
  id: string;
  type: StickerType;
  label: string;
  emoji?: string;
  x: number; // 0..100 percentage
  y: number; // 0..100 percentage
  scale: number;
  opacity: number;
}

export interface PipOverlay {
  id?: string;
  dataUrl: string;
  x: number;
  y: number;
  size: number; // 15..60 % of width
  opacity: number;
  rounded: boolean;
}

export type TextFontId =
  | 'Amiri'
  | 'Scheherazade New'
  | 'Cairo'
  | 'Plus Jakarta Sans'
  | 'Playfair Display';

export type TextAnimationId =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'zoom'
  | 'float';

export interface CustomTextLayer {
  id: string;
  text: string;
  font: TextFontId;
  color: string;
  outlineColor: string;
  outlineWidth: number;
  shadow: boolean;
  size: number;
  x: number;
  y: number;
  animation: TextAnimationId;
}

export type LogoPosition =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center-bottom';

export interface LogoWatermark {
  dataUrl: string | null;
  fileName?: string;
  position: LogoPosition;
  customX?: number; // 0..100 % free drag X
  customY?: number; // 0..100 % free drag Y
  size: number; // 24..160 px relative
  opacity: number; // 0.1..1.0
}

export interface TextStyleConfig {
  arabicFont: TextFontId;
  arabicSize: number;
  translationSize: number;
  color: string;
  outlineColor: string;
  outlineWidth: number;
  glow: boolean;
  showTranslation: boolean;
  showAyahNumber: boolean;
  verticalPosition: number; // 20..80 %
  animation: TextAnimationId;
}

export type TemplateId =
  | 'morning'
  | 'night'
  | 'ramadan'
  | 'eid'
  | 'wedding'
  | 'birthday'
  | 'motivation'
  | 'business';

export interface VideoTemplate {
  id: TemplateId;
  name: string;
  subtitle: string;
  backgroundId: BackgroundId;
  filterId: FilterId;
  textColor: '#FFFFFF' | '#C4B5FD' | '#F5F5F5';
  stickers: StickerType[];
  recommendedSurah: number;
  recommendedReciterId: string;
  mode?: ProjectMode;
  defaultHeadline?: string;
  isPro?: boolean;
}

export interface TimelineSegment {
  id: string;
  ayahNumber: number;
  arabic: string;
  translation: string;
  startSec: number;
  endSec: number;
  speed?: number; // 0.2..100
  reversed?: boolean;
  frozen?: boolean;
  transition?: TransitionId;
}

export type SoundEffectId = 'none' | 'rain' | 'wind' | 'chime' | 'birds' | 'night';

export interface AudioMixConfig {
  reciterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxId: SoundEffectId;
  sfxVolume: number; // 0..1
  fadeIn: boolean;
  fadeOut: boolean;
  musicTrackName?: string | null;
  musicTrackUrl?: string | null;
  musicDurationSec?: number;
  musicTrimStartSec?: number;
  musicTrimEndSec?: number;
  voiceOverUrl?: string | null;
  voiceOverName?: string | null;
}

export type ClipKind = 'video' | 'photo';

export interface MediaClip {
  id: string;
  kind: ClipKind;
  name: string;
  url: string;
  thumbnailUrl?: string | null;
  naturalDurationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  volume: number; // 0..1
  speed: number; // 0.25..4
  reversed?: boolean;
  transitionIn: TransitionId; // transition entering this clip from previous clip
}

export interface VideoProject {
  id: string;
  mode: ProjectMode;
  generalCategory?: GeneralVideoCategory;
  title: string;
  updatedAt: number;
  surahNumber: number;
  startAyah: number;
  endAyah: number;
  reciterId: string;
  backgroundId: BackgroundId;
  backgroundHidden?: boolean;
  canvasBgMode: CanvasBgMode;
  canvasBgColor: string;
  customBackgroundUrl?: string | null;
  customBackgroundKind?: 'image' | 'video' | null;
  clips?: MediaClip[];
  customAudioUrl?: string | null;
  customAudioName?: string | null;
  aspectRatio: AspectRatio;
  filterId: FilterId;
  effectId: EffectId;
  adjustments: VideoAdjustments;
  transform: VideoTransform;
  textStyle: TextStyleConfig;
  customTexts: CustomTextLayer[];
  stickers: ActiveSticker[];
  pip: PipOverlay | null;
  extraPhotos?: PipOverlay[];
  logo: LogoWatermark;
  segments: TimelineSegment[];
  trimStartSec: number;
  trimEndSec: number;
  playbackSpeed: number; // 0.2..100
  reversed: boolean;
  opacity?: number; // 0.1..1
  maskId?: MaskShapeId;
  enhance?: boolean;
  stabilize?: boolean;
  cutoutMode?: CutoutModeId;
  cutoutBgColor?: string;
  easeCurve?: EaseCurveId;
  muted?: boolean;
  voiceEnhance?: boolean;
  voiceEffect?: VoiceEffectId;
  audioEq?: AudioEqConfig;
  reverbPreset?: ReverbPresetId;
  audioVolume: number;
  audioMix: AudioMixConfig;
  customTextBanner?: string;
}

export type AppScreen = 'home' | 'editor' | 'library' | 'my-work' | 'ai-create';
export type LibraryTab = 'reciters' | 'backgrounds' | 'favorites' | 'templates';

export interface SavedProjectSummary {
  id: string;
  title: string;
  mode: ProjectMode;
  updatedAt: number;
  durationSec: number;
  clipCount: number;
  backgroundId: BackgroundId;
  thumbnailDataUrl: string | null;
  sizeBytes: number;
  aspectRatio: AspectRatio;
}

export interface ExportedVideoRecord {
  id: string;
  projectId: string;
  title: string;
  format: ExportFormat;
  resolution: ExportResolution;
  fps: ExportFPS;
  durationSec: number;
  sizeBytes: number;
  hasAudio: boolean;
  createdAt: number;
  thumbnailDataUrl: string | null;
  mediaId: string | null;
  videoUrl?: string | null;
}

export interface StorageUsageInfo {
  usedBytes: number;
  quotaBytes: number;
  usedMB: number;
  quotaMB: number;
  percent: number;
}

export interface FavoritesState {
  surahs: number[];
  reciters: string[];
  backgrounds: BackgroundId[];
}
