import type {LanguageCode} from '../types/atlas';

export type LegalTab = 'privacy' | 'terms' | 'delete-data';

export interface LegalSection {
  heading: string;
  body: string;
}

export interface LegalCopy {
  modalTitle: string;
  effectiveDate: string;
  tabs: Record<LegalTab, string>;
  privacySections: LegalSection[];
  termsSections: LegalSection[];
  deleteAccount: {
    title: string;
    subtitle: string;
    whatIsDeletedTitle: string;
    whatIsDeletedItems: string[];
    playNote: string;
    buttonLabel: string;
    confirmTitle: string;
    confirmBody: string;
    confirmBtn: string;
    cancelBtn: string;
    deletingBtn: string;
    successTitle: string;
    successBody: string;
    reloadBtn: string;
    errorPrefix: string;
  };
  contactLabel: string;
  contactEmail: string;
  closeBtn: string;
}

const AR_LEGAL: LegalCopy = {
  modalTitle: 'الخصوصية والشروط وحذف البيانات',
  effectiveDate: 'آخر تحديث: ديسمبر 2026',
  tabs: {
    privacy: 'سياسة الخصوصية',
    terms: 'الشروط والأحكام',
    'delete-data': 'حذف الحساب',
  },
  privacySections: [
    {
      heading: '1. البيانات التي نجمعها ونخزّنها',
      body: 'تطبيق Atlas Record يعمل أولاً محلياً على جهازك (IndexedDB و localStorage). جميع مشاريعك، الفيديوهات، الصور، التسجيلات الصوتية، والفيديوهات المصدّرة محفوظة محلياً بأمان. عند اختيارك تسجيل الدخول (Google أو حساب مجهول)، نستخدم خدمات Google Firebase (Firebase Authentication، Cloud Firestore، و Firebase Storage) لحفظ نسخة احتياطية مشفّرة من مشاريعك وحالة PRO الخاصة بحسابك فقط حتى لا تفقد أعمالك عند تغيير الهاتف أو حذف التطبيق. نحن لا نبيع أي بيانات شخصية ولا نشارك مشاريعك مع أي طرف ثالث.',
    },
    {
      heading: '2. ميزات الذكاء الاصطناعي والصوت',
      body: 'عند استخدامك لميزة «إنشاء فيديو بالذكاء الاصطناعي» أو تحويل النص إلى صوت (TTS) أو النسخ الصوتي، يُرسل فقط النص أو المقطع المطلوب معالجته إلى خادم المعالجة الآمن لتوليد النتيجة، ولا يتم الاحتفاظ به كملف شخصي عنك أو بيعه.',
    },
    {
      heading: '3. الإعلانات ومشتريات Google Play',
      body: 'النسخة المجانية من التطبيق قد تعرض إعلانات عبر Google AdMob (بانر، إعلانات أصلية، بينية، وإعلانات بمكافأة لفتح التصدير بدقة 4K أو إزالة الإعلانات لفيديو واحد). قد تجمع Google AdMob معرّفات إعلانية وفقاً لسياسة خصوصية Google. عند شراء نسخة PRO عبر Google Play Billing، تتم عملية الدفع بالكامل داخل Google Play ولا نخزّن بيانات بطاقتك البنكية.',
    },
    {
      heading: '4. حذف الحساب وجميع بياناتك',
      body: 'يمكنك في أي وقت الانتقال إلى تبويب «حذف الحساب» والضغط على زر «حذف كل بياناتي» لمسح جميع المشاريع والوسائط والملفات المصدّرة والإعدادات نهائياً من الجهاز (IndexedDB و localStorage)، وكذلك حذف بياناتك في السحابة (Firestore و Firebase Storage) إذا كنت مسجلاً الدخول.',
    },
    {
      heading: '5. خصوصية الأطفال والتحديثات',
      body: 'هذا التطبيق غير موجّه لجمع بيانات شخصية من الأطفال دون سن 13 عاماً. قد نقوم بتحديث هذه السياسة عند إضافة ميزات جديدة وسيظهر تاريخ آخر تحديث دائماً في أعلى هذه الصفحة.',
    },
  ],
  termsSections: [
    {
      heading: '1. قبول الشروط',
      body: 'باستخدامك لتطبيق Atlas Record، فإنك توافق على هذه الشروط والأحكام. إذا كنت لا توافق عليها، يرجى التوقف عن استخدام التطبيق.',
    },
    {
      heading: '2. استخدام التطبيق والمحتوى',
      body: 'أنت مسؤول بالكامل عن الفيديوهات، الصور، الموسيقى، والنصوص التي ترفعها أو تنشئها داخل التطبيق. يجب ألا تستخدم التطبيق لإنشاء محتوى ينتهك حقوق الملكية الفكرية أو القوانين المعمول بها. عند استخدام المحتوى القرآني، يرجى الحفاظ على الدقة والاحترام.',
    },
    {
      heading: '3. الميزات المجانية، الإعلانات و PRO',
      body: 'يتيح Atlas Record وضعاً مجانياً مدعوماً بالإعلانات، مع خيار مشاهدة إعلان بمكافأة لفتح دقة 4K أو ميزات PRO لفيديو واحد. ترقية PRO الدائمة تتم عبر Google Play Billing على نسخة أندرويد، وتخضع لسياسات الدفع والاسترداد الخاصة بمتجر Google Play.',
    },
    {
      heading: '4. المخرجات بالذكاء الاصطناعي',
      body: 'المحتوى المولّد بالذكاء الاصطناعي (النصوص أو التعليق الصوتي) يُقدّم كأداة مساعدة. يُرجى مراجعة السكربت والنصوص القرآنية والمعلومات قبل النشر.',
    },
    {
      heading: '5. حدود المسؤولية',
      body: 'يعمل التطبيق محلياً على جهازك، لذلك ننصح بالاحتفاظ بنسخة احتياطية من فيديوهاتك المصدّرة المهمة. لا نتحمل مسؤولية فقدان ملفات ناتج عن مسح بيانات المتصفح/التطبيق أو امتلاء مساحة الجهاز.',
    },
  ],
  deleteAccount: {
    title: 'حذف الحساب وجميع البيانات المحلية',
    subtitle:
      'تطبيق Atlas Record لا يخزّن حساباً لك على السحابة. لحذف حسابك وجميع بياناتك نهائياً من هذا الجهاز، استخدم الزر أدناه.',
    whatIsDeletedTitle: 'ماذا سيُحذف نهائياً؟',
    whatIsDeletedItems: [
      'جميع المشاريع المحفوظة في «أعمالي» (IndexedDB).',
      'جميع الفيديوهات والصور والملفات الصوتية المخزّنة محلياً.',
      'سجل الفيديوهات المصدّرة.',
      'التفضيلات، اللغة، المفضلة، الشعار المحفوظ، المسودات، وعدادات المكافآت (localStorage).',
      'جميع بياناتك السحابية في Firebase (Firestore وملفات Firebase Storage) عند تسجيل الدخول.',
    ],
    playNote:
      'ملاحظة: إذا كان لديك اشتراك أو عملية شراء عبر Google Play، يمكنك إدارتها أو استعادتها من حسابك في متجر Google Play.',
    buttonLabel: 'حذف كل بياناتي',
    confirmTitle: 'هل أنت متأكد من الحذف النهائي؟',
    confirmBody: 'لا يمكن التراجع عن هذه العملية. سيتم مسح كل المشاريع والملفات والإعدادات من هذا الجهاز فوراً.',
    confirmBtn: 'تأكيد الحذف النهائي',
    cancelBtn: 'إلغاء',
    deletingBtn: 'جاري الحذف...',
    successTitle: 'تم حذف جميع بياناتك بنجاح',
    successBody: 'تم مسح قاعدة البيانات المحلية (IndexedDB) وجميع بيانات التخزين المحلي (localStorage) من هذا الجهاز.',
    reloadBtn: 'متابعة من البداية',
    errorPrefix: 'تعذّر إكمال الحذف:',
  },
  contactLabel: 'للتواصل والدعم:',
  contactEmail: 'support@atlasrecord.app',
  closeBtn: 'إغلاق',
};

