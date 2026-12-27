import React, {useState} from 'react';
import {
  Cloud,
  CloudDownload,
  CloudOff,
  Crown,
  Download,
  FileText,
  Globe,
  HardDrive,
  Loader2,
  LogIn,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {getUIStrings, LANGUAGES} from '../data/i18n';
import {getLegalCopy, type LegalTab} from '../data/legalContent';
import {BUNDLED_SURAH_AYAT, fetchSurahAyat} from '../data/surahs';
import {type ConnectionQuality, usePWAInstall} from '../hooks/usePWA';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import type {CloudUser} from '../services/cloudSync';
import type {LanguageCode} from '../types/atlas';
import type {SavedOfflineRegistry, SmartDownloadTaskState} from '../utils/smartDownloadManager';
import {estimateOfflineStorageKB} from '../utils/storage';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  appLanguage: LanguageCode;
  subtitleLanguage: LanguageCode;
  lowDataMode: boolean;
  isOnline: boolean;
  connectionQuality?: ConnectionQuality;
  smartDownloadTask?: SmartDownloadTaskState | null;
  offlineRegistry?: SavedOfflineRegistry;
  isAdFree?: boolean;
  onChangeAppLanguage: (lang: LanguageCode) => void;
  onChangeSubtitleLanguage: (lang: LanguageCode) => void;
  onToggleLowData: (val: boolean) => void;
  onStartSmartDownload?: (audioOnly: boolean) => void;
  onPauseSmartDownload?: () => void;
  onResumeSmartDownload?: () => void;
  onOpenRemoveAds?: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  firebaseConfigured?: boolean;
  cloudUser?: CloudUser | null;
  lastCloudSyncAt?: number | null;
  cloudSyncBusy?: boolean;
  cloudSyncStatusMsg?: string | null;
  onSignInGoogle?: () => Promise<void>;
  onSignInAnonymous?: () => Promise<void>;
  onSignOut?: () => Promise<void>;
  onSyncNow?: () => Promise<void>;
  onRestoreFromCloud?: () => Promise<void>;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  onClose,
  appLanguage,
  subtitleLanguage,
  lowDataMode,
  isOnline,
  connectionQuality = isOnline ? 'wifi' : 'offline',
  smartDownloadTask = null,
  offlineRegistry,
  isAdFree = false,
  onChangeAppLanguage,
  onChangeSubtitleLanguage,
  onToggleLowData,
  onStartSmartDownload,
  onPauseSmartDownload,
  onResumeSmartDownload,
  onOpenRemoveAds,
  onOpenLegal,
  firebaseConfigured = false,
  cloudUser = null,
  lastCloudSyncAt = null,
  cloudSyncBusy = false,
  cloudSyncStatusMsg = null,
  onSignInGoogle,
  onSignInAnonymous,
  onSignOut,
  onSyncNow,
  onRestoreFromCloud,
}) => {
  const t = getUIStrings(appLanguage);
  const legal = getLegalCopy(appLanguage);
  const isAr = appLanguage === 'ar' || appLanguage === 'ur';
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const formattedLastSync = lastCloudSyncAt
    ? new Date(lastCloudSyncAt).toLocaleString(isAr ? 'ar-MA' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : isAr
      ? 'لم تتم المزامنة بعد'
      : 'Not synced yet';
  const [showIOSHint, setShowIOSHint] = useState(false);
  const [cachingProgress, setCachingProgress] = useState<string | null>(null);
  const [cacheKB, setCacheKB] = useState(() => estimateOfflineStorageKB());

  const swipe = useSwipeSheet(onClose);

  if (!open) return null;

  const smartPct =
    smartDownloadTask && smartDownloadTask.totalSteps > 0
      ? Math.min(100, Math.round((smartDownloadTask.doneSteps / smartDownloadTask.totalSteps) * 100))
      : 0;

  const handleDownloadOfflinePack = async () => {
    setCachingProgress(t.downloadingSurahs);
    const essentials = [1, 18, 19, 36, 55, 67, 87, 93, 94, 97, 103, 112, 113, 114];
    for (const s of essentials) {
      await fetchSurahAyat(s, subtitleLanguage, false);
    }
    setCacheKB(estimateOfflineStorageKB());
    setCachingProgress(t.cacheReadyMsg);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={swipe.sheetStyle}
        className="w-full sm:max-w-lg bg-[#1A1A1A] border border-[#FFC400]/25 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92dvh] pb-safe flex flex-col overflow-hidden"
      >
        <div
          {...swipe.handleProps}
          className="sm:hidden pt-3 pb-2 flex justify-center touch-none cursor-grab"
        >
          <div className="w-12 h-1.5 rounded-full bg-white/30" />
        </div>

        <div
          {...swipe.handleProps}
          className="flex items-center justify-between px-5 py-3.5 border-b border-[#333333] touch-none"
        >
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-[#FFC400]" />
            <h2 className="text-base font-semibold text-white">{t.settingsTitle}</h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#CCCCCC] hover:text-white hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Cloud Account & Sync Status (Firebase) */}
          <div className="rounded-2xl bg-[#000000] border border-[#FFC400]/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                {firebaseConfigured ? (
                  <Cloud className="w-4 h-4 text-[#FFC400]" />
                ) : (
                  <CloudOff className="w-4 h-4 text-[#CCCCCC]" />
                )}
                <span>{isAr ? 'الحساب والمزامنة السحابية' : 'Account & Cloud Sync'}</span>
              </div>
              {cloudUser && (
                <button
                  type="button"
                  disabled={cloudSyncBusy}
                  onClick={() => void onSignOut?.()}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3 h-3" />
                  <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
                </button>
              )}
            </div>

            {!firebaseConfigured ? (
              <p className="text-xs text-[#CCCCCC] leading-relaxed">
                {isAr
                  ? 'يعمل التطبيق الآن أوفلاين 100% باستخدام IndexedDB. أضف مفاتيح Firebase لتفعيل المزامنة السحابية.'
                  : 'Running 100% offline with IndexedDB. Add Firebase keys to enable cloud sync.'}
              </p>
            ) : !cloudUser ? (
              <div className="space-y-2">
                <p className="text-xs text-[#CCCCCC] leading-relaxed">
                  {isAr
                    ? 'سجّل الدخول لحفظ نسخة احتياطية من مشاريعك وحالة PRO في السحابة واسترجاعها على أي هاتف جديد.'
                    : 'Sign in to back up your projects and PRO status to the cloud and restore on any new phone.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={() => void onSignInGoogle?.()}
                    className="min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 disabled:opacity-60"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تسجيل الدخول بـ Google' : 'Sign in with Google'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={() => void onSignInAnonymous?.()}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#333333] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#FFC400]" />
                    <span>{isAr ? 'دخول مجهول (ضيف)' : 'Anonymous Sign-In'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 rounded-xl bg-[#1A1A1A] border border-[#333333] p-2.5">
                  {cloudUser.photoURL ? (
                    <img
                      src={cloudUser.photoURL}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#FFC400]/50"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#2E2A12] border border-[#FFC400]/50 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4 text-[#FFC400]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-white truncate">
                      {cloudUser.displayName || (isAr ? 'حساب ضيف (مجهول)' : 'Guest Account')}
                    </p>
                    <p className="text-[11px] text-[#CCCCCC] truncate">
                      {cloudUser.email || `UID: ${cloudUser.uid.slice(0, 10)}...`}
                    </p>
                  </div>
                </div>

                <div className="text-[11px] font-semibold text-[#FFC400] flex items-center gap-1.5">
                  {cloudSyncBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {isAr
                      ? `حالة المزامنة: آخر مزامنة ${formattedLastSync}`
                      : `Sync status: last sync ${formattedLastSync}`}
                  </span>
                </div>

                {cloudSyncStatusMsg && (
                  <p className="text-[11px] text-[#CCCCCC]">{cloudSyncStatusMsg}</p>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={() => void onSyncNow?.()}
                    className="min-h-[40px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#2F214C] border border-[#FFC400]/45 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncBusy ? 'animate-spin' : ''}`} />
                    <span className="truncate">{isAr ? 'مزامنة سحابية' : 'Sync Now'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={() => void onRestoreFromCloud?.()}
                    className="min-h-[40px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#333333] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CloudDownload className="w-3.5 h-3.5 text-[#FFC400]" />
                    <span className="truncate">{isAr ? 'استرجاع أعمالي' : 'Restore Works'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* App Language: All 10 Languages with Flags */}
          <div>
            <label className="block text-xs font-semibold text-[#FFC400] mb-2">
              {t.appLanguage}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={`app-${lang.code}`}
                  type="button"
                  onClick={() => onChangeAppLanguage(lang.code)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-start text-xs font-medium border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    appLanguage === lang.code
                      ? 'bg-[#2E2A12] border-[#FFC400] text-white'
                      : 'bg-[#000000] border-[#333333] text-[#CCCCCC] hover:border-white/25'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-base leading-none shrink-0" aria-hidden="true">
                      {lang.flag}
                    </span>
                    <span className="truncate">{lang.nativeName}</span>
                  </span>
                  <span className="text-[10px] text-[#CCCCCC] shrink-0">{lang.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Subtitle Translation Language */}
          <div>
            <label className="block text-xs font-semibold text-[#FFC400] mb-2">
              {t.subtitleLanguage} · {t.subtitleLanguageDesc}
            </label>
            <select
              value={subtitleLanguage}
              onChange={(e) => onChangeSubtitleLanguage(e.target.value as LanguageCode)}
              className="w-full min-h-[46px] rounded-xl bg-[#000000] border border-[#333333] px-3.5 text-sm text-white focus:outline-none focus:border-[#FFC400]"
            >
              {LANGUAGES.map((lang) => (
                <option key={`sub-${lang.code}`} value={lang.code}>
                  {lang.flag} {lang.nativeName} — {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* Low Data Mode & 3G/4G Optimization */}
          <div className="rounded-2xl bg-[#000000] border border-[#333333] p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Download className="w-5 h-5 text-[#FFC400] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-white">{t.lowDataMode}</p>
                <p className="text-xs text-[#CCCCCC] mt-0.5">{t.downloadAudioOnlyBtn}</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={lowDataMode}
              onClick={() => onToggleLowData(!lowDataMode)}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 ${
                lowDataMode ? 'bg-[#FFC400]' : 'bg-white/15'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-[#000000] transition-transform ${
                  lowDataMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Offline Pack, Smart Download & Footprint */}
          <div className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <HardDrive className="w-4 h-4 text-[#FFC400]" />
                <span className="text-sm font-semibold text-white">
                  {t.offlineCacheTitle}
                </span>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#CCCCCC]">
                {cacheKB} KB · {Object.keys(BUNDLED_SURAH_AYAT).length} {t.bundledShort}
              </span>
            </div>

            <p className="text-[11px] text-[#CCCCCC] font-semibold">
              {t.appLightweightBadge}
            </p>

            {smartDownloadTask &&
              (smartDownloadTask.status === 'downloading' ||
                smartDownloadTask.status === 'paused') && (
                <div className="rounded-xl bg-[#1A1A1A] border border-[#FFC400]/30 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-white font-semibold">
                      {smartDownloadTask.status === 'paused'
                        ? t.downloadPauseBtn
                        : `${t.downloadingAudioLabel} (${smartPct}%)`}
                    </span>
                    {smartDownloadTask.status === 'downloading' ? (
                      <button
                        type="button"
                        onClick={onPauseSmartDownload}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Pause className="w-3 h-3" />
                        <span>{t.downloadPauseBtn}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onResumeSmartDownload}
                        className="px-2 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{t.downloadResumeBtn}</span>
                      </button>
                    )}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                    <div
                      className="h-full bg-[#FFC400]"
                      style={{width: `${smartPct}%`}}
                    />
                  </div>
                </div>
              )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadOfflinePack}
                className="min-h-[42px] px-3 rounded-xl bg-[#2E2A12] hover:bg-[#222222] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#FFC400]" />
                <span>{t.cacheTopSurahs}</span>
              </button>

              {onStartSmartDownload && (
                <button
                  type="button"
                  onClick={() => onStartSmartDownload(lowDataMode || connectionQuality === 'weak')}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#222222] border border-[#FFC400]/40 text-[#FFC400] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {lowDataMode || connectionQuality === 'weak'
                      ? t.downloadAudioOnlyBtn
                      : t.downloadForOfflineBtn}
                  </span>
                </button>
              )}
            </div>

            {cachingProgress && (
              <p className="text-xs text-[#CCCCCC] text-center">{cachingProgress}</p>
            )}
          </div>

          {/* PWA Install CTA */}
          {!isInstalled && (isInstallable || isIOS) && (
            <div className="rounded-2xl bg-[#1A1A1A] border border-[#FFC400]/30 p-4 space-y-2">
              {isInstallable ? (
                <button
                  type="button"
                  onClick={install}
                  className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  {t.installAppOffline}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShowIOSHint(!showIOSHint)}
                    className="w-full min-h-[46px] rounded-xl bg-[#2E2A12] border border-[#FFC400]/40 text-[#FFC400] font-semibold text-sm"
                  >
                    {t.installIOSButton}
                  </button>
                  {showIOSHint && (
                    <p className="text-xs text-[#CCCCCC] leading-relaxed">
                      {t.installIOSGuide}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Premium: Remove Ads */}
          {onOpenRemoveAds && (
            <div className="rounded-2xl bg-gradient-to-r from-[#1A1A1A] to-[#1A1A1A] border border-[#FFC400]/40 p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#FFC400] flex items-center gap-1.5">
                  <Crown className="w-4 h-4 shrink-0" />
                  <span>{isAdFree ? t.adFreeActiveLabel : t.removeAdsBtn}</span>
                </p>
                <p className="text-xs text-[#CCCCCC] mt-0.5 line-clamp-2">
                  {isAdFree ? t.proActiveDesc : t.proFeaturesSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRemoveAds();
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] text-xs font-extrabold shrink-0 cursor-pointer"
              >
                {isAdFree ? t.doneBtn : t.removeAdsBtn}
              </button>
            </div>
          )}

          {/* Legal Pages & Delete Account (Google Play Store Requirement) */}
          {onOpenLegal && (
            <div className="rounded-2xl bg-[#000000] border border-[#333333] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#FFC400] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{legal.modalTitle}</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal('privacy');
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#333333] hover:border-[#FFC400]/45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
                  <span className="truncate">{legal.tabs.privacy}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal('terms');
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[#1A1A1A] hover:bg-[#2E2A12] border border-[#333333] hover:border-[#FFC400]/45 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#FFC400] shrink-0" />
                  <span className="truncate">{legal.tabs.terms}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLegal('delete-data');
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-400/35 text-red-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span className="truncate">{legal.tabs['delete-data']}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
