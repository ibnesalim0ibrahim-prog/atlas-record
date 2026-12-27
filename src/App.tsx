import {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Download,
  Film,
  FolderOpen,
  Home as HomeIcon,
  Library as LibraryIcon,
  Loader2,
  Settings,
  Share2,
  X,
} from 'lucide-react';
import {
  InterstitialAdModal,
  RemoveAdsModal,
  Rewarded4KModal,
  RewardedAdModal,
} from './components/AdsManager';
import {AICreateScreen} from './components/AICreateScreen';
import {AIVideoModal, type AICompositionResult} from './components/AIVideoModal';
import {AtlasBrandIcon} from './components/AtlasBrandIcon';
import {ConnectionBadge} from './components/ConnectionBadge';
import {EditorScreen} from './components/EditorScreen';
import {FixedNavOverlay} from './components/FixedNavOverlay';
import {HomeScreen} from './components/HomeScreen';
import {LanguageDropdown} from './components/LanguageDropdown';
import {LegalModal} from './components/LegalModal';
import {LibraryScreen} from './components/LibraryScreen';
import {MobileInstallBanner} from './components/MobileInstallBanner';
import {MyWorkScreen} from './components/MyWorkScreen';
import {SettingsSheet} from './components/SettingsSheet';
import {GENERAL_VIDEO_PRESETS, TEMPLATES} from './data/backgrounds';
import {getUIStrings, LANGUAGES} from './data/i18n';
import type {LegalTab} from './data/legalContent';
import {getAyahAudioUrl, getReciterById} from './data/reciters';
import {fetchSurahAyat, getSurahByNumber} from './data/surahs';
import {useConnectionStatus} from './hooks/usePWA';
import {initializeAdMob} from './services/admob';
import {
  deleteAllCloudUserData,
  loadLastSyncAt,
  restoreAllProjectsFromCloud,
  restoreProFromCloud,
  signInAnonymouslyUser,
  signInWithGoogle,
  signOutUser,
  subscribeToAuthState,
  syncFullProjectsToCloud,
  syncProjectsMetadataToCloud,
  syncProToCloud,
  type CloudUser,
} from './services/cloudSync';
import {isFirebaseConfigured, testFirebaseConnection} from './services/firebase';
import {
  buildOfflineAICreatorPlan,
  buildOfflineEditorEditPatch,
  createDefaultAtlasLogoDataUrl,
  type EditorAIPatch,
} from './utils/offlineAiCreator';
import {
  flushPendingWifiBackgrounds,
  loadOfflineRegistry,
  loadSmartDownloadTask,
  SmartDownloadController,
  type SavedOfflineRegistry,
  type SmartDownloadTaskState,
} from './utils/smartDownloadManager';
import type {
  ActiveSticker,
  AIVideoType,
  AppScreen,
  AyahItem,
  BackgroundId,
  ExportedVideoRecord,
  FavoritesState,
  GeneralVideoCategory,
  LanguageCode,
  LibraryTab,
  ProjectMode,
  SavedProjectSummary,
  StickerType,
  StorageUsageInfo,
  TemplateId,
  TimelineSegment,
  VideoProject,
} from './types/atlas';
import {
  INITIAL_BG_EXPORT_JOB,
  runBackgroundVideoExport,
  type BackgroundExportJob,
  type BackgroundExportRequest,
} from './utils/backgroundExporter';
import {
  getTotalClipsDuration,
  probeMediaFiles,
  syncSegmentsToDuration,
} from './utils/clips';
import {
  computeProjectDurationSec,
  deleteExportFromDb,
  deleteProjectFromDb,
  getStorageUsage,
  listExportsFromDb,
  listSavedProjectsFromDb,
  clearAllIndexedDbData,
  loadActiveProjectFromDb,
  loadProjectByIdFromDb,
  migrateLegacyLocalStorageDraftsToDb,
  renameProjectInDb,
  saveExportRecordToDb,
  saveFullProjectToDb,
} from './utils/projectDb';
import {
  addStackedProHours,
  AI_FREE_DAILY_LIMIT,
  autoSaveProject,
  clearAllLocalStorageData,
  deleteDraft,
  formatProRemainingHHMM,
  formatProRemainingHHMMSS,
  getAiDailyCount,
  getProRemainingMs,
  incrementAiDailyCount,
  isProActive,
  loadActiveProject,
  loadDrafts,
  loadFavorites,
  loadMonetization,
  loadPreferences,
  loadSavedLogo,
  normalizeProject,
  PRO_2H_MS,
  PRO_WARNING_MS,
  saveFavorites,
  saveLogoWatermark,
  saveMonetization,
  savePreferences,
  type MonetizationState,
} from './utils/storage';
import {
  fetchWithRetry,
  LIMITED_CONNECTION_MESSAGE,
} from './utils/networkResilience';

function buildSegmentsFromAyat(
  ayat: AyahItem[],
  startAyah: number,
  endAyah: number,
): TimelineSegment[] {
  const sliced = ayat.filter(
    (a) => a.numberInSurah >= startAyah && a.numberInSurah <= endAyah,
  );
  const items = sliced.length > 0 ? sliced : ayat.slice(0, 5);
  let cursor = 0;
  return items.map((a) => {
    const startSec = cursor;
    const endSec = cursor + (a.durationSec || 5);
    cursor = endSec;
    return {
      id: `seg-${a.numberInSurah}-${startSec}`,
      ayahNumber: a.numberInSurah,
      arabic: a.arabic,
      translation: a.translation,
      startSec,
      endSec,
      transition: 'none',
    };
  });
}

function makeStickersFromTypes(
  types: StickerType[],
  appLang: LanguageCode,
): ActiveSticker[] {
  const t = getUIStrings(appLang);
  const pos: Record<StickerType, {x: number; y: number}> = {
    bismillah: {x: 50, y: 16},
    'gold-frame': {x: 50, y: 50},
    'mosque-arch': {x: 50, y: 50},
    crescent: {x: 82, y: 14},
    'surah-badge': {x: 50, y: 12},
    lantern: {x: 16, y: 18},
    'reciter-tag': {x: 50, y: 88},
    'atlas-seal': {x: 50, y: 93},
  };
  return types.map((type, idx) => ({
    id: `stk-${type}-${idx}`,
    type,
    label: t.stickers[type],
    x: pos[type].x,
    y: pos[type].y,
    scale: 1,
    opacity: 0.92,
  }));
}

function createInitialProject(appLang: LanguageCode): VideoProject {
  const saved = loadActiveProject();
  if (saved && saved.segments && saved.segments.length > 0) {
    return normalizeProject(saved);
  }
  const savedLogo = loadSavedLogo();
  return normalizeProject({
    id: `proj-${Date.now()}`,
    mode: 'quran',
    title: appLang === 'ar' || appLang === 'ur' ? 'مريم' : 'Maryam',
    updatedAt: Date.now(),
    surahNumber: 19,
    startAyah: 1,
    endAyah: 6,
    reciterId: 'mishary-rashid',
    backgroundId: 'mountains',
    canvasBgMode: 'photo',
    canvasBgColor: '#0A0A0A',
    aspectRatio: '9:16',
    filterId: 'warm-gold',
    effectId: 'none',
    adjustments: {
      brightness: 100,
      contrast: 100,
      saturation: 100,
      warmth: 0,
      shadows: 30,
      sharpness: 0,
    },
    transform: {
      cropZoom: 1,
      cropX: 0,
      cropY: 0,
      rotation: 0,
      flipH: false,
      flipV: false,
    },
    textStyle: {
      arabicFont: 'Amiri',
      arabicSize: 29,
      translationSize: 15,
      color: '#C4B5FD',
      outlineColor: '#0A0A0A',
      outlineWidth: 0,
      glow: true,
      showTranslation: true,
      showAyahNumber: true,
      verticalPosition: 50,
      animation: 'fade',
    },
    customTexts: [],
    stickers: makeStickersFromTypes(['bismillah', 'surah-badge'], appLang),
    pip: null,
    logo: savedLogo || {
      dataUrl: null,
      position: 'top-right',
      size: 64,
      opacity: 0.85,
    },
    segments: [
      {
        id: 'seg-init-1',
        ayahNumber: 1,
        arabic: 'كهيعص',
        translation:
          appLang === 'ar'
            ? 'كهيعص: حروف مقطعة في أوائل بعض السور للدلالة على إعجاز القرآن.'
            : 'Kaf, Ha, Ya, Ayn, Sad.',
        startSec: 0,
        endSec: 5,
      },
      {
        id: 'seg-init-2',
        ayahNumber: 2,
        arabic: 'ذِكْرُ رَحْمَتِ رَبِّكَ عَبْدَهُۥ زَكَرِيَّآ',
        translation:
          appLang === 'ar'
            ? 'هذا ذِكْرُ رحمة ربك عبده زكريا.'
            : 'A mention of the mercy of your Lord to His servant Zechariah',
        startSec: 5,
        endSec: 11,
      },
    ],
    trimStartSec: 0,
    trimEndSec: 11,
    playbackSpeed: 1,
    reversed: false,
    audioVolume: 0.95,
    audioMix: {
      reciterVolume: 0.95,
      musicVolume: 0.35,
      sfxId: 'none',
      sfxVolume: 0.35,
      fadeIn: true,
      fadeOut: true,
    },
  });
}

