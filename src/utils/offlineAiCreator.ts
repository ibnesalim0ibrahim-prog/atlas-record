import {BACKGROUNDS, getBackgroundTitle, recommendBackgroundForTopic} from '../data/backgrounds';
import {getUIStrings} from '../data/i18n';
import {RECITERS} from '../data/reciters';
import {getSurahByNumber, SURAHS} from '../data/surahs';
import type {AICompositionResult} from '../components/AIVideoModal';
import type {
  AIVideoType,
  AspectRatio,
  BackgroundId,
  EffectId,
  FilterId,
  LanguageCode,
  TransitionId,
  VideoProject,
} from '../types/atlas';

const RECITER_KEYWORDS: Array<{keywords: string[]; id: string}> = [
  {keywords: ['islam sobhi', 'islam subhi', 'إسلام صبحي', 'اسلام صبحي'], id: 'islam-sobhi'},
  {keywords: ['maher', 'muaiqly', 'معيقلي', 'المعيقلي', 'ماهر'], id: 'maher-al-muaiqly'},
  {keywords: ['mishary', 'alafasy', 'afasy', 'مشاري', 'العفاسي'], id: 'mishary-rashid'},
  {keywords: ['sudais', 'السديس', 'سديس'], id: 'abdurrahman-as-sudais'},
  {keywords: ['ghamidi', 'ghamdi', 'الغامدي'], id: 'saad-al-ghamidi'},
  {keywords: ['dosari', 'dussary', 'الدوسري'], id: 'yasser-al-dosari'},
  {keywords: ['abdulbasit', 'abdul basit', 'عبد الباسط', 'عبدالباسط'], id: 'abdulbasit-murattal'},
  {keywords: ['ajmi', 'العجمي'], id: 'ahmed-al-ajmi'},
  {keywords: ['shuraim', 'الشريم'], id: 'saud-ash-shuraim'},
  {keywords: ['qatami', 'القطامي'], id: 'nasser-al-qatami'},
  {keywords: ['kurdi', 'رعد الكردي', 'الكردي'], id: 'raad-al-kurdi'},
  {keywords: ['minshawi', 'المنشاوي'], id: 'minshawi-murattal'},
  {keywords: ['husary', 'الحصري'], id: 'husary-murattal'},
  {keywords: ['fares', 'abbad', 'فارس عباد'], id: 'fares-abbad'},
  {keywords: ['qazabri', 'القزابري'], id: 'omar-al-qazabri'},
  {keywords: ['hazza', 'balushi', 'هزاع', 'البلوشي'], id: 'hazza-al-balushi'},
  {keywords: ['idris', 'abkar', 'إدريس أبكر'], id: 'idris-abkar'},
];

const SUBTITLE_LANGUAGE_HINTS: Array<{lang: LanguageCode; patterns: string[]}> = [
  {
    lang: 'fr',
    patterns: [
      'french',
      'français',
      'francais',
      'frances',
      'fransızca',
      'französisch',
      'francese',
      'francês',
      'فرنسية',
      'الفرنسية',
      'فرنسي',
      'فرانسیسی',
      'prancis',
    ],
  },
  {
    lang: 'en',
    patterns: [
      'english',
      'anglais',
      'inglés',
      'ingles',
      'ingilizce',
      'englisch',
      'inglese',
      'inglês',
      'إنجليزية',
      'الإنجليزية',
      'انجليزية',
      'انجليزي',
      'انگریزی',
      'inggris',
    ],
  },
  {
    lang: 'ar',
    patterns: [
      'arabic translation',
      'in arabic',
      'arabe',
      'árabe',
      'arapça',
      'arabisch',
      'arabo',
      'عربية',
      'بالعربية',
      'عربي',
    ],
  },
  {
    lang: 'es',
    patterns: [
      'spanish',
      'español',
      'espanol',
      'espagnol',
      'ispanyolca',
      'spanisch',
      'spagnolo',
      'espanhol',
      'إسبانية',
      'الإسبانية',
      'اسبانيا',
      'ہسپانوی',
    ],
  },
  {
    lang: 'tr',
    patterns: [
      'turkish',
      'türkçe',
      'turkce',
      'turc',
      'turco',
      'türkisch',
      'تركية',
      'التركية',
      'ترکی',
      'turki',
    ],
  },
  {
    lang: 'ur',
    patterns: [
      'urdu',
      'ourdou',
      'أردية',
      'الأردية',
      'اردو',
    ],
  },
  {
    lang: 'id',
    patterns: [
      'indonesian',
      'indonesia',
      'indonésien',
      'indonesio',
      'endonezce',
      'indonesisch',
      'إندونيسية',
      'الإندونيسية',
      'انڈونیشیائی',
    ],
  },
  {
    lang: 'de',
    patterns: [
      'german',
      'deutsch',
      'allemand',
      'alemán',
      'aleman',
      'almanca',
      'tedesco',
      'alemão',
      'ألمانية',
      'الألمانية',
      'جرمن',
      'jerman',
    ],
  },
  {
    lang: 'it',
    patterns: [
      'italian',
      'italiano',
      'italien',
      'italyanca',
      'italienisch',
      'إيطالية',
      'الإيطالية',
      'اطالوی',
      'italia',
    ],
  },
  {
    lang: 'pt',
    patterns: [
      'portuguese',
      'português',
      'portugues',
      'portugais',
      'portekizce',
      'portugiesisch',
      'portoghese',
      'برتغالية',
      'البرتغالية',
      'پرتگالی',
      'portugis',
    ],
  },
];