const EN_LEGAL: LegalCopy = {
  modalTitle: 'Privacy, Terms & Data Deletion',
  effectiveDate: 'Last updated: December 2026',
  tabs: {
    privacy: 'Privacy Policy',
    terms: 'Terms & Conditions',
    'delete-data': 'Delete Account',
  },
  privacySections: [
    {
      heading: '1. Data We Collect & Store',
      body: 'Atlas Record works offline-first on your device (IndexedDB and localStorage). If you choose to sign in (Google Sign-In or Anonymous Auth), we use Google Firebase (Firebase Authentication, Cloud Firestore, and Firebase Storage) to back up your project metadata, uploaded media files, and PRO entitlement strictly under your private user ID so you never lose your work when switching devices. We do not sell personal data or share your projects with third parties.',
    },
    {
      heading: '2. AI & Audio Features',
      body: 'When you use AI Video Creation, text-to-speech (TTS), or voice transcription, only the requested text or audio snippet is sent to the processing API to generate your result. It is not used to build personal advertising profiles or sold.',
    },
    {
      heading: '3. Ads & Google Play Purchases',
      body: 'The free version may display ads via Google AdMob (banner, native, interstitial, and rewarded ads to unlock 4K export or single-video PRO). Google AdMob may process advertising identifiers under Google’s Privacy Policy. Permanent PRO purchases on Android are processed securely by Google Play Billing; we never store your card details.',
    },
    {
      heading: '4. Deleting Your Account & Data',
      body: 'Open the "Delete Account" tab and tap "Delete all my data" at any time to permanently erase all local data (IndexedDB and localStorage) AND delete your Firebase cloud backup (Firestore documents and Firebase Storage files) if you are signed in.',
    },
    {
      heading: '5. Children’s Privacy & Updates',
      body: 'Atlas Record does not knowingly collect personal information from children under 13. This policy may be updated as features evolve, and the latest update date will appear at the top of this page.',
    },
  ],
  termsSections: [
    {
      heading: '1. Acceptance of Terms',
      body: 'By using Atlas Record, you agree to these Terms and Conditions. If you do not agree, please discontinue use of the app.',
    },
    {
      heading: '2. Content Responsibility',
      body: 'You are responsible for the videos, photos, audio tracks, and text you import or publish. Do not use the app to violate copyright or applicable laws. Please review Quranic text and translations for accuracy before sharing.',
    },
    {
      heading: '3. Free Mode, Ads & PRO',
      body: 'Atlas Record offers a free ad-supported tier with rewarded ads to unlock 4K export or single-video PRO. Permanent PRO upgrades on Android are handled through Google Play Billing and follow Google Play’s refund and billing policies.',
    },
    {
      heading: '4. AI-Generated Output',
      body: 'AI-generated scripts and voice-overs are provided as creative assistance. Always review generated content before publishing.',
    },
    {
      heading: '5. Limitation of Liability',
      body: 'Because projects are stored locally, please keep backups of important exported videos. We are not liable for data loss caused by clearing browser/app storage or device capacity limits.',
    },
  ],
  deleteAccount: {
    title: 'Delete Account & All Local Data',
    subtitle:
      'Atlas Record does not store a cloud account. Use the button below to permanently delete all local data from this device.',
    whatIsDeletedTitle: 'What will be permanently deleted?',
    whatIsDeletedItems: [
      'All saved projects in My Works (IndexedDB).',
      'All locally stored videos, photos, and audio blobs.',
      'Your exported video history.',
      'Preferences, language, favorites, saved logo, drafts, and reward counters (localStorage).',
      'All your Firebase cloud backup data (Firestore documents and Storage files) when signed in.',
    ],
    playNote:
      'Note: Any Google Play purchase or subscription is managed directly in your Google Play Store account.',
    buttonLabel: 'Delete all my data',
    confirmTitle: 'Are you sure you want to delete everything?',
    confirmBody: 'This action cannot be undone. All projects, media, and settings will be wiped from this device immediately.',
    confirmBtn: 'Confirm Permanent Deletion',
    cancelBtn: 'Cancel',
    deletingBtn: 'Deleting...',
    successTitle: 'All your data has been deleted',
    successBody: 'IndexedDB and localStorage have been permanently cleared on this device.',
    reloadBtn: 'Start fresh',
    errorPrefix: 'Could not complete deletion:',
  },
  contactLabel: 'Support contact:',
  contactEmail: 'support@atlasrecord.app',
  closeBtn: 'Close',
};

