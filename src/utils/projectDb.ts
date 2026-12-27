import type {
  ExportedVideoRecord,
  MediaClip,
  PipOverlay,
  SavedProjectSummary,
  StorageUsageInfo,
  VideoProject,
} from '../types/atlas';
import {getTotalClipsDuration} from './clips';
import {loadDrafts, normalizeProject} from './storage';

const DB_NAME = 'atlas_record_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_MEDIA = 'media';
const STORE_EXPORTS = 'exports';
const STORE_META = 'meta';

const IDB_MEDIA_PREFIX = 'idb://media/';

interface StoredProjectEntry {
  id: string;
  project: VideoProject;
  summary: SavedProjectSummary;
}

interface StoredMediaEntry {
  id: string;
  projectId: string;
  blob: Blob;
  mimeType: string;
  sizeBytes: number;
  updatedAt: number;
}

export interface DbSaveResult<T = void> {
  ok: boolean;
  quotaExceeded: boolean;
  error?: string;
  data?: T;
}

// In-memory de-duplication caches so 10s auto-saves never re-upload unchanged video blobs
const blobUrlToMediaId = new Map<string, string>();
const mediaIdToBlobUrl = new Map<string, string>();
const dataUrlToMediaId = new Map<string, string>();

let dbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDbSupported(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof DOMException) {
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }
  const msg = err instanceof Error ? err.message : String(err);
  return /quota|storage.*full|disk.*full|exceeded/i.test(msg);
}

function openDb(): Promise<IDBDatabase> {
  if (!isIndexedDbSupported()) {
    return Promise.reject(new Error('IndexedDB is not supported in this browser.'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const ps = db.createObjectStore(STORE_PROJECTS, {keyPath: 'id'});
        ps.createIndex('updatedAt', 'summary.updatedAt', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        const ms = db.createObjectStore(STORE_MEDIA, {keyPath: 'id'});
        ms.createIndex('projectId', 'projectId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_EXPORTS)) {
        const es = db.createObjectStore(STORE_EXPORTS, {keyPath: 'id'});
        es.createIndex('createdAt', 'createdAt', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, {keyPath: 'key'});
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Failed to open IndexedDB.'));
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

function simpleHash(str: string): string {
  let h = 2166136261;
  const sample =
    str.length > 2048
      ? `${str.slice(0, 512)}:${str.length}:${str.slice(-512)}`
      : str;
  for (let i = 0; i < sample.length; i++) {
    h ^= sample.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const [header, base64] = dataUrl.split(',');
    if (!header || !base64) return null;
    const mimeMatch = header.match(/data:([^;]+);/);
    const mime = mimeMatch?.[1] || 'application/octet-stream';
    if (/;base64/i.test(header)) {
      const bin = atob(base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], {type: mime});
    }
    return new Blob([decodeURIComponent(base64)], {type: mime});
  } catch {
    return null;
  }
}

async function putMediaEntry(entry: StoredMediaEntry): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_MEDIA, 'readwrite');
  tx.objectStore(STORE_MEDIA).put(entry);
  await txDone(tx);
}

async function getMediaEntry(mediaId: string): Promise<StoredMediaEntry | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE_MEDIA, 'readonly');
  return reqToPromise(tx.objectStore(STORE_MEDIA).get(mediaId));
}

async function persistUrlAsRef(
  projectId: string,
  slot: string,
  url: string | null | undefined,
): Promise<{ref: string | null | undefined; mediaId?: string; sizeBytes?: number}> {
  if (!url) return {ref: url};
  if (url.startsWith(IDB_MEDIA_PREFIX)) {
    return {ref: url, mediaId: url.slice(IDB_MEDIA_PREFIX.length)};
  }
  // Keep remote HTTPS URLs or tiny inline data URLs directly
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return {ref: url};
  }
  if (url.startsWith('data:') && url.length <= 64_000) {
    return {ref: url};
  }

  if (url.startsWith('blob:')) {
    const cachedId = blobUrlToMediaId.get(url);
    if (cachedId) {
      return {ref: `${IDB_MEDIA_PREFIX}${cachedId}`, mediaId: cachedId};
    }
    const resp = await fetch(url);
    if (!resp.ok) {
      return {ref: null};
    }
    const blob = await resp.blob();
    const mediaId = `${projectId}__${slot}__${Date.now().toString(36)}`;
    await putMediaEntry({
      id: mediaId,
      projectId,
      blob,
      mimeType: blob.type || 'application/octet-stream',
      sizeBytes: blob.size,
      updatedAt: Date.now(),
    });
    blobUrlToMediaId.set(url, mediaId);
    mediaIdToBlobUrl.set(mediaId, url);
    return {ref: `${IDB_MEDIA_PREFIX}${mediaId}`, mediaId, sizeBytes: blob.size};
  }

  if (url.startsWith('data:')) {
    const key = `${projectId}:${slot}:${simpleHash(url)}`;
    const cachedId = dataUrlToMediaId.get(key);
    if (cachedId) {
      return {ref: `${IDB_MEDIA_PREFIX}${cachedId}`, mediaId: cachedId};
    }
    const blob = dataUrlToBlob(url);
    if (!blob) return {ref: url};
    const mediaId = `${projectId}__${slot}__${simpleHash(url)}`;
    await putMediaEntry({
      id: mediaId,
      projectId,
      blob,
      mimeType: blob.type || 'application/octet-stream',
      sizeBytes: blob.size,
      updatedAt: Date.now(),
    });
    dataUrlToMediaId.set(key, mediaId);
    return {ref: `${IDB_MEDIA_PREFIX}${mediaId}`, mediaId, sizeBytes: blob.size};
  }

  return {ref: url};
}

