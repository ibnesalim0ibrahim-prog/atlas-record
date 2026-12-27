import type {
  FavoritesState,
  LanguageCode,
  LogoWatermark,
  VideoProject,
} from '../types/atlas';

const DRAFTS_KEY = 'atlas_record_drafts_v1';
const ACTIVE_PROJECT_KEY = 'atlas_record_active_v1';
const PREFS_KEY = 'atlas_record_prefs_v1';
const FAVORITES_KEY = 'atlas_record_favorites_v1';
const SAVED_LOGO_KEY = 'atlas_record_logo_v1';
const MONETIZATION_KEY = 'atlas_record_monetization_v1';
const AI_DAILY_KEY = 'atlas_record_ai_daily_v1';

export const PRO_2H_MS = 2 * 60 * 60 * 1000;
export const PRO_WARNING_MS = 5 * 60 * 1000;
export const AI_FREE_DAILY_LIMIT = 3;

export type BillingEntitlementSource = 'none' | 'google_play' | 'twa_digital_goods';

export interface MonetizationState {
  isAdFree: boolean;
  unlockedProRewards: boolean;
  unlocked4KFree: boolean;
  proSingleVideoActive: boolean;
  proSingleVideoExported: boolean;
  proExpiresAt?: number | null;
  subscriptionPlan?: 'monthly' | 'yearly' | null;
  adsWatchedCount: number;
  exportCount: number;
  billingSource?: BillingEntitlementSource;
  proProductId?: string | null;
  purchaseToken?: string | null;
  proVerifiedAt?: number | null;
}

export function isProActive(m: MonetizationState, now = Date.now()): boolean {
  if (m.isAdFree) return true;
  if (typeof m.proExpiresAt === 'number' && m.proExpiresAt > now) return true;
  return Boolean(m.proSingleVideoActive && !m.proExpiresAt);
}

export function getProRemainingMs(m: MonetizationState, now = Date.now()): number {
  if (m.isAdFree) return 0;
  if (typeof m.proExpiresAt !== 'number') return 0;
  return Math.max(0, m.proExpiresAt - now);
}

