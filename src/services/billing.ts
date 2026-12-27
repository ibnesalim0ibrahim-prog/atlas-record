/**
 * Google Play Billing adapter for Atlas Record (Capacitor Android + TWA Digital Goods API).
 *
 * Production setup:
 * 1. Create subscription products in Google Play Console matching:
 *    - `PRO_MONTHLY_PRODUCT_ID` (default: "atlas_record_pro_monthly", 29 MAD / month)
 *    - `PRO_YEARLY_PRODUCT_ID` (default: "atlas_record_pro_yearly", 199 MAD / year)
 * 2. For Capacitor Android: install `@capgo/native-purchases` or a custom PlayBilling plugin
 *    exposing `window.Capacitor.Plugins.PlayBilling`.
 * 3. For TWA (Trusted Web Activity): Google Play automatically injects
 *    `window.getDigitalGoodsService('https://play.google.com/billing')` once assetlinks.json is live.
 * 4. For maximum security, verify `purchaseToken` server-side with the Google Play Developer API.
 */

export type BillingChannel = 'capacitor_play_billing' | 'twa_digital_goods' | 'web_unavailable';

export interface BillingProduct {
  itemId: string;
  title: string;
  description: string;
  formattedPrice: string;
}

export interface BillingPurchaseResult {
  ok: boolean;
  status: 'purchased' | 'cancelled' | 'unavailable_web' | 'error';
  channel: BillingChannel;
  productId?: string;
  purchaseToken?: string;
  source?: 'google_play' | 'twa_digital_goods';
  message?: string;
}

export interface BillingRestoreResult {
  ok: boolean;
  hasActivePro: boolean;
  channel: BillingChannel;
  productId?: string;
  purchaseToken?: string;
  source?: 'google_play' | 'twa_digital_goods';
  message?: string;
}

export const PRO_MONTHLY_PRODUCT_ID: string =
  import.meta.env.VITE_PLAY_PRO_MONTHLY_ID || 'atlas_record_pro_monthly';
export const PRO_YEARLY_PRODUCT_ID: string =
  import.meta.env.VITE_PLAY_PRO_YEARLY_ID || 'atlas_record_pro_yearly';
export const PRO_PRODUCT_ID: string =
  import.meta.env.VITE_PLAY_PRO_PRODUCT_ID || PRO_YEARLY_PRODUCT_ID;

export const BILLING_CONFIG = {
  proProductId: PRO_PRODUCT_ID,
  proMonthlyProductId: PRO_MONTHLY_PRODUCT_ID,
  proYearlyProductId: PRO_YEARLY_PRODUCT_ID,
  playStoreBillingUrl: 'https://play.google.com/billing',
  packageName: 'com.atlasrecord.app',
} as const;

interface DigitalGoodsService {
  getDetails: (itemIds: string[]) => Promise<Array<{
    itemId: string;
    title: string;
    description: string;
    price: {currency: string; value: string};
  }>>;
  listPurchases: () => Promise<Array<{itemId: string; purchaseToken: string}>>;
}

interface CapacitorPlayBillingPlugin {
  queryProductDetails?: (opts: {productIds: string[]}) => Promise<{
    products?: Array<{
      productId: string;
      title: string;
      description: string;
      formattedPrice: string;
    }>;
  }>;
  purchase?: (opts: {productId: string}) => Promise<{
    purchased?: boolean;
    cancelled?: boolean;
    productId?: string;
    purchaseToken?: string;
  }>;
  restorePurchases?: () => Promise<{
    purchases?: Array<{productId: string; purchaseToken: string; acknowledged?: boolean}>;
  }>;
}

type AtlasBillingWindow = Window & {
  getDigitalGoodsService?: (serviceProvider: string) => Promise<DigitalGoodsService>;
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      PlayBilling?: CapacitorPlayBillingPlugin;
    };
  };
};

function getWin(): AtlasBillingWindow | null {
  return typeof window === 'undefined' ? null : (window as AtlasBillingWindow);
}

export function detectBillingChannel(): BillingChannel {
  const win = getWin();
  if (!win) return 'web_unavailable';

  if (win.Capacitor?.Plugins?.PlayBilling?.purchase) {
    return 'capacitor_play_billing';
  }

  if (typeof win.getDigitalGoodsService === 'function') {
    return 'twa_digital_goods';
  }

  return 'web_unavailable';
}

export function isNativeBillingAvailable(): boolean {
  return detectBillingChannel() !== 'web_unavailable';
}

export async function loadBillingProducts(): Promise<BillingProduct[]> {
  const win = getWin();
  const channel = detectBillingChannel();
  if (!win || channel === 'web_unavailable') {
    return [];
  }

  try {
    if (channel === 'capacitor_play_billing' && win.Capacitor?.Plugins?.PlayBilling?.queryProductDetails) {
      const res = await win.Capacitor.Plugins.PlayBilling.queryProductDetails({
        productIds: [PRO_MONTHLY_PRODUCT_ID, PRO_YEARLY_PRODUCT_ID],
      });
      return (res.products || []).map((p) => ({
        itemId: p.productId,
        title: p.title,
        description: p.description,
        formattedPrice: p.formattedPrice,
      }));
    }

    if (channel === 'twa_digital_goods' && win.getDigitalGoodsService) {
      const service = await win.getDigitalGoodsService(BILLING_CONFIG.playStoreBillingUrl);
      const details = await service.getDetails([PRO_MONTHLY_PRODUCT_ID, PRO_YEARLY_PRODUCT_ID]);
      return details.map((d) => ({
        itemId: d.itemId,
        title: d.title,
        description: d.description,
        formattedPrice: `${d.price.value} ${d.price.currency}`,
      }));
    }
  } catch {
    return [];
  }

  return [];
}

