import React, {useEffect, useRef, useState} from 'react';
import {Check, Crown, FileText, Gift, Play, RefreshCw, ShieldCheck, Sparkles, Trash2, VolumeX, X} from 'lucide-react';
import {ADMOB_CONFIG} from '../data/adConfig';
import {getUIStrings} from '../data/i18n';
import {getLegalCopy, type LegalTab} from '../data/legalContent';
import {showNativeRewarded} from '../services/admob';
import {
  isNativeBillingAvailable,
  loadBillingProducts,
  PRO_MONTHLY_PRODUCT_ID,
  PRO_YEARLY_PRODUCT_ID,
  purchaseProWithGooglePlay,
  restoreGooglePlayPurchases,
} from '../services/billing';
import type {LanguageCode} from '../types/atlas';
import {useSwipeSheet} from '../hooks/useMobileGestures';
import {
  LIMITED_CONNECTION_MESSAGE,
  RETRY_BUTTON_LABEL,
} from '../utils/networkResilience';

export function getProCounterText(
  appLanguage: LanguageCode,
  isAdFree: boolean,
  proSingleVideoActive: boolean,
  adsWatchedCount: number,
): string {
  const t = getUIStrings(appLanguage);
  if (isAdFree) return t.adFreeActiveLabel;
  if (proSingleVideoActive) return t.proUnlockedVideoMsg;
  if (adsWatchedCount <= 0) return t.proWatch3Prompt;
  if (adsWatchedCount === 1) return t.proRemaining2Msg;
  return t.proRemaining1Msg;
}

interface ProCounterBannerProps {
  appLanguage: LanguageCode;
  isAdFree: boolean;
  proSingleVideoActive: boolean;
  adsWatchedCount: number;
  proRemainingText?: string | null;
  isExpiringSoon?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

export const ProCounterBanner: React.FC<ProCounterBannerProps> = ({
  appLanguage,
  isAdFree,
  proSingleVideoActive,
  adsWatchedCount,
  proRemainingText = null,
  isExpiringSoon = false,
  onClick,
  compact = false,
}) => {
  if (isAdFree) return null;
  const label = proRemainingText
    ? `👑 PRO ${proRemainingText} · +2 ساعة`
    : adsWatchedCount > 0
      ? `شاهد 3 إعلانات = PRO لمدة ساعتين (${adsWatchedCount}/3)`
      : getProCounterText(
          appLanguage,
          isAdFree,
          proSingleVideoActive,
          adsWatchedCount,
        );
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-extrabold border shadow-md transition-colors cursor-pointer ${
        isExpiringSoon
          ? 'bg-red-950/80 hover:bg-red-900/80 text-red-200 border-red-500 animate-pulse'
          : 'bg-[#FFC400] hover:bg-[#EAB308] text-[#000000] border-[#FFC400]'
      } ${
        compact ? 'px-3 py-1 text-[11px]' : 'px-4 py-1.5 text-xs sm:text-sm'
      }`}
    >
      <Crown className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
      <span className={proRemainingText ? 'font-mono' : ''}>{label}</span>
    </button>
  );
};

interface AdMobBannerProps {
  appLanguage: LanguageCode;
  isAdFree: boolean;
  onOpenRemoveAds: () => void;
  compact?: boolean;
}

export const AdMobBanner: React.FC<AdMobBannerProps> = ({
  appLanguage,
  isAdFree,
  onOpenRemoveAds,
  compact = false,
}) => {
  const t = getUIStrings(appLanguage);
  if (isAdFree) return null;

  return (
    <div
      data-admob-unit={ADMOB_CONFIG.bannerId}
      className={`w-full rounded-xl border border-[#333333] bg-[#1A1A1A] flex items-center justify-between gap-2.5 ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="px-1.5 py-0.5 rounded bg-[#2E2A12] border border-[#FFC400]/40 text-[10px] font-bold text-[#FFC400] shrink-0">
          {t.adBadgeLabel}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-white truncate">
            {t.sponsoredAdTitle}
          </p>
          {!compact && (
            <p className="text-[10px] text-[#CCCCCC] truncate">
              {t.sponsoredAdDesc} · {ADMOB_CONFIG.bannerId}
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenRemoveAds}
        className="px-2.5 py-1 rounded-lg bg-[#FFC400] text-[#000000] text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer hover:brightness-105"
      >
        <Crown className="w-3 h-3" />
        <span>{t.removeAdsBtn}</span>
      </button>
    </div>
  );
};

interface NativeAdCardProps {
  appLanguage: LanguageCode;
  isAdFree: boolean;
  variant?: 'home' | 'library';
  onClick: () => void;
}

export const NativeAdCard: React.FC<NativeAdCardProps> = ({
  appLanguage,
  isAdFree,
  variant = 'home',
  onClick,
}) => {
  const t = getUIStrings(appLanguage);
  if (isAdFree) return null;

  if (variant === 'library') {
    return (
      <div
        data-admob-unit={ADMOB_CONFIG.nativeId}
        className="rounded-2xl overflow-hidden border-2 border-[#333333] hover:border-[#FFC400]/40 bg-[#1A1A1A] flex flex-col transition-colors"
      >
        <button
          type="button"
          onClick={onClick}
          className="relative h-40 w-full bg-gradient-to-br from-[#0F4A34] via-[#1A1A1A] to-[#000000] flex flex-col items-center justify-center p-4 text-center cursor-pointer group"
        >
          <span className="absolute top-2 start-2 px-1.5 py-0.5 rounded bg-black/55 border border-[#FFC400]/40 text-[10px] font-bold text-[#FFC400]">
            {t.adBadgeLabel}
          </span>
          <div className="w-12 h-12 rounded-2xl bg-[#2E2A12] border border-[#FFC400]/35 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform">
            <Sparkles className="w-6 h-6 text-[#FFC400]" />
          </div>
          <span className="text-[11px] font-medium text-[#CCCCCC] line-clamp-2">
            {t.nativeAdDesc}
          </span>
          <span className="mt-1 text-[9px] font-mono text-[#CCCCCC]">
            {ADMOB_CONFIG.nativeId}
          </span>
        </button>
        <div className="p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {t.nativeAdTitle}
            </p>
            <p className="text-[11px] text-[#CCCCCC] truncate">
              {t.adBadgeLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClick}
            className="px-2.5 py-1.5 rounded-lg bg-[#FFC400] text-[#000000] text-[11px] font-bold shrink-0 cursor-pointer hover:brightness-105"
          >
            {t.nativeAdCta}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      data-admob-unit={ADMOB_CONFIG.nativeId}
      onClick={onClick}
      className="group relative h-32 sm:h-36 rounded-2xl overflow-hidden border-2 border-[#333333] hover:border-[#FFC400]/45 bg-gradient-to-br from-[#0F4933] via-[#1A1A1A] to-[#000000] transition-all text-start cursor-pointer"
    >
      <div className="absolute inset-0 flex items-center justify-center opacity-25 group-hover:scale-105 transition-transform duration-300">
        <Sparkles className="w-12 h-12 text-[#FFC400]" />
      </div>
      <span className="absolute top-2 end-2 px-1.5 py-0.5 rounded bg-black/55 border border-[#FFC400]/35 text-[9px] font-bold text-[#FFC400]">
        {t.adBadgeLabel}
      </span>
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex flex-col justify-end p-2.5">
        <span className="text-xs font-semibold text-white leading-tight line-clamp-1">
          {t.nativeAdTitle}
        </span>
        <span className="text-[11px] text-[#CCCCCC] line-clamp-1">
          {t.nativeAdDesc} · {ADMOB_CONFIG.nativeId}
        </span>
      </div>
    </button>
  );
};

interface InterstitialAdModalProps {
  open: boolean;
  appLanguage: LanguageCode;
  isAdFree: boolean;
  customNotice?: string | null;
  onClose: () => void;
  onOpenRemoveAds: () => void;
}

export const InterstitialAdModal: React.FC<InterstitialAdModalProps> = ({
  open,
  appLanguage,
  isAdFree,
  customNotice,
  onClose,
  onOpenRemoveAds,
}) => {
  const t = getUIStrings(appLanguage);
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!open || isAdFree) return;
    setSecondsLeft(5);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, isAdFree]);

