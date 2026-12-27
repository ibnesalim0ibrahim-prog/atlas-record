import type {AyahItem, LanguageCode, SurahInfo} from '../types/atlas';
import {LANGUAGES} from './i18n';

export const SURAHS: SurahInfo[] = [
  {number: 1, nameArabic: 'الفاتحة', nameTranslit: 'Al-Fatihah', nameEnglish: 'The Opening', ayahCount: 7, revelationType: 'Meccan'},
  {number: 2, nameArabic: 'البقرة', nameTranslit: 'Al-Baqarah', nameEnglish: 'The Cow', ayahCount: 286, revelationType: 'Medinan'},
  {number: 3, nameArabic: 'آل عمران', nameTranslit: 'Ali Imran', nameEnglish: 'Family of Imran', ayahCount: 200, revelationType: 'Medinan'},
  {number: 4, nameArabic: 'النساء', nameTranslit: 'An-Nisa', nameEnglish: 'The Women', ayahCount: 176, revelationType: 'Medinan'},
  {number: 5, nameArabic: 'المائدة', nameTranslit: 'Al-Maidah', nameEnglish: 'The Table Spread', ayahCount: 120, revelationType: 'Medinan'},
  {number: 6, nameArabic: 'الأنعام', nameTranslit: 'Al-Anam', nameEnglish: 'The Cattle', ayahCount: 165, revelationType: 'Meccan'},
  {number: 7, nameArabic: 'الأعراف', nameTranslit: 'Al-Araf', nameEnglish: 'The Heights', ayahCount: 206, revelationType: 'Meccan'},
  {number: 8, nameArabic: 'الأنفال', nameTranslit: 'Al-Anfal', nameEnglish: 'The Spoils of War', ayahCount: 75, revelationType: 'Medinan'},
  {number: 9, nameArabic: 'التوبة', nameTranslit: 'At-Tawbah', nameEnglish: 'The Repentance', ayahCount: 129, revelationType: 'Medinan'},
  {number: 10, nameArabic: 'يونس', nameTranslit: 'Yunus', nameEnglish: 'Jonah', ayahCount: 109, revelationType: 'Meccan'},
  {number: 11, nameArabic: 'هود', nameTranslit: 'Hud', nameEnglish: 'Hud', ayahCount: 123, revelationType: 'Meccan'},
  {number: 12, nameArabic: 'يوسف', nameTranslit: 'Yusuf', nameEnglish: 'Joseph', ayahCount: 111, revelationType: 'Meccan'},
  {number: 13, nameArabic: 'الرعد', nameTranslit: 'Ar-Rad', nameEnglish: 'The Thunder', ayahCount: 43, revelationType: 'Medinan'},
  {number: 14, nameArabic: 'إبراهيم', nameTranslit: 'Ibrahim', nameEnglish: 'Abraham', ayahCount: 52, revelationType: 'Meccan'},
  {number: 15, nameArabic: 'الحجر', nameTranslit: 'Al-Hijr', nameEnglish: 'The Rocky Tract', ayahCount: 99, revelationType: 'Meccan'},
  {number: 16, nameArabic: 'النحل', nameTranslit: 'An-Nahl', nameEnglish: 'The Bee', ayahCount: 128, revelationType: 'Meccan'},
  {number: 17, nameArabic: 'الإسراء', nameTranslit: 'Al-Isra', nameEnglish: 'The Night Journey', ayahCount: 111, revelationType: 'Meccan'},
  {number: 18, nameArabic: 'الكهف', nameTranslit: 'Al-Kahf', nameEnglish: 'The Cave', ayahCount: 110, revelationType: 'Meccan'},
  {number: 19, nameArabic: 'مريم', nameTranslit: 'Maryam', nameEnglish: 'Mary', ayahCount: 98, revelationType: 'Meccan'},
  {number: 20, nameArabic: 'طه', nameTranslit: 'Ta-Ha', nameEnglish: 'Ta-Ha', ayahCount: 135, revelationType: 'Meccan'},
  {number: 21, nameArabic: 'الأنبياء', nameTranslit: 'Al-Anbiya', nameEnglish: 'The Prophets', ayahCount: 112, revelationType: 'Meccan'},
  {number: 22, nameArabic: 'الحج', nameTranslit: 'Al-Hajj', nameEnglish: 'The Pilgrimage', ayahCount: 78, revelationType: 'Medinan'},
  {number: 23, nameArabic: 'المؤمنون', nameTranslit: 'Al-Muminun', nameEnglish: 'The Believers', ayahCount: 118, revelationType: 'Meccan'},
  {number: 24, nameArabic: 'النور', nameTranslit: 'An-Nur', nameEnglish: 'The Light', ayahCount: 64, revelationType: 'Medinan'},
  {number: 25, nameArabic: 'الفرقان', nameTranslit: 'Al-Furqan', nameEnglish: 'The Criterion', ayahCount: 77, revelationType: 'Meccan'},
  {number: 26, nameArabic: 'الشعراء', nameTranslit: 'Ash-Shuara', nameEnglish: 'The Poets', ayahCount: 227, revelationType: 'Meccan'},
  {number: 27, nameArabic: 'النمل', nameTranslit: 'An-Naml', nameEnglish: 'The Ant', ayahCount: 93, revelationType: 'Meccan'},
  {number: 28, nameArabic: 'القصص', nameTranslit: 'Al-Qasas', nameEnglish: 'The Stories', ayahCount: 88, revelationType: 'Meccan'},
  {number: 29, nameArabic: 'العنكبوت', nameTranslit: 'Al-Ankabut', nameEnglish: 'The Spider', ayahCount: 69, revelationType: 'Meccan'},
  {number: 30, nameArabic: 'الروم', nameTranslit: 'Ar-Rum', nameEnglish: 'The Romans', ayahCount: 60, revelationType: 'Meccan'},
  {number: 31, nameArabic: 'لقمان', nameTranslit: 'Luqman', nameEnglish: 'Luqman', ayahCount: 34, revelationType: 'Meccan'},
  {number: 32, nameArabic: 'السجدة', nameTranslit: 'As-Sajdah', nameEnglish: 'The Prostration', ayahCount: 30, revelationType: 'Meccan'},
  {number: 33, nameArabic: 'الأحزاب', nameTranslit: 'Al-Ahzab', nameEnglish: 'The Combined Forces', ayahCount: 73, revelationType: 'Medinan'},
  {number: 34, nameArabic: 'سبأ', nameTranslit: 'Saba', nameEnglish: 'Sheba', ayahCount: 54, revelationType: 'Meccan'},
  {number: 35, nameArabic: 'فاطر', nameTranslit: 'Fatir', nameEnglish: 'Originator', ayahCount: 45, revelationType: 'Meccan'},
  {number: 36, nameArabic: 'يس', nameTranslit: 'Ya-Sin', nameEnglish: 'Ya Sin', ayahCount: 83, revelationType: 'Meccan'},
  {number: 37, nameArabic: 'الصافات', nameTranslit: 'As-Saffat', nameEnglish: 'Those Ranged in Ranks', ayahCount: 182, revelationType: 'Meccan'},
  {number: 38, nameArabic: 'ص', nameTranslit: 'Sad', nameEnglish: 'Sad', ayahCount: 88, revelationType: 'Meccan'},
  {number: 39, nameArabic: 'الزمر', nameTranslit: 'Az-Zumar', nameEnglish: 'The Troops', ayahCount: 75, revelationType: 'Meccan'},
  {number: 40, nameArabic: 'غافر', nameTranslit: 'Ghafir', nameEnglish: 'The Forgiver', ayahCount: 85, revelationType: 'Meccan'},
  {number: 41, nameArabic: 'فصلت', nameTranslit: 'Fussilat', nameEnglish: 'Explained in Detail', ayahCount: 54, revelationType: 'Meccan'},
  {number: 42, nameArabic: 'الشورى', nameTranslit: 'Ash-Shuraa', nameEnglish: 'The Consultation', ayahCount: 53, revelationType: 'Meccan'},
  {number: 43, nameArabic: 'الزخرف', nameTranslit: 'Az-Zukhruf', nameEnglish: 'Ornaments of Gold', ayahCount: 89, revelationType: 'Meccan'},
  {number: 44, nameArabic: 'الدخان', nameTranslit: 'Ad-Dukhan', nameEnglish: 'The Smoke', ayahCount: 59, revelationType: 'Meccan'},
  {number: 45, nameArabic: 'الجاثية', nameTranslit: 'Al-Jathiyah', nameEnglish: 'The Crouching', ayahCount: 37, revelationType: 'Meccan'},
  {number: 46, nameArabic: 'الأحقاف', nameTranslit: 'Al-Ahqaf', nameEnglish: 'The Wind-Curved Sandhills', ayahCount: 35, revelationType: 'Meccan'},
  {number: 47, nameArabic: 'محمد', nameTranslit: 'Muhammad', nameEnglish: 'Muhammad', ayahCount: 38, revelationType: 'Medinan'},
  {number: 48, nameArabic: 'الفتح', nameTranslit: 'Al-Fath', nameEnglish: 'The Victory', ayahCount: 29, revelationType: 'Medinan'},
  {number: 49, nameArabic: 'الحجرات', nameTranslit: 'Al-Hujurat', nameEnglish: 'The Rooms', ayahCount: 18, revelationType: 'Medinan'},
  {number: 50, nameArabic: 'ق', nameTranslit: 'Qaf', nameEnglish: 'Qaf', ayahCount: 45, revelationType: 'Meccan'},
  {number: 51, nameArabic: 'الذاريات', nameTranslit: 'Adh-Dhariyat', nameEnglish: 'The Winnowing Winds', ayahCount: 60, revelationType: 'Meccan'},
  {number: 52, nameArabic: 'الطور', nameTranslit: 'At-Tur', nameEnglish: 'The Mount', ayahCount: 49, revelationType: 'Meccan'},
  {number: 53, nameArabic: 'النجم', nameTranslit: 'An-Najm', nameEnglish: 'The Star', ayahCount: 62, revelationType: 'Meccan'},
  {number: 54, nameArabic: 'القمر', nameTranslit: 'Al-Qamar', nameEnglish: 'The Moon', ayahCount: 55, revelationType: 'Meccan'},
  {number: 55, nameArabic: 'الرحمن', nameTranslit: 'Ar-Rahman', nameEnglish: 'The Beneficent', ayahCount: 78, revelationType: 'Medinan'},
  {number: 56, nameArabic: 'الواقعة', nameTranslit: 'Al-Waqiah', nameEnglish: 'The Inevitable', ayahCount: 96, revelationType: 'Meccan'},
  {number: 57, nameArabic: 'الحديد', nameTranslit: 'Al-Hadid', nameEnglish: 'The Iron', ayahCount: 29, revelationType: 'Medinan'},
  {number: 58, nameArabic: 'المجادلة', nameTranslit: 'Al-Mujadila', nameEnglish: 'The Pleading Woman', ayahCount: 22, revelationType: 'Medinan'},
  {number: 59, nameArabic: 'الحشر', nameTranslit: 'Al-Hashr', nameEnglish: 'The Exile', ayahCount: 24, revelationType: 'Medinan'},
  {number: 60, nameArabic: 'الممتحنة', nameTranslit: 'Al-Mumtahanah', nameEnglish: 'She That Is Examined', ayahCount: 13, revelationType: 'Medinan'},
  {number: 61, nameArabic: 'الصف', nameTranslit: 'As-Saf', nameEnglish: 'The Ranks', ayahCount: 14, revelationType: 'Medinan'},
  {number: 62, nameArabic: 'الجمعة', nameTranslit: 'Al-Jumuah', nameEnglish: 'The Congregation', ayahCount: 11, revelationType: 'Medinan'},
  {number: 63, nameArabic: 'المنافقون', nameTranslit: 'Al-Munafiqun', nameEnglish: 'The Hypocrites', ayahCount: 11, revelationType: 'Medinan'},
  {number: 64, nameArabic: 'التغابن', nameTranslit: 'At-Taghabun', nameEnglish: 'The Mutual Disillusion', ayahCount: 18, revelationType: 'Medinan'},
  {number: 65, nameArabic: 'الطلاق', nameTranslit: 'At-Talaq', nameEnglish: 'The Divorce', ayahCount: 12, revelationType: 'Medinan'},
  {number: 66, nameArabic: 'التحريم', nameTranslit: 'At-Tahrim', nameEnglish: 'The Prohibition', ayahCount: 12, revelationType: 'Medinan'},
  {number: 67, nameArabic: 'الملك', nameTranslit: 'Al-Mulk', nameEnglish: 'The Sovereignty', ayahCount: 30, revelationType: 'Meccan'},
  {number: 68, nameArabic: 'القلم', nameTranslit: 'Al-Qalam', nameEnglish: 'The Pen', ayahCount: 52, revelationType: 'Meccan'},
  {number: 69, nameArabic: 'الحاقة', nameTranslit: 'Al-Haqqah', nameEnglish: 'The Reality', ayahCount: 52, revelationType: 'Meccan'},
  {number: 70, nameArabic: 'المعارج', nameTranslit: 'Al-Maarij', nameEnglish: 'The Ascending Stairways', ayahCount: 44, revelationType: 'Meccan'},
  {number: 71, nameArabic: 'نوح', nameTranslit: 'Nuh', nameEnglish: 'Noah', ayahCount: 28, revelationType: 'Meccan'},
  {number: 72, nameArabic: 'الجن', nameTranslit: 'Al-Jinn', nameEnglish: 'The Jinn', ayahCount: 28, revelationType: 'Meccan'},
  {number: 73, nameArabic: 'المزمل', nameTranslit: 'Al-Muzzammil', nameEnglish: 'The Enshrouded One', ayahCount: 20, revelationType: 'Meccan'},
  {number: 74, nameArabic: 'المدثر', nameTranslit: 'Al-Muddaththir', nameEnglish: 'The Cloaked One', ayahCount: 56, revelationType: 'Meccan'},
  {number: 75, nameArabic: 'القيامة', nameTranslit: 'Al-Qiyamah', nameEnglish: 'The Resurrection', ayahCount: 40, revelationType: 'Meccan'},
  {number: 76, nameArabic: 'الإنسان', nameTranslit: 'Al-Insan', nameEnglish: 'The Man', ayahCount: 31, revelationType: 'Medinan'},
  {number: 77, nameArabic: 'المرسلات', nameTranslit: 'Al-Mursalat', nameEnglish: 'The Emissaries', ayahCount: 50, revelationType: 'Meccan'},
  {number: 78, nameArabic: 'النبأ', nameTranslit: 'An-Naba', nameEnglish: 'The Tidings', ayahCount: 40, revelationType: 'Meccan'},
  {number: 79, nameArabic: 'النازعات', nameTranslit: 'An-Naziat', nameEnglish: 'Those Who Drag Forth', ayahCount: 46, revelationType: 'Meccan'},
  {number: 80, nameArabic: 'عبس', nameTranslit: 'Abasa', nameEnglish: 'He Frowned', ayahCount: 42, revelationType: 'Meccan'},
  {number: 81, nameArabic: 'التكوير', nameTranslit: 'At-Takwir', nameEnglish: 'The Overthrowing', ayahCount: 29, revelationType: 'Meccan'},
  {number: 82, nameArabic: 'الانفطار', nameTranslit: 'Al-Infitar', nameEnglish: 'The Cleaving', ayahCount: 19, revelationType: 'Meccan'},
  {number: 83, nameArabic: 'المطففين', nameTranslit: 'Al-Mutaffifin', nameEnglish: 'The Defrauding', ayahCount: 36, revelationType: 'Meccan'},
  {number: 84, nameArabic: 'الانشقاق', nameTranslit: 'Al-Inshiqaq', nameEnglish: 'The Sundering', ayahCount: 25, revelationType: 'Meccan'},
  {number: 85, nameArabic: 'البروج', nameTranslit: 'Al-Buruj', nameEnglish: 'The Mansions of the Stars', ayahCount: 22, revelationType: 'Meccan'},
  {number: 86, nameArabic: 'الطارق', nameTranslit: 'At-Tariq', nameEnglish: 'The Nightcomer', ayahCount: 17, revelationType: 'Meccan'},
  {number: 87, nameArabic: 'الأعلى', nameTranslit: 'Al-Ala', nameEnglish: 'The Most High', ayahCount: 19, revelationType: 'Meccan'},
  {number: 88, nameArabic: 'الغاشية', nameTranslit: 'Al-Ghashiyah', nameEnglish: 'The Overwhelming', ayahCount: 26, revelationType: 'Meccan'},
  {number: 89, nameArabic: 'الفجر', nameTranslit: 'Al-Fajr', nameEnglish: 'The Dawn', ayahCount: 30, revelationType: 'Meccan'},
  {number: 90, nameArabic: 'البلد', nameTranslit: 'Al-Balad', nameEnglish: 'The City', ayahCount: 20, revelationType: 'Meccan'},
  {number: 91, nameArabic: 'الشمس', nameTranslit: 'Ash-Shams', nameEnglish: 'The Sun', ayahCount: 15, revelationType: 'Meccan'},
  {number: 92, nameArabic: 'الليل', nameTranslit: 'Al-Layl', nameEnglish: 'The Night', ayahCount: 21, revelationType: 'Meccan'},
  {number: 93, nameArabic: 'الضحى', nameTranslit: 'Ad-Duhaa', nameEnglish: 'The Morning Hours', ayahCount: 11, revelationType: 'Meccan'},
  {number: 94, nameArabic: 'الشرح', nameTranslit: 'Ash-Sharh', nameEnglish: 'The Relief', ayahCount: 8, revelationType: 'Meccan'},
  {number: 95, nameArabic: 'التين', nameTranslit: 'At-Tin', nameEnglish: 'The Fig', ayahCount: 8, revelationType: 'Meccan'},
  {number: 96, nameArabic: 'العلق', nameTranslit: 'Al-Alaq', nameEnglish: 'The Clot', ayahCount: 19, revelationType: 'Meccan'},
  {number: 97, nameArabic: 'القدر', nameTranslit: 'Al-Qadr', nameEnglish: 'The Power', ayahCount: 5, revelationType: 'Meccan'},
  {number: 98, nameArabic: 'البينة', nameTranslit: 'Al-Bayyinah', nameEnglish: 'The Clear Proof', ayahCount: 8, revelationType: 'Medinan'},
  {number: 99, nameArabic: 'الزلزلة', nameTranslit: 'Az-Zalzalah', nameEnglish: 'The Earthquake', ayahCount: 8, revelationType: 'Medinan'},
  {number: 100, nameArabic: 'العاديات', nameTranslit: 'Al-Adiyat', nameEnglish: 'The Courser', ayahCount: 11, revelationType: 'Meccan'},
  {number: 101, nameArabic: 'القارعة', nameTranslit: 'Al-Qariah', nameEnglish: 'The Calamity', ayahCount: 11, revelationType: 'Meccan'},
  {number: 102, nameArabic: 'التكاثر', nameTranslit: 'At-Takathur', nameEnglish: 'The Rivalry in World Increase', ayahCount: 8, revelationType: 'Meccan'},
  {number: 103, nameArabic: 'العصر', nameTranslit: 'Al-Asr', nameEnglish: 'The Declining Day', ayahCount: 3, revelationType: 'Meccan'},
  {number: 104, nameArabic: 'الهمزة', nameTranslit: 'Al-Humazah', nameEnglish: 'The Traducer', ayahCount: 9, revelationType: 'Meccan'},
  {number: 105, nameArabic: 'الفيل', nameTranslit: 'Al-Fil', nameEnglish: 'The Elephant', ayahCount: 5, revelationType: 'Meccan'},
  {number: 106, nameArabic: 'قريش', nameTranslit: 'Quraysh', nameEnglish: 'Quraysh', ayahCount: 4, revelationType: 'Meccan'},
  {number: 107, nameArabic: 'الماعون', nameTranslit: 'Al-Maun', nameEnglish: 'The Small Kindnesses', ayahCount: 7, revelationType: 'Meccan'},
  {number: 108, nameArabic: 'الكوثر', nameTranslit: 'Al-Kawthar', nameEnglish: 'The Abundance', ayahCount: 3, revelationType: 'Meccan'},
  {number: 109, nameArabic: 'الكافرون', nameTranslit: 'Al-Kafirun', nameEnglish: 'The Disbelievers', ayahCount: 6, revelationType: 'Meccan'},
  {number: 110, nameArabic: 'النصر', nameTranslit: 'An-Nasr', nameEnglish: 'The Divine Support', ayahCount: 3, revelationType: 'Medinan'},
  {number: 111, nameArabic: 'المسد', nameTranslit: 'Al-Masad', nameEnglish: 'The Palm Fiber', ayahCount: 5, revelationType: 'Meccan'},
  {number: 112, nameArabic: 'الإخلاص', nameTranslit: 'Al-Ikhlas', nameEnglish: 'The Sincerity', ayahCount: 4, revelationType: 'Meccan'},
  {number: 113, nameArabic: 'الفلق', nameTranslit: 'Al-Falaq', nameEnglish: 'The Daybreak', ayahCount: 5, revelationType: 'Meccan'},
  {number: 114, nameArabic: 'الناس', nameTranslit: 'An-Nas', nameEnglish: 'Mankind', ayahCount: 6, revelationType: 'Meccan'},
];