const FR_LEGAL: LegalCopy = {
  modalTitle: 'Confidentialité, Conditions & Suppression',
  effectiveDate: 'Dernière mise à jour : décembre 2026',
  tabs: {
    privacy: 'Confidentialité',
    terms: 'Conditions',
    'delete-data': 'Supprimer le compte',
  },
  privacySections: [
    {
      heading: '1. Données collectées et stockées',
      body: 'Atlas Record fonctionne d’abord hors ligne (IndexedDB et localStorage). Si vous vous connectez (Google ou anonyme), nous utilisons Google Firebase (Authentication, Cloud Firestore et Firebase Storage) pour sauvegarder vos projets et votre statut PRO de façon privée.',
    },
    {
      heading: '2. Fonctions IA et audio',
      body: 'Lorsque vous utilisez la création vidéo IA, la synthèse vocale (TTS) ou la transcription, seul le texte ou l’extrait demandé est envoyé au service de traitement pour générer le résultat.',
    },
    {
      heading: '3. Publicités et achats Google Play',
      body: 'La version gratuite peut afficher des annonces via Google AdMob (bannières, natives, interstitielles et vidéos récompensées pour débloquer la 4K). Sur Android, les achats PRO sont traités de façon sécurisée par Google Play Billing.',
    },
    {
      heading: '4. Suppression des données',
      body: 'Ouvrez l’onglet « Supprimer le compte » et appuyez sur « Supprimer toutes mes données » pour effacer définitivement IndexedDB et localStorage sur cet appareil.',
    },
  ],
  termsSections: [
    {
      heading: '1. Acceptation',
      body: 'En utilisant Atlas Record, vous acceptez ces conditions d’utilisation.',
    },
    {
      heading: '2. Contenu et droits',
      body: 'Vous êtes responsable des médias et textes que vous importez ou publiez. Veuillez vérifier les scripts IA et textes coraniques avant diffusion.',
    },
    {
      heading: '3. Mode gratuit et PRO',
      body: 'Le mode gratuit est financé par la publicité avec des annonces récompensées pour la 4K. La mise à niveau PRO Android utilise Google Play Billing.',
    },
  ],
  deleteAccount: {
    title: 'Supprimer le compte et toutes les données',
    subtitle: 'Atlas Record ne conserve pas de compte cloud. Vous pouvez effacer toutes vos données locales ici.',
    whatIsDeletedTitle: 'Éléments supprimés définitivement :',
    whatIsDeletedItems: [
      'Tous les projets enregistrés (IndexedDB).',
      'Toutes les vidéos, photos et audios locaux.',
      'L’historique des exports.',
      'Les préférences, favoris, logo, brouillons et compteurs (localStorage).',
    ],
    playNote: 'Les achats Google Play sont gérés directement depuis votre compte Google Play Store.',
    buttonLabel: 'Supprimer toutes mes données',
    confirmTitle: 'Confirmer la suppression définitive ?',
    confirmBody: 'Cette action est irréversible et efface immédiatement vos données locales.',
    confirmBtn: 'Confirmer la suppression',
    cancelBtn: 'Annuler',
    deletingBtn: 'Suppression...',
    successTitle: 'Toutes vos données ont été supprimées',
    successBody: 'IndexedDB et localStorage ont été vidés sur cet appareil.',
    reloadBtn: 'Recommencer',
    errorPrefix: 'Erreur lors de la suppression :',
  },
  contactLabel: 'Contact support :',
  contactEmail: 'support@atlasrecord.app',
  closeBtn: 'Fermer',
};

export function getLegalCopy(lang: LanguageCode): LegalCopy {
  if (lang === 'ar') return AR_LEGAL;
  if (lang === 'fr') return FR_LEGAL;
  return EN_LEGAL;
}