export function buildOfflineAICreatorPlan(
  prompt: string,
  appLanguage: LanguageCode,
  defaultSubtitleLanguage: LanguageCode,
  preferredAspectRatio: AspectRatio,
  hasSavedLogo: boolean,
  videoType: AIVideoType = 'quran',
): AICompositionResult {
  const lower = prompt.toLowerCase();
  const t = getUIStrings(appLanguage);
  const logoPatterns = [
    'logo',
    'watermark',
    'logotipo',
    'logom',
    'شعار',
    'شعاري',
    'علامتي',
    'لوگو',
  ];
  const includeLogo =
    hasSavedLogo || logoPatterns.some((kw) => lower.includes(kw) || prompt.includes(kw));

  const isAr = appLanguage === 'ar' || appLanguage === 'ur';

  if (videoType === 'motivation') {
    const scriptLines = isAr
      ? [
          'النجاح لا يأتي بالصدفة',
          'كل يوم فرصة لتصبح أقوى',
          'الانضباط يتغلب على الكسل دائماً',
          'ابدأ الآن ولا تتراجع أبداً',
        ]
      : [
          'Success never happens by accident',
          'Every day is a chance to grow stronger',
          'Discipline beats excuses every single time',
          'Start now and never look back',
        ];
    return {
      videoType: 'motivation',
      surahNumber: 1,
      startAyah: 1,
      endAyah: 1,
      reciterId: '',
      backgroundId: 'nat-sunrise-dawn',
      subtitleLanguage: defaultSubtitleLanguage,
      includeLogo,
      filterId: 'crisp-daylight',
      effectId: 'zoom',
      transition: 'slide',
      aspectRatio: preferredAspectRatio || '9:16',
      textColor: '#FFFFFF',
      textAnimation: 'slide-up',
      stickers: [],
      title: isAr ? 'فيديو تحفيزي' : 'Motivational Video',
      note: t.aiReadyToExportBanner,
      customScriptLines: scriptLines,
      voiceOverScript: scriptLines.join('. '),
      voiceName: 'Charon',
      voiceStyle: 'Confident, inspiring, cinematic motivational narrator',
      musicMood: 'Epic cinematic motivational beat',
    };
  }

  if (videoType === 'ad') {
    const productName = prompt.trim().slice(0, 40) || (isAr ? 'منتجك المميز' : 'Featured Product');
    const hook = isAr
      ? `توقف! اكتشف ${productName}`
      : `Stop scrolling — meet ${productName}`;
    const benefits = isAr
      ? ['جودة عالية تدوم طويلاً', 'تصميم عصري يناسب يومك']
      : ['Premium quality built to last', 'Modern design made for you'];
    const cta = isAr ? 'اطلبه الآن قبل نفاد الكمية!' : 'Order now — limited offer!';
    const scriptLines = [hook, ...benefits, cta];
    return {
      videoType: 'ad',
      surahNumber: 1,
      startAyah: 1,
      endAyah: 1,
      reciterId: '',
      backgroundId: 'calm-black-gold',
      subtitleLanguage: defaultSubtitleLanguage,
      includeLogo,
      filterId: 'warm-gold',
      effectId: 'zoom',
      transition: 'zoom',
      aspectRatio: preferredAspectRatio || '9:16',
      textColor: '#FFFFFF',
      textAnimation: 'zoom',
      stickers: [],
      title: productName,
      note: t.aiReadyToExportBanner,
      productName,
      hook,
      benefits,
      cta,
      customScriptLines: scriptLines,
      voiceOverScript: scriptLines.join('. '),
      voiceName: 'Kore',
      voiceStyle: 'Energetic, persuasive, warm commercial voice-over',
      musicMood: 'Upbeat modern commercial groove',
    };
  }

  if (videoType === 'general') {
    const scriptLines = isAr
      ? [
          'إليك فكرة تستحق المشاهدة',
          'التفاصيل الأهم في ثوانٍ معدودة',
          'احفظ الفيديو للرجوع إليه لاحقاً',
          'شاركنا رأيك في التعليقات',
        ]
      : [
          'Here is something worth watching',
          'The key highlights in seconds',
          'Save this video for later',
          'Drop your thoughts in the comments',
        ];
    const hashtags = isAr
      ? ['#ريلز', '#اكسبلور', '#محتوى', '#ترند']
      : ['#reels', '#trending', '#creator', '#shorts'];
    return {
      videoType: 'general',
      surahNumber: 1,
      startAyah: 1,
      endAyah: 1,
      reciterId: '',
      backgroundId: 'city-night-neon',
      subtitleLanguage: defaultSubtitleLanguage,
      includeLogo,
      filterId: 'natural',
      effectId: 'none',
      transition: 'slide',
      aspectRatio: preferredAspectRatio || '9:16',
      textColor: '#FFFFFF',
      textAnimation: 'slide-up',
      stickers: [],
      title: isAr ? 'محتوى سوشيال ميديا' : 'Social Media Video',
      note: t.aiReadyToExportBanner,
      trendingStyle: 'Fast-paced short-form reel',
      captions: scriptLines.slice(0, 3),
      hashtags,
      customScriptLines: scriptLines,
      voiceOverScript: scriptLines.join('. '),
      voiceName: 'Zephyr',
      voiceStyle: 'Natural, lively, friendly social media creator voice',
      musicMood: 'Trendy upbeat background beat',
    };
  }

  // 1. Match Surah across Arabic, Translit & English names
  let surahNumber = 19;
  const matchedSurah = SURAHS.find((s) => {
    const arClean = s.nameArabic.replace(/[\u064B-\u065F]/g, '');
    const promptClean = prompt.replace(/[\u064B-\u065F]/g, '');
    const translitClean = s.nameTranslit.toLowerCase().replace(/^al-|^ar-|^as-|^ash-|^at-|^an-|^ad-/, '');
    return (
      promptClean.includes(arClean) ||
      lower.includes(s.nameTranslit.toLowerCase()) ||
      (translitClean.length >= 3 && lower.includes(translitClean)) ||
      lower.includes(s.nameEnglish.toLowerCase())
    );
  });
  if (matchedSurah) {
    surahNumber = matchedSurah.number;
  }

  const surahInfo = getSurahByNumber(surahNumber);

  // 2. Match Reciter across all 57 reciters
  let reciterId = 'mishary-rashid';
  const keywordReciter = RECITER_KEYWORDS.find((entry) =>
    entry.keywords.some((kw) => lower.includes(kw)),
  );
  if (keywordReciter) {
    reciterId = keywordReciter.id;
  } else {
    const dirMatch = RECITERS.find(
      (r) =>
        lower.includes(r.name.toLowerCase()) ||
        prompt.includes(r.nameArabic),
    );
    if (dirMatch) reciterId = dirMatch.id;
  }

  // 3. Match Subtitle Translation Language
  let subtitleLanguage: LanguageCode = defaultSubtitleLanguage;
  for (const item of SUBTITLE_LANGUAGE_HINTS) {
    if (item.patterns.some((p) => lower.includes(p))) {
      subtitleLanguage = item.lang;
      break;
    }
  }

  // 4. Match Background across all 108 scenes
  let backgroundId = recommendBackgroundForTopic(prompt, 'quran').id;
  if (
    lower.includes('mosque') ||
    lower.includes('mosquée') ||
    lower.includes('mezquita') ||
    lower.includes('cami') ||
    lower.includes('masjid') ||
    prompt.includes('مسجد') ||
    prompt.includes('المسجد')
  ) {
    backgroundId = 'masjid-nabawi';
  } else if (lower.includes('kaaba') || prompt.includes('كعبة') || prompt.includes('الكعبة')) {
    backgroundId = 'kaaba';
  } else if (
    lower.includes('sea') ||
    lower.includes('ocean') ||
    lower.includes('mer') ||
    lower.includes('mar') ||
    lower.includes('deniz') ||
    lower.includes('meer') ||
    lower.includes('mare') ||
    lower.includes('laut') ||
    prompt.includes('بحر') ||
    prompt.includes('سمندر')
  ) {
    backgroundId = 'sea';
  }

  return {
    videoType: 'quran',
    surahNumber,
    startAyah: 1,
    endAyah: Math.min(6, surahInfo.ayahCount),
    reciterId,
    backgroundId,
    subtitleLanguage,
    includeLogo,
    filterId: 'warm-gold',
    effectId: 'zoom',
    transition: 'fade',
    aspectRatio: preferredAspectRatio || '9:16',
    textColor: '#C4B5FD',
    stickers: ['bismillah', 'surah-badge'],
    title:
      appLanguage === 'ar' || appLanguage === 'ur'
        ? surahInfo.nameArabic
        : surahInfo.nameTranslit,
    note: t.aiReadyToExportBanner,
  };
}

