/**
 * Capacitor Android configuration for أطلس ريكورد (Atlas Record)
 * Package Name: com.atlasrecord.app
 * Version: 1.0.0
 * Orientation: Portrait only (lock android:screenOrientation="portrait" in AndroidManifest.xml)
 *
 * Commands to build the real Android project:
 *   npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen @capacitor-community/admob
 *   npm run build
 *   npx cap add android
 *   npx cap sync android
 *   npx cap open android
 */
const config = {
  appId: 'com.atlasrecord.app',
  appName: 'أطلس ريكورد',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#000000',
  },
  plugins: {
    SplashScreen: {
      backgroundColor: '#000000',
      launchAutoHide: true,
      launchShowDuration: 1200,
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    AdMob: {
      // Replace with your real AdMob App ID in android/app/src/main/AndroidManifest.xml:
      // com.google.android.gms.ads.APPLICATION_ID = ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY
      initializeForTesting: true,
    },
  },
};

export default config;