  if (!open || isAdFree) return null;

  return (
    <div
      data-admob-unit={ADMOB_CONFIG.interstitialId}
      className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-bold text-[#FFC400]">
          {t.adBadgeLabel} · {ADMOB_CONFIG.interstitialId}
        </span>
        <button
          type="button"
          disabled={secondsLeft > 0}
          onClick={onClose}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
            secondsLeft > 0
              ? 'bg-white/10 text-white/60 cursor-not-allowed'
              : 'bg-white text-black hover:bg-neutral-200 cursor-pointer'
          }`}
        >
          {secondsLeft > 0 ? (
            <span>
              {t.adClosesIn} {secondsLeft}s
            </span>
          ) : (
            <>
              <X className="w-4 h-4" />
              <span>{t.closeAdBtn}</span>
            </>
          )}
        </button>
      </div>

      <div className="max-w-md w-full mx-auto rounded-3xl bg-gradient-to-br from-[#0B3928] via-[#1A1A1A] to-[#000000] border border-[#FFC400]/40 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center">
          <Sparkles className="w-8 h-8 text-[#FFC400]" />
        </div>
        <div className="space-y-2">
          {customNotice && (
            <p className="text-xs font-bold text-[#FFC400]">{customNotice}</p>
          )}
          <h3 className="text-xl font-bold text-white">{t.sponsoredAdTitle}</h3>
          <p className="text-sm text-[#CCCCCC]">{t.sponsoredAdDesc}</p>
        </div>
        <div className="pt-2 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRemoveAds();
            }}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>{t.removeAdsBtn}</span>
          </button>
        </div>
      </div>

      <div className="text-center text-[11px] text-[#CCCCCC]">
        Atlas Record · AdMob Video Ad
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  open: boolean;
  appLanguage: LanguageCode;
  adsWatchedCount: number;
  proSingleVideoActive?: boolean;
  isOnline?: boolean;
  isConnectionLimited?: boolean;
  onRecheckConnection?: () => Promise<boolean> | void;
  onClose: () => void;
  onRewardWatched: () => void;
  onOpenRemoveAds: () => void;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  open,
  appLanguage,
  adsWatchedCount,
  proSingleVideoActive = false,
  isOnline = true,
  isConnectionLimited = false,
  onRecheckConnection,
  onClose,
  onRewardWatched,
  onOpenRemoveAds,
}) => {
  const t = getUIStrings(appLanguage);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [sessionUnlocked, setSessionUnlocked] = useState(false);
  const [connBlocked, setConnBlocked] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const adsWatchedRef = useRef(adsWatchedCount);
  adsWatchedRef.current = adsWatchedCount;

  const onRewardWatchedRef = useRef(onRewardWatched);
  onRewardWatchedRef.current = onRewardWatched;

  useEffect(() => {
    if (!open) {
      setSessionUnlocked(false);
      setSecondsLeft(5);
      setConnBlocked(false);
      return;
    }

    if (!isOnline || isConnectionLimited) {
      setConnBlocked(true);
      setSessionUnlocked(false);
      return;
    }

    setConnBlocked(false);
    setSessionUnlocked(false);
    setSecondsLeft(5);

    let cancelled = false;
    let remaining = 5;
    let intervalId: number | null = null;
    let timeoutId: number | null = null;

    const runStepTimer = () => {
      intervalId = window.setInterval(() => {
        if (cancelled) {
          if (intervalId !== null) window.clearInterval(intervalId);
          return;
        }
        remaining -= 1;
        setSecondsLeft(Math.max(0, remaining));

        if (remaining <= 0) {
          if (intervalId !== null) {
            window.clearInterval(intervalId);
            intervalId = null;
          }
          const beforeCount = adsWatchedRef.current;
          onRewardWatchedRef.current();

          if (beforeCount + 1 >= 3) {
            setSessionUnlocked(true);
          } else {
            timeoutId = window.setTimeout(() => {
              if (cancelled) return;
              remaining = 5;
              setSecondsLeft(5);
              runStepTimer();
            }, 650);
          }
        }
      }, 1000);
    };

    runStepTimer();

    return () => {
      cancelled = true;
      if (intervalId !== null) window.clearInterval(intervalId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [open, isOnline, isConnectionLimited, retryTick]);

  if (!open) return null;

  const completedSteps = sessionUnlocked ? 3 : adsWatchedCount;
  const currentAdNumber = sessionUnlocked ? 3 : Math.min(3, adsWatchedCount + 1);
  const liveCount = sessionUnlocked
    ? 3
    : secondsLeft === 0
      ? Math.min(3, adsWatchedCount + 1)
      : adsWatchedCount;
  const liveLabel =
    liveCount >= 3 || sessionUnlocked
      ? 'تمت إضافة +2 ساعات PRO بنجاح ✅'
      : proSingleVideoActive
        ? `شاهد 3 إعلانات لزيادة +2 ساعة (${liveCount}/3)`
        : `شاهد 3 إعلانات = PRO لمدة ساعتين (${liveCount}/3)`;

  return (
    <div
      data-admob-unit={ADMOB_CONFIG.rewardedId}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="sm:max-w-md w-full rounded-t-3xl sm:rounded-3xl bg-[#1A1A1A] border border-[#FFC400]/40 p-5 pb-safe sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex justify-center">
          <div className="w-full rounded-2xl bg-[#FFC400] text-[#000000] font-extrabold text-xs sm:text-sm px-4 py-2 text-center shadow-md flex items-center justify-center gap-2">
            <Crown className="w-4 h-4 shrink-0" />
            <span>{liveLabel}</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="px-2.5 py-1 rounded-lg bg-[#2E2A12] text-[11px] font-bold text-[#FFC400]">
            {t.adBadgeLabel} ({currentAdNumber}/3) · {ADMOB_CONFIG.rewardedId}
          </span>
          {sessionUnlocked || connBlocked ? (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
              aria-label={t.closeAdBtn}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold text-white/75">
              {secondsLeft > 0 ? `${t.adClosesIn} ${secondsLeft}s` : `${currentAdNumber}/3 ✓`}
            </span>
          )}
        </div>

        {connBlocked && (
          <div dir="rtl" className="rounded-2xl bg-amber-950/60 border border-amber-400/60 p-3.5 space-y-2.5 text-center">
            <p className="text-xs font-bold text-amber-200 leading-relaxed">
              {LIMITED_CONNECTION_MESSAGE}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = onRecheckConnection ? await onRecheckConnection() : navigator.onLine;
                  if (ok) {
                    setConnBlocked(false);
                    setRetryTick((n) => n + 1);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold cursor-pointer"
              >
                {RETRY_BUTTON_LABEL}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#222222] border border-[#333333] text-white text-xs font-bold cursor-pointer"
              >
                متابعة التحرير
              </button>
            </div>
          </div>
        )}

        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center">
            <Gift className="w-7 h-7 text-[#FFC400]" />
          </div>
          <h3 className="text-base font-bold text-white">
            {proSingleVideoActive
              ? 'شاهد 3 إعلانات لزيادة +2 ساعة PRO فوق وقتك المتبقي'
              : 'شاهد 3 إعلانات = PRO لمدة ساعتين'}
          </h3>
          <p className="text-xs text-[#CCCCCC]">
            {proSingleVideoActive
              ? 'الوقت الجديد يُضاف فوق الوقت المتبقي (مثال: 00:40 + 2 ساعات = 02:40)'
              : 'كل ميزات PRO مفتوحة مع عدّ تنازلي وبدون إعلانات طوال المدة'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((step) => {
            const done =
              sessionUnlocked ||
              completedSteps >= step ||
              (step === currentAdNumber && secondsLeft === 0);
            const active = !sessionUnlocked && step === currentAdNumber && secondsLeft > 0;
            return (
              <div
                key={step}
                className={`py-2 rounded-xl border text-center text-xs font-bold transition-colors ${
                  done
                    ? 'bg-[#2E2A12] border-[#FFC400] text-[#FFC400]'
                    : active
                      ? 'bg-[#1A1A1A] border-[#FFC400]/70 text-[#FFC400]'
                      : 'bg-[#000000] border-[#333333] text-white/60'
                }`}
              >
                {step}/3 {done ? '✓' : active ? `(${secondsLeft}s)` : ''}
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="w-full h-2.5 rounded-full bg-black/50 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] transition-all duration-500"
              style={{
                width: sessionUnlocked
                  ? '100%'
                  : `${((5 - secondsLeft) / 5) * 100}%`,
              }}
            />
          </div>
          <p className="text-center text-xs font-semibold text-[#FFC400]">
            {sessionUnlocked
              ? 'تمت إضافة +2 ساعات PRO بنجاح ✅'
              : secondsLeft > 0
                ? `${t.adBadgeLabel} (${currentAdNumber}/3) · ${t.adClosesIn} ${secondsLeft}s`
                : liveLabel}
          </p>
        </div>

        <div className="flex flex-col gap-2 pb-10 sm:pb-0">
          <button
            type="button"
            disabled={!sessionUnlocked}
            onClick={onClose}
            className={`w-full min-h-[48px] rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all ${
              !sessionUnlocked
                ? 'bg-white/10 text-white/60 cursor-not-allowed'
                : 'bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] cursor-pointer'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>
              {sessionUnlocked
                ? 'متابعة مع PRO ✅'
                : `${t.watchAdProgressBtn} (${currentAdNumber}/3) · ${secondsLeft}s`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRemoveAds();
            }}
            className="w-full min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#CCCCCC] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5 text-[#FFC400]" />
            <span>اشترك في PRO: 29 درهم/شهر أو 199 درهم/عام</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface Rewarded4KModalProps {
  open: boolean;
  appLanguage: LanguageCode;
  onClose: () => void;
  onUnlocked4K: () => void;
  onOpenRemoveAds: () => void;
}

export const Rewarded4KModal: React.FC<Rewarded4KModalProps> = ({
  open,
  appLanguage,
  onClose,
  onUnlocked4K,
  onOpenRemoveAds,
}) => {
  const t = getUIStrings(appLanguage);
  const [stage, setStage] = useState<'choose' | 'watching' | 'unlocked'>('choose');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const onUnlocked4KRef = useRef(onUnlocked4K);
  onUnlocked4KRef.current = onUnlocked4K;

  useEffect(() => {
    if (!open) {
      setStage('choose');
      setSecondsLeft(30);
    }
  }, [open]);

  useEffect(() => {
    if (!open || stage !== 'watching') return;
    setSecondsLeft(30);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setStage('unlocked');
          onUnlocked4KRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, stage]);

  const swipe4k = useSwipeSheet(() => {
    if (stage !== 'watching') onClose();
  });

  if (!open) return null;

  return (
    <div
      data-admob-unit={ADMOB_CONFIG.rewardedId}
      onClick={() => {
        if (stage !== 'watching') onClose();
      }}
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.unlock4kAdTitle}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={swipe4k.sheetStyle}
        className="sm:max-w-md w-full rounded-t-3xl sm:rounded-3xl bg-[#1A1A1A] border border-[#FFC400]/45 p-5 pb-safe sm:p-6 space-y-5 shadow-2xl max-h-[92dvh] overflow-y-auto"
      >
        <div
          {...swipe4k.handleProps}
          className="sm:hidden flex justify-center -mt-1 pb-1 touch-none"
        >
          <span className="w-10 h-1.5 rounded-full bg-white/25" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#2E2A12] text-[11px] font-bold text-[#FFC400]">
            {t.adBadgeLabel} · {ADMOB_CONFIG.rewardedId}
          </span>
          {stage !== 'watching' ? (
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center hover:bg-white/20 cursor-pointer"
              aria-label={t.closeAdBtn}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold text-[#FFC400]">
              {secondsLeft}s
            </span>
          )}
        </div>

        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2E2A12] border border-[#FFC400]/40 flex items-center justify-center">
            {stage === 'unlocked' ? (
              <Check className="w-7 h-7 text-[#FFC400]" />
            ) : (
              <Crown className="w-7 h-7 text-[#FFC400]" />
            )}
          </div>
          <h3 className="text-lg font-bold text-white">
            {stage === 'unlocked' ? t.free4kUnlockedMsg : t.unlock4kAdTitle}
          </h3>
          <p className="text-xs text-[#CCCCCC] leading-relaxed">
            {stage === 'unlocked' ? t.quality4kDesc : t.unlock4kAdDesc}
          </p>
        </div>

        {stage === 'choose' && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={async () => {
                const nativeRes = await showNativeRewarded();
                if (nativeRes.handled) {
                  if (nativeRes.rewarded) {
                    setStage('unlocked');
                    onUnlocked4KRef.current();
                  }
                  return;
                }
                setStage('watching');
              }}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer hover:brightness-105"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.watch30sAdBtn}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[#222222] hover:bg-[#134E38] border border-[#333333] text-white font-semibold text-xs cursor-pointer"
            >
              {t.keep1080pFreeBtn}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRemoveAds();
              }}
              className="w-full min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-[#FFC400] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>{t.removeAdsBtn}</span>
            </button>
          </div>
        )}