/** Generate a clean crisp gold-on-emerald Atlas monogram SVG dataUrl when user asks for "with my logo" before uploading one. */
export function createDefaultAtlasLogoDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#C4B5FD"/>
        <stop offset="100%" stop-color="#6D28D9"/>
      </linearGradient>
    </defs>
    <rect x="12" y="12" width="196" height="196" rx="44" fill="#0A0A0A" fill-opacity="0.88" stroke="url(#g)" stroke-width="6"/>
    <path d="M110 46L154 150H134L124 126H96L86 150H66L110 46ZM102 108H118L110 86L102 108Z" fill="url(#g)"/>
    <text x="110" y="182" text-anchor="middle" font-family="sans-serif" font-size="18" font-weight="700" letter-spacing="4" fill="#C4B5FD">ATLAS</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface EditorAIPatch {
  transcript?: string;
  backgroundId?: BackgroundId;
  subtitleLanguage?: LanguageCode;
  showTranslation?: boolean;
  arabicSizeDelta?: number;
  arabicSize?: number;
  translationSizeDelta?: number;
  textColor?: string;
  glow?: boolean;
  aspectRatio?: AspectRatio;
  filterId?: FilterId;
  effectId?: EffectId;
  transition?: TransitionId;
  playbackSpeed?: number;
  includeLogo?: boolean;
  muted?: boolean;
  reciterId?: string;
  surahNumber?: number;
  startAyah?: number;
  endAyah?: number;
  summary: string;
}