export function formatProRemainingHHMM(remainingMs: number): string {
  const totalMinutes = Math.max(0, Math.floor(remainingMs / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatProRemainingHHMMSS(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Adds +2 hours on top of remaining active PRO time (stacking), or starts from now if expired.
 */
export function addStackedProHours(
  prev: MonetizationState,
  addMs: number = PRO_2H_MS,
  now: number = Date.now(),
): MonetizationState {
  const baseTime =
    typeof prev.proExpiresAt === 'number' && prev.proExpiresAt > now
      ? prev.proExpiresAt
      : now;
  return {
    ...prev,
    adsWatchedCount: 0,
    unlockedProRewards: true,
    unlocked4KFree: true,
    proSingleVideoActive: true,
    proSingleVideoExported: false,
    proExpiresAt: baseTime + addMs,
  };
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getAiDailyCount(): number {
  try {
    const raw = localStorage.getItem(AI_DAILY_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as {date?: string; count?: number};
    if (parsed.date !== getTodayKey()) return 0;
    return Math.max(0, Number(parsed.count) || 0);
  } catch {
    return 0;
  }
}

export function incrementAiDailyCount(): number {
  const nextCount = getAiDailyCount() + 1;
  try {
    localStorage.setItem(
      AI_DAILY_KEY,
      JSON.stringify({date: getTodayKey(), count: nextCount}),
    );
  } catch {
    // ignore storage errors
  }
  return nextCount;
}

export interface UserPreferences {
  appLanguage: LanguageCode;
  subtitleLanguage: LanguageCode;
  lowDataMode: boolean;
  hasChosenLanguage: boolean;
}

const DEFAULT_PREFS: UserPreferences = {
  appLanguage: 'ar',
  subtitleLanguage: 'ar',
  lowDataMode: false,
  hasChosenLanguage: true,
};

const DEFAULT_FAVORITES: FavoritesState = {
  surahs: [1, 19, 55, 67],
  reciters: ['mishary-rashid', 'islam-sobhi', 'raad-al-kurdi', 'omar-al-qazabri'],
  backgrounds: ['kaaba', 'masjid-nabawi', 'mountains'],
};

export function normalizeProject(raw: VideoProject): VideoProject {
  const ts = raw.textStyle || ({} as VideoProject['textStyle']);
  const mix = raw.audioMix || ({} as VideoProject['audioMix']);
  const adj = raw.adjustments || ({} as VideoProject['adjustments']);
  const tr = raw.transform || ({} as VideoProject['transform']);

  return {
    ...raw,
    mode: raw.mode === 'general' || (raw.mode as string) === 'music' ? 'general' : 'quran',
    generalCategory: raw.generalCategory,
    canvasBgMode: raw.canvasBgMode || 'photo',
    canvasBgColor: raw.canvasBgColor || '#0A0A0A',
    effectId: raw.effectId || 'none',
    reversed: Boolean(raw.reversed),
    customTexts: Array.isArray(raw.customTexts) ? raw.customTexts : [],
    pip: raw.pip ?? null,
    extraPhotos: Array.isArray(raw.extraPhotos) ? raw.extraPhotos : [],
    clips: Array.isArray(raw.clips) ? raw.clips : [],
    adjustments: {
      brightness: adj.brightness ?? 100,
      contrast: adj.contrast ?? 100,
      saturation: adj.saturation ?? 100,
      warmth: adj.warmth ?? 0,
      shadows: adj.shadows ?? 30,
      sharpness: adj.sharpness ?? 0,
    },
    transform: {
      cropZoom: tr.cropZoom ?? 1,
      cropX: tr.cropX ?? 0,
      cropY: tr.cropY ?? 0,
      rotation: tr.rotation ?? 0,
      flipH: Boolean(tr.flipH),
      flipV: Boolean(tr.flipV),
    },
    textStyle: {
      arabicFont: ts.arabicFont || 'Amiri',
      arabicSize: ts.arabicSize ?? 29,
      translationSize: ts.translationSize ?? 15,
      color: ts.color || '#C4B5FD',
      outlineColor: ts.outlineColor || '#0A0A0A',
      outlineWidth: ts.outlineWidth ?? 0,
      glow: ts.glow ?? true,
      showTranslation: ts.showTranslation ?? true,
      showAyahNumber: ts.showAyahNumber ?? true,
      verticalPosition: ts.verticalPosition ?? 50,
      animation: ts.animation || 'fade',
    },
    audioMix: {
      reciterVolume: mix.reciterVolume ?? raw.audioVolume ?? 0.95,
      musicVolume: mix.musicVolume ?? 0.35,
      sfxId: mix.sfxId || 'none',
      sfxVolume: mix.sfxVolume ?? 0.35,
      fadeIn: mix.fadeIn ?? true,
      fadeOut: mix.fadeOut ?? true,
      musicTrackName: mix.musicTrackName ?? null,
      musicTrackUrl: mix.musicTrackUrl ?? null,
      musicDurationSec: mix.musicDurationSec,
      musicTrimStartSec: mix.musicTrimStartSec ?? 0,
      musicTrimEndSec: mix.musicTrimEndSec,
      voiceOverUrl: mix.voiceOverUrl ?? null,
      voiceOverName: mix.voiceOverName ?? null,
    },
  };
}

export function loadMonetization(): MonetizationState {
  const fallback: MonetizationState = {
    isAdFree: false,
    unlockedProRewards: false,
    unlocked4KFree: false,
    proSingleVideoActive: false,
    proSingleVideoExported: false,
    adsWatchedCount: 0,
    exportCount: 0,
    billingSource: 'none',
    proProductId: null,
    purchaseToken: null,
    proVerifiedAt: null,
  };
  try {
    const raw = localStorage.getItem(MONETIZATION_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const billingSource: BillingEntitlementSource =
      parsed.billingSource === 'google_play' || parsed.billingSource === 'twa_digital_goods'
        ? parsed.billingSource
        : 'none';
    // Only honor permanent PRO when backed by a real Google Play / TWA purchase source
    const verifiedAdFree = Boolean(
      parsed.isAdFree && billingSource !== 'none' && parsed.purchaseToken,
    );
    const parsedExpiry =
      typeof parsed.proExpiresAt === 'number' && Number.isFinite(parsed.proExpiresAt)
        ? parsed.proExpiresAt
        : null;
    const is24hActive = Boolean(parsedExpiry && parsedExpiry > Date.now());
    const hasTempPro = Boolean(is24hActive);
    return {
      isAdFree: verifiedAdFree,
      unlockedProRewards: Boolean(verifiedAdFree || hasTempPro),
      unlocked4KFree: Boolean(verifiedAdFree || hasTempPro || parsed.unlocked4KFree),
      proSingleVideoActive: hasTempPro,
      proSingleVideoExported: false,
      proExpiresAt: is24hActive ? parsedExpiry : null,
      subscriptionPlan:
        parsed.subscriptionPlan === 'monthly' || parsed.subscriptionPlan === 'yearly'
          ? parsed.subscriptionPlan
          : null,
      adsWatchedCount: Number(parsed.adsWatchedCount) || 0,
      exportCount: Number(parsed.exportCount) || 0,
      billingSource: verifiedAdFree ? billingSource : 'none',
      proProductId: verifiedAdFree ? parsed.proProductId || null : null,
      purchaseToken: verifiedAdFree ? parsed.purchaseToken || null : null,
      proVerifiedAt: verifiedAdFree ? Number(parsed.proVerifiedAt) || null : null,
    };
  } catch {
    return fallback;
  }
}

export function saveMonetization(state: MonetizationState): void {
  try {
    localStorage.setItem(MONETIZATION_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const nav =
        typeof navigator !== 'undefined'
          ? (navigator as Navigator & {
              connection?: {type?: string; saveData?: boolean; effectiveType?: string};
            })
          : null;
      const conn = nav?.connection;
      const onMobileData = Boolean(
        conn?.saveData ||
          conn?.type === 'cellular' ||
          conn?.effectiveType === 'slow-2g' ||
          conn?.effectiveType === '2g' ||
          conn?.effectiveType === '3g',
      );
      return {...DEFAULT_PREFS, lowDataMode: onMobileData};
    }
    return {...DEFAULT_PREFS, ...JSON.parse(raw), hasChosenLanguage: true};
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function loadFavorites(): FavoritesState {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return DEFAULT_FAVORITES;
    return {...DEFAULT_FAVORITES, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_FAVORITES;
  }
}

export function saveFavorites(fav: FavoritesState): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(fav));
  } catch {
    // ignore
  }
}

export function loadSavedLogo(): LogoWatermark | null {
  try {
    const raw = localStorage.getItem(SAVED_LOGO_KEY);
    return raw ? (JSON.parse(raw) as LogoWatermark) : null;
  } catch {
    return null;
  }
}

export function saveLogoWatermark(logo: LogoWatermark): void {
  try {
    localStorage.setItem(SAVED_LOGO_KEY, JSON.stringify(logo));
  } catch {
    // ignore if dataUrl exceeds localStorage
  }
}

export function loadDrafts(): VideoProject[] {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((d) => normalizeProject(d)) : [];
  } catch {
    return [];
  }
}

export function autoSaveProject(project: VideoProject): VideoProject[] {
  const sanitized: VideoProject = {
    ...project,
    updatedAt: Date.now(),
    customBackgroundUrl:
      project.customBackgroundUrl && project.customBackgroundUrl.length > 450_000
        ? undefined
        : project.customBackgroundUrl,
    customAudioUrl:
      project.customAudioUrl && project.customAudioUrl.length > 450_000
        ? undefined
        : project.customAudioUrl,
    pip:
      project.pip && project.pip.dataUrl.length > 450_000
        ? null
        : project.pip,
    extraPhotos: (project.extraPhotos || []).filter(
      (p) => p.dataUrl && !p.dataUrl.startsWith('blob:') && p.dataUrl.length <= 280_000,
    ),
    clips: (project.clips || []).filter(
      (c) => c.url && !c.url.startsWith('blob:') && c.url.length <= 280_000,
    ),
    audioMix: {
      ...project.audioMix,
      musicTrackUrl:
        project.audioMix.musicTrackUrl?.startsWith('blob:')
          ? null
          : project.audioMix.musicTrackUrl,
      voiceOverUrl:
        project.audioMix.voiceOverUrl?.startsWith('blob:')
          ? null
          : project.audioMix.voiceOverUrl,
    },
  };

  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, JSON.stringify(sanitized));
    const existing = loadDrafts().filter((d) => d.id !== sanitized.id);
    const updated = [sanitized, ...existing].slice(0, 8);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return loadDrafts();
  }
}

export function loadActiveProject(): VideoProject | null {
  try {
    const raw = localStorage.getItem(ACTIVE_PROJECT_KEY);
    return raw ? normalizeProject(JSON.parse(raw) as VideoProject) : null;
  } catch {
    return null;
  }
}

export function deleteDraft(id: string): VideoProject[] {
  const updated = loadDrafts().filter((d) => d.id !== id);
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function estimateOfflineStorageKB(): number {
  let bytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('atlas_')) {
        bytes += (localStorage.getItem(k)?.length || 0) * 2;
      }
    }
  } catch {
    // ignore
  }
  return Math.round(bytes / 1024);
}

export function clearAllLocalStorageData(): void {
  try {
    localStorage.clear();
  } catch {
    // Fallback: remove known atlas_ keys individually
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('atlas_')) keysToRemove.push(k);
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  }
}