export default function App() {
  const {
    quality: connectionQuality,
    badge: connectionBadge,
    isOnline,
    isLimited: isConnectionLimited,
    isWifi,
    recheckNow: recheckConnection,
  } = useConnectionStatus();

  const [prefs, setPrefs] = useState(() => loadPreferences());
  const [favorites, setFavorites] = useState<FavoritesState>(() => loadFavorites());
  const [drafts, setDrafts] = useState<VideoProject[]>(() => loadDrafts());
  const [monetization, setMonetization] = useState<MonetizationState>(() => loadMonetization());
  const [proNow, setProNow] = useState<number>(() => Date.now());
  const [proFiveMinBannerOpen, setProFiveMinBannerOpen] = useState(false);
  const proWarnedExpiryRef = useRef<number | null>(null);
  const [aiDailyCount, setAiDailyCount] = useState<number>(() => getAiDailyCount());
  const [project, setProject] = useState<VideoProject>(() =>
    createInitialProject(loadPreferences().appLanguage),
  );
  const projectRef = useRef(project);
  projectRef.current = project;
  const [lastAutoSaveAt, setLastAutoSaveAt] = useState<number>(() => Date.now());
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [exportsHistory, setExportsHistory] = useState<ExportedVideoRecord[]>([]);
  const [storageUsage, setStorageUsage] = useState<StorageUsageInfo>({
    usedBytes: 0,
    quotaBytes: 512 * 1024 * 1024,
    usedMB: 0,
    quotaMB: 512,
    percent: 0,
  });
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [openExportSignal, setOpenExportSignal] = useState(0);
  const dbReadyRef = useRef(false);
  const dbSavePendingRef = useRef(false);
  const smartControllerRef = useRef<SmartDownloadController | null>(null);
  if (!smartControllerRef.current) {
    smartControllerRef.current = new SmartDownloadController();
  }
  const [smartDownloadTask, setSmartDownloadTask] = useState<SmartDownloadTaskState | null>(() =>
    loadSmartDownloadTask(),
  );
  const [offlineRegistry, setOfflineRegistry] = useState<SavedOfflineRegistry>(() =>
    loadOfflineRegistry(),
  );

  const [screen, setScreen] = useState<AppScreen>('home');
  const [libraryTab, setLibraryTab] = useState<LibraryTab>('reciters');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [interstitialOpen, setInterstitialOpen] = useState(false);
  const [interstitialNotice, setInterstitialNotice] = useState<string | null>(null);
  const pendingAfterAdRef = useRef<(() => void) | null>(null);
  const [rewardedOpen, setRewardedOpen] = useState(false);
  const [rewarded4KOpen, setRewarded4KOpen] = useState(false);
  const [removeAdsOpen, setRemoveAdsOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab>('privacy');
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<number | null>(() => loadLastSyncAt());
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudSyncStatusMsg, setCloudSyncStatusMsg] = useState<string | null>(null);
  const cloudAutoSyncTimerRef = useRef<number | null>(null);
  const cloudUserRef = useRef<CloudUser | null>(null);
  cloudUserRef.current = cloudUser;
  const [aiDirectorNote, setAiDirectorNote] = useState<string | null>(null);
  const [aiCreatingStatus, setAiCreatingStatus] = useState<string | null>(null);
  const [aiCreatingError, setAiCreatingError] = useState<string | null>(null);
  const [editorAiApplying, setEditorAiApplying] = useState(false);
  const [editorAiError, setEditorAiError] = useState<string | null>(null);
  const [navHistory, setNavHistory] = useState<
    Array<{screen: AppScreen; libraryTab: LibraryTab; mode: ProjectMode}>
  >([]);

  const [bgExportJob, setBgExportJob] = useState<BackgroundExportJob>(INITIAL_BG_EXPORT_JOB);
  const [readyVideoModalOpen, setReadyVideoModalOpen] = useState(false);
  const [readyShareFeedback, setReadyShareFeedback] = useState<string | null>(null);
  const lastNotifiedPctRef = useRef<number>(-1);
  const bgJobStatusRef = useRef(bgExportJob.status);
  const bgJobProgressRef = useRef(bgExportJob.progress);
  const bgJobMinimizedRef = useRef(bgExportJob.minimized);
  const prevExportUrlRef = useRef<string | null>(null);
  const autoOpenReadyOnReturnRef = useRef(false);
  const pendingPostExportAdRef = useRef(false);
  const monetizationRef = useRef(monetization);
  monetizationRef.current = monetization;

  useEffect(() => {
    bgJobStatusRef.current = bgExportJob.status;
    bgJobProgressRef.current = bgExportJob.progress;
    bgJobMinimizedRef.current = bgExportJob.minimized;
  }, [bgExportJob.status, bgExportJob.progress, bgExportJob.minimized]);

  useEffect(() => {
    initializeAdMob().catch(() => {
      // Safe no-op outside native Android Capacitor shell
    });
  }, []);

  const openLegalPage = useCallback((tab: LegalTab) => {
    setLegalTab(tab);
    setLegalModalOpen(true);
  }, []);

  const handleDeleteAllUserData = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    let cloudErr: string | undefined;
    const activeUid = cloudUserRef.current?.uid;
    if (activeUid && isFirebaseConfigured) {
      const cloudRes = await deleteAllCloudUserData(activeUid);
      if (!cloudRes.ok) {
        cloudErr = cloudRes.error;
      }
      await signOutUser();
    }

    const dbRes = await clearAllIndexedDbData();
    clearAllLocalStorageData();

    setCloudUser(null);
    setLastCloudSyncAt(null);
    setCloudSyncStatusMsg(null);
    setSavedProjects([]);
    setExportsHistory([]);
    setDrafts([]);
    setOfflineRegistry(loadOfflineRegistry());
    setSmartDownloadTask(null);
    setFavorites(loadFavorites());
    setMonetization({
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
    });
    setProject(createInitialProject(prefs.appLanguage));
    setStorageUsage({
      usedBytes: 0,
      quotaBytes: 512 * 1024 * 1024,
      usedMB: 0,
      quotaMB: 512,
      percent: 0,
    });
    setStorageWarning(null);
    setScreen('home');

    if (!dbRes.ok) {
      return {ok: false, error: dbRes.error};
    }
    if (cloudErr) {
      return {ok: false, error: cloudErr};
    }
    return {ok: true};
  }, [prefs.appLanguage]);

  useEffect(() => {
    let aiTick = 0;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setProNow(now);
      aiTick += 1;
      if (aiTick % 30 === 0) {
        setAiDailyCount(getAiDailyCount());
      }
      setMonetization((prev) => {
        if (prev.isAdFree) return prev;
        if (typeof prev.proExpiresAt === 'number' && prev.proExpiresAt <= now) {
          // Lock PRO automatically at 00:00:00 without closing editor or deleting project
          const expired: MonetizationState = {
            ...prev,
            proExpiresAt: null,
            proSingleVideoActive: false,
            proSingleVideoExported: false,
            unlockedProRewards: false,
            unlocked4KFree: false,
          };
          saveMonetization(expired);
          setProFiveMinBannerOpen(false);
          proWarnedExpiryRef.current = null;
          return expired;
        }
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hasProAccess = isProActive(monetization, proNow);
  const proRemainingMs = monetization.isAdFree ? 0 : getProRemainingMs(monetization, proNow);
  const proRemainingFullText =
    proRemainingMs > 0 ? formatProRemainingHHMMSS(proRemainingMs) : null;
  const proRemainingShortText =
    proRemainingMs > 0 ? formatProRemainingHHMM(proRemainingMs) : null;
  const proExpiringSoon =
    !monetization.isAdFree && proRemainingMs > 0 && proRemainingMs <= PRO_WARNING_MS;
  const t = getUIStrings(prefs.appLanguage);
  const isRTL =
    LANGUAGES.find((l) => l.code === prefs.appLanguage)?.rtl || false;

  const dispatchSystemNotification = useCallback(
    (
      title: string,
      body: string,
      tag: string,
      silent: boolean,
      onTap?: () => void,
    ) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      if (Notification.permission !== 'granted') return;
      try {
        const note = new Notification(title, {
          body,
          tag,
          silent,
          icon: '/pwa-192x192.png',
        });
        note.onclick = () => {
          try {
            window.focus();
          } catch {
            // ignore focus restrictions
          }
          note.close();
          onTap?.();
        };
      } catch {
        if ('serviceWorker' in navigator) {
          void navigator.serviceWorker.ready
            .then((reg) =>
              reg.showNotification(title, {
                body,
                tag,
                silent,
                icon: '/pwa-192x192.png',
              }),
            )
            .catch(() => {
              // ignore notification fallback failure
            });
        }
      }
    },
    [],
  );

  // Warn once per PRO expiry window when 5 minutes or less remain
  useEffect(() => {
    const expiry = monetization.proExpiresAt;
    if (!proExpiringSoon || typeof expiry !== 'number') {
      if (!proExpiringSoon) setProFiveMinBannerOpen(false);
      return;
    }
    if (proWarnedExpiryRef.current === expiry) return;
    proWarnedExpiryRef.current = expiry;
    setProFiveMinBannerOpen(true);
    dispatchSystemNotification(
      'Atlas Record PRO',
      'تبقّى 5 دقائق في PRO، شاهد 3 إعلانات لإضافة ساعتين',
      `atlas-pro-5min-${expiry}`,
      false,
      () => setRewardedOpen(true),
    );
  }, [proExpiringSoon, monetization.proExpiresAt, dispatchSystemNotification]);

  // Keep document <html> dir, lang, and live export progress title synchronized globally
  useEffect(() => {
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = prefs.appLanguage;
    if (bgExportJob.status === 'running') {
      document.title = `${t.bgExportProgressNotification.replace(
        '{pct}',
        String(bgExportJob.progress),
      )} — ${t.appName}`;
    } else if (bgExportJob.status === 'done' && !readyVideoModalOpen) {
      document.title = `${t.bgExportReadyNotification} — ${t.appName}`;
    } else {
      document.title = `${t.appName} — ${t.tagline}`;
    }
  }, [
    isRTL,
    prefs.appLanguage,
    t.appName,
    t.tagline,
    t.bgExportProgressNotification,
    t.bgExportReadyNotification,
    bgExportJob.status,
    bgExportJob.progress,
    readyVideoModalOpen,
  ]);

  // Send immediate background progress notification when leaving app; auto-open ready video on return
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && bgJobStatusRef.current === 'running') {
        const body = t.bgExportProgressNotification.replace(
          '{pct}',
          String(bgJobProgressRef.current),
        );
        dispatchSystemNotification(
          t.appName,
          body,
          'atlas-export-progress',
          true,
          () => {
            setBgExportJob((prev) =>
              prev.status === 'running' ? {...prev, minimized: false} : prev,
            );
          },
        );
      } else if (!document.hidden && autoOpenReadyOnReturnRef.current) {
        autoOpenReadyOnReturnRef.current = false;
        if (bgJobStatusRef.current === 'done') {
          if (pendingPostExportAdRef.current) {
            pendingPostExportAdRef.current = false;
            pendingAfterAdRef.current = () => setReadyVideoModalOpen(true);
            setInterstitialNotice(t.postExportAdNotice);
            setInterstitialOpen(true);
          } else {
            setReadyVideoModalOpen(true);
          }
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [dispatchSystemNotification, t.appName, t.bgExportProgressNotification, t.postExportAdNotice]);

  const syncAyatForProject = useCallback(
    async (
      surahNumber: number,
      startAyah: number,
      endAyah: number,
      subLang: LanguageCode,
      lowData: boolean,
    ) => {
      const ayat = await fetchSurahAyat(surahNumber, subLang, lowData);
      const segments = buildSegmentsFromAyat(ayat, startAyah, endAyah);
      const total = segments[segments.length - 1]?.endSec || 12;
      setProject((prev) => {
        const next: VideoProject = {
          ...prev,
          surahNumber,
          startAyah,
          endAyah,
          segments,
          trimStartSec: 0,
          trimEndSec: total,
        };
        setDrafts(autoSaveProject(next));
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (project.mode === 'quran') {
      syncAyatForProject(
        project.surahNumber,
        project.startAyah,
        project.endAyah,
        prefs.subtitleLanguage,
        prefs.lowDataMode,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Invisible background auto-caching when on WiFi so Surahs work seamlessly if connection drops later
  useEffect(() => {
    if (!isWifi || !isOnline || project.mode !== 'quran') return;
    const timer = window.setTimeout(() => {
      const reciter = getReciterById(project.reciterId);
      const start = Math.max(1, project.startAyah);
      const end = Math.min(start + 3, Math.max(start, project.endAyah));
      if ('caches' in window) {
        void window.caches
          .open('atlas-audio-v1')
          .then(async (cache) => {
            for (let a = start; a <= end; a++) {
              const url = getAyahAudioUrl(reciter, project.surahNumber, a);
              const hit = await cache.match(url);
              if (!hit) {
                const resp = await fetch(url, {mode: 'no-cors'}).catch(() => null);
                if (resp) await cache.put(url, resp);
              }
            }
          })
          .catch(() => {});
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [isWifi, isOnline, project.mode, project.surahNumber, project.startAyah, project.endAyah, project.reciterId]);

  const refreshDbState = useCallback(async () => {
    const [projectsList, exportsList, usage] = await Promise.all([
      listSavedProjectsFromDb(),
      listExportsFromDb(),
      getStorageUsage(),
    ]);
    setSavedProjects(projectsList);
    setExportsHistory(exportsList);
    setStorageUsage(usage);
  }, []);

  // Firebase Auth listener + startup connection validation (100% no-op if Firebase unconfigured)
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    void testFirebaseConnection();
    const unsub = subscribeToAuthState((user) => {
      setCloudUser(user);
      if (user) {
        // Automatically restore PRO status from Firestore per user UID on login
        void restoreProFromCloud(user.uid)
          .then((cloudPro) => {
            if (!cloudPro) return;
            setMonetization((prev) => {
              if (!cloudPro.isAdFree && !(cloudPro.unlocked4KFree && !prev.unlocked4KFree)) {
                return prev;
              }
              const next: MonetizationState = {
                ...prev,
                isAdFree: cloudPro.isAdFree || prev.isAdFree,
                unlockedProRewards:
                  cloudPro.isAdFree || prev.isAdFree || prev.proSingleVideoActive,
                unlocked4KFree:
                  cloudPro.isAdFree || cloudPro.unlocked4KFree || prev.unlocked4KFree,
                billingSource: cloudPro.isAdFree
                  ? cloudPro.billingSource
                  : prev.billingSource,
                proProductId: cloudPro.isAdFree
                  ? cloudPro.proProductId
                  : prev.proProductId,
                purchaseToken: cloudPro.isAdFree
                  ? cloudPro.purchaseToken
                  : prev.purchaseToken,
                proVerifiedAt: cloudPro.isAdFree
                  ? cloudPro.proVerifiedAt
                  : prev.proVerifiedAt,
              };
              saveMonetization(next);
              return next;
            });
          })
          .catch(() => {});
      }
    });
    return unsub;
  }, []);

  // Auto-sync lightweight project metadata to Firestore when signed in (debounced 2.5s)
  useEffect(() => {
    if (!isFirebaseConfigured || !cloudUser || !isOnline || savedProjects.length === 0) {
      return;
    }
    if (cloudAutoSyncTimerRef.current !== null) {
      window.clearTimeout(cloudAutoSyncTimerRef.current);
    }
    cloudAutoSyncTimerRef.current = window.setTimeout(() => {
      cloudAutoSyncTimerRef.current = null;
      void syncProjectsMetadataToCloud(cloudUser, savedProjects).then((res) => {
        if (res.ok && res.lastSyncedAt) {
          setLastCloudSyncAt(res.lastSyncedAt);
        }
      });
    }, 2500);
    return () => {
      if (cloudAutoSyncTimerRef.current !== null) {
        window.clearTimeout(cloudAutoSyncTimerRef.current);
        cloudAutoSyncTimerRef.current = null;
      }
    };
  }, [cloudUser, isOnline, savedProjects]);

  const handleCloudSignInGoogle = useCallback(async () => {
    const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
    setCloudSyncBusy(true);
    setCloudSyncStatusMsg(null);
    const res = await signInWithGoogle();
    setCloudSyncBusy(false);
    if (!res.ok) {
      setCloudSyncStatusMsg(
        res.error || (isAr ? 'تعذّر تسجيل الدخول بـ Google.' : 'Google Sign-In failed.'),
      );
      return;
    }
    if (res.user) {
      setCloudUser(res.user);
      setCloudSyncStatusMsg(
        isAr ? 'تم تسجيل الدخول بنجاح.' : 'Signed in successfully.',
      );
      if (monetizationRef.current.isAdFree) {
        void syncProToCloud(res.user.uid, monetizationRef.current);
      }
    }
  }, [prefs.appLanguage]);

  const handleCloudSignInAnonymous = useCallback(async () => {
    const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
    setCloudSyncBusy(true);
    setCloudSyncStatusMsg(null);
    const res = await signInAnonymouslyUser();
    setCloudSyncBusy(false);
    if (!res.ok) {
      setCloudSyncStatusMsg(
        res.error || (isAr ? 'تعذّر الدخول المجهول.' : 'Anonymous sign-in failed.'),
      );
      return;
    }
    if (res.user) {
      setCloudUser(res.user);
      setCloudSyncStatusMsg(
        isAr ? 'تم الدخول بحساب ضيف (مجهول).' : 'Signed in anonymously.',
      );
    }
  }, [prefs.appLanguage]);

  const handleCloudSignOut = useCallback(async () => {
    setCloudSyncBusy(true);
    await signOutUser();
    setCloudUser(null);
    setCloudSyncStatusMsg(null);
    setCloudSyncBusy(false);
  }, []);

  const handleCloudSyncNow = useCallback(async () => {
    const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
    if (!cloudUser) return;
    setCloudSyncBusy(true);
    setCloudSyncStatusMsg(isAr ? 'جاري المزامنة السحابية...' : 'Syncing to cloud...');
    const res = await syncFullProjectsToCloud(cloudUser, savedProjects, {
      isWifi,
      forceMediaUpload: true,
      onProgress: (msg) => setCloudSyncStatusMsg(msg),
    });
    if (monetizationRef.current.isAdFree) {
      await syncProToCloud(cloudUser.uid, monetizationRef.current);
    }
    setCloudSyncBusy(false);
    if (res.ok) {
      if (res.lastSyncedAt) setLastCloudSyncAt(res.lastSyncedAt);
      setCloudSyncStatusMsg(
        isAr
          ? `تمت مزامنة ${res.syncedProjects} مشروع (${res.uploadedMediaFiles} ملف وسائط).`
          : `Synced ${res.syncedProjects} projects (${res.uploadedMediaFiles} media files).`,
      );
    } else {
      setCloudSyncStatusMsg(
        res.error || (isAr ? 'تعذّرت المزامنة السحابية.' : 'Cloud sync failed.'),
      );
    }
  }, [cloudUser, isWifi, prefs.appLanguage, savedProjects]);

  const handleRestoreFromCloud = useCallback(async () => {
    const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
    if (!cloudUser) return;
    setCloudSyncBusy(true);
    setCloudSyncStatusMsg(
      isAr ? 'جاري استرجاع أعمالك من السحابة...' : 'Restoring projects from cloud...',
    );
    const res = await restoreAllProjectsFromCloud(cloudUser, (msg) =>
      setCloudSyncStatusMsg(msg),
    );
    await refreshDbState();
    setCloudSyncBusy(false);
    if (res.ok) {
      setLastCloudSyncAt(Date.now());
      setCloudSyncStatusMsg(
        isAr
          ? `تم استرجاع ${res.restoredProjects} مشروع (${res.restoredMediaFiles} ملف وسائط).`
          : `Restored ${res.restoredProjects} projects (${res.restoredMediaFiles} media files).`,
      );
    } else {
      setCloudSyncStatusMsg(
        res.error || (isAr ? 'تعذّر الاسترجاع من السحابة.' : 'Cloud restore failed.'),
      );
    }
  }, [cloudUser, prefs.appLanguage, refreshDbState]);

  const persistProjectToDb = useCallback(
    async (proj: VideoProject, setAsActive = true) => {
      try {
        const res = await saveFullProjectToDb(proj, setAsActive);
        if (res.ok) {
          setLastAutoSaveAt(Date.now());
          setStorageWarning(null);
          await refreshDbState();
        } else if (res.quotaExceeded) {
          const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
          setStorageWarning(
            isAr
              ? 'مساحة التخزين ممتلئة! تعذّر حفظ المشروع بالكامل. يرجى حذف بعض المشاريع أو الفيديوهات المصدّرة من صفحة أعمالي.'
              : 'Storage is full! Could not save the full project. Please delete old projects or exports in My Work.',
          );
          void getStorageUsage().then(setStorageUsage);
        } else {
          // Graceful fallback to lightweight text draft so app never crashes
          setDrafts(autoSaveProject(proj));
        }
      } catch {
        setDrafts(autoSaveProject(proj));
      }
    },
    [prefs.appLanguage, refreshDbState],
  );

  // One-time migration + full project hydration from IndexedDB on app launch / refresh / restart
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await migrateLegacyLocalStorageDraftsToDb();
      const restored = await loadActiveProjectFromDb();
      if (!cancelled && restored && restored.segments && restored.segments.length > 0) {
        setProject(restored);
        projectRef.current = restored;
      }
      dbReadyRef.current = true;
      if (!cancelled) {
        await refreshDbState();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshDbState]);

  const updateProject = useCallback(
    (updater: (prev: VideoProject) => VideoProject) => {
      setProject((prev) => {
        const next = updater(prev);
        if (next.logo !== prev.logo) {
          saveLogoWatermark(next.logo);
        }
        projectRef.current = next;
        dbSavePendingRef.current = true;
        return next;
      });
    },
    [],
  );

  // Auto-save EVERY change automatically (lightweight backup + full IndexedDB) so weak connection never loses work
  useEffect(() => {
    if (!dbReadyRef.current || !dbSavePendingRef.current) return;
    const liteTimer = window.setTimeout(() => {
      setDrafts(autoSaveProject({...projectRef.current, updatedAt: Date.now()}));
    }, 250);
    const dbTimer = window.setTimeout(() => {
      dbSavePendingRef.current = false;
      void persistProjectToDb({...projectRef.current, updatedAt: Date.now()}, true);
    }, 700);
    return () => {
      window.clearTimeout(liteTimer);
      window.clearTimeout(dbTimer);
    };
  }, [project, persistProjectToDb]);

  // Auto-save full active project (including video/photo/audio blobs) to IndexedDB every 10 seconds + on hide/close
  useEffect(() => {
    const flushAutoSave = () => {
      if (!dbReadyRef.current && !dbSavePendingRef.current) return;
      dbSavePendingRef.current = false;
      const next = {...projectRef.current, updatedAt: Date.now()};
      void persistProjectToDb(next, true);
    };
    const timer = window.setInterval(flushAutoSave, 10_000);
    const onVisibility = () => {
      if (document.hidden) flushAutoSave();
    };
    window.addEventListener('beforeunload', flushAutoSave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', flushAutoSave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persistProjectToDb]);

  const startSmartDownload = useCallback(
    (audioOnly: boolean) => {
      const controller = smartControllerRef.current;
      if (!controller) return;
      const cur = projectRef.current;
      const safeStart = Math.max(1, cur.startAyah);
      const safeEnd = Math.max(safeStart, cur.endAyah);
      const ayahCount = safeEnd - safeStart + 1;
      const task: SmartDownloadTaskState = {
        status: 'downloading',
        surahNumber: cur.surahNumber,
        reciterId: cur.reciterId,
        backgroundId: cur.backgroundId,
        subtitleLanguage: prefs.subtitleLanguage,
        audioOnly,
        startAyah: safeStart,
        endAyah: safeEnd,
        completedAyah: safeStart - 1,
        totalSteps: ayahCount + (audioOnly ? 0 : 1),
        doneSteps: 0,
      };
      void controller
        .run(task, (updated) => {
          setSmartDownloadTask(updated);
          if (updated.status === 'done') {
            setOfflineRegistry(loadOfflineRegistry());
          }
        })
        .then(() => {
          setOfflineRegistry(loadOfflineRegistry());
        });
    },
    [prefs.subtitleLanguage],
  );

  const pauseSmartDownload = useCallback(() => {
    smartControllerRef.current?.pause();
  }, []);

  const resumeSmartDownload = useCallback(() => {
    const controller = smartControllerRef.current;
    if (!controller || !smartDownloadTask || controller.isRunning()) return;
    void controller
      .run(smartDownloadTask, (updated) => {
        setSmartDownloadTask(updated);
        if (updated.status === 'done') {
          setOfflineRegistry(loadOfflineRegistry());
        }
      })
      .then(() => {
        setOfflineRegistry(loadOfflineRegistry());
      });
  }, [smartDownloadTask]);

  // Auto-resume waiting downloads when connection returns, and fetch deferred WiFi backgrounds when WiFi connects
  useEffect(() => {
    if (!isOnline) return;
    const controller = smartControllerRef.current;
    if (
      controller &&
      smartDownloadTask?.status === 'waiting_network' &&
      !controller.isRunning()
    ) {
      void controller
        .run(smartDownloadTask, (updated) => {
          setSmartDownloadTask(updated);
          if (updated.status === 'done') {
            setOfflineRegistry(loadOfflineRegistry());
          }
        })
        .then(() => {
          setOfflineRegistry(loadOfflineRegistry());
        });
    }
    if (isWifi) {
      void flushPendingWifiBackgrounds(isOnline, isWifi).then(setOfflineRegistry);
    }
  }, [isOnline, isWifi, smartDownloadTask]);

  const navigateToScreen = useCallback(
    (nextScreen: AppScreen, nextTab?: LibraryTab) => {
      setNavHistory((hist) => [
        ...hist.slice(-15),
        {screen, libraryTab, mode: project.mode},
      ]);
      if (nextTab) setLibraryTab(nextTab);
      setScreen(nextScreen);
    },
    [screen, libraryTab, project.mode],
  );

  const handleQuickSelectLanguage = useCallback(
    (lang: LanguageCode) => {
      const next = {
        ...prefs,
        appLanguage: lang,
        subtitleLanguage: lang,
        hasChosenLanguage: true,
      };
      setPrefs(next);
      savePreferences(next);
      syncAyatForProject(
        project.surahNumber,
        project.startAyah,
        project.endAyah,
        lang,
        prefs.lowDataMode,
      );
    },
    [prefs, project.surahNumber, project.startAyah, project.endAyah, syncAyatForProject],
  );

  const resetSingleVideoProIfExported = useCallback(() => {
    setMonetization((prev) => {
      if (prev.isAdFree) return prev;
      if (typeof prev.proExpiresAt === 'number' && prev.proExpiresAt > Date.now()) {
        return prev;
      }
      if (!prev.proSingleVideoExported) return prev;
      const next: MonetizationState = {
        ...prev,
        proSingleVideoActive: false,
        proSingleVideoExported: false,
        unlockedProRewards: false,
        adsWatchedCount: 0,
      };
      saveMonetization(next);
      return next;
    });
  }, []);

  const closeInterstitialAndResume = useCallback(() => {
    setInterstitialOpen(false);
    setInterstitialNotice(null);
    const cb = pendingAfterAdRef.current;
    pendingAfterAdRef.current = null;
    if (cb) cb();
  }, []);

  const markSingleVideoExported = useCallback(() => {
    setMonetization((prev) => {
      const nextExportCount = (prev.exportCount || 0) + 1;
      const markSingle = !prev.isAdFree && prev.proSingleVideoActive;
      const next: MonetizationState = {
        ...prev,
        exportCount: nextExportCount,
        proSingleVideoExported: markSingle ? true : prev.proSingleVideoExported,
      };
      saveMonetization(next);
      return next;
    });
  }, []);

  const formatRemainingExportTime = useCallback(
    (sec: number | null): string => {
      const safe = Math.max(1, sec ?? 1);
      if (safe >= 60) {
        const m = Math.floor(safe / 60);
        const remS = safe % 60;
        return t.exportRemainingMinutes
          .replace('{m}', String(m))
          .replace('{s}', String(remS));
      }
      return t.exportRemainingSeconds.replace('{s}', String(safe));
    },
    [t.exportRemainingMinutes, t.exportRemainingSeconds],
  );

  const startBackgroundExport = useCallback(
    (req: BackgroundExportRequest) => {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        try {
          void Notification.requestPermission().catch(() => {
            // ignore denied/blocked notification prompt
          });
        } catch {
          // ignore
        }
      }

      if (prevExportUrlRef.current) {
        try {
          URL.revokeObjectURL(prevExportUrlRef.current);
        } catch {
          // ignore
        }
        prevExportUrlRef.current = null;
      }

      const jobId = `exp-${Date.now()}`;
      lastNotifiedPctRef.current = -1;
      setReadyVideoModalOpen(false);
      setReadyShareFeedback(null);

      const exportFmt = req.exportFormat ?? 'mp4';

      setBgExportJob({
        id: jobId,
        projectId: req.project.id,
        projectTitle: req.project.title,
        status: 'running',
        resolution: req.exportResolution,
        fps: req.exportFps,
        format: exportFmt,
        aspectRatio: req.exportAspect,
        progress: 0,
        remainingSec: null,
        stageLabel: req.mergingAudioLabel || t.mergingAudioStep,
        resultUrl: null,
        sizeBytes: null,
        durationSec: null,
        hasAudio: false,
        error: null,
        minimized: false,
      });

      const progressMilestones = [15, 30, 45, 60, 70, 85, 95];

      void runBackgroundVideoExport(req, (progress, remainingSec, stageLabel) => {
        setBgExportJob((prev) =>
          prev.id === jobId
            ? {
                ...prev,
                progress,
                remainingSec,
                stageLabel: stageLabel ?? prev.stageLabel,
              }
            : prev,
        );

        if (document.hidden || bgJobMinimizedRef.current) {
          const hit = progressMilestones.find(
            (m) => progress >= m && lastNotifiedPctRef.current < m,
          );
          if (hit !== undefined) {
            lastNotifiedPctRef.current = hit;
            const body = t.bgExportProgressNotification.replace(
              '{pct}',
              String(progress),
            );
            dispatchSystemNotification(
              t.appName,
              body,
              'atlas-export-progress',
              true,
              () => {
                setBgExportJob((prev) =>
                  prev.status === 'running' ? {...prev, minimized: false} : prev,
                );
              },
            );
          }
        }
      })
        .then((result) => {
          prevExportUrlRef.current = result.url;
          setBgExportJob((prev) =>
            prev.id === jobId
              ? {
                  ...prev,
                  status: 'done',
                  progress: 100,
                  remainingSec: null,
                  format: result.format,
                  resultUrl: result.url,
                  sizeBytes: result.sizeBytes,
                  durationSec: result.durationSec,
                  hasAudio: result.hasAudio,
                  stageLabel: '',
                }
              : prev,
          );
          const curMon = monetizationRef.current;
          const nextExportCount = (curMon.exportCount || 0) + 1;
          const shouldShowPostExportAd =
            !isProActive(curMon, Date.now()) &&
            nextExportCount % 3 === 0;

          markSingleVideoExported();

          // Persist exported video blob + metadata into IndexedDB exported history
          const firstClipThumb =
            req.project.clips?.find((c) => c.thumbnailUrl)?.thumbnailUrl || null;
          void saveExportRecordToDb(
            {
              id: jobId,
              projectId: req.project.id,
              title: req.project.title || 'Atlas Record',
              format: result.format,
              resolution: req.exportResolution,
              fps: req.exportFps,
              durationSec:
                result.durationSec || computeProjectDurationSec(req.project),
              sizeBytes: result.sizeBytes,
              hasAudio: result.hasAudio,
              createdAt: Date.now(),
              thumbnailDataUrl:
                firstClipThumb && firstClipThumb.startsWith('data:') && firstClipThumb.length <= 220_000
                  ? firstClipThumb
                  : null,
            },
            result.url,
          ).then((saveRes) => {
            if (saveRes.quotaExceeded) {
              const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
              setStorageWarning(
                isAr
                  ? 'مساحة التخزين ممتلئة! تم تصدير الفيديو للتحميل، لكن تعذّر حفظ نسخة في سجل أعمالي.'
                  : 'Storage is full! Video is ready to download, but could not be saved to My Work history.',
              );
            }
            void refreshDbState();
          });

          dispatchSystemNotification(
            t.appName,
            t.bgExportReadyNotification,
            'atlas-export-status',
            false,
            () => {
              autoOpenReadyOnReturnRef.current = false;
              if (pendingPostExportAdRef.current) {
                pendingPostExportAdRef.current = false;
                pendingAfterAdRef.current = () => setReadyVideoModalOpen(true);
                setInterstitialNotice(t.postExportAdNotice);
                setInterstitialOpen(true);
              } else {
                setReadyVideoModalOpen(true);
              }
            },
          );

          if (!document.hidden && !bgJobMinimizedRef.current) {
            if (shouldShowPostExportAd) {
              pendingAfterAdRef.current = () => setReadyVideoModalOpen(true);
              setInterstitialNotice(t.postExportAdNotice);
              setInterstitialOpen(true);
            } else {
              setReadyVideoModalOpen(true);
            }
          } else {
            if (shouldShowPostExportAd) {
              pendingPostExportAdRef.current = true;
            }
            if (document.hidden) {
              autoOpenReadyOnReturnRef.current = true;
            }
          }
        })
        .catch((err: unknown) => {
          setBgExportJob((prev) =>
            prev.id === jobId
              ? {
                  ...prev,
                  status: 'error',
                  remainingSec: null,
                  error: err instanceof Error ? err.message : t.exportTool,
                }
              : prev,
          );
        });
    },
    [
      dispatchSystemNotification,
      markSingleVideoExported,
      t.appName,
      t.bgExportProgressNotification,
      t.bgExportReadyNotification,
      t.exportTool,
      t.mergingAudioStep,
      t.postExportAdNotice,
    ],
  );

  const handleDirectShareReadyVideo = useCallback(
    async (platform: 'TikTok' | 'YouTube' | 'Instagram' | 'WhatsApp') => {
      const title = bgExportJob.projectTitle || project.title;
      const ext = bgExportJob.format === 'webm' ? 'webm' : 'mp4';
      const fallbackMime = ext === 'webm' ? 'video/webm' : 'video/mp4';
      const shareText = `${title} — ${t.appName}`;
      try {
        await navigator.clipboard?.writeText(shareText);
      } catch {
        // ignore clipboard restrictions
      }

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          if (bgExportJob.resultUrl) {
            const blobRes = await fetch(bgExportJob.resultUrl);
            const blob = await blobRes.blob();
            const file = new File([blob], `${title.replace(/\s+/g, '_')}.${ext}`, {
              type: blob.type || fallbackMime,
            });
            if (navigator.canShare && navigator.canShare({files: [file]})) {
              await navigator.share({title, text: shareText, files: [file]});
              setReadyShareFeedback(`${platform} · ${t.shareReadyMsg}`);
              return;
            }
          }
          await navigator.share({title, text: shareText});
          setReadyShareFeedback(`${platform} · ${t.shareReadyMsg}`);
          return;
        } catch {
          // user cancelled or unsupported in iframe; fall back cleanly below
        }
      }

      if (bgExportJob.resultUrl) {
        const link = document.createElement('a');
        link.href = bgExportJob.resultUrl;
        link.download = `${title.replace(/\s+/g, '_')}_${bgExportJob.resolution}.${ext}`;
        link.click();
      }
      setReadyShareFeedback(`${platform} · ${t.shareReadyMsg}`);
    },
    [
      bgExportJob.format,
      bgExportJob.projectTitle,
      bgExportJob.resolution,
      bgExportJob.resultUrl,
      project.title,
      t.appName,
      t.shareReadyMsg,
    ],
  );

  const handleGlobalHome = useCallback(() => {
    resetSingleVideoProIfExported();
    setAiModalOpen(false);
    setSettingsOpen(false);
    setRemoveAdsOpen(false);
    setRewardedOpen(false);
    setRewarded4KOpen(false);
    setInterstitialOpen(false);
    setInterstitialNotice(null);
    setReadyVideoModalOpen(false);
    if (bgJobStatusRef.current === 'running') {
      setBgExportJob((prev) => ({...prev, minimized: true}));
    }
    pendingAfterAdRef.current = null;
    setScreen('home');
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [resetSingleVideoProIfExported]);

  const handleGlobalNext = useCallback(() => {
    if (readyVideoModalOpen) {
      setReadyVideoModalOpen(false);
      return;
    }
    if (bgExportJob.status === 'running' && !bgExportJob.minimized) {
      setBgExportJob((prev) => ({...prev, minimized: true}));
      return;
    }
    if (interstitialOpen) {
      setInterstitialOpen(false);
      return;
    }
    if (rewardedOpen) {
      setRewardedOpen(false);
      return;
    }
    if (rewarded4KOpen) {
      setRewarded4KOpen(false);
      return;
    }
    if (removeAdsOpen) {
      setRemoveAdsOpen(false);
      navigateToScreen('editor');
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      navigateToScreen(screen === 'home' ? 'editor' : 'library');
      return;
    }
    if (aiModalOpen) {
      setAiModalOpen(false);
      navigateToScreen('editor');
      return;
    }
    if (screen === 'home') {
      navigateToScreen('editor');
      return;
    }
    if (screen === 'editor') {
      navigateToScreen('library', 'reciters');
      return;
    }
    const libTabs: LibraryTab[] = ['reciters', 'backgrounds', 'favorites', 'templates'];
    const idx = libTabs.indexOf(libraryTab);
    if (idx >= 0 && idx < libTabs.length - 1) {
      navigateToScreen('library', libTabs[idx + 1]);
    } else {
      navigateToScreen('home');
    }
  }, [
    readyVideoModalOpen,
    bgExportJob.status,
    bgExportJob.minimized,
    interstitialOpen,
    rewardedOpen,
    rewarded4KOpen,
    removeAdsOpen,
    settingsOpen,
    aiModalOpen,
    screen,
    libraryTab,
    navigateToScreen,
  ]);

  const handleGlobalBack = useCallback(() => {
    if (readyVideoModalOpen) {
      setReadyVideoModalOpen(false);
      return;
    }
    if (bgExportJob.status === 'running' && !bgExportJob.minimized) {
      setBgExportJob((prev) => ({...prev, minimized: true}));
      return;
    }
    if (interstitialOpen) {
      setInterstitialOpen(false);
      return;
    }
    if (rewardedOpen) {
      setRewardedOpen(false);
      return;
    }
    if (rewarded4KOpen) {
      setRewarded4KOpen(false);
      return;
    }
    if (legalModalOpen) {
      setLegalModalOpen(false);
      return;
    }
    if (removeAdsOpen) {
      setRemoveAdsOpen(false);
      return;
    }
    if (settingsOpen) {
      setSettingsOpen(false);
      return;
    }
    if (aiModalOpen) {
      setAiModalOpen(false);
      return;
    }
    if (navHistory.length > 0) {
      const prev = navHistory[navHistory.length - 1];
      setNavHistory((h) => h.slice(0, -1));
      setLibraryTab(prev.libraryTab);
      setScreen(prev.screen);
      return;
    }
    if (screen === 'library') {
      const libTabs: LibraryTab[] = ['reciters', 'backgrounds', 'favorites', 'templates'];
      const idx = libTabs.indexOf(libraryTab);
      if (idx > 0) {
        setLibraryTab(libTabs[idx - 1]);
      } else {
        setScreen('editor');
      }
      return;
    }
    if (screen === 'editor' || screen === 'ai-create') {
      setScreen('home');
      return;
    }
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, [
    readyVideoModalOpen,
    bgExportJob.status,
    bgExportJob.minimized,
    interstitialOpen,
    rewardedOpen,
    rewarded4KOpen,
    removeAdsOpen,
    legalModalOpen,
    settingsOpen,
    aiModalOpen,
    navHistory,
    screen,
    libraryTab,
  ]);

  const anyModalOpen =
    aiModalOpen ||
    settingsOpen ||
    legalModalOpen ||
    removeAdsOpen ||
    rewardedOpen ||
    rewarded4KOpen ||
    interstitialOpen ||
    readyVideoModalOpen ||
    (bgExportJob.status === 'running' && !bgExportJob.minimized);

  const handleSelectSurah = (num: number, start: number, end: number) => {
    resetSingleVideoProIfExported();
    const surah = getSurahByNumber(num);
    setProject((prev) => ({
      ...prev,
      id: `proj-${Date.now()}`,
      title:
        prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur'
          ? surah.nameArabic
          : surah.nameTranslit,
      surahNumber: num,
      startAyah: start,
      endAyah: end,
    }));
    syncAyatForProject(num, start, end, prefs.subtitleLanguage, prefs.lowDataMode);
  };

  const handleSelectReciter = (reciterId: string) => {
    updateProject((prev) => ({...prev, reciterId}));
  };

  const handleSelectBackground = (backgroundId: BackgroundId) => {
    updateProject((prev) => ({
      ...prev,
      backgroundId,
      backgroundHidden: false,
      customBackgroundUrl: null,
      customBackgroundKind: null,
    }));
  };

  const buildTextSegments = (lines: string[], perLineSec = 4): TimelineSegment[] => {
    let cursor = 0;
    return lines.map((line, idx) => {
      const startSec = Number(cursor.toFixed(2));
      cursor += perLineSec;
      return {
        id: `seg-${idx}-${Date.now()}`,
        ayahNumber: idx + 1,
        arabic: line,
        translation: '',
        startSec,
        endSec: Number(cursor.toFixed(2)),
        transition: 'fade',
      };
    });
  };

  const handleSelectMode = (mode: ProjectMode) => {
    resetSingleVideoProIfExported();
    if (mode === 'quran') {
      updateProject((prev) => ({
        ...prev,
        mode: 'quran',
        textStyle: {...prev.textStyle, showAyahNumber: true},
      }));
      syncAyatForProject(
        project.surahNumber,
        project.startAyah,
        project.endAyah,
        prefs.subtitleLanguage,
        prefs.lowDataMode,
      );
      return;
    }

    const cat: GeneralVideoCategory = project.generalCategory || 'tiktok';
    const catLabel = t.generalCategories[cat];
    const segs = buildTextSegments([catLabel, t.appName, t.tagline], 4);
    const total = segs[segs.length - 1]?.endSec || 12;
    updateProject((prev) => ({
      ...prev,
      mode: 'general',
      generalCategory: cat,
      title: catLabel,
      customAudioUrl: null,
      customAudioName: null,
      stickers: [],
      textStyle: {...prev.textStyle, showAyahNumber: false},
      segments: segs,
      trimStartSec: 0,
      trimEndSec: total,
    }));
  };

  const handleSelectGeneralCategory = (cat: GeneralVideoCategory) => {
    resetSingleVideoProIfExported();
    const preset =
      GENERAL_VIDEO_PRESETS.find((p) => p.id === cat) || GENERAL_VIDEO_PRESETS[0];
    const catLabel = t.generalCategories[cat];
    const segs = buildTextSegments([catLabel, t.appName, t.tagline], 4);
    const total = segs[segs.length - 1]?.endSec || 12;
    updateProject((prev) => ({
      ...prev,
      mode: 'general',
      generalCategory: cat,
      title: catLabel,
      aspectRatio: preset.aspectRatio,
      filterId: hasProAccess ? preset.filterId : 'natural',
      backgroundId: preset.backgroundId,
      backgroundHidden: false,
      customBackgroundUrl: null,
      customBackgroundKind: null,
      stickers: [],
      textStyle: {...prev.textStyle, showAyahNumber: false},
      segments: segs,
      trimStartSec: 0,
      trimEndSec: total,
    }));
  };

  const handleUploadGeneralMediaBatch = async (files: File[]) => {
    if (!files.length) return;
    resetSingleVideoProIfExported();
    const probedClips = await probeMediaFiles(files, 0);
    const total = Math.max(1, getTotalClipsDuration(probedClips));
    const cleanTitle =
      files.length === 1
        ? files[0].name.replace(/\.[^.]+$/, '')
        : `${files.length} Clips`;
    const baseSegs = buildTextSegments([''], Math.max(2, total));
    const segs = syncSegmentsToDuration(baseSegs, total);

    updateProject((prev) => ({
      ...prev,
      id: `proj-${Date.now()}`,
      mode: 'general',
      title: cleanTitle,
      clips: probedClips,
      customBackgroundUrl: null,
      customBackgroundKind: null,
      backgroundHidden: false,
      stickers: [],
      textStyle: {...prev.textStyle, showAyahNumber: false},
      segments: segs,
      trimStartSec: 0,
      trimEndSec: total,
    }));
    setScreen('editor');
  };

  const handleUploadGeneralMedia = (file: File) => {
    void handleUploadGeneralMediaBatch([file]);
  };

  const handleApplyTemplate = async (templateId: TemplateId) => {
    resetSingleVideoProIfExported();
    const tpl = TEMPLATES.find((x) => x.id === templateId);
    if (!tpl) return;
    if (tpl.isPro && !hasProAccess) {
      setRemoveAdsOpen(true);
      return;
    }
    const tplCopy = t.templatesData[tpl.id];

    if (tpl.mode === 'general') {
      const headline = tpl.defaultHeadline || tplCopy.name;
      const segments = buildTextSegments([headline, tplCopy.subtitle], 5);
      const total = segments[segments.length - 1]?.endSec || 10;
      updateProject((prev) => ({
        ...prev,
        id: `proj-${Date.now()}`,
        mode: 'general',
        title: tplCopy.name,
        customTextBanner: headline,
        backgroundId: tpl.backgroundId,
        backgroundHidden: false,
        customBackgroundUrl: null,
        customBackgroundKind: null,
        filterId: tpl.filterId,
        textStyle: {...prev.textStyle, color: tpl.textColor, showAyahNumber: false},
        stickers: makeStickersFromTypes(tpl.stickers, prefs.appLanguage),
        segments,
        trimStartSec: 0,
        trimEndSec: total,
      }));
      setAiDirectorNote(null);
      setScreen('editor');
      return;
    }

    const surah = getSurahByNumber(tpl.recommendedSurah);
    const endAyah = Math.min(5, surah.ayahCount);
    const ayat = await fetchSurahAyat(
      tpl.recommendedSurah,
      prefs.subtitleLanguage,
      prefs.lowDataMode,
    );
    const segments = buildSegmentsFromAyat(ayat, 1, endAyah);
    const total = segments[segments.length - 1]?.endSec || 15;

    updateProject((prev) => ({
      ...prev,
      id: `proj-${Date.now()}`,
      mode: 'quran',
      title: `${tplCopy.name} · ${
        prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur'
          ? surah.nameArabic
          : surah.nameTranslit
      }`,
      customTextBanner: tpl.defaultHeadline || tplCopy.name,
      surahNumber: tpl.recommendedSurah,
      startAyah: 1,
      endAyah,
      reciterId: tpl.recommendedReciterId,
      backgroundId: tpl.backgroundId,
      backgroundHidden: false,
      customBackgroundUrl: null,
      customBackgroundKind: null,
      filterId: tpl.filterId,
      textStyle: {...prev.textStyle, color: tpl.textColor, showAyahNumber: true},
      stickers: makeStickersFromTypes(tpl.stickers, prefs.appLanguage),
      segments,
      trimStartSec: 0,
      trimEndSec: total,
    }));
    setAiDirectorNote(null);
    setScreen('editor');
  };

  const handleApplyAIPlan = async (plan: AICompositionResult) => {
    resetSingleVideoProIfExported();
    const isQuran = (plan.videoType || 'quran') === 'quran';
    const surah = getSurahByNumber(plan.surahNumber || 1);
    const safeStart = Math.max(1, Math.min(surah.ayahCount, plan.startAyah || 1));
    const safeEnd = Math.max(safeStart, Math.min(surah.ayahCount, plan.endAyah || 1));
    const targetSubLang = plan.subtitleLanguage || prefs.subtitleLanguage;
    if (isQuran && plan.subtitleLanguage && plan.subtitleLanguage !== prefs.subtitleLanguage) {
      const nextPrefs = {...prefs, subtitleLanguage: plan.subtitleLanguage};
      setPrefs(nextPrefs);
      savePreferences(nextPrefs);
    }

    let segments: TimelineSegment[];
    if (plan.customScriptLines && plan.customScriptLines.length > 0) {
      segments = buildTextSegments(plan.customScriptLines, isQuran ? 4 : 4);
      if (plan.translatedLines && plan.translatedLines.length > 0) {
        segments = segments.map((seg, i) => ({
          ...seg,
          translation: plan.translatedLines?.[i] ?? seg.translation,
        }));
      } else if (!isQuran && plan.captions && plan.captions.length > 0) {
        segments = segments.map((seg, i) => ({
          ...seg,
          translation: plan.captions?.[i] ?? '',
        }));
      }
    } else if (isQuran) {
      const ayat = await fetchSurahAyat(
        plan.surahNumber,
        targetSubLang,
        prefs.lowDataMode,
      );
      segments = buildSegmentsFromAyat(ayat, safeStart, safeEnd);
      if (plan.translatedLines && plan.translatedLines.length > 0) {
        segments = segments.map((seg, i) => ({
          ...seg,
          translation: plan.translatedLines?.[i] ?? seg.translation,
        }));
      }
    } else {
      const fallbackLines = [plan.title || 'Atlas Record'];
      segments = buildTextSegments(fallbackLines, 4);
    }
    if (plan.transition && plan.transition !== 'none') {
      segments = segments.map((seg) => ({
        ...seg,
        transition: plan.transition,
      }));
    }
    let total = segments[segments.length - 1]?.endSec || 15;

    const targetDurOverride =
      plan.targetDurationSec && plan.targetDurationSec > 1
        ? Math.max(4, Math.min(10800, Math.round(plan.targetDurationSec)))
        : plan.customVisualKind === 'video' && plan.customVideoDurationSec && plan.customVideoDurationSec > 1
          ? Math.max(4, Math.min(10800, Math.round(plan.customVideoDurationSec)))
          : null;

    if (targetDurOverride) {
      if (segments.length > 0 && targetDurOverride !== total) {
        const scale = targetDurOverride / total;
        let cursor = 0;
        segments = segments.map((seg, idx) => {
          const span = (seg.endSec - seg.startSec) * scale;
          const startSec = Number(cursor.toFixed(2));
          cursor += span;
          const endSec =
            idx === segments.length - 1
              ? targetDurOverride
              : Number(cursor.toFixed(2));
          return {...seg, startSec, endSec};
        });
      }
      total = targetDurOverride;
    }

    if (plan.duplicateClip && segments.length > 0) {
      const first = segments[0];
      const dur = Math.max(2, first.endSec - first.startSec);
      const dup = {
        ...first,
        id: `${first.id}-dup-${Date.now()}`,
        startSec: Number(total.toFixed(2)),
        endSec: Number((total + dur).toFixed(2)),
      };
      segments = [...segments, dup];
      total = dup.endSec;
    }

    if (plan.freezeEnd && segments.length > 0) {
      const last = segments[segments.length - 1];
      const frozen = {
        ...last,
        id: `${last.id}-freeze-${Date.now()}`,
        startSec: Number(total.toFixed(2)),
        endSec: Number((total + 3).toFixed(2)),
        frozen: true,
      };
      segments = [...segments, frozen];
      total = frozen.endSec;
    }

    const photos = plan.customPhotoUrls || [];
    const bgIsVideo = plan.customVisualKind === 'video' && Boolean(plan.customVisualUrl);
    const overlayPhotoUrls = bgIsVideo ? photos : photos.slice(1);
    const overlayPositions = [
      {x: 74, y: 26},
      {x: 26, y: 26},
      {x: 74, y: 74},
      {x: 26, y: 74},
      {x: 50, y: 24},
    ];
    const extraPhotos = overlayPhotoUrls.map((dataUrl, idx) => {
      const pos = overlayPositions[idx % overlayPositions.length];
      return {
        id: `ai-photo-${Date.now()}-${idx}`,
        dataUrl,
        x: pos.x,
        y: pos.y,
        size: 30,
        opacity: 0.96,
        rounded: false,
      };
    });

    const audioDur = plan.customAudioDurationSec ?? total;

    const resolvedLogoDataUrl = plan.customLogoUrl
      ? plan.customLogoUrl
      : plan.includeLogo
        ? project.logo.dataUrl || loadSavedLogo()?.dataUrl || createDefaultAtlasLogoDataUrl()
        : null;

    const nonQuranBanner =
      plan.videoType === 'ad'
        ? plan.cta || ''
        : plan.videoType === 'general'
          ? (plan.hashtags || []).join(' ')
          : '';

    updateProject((prev) => ({
      ...prev,
      id: `proj-${Date.now()}`,
      mode: isQuran ? 'quran' : 'general',
      clips: isQuran ? prev.clips : [],
      title:
        plan.title ||
        (isQuran
          ? prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur'
            ? surah.nameArabic
            : surah.nameTranslit
          : 'Atlas Record'),
      surahNumber: isQuran ? plan.surahNumber : prev.surahNumber,
      startAyah: isQuran ? safeStart : prev.startAyah,
      endAyah: isQuran ? safeEnd : prev.endAyah,
      reciterId: isQuran ? plan.reciterId : prev.reciterId,
      backgroundId: plan.backgroundId,
      backgroundHidden: false,
      customTextBanner: isQuran ? '' : nonQuranBanner,
      canvasBgMode: plan.canvasBgMode ?? prev.canvasBgMode,
      customBackgroundUrl: plan.customVisualUrl ?? null,
      customBackgroundKind: plan.customVisualKind ?? null,
      extraPhotos,
      customAudioUrl: null,
      customAudioName: null,
      audioVolume: plan.audioVolume ?? prev.audioVolume,
      audioMix: {
        ...prev.audioMix,
        reciterVolume: isQuran
          ? prev.audioMix.reciterVolume > 0.01
            ? prev.audioMix.reciterVolume
            : 1
          : 0,
        ...(plan.customAudioUrl
          ? {
              musicTrackUrl: plan.customAudioUrl,
              musicTrackName: plan.customAudioName ?? null,
              musicDurationSec: audioDur,
              musicTrimStartSec: 0,
              musicTrimEndSec: audioDur,
              musicVolume: plan.audioVolume ?? 0.9,
            }
          : {}),
        ...(plan.customVoiceUrl
          ? {
              voiceOverUrl: plan.customVoiceUrl,
              voiceOverName: plan.customVoiceName ?? t.aiVoiceReadBtn,
              voiceOverVolume: 1,
              voiceOverMuted: false,
            }
          : !isQuran
            ? {
                voiceOverUrl: null,
                voiceOverName: null,
              }
            : {}),
      },
      aspectRatio: plan.aspectRatio,
      filterId: plan.filterId,
      effectId: plan.effectId ?? prev.effectId,
      playbackSpeed: plan.playbackSpeed ?? 1,
      reversed: Boolean(plan.reversed),
      muted: Boolean(plan.muted),
      enhance: Boolean(plan.enhance),
      stabilize: Boolean(plan.stabilize),
      voiceEnhance: Boolean(plan.voiceEnhance),
      voiceEffect: plan.voiceEffect ?? 'none',
      maskId: plan.maskId ?? 'none',
      cutoutMode: plan.cutoutMode ?? 'none',
      easeCurve: plan.easeCurve ?? 'linear',
      opacity: plan.opacity ?? 1,
      transform: {
        ...prev.transform,
        rotation: plan.rotation ?? 0,
        flipH: Boolean(plan.flipH),
        flipV: Boolean(plan.flipV),
        cropZoom: plan.cropZoom ?? 1,
      },
      textStyle: {
        ...prev.textStyle,
        color: plan.textColor,
        showTranslation: isQuran
          ? true
          : Boolean(plan.captions && plan.captions.length > 0),
        showAyahNumber: isQuran,
        animation: plan.textAnimation ?? prev.textStyle.animation,
      },
      stickers: isQuran ? makeStickersFromTypes(plan.stickers, prefs.appLanguage) : [],
      logo: resolvedLogoDataUrl
        ? {
            ...prev.logo,
            dataUrl: resolvedLogoDataUrl,
            position: plan.logoPosition || prev.logo.position,
          }
        : prev.logo,
      segments,
      trimStartSec: 0,
      trimEndSec: total,
    }));

    setAiDirectorNote(plan.note);
    setScreen('editor');
  };

  const handleUploadHomeLogo = (dataUrl: string, fileName: string) => {
    updateProject((prev) => ({
      ...prev,
      logo: {
        ...prev.logo,
        dataUrl,
        fileName,
      },
    }));
  };

  const handleRunSimpleAICreator = async ({
    videoType,
    prompt,
    audioBase64,
    audioMimeType,
  }: {
    videoType: AIVideoType;
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }) => {
    if (!hasProAccess && getAiDailyCount() >= AI_FREE_DAILY_LIMIT) {
      setRemoveAdsOpen(true);
      return;
    }
    if (!hasProAccess) {
      setAiDailyCount(incrementAiDailyCount());
    }
    setAiCreatingError(null);
    setAiCreatingStatus(t.aiStepUnderstanding);
    const savedLogo = project.logo.dataUrl || loadSavedLogo()?.dataUrl;
    const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';

    try {
      let plan: AICompositionResult;

      if (!isOnline) {
        if (!prompt.trim()) {
          throw new Error(t.enterPromptError);
        }
        plan = buildOfflineAICreatorPlan(
          prompt,
          prefs.appLanguage,
          prefs.subtitleLanguage,
          project.aspectRatio,
          Boolean(savedLogo),
          videoType,
        );
      } else {
        try {
          const res = await fetchWithRetry(
            '/api/ai/creator',
            {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                videoType,
                prompt,
                audioBase64,
                audioMimeType,
                appLanguage: prefs.appLanguage,
                defaultSubtitleLanguage: prefs.subtitleLanguage,
                preferredAspectRatio: project.aspectRatio,
                hasSavedLogo: Boolean(savedLogo),
              }),
            },
            {retries: 3, timeoutMs: 10_000},
          );
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || LIMITED_CONNECTION_MESSAGE);
          }
          const resolvedType: AIVideoType =
            data.videoType === 'motivation' ||
            data.videoType === 'ad' ||
            data.videoType === 'general' ||
            data.videoType === 'quran'
              ? data.videoType
              : videoType;

          if (resolvedType === 'quran') {
            plan = {
              videoType: 'quran',
              surahNumber: data.surahNumber,
              startAyah: data.startAyah,
              endAyah: data.endAyah,
              reciterId: data.reciterId,
              backgroundId: data.backgroundId,
              subtitleLanguage: data.subtitleLanguage,
              includeLogo: Boolean(data.includeLogo),
              filterId: data.filterId,
              effectId: data.effectId,
              transition: data.transition || 'fade',
              aspectRatio: data.aspectRatio,
              textColor: data.textColor,
              stickers: data.stickers,
              title: data.title,
              note: data.directorNote
                ? `${data.directorNote} · ${t.aiReadyToExportBanner}`
                : t.aiReadyToExportBanner,
              textAnimation: 'fade',
            };
          } else {
            const scriptLines = Array.isArray(data.scriptLines)
              ? data.scriptLines.map((l: unknown) => String(l).trim()).filter(Boolean)
              : [];
            const noteParts = [
              data.directorNote ? String(data.directorNote).trim() : '',
              data.musicMood
                ? isAr
                  ? `الموسيقى المقترحة: ${data.musicMood}`
                  : `Music mood: ${data.musicMood}`
                : '',
              data.trendingStyle ? `${data.trendingStyle}` : '',
              t.aiReadyToExportBanner,
            ].filter(Boolean);

            plan = {
              videoType: resolvedType,
              surahNumber: 1,
              startAyah: 1,
              endAyah: 1,
              reciterId: '',
              backgroundId: data.backgroundId,
              subtitleLanguage: prefs.subtitleLanguage,
              includeLogo: Boolean(data.includeLogo),
              filterId: data.filterId || 'natural',
              effectId: data.effectId || 'none',
              transition: data.transition || 'slide',
              aspectRatio: data.aspectRatio || project.aspectRatio,
              textColor: data.textColor === '#C4B5FD' || data.textColor === '#F5F5F5' ? data.textColor : '#FFFFFF',
              textAnimation: data.textAnimation || 'slide-up',
              stickers: [],
              title: data.title || data.productName || (isAr ? 'فيديو جديد' : 'New Video'),
              note: noteParts.join(' · '),
              customScriptLines: scriptLines,
              voiceOverScript:
                scriptLines.length > 0
                  ? scriptLines
                      .map((l: string) => l.trim())
                      .filter(Boolean)
                      .map((l: string) => (/[.!؟?،,:;…]$/.test(l) ? l : `${l}.`))
                      .join(' ')
                  : String(data.voiceOverScript || '').trim(),
              voiceName: data.voiceName,
              voiceStyle: data.voiceStyle,
              musicMood: data.musicMood,
              productName: data.productName,
              hook: data.hook,
              benefits: Array.isArray(data.benefits) ? data.benefits : undefined,
              cta: data.cta,
              trendingStyle: data.trendingStyle,
              captions: Array.isArray(data.captions) ? data.captions : undefined,
              hashtags: Array.isArray(data.hashtags) ? data.hashtags : undefined,
            };
          }
        } catch (err) {
          if (prompt.trim()) {
            setAiCreatingError(LIMITED_CONNECTION_MESSAGE);
            plan = buildOfflineAICreatorPlan(
              prompt,
              prefs.appLanguage,
              prefs.subtitleLanguage,
              project.aspectRatio,
              Boolean(savedLogo),
              videoType,
            );
          } else {
            throw err instanceof Error ? new Error(LIMITED_CONNECTION_MESSAGE) : err;
          }
        }
      }

      if ((plan.videoType || 'quran') === 'quran') {
        // Download & cache reciter audio offline automatically for Quran videos ONLY
        setAiCreatingStatus(t.aiStepDownloadingAudio);
        if (isOnline) {
          try {
            const reciter = getReciterById(plan.reciterId);
            const cache = 'caches' in window ? await window.caches.open('atlas-audio-v1') : null;
            const ayahPromises: Promise<void>[] = [];
            for (let a = plan.startAyah; a <= plan.endAyah; a++) {
              const audioUrl = getAyahAudioUrl(reciter, plan.surahNumber, a);
              ayahPromises.push(
                (async () => {
                  if (cache) {
                    const hit = await cache.match(audioUrl);
                    if (hit) return;
                  }
                  const resp = await fetch(audioUrl, {mode: 'no-cors'});
                  if (cache) await cache.put(audioUrl, resp);
                })().catch(() => {}),
              );
            }
            await Promise.race([
              Promise.all(ayahPromises),
              new Promise((resolve) => window.setTimeout(resolve, 3500)),
            ]);
          } catch {
            // continue cleanly even if audio CDN cache is slow
          }
        }
      } else if (isOnline && plan.voiceOverScript && plan.voiceOverScript.trim()) {
        // Auto-generate AI TTS voice-over for motivation / ad / general videos
        setAiCreatingStatus(
          isAr ? 'جارٍ توليد التعليق الصوتي بالذكاء الاصطناعي...' : 'Generating AI voice-over...',
        );
        try {
          const ttsRes = await fetchWithRetry(
            '/api/ai/tts-read',
            {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                text: plan.voiceOverScript.trim(),
                scriptLines: plan.customScriptLines,
                language: prefs.appLanguage,
                voiceName:
                  plan.voiceName ||
                  (plan.videoType === 'motivation'
                    ? 'Charon'
                    : plan.videoType === 'ad'
                      ? 'Kore'
                      : 'Zephyr'),
                style:
                  plan.voiceStyle ||
                  (plan.videoType === 'motivation'
                    ? 'Confident, inspiring, cinematic motivational narrator'
                    : plan.videoType === 'ad'
                      ? 'Energetic, persuasive, warm commercial voice-over'
                      : 'Natural, lively, friendly social media creator voice'),
              }),
            },
            {retries: 3, timeoutMs: 12_000},
          );
          if (ttsRes.ok) {
            const ttsData = (await ttsRes.json()) as {
              audioBase64?: string;
              mimeType?: string;
            };
            if (ttsData.audioBase64) {
              const binaryStr = window.atob(ttsData.audioBase64);
              const bytes = new Uint8Array(binaryStr.length);
              for (let i = 0; i < binaryStr.length; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
              }
              const wavBlob = new Blob([bytes], {type: ttsData.mimeType || 'audio/wav'});
              plan.customVoiceUrl = URL.createObjectURL(wavBlob);
              plan.customVoiceName =
                plan.videoType === 'ad'
                  ? isAr
                    ? 'تعليق صوتي للإعلان (AI)'
                    : 'AI Ad Voice-Over'
                  : plan.videoType === 'motivation'
                    ? isAr
                      ? 'تعليق صوتي تحفيزي (AI)'
                      : 'AI Motivational Voice-Over'
                    : isAr
                      ? 'تعليق صوتي (AI)'
                      : 'AI Voice-Over';
            }
          }
        } catch {
          // Keep generated script plan ready even if TTS endpoint is temporarily unavailable
        }
      }

      setAiCreatingStatus(t.aiStepBuildingVideo);
      await handleApplyAIPlan(plan);
    } catch (err: unknown) {
      setAiCreatingError(err instanceof Error ? err.message : t.enterPromptError);
    } finally {
      setAiCreatingStatus(null);
    }
  };

  const handleRunInEditorAI = async ({
    prompt,
    audioBase64,
    audioMimeType,
  }: {
    prompt: string;
    audioBase64?: string;
    audioMimeType?: string;
  }): Promise<boolean> => {
    setEditorAiError(null);
    setEditorAiApplying(true);
    const cur = projectRef.current;

    try {
      let patch: EditorAIPatch;

      if (!isOnline) {
        if (!prompt.trim()) {
          throw new Error(t.enterPromptError);
        }
        patch = buildOfflineEditorEditPatch(prompt, cur, prefs.appLanguage);
      } else {
        try {
          const res = await fetchWithRetry(
            '/api/ai/editor-assistant',
            {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                prompt,
                audioBase64,
                audioMimeType,
                appLanguage: prefs.appLanguage,
                currentState: {
                  mode: cur.mode,
                  surahNumber: cur.surahNumber,
                  reciterId: cur.reciterId,
                  backgroundId: cur.backgroundId,
                  subtitleLanguage: prefs.subtitleLanguage,
                  arabicSize: cur.textStyle.arabicSize,
                  translationSize: cur.textStyle.translationSize,
                  showTranslation: cur.textStyle.showTranslation,
                  aspectRatio: cur.aspectRatio,
                  playbackSpeed: cur.playbackSpeed,
                  filterId: cur.filterId,
                  effectId: cur.effectId,
                  hasLogo: Boolean(cur.logo?.dataUrl),
                },
              }),
            },
            {retries: 3, timeoutMs: 10_000},
          );
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || LIMITED_CONNECTION_MESSAGE);
          }
          patch = data as EditorAIPatch;
        } catch {
          setEditorAiError(LIMITED_CONNECTION_MESSAGE);
          if (prompt.trim()) {
            patch = buildOfflineEditorEditPatch(prompt, cur, prefs.appLanguage);
          } else {
            throw new Error(LIMITED_CONNECTION_MESSAGE);
          }
        }
      }

      const targetSubLang = patch.subtitleLanguage || prefs.subtitleLanguage;
      const subLangChanged = Boolean(
        patch.subtitleLanguage && patch.subtitleLanguage !== prefs.subtitleLanguage,
      );
      if (subLangChanged) {
        const nextPrefs = {...prefs, subtitleLanguage: targetSubLang};
        setPrefs(nextPrefs);
        savePreferences(nextPrefs);
      }

      const targetSurah = patch.surahNumber ?? cur.surahNumber;
      const surahMeta = getSurahByNumber(targetSurah);
      const targetStart =
        patch.startAyah !== undefined
          ? Math.max(1, Math.min(surahMeta.ayahCount, patch.startAyah))
          : patch.surahNumber && patch.surahNumber !== cur.surahNumber
            ? 1
            : cur.startAyah;
      const targetEnd =
        patch.endAyah !== undefined
          ? Math.max(targetStart, Math.min(surahMeta.ayahCount, patch.endAyah))
          : patch.surahNumber && patch.surahNumber !== cur.surahNumber
            ? Math.min(6, surahMeta.ayahCount)
            : cur.endAyah;
      const surahChanged =
        targetSurah !== cur.surahNumber ||
        targetStart !== cur.startAyah ||
        targetEnd !== cur.endAyah;

      let refreshedAyat: AyahItem[] | null = null;
      if (cur.mode === 'quran' && (subLangChanged || surahChanged)) {
        refreshedAyat = await fetchSurahAyat(
          targetSurah,
          targetSubLang,
          prefs.lowDataMode,
        );
      }

      const savedLogo = cur.logo?.dataUrl || loadSavedLogo()?.dataUrl;

      updateProject((prev) => {
        let nextSegments = prev.segments;
        let nextTrimEnd = prev.trimEndSec;

        if (refreshedAyat) {
          if (surahChanged) {
            nextSegments = buildSegmentsFromAyat(refreshedAyat, targetStart, targetEnd);
            nextTrimEnd = nextSegments[nextSegments.length - 1]?.endSec || prev.trimEndSec;
          } else {
            nextSegments = prev.segments.map((seg) => {
              const found = refreshedAyat?.find((a) => a.numberInSurah === seg.ayahNumber);
              return found ? {...seg, translation: found.translation} : seg;
            });
          }
        }

        if (patch.transition) {
          nextSegments = nextSegments.map((seg) => ({...seg, transition: patch.transition}));
        }

        const nextArabicSize = Math.max(
          16,
          Math.min(
            64,
            patch.arabicSize ??
              prev.textStyle.arabicSize + (patch.arabicSizeDelta || 0),
          ),
        );
        const nextTranslationSize = Math.max(
          10,
          Math.min(
            42,
            prev.textStyle.translationSize + (patch.translationSizeDelta || 0),
          ),
        );

        let nextLogo = prev.logo;
        if (patch.includeLogo === true) {
          nextLogo = {
            ...prev.logo,
            dataUrl: prev.logo.dataUrl || savedLogo || createDefaultAtlasLogoDataUrl(),
          };
        } else if (patch.includeLogo === false) {
          nextLogo = {...prev.logo, dataUrl: null};
        }

        return {
          ...prev,
          updatedAt: Date.now(),
          surahNumber: targetSurah,
          startAyah: targetStart,
          endAyah: targetEnd,
          reciterId: patch.reciterId ?? prev.reciterId,
          backgroundId: patch.backgroundId ?? prev.backgroundId,
          backgroundHidden: patch.backgroundId ? false : prev.backgroundHidden,
          customBackgroundUrl: patch.backgroundId ? null : prev.customBackgroundUrl,
          customBackgroundKind: patch.backgroundId ? null : prev.customBackgroundKind,
          aspectRatio: patch.aspectRatio ?? prev.aspectRatio,
          filterId: patch.filterId ?? prev.filterId,
          effectId: patch.effectId ?? prev.effectId,
          playbackSpeed: patch.playbackSpeed ?? prev.playbackSpeed,
          muted: patch.muted ?? prev.muted,
          logo: nextLogo,
          textStyle: {
            ...prev.textStyle,
            arabicSize: nextArabicSize,
            translationSize: nextTranslationSize,
            color: patch.textColor ?? prev.textStyle.color,
            glow: patch.glow ?? prev.textStyle.glow,
            showTranslation: patch.showTranslation ?? prev.textStyle.showTranslation,
          },
          segments: nextSegments,
          trimEndSec: nextTrimEnd,
        };
      });

      setAiDirectorNote(
        `${t.editorAiAppliedPrefix} ${patch.summary || patch.transcript || t.doneBtn}`,
      );
      return true;
    } catch (err: unknown) {
      setEditorAiError(err instanceof Error ? err.message : t.enterPromptError);
      return false;
    } finally {
      setEditorAiApplying(false);
    }
  };

  const toggleFavSurah = (num: number) => {
    setFavorites((prev) => {
      const exists = prev.surahs.includes(num);
      const next = {
        ...prev,
        surahs: exists ? prev.surahs.filter((s) => s !== num) : [num, ...prev.surahs],
      };
      saveFavorites(next);
      return next;
    });
  };

  const toggleFavReciter = (id: string) => {
    setFavorites((prev) => {
      const exists = prev.reciters.includes(id);
      const next = {
        ...prev,
        reciters: exists
          ? prev.reciters.filter((r) => r !== id)
          : [id, ...prev.reciters],
      };
      saveFavorites(next);
      return next;
    });
  };

  const toggleFavBackground = (id: BackgroundId) => {
    setFavorites((prev) => {
      const exists = prev.backgrounds.includes(id);
      const next = {
        ...prev,
        backgrounds: exists
          ? prev.backgrounds.filter((b) => b !== id)
          : [id, ...prev.backgrounds],
      };
      saveFavorites(next);
      return next;
    });
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-dvh-safe max-w-full overflow-x-clip bg-[#000000] text-[#FFFFFF] flex flex-col"
    >
      {/* Clean 3-Zone Top Navigation Bar (Hidden inside full-screen Editor) */}
      {screen !== 'editor' && (
        <header className="sticky top-0 z-30 pt-safe bg-[#1A1A1A] backdrop-blur-md border-b border-[#333333]">
          <div className="max-w-7xl mx-auto h-14 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-8">
            {/* Zone 1: Brand Mark + PRO + Live Connection Badge */}
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('home')}
                className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <AtlasBrandIcon size={32} />
                <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#FFC400]">
                  {t.appName}
                </span>
                {hasProAccess && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-extrabold font-mono leading-none shrink-0 transition-colors ${
                      proExpiringSoon
                        ? 'bg-red-950/80 border-red-500 text-red-300 animate-pulse'
                        : 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                    }`}
                  >
                    <span>👑</span>
                    <span>{proRemainingFullText ? `PRO ${proRemainingFullText}` : 'PRO'}</span>
                  </span>
                )}
              </button>
              <ConnectionBadge
                kind={connectionBadge}
                onRecheck={recheckConnection}
              />
            </div>

            {/* Zone 2: Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
              <button
                type="button"
                onClick={() => setScreen('home')}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  screen === 'home'
                    ? 'text-[#FFC400] border-b-2 border-[#FFC400]'
                    : 'text-[#CCCCCC] hover:text-white'
                }`}
              >
                {t.navHome}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScreen('library');
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  screen === 'library'
                    ? 'text-[#FFC400] border-b-2 border-[#FFC400]'
                    : 'text-[#CCCCCC] hover:text-white'
                }`}
              >
                {t.navLibrary}
              </button>
              <button
                type="button"
                onClick={() => {
                  setScreen('my-work');
                  void refreshDbState();
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
                  screen === 'my-work'
                    ? 'text-[#FFC400] border-b-2 border-[#FFC400]'
                    : 'text-[#CCCCCC] hover:text-white'
                }`}
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span>{prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur' ? 'أعمالي' : 'My Work'}</span>
              </button>
            </nav>

            {/* Zone 3: Clean Header Actions — Language + Settings only */}
            <div className="flex items-center gap-2 shrink-0">
              <LanguageDropdown
                appLanguage={prefs.appLanguage}
                onSelectLanguage={handleQuickSelectLanguage}
                compact
                alignEnd
              />
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="min-h-[38px] w-10 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#333333] text-xs font-semibold text-[#FFC400] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label={t.settingsTitle}
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content Workspace */}
      <main
        className={
          screen === 'editor'
            ? 'flex-1 w-full flex flex-col'
            : 'flex-1 max-w-7xl w-full mx-auto px-4 pt-5'
        }
      >
        {screen === 'home' && (
          <HomeScreen
            appLanguage={prefs.appLanguage}
            activeMode={project.mode}
            selectedSurah={project.surahNumber}
            startAyah={project.startAyah}
            endAyah={project.endAyah}
            selectedReciterId={project.reciterId}
            selectedBackgroundId={project.backgroundId}
            selectedGeneralCategory={project.generalCategory}
            favorites={favorites}
            drafts={drafts}
            savedProjects={savedProjects}
            onOpenSavedProject={(id) => {
              void (async () => {
                const loaded = await loadProjectByIdFromDb(id);
                if (loaded) {
                  resetSingleVideoProIfExported();
                  setProject(loaded);
                  projectRef.current = loaded;
                  setScreen('editor');
                }
              })();
            }}
            onDeleteSavedProject={(id) => {
              void (async () => {
                await deleteProjectFromDb(id);
                await refreshDbState();
              })();
            }}
            isAdFree={hasProAccess}
            hasProAccess={hasProAccess}
            isOnline={isOnline}
            connectionQuality={connectionQuality}
            lowDataMode={prefs.lowDataMode}
            onToggleLowData={(val) => {
              const next = {...prefs, lowDataMode: val};
              setPrefs(next);
              savePreferences(next);
            }}
            smartDownloadTask={smartDownloadTask}
            offlineRegistry={offlineRegistry}
            onStartSmartDownload={startSmartDownload}
            onPauseSmartDownload={pauseSmartDownload}
            onResumeSmartDownload={resumeSmartDownload}
            savedLogoDataUrl={project.logo.dataUrl}
            aiCreatingStatus={aiCreatingStatus}
            aiCreatingError={aiCreatingError}
            onSelectMode={handleSelectMode}
            onSelectSurah={handleSelectSurah}
            onSelectReciter={handleSelectReciter}
            onSelectBackground={handleSelectBackground}
            onSelectGeneralCategory={handleSelectGeneralCategory}
            onUploadGeneralMedia={handleUploadGeneralMedia}
            onUploadGeneralMediaBatch={(files) => {
              void handleUploadGeneralMediaBatch(files);
            }}
            onToggleFavSurah={toggleFavSurah}
            onToggleFavReciter={toggleFavReciter}
            onOpenAIModal={() => setAiModalOpen(true)}
            onOpenAICreateScreen={() => setScreen('ai-create')}
            onLaunchEditor={() => setScreen('editor')}
            onApplyTemplate={handleApplyTemplate}
            onLoadDraft={(draft) => {
              resetSingleVideoProIfExported();
              setProject(normalizeProject(draft));
              setScreen('editor');
            }}
            onDeleteDraft={(id) => setDrafts(deleteDraft(id))}
            onOpenRemoveAds={() => setRemoveAdsOpen(true)}
            onRunSimpleAICreator={handleRunSimpleAICreator}
            onUploadHomeLogo={handleUploadHomeLogo}
            onSelectLanguage={handleQuickSelectLanguage}
            onOpenLibrary={() => setScreen('library')}
          />
        )}

        {screen === 'ai-create' && (
          <AICreateScreen
            appLanguage={prefs.appLanguage}
            isOnline={isOnline}
            isConnectionLimited={isConnectionLimited}
            onRecheckConnection={recheckConnection}
            savedLogoDataUrl={project.logo.dataUrl}
            aiCreatingStatus={aiCreatingStatus}
            aiCreatingError={aiCreatingError}
            hasProAccess={hasProAccess}
            aiDailyCount={aiDailyCount}
            aiDailyLimit={AI_FREE_DAILY_LIMIT}
            onOpenProModal={() => setRemoveAdsOpen(true)}
            onBackHome={() => setScreen('home')}
            onUploadHomeLogo={handleUploadHomeLogo}
            onRunSimpleAICreator={handleRunSimpleAICreator}
            onOpenAIModal={() => {
              if (!hasProAccess) {
                setRemoveAdsOpen(true);
                return;
              }
              setAiModalOpen(true);
            }}
          />
        )}

        {screen === 'editor' && (
          <EditorScreen
            project={project}
            appLanguage={prefs.appLanguage}
            lowDataMode={prefs.lowDataMode}
            isOnline={isOnline}
            connectionQuality={connectionQuality}
            connectionBadge={connectionBadge}
            isConnectionLimited={isConnectionLimited}
            onRecheckConnection={recheckConnection}
            lastAutoSaveAt={lastAutoSaveAt}
            aiNote={aiDirectorNote}
            editorAiApplying={editorAiApplying}
            editorAiError={editorAiError}
            onApplyInEditorAI={handleRunInEditorAI}
            isAdFree={hasProAccess}
            unlockedProRewards={hasProAccess}
            unlocked4KFree={monetization.unlocked4KFree}
            isProActive={hasProAccess}
            isPermanentPro={monetization.isAdFree}
            proSingleVideoActive={monetization.proSingleVideoActive}
            proAdsWatchedCount={monetization.adsWatchedCount}
            proRemainingShortText={proRemainingShortText}
            proExpiringSoon={proExpiringSoon}
            bgExportJob={bgExportJob}
            onStartBackgroundExport={startBackgroundExport}
            onOpenReadyExportModal={() => setReadyVideoModalOpen(true)}
            onUpdateProject={updateProject}
            onBackHome={() => {
              resetSingleVideoProIfExported();
              if (bgExportJob.status === 'running') {
                setBgExportJob((prev) => ({...prev, minimized: true}));
              }
              setScreen('home');
            }}
            onWatchRewardedAd={() => setRewardedOpen(true)}
            onWatchRewarded4K={() => setRewarded4KOpen(true)}
            onOpenRemoveAds={() => setRemoveAdsOpen(true)}
            onStartNewVideo={resetSingleVideoProIfExported}
            onSaveProject={() => {
              const snapshot = {...projectRef.current, updatedAt: Date.now()};
              void persistProjectToDb(snapshot, true);
            }}
            openExportSignal={openExportSignal}
            onExportSuccess={markSingleVideoExported}
          />
        )}

        {screen === 'library' && (
          <LibraryScreen
            appLanguage={prefs.appLanguage}
            activeTab={libraryTab}
            selectedReciterId={project.reciterId}
            selectedBackgroundId={project.backgroundId}
            favorites={favorites}
            isAdFree={hasProAccess}
            hasProAccess={hasProAccess}
            onChangeTab={setLibraryTab}
            onUseReciter={(id) => {
              handleSelectReciter(id);
              setScreen('editor');
            }}
            onUseBackground={(id) => {
              handleSelectBackground(id);
              setScreen('editor');
            }}
            onUseSurah={(num) => {
              const s = getSurahByNumber(num);
              handleSelectSurah(num, 1, Math.min(6, s.ayahCount));
              setScreen('editor');
            }}
            onApplyTemplate={handleApplyTemplate}
            onToggleFavReciter={toggleFavReciter}
            onToggleFavBackground={toggleFavBackground}
            onToggleFavSurah={toggleFavSurah}
            onOpenRemoveAds={() => setRemoveAdsOpen(true)}
          />
        )}
        {screen === 'my-work' && (
          <MyWorkScreen
            appLanguage={prefs.appLanguage}
            projects={savedProjects}
            exportsHistory={exportsHistory}
            storageUsage={storageUsage}
            storageWarning={storageWarning}
            onDismissStorageWarning={() => setStorageWarning(null)}
            onOpenProject={(id) => {
              void (async () => {
                const loaded = await loadProjectByIdFromDb(id);
                if (loaded) {
                  resetSingleVideoProIfExported();
                  setProject(loaded);
                  projectRef.current = loaded;
                  setScreen('editor');
                }
              })();
            }}
            onExportProject={(id) => {
              void (async () => {
                const loaded = await loadProjectByIdFromDb(id);
                if (loaded) {
                  resetSingleVideoProIfExported();
                  setProject(loaded);
                  projectRef.current = loaded;
                  setOpenExportSignal((n) => n + 1);
                  setScreen('editor');
                }
              })();
            }}
            onRenameProject={async (id, newTitle) => {
              const res = await renameProjectInDb(id, newTitle);
              if (res.ok && projectRef.current.id === id) {
                setProject((prev) => ({...prev, title: newTitle.trim()}));
              } else if (res.quotaExceeded) {
                const isAr = prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur';
                setStorageWarning(
                  isAr ? 'مساحة التخزين ممتلئة.' : 'Storage is full.',
                );
              }
              await refreshDbState();
            }}
            onDeleteProject={async (id) => {
              await deleteProjectFromDb(id);
              await refreshDbState();
            }}
            onDeleteExport={async (id) => {
              await deleteExportFromDb(id);
              await refreshDbState();
            }}
            onGoCreate={() => setScreen('editor')}
            firebaseConfigured={isFirebaseConfigured}
            cloudUser={cloudUser}
            lastCloudSyncAt={lastCloudSyncAt}
            cloudSyncBusy={cloudSyncBusy}
            cloudSyncStatusMsg={cloudSyncStatusMsg}
            onSyncNow={handleCloudSyncNow}
            onRestoreFromCloud={handleRestoreFromCloud}
            onSignInGoogle={handleCloudSignInGoogle}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}
      </main>

      {/* Non-blocking Storage Quota Warning Toast (outside My Work page) */}
      {storageWarning && screen !== 'my-work' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md rounded-2xl bg-red-950/95 border border-red-400/60 px-4 py-3 shadow-2xl flex items-start gap-2.5 text-xs text-red-100">
          <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
          <span className="flex-1 font-semibold">{storageWarning}</span>
          <button
            type="button"
            onClick={() => setStorageWarning(null)}
            className="text-red-200 hover:text-white shrink-0 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile PWA Install Banner ("ثبت التطبيق") */}
      {screen !== 'editor' && (
        <MobileInstallBanner appLanguage={prefs.appLanguage} />
      )}

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar: [الرئيسية] [المحرر] [أعمالي] [الإعدادات] */}
      {screen !== 'editor' && (
        <nav
          aria-label={t.appName}
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 min-h-[68px] pb-safe bg-[#1A1A1A] backdrop-blur-md border-t border-[#333333] grid grid-cols-4 items-center px-1"
        >
          <button
            type="button"
            onClick={() => setScreen('home')}
            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl active:scale-95 transition-transform cursor-pointer ${
              screen === 'home' ? 'text-[#FFC400]' : 'text-[#888888]'
            }`}
          >
            {screen === 'home' && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FFC400]" />
            )}
            <HomeIcon className="w-5 h-5" />
            <span className="text-xs font-bold truncate max-w-full px-1">
              {prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur' ? 'الرئيسية' : t.navHome}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('editor')}
            className="relative min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl text-[#888888] active:scale-95 transition-transform cursor-pointer"
          >
            <Film className="w-5 h-5" />
            <span className="text-xs font-bold truncate max-w-full px-1">
              {prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur' ? 'المحرر' : t.navEditor}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScreen('my-work');
              void refreshDbState();
            }}
            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl active:scale-95 transition-transform cursor-pointer ${
              screen === 'my-work' ? 'text-[#FFC400]' : 'text-[#888888]'
            }`}
          >
            {screen === 'my-work' && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FFC400]" />
            )}
            <FolderOpen className="w-5 h-5" />
            <span className="text-xs font-bold truncate max-w-full px-1">
              {prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur' ? 'أعمالي' : 'My Work'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl active:scale-95 transition-transform cursor-pointer ${
              settingsOpen ? 'text-[#FFC400]' : 'text-[#888888]'
            }`}
          >
            {settingsOpen && (
              <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-full bg-[#FFC400]" />
            )}
            <Settings className="w-5 h-5" />
            <span className="text-xs font-bold truncate max-w-full px-1">
              {prefs.appLanguage === 'ar' || prefs.appLanguage === 'ur' ? 'الإعدادات' : t.settingsTitle}
            </span>
          </button>
        </nav>
      )}

      {/* AI Video Maker Modal */}
      <AIVideoModal
        open={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        appLanguage={prefs.appLanguage}
        isOnline={isOnline}
        onApplyPlan={handleApplyAIPlan}
      />

      {/* Settings Drawer (App Language + Independent Subtitle Language) */}
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        appLanguage={prefs.appLanguage}
        subtitleLanguage={prefs.subtitleLanguage}
        lowDataMode={prefs.lowDataMode}
        isOnline={isOnline}
        connectionQuality={connectionQuality}
        smartDownloadTask={smartDownloadTask}
        offlineRegistry={offlineRegistry}
        isAdFree={hasProAccess}
        onChangeAppLanguage={(lang) => {
          const next = {...prefs, appLanguage: lang};
          setPrefs(next);
          savePreferences(next);
        }}
        onChangeSubtitleLanguage={(lang) => {
          const next = {...prefs, subtitleLanguage: lang};
          setPrefs(next);
          savePreferences(next);
          syncAyatForProject(
            project.surahNumber,
            project.startAyah,
            project.endAyah,
            lang,
            prefs.lowDataMode,
          );
        }}
        onToggleLowData={(val) => {
          const next = {...prefs, lowDataMode: val};
          setPrefs(next);
          savePreferences(next);
        }}
        onStartSmartDownload={startSmartDownload}
        onPauseSmartDownload={pauseSmartDownload}
        onResumeSmartDownload={resumeSmartDownload}
        onOpenRemoveAds={() => setRemoveAdsOpen(true)}
        onOpenLegal={openLegalPage}
        firebaseConfigured={isFirebaseConfigured}
        cloudUser={cloudUser}
        lastCloudSyncAt={lastCloudSyncAt}
        cloudSyncBusy={cloudSyncBusy}
        cloudSyncStatusMsg={cloudSyncStatusMsg}
        onSignInGoogle={handleCloudSignInGoogle}
        onSignInAnonymous={handleCloudSignInAnonymous}
        onSignOut={handleCloudSignOut}
        onSyncNow={handleCloudSyncNow}
        onRestoreFromCloud={handleRestoreFromCloud}
      />

      {/* AdMob Interstitial, Rewarded & Remove Ads Pro Modals */}
      <InterstitialAdModal
        open={interstitialOpen}
        appLanguage={prefs.appLanguage}
        isAdFree={hasProAccess}
        customNotice={interstitialNotice}
        onClose={closeInterstitialAndResume}
        onOpenRemoveAds={() => setRemoveAdsOpen(true)}
      />

      <RewardedAdModal
        open={rewardedOpen}
        appLanguage={prefs.appLanguage}
        adsWatchedCount={monetization.adsWatchedCount}
        proSingleVideoActive={monetization.proSingleVideoActive}
        isOnline={isOnline}
        isConnectionLimited={isConnectionLimited}
        onRecheckConnection={recheckConnection}
        onClose={() => setRewardedOpen(false)}
        onRewardWatched={() => {
          const now = Date.now();
          setProNow(now);
          setMonetization((prev) => {
            const nextCount = prev.adsWatchedCount + 1;
            const next: MonetizationState =
              nextCount >= 3
                ? addStackedProHours(prev, PRO_2H_MS, now)
                : {
                    ...prev,
                    adsWatchedCount: nextCount,
                  };
            if (nextCount >= 3) {
              setProFiveMinBannerOpen(false);
              proWarnedExpiryRef.current = null;
            }
            saveMonetization(next);
            return next;
          });
        }}
        onOpenRemoveAds={() => setRemoveAdsOpen(true)}
      />

      <Rewarded4KModal
        open={rewarded4KOpen}
        appLanguage={prefs.appLanguage}
        onClose={() => setRewarded4KOpen(false)}
        onUnlocked4K={() => {
          setMonetization((prev) => {
            const next: MonetizationState = {
              ...prev,
              unlocked4KFree: true,
            };
            saveMonetization(next);
            return next;
          });
        }}
        onOpenRemoveAds={() => setRemoveAdsOpen(true)}
      />

      <RemoveAdsModal
        open={removeAdsOpen}
        appLanguage={prefs.appLanguage}
        isAdFree={monetization.isAdFree}
        proSingleVideoActive={monetization.proSingleVideoActive}
        adsWatchedCount={monetization.adsWatchedCount}
        proRemainingText={proRemainingFullText}
        isExpiringSoon={proExpiringSoon}
        onClose={() => setRemoveAdsOpen(false)}
        onWatchRewardedAd={() => setRewardedOpen(true)}
        onProVerified={(entitlement) => {
          const next: MonetizationState = {
            ...monetization,
            isAdFree: true,
            unlockedProRewards: true,
            unlocked4KFree: true,
            proSingleVideoActive: false,
            proSingleVideoExported: false,
            proExpiresAt: null,
            subscriptionPlan: entitlement.subscriptionPlan || monetization.subscriptionPlan || null,
            adsWatchedCount: 0,
            billingSource: entitlement.billingSource,
            proProductId: entitlement.productId,
            purchaseToken: entitlement.purchaseToken,
            proVerifiedAt: Date.now(),
          };
          setProFiveMinBannerOpen(false);
          setMonetization(next);
          saveMonetization(next);
          if (cloudUserRef.current?.uid) {
            void syncProToCloud(cloudUserRef.current.uid, next);
          }
        }}
        onOpenLegal={openLegalPage}
      />

      {/* Legal Pages: Privacy Policy, Terms & Conditions, Delete Account / Data */}
      <LegalModal
        open={legalModalOpen}
        initialTab={legalTab}
        appLanguage={prefs.appLanguage}
        onClose={() => setLegalModalOpen(false)}
        onDeleteAllData={handleDeleteAllUserData}
      />

      {/* Persistent In-App Background Progress & Ready Video Notification Banner */}
      {((bgExportJob.status === 'running' && bgExportJob.minimized) ||
        (bgExportJob.status === 'done' && !readyVideoModalOpen && Boolean(bgExportJob.resultUrl))) && (
        <div className="fixed top-3 inset-x-3 z-[95] flex justify-center pointer-events-none">
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (bgExportJob.status === 'done') {
                if (pendingPostExportAdRef.current) {
                  pendingPostExportAdRef.current = false;
                  pendingAfterAdRef.current = () => setReadyVideoModalOpen(true);
                  setInterstitialNotice(t.postExportAdNotice);
                  setInterstitialOpen(true);
                } else {
                  setReadyVideoModalOpen(true);
                }
              } else {
                setBgExportJob((prev) => ({...prev, minimized: false}));
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (bgExportJob.status === 'done') {
                  if (pendingPostExportAdRef.current) {
                    pendingPostExportAdRef.current = false;
                    pendingAfterAdRef.current = () => setReadyVideoModalOpen(true);
                    setInterstitialNotice(t.postExportAdNotice);
                    setInterstitialOpen(true);
                  } else {
                    setReadyVideoModalOpen(true);
                  }
                } else {
                  setBgExportJob((prev) => ({...prev, minimized: false}));
                }
              }
            }}
            className={`pointer-events-auto w-full max-w-md rounded-2xl px-4 py-3 shadow-2xl border backdrop-blur-md flex items-center gap-3 cursor-pointer transition-transform active:scale-[0.99] ${
              bgExportJob.status === 'done'
                ? 'bg-[#0C3C2A]/95 border-[#FFC400] text-white'
                : 'bg-[#08251A]/95 border-[#FFC400]/60 text-white'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                bgExportJob.status === 'done'
                  ? 'bg-[#FFC400] text-[#000000]'
                  : 'bg-[#2E2A12] text-[#FFC400]'
              }`}
            >
              {bgExportJob.status === 'done' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <Loader2 className="w-5 h-5 animate-spin" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-extrabold text-[#FFC400] truncate">
                  {bgExportJob.status === 'done'
                    ? t.bgExportReadyNotification
                    : t.bgExportRunningBanner.replace(
                        '{pct}',
                        String(bgExportJob.progress),
                      )}
                </p>
                {bgExportJob.status === 'running' && (
                  <span className="text-xs font-mono font-bold text-white shrink-0">
                    {bgExportJob.progress}%
                  </span>
                )}
              </div>
              {bgExportJob.status === 'running' ? (
                <div className="space-y-1">
                  {bgExportJob.stageLabel && (
                    <p className="text-[11px] font-semibold text-white/85 truncate">
                      {bgExportJob.stageLabel}
                    </p>
                  )}
                  <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] transition-all duration-200"
                      style={{width: `${bgExportJob.progress}%`}}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#CCCCCC] truncate flex items-center gap-1">
                  <Bell className="w-3 h-3 text-[#FFC400] shrink-0" />
                  <span>
                    {bgExportJob.projectTitle} · {bgExportJob.format.toUpperCase()} · {bgExportJob.resolution} · {bgExportJob.fps}fps
                  </span>
                </p>
              )}
            </div>

            {bgExportJob.status === 'done' && (
              <button
                type="button"
                aria-label={t.doneBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  setBgExportJob(INITIAL_BG_EXPORT_JOB);
                }}
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Global Export Progress Overlay (Runs uninterrupted even when minimized or tabbed away) */}
      {bgExportJob.status === 'running' && !bgExportJob.minimized && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.exportingWaitTitle}
        >
          <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1A1A1A] to-[#000000] border border-[#FFC400]/50 p-6 pb-safe space-y-4 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-[#FFC400] animate-spin" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm sm:text-base font-extrabold text-white">
                {t.exportingWaitTitle}
              </h3>
              {bgExportJob.stageLabel && (
                <p className="text-xs font-bold text-[#FFC400]">
                  {bgExportJob.stageLabel}
                </p>
              )}
              <p className="text-xs font-mono text-[#CCCCCC] uppercase">
                {bgExportJob.format} · {bgExportJob.resolution} · {bgExportJob.fps}fps · {bgExportJob.aspectRatio}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-[#FFC400] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{formatRemainingExportTime(bgExportJob.remainingSec)}</span>
                </span>
                <span className="font-mono text-[#FFC400] text-sm">
                  {bgExportJob.progress}%
                </span>
              </div>
              <div className="w-full h-3.5 rounded-full bg-black/60 overflow-hidden border border-[#333333]">
                <div
                  className="h-full bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] transition-all duration-200"
                  style={{width: `${bgExportJob.progress}%`}}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBgExportJob((prev) => ({...prev, minimized: true}))}
              className="w-full min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 border border-[#333333] text-xs font-bold text-[#FFC400] cursor-pointer"
            >
              {t.continueInBackgroundBtn}
            </button>
          </div>
        </div>
      )}

      {/* Global Export Error Banner (Ensures audio merge errors are never missed or silent) */}
      {bgExportJob.status === 'error' && bgExportJob.error && (
        <div
          className="fixed top-3 inset-x-3 z-[97] flex justify-center pointer-events-none"
          role="alert"
        >
          <div className="pointer-events-auto w-full max-w-md rounded-2xl px-4 py-3 shadow-2xl border border-red-400/50 bg-red-950/95 text-red-100 flex items-start gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-extrabold text-red-200">
                {t.exportTool}
              </p>
              <p className="text-xs text-red-100/90 break-words">
                {bgExportJob.error}
              </p>
            </div>
            <button
              type="button"
              aria-label={t.doneBtn}
              onClick={() => setBgExportJob(INITIAL_BG_EXPORT_JOB)}
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Ready Video Modal (Opened automatically on completion or directly on Notification tap) */}
      {readyVideoModalOpen && bgExportJob.status === 'done' && bgExportJob.resultUrl && (
        <div
          onClick={() => setReadyVideoModalOpen(false)}
          className="fixed inset-0 z-[96] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.readyVideoModalTitle}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1A1A1A] to-[#000000] border border-[#FFC400]/60 p-5 pb-safe space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FFC400] text-[#000000] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-extrabold text-[#FFC400] truncate">
                    {t.readyVideoModalTitle}
                  </h3>
                  <p className="text-[11px] text-[#CCCCCC] truncate">
                    {bgExportJob.projectTitle} · {bgExportJob.format.toUpperCase()} · {bgExportJob.resolution} · {bgExportJob.fps}fps
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label={t.doneBtn}
                onClick={() => setReadyVideoModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden bg-black border border-[#333333] max-h-[42vh] flex items-center justify-center">
              <video
                src={bgExportJob.resultUrl}
                controls
                playsInline
                className="w-full max-h-[42vh] object-contain"
              />
            </div>

            <a
              href={bgExportJob.resultUrl}
              download={`${(bgExportJob.projectTitle || 'Atlas_Video').replace(/\s+/g, '_')}_${bgExportJob.resolution}_${bgExportJob.fps}fps.${bgExportJob.format}`}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>{bgExportJob.format === 'webm' ? t.downloadWebmBtn : t.downloadMp4Btn}</span>
            </a>

            <div className="rounded-xl bg-[#1A1A1A] border border-[#333333] p-3 space-y-2">
              <p className="text-xs font-bold text-[#FFC400] flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                <span>{t.directShareTitle}</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['TikTok', 'YouTube', 'Instagram', 'WhatsApp'] as const).map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => handleDirectShareReadyVideo(plat)}
                    className="min-h-[36px] px-2 rounded-lg bg-[#222222] hover:bg-[#222222] border border-[#333333] text-xs font-bold text-white flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3 h-3 text-[#FFC400]" />
                    <span>{plat}</span>
                  </button>
                ))}
              </div>
              {readyShareFeedback && (
                <p className="text-[11px] text-[#CCCCCC] font-medium">
                  {readyShareFeedback}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5-Minute Remaining PRO Warning Banner (red blinking notification) */}
      {proFiveMinBannerOpen && proExpiringSoon && (
        <div
          dir="rtl"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[90] w-[94%] max-w-md rounded-2xl bg-red-950/95 border-2 border-red-500 px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-2.5 animate-pulse"
          role="alert"
        >
          <button
            type="button"
            onClick={() => {
              setProFiveMinBannerOpen(false);
              setRewardedOpen(true);
            }}
            className="flex-1 text-start text-xs font-extrabold text-red-100 leading-snug cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>تبقّى 5 دقائق في PRO، شاهد 3 إعلانات لإضافة ساعتين</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setProFiveMinBannerOpen(false)}
            aria-label="إغلاق التنبيه"
            className="w-7 h-7 rounded-lg bg-red-900/70 hover:bg-red-800 text-red-100 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Persistent Fixed Navigation Buttons (hidden on mobile editor to keep thumb zone clean, and hidden during ads) */}
      {!interstitialOpen && !rewardedOpen && !rewarded4KOpen && (
        <div className={screen === 'editor' ? 'hidden md:block' : 'block'}>
          <FixedNavOverlay
            appLanguage={prefs.appLanguage}
            hasBottomTabBar={screen !== 'editor' && !anyModalOpen}
            topOffsetClass={
              anyModalOpen
                ? 'top-3'
                : screen === 'editor'
                  ? !hasProAccess
                    ? 'top-[96px]'
                    : 'top-14'
                  : 'top-16'
            }
            onHome={handleGlobalHome}
            onNext={handleGlobalNext}
            onBack={handleGlobalBack}
          />
        </div>
      )}
    </div>
  );
}
