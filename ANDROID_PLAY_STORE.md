# Atlas Record — Android & Google Play Store Setup

## 1. Environment Variables (Before Release Build)
Set these in `.env` (see `.env.example`):
- `VITE_ADMOB_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`
- `VITE_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/BBBBBBBBBB`
- `VITE_ADMOB_NATIVE_ID=ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN`
- `VITE_ADMOB_INTERSTITIAL_ID=ca-app-pub-XXXXXXXXXXXXXXXX/IIIIIIIIII`
- `VITE_ADMOB_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/RRRRRRRRRR`
- `VITE_ADMOB_TESTING=false`
- `VITE_PLAY_PRO_PRODUCT_ID=atlas_record_pro_lifetime`

By default, `src/data/adConfig.ts` uses Google's official Android **test** unit IDs so you never risk an AdMob policy violation during testing.

## 2. Option A — Capacitor Android Build (Recommended for AdMob + Billing)
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor-community/admob
npm run build
npx cap add android
npx cap sync android
```
- Add your real AdMob App ID in `android/app/src/main/AndroidManifest.xml`:
  `com.google.android.gms.ads.APPLICATION_ID`
- Install a Google Play Billing plugin (e.g., `@capgo/native-purchases` or custom `PlayBilling` plugin matching `src/services/billing.ts`).
- Open in Android Studio with `npx cap open android` and generate a signed `.aab` bundle.

## 3. Option B — Trusted Web Activity (TWA via Bubblewrap)
```bash
npx @bubblewrap/cli init --manifest https://YOUR_DOMAIN/manifest.webmanifest
npx @bubblewrap/cli build
```
- Replace `REPLACE_WITH_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT` in `public/.well-known/assetlinks.json`.
- Digital Goods API (`window.getDigitalGoodsService('https://play.google.com/billing')`) is already wired in `src/services/billing.ts`.

## 4. Play Console Required Declarations
- **Privacy Policy URL:** Point to your hosted privacy policy (same text available inside Settings & PRO -> `سياسة الخصوصية`).
- **Delete Account / Data:** Available directly inside the app (Settings & PRO -> `حذف الحساب` -> `حذف كل بياناتي`), clearing IndexedDB + localStorage.
- **In-app product:** Create one-time product ID `atlas_record_pro_lifetime` in Google Play Console > Monetize > In-app products.
- **Server-side verification (recommended for release):** Validate `purchaseToken` via the Google Play Developer API before permanently granting entitlements.