/**
 * Initiates a real Google Play Billing purchase flow on Android (Capacitor or TWA).
 * Never fakes/unlocks permanent PRO when running outside Google Play.
 */
export async function purchaseProWithGooglePlay(
  productId: string = PRO_PRODUCT_ID,
): Promise<BillingPurchaseResult> {
  const win = getWin();
  const channel = detectBillingChannel();

  if (!win || channel === 'web_unavailable') {
    return {
      ok: false,
      status: 'unavailable_web',
      channel: 'web_unavailable',
      message:
        'Google Play Billing is only available in the Android app build. Use Rewarded Ads for free 4K or single-video PRO here.',
    };
  }

  try {
    if (channel === 'capacitor_play_billing' && win.Capacitor?.Plugins?.PlayBilling?.purchase) {
      const result = await win.Capacitor.Plugins.PlayBilling.purchase({productId});
      if (result.cancelled) {
        return {ok: false, status: 'cancelled', channel};
      }
      if (result.purchased && result.purchaseToken) {
        return {
          ok: true,
          status: 'purchased',
          channel,
          source: 'google_play',
          productId: result.productId || productId,
          purchaseToken: result.purchaseToken,
        };
      }
      return {
        ok: false,
        status: 'error',
        channel,
        message: 'Purchase was not confirmed by Google Play.',
      };
    }

    if (channel === 'twa_digital_goods' && win.getDigitalGoodsService && 'PaymentRequest' in win) {
      const request = new PaymentRequest(
        [
          {
            supportedMethods: BILLING_CONFIG.playStoreBillingUrl,
            data: {sku: productId},
          },
        ],
        {
          total: {
            label: 'Atlas Record PRO',
            amount: {currency: 'USD', value: '4.99'},
          },
        },
      );
      const response = await request.show();
      const token = (response.details as {purchaseToken?: string} | undefined)?.purchaseToken;
      await response.complete(token ? 'success' : 'fail');

      if (token) {
        return {
          ok: true,
          status: 'purchased',
          channel,
          source: 'twa_digital_goods',
          productId,
          purchaseToken: token,
        };
      }
      return {
        ok: false,
        status: 'error',
        channel,
        message: 'Google Play did not return a purchase token.',
      };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/cancel|abort/i.test(msg)) {
      return {ok: false, status: 'cancelled', channel};
    }
    return {ok: false, status: 'error', channel, message: msg};
  }

  return {
    ok: false,
    status: 'unavailable_web',
    channel: 'web_unavailable',
  };
}

export async function restoreGooglePlayPurchases(): Promise<BillingRestoreResult> {
  const win = getWin();
  const channel = detectBillingChannel();

  if (!win || channel === 'web_unavailable') {
    return {
      ok: false,
      hasActivePro: false,
      channel: 'web_unavailable',
      message: 'Restore Purchases works inside the Android Google Play app build.',
    };
  }

  try {
    if (
      channel === 'capacitor_play_billing' &&
      win.Capacitor?.Plugins?.PlayBilling?.restorePurchases
    ) {
      const res = await win.Capacitor.Plugins.PlayBilling.restorePurchases();
      const validIds = new Set([PRO_MONTHLY_PRODUCT_ID, PRO_YEARLY_PRODUCT_ID]);
      const match = (res.purchases || []).find(
        (p) => validIds.has(p.productId) && Boolean(p.purchaseToken),
      );
      if (match) {
        return {
          ok: true,
          hasActivePro: true,
          channel,
          source: 'google_play',
          productId: match.productId,
          purchaseToken: match.purchaseToken,
        };
      }
      return {ok: true, hasActivePro: false, channel};
    }

    if (channel === 'twa_digital_goods' && win.getDigitalGoodsService) {
      const service = await win.getDigitalGoodsService(BILLING_CONFIG.playStoreBillingUrl);
      const purchases = await service.listPurchases();
      const validIds = new Set([PRO_MONTHLY_PRODUCT_ID, PRO_YEARLY_PRODUCT_ID]);
      const match = purchases.find(
        (p) => validIds.has(p.itemId) && Boolean(p.purchaseToken),
      );
      if (match) {
        return {
          ok: true,
          hasActivePro: true,
          channel,
          source: 'twa_digital_goods',
          productId: match.itemId,
          purchaseToken: match.purchaseToken,
        };
      }
      return {ok: true, hasActivePro: false, channel};
    }
  } catch (err) {
    return {
      ok: false,
      hasActivePro: false,
      channel,
      message: err instanceof Error ? err.message : String(err),
    };
  }

  return {ok: true, hasActivePro: false, channel};
}
