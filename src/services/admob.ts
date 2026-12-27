import {ADMOB_CONFIG} from '../data/adConfig';
import {withTimeout} from '../utils/networkResilience';

/**
 * AdMob SDK adapter ready for `@capacitor-community/admob` on Android.
 *
 * When running inside Capacitor Android with the plugin installed, real AdMob
 * Banner / Interstitial / Rewarded ads are shown using the unit IDs from `ADMOB_CONFIG`.
 * When running in a regular web browser / PWA preview, methods return `false` so
 * `AdsManager.tsx` gracefully shows the free-tier web preview UI.
 */

interface CapacitorAdMobPlugin {
  initialize?: (options?: {
    requestTrackingAuthorization?: boolean;
    initializeForTesting?: boolean;
  }) => Promise<void>;
  showBanner?: (options: {
    adId: string;
    adSize?: string;
    position?: string;
    isTesting?: boolean;
  }) => Promise<void>;
  hideBanner?: () => Promise<void>;
  prepareInterstitial?: (options: {adId: string; isTesting?: boolean}) => Promise<void>;
  showInterstitial?: () => Promise<void>;
  prepareRewardVideoAd?: (options: {adId: string; isTesting?: boolean}) => Promise<void>;
  showRewardVideoAd?: () => Promise<{type?: string; amount?: number} | void>;
}

type AtlasAdMobWindow = Window & {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      AdMob?: CapacitorAdMobPlugin;
    };
  };
};

let initialized = false;

function getAdMobPlugin(): CapacitorAdMobPlugin | null {
  if (typeof window === 'undefined') return null;
  const win = window as AtlasAdMobWindow;
  if (win.Capacitor?.isNativePlatform?.() && win.Capacitor.Plugins?.AdMob) {
    return win.Capacitor.Plugins.AdMob;
  }
  return null;
}

export function isNativeAdMobAvailable(): boolean {
  return Boolean(getAdMobPlugin());
}

export async function initializeAdMob(): Promise<boolean> {
  if (initialized) return isNativeAdMobAvailable();
  const plugin = getAdMobPlugin();
  if (!plugin?.initialize) return false;
  try {
    await withTimeout(
      plugin.initialize({
        initializeForTesting: ADMOB_CONFIG.isTesting,
      }),
      6000,
    );
    initialized = true;
    return true;
  } catch {
    return false;
  }
}

export async function showNativeBanner(): Promise<boolean> {
  const plugin = getAdMobPlugin();
  if (!plugin?.showBanner) return false;
  try {
    await initializeAdMob();
    await withTimeout(
      plugin.showBanner({
        adId: ADMOB_CONFIG.bannerId,
        adSize: 'ADAPTIVE_BANNER',
        position: 'BOTTOM_CENTER',
        isTesting: ADMOB_CONFIG.isTesting,
      }),
      8000,
    );
    return true;
  } catch {
    return false;
  }
}

export async function hideNativeBanner(): Promise<void> {
  const plugin = getAdMobPlugin();
  if (!plugin?.hideBanner) return;
  try {
    await plugin.hideBanner();
  } catch {
    // ignore
  }
}

export async function showNativeInterstitial(): Promise<boolean> {
  const plugin = getAdMobPlugin();
  if (!plugin?.prepareInterstitial || !plugin?.showInterstitial) return false;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await initializeAdMob();
      await withTimeout(
        plugin.prepareInterstitial({
          adId: ADMOB_CONFIG.interstitialId,
          isTesting: ADMOB_CONFIG.isTesting,
        }),
        8000,
      );
      await plugin.showInterstitial();
      return true;
    } catch {
      if (attempt < 2) {
        await new Promise((r) => window.setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }
  return false;
}

/**
 * Shows a real AdMob Rewarded video on native Android with 3 automatic retries and timeout.
 * Returns `rewarded: true` if user completed the ad, or `handled: false` on web preview.
 */
export async function showNativeRewarded(): Promise<{
  handled: boolean;
  rewarded: boolean;
  limitedConnection?: boolean;
}> {
  const plugin = getAdMobPlugin();
  if (!plugin?.prepareRewardVideoAd || !plugin?.showRewardVideoAd) {
    return {handled: false, rewarded: false};
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {handled: true, rewarded: false, limitedConnection: true};
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await initializeAdMob();
      await withTimeout(
        plugin.prepareRewardVideoAd({
          adId: ADMOB_CONFIG.rewardedId,
          isTesting: ADMOB_CONFIG.isTesting,
        }),
        8000,
      );
      await plugin.showRewardVideoAd();
      return {handled: true, rewarded: true};
    } catch {
      if (attempt < 2) {
        await new Promise((r) => window.setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  return {handled: true, rewarded: false, limitedConnection: true};
}
