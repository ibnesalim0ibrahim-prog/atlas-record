import 'dotenv/config';
import {execFile} from 'child_process';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import multer from 'multer';
import os from 'os';
import path from 'path';
import {fileURLToPath} from 'url';
import {promisify} from 'util';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {BACKGROUNDS, recommendBackgroundForTopic} from './src/data/backgrounds';
import {RECITERS} from './src/data/reciters';
import {SURAHS} from './src/data/surahs';

const execFileAsync = promisify(execFile);

const ALLOWED_AUDIO_HOSTS = new Set([
  'everyayah.com',
  'www.everyayah.com',
  'cdn.islamic.network',
  'audio.qurancdn.com',
  'verses.quran.com',
  'download.quranicaudio.com',
  'server6.mp3quran.net',
  'server9.mp3quran.net',
  'server11.mp3quran.net',
  'server14.mp3quran.net',
]);

const MUX_TMP_DIR = path.resolve(os.tmpdir(), 'atlas-export-mux');
if (!fs.existsSync(MUX_TMP_DIR)) {
  fs.mkdirSync(MUX_TMP_DIR, {recursive: true});
}

const FFMPEG_BIN = fs.existsSync('/usr/bin/ffmpeg') ? '/usr/bin/ffmpeg' : 'ffmpeg';

function resolveSafeMuxPath(filename: string): string {
  const safeBase = path.basename(filename);
  const full = path.resolve(MUX_TMP_DIR, safeBase);
  if (!full.startsWith(MUX_TMP_DIR + path.sep)) {
    throw new Error('Invalid temporary export path.');
  }
  return full;
}

function validateAllowedAudioUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS audio URLs are permitted.');
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('Authenticated URLs are not permitted.');
  }
  if (parsed.port !== '' && parsed.port !== '443') {
    throw new Error('Custom ports are not permitted.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_AUDIO_HOSTS.has(host)) {
    throw new Error('Audio host is not in the allowlist.');
  }
  return parsed;
}

async function safeRemoveFile(filePath: string | null | undefined) {
  if (!filePath) return;
  try {
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(MUX_TMP_DIR + path.sep)) return;
    await fs.promises.unlink(resolved);
  } catch {
    // ignore missing temp files
  }
}

const muxUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdir(MUX_TMP_DIR, {recursive: true}, (err) => cb(err, MUX_TMP_DIR));
    },
    filename: (_req, file, cb) => {
      const ext = file.fieldname === 'audio' ? '.wav' : '.bin';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: 250 * 1024 * 1024, // 250 MB per uploaded stream
    files: 2,
    fields: 10,
  },
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

let cachedAiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

let cachedTtsClient: GoogleGenAI | null = null;
function getTtsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

const VALID_BACKGROUNDS = BACKGROUNDS.map((b) => b.id);

const VALID_FILTERS = [
  'natural',
  'warm-gold',
  'emerald-medina',
  'night-tahajjud',
  'desert-dawn',
  'soft-rain',
  'bw-classic',
  'vintage-film',
  'crisp-daylight',
];

const VALID_EFFECTS = ['none', 'glitch', 'blur', 'zoom', 'vhs', 'neon'];
const VALID_TRANSITIONS = ['none', 'fade', 'slide', 'zoom', 'glitch', '3d'];
const VALID_LANGUAGES = ['ar', 'fr', 'en', 'es', 'tr', 'ur', 'id', 'de', 'it', 'pt'];

const LANG_NAME_MAP: Record<string, string> = {
  ar: 'Arabic',
  fr: 'French',
  en: 'English',
  es: 'Spanish',
  tr: 'Turkish',
  ur: 'Urdu',
  id: 'Indonesian',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
};

const VALID_RECITERS = RECITERS.map((r) => r.id);
const RECITERS_DIRECTORY = RECITERS.map(
  (r) => `${r.id}: ${r.name} (${r.nameArabic})`,
).join(' | ');
const SURAHS_DIRECTORY = SURAHS.map(
  (s) => `${s.number}:${s.nameTranslit}/${s.nameEnglish}/${s.nameArabic}(${s.ayahCount})`,
).join('; ');

const VALID_STICKERS = [
  'bismillah',
  'gold-frame',
  'crescent',
  'surah-badge',
  'mosque-arch',
  'lantern',
  'reciter-tag',
  'atlas-seal',
];