const REMOVE_VERBS = [
  'remove',
  'hide',
  'off',
  'disable',
  'delete',
  'without',
  'احذف',
  'أخف',
  'اخف',
  'إخفاء',
  'بدون',
  'أوقف',
  'supprimer',
  'cacher',
  'sans',
  'quitar',
  'ocultar',
  'sin',
  'kaldır',
  'gizle',
  'ہٹائیں',
  'چھپائیں',
  'hapus',
  'sembunyikan',
  'entfernen',
  'ausblenden',
  'rimuovi',
  'nascondi',
  'remover',
  'ocultar',
];

function hasAny(text: string, lower: string, terms: string[]): boolean {
  return terms.some((t) => lower.includes(t) || text.includes(t));
}

export function buildOfflineEditorEditPatch(
  prompt: string,
  currentProject: VideoProject,
  appLanguage: LanguageCode,
): EditorAIPatch {
  const lower = prompt.toLowerCase();
  const changes: string[] = [];
  const patch: EditorAIPatch = {
    transcript: prompt,
    summary: '',
  };

  // 1. Background command detection in all 10 languages
  const bgMentioned = hasAny(prompt, lower, [
    'background',
    'scene',
    'bg',
    'wallpaper',
    'خلفية',
    'الخلفية',
    'منظر',
    'صورة',
    'fond',
    'arrière-plan',
    'fondo',
    'arka plan',
    'پس منظر',
    'latar',
    'hintergrund',
    'sfondo',
    'fundo',
  ]);
  const bgKeywordMap: Array<{terms: string[]; id: BackgroundId}> = [
    {terms: ['sea', 'ocean', 'بحر', 'البحر', 'mer', 'mar', 'deniz', 'meer', 'mare', 'laut', 'سمندر'], id: 'sea'},
    {terms: ['beach', 'شاطئ', 'plage', 'playa', 'sahil', 'pantai', 'strand', 'spiaggia', 'praia'], id: 'nat-beach-palm'},
    {terms: ['mountain', 'جبل', 'جبال', 'montagne', 'montaña', 'dağ', 'پہاڑ', 'gunung', 'berg', 'montagna', 'montanha'], id: 'mountains'},
    {terms: ['forest', 'trees', 'غابة', 'أشجار', 'forêt', 'bosque', 'orman', 'جنگل', 'hutan', 'wald', 'foresta', 'floresta'], id: 'forest'},
    {terms: ['waterfall', 'شلال', 'cascade', 'cascada', 'şelale', 'آبشار', 'air terjun', 'wasserfall', 'cascata', 'cachoeira'], id: 'nat-waterfall-jade'},
    {terms: ['desert', 'صحراء', 'désert', 'desierto', 'çöl', 'صحرا', 'gurun', 'wüste', 'deserto'], id: 'desert'},
    {terms: ['sunset', 'غروب', 'coucher', 'atardecer', 'günbatımı', 'غروب', 'senja', 'sonnenuntergang', 'tramonto', 'pôr do sol'], id: 'nat-sunset-amber'},
    {terms: ['sunrise', 'dawn', 'شروق', 'فجر', 'lever du soleil', 'amanecer', 'gündoğumu', 'صبح', 'matahari terbit', 'sonnenaufgang', 'alba', 'nascer do sol'], id: 'nat-sunrise-dawn'},
    {terms: ['star', 'stars', 'نجم', 'نجوم', 'étoile', 'estrella', 'yıldız', 'ستارے', 'bintang', 'stern', 'stella', 'estrela'], id: 'sky-stars-milky'},
    {terms: ['moon', 'قمر', 'هلال', 'lune', 'luna', 'ay', 'چاند', 'bulan', 'mond', 'lua'], id: 'moon'},
    {terms: ['rain', 'مطر', 'pluie', 'lluvia', 'yağmur', 'بارش', 'hujan', 'regen', 'pioggia', 'chuva'], id: 'rain'},
    {terms: ['snow', 'ثلج', 'neige', 'nieve', 'kar', 'برف', 'salju', 'schnee', 'neve'], id: 'sky-snow-winter'},
    {terms: ['kaaba', 'makkah', 'mecca', 'كعبة', 'الكعبة', 'مكة', 'la mecque', 'meca', 'kabe', 'کعبہ', 'kakbah'], id: 'kaaba'},
    {terms: ['mosque', 'masjid', 'مسجد', 'المسجد', 'mosquée', 'mezquita', 'cami', 'مسجد', 'moschee', 'moschea', 'mesquita'], id: 'masjid-nabawi'},
    {terms: ['lantern', 'ramadan', 'فانوس', 'رمضان', 'lanterne', 'linterna', 'fener', 'لینٹرن', 'lentera'], id: 'isl-lantern-ramadan'},
    {terms: ['city', 'مدينة', 'ville', 'ciudad', 'şehir', 'شہر', 'kota', 'stadt', 'città', 'cidade'], id: 'city-night-gold'},
    {terms: ['black', 'dark', 'أسود', 'داكن', 'noir', 'negro', 'siyah', 'سیاہ', 'hitam', 'schwarz', 'nero', 'preto'], id: 'calm-black-gold'},
    {terms: ['gold background', 'golden', 'خلفية ذهبية', 'ذهبي'], id: 'calm-gold-silk'},
  ];

  for (const item of bgKeywordMap) {
    if (hasAny(prompt, lower, item.terms)) {
      patch.backgroundId = item.id;
      changes.push(getBackgroundTitle(BACKGROUNDS.find((b) => b.id === item.id) || BACKGROUNDS[0], appLanguage));
      break;
    }
  }
  if (!patch.backgroundId && bgMentioned) {
    const recBg = recommendBackgroundForTopic(prompt, currentProject.mode);
    patch.backgroundId = recBg.id;
    changes.push(getBackgroundTitle(recBg, appLanguage));
  }

  // 2. Subtitle / Translation Language
  const isRemoving = hasAny(prompt, lower, REMOVE_VERBS);
  const subMentioned = hasAny(prompt, lower, [
    'translation',
    'subtitle',
    'subtitles',
    'caption',
    'translate',
    'ترجمة',
    'ترجمه',
    'مترجم',
    'traduction',
    'sous-titre',
    'traducción',
    'subtítulo',
    'çeviri',
    'altyazı',
    'ترجمہ',
    'terjemahan',
    'übersetzung',
    'untertitel',
    'traduzione',
    'sottotitoli',
    'tradução',
    'legenda',
  ]);
  for (const item of SUBTITLE_LANGUAGE_HINTS) {
    if (item.patterns.some((p) => lower.includes(p) || prompt.includes(p))) {
      patch.subtitleLanguage = item.lang;
      patch.showTranslation = true;
      changes.push(item.lang.toUpperCase());
      break;
    }
  }
  if (!patch.subtitleLanguage && subMentioned) {
    patch.showTranslation = !isRemoving;
    changes.push(patch.showTranslation ? 'Subtitles ON' : 'Subtitles OFF');
  }

  // 3. Text size (Bigger / Smaller)
  if (
    hasAny(prompt, lower, [
      'bigger',
      'larger',
      'large text',
      'increase size',
      'increase text',
      'font size up',
      'كبر',
      'تكبير',
      'أكبر',
      'اكبر',
      'plus grand',
      'agrandir',
      'más grande',
      'agrandar',
      'büyüt',
      'daha büyük',
      'بڑا',
      'perbesar',
      'lebih besar',
      'größer',
      'vergrößern',
      'più grande',
      'ingrandisci',
      'maior',
      'aumentar',
    ])
  ) {
    patch.arabicSizeDelta = 6;
    patch.translationSizeDelta = 3;
    changes.push('+Text Size');
  } else if (
    hasAny(prompt, lower, [
      'smaller',
      'small text',
      'decrease size',
      'shrink',
      'صغر',
      'تصغير',
      'أصغر',
      'اصغر',
      'plus petit',
      'réduire',
      'más pequeño',
      'küçült',
      'daha küçük',
      'چھوٹا',
      'perkecil',
      'lebih kecil',
      'kleiner',
      'verkleinern',
      'più piccolo',
      'rimpicciolisci',
      'menor',
      'diminuir',
    ])
  ) {
    patch.arabicSizeDelta = -5;
    patch.translationSizeDelta = -2;
    changes.push('-Text Size');
  }

  // 4. Text Color
  if (!bgMentioned) {
    if (hasAny(prompt, lower, ['white', 'أبيض', 'ابيض', 'blanc', 'blanco', 'beyaz', 'سفید', 'putih', 'weiß', 'bianco', 'branco'])) {
      patch.textColor = '#FFFFFF';
      changes.push('#FFFFFF');
    } else if (hasAny(prompt, lower, ['gold', 'golden', 'ذهبي', 'ذھبی', 'or ', 'dorado', 'altın', 'emas', 'oro', 'dourado'])) {
      patch.textColor = '#C4B5FD';
      changes.push('#C4B5FD');
    } else if (hasAny(prompt, lower, ['green', 'emerald', 'أخضر', 'اخضر', 'vert', 'verde', 'yeşil', 'سبز', 'hijau', 'grün'])) {
      patch.textColor = '#A3A3A3';
      changes.push('#A3A3A3');
    }
  }

  // 5. Playback Speed
  if (hasAny(prompt, lower, ['faster', 'speed up', 'fast', 'أسرع', 'اسرع', 'تسريع', 'plus vite', 'rápido', 'hızlandır', 'تیز', 'lebih cepat', 'schneller', 'più veloce', 'mais rápido'])) {
    patch.playbackSpeed = Math.min(2.5, Number(((currentProject.playbackSpeed || 1) + 0.25).toFixed(2)));
    changes.push(`${patch.playbackSpeed}x`);
  } else if (hasAny(prompt, lower, ['slower', 'slow down', 'slow', 'أبطأ', 'ابطأ', 'تبطيء', 'moins vite', 'lento', 'yavaşlat', 'آہستہ', 'lebih lambat', 'langsamer', 'più lento', 'mais devagar'])) {
    patch.playbackSpeed = Math.max(0.6, Number(((currentProject.playbackSpeed || 1) - 0.2).toFixed(2)));
    changes.push(`${patch.playbackSpeed}x`);
  }

  // 6. Aspect Ratio / Platform
  if (hasAny(prompt, lower, ['16:9', 'youtube', 'landscape', 'horizontal', 'أفقي', 'افقي', 'يوتيوب'])) {
    patch.aspectRatio = '16:9';
    changes.push('16:9');
  } else if (hasAny(prompt, lower, ['9:16', 'shorts', 'tiktok', 'reels', 'vertical', 'عمودي', 'شورت', 'ريلز', 'تيك توك'])) {
    patch.aspectRatio = '9:16';
    changes.push('9:16');
  } else if (hasAny(prompt, lower, ['1:1', 'square', 'facebook', 'مربع', 'فيسبوك', 'carré', 'cuadrado', 'kare'])) {
    patch.aspectRatio = '1:1';
    changes.push('1:1');
  } else if (hasAny(prompt, lower, ['4:5', 'portrait', 'instagram post'])) {
    patch.aspectRatio = '4:5';
    changes.push('4:5');
  }

  // 7. Effects & Filters & Transitions
  if (hasAny(prompt, lower, ['zoom', 'تكبير متحرك', 'زوم'])) {
    patch.effectId = 'zoom';
    changes.push('Zoom');
  } else if (hasAny(prompt, lower, ['blur', 'ضبابي', 'تمويه', 'flou'])) {
    patch.effectId = 'blur';
    changes.push('Blur');
  }
  if (hasAny(prompt, lower, ['black and white', 'b&w', 'bw', 'أبيض وأسود', 'ابيض واسود', 'noir et blanc'])) {
    patch.filterId = 'bw-classic';
    changes.push('B&W');
  } else if (hasAny(prompt, lower, ['vintage', 'قديم', 'سينما'])) {
    patch.filterId = 'vintage-film';
    changes.push('Vintage');
  }
  if (hasAny(prompt, lower, ['fade', 'تلاشي', 'fondu'])) {
    patch.transition = 'fade';
    changes.push('Fade');
  }

  // 8. Logo & Mute
  if (hasAny(prompt, lower, ['logo', 'watermark', 'logotipo', 'logom', 'شعار', 'شعاري', 'علامتي', 'لوگو'])) {
    patch.includeLogo = !isRemoving;
    changes.push(patch.includeLogo ? 'Logo ON' : 'Logo OFF');
  }
  if (hasAny(prompt, lower, ['mute', 'unmute', 'كتم', 'صامت', 'muet', 'silencio', 'sessiz'])) {
    patch.muted = !hasAny(prompt, lower, ['unmute', 'إلغاء كتم', 'صوت']);
    changes.push(patch.muted ? 'Muted' : 'Unmuted');
  }

  // 9. Reciter or Surah change inside Editor
  const reciterMatch = RECITER_KEYWORDS.find((entry) => entry.keywords.some((kw) => lower.includes(kw)));
  if (reciterMatch) {
    patch.reciterId = reciterMatch.id;
    const recObj = RECITERS.find((r) => r.id === reciterMatch.id);
    if (recObj) changes.push(appLanguage === 'ar' || appLanguage === 'ur' ? recObj.nameArabic : recObj.name);
  }
  const surahMatch = SURAHS.find((s) => {
    const arClean = s.nameArabic.replace(/[\u064B-\u065F]/g, '');
    const promptClean = prompt.replace(/[\u064B-\u065F]/g, '');
    const translitClean = s.nameTranslit.toLowerCase().replace(/^al-|^ar-|^as-|^ash-|^at-|^an-|^ad-/, '');
    return (
      (hasAny(prompt, lower, ['surah', 'سورة', 'sourate', 'sura', 'sure']) &&
        (promptClean.includes(arClean) ||
          lower.includes(s.nameTranslit.toLowerCase()) ||
          (translitClean.length >= 3 && lower.includes(translitClean)) ||
          lower.includes(s.nameEnglish.toLowerCase())))
    );
  });
  if (surahMatch) {
    patch.surahNumber = surahMatch.number;
    patch.startAyah = 1;
    patch.endAyah = Math.min(6, surahMatch.ayahCount);
    changes.push(appLanguage === 'ar' || appLanguage === 'ur' ? surahMatch.nameArabic : surahMatch.nameTranslit);
  }

  patch.summary =
    changes.length > 0
      ? changes.join(' · ')
      : getUIStrings(appLanguage).aiReadyToExportBanner;
  return patch;
}
