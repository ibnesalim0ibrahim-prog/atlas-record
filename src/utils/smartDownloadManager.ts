import {getBackgroundById} from '../data/backgrounds';
import {getAyahAudioUrl, getReciterById} from '../data/reciters';
import {fetchSurahAyat, getSurahByNumber} from '../data/surahs';
import type {BackgroundId, LanguageCode} from '../types/atlas';

const SAVED_ITEMS_KEY = 'atlas_offline_saved_v1';
const DOWNLOAD_STATE_KEY = 'atlas_smart_download_state_v1';

export interface SavedOfflineRegistry {
  surahAudioKeys: string[]; // `${surahNumber}:${reciterId}:${start}-${end}`
  backgroundIds: BackgroundId[];
  pendingBackgroundIds: BackgroundId[];
}

export interface SmartDownloadTaskState {
  status: 'idle' | 'downloading' | 'paused' | 'waiting_network' | 'done';
  surahNumber: number;
  reciterId: string;
  backgroundId: BackgroundId;
  subtitleLanguage: LanguageCode;
  audioOnly: boolean;
  startAyah: number;
  endAyah: number;
  completedAyah: number; // last ayah number successfully cached (startAyah - 1 initially)
  totalSteps: number;
  doneSteps: number;
}

const DEFAULT_REGISTRY: SavedOfflineRegistry = {
  surahAudioKeys: [],
  backgroundIds: [],
  pendingBackgroundIds: [],
};

export function loadOfflineRegistry(): SavedOfflineRegistry {
  try {
    const raw = localStorage.getItem(SAVED_ITEMS_KEY);
    if (!raw) return DEFAULT_REGISTRY;
    const parsed = JSON.parse(raw);
    return {
      surahAudioKeys: Array.isArray(parsed.surahAudioKeys) ? parsed.surahAudioKeys : [],
      backgroundIds: Array.isArray(parsed.backgroundIds) ? parsed.backgroundIds : [],
      pendingBackgroundIds: Array.isArray(parsed.pendingBackgroundIds)
        ? parsed.pendingBackgroundIds
        : [],
    };
  } catch {
    return DEFAULT_REGISTRY;
  }
}

export function saveOfflineRegistry(reg: SavedOfflineRegistry): void {
  try {
    localStorage.setItem(SAVED_ITEMS_KEY, JSON.stringify(reg));
  } catch {
    // ignore
  }
}

export function loadSmartDownloadTask(): SmartDownloadTaskState | null {
  try {
    const raw = localStorage.getItem(DOWNLOAD_STATE_KEY);
    return raw ? (JSON.parse(raw) as SmartDownloadTaskState) : null;
  } catch {
    return null;
  }
}

export function saveSmartDownloadTask(task: SmartDownloadTaskState | null): void {
  try {
    if (!task) {
      localStorage.removeItem(DOWNLOAD_STATE_KEY);
    } else {
      localStorage.setItem(DOWNLOAD_STATE_KEY, JSON.stringify(task));
    }
  } catch {
    // ignore
  }
}

export function isSurahAudioSaved(
  surahNumber: number,
  reciterId: string,
  startAyah: number,
  endAyah: number,
): boolean {
  const reg = loadOfflineRegistry();
  const key = `${surahNumber}:${reciterId}:${startAyah}-${endAyah}`;
  return reg.surahAudioKeys.includes(key);
}

export function isBackgroundSaved(backgroundId: BackgroundId): boolean {
  const bg = getBackgroundById(backgroundId);
  if (!bg.imageUrl) return true; // Procedural vector backgrounds are 100% bundled offline!
  const reg = loadOfflineRegistry();
  return reg.backgroundIds.includes(backgroundId);
}

export function queueBackgroundForWifi(backgroundId: BackgroundId): SavedOfflineRegistry {
  const bg = getBackgroundById(backgroundId);
  const reg = loadOfflineRegistry();
  if (!bg.imageUrl || reg.backgroundIds.includes(backgroundId)) {
    return reg;
  }
  if (!reg.pendingBackgroundIds.includes(backgroundId)) {
    const next: SavedOfflineRegistry = {
      ...reg,
      pendingBackgroundIds: [...reg.pendingBackgroundIds, backgroundId],
    };
    saveOfflineRegistry(next);
    return next;
  }
  return reg;
}

