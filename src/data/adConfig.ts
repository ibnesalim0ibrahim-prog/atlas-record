/**
 * Google AdMob configuration for Atlas Record (Android Capacitor / Play Store).
 *
 * Replace these defaults in `.env` with your real production AdMob IDs before publishing:
 *   VITE_ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
 *   VITE_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/BBBBBBBBBB
 *   VITE_ADMOB_NATIVE_ID=ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN
 *   VITE_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/IIIIIIIIII
 *   VITE_ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/RRRRRRRRRR
 *   VITE_ADMOB_TESTING=false
 *
 * Defaults below are Google's official Android TEST unit IDs (safe for development).
 */
const DEFAULT_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const DEFAULT_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const DEFAULT_TEST_NATIVE_ID = 'ca-app-pub-3940256099942544/2247696110';
const DEFAULT_TEST_INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
const DEFAULT_TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

export const ADMOB_APP_ID: string =
  import.meta.env.VITE_ADMOB_APP_ID || DEFAULT_TEST_APP_ID;

export const BANNER_ID: string =
  import.meta.env.VITE_ADMOB_BANNER_ID || DEFAULT_TEST_BANNER_ID;

export const NATIVE_ID: string =
  import.meta.env.VITE_ADMOB_NATIVE_ID || DEFAULT_TEST_NATIVE_ID;

export const INTERSTITIAL_ID: string =
  import.meta.env.VITE_ADMOB_INTERSTITIAL_ID || DEFAULT_TEST_INTERSTITIAL_ID;

export const REWARDED_ID: string =
  import.meta.env.VITE_ADMOB_REWARDED_ID || DEFAULT_TEST_REWARDED_ID;

export const ADMOB_IS_TESTING: boolean =
  import.meta.env.VITE_ADMOB_TESTING !== 'false';

export const ADMOB_CONFIG = {
  appId: ADMOB_APP_ID,
  bannerId: BANNER_ID,
  nativeId: NATIVE_ID,
  interstitialId: INTERSTITIAL_ID,
  rewardedId: REWARDED_ID,
  isTesting: ADMOB_IS_TESTING,
} as const;