async function hydrateRefToUrl(ref: string | null | undefined): Promise<string | null | undefined> {
  if (!ref || !ref.startsWith(IDB_MEDIA_PREFIX)) return ref;
  const mediaId = ref.slice(IDB_MEDIA_PREFIX.length);
  const cachedUrl = mediaIdToBlobUrl.get(mediaId);
  if (cachedUrl) return cachedUrl;
  const entry = await getMediaEntry(mediaId);
  if (!entry?.blob) return null;
  const liveUrl = URL.createObjectURL(entry.blob);
  mediaIdToBlobUrl.set(mediaId, liveUrl);
  blobUrlToMediaId.set(liveUrl, mediaId);
  return liveUrl;
}

export function computeProjectDurationSec(project: VideoProject): number {
  if (project.clips && project.clips.length > 0) {
    return Math.max(0.5, Number(getTotalClipsDuration(project.clips).toFixed(1)));
  }
  const segEnd = project.segments?.[project.segments.length - 1]?.endSec || 0;
  const trimSpan = Math.max(0, (project.trimEndSec || 0) - (project.trimStartSec || 0));
  return Math.max(1, Number((trimSpan || segEnd || 15).toFixed(1)));
}

function pickProjectThumbnail(project: VideoProject): string | null {
  const firstClipThumb = project.clips?.find((c) => c.thumbnailUrl)?.thumbnailUrl;
  if (firstClipThumb && firstClipThumb.startsWith('data:') && firstClipThumb.length <= 220_000) {
    return firstClipThumb;
  }
  if (
    project.customBackgroundKind === 'image' &&
    project.customBackgroundUrl &&
    project.customBackgroundUrl.startsWith('data:') &&
    project.customBackgroundUrl.length <= 220_000
  ) {
    return project.customBackgroundUrl;
  }
  const firstExtraPhoto = project.extraPhotos?.[0]?.dataUrl;
  if (firstExtraPhoto && firstExtraPhoto.startsWith('data:') && firstExtraPhoto.length <= 220_000) {
    return firstExtraPhoto;
  }
  return null;
}

async function computeProjectMediaBytes(projectId: string): Promise<number> {
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const idx = tx.objectStore(STORE_MEDIA).index('projectId');
    const req = idx.getAll(projectId);
    req.onsuccess = () => {
      const rows = (req.result || []) as StoredMediaEntry[];
      const total = rows.reduce((sum, r) => sum + (r.sizeBytes || r.blob?.size || 0), 0);
      resolve(total);
    };
    req.onerror = () => resolve(0);
  });
}