export async function cacheBackgroundAssetOffline(backgroundId: BackgroundId): Promise<boolean> {
  const bg = getBackgroundById(backgroundId);
  if (!bg.imageUrl) return true;

  try {
    const cache = 'caches' in window ? await window.caches.open('atlas-bg-v1') : null;
    const resp = await fetch(bg.imageUrl);
    if (resp.ok && cache) {
      await cache.put(bg.imageUrl, resp);
    }
    const reg = loadOfflineRegistry();
    const next: SavedOfflineRegistry = {
      ...reg,
      backgroundIds: reg.backgroundIds.includes(backgroundId)
        ? reg.backgroundIds
        : [...reg.backgroundIds, backgroundId],
      pendingBackgroundIds: reg.pendingBackgroundIds.filter((id) => id !== backgroundId),
    };
    saveOfflineRegistry(next);
    return true;
  } catch {
    return false;
  }
}

export async function flushPendingWifiBackgrounds(
  isOnline: boolean,
  isWifi: boolean,
): Promise<SavedOfflineRegistry> {
  const reg = loadOfflineRegistry();
  if (!isOnline || !isWifi || reg.pendingBackgroundIds.length === 0) {
    return reg;
  }
  for (const bgId of [...reg.pendingBackgroundIds]) {
    if (!navigator.onLine) break;
    await cacheBackgroundAssetOffline(bgId);
  }
  return loadOfflineRegistry();
}

export class SmartDownloadController {
  private paused = false;
  private running = false;

  public pause(): void {
    this.paused = true;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public async run(
    initialTask: SmartDownloadTaskState,
    onUpdate: (task: SmartDownloadTaskState) => void,
  ): Promise<SmartDownloadTaskState> {
    this.paused = false;
    this.running = true;
    let task: SmartDownloadTaskState = {...initialTask, status: 'downloading'};
    saveSmartDownloadTask(task);
    onUpdate(task);

    try {
      const surah = getSurahByNumber(task.surahNumber);
      const reciter = getReciterById(task.reciterId);
      const safeStart = Math.max(1, Math.min(surah.ayahCount, task.startAyah));
      const safeEnd = Math.max(safeStart, Math.min(surah.ayahCount, task.endAyah));

      // 1. Save Arabic + Translation text cleanly offline
      await fetchSurahAyat(task.surahNumber, task.subtitleLanguage, false);

      // 2. Download each Ayah audio with resumable pointer (`completedAyah`)
      const audioCache = 'caches' in window ? await window.caches.open('atlas-audio-v1') : null;
      const resumeFrom = Math.max(safeStart, task.completedAyah + 1);

      for (let a = resumeFrom; a <= safeEnd; a++) {
        if (this.paused) {
          task = {...task, status: 'paused'};
          saveSmartDownloadTask(task);
          onUpdate(task);
          return task;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          task = {...task, status: 'waiting_network'};
          saveSmartDownloadTask(task);
          onUpdate(task);
          return task;
        }

        const audioUrl = getAyahAudioUrl(reciter, task.surahNumber, a);
        try {
          const already = audioCache ? await audioCache.match(audioUrl) : null;
          if (!already) {
            const resp = await fetch(audioUrl, {mode: 'no-cors'});
            if (audioCache) await audioCache.put(audioUrl, resp);
          }
        } catch {
          if (typeof navigator !== 'undefined' && !navigator.onLine) {
            task = {...task, status: 'waiting_network'};
            saveSmartDownloadTask(task);
            onUpdate(task);
            return task;
          }
        }

        task = {
          ...task,
          completedAyah: a,
          doneSteps: task.doneSteps + 1,
        };
        saveSmartDownloadTask(task);
        onUpdate(task);
      }

      // 3. Background download (or defer to WiFi when audioOnly is active)
      if (task.audioOnly) {
        queueBackgroundForWifi(task.backgroundId);
      } else {
        if (this.paused) {
          task = {...task, status: 'paused'};
          saveSmartDownloadTask(task);
          onUpdate(task);
          return task;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          task = {...task, status: 'waiting_network'};
          saveSmartDownloadTask(task);
          onUpdate(task);
          return task;
        }
        await cacheBackgroundAssetOffline(task.backgroundId);
        task = {...task, doneSteps: task.totalSteps};
      }

      const reg = loadOfflineRegistry();
      const key = `${task.surahNumber}:${task.reciterId}:${safeStart}-${safeEnd}`;
      if (!reg.surahAudioKeys.includes(key)) {
        saveOfflineRegistry({
          ...reg,
          surahAudioKeys: [...reg.surahAudioKeys, key],
        });
      }

      task = {
        ...task,
        status: 'done',
        completedAyah: safeEnd,
        doneSteps: task.totalSteps,
      };
      saveSmartDownloadTask(task);
      onUpdate(task);
      return task;
    } finally {
      this.running = false;
    }
  }
}