        {stage === 'watching' && (
          <div className="space-y-3">
            <div className="w-full h-3 rounded-full bg-black/55 overflow-hidden border border-[#333333]">
              <div
                className="h-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] transition-all duration-500"
                style={{width: `${((30 - secondsLeft) / 30) * 100}%`}}
              />
            </div>
            <p className="text-center text-xs font-semibold text-[#FFC400]">
              {t.adClosesIn} {secondsLeft}s
            </p>
            <button
              type="button"
              disabled
              className="w-full min-h-[46px] rounded-2xl bg-white/10 text-white/60 font-bold text-sm cursor-not-allowed"
            >
              {t.watch30sAdBtn} ({secondsLeft}s)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 text-xs font-medium text-[#CCCCCC] hover:text-white cursor-pointer"
            >
              {t.cancelBtn}
            </button>
          </div>
        )}

        {stage === 'unlocked' && (
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{t.doneBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
};

interface WatermarkAdModalProps {
  open: boolean;
  appLanguage: LanguageCode;
  isOnline?: boolean;
  isConnectionLimited?: boolean;
  onRecheckConnection?: () => Promise<boolean> | void;
  onClose: () => void;
  onUnlocked: () => void;
  onIncomplete: () => void;
}

export const WatermarkAdModal: React.FC<WatermarkAdModalProps> = ({
  open,
  appLanguage,
  isOnline = true,
  isConnectionLimited = false,
  onRecheckConnection,
  onClose,
  onUnlocked,
  onIncomplete,
}) => {
  const t = getUIStrings(appLanguage);
  const [stage, setStage] = useState<'watching' | 'unlocked' | 'limited'>('watching');
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [nativeChecked, setNativeChecked] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;
  const onIncompleteRef = useRef(onIncomplete);
  onIncompleteRef.current = onIncomplete;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      setStage('watching');
      setSecondsLeft(15);
      setNativeChecked(false);
      return;
    }

    if (!isOnline || isConnectionLimited) {
      setStage('limited');
      setNativeChecked(false);
      return;
    }

    setStage('watching');
    setNativeChecked(false);
    let cancelled = false;
    void (async () => {
      const nativeRes = await showNativeRewarded();
      if (cancelled) return;
      if (nativeRes.handled) {
        if (nativeRes.rewarded) {
          setStage('unlocked');
          onUnlockedRef.current();
        } else if (nativeRes.limitedConnection) {
          setStage('limited');
        } else {
          onIncompleteRef.current();
          onCloseRef.current();
        }
        return;
      }
      setNativeChecked(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [open, isOnline, isConnectionLimited, retryTick]);

  useEffect(() => {
    if (!open || !nativeChecked || stage !== 'watching') return;
    setSecondsLeft(15);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setStage('unlocked');
          onUnlockedRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, nativeChecked, stage]);

  if (!open) return null;

  const handleCloseEarly = () => {
    if (stage === 'watching') {
      onIncompleteRef.current();
    }
    onClose();
  };

  return (
    <div
      data-admob-unit={ADMOB_CONFIG.rewardedId}
      dir="rtl"
      onClick={handleCloseEarly}
      className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="إعلان إزالة العلامة المائية"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#1A1A1A] to-[#000000] border border-[#FFC400]/55 p-5 sm:p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-[#2E2A12] border border-[#FFC400]/45 text-[11px] font-bold text-[#FFC400]">
            {t.adBadgeLabel} · 1 إعلان
          </span>
          <button
            type="button"
            onClick={handleCloseEarly}
            aria-label="إغلاق الإعلان"
            className="w-8 h-8 rounded-full bg-[#222222] border border-[#333333] hover:border-[#FFC400]/60 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#2E2A12] border border-[#FFC400]/45 flex items-center justify-center">
            {stage === 'unlocked' ? (
              <Check className="w-7 h-7 text-[#FFC400]" />
            ) : (
              <Play className="w-7 h-7 text-[#FFC400] fill-[#FFC400]" />
            )}
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#FFC400]">
            {stage === 'unlocked'
              ? 'تمت إزالة العلامة المائية لهذا التصدير!'
              : 'إزالة العلامة المائية - إعلان واحد'}
          </h3>
          <p className="text-xs text-[#CCCCCC] leading-relaxed">
            {stage === 'unlocked'
              ? 'سيُصدّر هذا الفيديو بجودة 720p بدون علامة مائية لهذه المرة فقط.'
              : 'شاهد الإعلان حتى النهاية لإزالة علامة Atlas Record المائية لهذا التصدير فقط (720p).'}
          </p>
        </div>

        {stage === 'limited' && (
          <div className="rounded-2xl bg-amber-950/60 border border-amber-400/60 p-3.5 space-y-2.5 text-center">
            <p className="text-xs font-bold text-amber-200 leading-relaxed">
              {LIMITED_CONNECTION_MESSAGE}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = onRecheckConnection ? await onRecheckConnection() : navigator.onLine;
                  if (ok) {
                    setRetryTick((n) => n + 1);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#FFC400] text-[#000000] text-xs font-extrabold cursor-pointer"
              >
                {RETRY_BUTTON_LABEL}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#222222] border border-[#333333] text-white text-xs font-bold cursor-pointer"
              >
                متابعة التحرير
              </button>
            </div>
          </div>
        )}

        {stage === 'watching' && (
          <div className="space-y-3">
            <div className="w-full h-3 rounded-full bg-[#000000] overflow-hidden border border-[#333333]">
              <div
                className="h-full bg-gradient-to-r from-[#FFC400] to-[#EAB308] transition-all duration-500"
                style={{width: `${((15 - secondsLeft) / 15) * 100}%`}}
              />
            </div>
            <p className="text-center text-xs font-bold text-[#FFC400]">
              {nativeChecked
                ? `متبقي ${secondsLeft} ثانية لإنهاء الإعلان...`
                : 'جاري تشغيل الإعلان...'}
            </p>
            <button
              type="button"
              onClick={handleCloseEarly}
              className="w-full min-h-[42px] rounded-xl bg-[#222222] hover:bg-[#2E2A12] border border-[#333333] text-xs font-bold text-[#CCCCCC] hover:text-white cursor-pointer"
            >
              إغلاق (لن تُزال العلامة المائية)
            </button>
          </div>
        )}

        {stage === 'unlocked' && (
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#FFC400] to-[#EAB308] text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>متابعة التصدير بدون علامة مائية (720p)</span>
          </button>
        )}
      </div>
    </div>
  );
};

export interface VerifiedProEntitlement {
  billingSource: 'google_play' | 'twa_digital_goods';
  productId: string;
  purchaseToken: string;
  subscriptionPlan?: 'monthly' | 'yearly';
}

interface RemoveAdsModalProps {
  open: boolean;
  appLanguage: LanguageCode;
  isAdFree: boolean;
  proSingleVideoActive: boolean;
  adsWatchedCount: number;
  proRemainingText?: string | null;
  isExpiringSoon?: boolean;
  onClose: () => void;
  onWatchRewardedAd: () => void;
  onProVerified: (entitlement: VerifiedProEntitlement) => void;
  onOpenLegal?: (tab: LegalTab) => void;
}

export const RemoveAdsModal: React.FC<RemoveAdsModalProps> = ({
  open,
  appLanguage,
  isAdFree,
  proSingleVideoActive,
  adsWatchedCount,
  proRemainingText = null,
  isExpiringSoon = false,
  onClose,
  onWatchRewardedAd,
  onProVerified,
  onOpenLegal,
}) => {
  const t = getUIStrings(appLanguage);
  const legal = getLegalCopy(appLanguage);
  const isArabic = appLanguage === 'ar' || appLanguage === 'ur';
  const [priceLabel, setPriceLabel] = useState<string | null>(null);
  const [showPlans, setShowPlans] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [billingBusy, setBillingBusy] = useState(false);
  const [billingMessage, setBillingMessage] = useState<{
    tone: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setBillingBusy(false);
      setBillingMessage(null);
      return;
    }
    let cancelled = false;
    if (isNativeBillingAvailable()) {
      loadBillingProducts().then((products) => {
        if (!cancelled && products[0]?.formattedPrice) {
          setPriceLabel(products[0].formattedPrice);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [open]);

  const swipePro = useSwipeSheet(onClose);

  if (!open) return null;

  const counterLabel = getProCounterText(
    appLanguage,
    isAdFree,
    proSingleVideoActive,
    adsWatchedCount,
  );

  const handlePlayPurchase = async () => {
    setBillingBusy(true);
    setBillingMessage(null);
    const planProductId =
      selectedPlan === 'monthly' ? PRO_MONTHLY_PRODUCT_ID : PRO_YEARLY_PRODUCT_ID;
    const res = await purchaseProWithGooglePlay(planProductId);
    setBillingBusy(false);

    if (res.ok && res.source && res.productId && res.purchaseToken) {
      setBillingMessage({
        tone: 'success',
        text: isArabic
          ? 'تم تأكيد اشتراك PRO عبر Google Play بنجاح!'
          : 'PRO subscription verified via Google Play!',
      });
      onProVerified({
        billingSource: res.source,
        productId: res.productId,
        purchaseToken: res.purchaseToken,
        subscriptionPlan: selectedPlan,
      });
      onClose();
      return;
    }

    if (res.status === 'cancelled') {
      setBillingMessage({
        tone: 'info',
        text: isArabic ? 'تم إلغاء عملية الشراء.' : 'Purchase cancelled.',
      });
      return;
    }

    if (res.status === 'unavailable_web') {
      setBillingMessage({
        tone: 'info',
        text: isArabic
          ? 'اشتراك PRO (29 درهم/شهر أو 199 درهم/عام) يتم عبر Google Play Billing داخل نسخة أندرويد. في المتصفح يمكنك مشاهدة 3 إعلانات لفتح PRO لمدة ساعتين مع إمكانية إضافة +2 ساعة فوق الوقت المتبقي.'
          : 'PRO subscription (29 MAD/month or 199 MAD/year) runs through Google Play Billing inside the Android app. On web, watch 3 ads for 2 hours of PRO (stackable).',
      });
      return;
    }

    setBillingMessage({
      tone: 'error',
      text:
        res.message ||
        (isArabic ? 'تعذّر إتمام الشراء حالياً.' : 'Could not complete purchase right now.'),
    });
  };

  const handleRestorePurchases = async () => {
    setBillingBusy(true);
    setBillingMessage(null);
    const res = await restoreGooglePlayPurchases();
    setBillingBusy(false);

    if (res.ok && res.hasActivePro && res.source && res.productId && res.purchaseToken) {
      setBillingMessage({
        tone: 'success',
        text: isArabic
          ? 'تمت استعادة اشتراك PRO من Google Play بنجاح.'
          : 'PRO purchase restored from Google Play.',
      });
      onProVerified({
        billingSource: res.source,
        productId: res.productId,
        purchaseToken: res.purchaseToken,
      });
      return;
    }

    if (res.channel === 'web_unavailable') {
      setBillingMessage({
        tone: 'info',
        text: isArabic
          ? 'استعادة المشتريات متاحة داخل نسخة أندرويد من Google Play.'
          : 'Restore Purchases is available in the Android Google Play app.',
      });
      return;
    }

    setBillingMessage({
      tone: res.ok ? 'info' : 'error',
      text:
        res.message ||
        (isArabic
          ? 'لم يتم العثور على مشتريات PRO سابقة لهذا الحساب.'
          : 'No previous PRO purchase was found for this Google Play account.'),
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        dir={isArabic ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
        style={swipePro.sheetStyle}
        className="sm:max-w-md w-full rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#1A1A1A] to-[#000000] border border-[#FFC400]/55 p-5 pb-safe sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto"
      >
        <div
          {...swipePro.handleProps}
          className="sm:hidden flex justify-center -mt-1 pb-1 touch-none"
        >
          <span className="w-10 h-1.5 rounded-full bg-white/25" />
        </div>

        {/* Title Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#FFC400]">
            <div className="w-9 h-9 rounded-xl bg-[#2E2A12] border border-[#FFC400]/50 flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5 text-[#FFC400]" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#FFC400] leading-tight">
                👑 Atlas Record PRO
              </h3>
              {proRemainingText && !isAdFree && (
                <p
                  className={`text-[11px] font-bold font-mono ${
                    isExpiringSoon ? 'text-red-400 animate-pulse' : 'text-white'
                  }`}
                >
                  👑 PRO {proRemainingText}
                </p>
              )}
              {isAdFree && (
                <p className="text-[11px] font-bold text-white">
                  اشتراك PRO مفعّل — دون عدّ تنازلي ودون إعلانات
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#222222] border border-[#333333] hover:border-[#FFC400]/60 text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label={t.closeAdBtn}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Full PRO Benefits List */}
        <div className="rounded-2xl bg-[#222222] border border-[#333333] p-3.5 space-y-2">
          {(
            [
              'تصدير بجودة 1080p و 4K',
              'تصدير بدون علامة مائية (Watermark)',
              'إنشاء فيديو بالذكاء الاصطناعي بدون حدود يومية',
              'مساعد IA كامل داخل المحرر',
              'قوالب، خطوط، تأثيرات وملصقات PRO',
              'المكتبة الكاملة للموسيقى والمؤثرات',
              'إزالة الخلفية بالذكاء الاصطناعي',
              'ترجمة تلقائية / كابتشن تلقائي',
              'بدون إعلانات',
            ] as const
          ).map((benefit) => (
            <div key={benefit} className="flex items-center gap-2 text-xs text-white">
              <span className="w-4 h-4 rounded-full bg-[#2E2A12] border border-[#FFC400]/50 flex items-center justify-center shrink-0">
                <Check className="w-2.5 h-2.5 text-[#FFC400]" />
              </span>
              <span>{benefit}</span>
            </div>
          ))}
        </div>

        {billingMessage && (
          <div
            className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              billingMessage.tone === 'success'
                ? 'bg-[#2E2A12] border-[#FFC400]/50 text-[#FFC400]'
                : billingMessage.tone === 'error'
                  ? 'bg-red-500/15 border-red-400/40 text-red-200'
                  : 'bg-[#2E2A12] border-[#FFC400]/40 text-[#FFC400]'
            }`}
          >
            {billingMessage.text}
          </div>
        )}

        {!isAdFree && (
          <div className="space-y-2.5">
            {/* Way 1: Watch 3 Ads = PRO for 2 hours (stackable on top of remaining time) */}
            <button
              type="button"
              onClick={() => {
                onClose();
                onWatchRewardedAd();
              }}
              className="w-full min-h-[50px] px-4 rounded-2xl bg-gradient-to-r from-[#FFC400] via-[#FFC400] to-[#EAB308] hover:brightness-105 text-[#000000] font-extrabold text-sm flex items-center justify-center gap-2 shadow-xl shadow-[#FFC400]/25 cursor-pointer"
            >
              <Gift className="w-4 h-4 shrink-0" />
              <span>
                {proRemainingText
                  ? adsWatchedCount > 0
                    ? `شاهد 3 إعلانات لزيادة +2 ساعة (${adsWatchedCount}/3)`
                    : 'شاهد 3 إعلانات لزيادة +2 ساعة PRO'
                  : adsWatchedCount > 0
                    ? `شاهد 3 إعلانات = PRO لمدة ساعتين (${adsWatchedCount}/3)`
                    : 'شاهد 3 إعلانات = PRO لمدة ساعتين'}
              </span>
            </button>
            <p
              className={`text-[11px] text-center ${
                isExpiringSoon ? 'text-red-400 font-bold animate-pulse' : 'text-[#CCCCCC]'
              }`}
            >
              {proRemainingText
                ? isExpiringSoon
                  ? 'تبقّى 5 دقائق في PRO، شاهد 3 إعلانات لإضافة ساعتين'
                  : 'يُضاف +2 ساعة فوق الوقت المتبقي (مثال: 00:40 + 2 ساعات = 02:40)'
                : `مجاني: تصدير 720p بعلامة مائية · AI 3 مرات في اليوم (${counterLabel})`}
            </p>

            {/* Way 2: Paid Subscription (Monthly / Yearly only — no lifetime forever plan) */}
            <button
              type="button"
              onClick={() => setShowPlans((v) => !v)}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-[#222222] hover:bg-[#2E2A12] border border-[#FFC400]/55 text-[#FFC400] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4 shrink-0" />
              <span>اشترك في PRO — دون عدّ تنازلي ودون إعلانات</span>
            </button>

            {/* Subscription Plans Panel */}
            {showPlans && (
              <div className="rounded-2xl bg-[#0A0A0A] border border-[#FFC400]/45 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#FFC400] text-center">
                  يبقى PRO مفعّلاً دون عدّ تنازلي ودون إعلانات
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('monthly')}
                    className={`rounded-xl p-3 border text-center space-y-1 cursor-pointer transition-colors ${
                      selectedPlan === 'monthly'
                        ? 'bg-[#2E2A12] border-[#FFC400] text-white'
                        : 'bg-[#1A1A1A] border-[#333333] text-[#CCCCCC]'
                    }`}
                  >
                    <div className="text-xs font-bold">شهري</div>
                    <div className="text-sm font-extrabold text-[#FFC400]">
                      29 درهم / شهر
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('yearly')}
                    className={`rounded-xl p-3 border text-center space-y-1 cursor-pointer transition-colors ${
                      selectedPlan === 'yearly'
                        ? 'bg-[#2E2A12] border-[#FFC400] text-white'
                        : 'bg-[#1A1A1A] border-[#333333] text-[#CCCCCC]'
                    }`}
                  >
                    <div className="text-xs font-bold">سنوي · الأفضل</div>
                    <div className="text-sm font-extrabold text-[#FFC400]">
                      199 درهم / عام
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={billingBusy}
                  onClick={handlePlayPurchase}
                  className="w-full min-h-[44px] rounded-xl bg-[#FFC400] hover:bg-[#EAB308] disabled:opacity-60 text-[#000000] font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  <span>
                    {billingBusy
                      ? 'جاري الاتصال بـ Google Play...'
                      : selectedPlan === 'yearly'
                        ? `متابعة الاشتراك · 199 درهم / عام${priceLabel ? ` (${priceLabel})` : ''}`
                        : `متابعة الاشتراك · 29 درهم / شهر${priceLabel ? ` (${priceLabel})` : ''}`}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={billingBusy}
                  onClick={handleRestorePurchases}
                  className="w-full min-h-[36px] rounded-xl bg-white/5 hover:bg-white/10 text-[#FFC400] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isArabic ? 'استعادة المشتريات' : 'Restore Purchases'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {isAdFree && (
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-[#222222] text-white font-bold text-sm cursor-pointer"
          >
            {t.doneBtn}
          </button>
        )}

        {/* Legal links required for Google Play Store review */}
        {onOpenLegal && (
          <div className="pt-2 border-t border-[#333333] flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('privacy');
              }}
              className="text-[#FFC400] hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>{legal.tabs.privacy}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('terms');
              }}
              className="text-[#FFC400] hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3 h-3" />
              <span>{legal.tabs.terms}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegal('delete-data');
              }}
              className="text-red-300 hover:text-red-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{legal.tabs['delete-data']}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