// Bundled offline Ayat so key Surahs work instantaneously with zero internet connection
export const BUNDLED_SURAH_AYAT: Record<number, AyahItem[]> = {
  1: [
    {numberInSurah: 1, arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', durationSec: 5},
    {numberInSurah: 2, arabic: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ', translation: 'All praise is due to Allah, Lord of the worlds.', durationSec: 5},
    {numberInSurah: 3, arabic: 'ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', translation: 'The Entirely Merciful, the Especially Merciful,', durationSec: 4},
    {numberInSurah: 4, arabic: 'مَٰلِكِ يَوْمِ ٱلدِّينِ', translation: 'Sovereign of the Day of Recompense.', durationSec: 4},
    {numberInSurah: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', translation: 'It is You we worship and You we ask for help.', durationSec: 5},
    {numberInSurah: 6, arabic: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ', translation: 'Guide us to the straight path —', durationSec: 4},
    {numberInSurah: 7, arabic: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ', translation: 'The path of those upon whom You have bestowed favor, not of those who have evoked anger or of those who are astray.', durationSec: 8},
  ],
  19: [
    {numberInSurah: 1, arabic: 'كهيعص', translation: 'Kaf, Ha, Ya, Ayn, Sad.', durationSec: 5},
    {numberInSurah: 2, arabic: 'ذِكْرُ رَحْمَتِ رَبِّكَ عَبْدَهُۥ زَكَرِيَّآ', translation: 'A mention of the mercy of your Lord to His servant Zechariah', durationSec: 6},
    {numberInSurah: 3, arabic: 'إِذْ نَادَىٰ رَبَّهُۥ نِدَآءً خَفِيًّا', translation: 'When he called to his Lord a private supplication.', durationSec: 6},
    {numberInSurah: 4, arabic: 'قَالَ رَبِّ إِنِّى وَهَنَ ٱلْعَظْمُ مِنِّى وَٱشْتَعَلَ ٱلرَّأْسُ شَيْبًا وَلَمْ أَكُنۢ بِدُعَآئِكَ رَبِّ شَقِيًّا', translation: 'He said, "My Lord, indeed my bones have weakened, and my head has filled with white, and never have I been in my supplication to You, my Lord, unhappy."', durationSec: 10},
    {numberInSurah: 5, arabic: 'وَإِنِّى خِفْتُ ٱلْمَوَٰلِىَ مِن وَرَآءِى وَكَانَتِ ٱمْرَأَتِى عَاقِرًا فَهَبْ لِى مِن لَّدُنكَ وَلِيًّا', translation: 'And indeed, I fear the successors after me, and my wife has been barren, so give me from Yourself an heir.', durationSec: 9},
    {numberInSurah: 6, arabic: 'يَرِثُنِى وَيَرِثُ مِنْ ءَالِ يَعْقُوبَ ۖ وَٱجْعَلْهُ رَبِّ رَضِيًّا', translation: 'Who will inherit me and inherit from the family of Jacob. And make him, my Lord, pleasing to You.', durationSec: 7},
  ],
  55: [
    {numberInSurah: 1, arabic: 'ٱلرَّحْمَٰنُ', translation: 'The Most Merciful', durationSec: 4},
    {numberInSurah: 2, arabic: 'عَلَّمَ ٱلْقُرْءَانَ', translation: 'Taught the Quran,', durationSec: 4},
    {numberInSurah: 3, arabic: 'خَلَقَ ٱلْإِنسَٰنَ', translation: 'Created man,', durationSec: 4},
    {numberInSurah: 4, arabic: 'عَلَّمَهُ ٱلْبَيَانَ', translation: 'And taught him eloquence.', durationSec: 4},
    {numberInSurah: 5, arabic: 'ٱلشَّمْسُ وَٱلْقَمَرُ بِحُسْبَانٍ', translation: 'The sun and the moon move by precise calculation,', durationSec: 5},
    {numberInSurah: 6, arabic: 'وَٱلنَّجْمُ وَٱلشَّجَرُ يَسْجُدَانِ', translation: 'And the stars and trees prostrate.', durationSec: 5},
  ],
  67: [
    {numberInSurah: 1, arabic: 'تَبَٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَىْءٍ قَدِيرٌ', translation: 'Blessed is He in whose hand is dominion, and He is over all things competent —', durationSec: 7},
    {numberInSurah: 2, arabic: 'ٱلَّذِى خَلَقَ ٱلْمَوْتَ وَٱلْحَيَوٰةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ ٱلْعَزِيزُ ٱلْغَفُورُ', translation: 'He who created death and life to test you as to which of you is best in deed — and He is the Exalted in Might, the Forgiving —', durationSec: 9},
    {numberInSurah: 3, arabic: 'ٱلَّذِى خَلَقَ سَبْعَ سَمَٰوَٰتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِى خَلْقِ ٱلرَّحْمَٰنِ مِن تَفَٰوُتٍ', translation: 'Who created seven heavens in layers. You do not see in the creation of the Most Merciful any inconsistency.', durationSec: 8},
  ],
  93: [
    {numberInSurah: 1, arabic: 'وَٱلضُّحَىٰ', translation: 'By the morning brightness', durationSec: 4},
    {numberInSurah: 2, arabic: 'وَٱلَّيْلِ إِذَا سَجَىٰ', translation: 'And by the night when it covers with darkness,', durationSec: 4},
    {numberInSurah: 3, arabic: 'مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ', translation: 'Your Lord has not taken leave of you, nor has He detested you.', durationSec: 5},
    {numberInSurah: 4, arabic: 'وَلَلْءَاخِرَةُ خَيْرٌ لَّكَ مِنَ ٱلْأُولَىٰ', translation: 'And the Hereafter is better for you than the first life.', durationSec: 5},
    {numberInSurah: 5, arabic: 'وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ', translation: 'And your Lord is going to give you, and you will be satisfied.', durationSec: 6},
  ],
  97: [
    {numberInSurah: 1, arabic: 'إِنَّآ أَنزَلْنَٰهُ فِى لَيْلَةِ ٱلْقَدْرِ', translation: 'Indeed, We sent the Quran down during the Night of Decree.', durationSec: 5},
    {numberInSurah: 2, arabic: 'وَمَآ أَدْرَىٰكَ مَا لَيْلَةُ ٱلْقَدْرِ', translation: 'And what can make you know what is the Night of Decree?', durationSec: 5},
    {numberInSurah: 3, arabic: 'لَيْلَةُ ٱلْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ', translation: 'The Night of Decree is better than a thousand months.', durationSec: 6},
    {numberInSurah: 4, arabic: 'تَنَزَّلُ ٱلْمَلَٰٓئِكَةُ وَٱلرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍ', translation: 'The angels and the Spirit descend therein by permission of their Lord for every matter.', durationSec: 7},
    {numberInSurah: 5, arabic: 'سَلَٰمٌ هِىَ حَتَّىٰ مَطْلَعِ ٱلْفَجْرِ', translation: 'Peace it is until the emergence of dawn.', durationSec: 5},
  ],
  103: [
    {numberInSurah: 1, arabic: 'وَٱلْعَصْرِ', translation: 'By time,', durationSec: 4},
    {numberInSurah: 2, arabic: 'إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ', translation: 'Indeed, mankind is in loss,', durationSec: 5},
    {numberInSurah: 3, arabic: 'إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ', translation: 'Except for those who have believed and done righteous deeds and advised each other to truth and advised each other to patience.', durationSec: 8},
  ],
  112: [
    {numberInSurah: 1, arabic: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ', translation: 'Say, "He is Allah, [who is] One,', durationSec: 4},
    {numberInSurah: 2, arabic: 'ٱللَّهُ ٱلصَّمَدُ', translation: 'Allah, the Eternal Refuge.', durationSec: 4},
    {numberInSurah: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', translation: 'He neither begets nor is born,', durationSec: 4},
    {numberInSurah: 4, arabic: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ', translation: 'Nor is there to Him any equivalent."', durationSec: 5},
  ],
};

const BUNDLED_MULTI_LANG_TRANSLATIONS: Record<
  number,
  Partial<Record<LanguageCode, string[]>>
> = {
  1: {
    ar: [
      'بسم الله الرحمن الرحيم',
      'الحمد لله رب العالمين',
      'الرحمن الرحيم',
      'مالك يوم الدين',
      'إياك نعبد وإياك نستعين',
      'اهدنا الصراط المستقيم',
      'صراط الذين أنعمت عليهم غير المغضوب عليهم ولا الضالين',
    ],
    fr: [
      'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.',
      'Louange à Allah, Seigneur de l’univers.',
      'Le Tout Miséricordieux, le Très Miséricordieux,',
      'Maître du Jour de la rétribution.',
      'C’est Toi seul que nous adorons, et c’est Toi seul dont nous implorons secours.',
      'Guide-nous dans le droit chemin,',
      'le chemin de ceux que Tu as comblés de faveurs, non pas de ceux qui ont encouru Ta colère, ni des égarés.',
    ],
    es: [
      'En el nombre de Alá, el Misericordioso, el Compasivo.',
      'Alabado sea Alá, Señor de los mundos.',
      'El Misericordioso, el Compasivo.',
      'Soberano del Día del Juicio.',
      'Solo a Ti te adoramos y solo a Ti te pedimos ayuda.',
      'Guíanos por el camino recto,',
      'el camino de quienes has agraciado, no de los que incurrieron en Tu ira ni de los extraviados.',
    ],
    tr: [
      'Rahmân ve Rahîm olan Allah’ın adıyla.',
      'Hamd, âlemlerin Rabbi Allah’a mahsustur.',
      'O, Rahmân’dır ve Rahîm’dir.',
      'Din (hesap) gününün sahibidir.',
      'Yalnız Sana ibadet eder ve yalnız Senden yardım dileriz.',
      'Bizi dosdoğru yola ilet;',
      'kendilerine nimet verdiklerinin yoluna; gazaba uğramışların ve sapkınların yoluna değil.',
    ],
    ur: [
      'شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے۔',
      'سب تعریفیں اللہ کے لیے ہیں جو تمام جہانوں کا رب ہے۔',
      'بڑا مہربان نہایت رحم والا۔',
      'بدلے کے دن کا مالک۔',
      'ہم تیری ہی عبادت کرتے ہیں اور تجھ ہی سے مدد مانگتے ہیں۔',
      'ہمیں سیدھا راستہ دکھا،',
      'ان لوگوں کا راستہ جن پر تو نے انعام کیا، نہ کہ جن پر غضب ہوا اور نہ گمراہوں کا۔',
    ],
    id: [
      'Dengan menyebut nama Allah Yang Maha Pemurah lagi Maha Penyayang.',
      'Segala puji bagi Allah, Tuhan semesta alam.',
      'Maha Pemurah lagi Maha Penyayang.',
      'Yang menguasai di Hari Pembalasan.',
      'Hanya Engkaulah yang kami sembah, dan hanya kepada Engkaulah kami meminta pertolongan.',
      'Tunjukilah kami jalan yang lurus,',
      'yaitu jalan orang-orang yang telah Engkau beri nikmat, bukan jalan mereka yang dimurkai dan bukan pula yang sesat.',
    ],
    de: [
      'Im Namen Allahs, des Allerbarmers, des Barmherzigen.',
      'Alles Lob gebührt Allah, dem Herrn der Welten,',
      'dem Allerbarmer, dem Barmherzigen,',
      'dem Herrscher am Tag des Gerichts.',
      'Dir allein dienen wir, und zu Dir allein flehen wir um Hilfe.',
      'Führe uns den geraden Weg,',
      'den Weg derer, denen Du Gunst erwiesen hast, nicht derer, die Zorn erregt haben, und nicht der Irregehenden.',
    ],
    it: [
      'In nome di Allah, il Compassionevole, il Misericordioso.',
      'La lode appartiene ad Allah, Signore dei mondi,',
      'il Compassionevole, il Misericordioso,',
      'Re del Giorno del Giudizio.',
      'Te noi adoriamo e a Te chiediamo aiuto.',
      'Guidaci sulla retta via,',
      'la via di coloro che hai colmato di grazia, non di coloro che sono incorsi nella Tua ira, né degli sviati.',
    ],
    pt: [
      'Em nome de Allah, o Clemente, o Misericordioso.',
      'Louvado seja Allah, Senhor dos mundos,',
      'o Clemente, o Misericordioso,',
      'Soberano do Dia do Juízo.',
      'Só a Ti adoramos e só de Ti imploramos ajuda.',
      'Guia-nos à senda reta,',
      'a senda dos que agraciaste, não a dos que incorreram na Tua ira, nem a dos extraviados.',
    ],
  },
  19: {
    ar: [
      'كهيعص: حروف مقطعة في أوائل بعض السور للدلالة على إعجاز القرآن.',
      'هذا ذِكْرُ رحمة ربك عبده زكريا.',
      'إذ نادى ربه نداءً سرياً خفياً.',
      'قال رب إني ضعف عظمي، وشاب رأسي، ولم أكن بدعائك رب شقياً.',
      'وإني خفت الموالي من بعدي وكانت امرأتي عاقراً، فهب لي من لدنك ولياً.',
      'يرثني ويرث من آل يعقوب، واجعله رب رضياً.',
    ],
    fr: [
      'Kaf, Ha, Ya, Ayn, Sad.',
      'C’est un récit de la miséricorde de ton Seigneur envers Son serviteur Zacharie,',
      'lorsqu’il invoqua son Seigneur d’une invocation secrète.',
      'Il dit : « Ô mon Seigneur, mes os sont affaiblis et ma tête s’est enflammée de cheveux blancs. Je n’ai jamais été déçu en T’invoquant. »',
      '« Je crains mes proches après moi et ma femme est stérile. Accorde-moi un descendant de Ta part, »',
      '« qui hérite de moi et de la famille de Jacob. Et fais qu’il Te soit agréable, ô mon Seigneur. »',
    ],
    es: [
      'Kaf, Ha, Ya, Ayn, Sad.',
      'Mención de la misericordia de tu Señor para con Su siervo Zacarías,',
      'cuando invocó a su Señor en secreto.',
      'Dijo: «¡Señor mío! Mis huesos se han debilitado y mi cabeza arde en canas, pero nunca me has defraudado al suplicarte.»',
      '«Temo a mis sucesores después de mí y mi mujer es estéril; concédeme de Tu parte un heredero»',
      '«que me herede y herede de la familia de Jacob, y haz que Te sea grato, ¡oh Señor!»',
    ],
    tr: [
      'Kâf, Hâ, Yâ, Ayn, Sâd.',
      'Bu, Rabbinin kulu Zekeriyya’ya olan rahmetini anıştır.',
      'Hani o, Rabbine gizlice seslenmişti.',
      'Demişti ki: «Rabbim! Şüphesiz kemiklerim gevşedi, saçım başım ağardı. Sana dua etmekle hiç mahrum kalmadım.»',
      '«Benden sonra yerime geçecek yakınlarımdan endişe ediyorum; eşim de kısırdır. Katından bana bir varis bağışla.»',
      '«Ki bana ve Yakup hanedanına varis olsun. Rabbim, onu razı olacağın bir kul eyle.»',
    ],
    ur: [
      'کاف، ہا، یا، عین، صاد۔',
      'یہ آپ کے رب کی رحمت کا ذکر ہے جو اس نے اپنے بندے زکریا پر فرمائی۔',
      'جب انہوں نے اپنے رب کو چپکے سے پکارا۔',
      'عرض کیا: اے میرے رب! میری ہڈیاں کمزور ہو گئی ہیں اور سر بڑھاپے سے چمک اٹھا ہے، اور میں تجھ سے دعا مانگ کر کبھی محروم نہیں رہا۔',
      'اور مجھے اپنے بعد اپنے رشتہ داروں کا اندیشہ ہے اور میری بیوی بانجھ ہے، پس تو مجھے اپنے پاس سے ایک وارث عطا فرما۔',
      'جو میرا اور آلِ یعقوب کا وارث ہو، اور اے میرے رب! اسے پسندیدہ بنا دے۔',
    ],
    id: [
      'Kaf, Ha, Ya, Ain, Shad.',
      'Inilah penjelasan tentang rahmat Tuhanmu kepada hamba-Nya, Zakaria,',
      'yaitu tatkala ia berdoa kepada Tuhannya dengan suara yang lembut.',
      'Ia berkata: «Ya Tuhanku, sesungguhnya tulangku telah lemah dan kepalaku telah ditumbuhi uban, dan aku belum pernah kecewa dalam berdoa kepada-Mu.»',
      '«Sesungguhnya aku khawatir terhadap keluargaku sepeninggalku, sedang istriku adalah seorang yang mandul, maka anugerahilah aku seorang putra dari sisi-Mu,»',
      '«yang akan mewarisi aku dan mewarisi sebagian keluarga Yaqub, dan jadikanlah ia seorang yang diridhai.»',
    ],
    de: [
      'Kaf, Ha, Ya, Ain, Sad.',
      'Dies ist eine Erwähnung der Barmherzigkeit deines Herrn gegenüber Seinem Diener Zacharias,',
      'als er zu seinem Herrn im Verborgenen rief.',
      'Er sagte: «Mein Herr, meine Knochen sind schwach geworden und mein Haupt ist ergraut, doch nie bin ich bei meinem Bittgebet zu Dir enttäuscht gewesen.»',
      '«Ich fürchte die Verwandten nach mir, und meine Frau ist unfruchtbar; so schenke mir von Dir aus einen Nachfolger,»',
      '«der mich und das Haus Jakob beerbt; und mache ihn, mein Herr, wohlgefällig.»',
    ],
    it: [
      'Kaf, Ha, Ya, Ayn, Sad.',
      'Questo è il ricordo della misericordia del tuo Signore verso il Suo servo Zaccaria,',
      'quando invocò il suo Signore con voce segreta.',
      'Disse: «O mio Signore, le mie ossa si sono indebolite e il mio capo brilla di canizie, e mai sono stato deluso nell’invocarTi.»',
      '«Temo i miei congiunti dopo di me e mia moglie è sterile; concedimi da parte Tua un erede»',
      '«che erediti da me e dalla famiglia di Giacobbe, e rendilo, o mio Signore, gradito.»',
    ],
    pt: [
      'Kaf, Ha, Ya, Ayn, Sad.',
      'Esta é a menção da misericórdia de teu Senhor para com Seu servo Zacarias,',
      'quando suplicou ao seu Senhor em segredo.',
      'Disse: «Ó Senhor meu, meus ossos se enfraqueceram e minha cabeça embranqueceu, mas jamais fiquei desiludido ao suplicar-Te.»',
      '«Temo os meus parentes após mim e minha mulher é estéril; concede-me de Tua parte um herdeiro»',
      '«que herde de mim e da família de Jacó, e faze-o agradável a Ti, ó Senhor meu.»',
    ],
  },
  55: {
    ar: ['الرحمن', 'علّم القرآن', 'خلق الإنسان', 'علّمه البيان', 'الشمس والقمر بحسبان', 'والنجم والشجر يسجدان'],
    fr: ['Le Tout Miséricordieux', 'Il a enseigné le Coran.', 'Il a créé l’homme.', 'Il lui a appris à s’exprimer clairement.', 'Le soleil et la lune évoluent selon un calcul précis,', 'et l’herbe et les arbres se prosternent.'],
    es: ['El Misericordioso', 'ha enseñado el Corán,', 'ha creado al hombre,', 'le ha enseñado a expresarse.', 'El sol y la luna siguen un cálculo exacto,', 'y las estrellas y los árboles se postran.'],
    tr: ['Rahmân,', 'Kur’an’ı öğretti.', 'İnsanı yarattı.', 'Ona beyanı (ifade etmeyi) öğretti.', 'Güneş ve ay bir hesaba göre hareket eder.', 'Yıldızlar ve ağaçlar secde ederler.'],
    ur: ['نہایت مہربان (خدا)', 'نے قرآن سکھایا،', 'انسان کو پیدا کیا،', 'اسے بولنا سکھایا۔', 'سورج اور چاند ایک مقررہ حساب سے چلتے ہیں،', 'اور ستارے اور درخت سجدہ کرتے ہیں۔'],
    id: ['Yang Maha Pemurah,', 'yang telah mengajarkan Al-Qur’an.', 'Dia menciptakan manusia,', 'mengajarnya pandai berbicara.', 'Matahari dan bulan beredar menurut perhitungan,', 'dan bintang serta pepohonan tunduk kepada-Nya.'],
    de: ['Der Allerbarmer', 'hat den Koran gelehrt,', 'hat den Menschen erschaffen,', 'hat ihn die klare Darlegung gelehrt.', 'Die Sonne und der Mond laufen nach genauer Berechnung,', 'und die Sterne und die Bäume werfen sich nieder.'],
    it: ['Il Compassionevole', 'ha insegnato il Corano,', 'ha creato l’uomo,', 'gli ha insegnato a esprimersi.', 'Il sole e la luna si muovono secondo un calcolo preciso,', 'e le stelle e gli alberi si prosternano.'],
    pt: ['O Clemente', 'ensinou o Alcorão,', 'criou o ser humano,', 'ensinou-lhe a eloquência.', 'O sol e a lua seguem um cálculo exato,', 'e as estrelas e as árvores se prostram.'],
  },
  67: {
    ar: [
      'تبارك الذي بيده الملك وهو على كل شيء قدير.',
      'الذي خلق الموت والحياة ليبلوكم أيكم أحسن عملاً وهو العزيز الغفور.',
      'الذي خلق سبع سموات طباقاً ما ترى في خلق الرحمن من تفاوت.',
    ],
    fr: [
      'Béni soit Celui dans la main de qui est la royauté, et Il est Omnipotent,',
      'Celui qui a créé la mort et la vie afin de vous éprouver qui de vous œuvre le mieux.',
      'Celui qui a créé sept cieux superposés sans aucune faille dans la création du Tout Miséricordieux.',
    ],
    es: [
      'Bendito sea Aquel en cuya mano está el dominio, y Él es Todopoderoso,',
      'Quien creó la muerte y la vida para probar quién de vosotros obra mejor.',
      'Quien creó siete cielos superpuestos sin ninguna imperfección en Su creación.',
    ],
    tr: [
      'Mülk elinde olan Allah yücedir ve O her şeye gücü yetendir.',
      'Hanginizin daha güzel amel yapacağını sınamak için ölümü ve hayatı yaratandır.',
      'Yedi göğü birbiriyle uyumlu yaratan O’dur; Rahmân’ın yaratışında hiçbir düzensizlik göremezsin.',
    ],
    ur: [
      'بابرکت ہے وہ جس کے ہاتھ میں بادشاہی ہے اور وہ ہر چیز پر قادر ہے۔',
      'جس نے موت اور زندگی کو پیدا کیا تاکہ تمہیں آزمائے کہ تم میں کون بہتر عمل کرتا ہے۔',
      'جس نے تہ بہ تہ سات آسمان پیدا کیے، رحمن کی تخلیق میں کوئی خلل نہیں دیکھو گے۔',
    ],
    id: [
      'Maha Suci Allah yang di tangan-Nya segala kerajaan, dan Dia Maha Kuasa atas segala sesuatu,',
      'Yang menjadikan mati dan hidup untuk menguji siapa di antara kamu yang lebih baik amalnya.',
      'Yang telah menciptakan tujuh langit berlapis-lapis tanpa ada ketidakseimbangan sedikit pun.',
    ],
    de: [
      'Segensreich ist Derjenige, in Dessen Hand die Herrschaft ist, und Er hat zu allem die Macht,',
      'Der den Tod und das Leben erschaffen hat, um zu prüfen, wer von euch am besten handelt.',
      'Der sieben Himmel in Schichten erschaffen hat; du siehst in der Schöpfung kein Missverhältnis.',
    ],
    it: [
      'Benedetto Colui nella cui mano è la sovranità, Egli è Onnipotente,',
      'Colui che ha creato la morte e la vita per mettervi alla prova e vedere chi opera meglio.',
      'Colui che ha creato sette cieli sovrapposti senza alcuna imperfezione nella creazione.',
    ],
    pt: [
      'Bendito seja Aquele em cuja mão está a soberania, e Ele é Onipotente,',
      'Que criou a morte e a vida para testar qual de vós pratica as melhores ações.',
      'Que criou sete céus sobrepostos sem qualquer imperfeição na Sua criação.',
    ],
  },
  93: {
    ar: ['والضحى', 'والليل إذا سجى', 'ما ودّعك ربك وما قلى', 'وللآخرة خير لك من الأولى', 'ولسوف يعطيك ربك فترضى'],
    fr: ['Par le jour montant !', 'Et par la nuit quand elle couvre tout !', 'Ton Seigneur ne t’a ni abandonné, ni détesté.', 'La vie dernière t’est certes meilleure que la vie présente.', 'Ton Seigneur t’accordera certes Ses faveurs, et alors tu seras satisfait.'],
    es: ['¡Por la claridad de la mañana!', '¡Y por la noche cuando se serena!', 'Tu Señor no te ha abandonado ni te ha aborrecido.', 'La otra vida será mejor para ti que la primera.', 'Tu Señor te dará y quedarás satisfecho.'],
    tr: ['Kuşluk vaktine andolsun,', 'karardığı zaman geceye andolsun ki,', 'Rabbin seni terk etmedi ve sana darılmadı.', 'Ahiret senin için dünyadan elbette daha hayırlıdır.', 'Rabbin sana verecek ve sen hoşnut olacaksın.'],
    ur: ['قسم ہے چاشت کے وقت کی،', 'اور رات کی جب چھا جائے،', 'آپ کے رب نے نہ آپ کو چھوڑا اور نہ ناراض ہوا۔', 'اور یقیناً آخرت آپ کے لیے دنیا سے بہتر ہے۔', 'اور عنقریب آپ کا رب آپ کو اتنا دے گا کہ آپ خوش ہو جائیں گے۔'],
    id: ['Demi waktu dhuha (ketika matahari naik),', 'dan demi malam apabila telah sunyi,', 'Tuhanmu tiada meninggalkan kamu dan tiada pula benci kepadamu.', 'Sungguh akhirat itu lebih baik bagimu daripada dunia.', 'Dan kelak Tuhanmu pasti memberikan karunia-Nya kepadamu sehingga engkau puas.'],
    de: ['Beim Morgenlicht', 'und bei der Nacht, wenn sie ruhiger wird!', 'Dein Herr hat dich weder verlassen noch verabscheut.', 'Das Jenseits ist wahrlich besser für dich als das Diesseits.', 'Und dein Herr wird dir gewiss geben, bis du zufrieden bist.'],
    it: ['Per il mattino luminoso,', 'e per la notte quando si calma!', 'Il tuo Signore non ti ha abbandonato e non ti disprezza.', 'L’altra vita sarà certamente migliore per te della prima.', 'Il tuo Signore ti donerà e sarai pienamente soddisfatto.'],
    pt: ['Pela claridade da manhã,', 'e pela noite quando se aquieta!', 'Teu Senhor não te abandonou nem te detesta.', 'A outra vida será certamente melhor para ti do que a primeira.', 'E teu Senhor te concederá até que fiques satisfeito.'],
  },
  97: {
    ar: [
      'إنا أنزلناه في ليلة القدر.',
      'وما أدراك ما ليلة القدر.',
      'ليلة القدر خير من ألف شهر.',
      'تنزل الملائكة والروح فيها بإذن ربهم من كل أمر.',
      'سلام هي حتى مطلع الفجر.',
    ],
    fr: [
      'Nous l’avons certes fait descendre pendant la Nuit d’Al-Qadr.',
      'Et qui te dira ce qu’est la Nuit d’Al-Qadr ?',
      'La Nuit d’Al-Qadr est meilleure que mille mois.',
      'Durant celle-ci descendent les Anges ainsi que l’Esprit, par permission de leur Seigneur pour tout ordre.',
      'Elle est paix et salut jusqu’à l’apparition de l’aube.',
    ],
    es: [
      'Ciertamente lo hicimos descender en la Noche del Decreto.',
      '¿Y qué te hará comprender qué es la Noche del Decreto?',
      'La Noche del Decreto es mejor que mil meses.',
      'Descienden en ella los ángeles y el Espíritu con permiso de su Señor para cada asunto.',
      'Es paz hasta el despuntar del alba.',
    ],
    tr: [
      'Şüphesiz biz onu (Kur’an’ı) Kadir Gecesi’nde indirdik.',
      'Kadir Gecesi’nin ne olduğunu sen ne bileceksin!',
      'Kadir Gecesi bin aydan daha hayırlıdır.',
      'Melekler ve Ruh o gece Rablerinin izniyle her iş için iner de iner.',
      'O gece, tan yeri ağarıncaya kadar bir esenliktir.',
    ],
    ur: [
      'بے شک ہم نے اس (قرآن) کو شبِ قدر میں نازل کیا۔',
      'اور آپ کیا جانیں کہ شبِ قدر کیا ہے؟',
      'شبِ قدر ہزار مہینوں سے بہتر ہے۔',
      'اس میں فرشتے اور روح اپنے رب کے حکم سے ہر کام کے لیے اترتے ہیں۔',
      'وہ رات طلوعِ فجر تک سراسر سلامتی ہے۔',
    ],
    id: [
      'Sesungguhnya Kami telah menurunkannya (Al-Qur’an) pada malam Lailatul Qadar.',
      'Dan tahukah kamu apakah malam Lailatul Qadar itu?',
      'Malam Lailatul Qadar itu lebih baik daripada seribu bulan.',
      'Pada malam itu turun para malaikat dan Ruh dengan izin Tuhannya untuk mengatur segala urusan.',
      'Malam itu penuh kesejahteraan sampai terbit fajar.',
    ],
    de: [
      'Wir haben ihn wahrlich in der Nacht der Bestimmung herabgesandt.',
      'Und was lässt dich wissen, was die Nacht der Bestimmung ist?',
      'Die Nacht der Bestimmung ist besser als tausend Monate.',
      'Es kommen die Engel und der Geist in ihr mit der Erlaubnis ihres Herrn zu jeder Angelegenheit herab.',
      'Frieden ist sie bis zum Anbruch der Morgendämmerung.',
    ],
    it: [
      'In verità lo abbiamo fatto scendere nella Notte del Destino.',
      'E chi ti farà comprendere cos’è la Notte del Destino?',
      'La Notte del Destino è migliore di mille mesi.',
      'In essa scendono gli angeli e lo Spirito, con il permesso del loro Signore, per ogni decreto.',
      'È pace fino al sorgere dell’alba.',
    ],
    pt: [
      'Por certo que o revelamos na Noite do Decreto.',
      'E o que te fará compreender o que é a Noite do Decreto?',
      'A Noite do Decreto é melhor do que mil meses.',
      'Nela descem os anjos e o Espírito, com a permissão de seu Senhor, para toda ordem.',
      'Paz é ela até ao despontar da aurora.',
    ],
  },
  103: {
    ar: ['والعصر', 'إن الإنسان لفي خسر', 'إلا الذين آمنوا وعملوا الصالحات وتواصوا بالحق وتواصوا بالصبر.'],
    fr: ['Par le Temps !', 'L’homme est certes en perdition,', 'sauf ceux qui croient et accomplissent les bonnes œuvres, s’enjoignent mutuellement la vérité et la patience.'],
    es: ['¡Por el tiempo!', 'El ser humano está en perdición,', 'excepto quienes creen, obran el bien y se aconsejan mutuamente la verdad y la paciencia.'],
    tr: ['Asra (zamana) andolsun ki,', 'insan gerçekten ziyan içindedir;', 'ancak iman edip salih amel işleyenler, birbirine hakkı ve sabrı tavsiye edenler müstesna.'],
    ur: ['قسم ہے زمانے کی،', 'بے شک انسان گھاٹے میں ہے،', 'سوائے ان لوگوں کے جو ایمان لائے، نیک عمل کیے اور ایک دوسرے کو حق اور صبر کی تلقین کی۔'],
    id: ['Demi masa,', 'sesungguhnya manusia benar-benar dalam kerugian,', 'kecuali orang-orang yang beriman, beramal saleh, serta saling menasihati dalam kebenaran dan kesabaran.'],
    de: ['Bei der Zeit!', 'Der Mensch befindet sich wahrlich in Verlust,', 'außer denen, die glauben, rechtschaffene Werke tun und einander die Wahrheit und die Standhaftigkeit ans Herz legen.'],
    it: ['Per il Tempo!', 'In verità l’uomo è in perdita,', 'eccetto coloro che credono, compiono il bene e si esortano a vicenda alla verità e alla pazienza.'],
    pt: ['Pelo tempo!', 'Em verdade, o ser humano está em perdição,', 'exceto os que creem, praticam o bem e se aconselham mutuamente na verdade e na paciência.'],
  },
  112: {
    ar: ['قل هو الله أحد', 'الله الصمد', 'لم يلد ولم يولد', 'ولم يكن له كفواً أحد.'],
    fr: ['Dis : « Il est Allah, Unique.', 'Allah, Le Seul à être imploré pour ce que nous désirons.', 'Il n’a jamais engendré, n’a pas été engendré non plus.', 'Et nul n’est égal à Lui. »'],
    es: ['Di: «Él es Alá, Uno.', 'Alá, el Eterno Absoluto.', 'No ha engendrado ni ha sido engendrado.', 'Y no hay nadie comparable a Él.»'],
    tr: ['De ki: O, Allah’tır, bir tektir.', 'Allah Samed’dir (her şey O’na muhtaçtır).', 'O doğurmamış ve doğrulmamıştır.', 'Hiçbir şey O’na denk değildir.'],
    ur: ['کہہ دیجیے کہ وہ اللہ ایک ہے۔', 'اللہ بے نیاز ہے۔', 'نہ اس نے کسی کو جنا اور نہ وہ جنا گیا۔', 'اور کوئی اس کے برابر نہیں ہے۔'],
    id: ['Katakanlah: Dialah Allah, Yang Maha Esa.', 'Allah tempat bergantung segala sesuatu.', 'Dia tiada beranak dan tidak pula diperanakkan,', 'dan tidak ada sesuatu pun yang setara dengan Dia.'],
    de: ['Sprich: Er ist Allah, ein Einer.', 'Allah, der Überlegene.', 'Er hat nicht gezeugt und ist nicht gezeugt worden,', 'und niemand ist Ihm jemals gleich.'],
    it: ['Di’: «Egli è Allah, l’Unico,', 'Allah l’Assoluto.', 'Non ha generato e non è stato generato,', 'e nessuno è uguale a Lui.»'],
    pt: ['Dize: Ele é Allah, Único.', 'Allah, o Absoluto.', 'Não gerou e não foi gerado.', 'E não há ninguém comparável a Ele.'],
  },
};

function getBundledAyat(surahNumber: number, lang: LanguageCode): AyahItem[] | null {
  const base = BUNDLED_SURAH_AYAT[surahNumber];
  if (!base) return null;
  const localized = BUNDLED_MULTI_LANG_TRANSLATIONS[surahNumber]?.[lang];
  if (!localized) return base;
  return base.map((item, idx) => ({
    ...item,
    translation: localized[idx] || item.translation,
  }));
}

function estimateDurationSec(arabicText: string): number {
  const words = arabicText.trim().split(/\s+/).length;
  return Math.max(4, Math.min(14, Math.round(words * 0.68 + 2)));
}

export async function fetchSurahAyat(
  surahNumber: number,
  translationLang: LanguageCode,
  lowDataMode = false,
): Promise<AyahItem[]> {
  const edition =
    LANGUAGES.find((l) => l.code === translationLang)?.quranEdition || 'en.sahih';
  const cacheKey = `atlas_surah_v1_${surahNumber}_${edition}`;

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as AyahItem[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage read error
  }

  // If offline or low data mode and bundled exists, return localized bundled immediately
  if (!navigator.onLine || (lowDataMode && BUNDLED_SURAH_AYAT[surahNumber])) {
    const bundled = getBundledAyat(surahNumber, translationLang);
    if (bundled) return bundled;
  }

  try {
    const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,${edition}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    const editions = payload?.data;
    if (Array.isArray(editions) && editions.length >= 2) {
      const arabicAyahs = editions[0].ayahs as Array<{numberInSurah: number; text: string}>;
      const transAyahs = editions[1].ayahs as Array<{numberInSurah: number; text: string}>;
      const merged: AyahItem[] = arabicAyahs.map((a, idx) => ({
        numberInSurah: a.numberInSurah,
        arabic: a.text,
        translation: transAyahs[idx]?.text || '',
        durationSec: estimateDurationSec(a.text),
      }));
      try {
        localStorage.setItem(cacheKey, JSON.stringify(merged));
      } catch {
        // quota full
      }
      return merged;
    }
  } catch {
    // Fallback below
  }

  const bundled = getBundledAyat(surahNumber, translationLang);
  if (bundled) {
    return bundled;
  }

  // Graceful fallback for offline uncached Surah
  const info = SURAHS.find((s) => s.number === surahNumber) || SURAHS[0];
  return [
    {
      numberInSurah: 1,
      arabic: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
      translation: `${info.nameArabic} · ${info.nameTranslit} (${info.nameEnglish})`,
      durationSec: 6,
    },
  ];
}

export function getSurahByNumber(num: number): SurahInfo {
  return SURAHS.find((s) => s.number === num) || SURAHS[0];
}