async function serializeProjectForDb(project: VideoProject): Promise<VideoProject> {
  const pid = project.id;
  const bgRes = await persistUrlAsRef(pid, 'bg', project.customBackgroundUrl);
  const customAudioRes = await persistUrlAsRef(pid, 'audio', project.customAudioUrl);
  const musicRes = await persistUrlAsRef(pid, 'music', project.audioMix?.musicTrackUrl);
  const voRes = await persistUrlAsRef(pid, 'vo', project.audioMix?.voiceOverUrl);
  const logoRes = await persistUrlAsRef(pid, 'logo', project.logo?.dataUrl);

  const clips: MediaClip[] = [];
  for (let i = 0; i < (project.clips || []).length; i++) {
    const c = project.clips![i];
    const urlRes = await persistUrlAsRef(pid, `clip-${c.id}`, c.url);
    const thumbRes = await persistUrlAsRef(pid, `clipthumb-${c.id}`, c.thumbnailUrl);
    if (!urlRes.ref) continue;
    clips.push({
      ...c,
      url: urlRes.ref,
      thumbnailUrl: thumbRes.ref ?? null,
    });
  }

  const extraPhotos: PipOverlay[] = [];
  for (let i = 0; i < (project.extraPhotos || []).length; i++) {
    const p = project.extraPhotos![i];
    const pRes = await persistUrlAsRef(pid, `photo-${p.id}`, p.dataUrl);
    if (!pRes.ref) continue;
    extraPhotos.push({...p, dataUrl: pRes.ref});
  }

  let pip: PipOverlay | null = null;
  if (project.pip?.dataUrl) {
    const pipRes = await persistUrlAsRef(pid, 'pip', project.pip.dataUrl);
    if (pipRes.ref) {
      pip = {...project.pip, dataUrl: pipRes.ref};
    }
  }

  return {
    ...project,
    updatedAt: Date.now(),
    customBackgroundUrl: bgRes.ref ?? null,
    customAudioUrl: customAudioRes.ref ?? null,
    clips,
    extraPhotos,
    pip,
    logo: {
      ...project.logo,
      dataUrl: logoRes.ref ?? null,
    },
    audioMix: {
      ...project.audioMix,
      musicTrackUrl: musicRes.ref ?? null,
      voiceOverUrl: voRes.ref ?? null,
    },
  };
}

async function hydrateProjectFromDb(project: VideoProject): Promise<VideoProject> {
  const normalized = normalizeProject(project);

  const [bgUrl, customAudioUrl, musicUrl, voUrl, logoUrl] = await Promise.all([
    hydrateRefToUrl(normalized.customBackgroundUrl),
    hydrateRefToUrl(normalized.customAudioUrl),
    hydrateRefToUrl(normalized.audioMix?.musicTrackUrl),
    hydrateRefToUrl(normalized.audioMix?.voiceOverUrl),
    hydrateRefToUrl(normalized.logo?.dataUrl),
  ]);

  const clips: MediaClip[] = [];
  for (const c of normalized.clips || []) {
    const [url, thumbnailUrl] = await Promise.all([
      hydrateRefToUrl(c.url),
      hydrateRefToUrl(c.thumbnailUrl),
    ]);
    if (!url) continue;
    clips.push({...c, url, thumbnailUrl: thumbnailUrl ?? null});
  }

  const extraPhotos: PipOverlay[] = [];
  for (const p of normalized.extraPhotos || []) {
    const dataUrl = await hydrateRefToUrl(p.dataUrl);
    if (!dataUrl) continue;
    extraPhotos.push({...p, dataUrl});
  }

  let pip: PipOverlay | null = null;
  if (normalized.pip?.dataUrl) {
    const dataUrl = await hydrateRefToUrl(normalized.pip.dataUrl);
    if (dataUrl) pip = {...normalized.pip, dataUrl};
  }

  return {
    ...normalized,
    customBackgroundUrl: bgUrl ?? null,
    customAudioUrl: customAudioUrl ?? null,
    clips,
    extraPhotos,
    pip,
    logo: {
      ...normalized.logo,
      dataUrl: logoUrl ?? null,
    },
    audioMix: {
      ...normalized.audioMix,
      musicTrackUrl: musicUrl ?? null,
      voiceOverUrl: voUrl ?? null,
    },
  };
}

