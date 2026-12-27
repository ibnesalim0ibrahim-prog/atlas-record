# أطلس ريكورد (Atlas Record)

تطبيق استوديو تحرير الفيديو الاحترافي الموجّه للهاتف بالوضع العمودي (Portrait)، بواجهة عربية فصحى (RTL)، ويعمل دون اتصال بالإنترنت (Offline-First) باستخدام `IndexedDB` و`localStorage`.

- **اسم التطبيق:** أطلس ريكورد
- **معرّف الحزمة (Package Name):** `com.atlasrecord.app`
- **الإصدار:** `1.0.0`
- **الاتجاه:** عمودي فقط (`portrait`)
- **الثيم:** الأسود والذهبي (`#000000` / `#FFC400`)

---

## 1. المتطلبات المسبقة

- Node.js `20+`
- npm `10+`
- Android Studio (مطلوب فقط عند تحويل التطبيق إلى APK / AAB)

---

## 2. ملف البيئة ومفاتيح API (`.env`)

لا يوجد أي مفتاح سري مكتوب مباشرة داخل كود الواجهة الأمامية (`src/`). انسخ ملف `.env.example` إلى `.env` ثم أدخل المفاتيح المطلوبة:

```bash
cp .env.example .env
```

### المفاتيح المطلوبة:
| المتغير | المكان | الوصف |
|---|---|---|
| `GEMINI_API_KEY` | الخادم فقط (`server.ts`) | مطلوب لميزات الذكاء الاصطناعي (إنشاء الفيديو، مساعد IA، التعليق الصوتي TTS، والنسخ الصوتي) |
| `APP_URL` | الخادم فقط | رابط استضافة الخادم (محلياً: `http://localhost:3000`) |
| `VITE_ADMOB_APP_ID` | Android / AdMob | معرّف تطبيق Google AdMob عند النشر |
| `VITE_ADMOB_BANNER_ID` | Android / AdMob | معرّف وحدة إعلان البانر |
| `VITE_ADMOB_NATIVE_ID` | Android / AdMob | معرّف وحدة الإعلان الأصلي |
| `VITE_ADMOB_INTERSTITIAL_ID` | Android / AdMob | معرّف وحدة الإعلان البيني |
| `VITE_ADMOB_REWARDED_ID` | Android / AdMob | معرّف وحدة الإعلان بمكافأة |
| `VITE_ADMOB_TESTING` | تطوير / اختبار | اجعلها `false` فقط عند النشر الفعلي على Google Play |
| `VITE_PLAY_PRO_MONTHLY_ID` | Google Play Billing | معرّف اشتراك PRO الشهري (`atlas_record_pro_monthly`) — 29 درهم / شهر |
| `VITE_PLAY_PRO_YEARLY_ID` | Google Play Billing | معرّف اشتراك PRO السنوي (`atlas_record_pro_yearly`) — 199 درهم / عام |
| `VITE_FIREBASE_*` | اختياري | للمزامنة السحابية فقط — يعمل التطبيق 100% محلياً دونها عبر `IndexedDB` |

> **ملاحظة أمنية:** لا تقم أبداً برفع ملف `.env` إلى GitHub، ولا تضع `GEMINI_API_KEY` ببادئة `VITE_`.

---

## 3. التشغيل محلياً

```bash
npm install
npm run dev
```

سيعمل التطبيق مع الخادم المحلي على الرابط: `http://localhost:3000`

---

## 4. البناء للإنتاج (Web Build)

```bash
npm run lint
npm run build
```

تُنشأ ملفات الإنتاج الجاهزة داخل مجلد `dist/` (وهو المجلد المحدد في `capacitor.config.ts`).

---

## 5. أوامر Capacitor لإنشاء مشروع Android

نفّذ الأوامر التالية بالترتيب داخل مجلد المشروع:

```bash
# 1) تثبيت حزم Capacitor
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen @capacitor-community/admob

# 2) بناء ملفات الويب داخل dist/
npm run build

# 3) إنشاء مجلد مشروع Android
npx cap add android

# 4) مزامنة ملفات dist/ والإضافات مع مشروع Android
npx cap sync android

# 5) توليد أيقونات Android وشاشة البداية (Splash Screen) تلقائياً من public/
npm install -D @capacitor/assets
mkdir -p assets
cp public/icon-1024.png assets/icon.png
cp public/splash-portrait.png assets/splash.png
npx capacitor-assets generate --android

# 6) فتح المشروع في Android Studio لبناء APK أو AAB
npx cap open android
```

### إعدادات مهمة داخل Android (`android/app/src/main/AndroidManifest.xml`):

1. **قفل الاتجاه العمودي فقط (Portrait Only):**
   أضف الخاصية التالية داخل وسم `<activity android:name=".MainActivity">`:
   ```xml
   android:screenOrientation="portrait"
   ```

2. **تحديث اسم التطبيق إلى «أطلس ريكورد»:**
   في ملف `android/app/src/main/res/values/strings.xml`:
   ```xml
   <string name="app_name">أطلس ريكورد</string>
   <string name="title_activity_main">أطلس ريكورد</string>
   ```

3. **إضافة معرّف Google AdMob الحقيقي:**
   داخل وسم `<application>` في `AndroidManifest.xml`:
   ```xml
   <meta-data
       android:name="com.google.android.gms.ads.APPLICATION_ID"
       android:value="ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY" />
   ```

4. **تثبيت الإصدار `1.0.0`:**
   في ملف `android/app/build.gradle`:
   ```gradle
   applicationId "com.atlasrecord.app"
   versionCode 1
   versionName "1.0.0"
   ```

---

## 6. الأيقونات وشاشة البداية الجاهزة داخل `public/`

- `public/icon-1024.png` — الأيقونة الرئيسية بدقة `1024×1024` (أسود وذهبي)
- `public/pwa-512x512.png` — أيقونة `512×512`
- `public/pwa-maskable-512x512.png` — أيقونة متوافقة مع قصّ Android (`512×512`)
- `public/pwa-192x192.png` — أيقونة `192×192`
- `public/apple-touch-icon.png` — أيقونة `180×180`
- `public/splash-portrait.png` — شاشة البداية العمودية (`1080×1920`)
- `public/splash-screen.png` — شاشة البداية عالية الدقة (`1280×2272`)
- `public/icon.svg` — أيقونة متجهية SVG

---

## 7. العمل دون اتصال وعلى جميع الشبكات

- يدعم التطبيق: `*6`، `*3`، `Wi-Fi`، `VPN`، `3G`، `4G`، `5G`، وعدم وجود اتصال.
- التحرير (`إنشاء فيديو`)، `أعمالي`، و`المكتبة` المخزنة محلياً تعمل دائماً دون اتصال عبر `IndexedDB` و`localStorage` وCache.
- يتم الحفظ التلقائي بعد كل تعديل لحماية المشاريع على الشبكات الضعيفة.
- تختفي شارة الاتصال تلقائياً عند الاتصال الجيد (`Wi-Fi`, `5G`, `4G`, `VPN`) وتظهر فقط عند محدودية أو انقطاع الاتصال (`⚠ اتصال محدود *6` / `⚠ اتصال محدود *3` / `⚠ اتصال ضعيف 3G` / `⚠ لا يوجد اتصال`).
- تعيد طلبات الذكاء الاصطناعي والإعلانات المحاولة تلقائياً 3 مرات مع مهلة زمنية صارمة وزر **حاول مرة أخرى** دون تجميد أو إغلاق المحرر.