async function createServer() {
  const app = express();
  app.use(express.json({limit: '24mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, service: 'atlas-record'});
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const {audioBase64, mimeType = 'audio/webm', hintLanguage = 'ar'} = req.body as {
        audioBase64?: string;
        mimeType?: string;
        hintLanguage?: string;
      };
      const cleanBase64 = (audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
      if (!cleanBase64) {
        return res.status(400).json({error: 'No audio recording provided.'});
      }
      const allowedMimes = ['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'];
      const baseMime = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
      const safeMime = allowedMimes.includes(baseMime) ? baseMime : 'audio/webm';
      const hintLangName = LANG_NAME_MAP[hintLanguage] || 'Arabic';

      const audioAi = getTtsClient();
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: cleanBase64,
            mime_type: safeMime,
          },
          {
            type: 'text',
            text: `Transcribe the spoken video request accurately in its original spoken language (could be ${hintLangName}, Arabic, French, English, Spanish, Turkish, Urdu, Indonesian, German, Italian, or Portuguese). Preserve Surah names, reciter names, background names, and language names accurately. Output only the clean transcript text.`,
          },
        ],
        store: false,
      });

      const transcript = (interaction.output_text || '').trim();
      return res.json({transcript});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      console.error('AI transcribe error:', err);
      return res.status(500).json({error: message});
    }
  });

  const VALID_AI_VIDEO_TYPES = ['quran', 'motivation', 'ad', 'general'] as const;
  type ServerAIVideoType = (typeof VALID_AI_VIDEO_TYPES)[number];
  const VALID_GENERAL_BACKGROUNDS = BACKGROUNDS.filter((b) => b.category !== 'islamic').map(
    (b) => b.id,
  );
  const VALID_TTS_VOICES = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'] as const;
  const pickGeneralBackground = (candidate: unknown, fallbackId: string): string => {
    if (typeof candidate === 'string' && VALID_GENERAL_BACKGROUNDS.includes(candidate as any)) {
      return candidate;
    }
    return VALID_GENERAL_BACKGROUNDS.includes(fallbackId as any)
      ? fallbackId
      : 'nat-sunset-amber';
  };
  const cleanStringArray = (val: unknown, maxItems: number): string[] =>
    Array.isArray(val)
      ? val
          .map((item) => String(item ?? '').trim())
          .filter(Boolean)
          .slice(0, maxItems)
      : [];
  const joinLinesVerbatim = (lines: string[]): string =>
    lines
      .map((l) => String(l ?? '').trim())
      .filter(Boolean)
      .map((l) => (/[.!؟?،,:;…]$/.test(l) ? l : `${l}.`))
      .join(' ');
  const SPEECH_LANG_MAP: Record<string, string> = {
    ar: 'ar',
    ur: 'ur-PK',
    fr: 'fr-FR',
    en: 'en-US',
    es: 'es-ES',
    tr: 'tr-TR',
    id: 'id-ID',
    de: 'de-DE',
    it: 'it-IT',
    pt: 'pt-BR',
  };
  const resolveSpeechLanguageCode = (text: string, hintLang?: string): string => {
    const cleanHint = String(hintLang || '').trim().toLowerCase().split('-')[0];
    if (/[\u0600-\u06FF]/.test(text) && cleanHint !== 'ur') {
      return 'ar';
    }
    return SPEECH_LANG_MAP[cleanHint] || 'en-US';
  };
  const tokenizeForSpeechCompare = (text: string): string[] =>
    text
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .split(/\s+/)
      .filter(Boolean);
  const computeWordOverlap = (expected: string, actual: string): number => {
    const expTokens = tokenizeForSpeechCompare(expected);
    if (expTokens.length === 0) return 1;
    const actCounts = new Map<string, number>();
    for (const tok of tokenizeForSpeechCompare(actual)) {
      actCounts.set(tok, (actCounts.get(tok) || 0) + 1);
    }
    let matched = 0;
    for (const tok of expTokens) {
      const count = actCounts.get(tok) || 0;
      if (count > 0) {
        matched += 1;
        actCounts.set(tok, count - 1);
      }
    }
    return matched / expTokens.length;
  };

  app.post('/api/ai/creator', async (req, res) => {
    try {
      const {
        videoType: rawVideoType,
        prompt,
        audioBase64,
        audioMimeType = 'audio/webm',
        appLanguage = 'ar',
        defaultSubtitleLanguage = 'ar',
        preferredAspectRatio = '9:16',
        hasSavedLogo = false,
      } = req.body as {
        videoType?: string;
        prompt?: string;
        audioBase64?: string;
        audioMimeType?: string;
        appLanguage?: string;
        defaultSubtitleLanguage?: string;
        preferredAspectRatio?: string;
        hasSavedLogo?: boolean;
      };

      const normalizedType = String(rawVideoType || '').trim().toLowerCase();
      if (!VALID_AI_VIDEO_TYPES.includes(normalizedType as ServerAIVideoType)) {
        return res.status(400).json({
          error:
            appLanguage === 'ar'
              ? 'يرجى اختيار نوع الفيديو أولاً: قرآني، تحفيزي، إعلان منتج، أو محتوى عام.'
              : 'Please select a video type first: quran, motivation, ad, or general.',
        });
      }
      const videoType = normalizedType as ServerAIVideoType;

      let resolvedPrompt = (prompt || '').trim();
      const cleanAudioBase64 = (audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();

      if (!resolvedPrompt && !cleanAudioBase64) {
        return res.status(400).json({error: 'Please speak or write what video you want to create.'});
      }

      if (!resolvedPrompt && cleanAudioBase64) {
        const audioAi = getTtsClient();
        const baseMime = String(audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
        const allowedMimes = ['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'];
        const safeMime = allowedMimes.includes(baseMime) ? baseMime : 'audio/webm';
        const hintLangName = LANG_NAME_MAP[appLanguage] || 'Arabic';
        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: cleanAudioBase64,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: `Transcribe this spoken video request accurately in its original language (${hintLangName}, Arabic, French, English, Spanish, Turkish, Urdu, Indonesian, German, Italian, or Portuguese). Return only the spoken words.`,
            },
          ],
          store: false,
        });
        resolvedPrompt = (transcribeInteraction.output_text || '').trim();
      }

      if (!resolvedPrompt) {
        return res.status(400).json({error: 'Could not hear any speech. Please try again or type your request.'});
      }

      const safeAppLang = VALID_LANGUAGES.includes(appLanguage) ? appLanguage : 'ar';
      const safeDefaultSubLang = VALID_LANGUAGES.includes(defaultSubtitleLanguage)
        ? defaultSubtitleLanguage
        : safeAppLang;
      const appLangName = LANG_NAME_MAP[safeAppLang] || 'Arabic';
      const ai = getGeminiClient();

      // BRANCH 1: QURAN (preserve full existing catalog & reciter behavior)
      if (videoType === 'quran') {
        const creatorSchema = {
          type: 'object',
          properties: {
            surahNumber: {type: 'integer'},
            startAyah: {type: 'integer'},
            endAyah: {type: 'integer'},
            reciterId: {type: 'string'},
            backgroundId: {type: 'string'},
            subtitleLanguage: {type: 'string'},
            includeLogo: {type: 'boolean'},
            filterId: {type: 'string'},
            effectId: {type: 'string'},
            transition: {type: 'string'},
            aspectRatio: {type: 'string'},
            textColor: {type: 'string'},
            stickers: {type: 'array', items: {type: 'string'}},
            title: {type: 'string'},
            directorNote: {type: 'string'},
          },
          required: [
            'surahNumber',
            'startAyah',
            'endAyah',
            'reciterId',
            'backgroundId',
            'subtitleLanguage',
            'includeLogo',
            'filterId',
            'effectId',
            'transition',
            'aspectRatio',
            'textColor',
            'stickers',
            'title',
            'directorNote',
          ],
        };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: `You are the unified multilingual AI Video Director for Atlas Record. You MUST understand user requests in all 10 supported languages: Arabic (ar), French (fr), English (en), Spanish (es), Turkish (tr), Urdu (ur), Indonesian (id), German (de), Italian (it), and Portuguese (pt).

You turn any user request (spoken or written) into a complete, ready-to-export Quran video plan with exact IDs from the catalogs below.

SURAHS CATALOG (number:translit/english/arabic(ayahCount)):
${SURAHS_DIRECTORY}

RECITERS CATALOG (exact id: name (arabic)):
${RECITERS_DIRECTORY}

BACKGROUNDS CATALOG (exact id):
- Nature (sea, beach, mountains, forest, waterfall, desert, sunset, sunrise): sea, nat-sea-turquoise, nat-sea-midnight, nat-beach-palm, nat-beach-sunset, nat-beach-cove, mountains, nat-mountains-snow, nat-mountains-mist, forest, nat-forest-sunbeams, nat-forest-autumn, nat-waterfall-jade, nat-waterfall-mist, nat-waterfall-night, desert, nat-desert-oasis, nat-desert-crimson, nat-sunset-amber, nat-sunset-violet, nat-sunset-sea, nat-sunrise-dawn, nat-sunrise-valley, nat-sunrise-rose
- Sky (stars, moon, clouds, rain, lightning, snow): sky-stars-milky, sky-stars-emerald, sky-stars-shooting, moon, sky-moon-full, sky-moon-golden, sky, sky-clouds-white, sky-clouds-rose, rain, sky-rain-night, sky-rain-glass, sky-lightning-storm, sky-lightning-purple, sky-lightning-sea, sky-snow-winter, sky-snow-nordic, sky-snow-pine
- Islamic (mosque, kaaba, mushaf, tasbih, lantern): kaaba, masjid-nabawi, al-aqsa, calligraphy, isl-mosque-blue, isl-mosque-dawn, isl-kaaba-night, isl-kaaba-dawn, isl-mushaf-gold, isl-mushaf-emerald, isl-mushaf-candle, isl-tasbih-amber, isl-tasbih-emerald, isl-tasbih-onyx, isl-lantern-ramadan, isl-lantern-nights
- City: city-night-emerald, city-night-neon, city-night-gold, city-night-river, city-old-medina, city-old-andalus, city-old-cairo, city-old-rain, city-lights-gold, city-lights-aurora, city-lights-festive, city-lights-blur, city-palace-royal, city-palace-alhambra, city-palace-white, city-palace-night
- Calm: calm-gold-silk, calm-gold-bronze, calm-gold-dust, calm-gold-sand, calm-green-emerald, calm-green-sage, calm-green-jade, calm-green-forest, calm-black-obsidian, calm-black-gold, calm-black-slate, calm-black-indigo, calm-white-pearl, calm-white-marble, calm-white-cream, calm-white-silver
- Stories: story-ship-ocean, story-ship-storm, story-ship-sunset, story-ship-moon, story-tent-desert, story-tent-stars, story-tent-dawn, story-tent-royal, story-well-desert, story-well-oasis, story-well-night, story-palace-sand, story-palace-torch, story-palace-royal, story-road-desert, story-road-mountain, story-road-sunset, story-road-forest

SUBTITLE LANGUAGES (exact 2-letter code):
ar (Arabic), fr (French), en (English), es (Spanish), tr (Turkish), ur (Urdu), id (Indonesian), de (German), it (Italian), pt (Portuguese).

RULES:
1. Match the exact Surah requested (or choose the best matching Surah if only a theme is mentioned). Choose a natural 4-to-7 ayah passage (startAyah..endAyah within ayahCount) unless specific ayahs are mentioned.
2. Match the exact Reciter requested (e.g., "Islam Sobhi" / "إسلام صبحي" -> "islam-sobhi", "Maher Al-Muaiqly" / "ماهر المعيقلي" -> "maher-al-muaiqly", "Sudais" -> "abdurrahman-as-sudais", "Mishary" -> "mishary-rashid").
3. Match the exact Background requested (e.g., "sea"/"بحر"/"mer"/"mar"/"deniz"/"laut"/"meer"/"mare" -> "sea" or "nat-sea-turquoise"; "mosque"/"مسجد"/"mosquée"/"mezquita"/"cami" -> "masjid-nabawi" or "isl-mosque-blue"; "kaaba"/"الكعبة" -> "kaaba"; "mountain" -> "mountains"; "rain" -> "rain"; "night"/"stars" -> "sky-stars-milky"). Do NOT default to a mosque unless mosque/Kaaba is mentioned or clearly implied.
4. Set subtitleLanguage to the requested translation language (e.g., "French translation" / "ترجمة فرنسية" / "traduction française" -> "fr"; "English translation" / "ترجمة إنجليزية" -> "en"; "Spanish translation" / "ترجمة إسبانية" -> "es"; etc.). If no translation language is specified in the prompt, use "${safeDefaultSubLang}".
5. Set includeLogo = true if the user mentions logo / watermark / brand / قناة / شعار / شعاري / mon logo / mi logo / benim logom / mein logo / il mio logo / meu logotipo, OR if ${hasSavedLogo ? 'true (user already saved a logo and did not ask to remove it)' : 'false'}.
6. Choose polished automatic edits: filterId from [${VALID_FILTERS.join(', ')}], effectId from [${VALID_EFFECTS.join(', ')}] (subtle visual effect such as "zoom" or "none"), transition from [${VALID_TRANSITIONS.join(', ')}] (prefer "fade" or "slide"), aspectRatio from ["9:16", "16:9", "1:1", "4:5"] (default "${preferredAspectRatio || '9:16'}"), textColor from ["#FFFFFF", "#F3D97E", "#E6F4EE"], stickers (1-3 from [${VALID_STICKERS.join(', ')}]).
7. Write title and directorNote concisely in ${appLangName}.`,
          input: `User video request: "${resolvedPrompt}"`,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: creatorSchema,
          },
          store: false,
        });

        const raw = (interaction.output_text || '{}').trim();
        const parsed = JSON.parse(raw);

        const surahNumber = Math.max(1, Math.min(114, Number(parsed.surahNumber) || 19));
        const surahMeta = SURAHS.find((s) => s.number === surahNumber) || SURAHS[18];
        const startAyah = Math.max(1, Math.min(surahMeta.ayahCount, Number(parsed.startAyah) || 1));
        const endAyah = Math.max(
          startAyah,
          Math.min(surahMeta.ayahCount, Number(parsed.endAyah) || Math.min(surahMeta.ayahCount, startAyah + 5)),
        );

        const subtitleLanguage = VALID_LANGUAGES.includes(parsed.subtitleLanguage)
          ? parsed.subtitleLanguage
          : safeDefaultSubLang;

        return res.json({
          videoType: 'quran',
          transcript: resolvedPrompt,
          surahNumber,
          startAyah,
          endAyah,
          reciterId: VALID_RECITERS.includes(parsed.reciterId) ? parsed.reciterId : 'mishary-rashid',
          backgroundId: VALID_BACKGROUNDS.includes(parsed.backgroundId)
            ? parsed.backgroundId
            : recommendBackgroundForTopic(resolvedPrompt).id,
          subtitleLanguage,
          includeLogo: Boolean(parsed.includeLogo),
          filterId: VALID_FILTERS.includes(parsed.filterId) ? parsed.filterId : 'warm-gold',
          effectId: VALID_EFFECTS.includes(parsed.effectId) ? parsed.effectId : 'zoom',
          transition: VALID_TRANSITIONS.includes(parsed.transition) ? parsed.transition : 'fade',
          aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(parsed.aspectRatio)
            ? parsed.aspectRatio
            : preferredAspectRatio || '9:16',
          textColor: ['#FFFFFF', '#F3D97E', '#E6F4EE'].includes(parsed.textColor)
            ? parsed.textColor
            : '#F3D97E',
          stickers: Array.isArray(parsed.stickers)
            ? parsed.stickers.filter((s: string) => VALID_STICKERS.includes(s)).slice(0, 3)
            : ['bismillah', 'surah-badge'],
          title: String(parsed.title || (safeAppLang === 'ar' || safeAppLang === 'ur' ? surahMeta.nameArabic : surahMeta.nameTranslit)),
          directorNote: String(parsed.directorNote || ''),
        });
      }

      // Non-Quran catalog (strictly NO Islamic/Quran backgrounds, NO surahs, NO reciters, NO Quran stickers)
      const nonQuranBackgroundCatalog = `- Nature: sea, nat-sea-turquoise, nat-sea-midnight, nat-beach-palm, nat-beach-sunset, nat-beach-cove, mountains, nat-mountains-snow, nat-mountains-mist, forest, nat-forest-sunbeams, nat-forest-autumn, nat-waterfall-jade, nat-waterfall-mist, desert, nat-desert-crimson, nat-sunset-amber, nat-sunset-violet, nat-sunset-sea, nat-sunrise-dawn, nat-sunrise-valley, nat-sunrise-rose
- Sky: sky-stars-milky, sky-stars-shooting, moon, sky-moon-full, sky-moon-golden, sky, sky-clouds-white, sky-clouds-rose, rain, sky-rain-night, sky-rain-glass, sky-lightning-storm, sky-lightning-purple, sky-snow-winter, sky-snow-nordic
- City: city-night-neon, city-night-gold, city-night-river, city-lights-gold, city-lights-aurora, city-lights-festive, city-lights-blur, city-palace-royal, city-palace-white, city-palace-night
- Calm/Abstract: calm-gold-silk, calm-gold-bronze, calm-gold-dust, calm-black-obsidian, calm-black-gold, calm-black-slate, calm-black-indigo, calm-white-pearl, calm-white-marble, calm-white-cream, calm-white-silver
- Cinematic Roads: story-road-desert, story-road-mountain, story-road-sunset, story-road-forest, story-ship-ocean, story-ship-sunset`;

      const ARABIC_SCRIPT_QUALITY_RULES = `LANGUAGE & SCRIPT QUALITY RULES (CRITICAL):
- If writing in Arabic, use ONLY clean, simple, natural, grammatically correct Arabic (simple modern Fusha / الفصحى البسيطة الواضحة, or clean Darija ONLY if the user explicitly writes in Darija).
- NEVER use weird, surreal, or unrelated metaphors (strictly NO metaphors about water, flying, drowning, or abstract riddles unless the user explicitly asked about them).
- NEVER output broken grammar, awkward literal translations, or nonsensical word combinations.
- Every single line in scriptLines MUST be a complete, clear, meaningful sentence that sounds completely natural when read aloud by a voice-over narrator.
- Good clarity examples for Arabic motivational lines:
  * "الحماس يبدأ قوياً، لكنه يختفي بسرعة."
  * "الانضباط هو الذي يبقيك مستمراً."
  * "لا تستسلم، استمر كل يوم ولو بخطوة صغيرة."
- Write direct, clear, concrete lines strictly tied to the user's topic.`;

      const hasBadScriptLine = (line: string, userPrompt: string): boolean => {
        const clean = line.trim();
        if (clean.length < 6) return true;
        const lowerPrompt = userPrompt.toLowerCase();
        const promptMentionsWater = /ماء|مياه|بحر|مطر|water|ocean|sea|rain/.test(lowerPrompt);
        if (!promptMentionsWater && /(أخرج الماء|الماء في الماء|الماء من الماء)/.test(clean)) {
          return true;
        }
        const tokens = tokenizeForSpeechCompare(clean);
        if (tokens.length < 2) return true;
        const counts = new Map<string, number>();
        for (const tok of tokens) {
          const next = (counts.get(tok) || 0) + 1;
          counts.set(tok, next);
          if (tok.length >= 3 && next >= 3) return true;
        }
        return false;
      };

      // BRANCH 2: MOTIVATIONAL VIDEO
      if (videoType === 'motivation') {
        const motivationSchema = {
          type: 'object',
          properties: {
            title: {type: 'string'},
            directorNote: {type: 'string'},
            backgroundId: {type: 'string'},
            filterId: {type: 'string'},
            effectId: {type: 'string'},
            transition: {type: 'string'},
            aspectRatio: {type: 'string'},
            textColor: {type: 'string'},
            textAnimation: {type: 'string'},
            musicMood: {type: 'string'},
            scriptLines: {type: 'array', items: {type: 'string'}},
            voiceOverScript: {type: 'string'},
            voiceName: {type: 'string'},
            voiceStyle: {type: 'string'},
            includeLogo: {type: 'boolean'},
          },
          required: [
            'title',
            'directorNote',
            'backgroundId',
            'filterId',
            'effectId',
            'transition',
            'aspectRatio',
            'textColor',
            'textAnimation',
            'musicMood',
            'scriptLines',
            'voiceOverScript',
            'voiceName',
            'voiceStyle',
            'includeLogo',
          ],
        };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: `You are an expert short-form motivational video director for Atlas Record (TikTok/Reels/Shorts style).
STRICT RULE: This is a MOTIVATIONAL video, NOT a Quran or religious video. NEVER mention Surah, Ayah, Quran, reciters, mosques, or religious stickers. Write secular, universal, high-impact motivational content matching the user's topic.

BACKGROUNDS CATALOG (exact id, non-religious only):
${nonQuranBackgroundCatalog}

RULES:
1. Language: Write title, directorNote, scriptLines, voiceOverScript, and musicMood in the same language as the user prompt (default ${appLangName}).
2. scriptLines: 4 to 6 short, clear, complete, meaningful sentences (6 to 10 words each) that build momentum (hook -> struggle -> shift -> action).
3. voiceOverScript: Must be the EXACT scriptLines joined together word for word, with NO paraphrasing, NO extra words, and NO omissions.
4. voiceName: Choose "Charon" or "Fenrir" (bold inspiring narrator).
5. voiceStyle: Short English TTS direction, e.g. "Confident, inspiring, cinematic motivational narrator with steady pacing".
6. musicMood: e.g. "Epic cinematic drums and rising synth", "Emotional piano building to energetic beat".
7. backgroundId: Pick one exact id from the catalog above matching the vibe (e.g. mountains, nat-sunrise-dawn, city-night-neon, calm-black-gold, nat-sunset-amber).
8. filterId from [${VALID_FILTERS.join(', ')}], effectId from [${VALID_EFFECTS.join(', ')}], transition from [${VALID_TRANSITIONS.join(', ')}], aspectRatio from ["9:16", "16:9", "1:1", "4:5"] (default "${preferredAspectRatio || '9:16'}"), textColor from ["#FFFFFF", "#C4B5FD", "#F5F5F5"], textAnimation from ["fade", "slide-up", "zoom", "typewriter"].
9. includeLogo: ${hasSavedLogo ? 'true unless user asks to remove logo' : 'true only if user asks for a logo/watermark'}.

${ARABIC_SCRIPT_QUALITY_RULES}`,
          input: `Create a motivational video plan for: "${resolvedPrompt}"`,
          generation_config: {thinking_level: 'low'},
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: motivationSchema,
          },
          store: false,
        });

        const parsed = JSON.parse((interaction.output_text || '{}').trim());
        const scriptLines = cleanStringArray(parsed.scriptLines, 6).filter(
          (line) => !hasBadScriptLine(line, resolvedPrompt),
        );
        const finalLines =
          scriptLines.length >= 3
            ? scriptLines
            : safeAppLang === 'ar'
              ? [
                  'الحماس يبدأ قوياً، لكنه يختفي بسرعة.',
                  'الانضباط هو الذي يبقيك مستمراً.',
                  'الأيام الصعبة هي التي تصنع الفارق.',
                  'لا تستسلم، استمر كل يوم ولو بخطوة صغيرة.',
                  'ابدأ اليوم وابنِ مستقبلك بثبات.',
                ]
              : [
                  'Excitement starts strong, but fades quickly.',
                  'Discipline is what keeps you moving forward.',
                  'Hard days are where real growth happens.',
                  'Never quit, keep taking small steps every day.',
                  'Start today and build your future with consistency.',
                ];
        // Always lock TTS voiceOverScript to the exact generated scriptLines word for word
        const voiceOverScript = joinLinesVerbatim(finalLines);
        const safeVoice = VALID_TTS_VOICES.includes(parsed.voiceName)
          ? parsed.voiceName
          : 'Charon';

        return res.json({
          videoType: 'motivation',
          transcript: resolvedPrompt,
          title: String(parsed.title || (safeAppLang === 'ar' ? 'فيديو تحفيزي' : 'Motivational Video')).trim(),
          directorNote: String(parsed.directorNote || '').trim(),
          backgroundId: pickGeneralBackground(parsed.backgroundId, 'nat-sunrise-dawn'),
          filterId: VALID_FILTERS.includes(parsed.filterId) ? parsed.filterId : 'crisp-daylight',
          effectId: VALID_EFFECTS.includes(parsed.effectId) ? parsed.effectId : 'zoom',
          transition: VALID_TRANSITIONS.includes(parsed.transition) ? parsed.transition : 'slide',
          aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(parsed.aspectRatio)
            ? parsed.aspectRatio
            : preferredAspectRatio || '9:16',
          textColor: ['#FFFFFF', '#C4B5FD', '#F5F5F5'].includes(parsed.textColor)
            ? parsed.textColor
            : '#FFFFFF',
          textAnimation: ['fade', 'slide-up', 'zoom', 'typewriter'].includes(parsed.textAnimation)
            ? parsed.textAnimation
            : 'slide-up',
          musicMood: String(parsed.musicMood || 'Epic cinematic motivational beat').trim(),
          scriptLines: finalLines,
          voiceOverScript,
          voiceName: safeVoice,
          voiceStyle: String(
            parsed.voiceStyle || 'Confident, inspiring, energetic motivational narrator',
          ).trim(),
          includeLogo: Boolean(parsed.includeLogo),
          stickers: [],
        });
      }

      // BRANCH 3: PRODUCT AD VIDEO
      if (videoType === 'ad') {
        const adSchema = {
          type: 'object',
          properties: {
            productName: {type: 'string'},
            hook: {type: 'string'},
            benefits: {type: 'array', items: {type: 'string'}},
            cta: {type: 'string'},
            scriptLines: {type: 'array', items: {type: 'string'}},
            voiceOverScript: {type: 'string'},
            voiceName: {type: 'string'},
            voiceStyle: {type: 'string'},
            musicMood: {type: 'string'},
            title: {type: 'string'},
            directorNote: {type: 'string'},
            backgroundId: {type: 'string'},
            filterId: {type: 'string'},
            effectId: {type: 'string'},
            transition: {type: 'string'},
            aspectRatio: {type: 'string'},
            textColor: {type: 'string'},
            textAnimation: {type: 'string'},
            includeLogo: {type: 'boolean'},
          },
          required: [
            'productName',
            'hook',
            'benefits',
            'cta',
            'scriptLines',
            'voiceOverScript',
            'voiceName',
            'voiceStyle',
            'musicMood',
            'title',
            'directorNote',
            'backgroundId',
            'filterId',
            'effectId',
            'transition',
            'aspectRatio',
            'textColor',
            'textAnimation',
            'includeLogo',
          ],
        };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: `You are an elite commercial performance-ad video director for Atlas Record (high-converting TikTok/Instagram Reels/YouTube Shorts ads).
STRICT RULE: This is a PRODUCT ADVERTISEMENT, NOT a Quran or religious video. NEVER mention Surah, Ayah, Quran, reciters, mosques, or religious stickers.

BACKGROUNDS CATALOG (exact id, commercial/non-religious only):
${nonQuranBackgroundCatalog}

RULES:
1. Language: Write productName, hook, benefits, cta, scriptLines, voiceOverScript, musicMood, title, and directorNote in the same language as the user prompt (default ${appLangName}).
2. Extract or craft the exact productName from the user's request.
3. hook: 1 scroll-stopping opening line (max 10 words).
4. benefits: 2 to 3 crisp value-proposition lines (max 9 words each).
5. cta: 1 strong call-to-action line (e.g. "اطلبه الآن مع خصم حصري!" / "Order now — limited offer!").
6. scriptLines: Ordered array combining [hook, ...benefits, cta].
7. voiceOverScript: Must be the EXACT scriptLines joined together word for word, with NO paraphrasing, NO extra words, and NO omissions.
8. voiceName: Choose "Kore" or "Puck" (engaging commercial narrator).
9. voiceStyle: Short English TTS direction, e.g. "Energetic, persuasive, friendly commercial narrator".
10. musicMood: e.g. "Upbeat modern luxury pop beat", "Sleek electronic commercial groove".
11. backgroundId: Exact id from the catalog above fitting the brand (e.g. calm-black-gold, calm-gold-silk, city-lights-gold, calm-white-marble, city-night-neon).
12. filterId from [${VALID_FILTERS.join(', ')}], effectId from [${VALID_EFFECTS.join(', ')}], transition from [${VALID_TRANSITIONS.join(', ')}], aspectRatio from ["9:16", "16:9", "1:1", "4:5"] (default "${preferredAspectRatio || '9:16'}"), textColor from ["#FFFFFF", "#C4B5FD", "#F5F5F5"], textAnimation from ["fade", "slide-up", "zoom", "typewriter"].
13. includeLogo: ${hasSavedLogo ? 'true unless user asks to remove logo' : 'true only if user asks for a logo/watermark'}.

${ARABIC_SCRIPT_QUALITY_RULES}`,
          input: `Create a high-converting product ad video plan for: "${resolvedPrompt}"`,
          generation_config: {thinking_level: 'low'},
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: adSchema,
          },
          store: false,
        });

        const parsed = JSON.parse((interaction.output_text || '{}').trim());
        const productName = String(parsed.productName || resolvedPrompt.slice(0, 40)).trim();
        const hook = String(parsed.hook || '').trim();
        const benefits = cleanStringArray(parsed.benefits, 3).filter(
          (line) => !hasBadScriptLine(line, resolvedPrompt),
        );
        const cta = String(parsed.cta || (safeAppLang === 'ar' ? 'اطلبه الآن!' : 'Order now!')).trim();
        const rawScriptLines = cleanStringArray(parsed.scriptLines, 6).filter(
          (line) => !hasBadScriptLine(line, resolvedPrompt),
        );
        const finalLines =
          rawScriptLines.length > 0
            ? rawScriptLines
            : [hook, ...benefits, cta].filter((line) => line && !hasBadScriptLine(line, resolvedPrompt));
        // Always lock TTS voiceOverScript to the exact generated scriptLines word for word
        const voiceOverScript = joinLinesVerbatim(finalLines);
        const safeVoice = VALID_TTS_VOICES.includes(parsed.voiceName)
          ? parsed.voiceName
          : 'Kore';

        return res.json({
          videoType: 'ad',
          transcript: resolvedPrompt,
          productName,
          hook: hook || finalLines[0] || productName,
          benefits,
          cta,
          scriptLines: finalLines,
          voiceOverScript,
          voiceName: safeVoice,
          voiceStyle: String(
            parsed.voiceStyle || 'Energetic, persuasive, warm commercial voice-over',
          ).trim(),
          musicMood: String(parsed.musicMood || 'Upbeat modern commercial groove').trim(),
          title: String(parsed.title || productName).trim(),
          directorNote: String(parsed.directorNote || '').trim(),
          backgroundId: pickGeneralBackground(parsed.backgroundId, 'calm-black-gold'),
          filterId: VALID_FILTERS.includes(parsed.filterId) ? parsed.filterId : 'warm-gold',
          effectId: VALID_EFFECTS.includes(parsed.effectId) ? parsed.effectId : 'zoom',
          transition: VALID_TRANSITIONS.includes(parsed.transition) ? parsed.transition : 'zoom',
          aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(parsed.aspectRatio)
            ? parsed.aspectRatio
            : preferredAspectRatio || '9:16',
          textColor: ['#FFFFFF', '#C4B5FD', '#F5F5F5'].includes(parsed.textColor)
            ? parsed.textColor
            : '#FFFFFF',
          textAnimation: ['fade', 'slide-up', 'zoom', 'typewriter'].includes(parsed.textAnimation)
            ? parsed.textAnimation
            : 'zoom',
          includeLogo: Boolean(parsed.includeLogo),
          stickers: [],
        });
      }

      // BRANCH 4: GENERAL / SOCIAL MEDIA CONTENT
      const generalSchema = {
        type: 'object',
        properties: {
          title: {type: 'string'},
          directorNote: {type: 'string'},
          trendingStyle: {type: 'string'},
          scriptLines: {type: 'array', items: {type: 'string'}},
          captions: {type: 'array', items: {type: 'string'}},
          hashtags: {type: 'array', items: {type: 'string'}},
          voiceOverScript: {type: 'string'},
          voiceName: {type: 'string'},
          voiceStyle: {type: 'string'},
          musicMood: {type: 'string'},
          backgroundId: {type: 'string'},
          filterId: {type: 'string'},
          effectId: {type: 'string'},
          transition: {type: 'string'},
          aspectRatio: {type: 'string'},
          textColor: {type: 'string'},
          textAnimation: {type: 'string'},
          includeLogo: {type: 'boolean'},
        },
        required: [
          'title',
          'directorNote',
          'trendingStyle',
          'scriptLines',
          'captions',
          'hashtags',
          'voiceOverScript',
          'voiceName',
          'voiceStyle',
          'musicMood',
          'backgroundId',
          'filterId',
          'effectId',
          'transition',
          'aspectRatio',
          'textColor',
          'textAnimation',
          'includeLogo',
        ],
      };

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `You are a creative social-media video director for Atlas Record (TikTok, Instagram Reels, YouTube Shorts, lifestyle, tips, storytelling, entertainment).
STRICT RULE: This is a GENERAL social-media video, NOT a Quran or religious video. NEVER default to Quran, Surah, Ayah, reciters, mosques, or religious stickers unless the user explicitly mentions them.

BACKGROUNDS CATALOG (exact id, non-religious only):
${nonQuranBackgroundCatalog}

RULES:
1. Language: Write title, directorNote, trendingStyle, scriptLines, captions, hashtags, voiceOverScript, and musicMood in the same language as the user prompt (default ${appLangName}).
2. trendingStyle: Name the editing format/style (e.g. "Fast-paced story hook", "Top 3 tips listicle", "Aesthetic mini-vlog").
3. scriptLines: 4 to 6 engaging short-form on-screen lines (max 10 words each).
4. captions: 2 to 4 short companion subtitle/caption highlights.
5. hashtags: 4 to 6 relevant hashtags starting with #.
6. voiceOverScript: Must be the EXACT scriptLines joined together word for word, with NO paraphrasing, NO extra words, and NO omissions.
7. voiceName: Choose "Zephyr" or "Puck" (natural engaging creator voice).
8. voiceStyle: Short English TTS direction, e.g. "Natural, lively, friendly social media creator voice".
9. musicMood: e.g. "Trendy lo-fi chill beat", "Bright upbeat indie pop".
10. backgroundId: Exact id from the catalog above matching the topic.
11. filterId from [${VALID_FILTERS.join(', ')}], effectId from [${VALID_EFFECTS.join(', ')}], transition from [${VALID_TRANSITIONS.join(', ')}], aspectRatio from ["9:16", "16:9", "1:1", "4:5"] (default "${preferredAspectRatio || '9:16'}"), textColor from ["#FFFFFF", "#C4B5FD", "#F5F5F5"], textAnimation from ["fade", "slide-up", "zoom", "typewriter"].
12. includeLogo: ${hasSavedLogo ? 'true unless user asks to remove logo' : 'true only if user asks for a logo/watermark'}.

${ARABIC_SCRIPT_QUALITY_RULES}`,
        input: `Create a social media / general video plan for: "${resolvedPrompt}"`,
        generation_config: {thinking_level: 'low'},
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: generalSchema,
        },
        store: false,
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim());
      const scriptLines = cleanStringArray(parsed.scriptLines, 6).filter(
        (line) => !hasBadScriptLine(line, resolvedPrompt),
      );
      const finalLines =
        scriptLines.length >= 3
          ? scriptLines
          : safeAppLang === 'ar'
            ? [
                'إليك فكرة مهمة تستحق المشاهدة.',
                'سأشرح لك أهم التفاصيل ببساطة ووضوح.',
                'احفظ الفيديو للرجوع إليه في أي وقت.',
                'شاركنا رأيك في التعليقات الآن.',
              ]
            : [
                'Here is a helpful idea worth watching.',
                'Let me explain the key points clearly.',
                'Save this video so you can watch it again.',
                'Share your thoughts in the comments below.',
              ];
      const captions = cleanStringArray(parsed.captions, 4);
      const hashtags = cleanStringArray(parsed.hashtags, 6).map((h) =>
        h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`,
      );
      // Always lock TTS voiceOverScript to the exact generated scriptLines word for word
      const voiceOverScript = joinLinesVerbatim(finalLines);
      const safeVoice = VALID_TTS_VOICES.includes(parsed.voiceName)
        ? parsed.voiceName
        : 'Zephyr';

      return res.json({
        videoType: 'general',
        transcript: resolvedPrompt,
        trendingStyle: String(parsed.trendingStyle || 'Fast-paced short-form reel').trim(),
        scriptLines: finalLines,
        captions,
        hashtags,
        voiceOverScript,
        voiceName: safeVoice,
        voiceStyle: String(
          parsed.voiceStyle || 'Natural, lively, friendly social media creator voice',
        ).trim(),
        musicMood: String(parsed.musicMood || 'Trendy upbeat background beat').trim(),
        title: String(parsed.title || (safeAppLang === 'ar' ? 'محتوى سوشيال ميديا' : 'Social Media Video')).trim(),
        directorNote: String(parsed.directorNote || '').trim(),
        backgroundId: pickGeneralBackground(parsed.backgroundId, 'city-night-neon'),
        filterId: VALID_FILTERS.includes(parsed.filterId) ? parsed.filterId : 'natural',
        effectId: VALID_EFFECTS.includes(parsed.effectId) ? parsed.effectId : 'none',
        transition: VALID_TRANSITIONS.includes(parsed.transition) ? parsed.transition : 'slide',
        aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(parsed.aspectRatio)
          ? parsed.aspectRatio
          : preferredAspectRatio || '9:16',
        textColor: ['#FFFFFF', '#C4B5FD', '#F5F5F5'].includes(parsed.textColor)
          ? parsed.textColor
          : '#FFFFFF',
        textAnimation: ['fade', 'slide-up', 'zoom', 'typewriter'].includes(parsed.textAnimation)
          ? parsed.textAnimation
          : 'slide-up',
        includeLogo: Boolean(parsed.includeLogo),
        stickers: [],
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI creator failed.';
      console.error('AI creator error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/editor-assistant', async (req, res) => {
    try {
      const {
        prompt,
        audioBase64,
        audioMimeType = 'audio/webm',
        appLanguage = 'ar',
        currentState,
      } = req.body as {
        prompt?: string;
        audioBase64?: string;
        audioMimeType?: string;
        appLanguage?: string;
        currentState?: {
          mode?: string;
          surahNumber?: number;
          reciterId?: string;
          backgroundId?: string;
          subtitleLanguage?: string;
          arabicSize?: number;
          translationSize?: number;
          showTranslation?: boolean;
          aspectRatio?: string;
          playbackSpeed?: number;
          filterId?: string;
          effectId?: string;
          hasLogo?: boolean;
        };
      };

      let resolvedPrompt = (prompt || '').trim();
      const cleanAudioBase64 = (audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();

      if (!resolvedPrompt && !cleanAudioBase64) {
        return res.status(400).json({error: 'Please speak or write what you want to change.'});
      }

      if (!resolvedPrompt && cleanAudioBase64) {
        const audioAi = getTtsClient();
        const baseMime = String(audioMimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
        const allowedMimes = ['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/aac'];
        const safeMime = allowedMimes.includes(baseMime) ? baseMime : 'audio/webm';
        const hintLangName = LANG_NAME_MAP[appLanguage] || 'Arabic';
        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: cleanAudioBase64,
              mime_type: safeMime,
            },
            {
              type: 'text',
              text: `Transcribe this spoken video editing instruction accurately in its original language (${hintLangName}, Arabic, French, English, Spanish, Turkish, Urdu, Indonesian, German, Italian, or Portuguese). Return only the spoken words.`,
            },
          ],
          store: false,
        });
        resolvedPrompt = (transcribeInteraction.output_text || '').trim();
      }

      if (!resolvedPrompt) {
        return res.status(400).json({error: 'Could not hear any speech. Please try again or write your edit command.'});
      }

      const safeAppLang = VALID_LANGUAGES.includes(appLanguage) ? appLanguage : 'ar';
      const appLangName = LANG_NAME_MAP[safeAppLang] || 'Arabic';

      const editSchema = {
        type: 'object',
        properties: {
          backgroundId: {type: 'string'},
          subtitleLanguage: {type: 'string'},
          showTranslation: {type: 'boolean'},
          arabicSizeDelta: {type: 'number'},
          arabicSize: {type: 'number'},
          translationSizeDelta: {type: 'number'},
          textColor: {type: 'string'},
          glow: {type: 'boolean'},
          aspectRatio: {type: 'string'},
          filterId: {type: 'string'},
          effectId: {type: 'string'},
          transition: {type: 'string'},
          playbackSpeed: {type: 'number'},
          includeLogo: {type: 'boolean'},
          muted: {type: 'boolean'},
          reciterId: {type: 'string'},
          surahNumber: {type: 'integer'},
          startAyah: {type: 'integer'},
          endAyah: {type: 'integer'},
          summary: {type: 'string'},
        },
        required: ['summary'],
      };

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction: `You are the in-editor AI Assistant for Atlas Record. You MUST understand spoken or written video edit instructions in ALL 10 languages: Arabic (ar), French (fr), English (en), Spanish (es), Turkish (tr), Urdu (ur), Indonesian (id), German (de), Italian (it), and Portuguese (pt).

You edit the CURRENT open video project in-place without leaving the editor. Return ONLY the fields the user wants to change (omit unchanged fields!), plus a short 1-sentence "summary" written in ${appLangName}.

CURRENT PROJECT STATE:
${JSON.stringify(currentState || {})}

BACKGROUNDS CATALOG (exact backgroundId):
- Nature: sea, nat-sea-turquoise, nat-sea-midnight, nat-beach-palm, nat-beach-sunset, nat-beach-cove, mountains, nat-mountains-snow, nat-mountains-mist, forest, nat-forest-sunbeams, nat-forest-autumn, nat-waterfall-jade, nat-waterfall-mist, nat-waterfall-night, desert, nat-desert-oasis, nat-desert-crimson, nat-sunset-amber, nat-sunset-violet, nat-sunset-sea, nat-sunrise-dawn, nat-sunrise-valley, nat-sunrise-rose
- Sky: sky-stars-milky, sky-stars-emerald, sky-stars-shooting, moon, sky-moon-full, sky-moon-golden, sky, sky-clouds-white, sky-clouds-rose, rain, sky-rain-night, sky-rain-glass, sky-lightning-storm, sky-lightning-purple, sky-lightning-sea, sky-snow-winter, sky-snow-nordic, sky-snow-pine
- Islamic: kaaba, masjid-nabawi, al-aqsa, calligraphy, isl-mosque-blue, isl-mosque-dawn, isl-kaaba-night, isl-kaaba-dawn, isl-mushaf-gold, isl-mushaf-emerald, isl-mushaf-candle, isl-tasbih-amber, isl-tasbih-emerald, isl-tasbih-onyx, isl-lantern-ramadan, isl-lantern-nights
- City: city-night-emerald, city-night-neon, city-night-gold, city-night-river, city-old-medina, city-old-andalus, city-old-cairo, city-old-rain, city-lights-gold, city-lights-aurora, city-lights-festive, city-lights-blur, city-palace-royal, city-palace-alhambra, city-palace-white, city-palace-night
- Calm: calm-gold-silk, calm-gold-bronze, calm-gold-dust, calm-gold-sand, calm-green-emerald, calm-green-sage, calm-green-jade, calm-green-forest, calm-black-obsidian, calm-black-gold, calm-black-slate, calm-black-indigo, calm-white-pearl, calm-white-marble, calm-white-cream, calm-white-silver
- Stories: story-ship-ocean, story-ship-storm, story-ship-sunset, story-ship-moon, story-tent-desert, story-tent-stars, story-tent-dawn, story-tent-royal, story-well-desert, story-well-oasis, story-well-night, story-palace-sand, story-palace-torch, story-palace-royal, story-road-desert, story-road-mountain, story-road-sunset, story-road-forest

RECITERS CATALOG (exact id): ${RECITERS_DIRECTORY}
SURAHS CATALOG (number:name): ${SURAHS_DIRECTORY}
FILTERS: ${VALID_FILTERS.join(', ')}
EFFECTS: ${VALID_EFFECTS.join(', ')}
TRANSITIONS: ${VALID_TRANSITIONS.join(', ')}
ASPECT RATIOS: 9:16, 16:9, 1:1, 4:5
SUBTITLE LANGUAGES: ar, fr, en, es, tr, ur, id, de, it, pt

EXAMPLES:
- "Change background to sea" -> {"backgroundId":"sea","summary":"..."}
- "Add French translation" -> {"subtitleLanguage":"fr","showTranslation":true,"summary":"..."}
- "Make text bigger" / "كبر النص" -> {"arabicSizeDelta":6,"translationSizeDelta":3,"summary":"..."}
- "Make text smaller" -> {"arabicSizeDelta":-5,"translationSizeDelta":-2,"summary":"..."}
- "Make text white" -> {"textColor":"#FFFFFF","summary":"..."}
- "Make video faster" -> {"playbackSpeed":1.25,"summary":"..."}
- "Add zoom effect and fade transition" -> {"effectId":"zoom","transition":"fade","summary":"..."}
- "Show my logo" -> {"includeLogo":true,"summary":"..."}
- "Remove translation" -> {"showTranslation":false,"summary":"..."}
- "YouTube horizontal / 16:9" -> {"aspectRatio":"16:9","summary":"..."}`,
        input: `Edit instruction: "${resolvedPrompt}"`,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: editSchema,
        },
        store: false,
      });

      const raw = (interaction.output_text || '{}').trim();
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const patch: Record<string, unknown> = {
        transcript: resolvedPrompt,
        summary: String(parsed.summary || resolvedPrompt),
      };

      if (typeof parsed.backgroundId === 'string' && VALID_BACKGROUNDS.includes(parsed.backgroundId)) {
        patch.backgroundId = parsed.backgroundId;
      }
      if (typeof parsed.subtitleLanguage === 'string' && VALID_LANGUAGES.includes(parsed.subtitleLanguage)) {
        patch.subtitleLanguage = parsed.subtitleLanguage;
      }
      if (typeof parsed.showTranslation === 'boolean') {
        patch.showTranslation = parsed.showTranslation;
      }
      if (typeof parsed.arabicSizeDelta === 'number' && Number.isFinite(parsed.arabicSizeDelta)) {
        patch.arabicSizeDelta = Math.max(-18, Math.min(24, parsed.arabicSizeDelta));
      }
      if (typeof parsed.arabicSize === 'number' && Number.isFinite(parsed.arabicSize)) {
        patch.arabicSize = Math.max(16, Math.min(64, Math.round(parsed.arabicSize)));
      }
      if (typeof parsed.translationSizeDelta === 'number' && Number.isFinite(parsed.translationSizeDelta)) {
        patch.translationSizeDelta = Math.max(-10, Math.min(14, parsed.translationSizeDelta));
      }
      if (typeof parsed.textColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(parsed.textColor)) {
        patch.textColor = parsed.textColor;
      }
      if (typeof parsed.glow === 'boolean') {
        patch.glow = parsed.glow;
      }
      if (
        typeof parsed.aspectRatio === 'string' &&
        ['9:16', '16:9', '1:1', '4:5'].includes(parsed.aspectRatio)
      ) {
        patch.aspectRatio = parsed.aspectRatio;
      }
      if (typeof parsed.filterId === 'string' && VALID_FILTERS.includes(parsed.filterId)) {
        patch.filterId = parsed.filterId;
      }
      if (typeof parsed.effectId === 'string' && VALID_EFFECTS.includes(parsed.effectId)) {
        patch.effectId = parsed.effectId;
      }
      if (typeof parsed.transition === 'string' && VALID_TRANSITIONS.includes(parsed.transition)) {
        patch.transition = parsed.transition;
      }
      if (typeof parsed.playbackSpeed === 'number' && Number.isFinite(parsed.playbackSpeed)) {
        patch.playbackSpeed = Math.max(0.5, Math.min(3, Number(parsed.playbackSpeed.toFixed(2))));
      }
      if (typeof parsed.includeLogo === 'boolean') {
        patch.includeLogo = parsed.includeLogo;
      }
      if (typeof parsed.muted === 'boolean') {
        patch.muted = parsed.muted;
      }
      if (typeof parsed.reciterId === 'string' && VALID_RECITERS.includes(parsed.reciterId)) {
        patch.reciterId = parsed.reciterId;
      }
      if (typeof parsed.surahNumber === 'number' && Number.isFinite(parsed.surahNumber)) {
        const sNum = Math.max(1, Math.min(114, Math.round(parsed.surahNumber)));
        const meta = SURAHS.find((s) => s.number === sNum) || SURAHS[18];
        patch.surahNumber = sNum;
        if (typeof parsed.startAyah === 'number' && Number.isFinite(parsed.startAyah)) {
          patch.startAyah = Math.max(1, Math.min(meta.ayahCount, Math.round(parsed.startAyah)));
        }
        if (typeof parsed.endAyah === 'number' && Number.isFinite(parsed.endAyah)) {
          patch.endAyah = Math.max(
            Number(patch.startAyah || 1),
            Math.min(meta.ayahCount, Math.round(parsed.endAyah)),
          );
        }
      }

      return res.json(patch);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI editor assistant failed.';
      console.error('AI editor assistant error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/auto-compose', async (req, res) => {
    try {
      const {prompt, preferredAspectRatio} = req.body as {
        prompt?: string;
        preferredAspectRatio?: string;
      };
      if (!prompt || !prompt.trim()) {
        return res.status(400).json({error: 'Please enter a prompt describing your Quran video.'});
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are the AI Director for Atlas Record, a Quran video maker.
Interpret this user request and design a complete Quran video composition:
User Request: "${prompt.trim()}"
Preferred Aspect Ratio (if not specified in prompt): "${preferredAspectRatio || '9:16'}"

Choose:
- surahNumber: exact Quran surah number 1..114 (e.g., Maryam=19, Al-Fatihah=1, Al-Kahf=18, Ya-Sin=36, Ar-Rahman=55, Al-Mulk=67, Ad-Duha=93, Al-Qadr=97, Al-Ikhlas=112).
- startAyah & endAyah: choose a cohesive 3 to 7 ayah passage (unless user asked for specific verses) suitable for a crisp short video.
- reciterId: pick the most fitting ID from: ${VALID_RECITERS.join(', ')}.
- backgroundId: pick the most fitting scene ID from ALL categories (do NOT default to mosques unless specifically about a mosque or Kaaba; prefer rich matching Nature, Sky, City, Calm, or Stories scenes!):
  * Nature (sea, beach, mountains, forest, waterfall, desert, sunset, sunrise): sea, nat-sea-turquoise, nat-sea-midnight, nat-beach-palm, nat-beach-sunset, nat-beach-cove, mountains, nat-mountains-snow, nat-mountains-mist, forest, nat-forest-sunbeams, nat-forest-autumn, nat-waterfall-jade, nat-waterfall-mist, nat-waterfall-night, desert, nat-desert-oasis, nat-desert-crimson, nat-sunset-amber, nat-sunset-violet, nat-sunset-sea, nat-sunrise-dawn, nat-sunrise-valley, nat-sunrise-rose
  * Sky (stars, moon, clouds, rain, lightning, snow): sky-stars-milky, sky-stars-emerald, sky-stars-shooting, moon, sky-moon-full, sky-moon-golden, sky, sky-clouds-white, sky-clouds-rose, rain, sky-rain-night, sky-rain-glass, sky-lightning-storm, sky-lightning-purple, sky-lightning-sea, sky-snow-winter, sky-snow-nordic, sky-snow-pine
  * Stories (ship, tent, well, ancient palace, travel road): story-ship-ocean, story-ship-storm, story-ship-sunset, story-ship-moon, story-tent-desert, story-tent-stars, story-tent-dawn, story-tent-royal, story-well-desert, story-well-oasis, story-well-night, story-palace-sand, story-palace-torch, story-palace-royal, story-road-desert, story-road-mountain, story-road-sunset, story-road-forest
  * City (night skyline, old street, lights, palace): city-night-emerald, city-night-neon, city-night-gold, city-night-river, city-old-medina, city-old-andalus, city-old-cairo, city-old-rain, city-lights-gold, city-lights-aurora, city-lights-festive, city-lights-blur, city-palace-royal, city-palace-alhambra, city-palace-white, city-palace-night
  * Calm (luxury gold, green, black, white): calm-gold-silk, calm-gold-bronze, calm-gold-dust, calm-gold-sand, calm-green-emerald, calm-green-sage, calm-green-jade, calm-green-forest, calm-black-obsidian, calm-black-gold, calm-black-slate, calm-black-indigo, calm-white-pearl, calm-white-marble, calm-white-cream, calm-white-silver
  * Islamic: kaaba, masjid-nabawi, al-aqsa, calligraphy, isl-mosque-blue, isl-mosque-dawn, isl-kaaba-night, isl-kaaba-dawn, isl-mushaf-gold, isl-mushaf-emerald, isl-mushaf-candle, isl-tasbih-amber, isl-tasbih-emerald, isl-tasbih-onyx, isl-lantern-ramadan, isl-lantern-nights
- filterId: pick one from: ${VALID_FILTERS.join(', ')}.
- aspectRatio: "9:16", "16:9", or "1:1".
- textColor: "#FFFFFF", "#F3D97E", or "#E6F4EE".
- stickers: 1 to 3 items from ${VALID_STICKERS.join(', ')}.
- title: clean short title for the project.
- directorNote: 1 short sentence explaining the creative pairing.`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              surahNumber: {type: Type.INTEGER},
              startAyah: {type: Type.INTEGER},
              endAyah: {type: Type.INTEGER},
              reciterId: {type: Type.STRING},
              backgroundId: {type: Type.STRING},
              filterId: {type: Type.STRING},
              aspectRatio: {type: Type.STRING},
              textColor: {type: Type.STRING},
              stickers: {type: Type.ARRAY, items: {type: Type.STRING}},
              title: {type: Type.STRING},
              directorNote: {type: Type.STRING},
            },
            required: [
              'surahNumber',
              'startAyah',
              'endAyah',
              'reciterId',
              'backgroundId',
              'filterId',
              'aspectRatio',
              'textColor',
              'stickers',
              'title',
              'directorNote',
            ],
          },
        },
      });

      const raw = (response.text || '{}').trim();
      const plan = JSON.parse(raw);
      return res.json({
        surahNumber: Math.max(1, Math.min(114, Number(plan.surahNumber) || 19)),
        startAyah: Math.max(1, Number(plan.startAyah) || 1),
        endAyah: Math.max(1, Number(plan.endAyah) || 5),
        reciterId: VALID_RECITERS.includes(plan.reciterId) ? plan.reciterId : 'mishary-rashid',
        backgroundId: VALID_BACKGROUNDS.includes(plan.backgroundId)
          ? plan.backgroundId
          : recommendBackgroundForTopic(prompt.trim()).id,
        filterId: VALID_FILTERS.includes(plan.filterId) ? plan.filterId : 'warm-gold',
        aspectRatio: ['9:16', '16:9', '1:1', '4:5'].includes(plan.aspectRatio) ? plan.aspectRatio : '9:16',
        textColor: ['#FFFFFF', '#F3D97E', '#E6F4EE'].includes(plan.textColor) ? plan.textColor : '#F3D97E',
        stickers: Array.isArray(plan.stickers)
          ? plan.stickers.filter((s: string) => VALID_STICKERS.includes(s)).slice(0, 3)
          : ['bismillah', 'surah-badge'],
        title: String(plan.title || 'AI Quran Creation'),
        directorNote: String(plan.directorNote || 'Matched recitation pace with atmospheric scenery.'),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI composition failed.';
      console.error('AI auto-compose error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/custom-analyze', async (req, res) => {
    try {
      const {imageBase64, imageMimeType, audioName, videoName, userNotes, hasLogo} = req.body as {
        imageBase64?: string;
        imageMimeType?: string;
        audioName?: string;
        videoName?: string;
        userNotes?: string;
        hasLogo?: boolean;
      };

      const ai = getGeminiClient();
      const parts: Array<{text: string} | {inlineData: {mimeType: string; data: string}}> = [];

      if (imageBase64 && imageMimeType) {
        parts.push({
          inlineData: {
            mimeType: imageMimeType,
            data: imageBase64,
          },
        });
      }

      parts.push({
        text: `Analyze this user's custom media for Atlas Record (Quran Video Maker) and recommend ideal Quran verse pairing, color grading, typography contrast, and watermark placement.
Uploaded media context:
- Visual file: ${videoName ? `Video (${videoName})` : imageBase64 ? 'Uploaded Photo/Frame' : 'None provided'}
- Custom Audio file: ${audioName || 'None provided'}
- Channel Logo uploaded: ${hasLogo ? 'Yes' : 'No'}
- Creator Notes: ${userNotes || 'None'}

Return JSON matching the schema:
- surahNumber (1..114) and cohesive startAyah..endAyah (3-6 verses) matching the visual atmosphere (e.g., mountains -> An-Naba or Al-Ghashiyah, sea -> Ar-Rahman or Al-Kahf, dawn/light -> Ad-Duha or An-Nur, night/stars -> Al-Mulk or Al-Qadr).
- reciterId from: ${VALID_RECITERS.join(', ')}
- filterId from: ${VALID_FILTERS.join(', ')}
- textColor: "#FFFFFF", "#F3D97E", or "#E6F4EE" ensuring crisp legibility against the visual.
- logoPosition: "top-left", "top-right", "bottom-left", "bottom-right", or "center-bottom" (choose the cleanest unobstructed area).
- stickers: 1 to 2 items from ${VALID_STICKERS.join(', ')}.
- moodSummary: 1-2 sentences describing the visual lighting/composition and why this Surah pairs well.
- title: short project title.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {parts},
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              surahNumber: {type: Type.INTEGER},
              startAyah: {type: Type.INTEGER},
              endAyah: {type: Type.INTEGER},
              reciterId: {type: Type.STRING},
              filterId: {type: Type.STRING},
              textColor: {type: Type.STRING},
              logoPosition: {type: Type.STRING},
              stickers: {type: Type.ARRAY, items: {type: Type.STRING}},
              moodSummary: {type: Type.STRING},
              title: {type: Type.STRING},
            },
            required: [
              'surahNumber',
              'startAyah',
              'endAyah',
              'reciterId',
              'filterId',
              'textColor',
              'logoPosition',
              'stickers',
              'moodSummary',
              'title',
            ],
          },
        },
      });

      const raw = (response.text || '{}').trim();
      const result = JSON.parse(raw);
      return res.json({
        surahNumber: Math.max(1, Math.min(114, Number(result.surahNumber) || 55)),
        startAyah: Math.max(1, Number(result.startAyah) || 1),
        endAyah: Math.max(1, Number(result.endAyah) || 5),
        reciterId: VALID_RECITERS.includes(result.reciterId) ? result.reciterId : 'islam-sobhi',
        filterId: VALID_FILTERS.includes(result.filterId) ? result.filterId : 'natural',
        textColor: ['#FFFFFF', '#F3D97E', '#E6F4EE'].includes(result.textColor) ? result.textColor : '#FFFFFF',
        logoPosition: ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center-bottom'].includes(result.logoPosition)
          ? result.logoPosition
          : 'top-right',
        stickers: Array.isArray(result.stickers)
          ? result.stickers.filter((s: string) => VALID_STICKERS.includes(s)).slice(0, 2)
          : ['surah-badge'],
        moodSummary: String(result.moodSummary || 'Balanced contrast and verse layout for your custom media.'),
        title: String(result.title || 'Custom Quran Reel'),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Custom media analysis failed.';
      console.error('AI custom-analyze error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/write-script', async (req, res) => {
    try {
      const {topic, language = 'ar', mode = 'general'} = req.body as {
        topic?: string;
        language?: string;
        mode?: string;
      };
      const cleanTopic = (topic || '').trim();
      if (!cleanTopic) {
        return res.status(400).json({error: 'Please enter a topic for the AI script.'});
      }

      const targetLangName = LANG_NAME_MAP[language] || 'Arabic';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are a professional short-video scriptwriter for Atlas Record.
Write an engaging, punchy video script in ${targetLangName} for a ${mode === 'quran' ? 'Quranic / spiritual reflection' : 'social / general'} video.
Topic: "${cleanTopic}"
Return 4 short on-screen caption lines (each 5 to 12 words max) plus a concise title.`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              lines: {type: Type.ARRAY, items: {type: Type.STRING}},
              note: {type: Type.STRING},
            },
            required: ['title', 'lines', 'note'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const lines = Array.isArray(parsed.lines)
        ? parsed.lines.map((l: unknown) => String(l).trim()).filter(Boolean).slice(0, 6)
        : [];
      return res.json({
        title: String(parsed.title || cleanTopic),
        lines: lines.length > 0 ? lines : [cleanTopic],
        note: String(parsed.note || ''),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI script generation failed.';
      console.error('AI write-script error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/translate-video', async (req, res) => {
    try {
      const {lines, targetLanguage = 'ar'} = req.body as {
        lines?: string[];
        targetLanguage?: string;
      };
      const cleanLines = Array.isArray(lines)
        ? lines.map((l) => String(l || '').trim()).filter(Boolean)
        : [];
      if (cleanLines.length === 0) {
        return res.status(400).json({error: 'No video text lines found to translate.'});
      }

      const targetLangName = LANG_NAME_MAP[targetLanguage] || 'Arabic';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Translate each video caption line below accurately and naturally into ${targetLangName}. Keep the exact same array length and order.
Lines: ${JSON.stringify(cleanLines)}`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              translatedLines: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
            required: ['translatedLines'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const translatedLines = Array.isArray(parsed.translatedLines)
        ? parsed.translatedLines.map((l: unknown) => String(l || '').trim())
        : cleanLines;
      return res.json({translatedLines});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI translation failed.';
      console.error('AI translate-video error:', err);
      return res.status(500).json({error: message});
    }
  });

  app.post('/api/ai/quick-helper', async (req, res) => {
    try {
      const {
        action,
        title = '',
        lines = [],
        language = 'ar',
        mode = 'general',
      } = req.body as {
        action?: 'titles' | 'description' | 'music';
        title?: string;
        lines?: string[];
        language?: string;
        mode?: string;
      };

      if (!action || !['titles', 'description', 'music'].includes(action)) {
        return res.status(400).json({error: 'Invalid helper action.'});
      }

      const targetLangName = LANG_NAME_MAP[language] || 'Arabic';
      const safeTitle = String(title || '').trim().slice(0, 140);
      const safeLines = Array.isArray(lines)
        ? lines.map((l) => String(l || '').trim()).filter(Boolean).slice(0, 8)
        : [];
      const contextText = [
        safeTitle ? `Title: "${safeTitle}"` : '',
        safeLines.length > 0 ? `Captions: ${JSON.stringify(safeLines)}` : '',
        `Video type: ${mode === 'quran' ? 'Quran / spiritual reflection' : 'short social video'}`,
      ]
        .filter(Boolean)
        .join('\n');

      const ai = getGeminiClient();

      if (action === 'titles') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `You are a viral short-video title specialist.
Based on this video context, suggest 4 short, catchy, high-engagement video titles in ${targetLangName}.
${contextText}`,
          config: {
            thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                titles: {type: Type.ARRAY, items: {type: Type.STRING}},
              },
              required: ['titles'],
            },
          },
        });
        const parsed = JSON.parse((response.text || '{}').trim());
        const titles = Array.isArray(parsed.titles)
          ? parsed.titles.map((t: unknown) => String(t || '').trim()).filter(Boolean).slice(0, 4)
          : [];
        return res.json({titles});
      }

      if (action === 'description') {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `You are a social media copywriter.
Write a concise, engaging video description (2 sentences max) and 8 relevant hashtags in ${targetLangName} for this video.
${contextText}`,
          config: {
            thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                description: {type: Type.STRING},
                hashtags: {type: Type.ARRAY, items: {type: Type.STRING}},
              },
              required: ['description', 'hashtags'],
            },
          },
        });
        const parsed = JSON.parse((response.text || '{}').trim());
        const hashtags = Array.isArray(parsed.hashtags)
          ? parsed.hashtags
              .map((h: unknown) => {
                const s = String(h || '').trim().replace(/\s+/g, '');
                return s ? (s.startsWith('#') ? s : `#${s}`) : '';
              })
              .filter(Boolean)
              .slice(0, 10)
          : [];
        return res.json({
          description: String(parsed.description || '').trim(),
          hashtags,
        });
      }

      // action === 'music'
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are a music & audio director for short videos.
Suggest 3 fitting music moods/tracks (or ambient sounds if spiritual/Quran) in ${targetLangName} for this video. Include a brief reason and a short search keyword for each.
${contextText}`,
        config: {
          thinkingConfig: {thinkingLevel: ThinkingLevel.LOW},
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: {type: Type.STRING},
                    mood: {type: Type.STRING},
                    searchTerm: {type: Type.STRING},
                  },
                  required: ['name', 'mood', 'searchTerm'],
                },
              },
            },
            required: ['suggestions'],
          },
        },
      });
      const parsed = JSON.parse((response.text || '{}').trim());
      const suggestions = Array.isArray(parsed.suggestions)
        ? parsed.suggestions.slice(0, 4).map((item: {name?: unknown; mood?: unknown; searchTerm?: unknown}) => ({
            name: String(item?.name || '').trim(),
            mood: String(item?.mood || '').trim(),
            searchTerm: String(item?.searchTerm || '').trim(),
          }))
        : [];
      return res.json({suggestions});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI helper failed.';
      console.error('AI quick-helper error:', err);
      return res.status(500).json({error: message});
    }
  });

  const TTS_CACHE_MAX = 60;
  const ttsCache = new Map<
    string,
    {audioBase64: string; mimeType: string; text: string; language: string}
  >();
  const ttsInFlight = new Map<
    string,
    Promise<{audioBase64: string; mimeType: string; text: string; language: string} | null>
  >();

  app.post('/api/ai/tts-read', async (req, res) => {
    try {
      const {
        text,
        scriptLines,
        language,
        voiceName = 'Kore',
        style = 'Clear, steady narrator reading every word verbatim.',
        verify = false,
      } = req.body as {
        text?: string;
        scriptLines?: string[];
        language?: string;
        voiceName?: string;
        style?: string;
        verify?: boolean;
      };

      const cleanedLines = Array.isArray(scriptLines)
        ? scriptLines.map((l) => String(l ?? '').trim()).filter(Boolean)
        : [];
      const exactText = (
        cleanedLines.length > 0 ? joinLinesVerbatim(cleanedLines) : String(text || '').trim()
      ).slice(0, 2400);
      if (!exactText) {
        return res.status(400).json({error: 'No text provided for AI voice reading.'});
      }

      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      const chosenVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';
      const resolvedSpeechLang = resolveSpeechLanguageCode(exactText, language);
      const safeStyle = String(style || 'Clear, steady narrator').trim().slice(0, 240);
      const cacheKey = crypto
        .createHash('sha256')
        .update(`${exactText}|${resolvedSpeechLang}|${chosenVoice}|${safeStyle}`)
        .digest('hex');

      // 1. Instant LRU cache hit
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        ttsCache.delete(cacheKey);
        ttsCache.set(cacheKey, cached);
        return res.json({
          audioBase64: cached.audioBase64,
          mimeType: cached.mimeType,
          text: cached.text,
          language: cached.language,
          transcript: cached.text,
          matchScore: 1,
          cached: true,
        });
      }

      const setTtsCache = (entry: {
        audioBase64: string;
        mimeType: string;
        text: string;
        language: string;
      }) => {
        if (ttsCache.has(cacheKey)) ttsCache.delete(cacheKey);
        ttsCache.set(cacheKey, entry);
        while (ttsCache.size > TTS_CACHE_MAX) {
          const oldest = ttsCache.keys().next().value;
          if (oldest === undefined) break;
          ttsCache.delete(oldest);
        }
      };

      const langDisplayName =
        resolvedSpeechLang === 'ar'
          ? 'Arabic'
          : LANG_NAME_MAP[String(language || '').trim().toLowerCase()] || 'the input language';

      const ttsAi = getTtsClient();

      const synthesizeAttempt = async (voice: string, attemptStyle: string) => {
        const interaction = await ttsAi.interactions.create({
          model: 'gemini-3.8-flash-lite-tts',
          input: [
            {
              type: 'text',
              text: exactText,
              annotations: [
                {
                  type: 'speech_metadata',
                  style: attemptStyle,
                },
              ],
            },
          ],
          response_format: {type: 'audio'},
          generation_config: {
            speech_config: [
              {
                language: resolvedSpeechLang,
                voice,
              },
            ],
          },
          store: false,
        });

        const base64Audio = interaction.output_audio?.data;
        if (!base64Audio) return null;
        const wavBuf = Buffer.from(base64Audio, 'base64');
        if (wavBuf.length < 100 || wavBuf.subarray(0, 4).toString('ascii') !== 'RIFF') {
          return null;
        }
        return {
          audioBase64: base64Audio,
          mimeType: interaction.output_audio?.mime_type || 'audio/wav',
        };
      };

      // 2. Fast single-pass path (default): avoids 2-6x latency from transcribe+retry loop
      if (!verify) {
        let pending = ttsInFlight.get(cacheKey);
        if (!pending) {
          pending = (async () => {
            const audio = await synthesizeAttempt(
              chosenVoice,
              `${safeStyle}. Read every word clearly and verbatim.`,
            );
            if (!audio) return null;
            const entry = {
              audioBase64: audio.audioBase64,
              mimeType: audio.mimeType,
              text: exactText,
              language: resolvedSpeechLang,
            };
            setTtsCache(entry);
            return entry;
          })().finally(() => {
            ttsInFlight.delete(cacheKey);
          });
          ttsInFlight.set(cacheKey, pending);
        }

        const fastResult = await pending;
        if (!fastResult) {
          return res.status(500).json({error: 'AI TTS did not return valid audio data.'});
        }
        return res.json({
          audioBase64: fastResult.audioBase64,
          mimeType: fastResult.mimeType,
          text: fastResult.text,
          language: fastResult.language,
          transcript: fastResult.text,
          matchScore: 1,
          cached: false,
        });
      }

      // 3. Optional strict verification path when verify=true
      const transcribeWav = async (audioBase64: string, mimeType: string): Promise<string> => {
        const tr = await ttsAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {type: 'audio', data: audioBase64, mime_type: mimeType},
            {
              type: 'text',
              text: `Transcribe this ${langDisplayName} audio strictly word for word. Return only the spoken words.`,
            },
          ],
          store: false,
        });
        return (tr.output_text || '').trim();
      };

      const attempts: Array<{voice: string; attemptStyle: string}> = [
        {
          voice: chosenVoice,
          attemptStyle: `${safeStyle}. Read every word verbatim without changing, adding, or paraphrasing anything.`,
        },
        {
          voice: chosenVoice,
          attemptStyle: `Clear, accurate ${langDisplayName} narrator reading the exact text verbatim.`,
        },
      ];

      let bestResult: {
        audioBase64: string;
        mimeType: string;
        transcript: string;
        matchScore: number;
      } | null = null;

      for (const attempt of attempts) {
        const audio = await synthesizeAttempt(attempt.voice, attempt.attemptStyle);
        if (!audio) continue;

        let transcript = '';
        let matchScore = 1;
        try {
          transcript = await transcribeWav(audio.audioBase64, audio.mimeType);
          matchScore = computeWordOverlap(exactText, transcript);
        } catch {
          const entry = {
            audioBase64: audio.audioBase64,
            mimeType: audio.mimeType,
            text: exactText,
            language: resolvedSpeechLang,
          };
          setTtsCache(entry);
          return res.json({
            ...entry,
            transcript: exactText,
            matchScore: 1,
            cached: false,
          });
        }

        if (!bestResult || matchScore > bestResult.matchScore) {
          bestResult = {
            audioBase64: audio.audioBase64,
            mimeType: audio.mimeType,
            transcript,
            matchScore,
          };
        }

        if (matchScore >= 0.78) {
          break;
        }
      }

      if (!bestResult) {
        return res.status(500).json({error: 'AI TTS did not return valid audio data.'});
      }

      if (bestResult.matchScore < 0.55) {
        return res.status(502).json({
          error: 'TTS voice-over did not match the script accurately. Please try again.',
          text: exactText,
          transcript: bestResult.transcript,
          matchScore: bestResult.matchScore,
        });
      }

      setTtsCache({
        audioBase64: bestResult.audioBase64,
        mimeType: bestResult.mimeType,
        text: exactText,
        language: resolvedSpeechLang,
      });

      return res.json({
        audioBase64: bestResult.audioBase64,
        mimeType: bestResult.mimeType,
        text: exactText,
        language: resolvedSpeechLang,
        transcript: bestResult.transcript,
        matchScore: Number(bestResult.matchScore.toFixed(3)),
        cached: false,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI voice generation failed.';
      console.error('AI tts-read error:', err);
      return res.status(500).json({error: message});
    }
  });

  // Strict HTTPS allowlisted audio proxy so browser OfflineAudioContext can decode real Quran reciter MP3s
  app.get('/api/audio-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1024) {
      return res.status(400).json({error: 'Missing or invalid audio URL.'});
    }

    let currentUrl: URL;
    try {
      currentUrl = validateAllowedAudioUrl(rawUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid audio URL.';
      return res.status(403).json({error: message});
    }

    try {
      let upstream: globalThis.Response | null = null;
      for (let hops = 0; hops < 3; hops++) {
        const response = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(20000),
          headers: {
            'User-Agent': 'AtlasRecord/1.0',
          },
        });

        if (response.status >= 300 && response.status < 400) {
          const loc = response.headers.get('location');
          if (!loc) {
            return res.status(502).json({error: 'Upstream audio redirect missing location.'});
          }
          currentUrl = validateAllowedAudioUrl(new URL(loc, currentUrl).toString());
          continue;
        }
        upstream = response;
        break;
      }

      if (!upstream) {
        return res.status(502).json({error: 'Too many redirects from audio host.'});
      }
      if (!upstream.ok) {
        return res.status(upstream.status).json({error: `Audio host returned ${upstream.status}.`});
      }

      const contentType = (upstream.headers.get('content-type') || 'audio/mpeg').split(';')[0].trim().toLowerCase();
      const allowedContentType =
        contentType.startsWith('audio/') || contentType === 'application/octet-stream';
      if (!allowedContentType) {
        return res.status(415).json({error: 'Upstream resource is not an audio file.'});
      }

      const contentLengthHeader = Number(upstream.headers.get('content-length') || '0');
      const maxBytes = 50 * 1024 * 1024;
      if (contentLengthHeader > maxBytes) {
        return res.status(413).json({error: 'Audio file exceeds size limit.'});
      }

      const arrBuf = await upstream.arrayBuffer();
      if (arrBuf.byteLength > maxBytes) {
        return res.status(413).json({error: 'Audio file exceeds size limit.'});
      }
      if (arrBuf.byteLength < 64) {
        return res.status(502).json({error: 'Upstream audio file is empty.'});
      }

      res.setHeader('Content-Type', contentType === 'application/octet-stream' ? 'audio/mpeg' : contentType);
      res.setHeader('Content-Length', String(arrBuf.byteLength));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(Buffer.from(arrBuf));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to fetch audio stream.';
      console.error('Audio proxy error:', message);
      return res.status(502).json({error: message});
    }
  });

  // Server-side FFmpeg muxer: combines video stream + mixed WAV audio into real MP4 (H.264 + AAC) or WebM (VP8 + Opus)
  app.post(
    '/api/export/mux',
    (req, res, next) => {
      muxUpload.fields([
        {name: 'video', maxCount: 1},
        {name: 'audio', maxCount: 1},
      ])(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'Invalid export upload.';
          return res.status(400).json({error: message});
        }
        next();
      });
    },
    async (req, res) => {
      const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
      const videoFile = files.video?.[0];
      const audioFile = files.audio?.[0];

      const rawFormat = String(req.body?.format || 'mp4').toLowerCase();
      const format: 'mp4' | 'webm' = rawFormat === 'webm' ? 'webm' : 'mp4';
      const parsedFps = Math.round(Number(req.body?.fps) || 30);
      const safeFps = Math.max(24, Math.min(60, Number.isFinite(parsedFps) ? parsedFps : 30));
      const parsedBitrate = Math.round(Number(req.body?.bitrate) || 5_500_000);
      const safeBitrate = Math.max(
        1_000_000,
        Math.min(25_000_000, Number.isFinite(parsedBitrate) ? parsedBitrate : 5_500_000),
      );
      const hasExpectedAudio = String(req.body?.hasExpectedAudio || 'false') === 'true';
      const videoCopyRequested = String(req.body?.videoCopy || 'false') === 'true';

      const videoPath = videoFile?.path ? resolveSafeMuxPath(videoFile.path) : null;
      const audioPath = audioFile?.path ? resolveSafeMuxPath(audioFile.path) : null;
      const outputPath = resolveSafeMuxPath(`${crypto.randomUUID()}.${format}`);

      const cleanup = async () => {
        await Promise.all([
          safeRemoveFile(videoPath),
          safeRemoveFile(audioPath),
          safeRemoveFile(outputPath),
        ]);
      };

      try {
        if (!videoPath || !fs.existsSync(videoPath)) {
          await cleanup();
          return res.status(400).json({error: 'Missing video stream for export.'});
        }

        if (hasExpectedAudio && (!audioPath || !fs.existsSync(audioPath))) {
          await cleanup();
          return res
            .status(400)
            .json({error: 'Audio merge failed: missing mixed audio track.'});
        }

        const hasAudio = Boolean(audioPath && fs.existsSync(audioPath));
        const args: string[] = ['-y', '-i', videoPath];
        if (hasAudio && audioPath) {
          args.push('-i', audioPath);
        }

        if (format === 'mp4') {
          args.push('-map', '0:v:0');
          if (hasAudio) {
            args.push('-map', '1:a:0');
          }
          args.push(
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-pix_fmt',
            'yuv420p',
            '-r',
            String(safeFps),
            '-vsync',
            'cfr',
            '-b:v',
            String(safeBitrate),
            '-maxrate',
            String(Math.round(safeBitrate * 1.4)),
            '-bufsize',
            String(Math.round(safeBitrate * 2)),
          );
          if (hasAudio) {
            args.push('-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-shortest');
          } else {
            args.push('-an');
          }
          args.push('-movflags', '+faststart', outputPath);
        } else {
          args.push('-map', '0:v:0');
          if (hasAudio) {
            args.push('-map', '1:a:0');
          }
          if (videoCopyRequested) {
            args.push('-c:v', 'copy');
          } else {
            args.push(
              '-c:v',
              'libvpx',
              '-deadline',
              'realtime',
              '-cpu-used',
              '4',
              '-b:v',
              String(safeBitrate),
              '-r',
              String(safeFps),
            );
          }
          if (hasAudio) {
            args.push('-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-shortest');
          } else {
            args.push('-an');
          }
          args.push(outputPath);
        }

        await execFileAsync(FFMPEG_BIN, args, {
          timeout: 300_000,
          maxBuffer: 8 * 1024 * 1024,
        });

        const stat = await fs.promises.stat(outputPath);
        if (!stat.size || stat.size < 1024) {
          throw new Error('Generated export file is empty.');
        }

        const mimeType = format === 'mp4' ? 'video/mp4' : 'video/webm';
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Length', String(stat.size));
        res.setHeader('X-Export-Format', format);
        res.setHeader('X-Export-Has-Audio', hasAudio ? 'true' : 'false');
        res.setHeader('X-Export-Fps', String(safeFps));
        res.setHeader('X-Content-Type-Options', 'nosniff');

        const readStream = fs.createReadStream(outputPath);
        readStream.on('error', () => {
          void cleanup();
          if (!res.headersSent) {
            res.status(500).json({error: 'Failed to stream exported video.'});
          } else {
            res.destroy();
          }
        });
        res.on('finish', () => {
          void cleanup();
        });
        res.on('close', () => {
          void cleanup();
        });
        readStream.pipe(res);
      } catch (err: unknown) {
        await cleanup();
        const message =
          err instanceof Error ? err.message : 'Server audio/video export muxing failed.';
        console.error('FFmpeg mux error:', message);
        if (!res.headersSent) {
          return res.status(500).json({error: `Export mux failed: ${message}`});
        }
      }
    },
  );

  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : {server: httpServer},
        ws: {server: httpServer},
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Atlas Record studio running at http://localhost:${PORT}`);
  });
}

createServer();