export async function saveFullProjectToDb(
  project: VideoProject,
  setAsActive = true,
): Promise<DbSaveResult<SavedProjectSummary>> {
  try {
    const serialized = await serializeProjectForDb(project);
    const mediaBytes = await computeProjectMediaBytes(project.id);
    const jsonBytes = JSON.stringify(serialized).length * 2;
    const summary: SavedProjectSummary = {
      id: project.id,
      title: (project.title || '').trim() || 'Untitled Project',
      mode: project.mode,
      updatedAt: serialized.updatedAt,
      durationSec: computeProjectDurationSec(project),
      clipCount: project.clips?.length || 0,
      backgroundId: project.backgroundId,
      thumbnailDataUrl: pickProjectThumbnail(project),
      sizeBytes: mediaBytes + jsonBytes,
      aspectRatio: project.aspectRatio,
    };

    const db = await openDb();
    const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readwrite');
    tx.objectStore(STORE_PROJECTS).put({
      id: project.id,
      project: serialized,
      summary,
    } satisfies StoredProjectEntry);
    if (setAsActive) {
      tx.objectStore(STORE_META).put({key: 'activeProjectId', value: project.id});
    }
    await txDone(tx);

    return {ok: true, quotaExceeded: false, data: summary};
  } catch (err) {
    const quota = isQuotaExceededError(err);
    return {
      ok: false,
      quotaExceeded: quota,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function listSavedProjectsFromDb(): Promise<SavedProjectSummary[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const rows = (await reqToPromise(tx.objectStore(STORE_PROJECTS).getAll())) as StoredProjectEntry[];
    return rows
      .map((r) => r.summary)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export async function loadProjectByIdFromDb(id: string): Promise<VideoProject | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const entry = (await reqToPromise(
      tx.objectStore(STORE_PROJECTS).get(id),
    )) as StoredProjectEntry | undefined;
    if (!entry?.project) return null;
    return await hydrateProjectFromDb(entry.project);
  } catch {
    return null;
  }
}

export async function loadActiveProjectFromDb(): Promise<VideoProject | null> {
  try {
    const db = await openDb();
    const tx = db.transaction([STORE_META, STORE_PROJECTS], 'readonly');
    const meta = (await reqToPromise(tx.objectStore(STORE_META).get('activeProjectId'))) as
      | {key: string; value: string}
      | undefined;
    if (meta?.value) {
      const active = (await reqToPromise(
        tx.objectStore(STORE_PROJECTS).get(meta.value),
      )) as StoredProjectEntry | undefined;
      if (active?.project) {
        return await hydrateProjectFromDb(active.project);
      }
    }
    const all = (await reqToPromise(tx.objectStore(STORE_PROJECTS).getAll())) as StoredProjectEntry[];
    if (all.length === 0) return null;
    all.sort((a, b) => (b.summary?.updatedAt || 0) - (a.summary?.updatedAt || 0));
    return await hydrateProjectFromDb(all[0].project);
  } catch {
    return null;
  }
}

export async function renameProjectInDb(
  id: string,
  newTitle: string,
): Promise<DbSaveResult<SavedProjectSummary>> {
  const cleanTitle = newTitle.trim();
  if (!cleanTitle) {
    return {ok: false, quotaExceeded: false, error: 'Title cannot be empty.'};
  }
  try {
    const db = await openDb();
    const readTx = db.transaction(STORE_PROJECTS, 'readonly');
    const entry = (await reqToPromise(
      readTx.objectStore(STORE_PROJECTS).get(id),
    )) as StoredProjectEntry | undefined;
    if (!entry) {
      return {ok: false, quotaExceeded: false, error: 'Project not found.'};
    }
    const updatedSummary: SavedProjectSummary = {
      ...entry.summary,
      title: cleanTitle,
      updatedAt: Date.now(),
    };
    const updatedEntry: StoredProjectEntry = {
      ...entry,
      project: {
        ...entry.project,
        title: cleanTitle,
        updatedAt: updatedSummary.updatedAt,
      },
      summary: updatedSummary,
    };
    const writeTx = db.transaction(STORE_PROJECTS, 'readwrite');
    writeTx.objectStore(STORE_PROJECTS).put(updatedEntry);
    await txDone(writeTx);
    return {ok: true, quotaExceeded: false, data: updatedSummary};
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function deleteProjectFromDb(id: string): Promise<DbSaveResult> {
  try {
    const db = await openDb();
    const readTx = db.transaction(STORE_MEDIA, 'readonly');
    const mediaRows = (await reqToPromise(
      readTx.objectStore(STORE_MEDIA).index('projectId').getAll(id),
    )) as StoredMediaEntry[];

    const writeTx = db.transaction([STORE_PROJECTS, STORE_MEDIA, STORE_META], 'readwrite');
    writeTx.objectStore(STORE_PROJECTS).delete(id);
    const ms = writeTx.objectStore(STORE_MEDIA);
    for (const row of mediaRows) {
      ms.delete(row.id);
      const cachedUrl = mediaIdToBlobUrl.get(row.id);
      if (cachedUrl) {
        mediaIdToBlobUrl.delete(row.id);
        blobUrlToMediaId.delete(cachedUrl);
        try {
          URL.revokeObjectURL(cachedUrl);
        } catch {
          // ignore
        }
      }
    }
    const metaReq = writeTx.objectStore(STORE_META).get('activeProjectId');
    metaReq.onsuccess = () => {
      const m = metaReq.result as {key: string; value: string} | undefined;
      if (m?.value === id) {
        writeTx.objectStore(STORE_META).delete('activeProjectId');
      }
    };
    await txDone(writeTx);
    return {ok: true, quotaExceeded: false};
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function saveExportRecordToDb(
  meta: Omit<ExportedVideoRecord, 'mediaId' | 'videoUrl'>,
  blobUrl: string,
): Promise<DbSaveResult<ExportedVideoRecord>> {
  let mediaId: string | null = null;
  let storedSizeBytes = meta.sizeBytes;
  let quotaExceeded = false;

  try {
    const resp = await fetch(blobUrl);
    if (resp.ok) {
      const blob = await resp.blob();
      storedSizeBytes = blob.size || meta.sizeBytes;
      const candidateMediaId = `export__${meta.id}`;
      await putMediaEntry({
        id: candidateMediaId,
        projectId: `export:${meta.id}`,
        blob,
        mimeType: blob.type || (meta.format === 'mp4' ? 'video/mp4' : 'video/webm'),
        sizeBytes: blob.size,
        updatedAt: Date.now(),
      });
      mediaId = candidateMediaId;
      mediaIdToBlobUrl.set(candidateMediaId, blobUrl);
      blobUrlToMediaId.set(blobUrl, candidateMediaId);
    }
  } catch (err) {
    if (isQuotaExceededError(err)) {
      quotaExceeded = true;
    }
  }

  const record: ExportedVideoRecord = {
    ...meta,
    sizeBytes: storedSizeBytes,
    mediaId,
  };

  try {
    const db = await openDb();
    const tx = db.transaction(STORE_EXPORTS, 'readwrite');
    tx.objectStore(STORE_EXPORTS).put(record);
    await txDone(tx);
    return {
      ok: !quotaExceeded,
      quotaExceeded,
      data: {...record, videoUrl: mediaId ? blobUrl : null},
    };
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: quotaExceeded || isQuotaExceededError(err),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function listExportsFromDb(): Promise<ExportedVideoRecord[]> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_EXPORTS, 'readonly');
    const rows = (await reqToPromise(
      tx.objectStore(STORE_EXPORTS).getAll(),
    )) as ExportedVideoRecord[];
    rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    const hydrated: ExportedVideoRecord[] = [];
    for (const row of rows) {
      let videoUrl: string | null = null;
      if (row.mediaId) {
        const cached = mediaIdToBlobUrl.get(row.mediaId);
        if (cached) {
          videoUrl = cached;
        } else {
          const mediaEntry = await getMediaEntry(row.mediaId);
          if (mediaEntry?.blob) {
            videoUrl = URL.createObjectURL(mediaEntry.blob);
            mediaIdToBlobUrl.set(row.mediaId, videoUrl);
            blobUrlToMediaId.set(videoUrl, row.mediaId);
          }
        }
      }
      hydrated.push({...row, videoUrl});
    }
    return hydrated;
  } catch {
    return [];
  }
}

export async function deleteExportFromDb(id: string): Promise<DbSaveResult> {
  try {
    const db = await openDb();
    const readTx = db.transaction(STORE_EXPORTS, 'readonly');
    const row = (await reqToPromise(
      readTx.objectStore(STORE_EXPORTS).get(id),
    )) as ExportedVideoRecord | undefined;

    const writeTx = db.transaction([STORE_EXPORTS, STORE_MEDIA], 'readwrite');
    writeTx.objectStore(STORE_EXPORTS).delete(id);
    if (row?.mediaId) {
      writeTx.objectStore(STORE_MEDIA).delete(row.mediaId);
      const cachedUrl = mediaIdToBlobUrl.get(row.mediaId);
      if (cachedUrl) {
        mediaIdToBlobUrl.delete(row.mediaId);
        blobUrlToMediaId.delete(cachedUrl);
        try {
          URL.revokeObjectURL(cachedUrl);
        } catch {
          // ignore
        }
      }
    }
    await txDone(writeTx);
    return {ok: true, quotaExceeded: false};
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function getStorageUsage(): Promise<StorageUsageInfo> {
  let dbBytes = 0;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_MEDIA, 'readonly');
    const rows = (await reqToPromise(tx.objectStore(STORE_MEDIA).getAll())) as StoredMediaEntry[];
    dbBytes = rows.reduce((sum, r) => sum + (r.sizeBytes || r.blob?.size || 0), 0);
  } catch {
    // ignore
  }

  let usedBytes = dbBytes;
  let quotaBytes = 512 * 1024 * 1024; // safe 512 MB display fallback

  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number' && est.usage > 0) {
        usedBytes = Math.max(est.usage, dbBytes);
      }
      if (typeof est.quota === 'number' && est.quota > 0) {
        quotaBytes = est.quota;
      }
    }
  } catch {
    // ignore
  }

  const usedMB = Number((usedBytes / (1024 * 1024)).toFixed(1));
  const quotaMB = Number((quotaBytes / (1024 * 1024)).toFixed(0));
  const percent = quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;

  return {usedBytes, quotaBytes, usedMB, quotaMB, percent};
}

export async function migrateLegacyLocalStorageDraftsToDb(): Promise<void> {
  try {
    const existing = await listSavedProjectsFromDb();
    if (existing.length > 0) return;
    const legacy = loadDrafts();
    for (const draft of legacy) {
      await saveFullProjectToDb(draft, false);
    }
  } catch {
    // ignore migration errors
  }
}

export async function clearAllIndexedDbData(): Promise<DbSaveResult> {
  try {
    // Revoke any cached object URLs first
    for (const url of mediaIdToBlobUrl.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    mediaIdToBlobUrl.clear();
    blobUrlToMediaId.clear();
    dataUrlToMediaId.clear();

    if (dbPromise) {
      try {
        const db = await dbPromise;
        db.close();
      } catch {
        // ignore
      }
      dbPromise = null;
    }

    if (!isIndexedDbSupported()) {
      return {ok: true, quotaExceeded: false};
    }

    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () =>
        reject(req.error || new Error('Failed to delete IndexedDB database.'));
      req.onblocked = () => resolve();
    });

    return {ok: true, quotaExceeded: false};
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface RawProjectBackup {
  project: VideoProject;
  summary: SavedProjectSummary;
}

export async function getRawProjectBackupFromDb(
  projectId: string,
): Promise<RawProjectBackup | null> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const entry = (await reqToPromise(
      tx.objectStore(STORE_PROJECTS).get(projectId),
    )) as StoredProjectEntry | undefined;
    if (!entry?.project) return null;
    return {
      project: entry.project,
      summary: entry.summary,
    };
  } catch {
    return null;
  }
}

export async function getRawMediaBlobFromDb(
  mediaId: string,
): Promise<{blob: Blob; mimeType: string; sizeBytes: number} | null> {
  try {
    const entry = await getMediaEntry(mediaId);
    if (!entry?.blob) return null;
    return {
      blob: entry.blob,
      mimeType: entry.mimeType || entry.blob.type || 'application/octet-stream',
      sizeBytes: entry.sizeBytes || entry.blob.size,
    };
  } catch {
    return null;
  }
}

export async function saveRawMediaBlobToDb(
  mediaId: string,
  projectId: string,
  blob: Blob,
  mimeType: string,
): Promise<void> {
  await putMediaEntry({
    id: mediaId,
    projectId,
    blob,
    mimeType: mimeType || blob.type || 'application/octet-stream',
    sizeBytes: blob.size,
    updatedAt: Date.now(),
  });
}

export async function importCloudProjectEntryToDb(
  project: VideoProject,
  summary: SavedProjectSummary,
): Promise<DbSaveResult> {
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put({
      id: project.id,
      project: normalizeProject(project),
      summary,
    } satisfies StoredProjectEntry);
    await txDone(tx);
    return {ok: true, quotaExceeded: false};
  } catch (err) {
    return {
      ok: false,
      quotaExceeded: isQuotaExceededError(err),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}


