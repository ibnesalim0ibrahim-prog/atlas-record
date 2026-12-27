import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getBytes,
  listAll,
  ref,
  uploadBytes,
} from 'firebase/storage';
import type {SavedProjectSummary, VideoProject} from '../types/atlas';
import {
  getRawMediaBlobFromDb,
  getRawProjectBackupFromDb,
  importCloudProjectEntryToDb,
  saveRawMediaBlobToDb,
} from '../utils/projectDb';
import type {BillingEntitlementSource, MonetizationState} from '../utils/storage';
import {
  firebaseAuth,
  firebaseDb,
  firebaseStorage,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from './firebase';

const LAST_SYNC_KEY = 'atlas_record_last_cloud_sync_v1';
const IDB_MEDIA_PREFIX = 'idb://media/';

export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
}

export interface CloudSyncResult {
  ok: boolean;
  syncedProjects: number;
  uploadedMediaFiles: number;
  skippedMediaForCellular: boolean;
  lastSyncedAt: number | null;
  error?: string;
}

export interface CloudRestoreResult {
  ok: boolean;
  restoredProjects: number;
  restoredMediaFiles: number;
  error?: string;
}

export interface RestoredProEntitlement {
  isAdFree: boolean;
  billingSource: BillingEntitlementSource;
  proProductId: string | null;
  purchaseToken: string | null;
  unlocked4KFree: boolean;
  proVerifiedAt: number | null;
}

function toCloudUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    isAnonymous: user.isAnonymous,
  };
}

function sanitizeCloudId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 120);
  return cleaned || `item_${Date.now().toString(36)}`;
}

function clampThumbnail(dataUrl?: string | null): string | undefined {
  if (!dataUrl || typeof dataUrl !== 'string') return undefined;
  if (dataUrl.length <= 118_000) return dataUrl;
  return undefined;
}

export function loadLastSyncAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function saveLastSyncAt(ts: number): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, String(ts));
  } catch {
    // ignore
  }
}

export function subscribeToAuthState(
  cb: (user: CloudUser | null, ready: boolean) => void,
): () => void {
  if (!isFirebaseConfigured || !firebaseAuth) {
    cb(null, true);
    return () => {};
  }
  return onAuthStateChanged(
    firebaseAuth,
    (user) => {
      cb(toCloudUser(user), true);
    },
    () => {
      cb(null, true);
    },
  );
}

export async function signInWithGoogle(): Promise<{
  ok: boolean;
  user?: CloudUser;
  error?: string;
}> {
  if (!isFirebaseConfigured || !firebaseAuth) {
    return {
      ok: false,
      error: 'Firebase is not configured. App continues in offline mode.',
    };
  }
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({prompt: 'select_account'});
    const cred = await signInWithPopup(firebaseAuth, provider);
    const cloudUser = toCloudUser(cred.user);
    if (cloudUser) {
      await upsertUserProfile(cloudUser, false);
    }
    return {ok: true, user: cloudUser || undefined};
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {ok: false, error: msg};
  }
}

export async function signInAnonymouslyUser(): Promise<{
  ok: boolean;
  user?: CloudUser;
  error?: string;
}> {
  if (!isFirebaseConfigured || !firebaseAuth) {
    return {
      ok: false,
      error: 'Firebase is not configured. App continues in offline mode.',
    };
  }
  try {
    const cred = await signInAnonymously(firebaseAuth);
    const cloudUser = toCloudUser(cred.user);
    if (cloudUser) {
      await upsertUserProfile(cloudUser, false);
    }
    return {ok: true, user: cloudUser || undefined};
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {ok: false, error: msg};
  }
}

export async function signOutUser(): Promise<void> {
  if (!isFirebaseConfigured || !firebaseAuth) return;
  try {
    await signOut(firebaseAuth);
  } catch {
    // ignore
  }
}

export async function upsertUserProfile(
  user: CloudUser,
  touchLastSyncedAt: boolean,
): Promise<void> {
  if (!isFirebaseConfigured || !firebaseDb) return;
  const uid = sanitizeCloudId(user.uid);
  const path = `users/${uid}/profile/info`;
  const refDoc = doc(firebaseDb, 'users', uid, 'profile', 'info');

  try {
    const snap = await getDoc(refDoc);
    const optionalFields: Record<string, unknown> = {
      isAnonymous: Boolean(user.isAnonymous),
    };
    if (user.displayName) optionalFields.displayName = user.displayName.slice(0, 120);
    if (user.email) optionalFields.email = user.email.slice(0, 200);
    if (touchLastSyncedAt) optionalFields.lastSyncedAt = serverTimestamp();

    if (snap.exists()) {
      await updateDoc(refDoc, {
        ...optionalFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        uid,
        ...optionalFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncProToCloud(
  uid: string,
  monetization: MonetizationState,
): Promise<boolean> {
  if (!isFirebaseConfigured || !firebaseDb || !uid) return false;
  const safeUid = sanitizeCloudId(uid);
  const path = `users/${safeUid}/entitlements/pro`;
  const refDoc = doc(firebaseDb, 'users', safeUid, 'entitlements', 'pro');

  const billingSource: BillingEntitlementSource =
    monetization.billingSource === 'google_play' ||
    monetization.billingSource === 'twa_digital_goods'
      ? monetization.billingSource
      : 'none';
  const validPaidPro = Boolean(
    monetization.isAdFree &&
      billingSource !== 'none' &&
      monetization.purchaseToken &&
      monetization.purchaseToken.length >= 8,
  );

  const payload: Record<string, unknown> = {
    isAdFree: validPaidPro,
    billingSource: validPaidPro ? billingSource : 'none',
    unlocked4KFree: Boolean(monetization.unlocked4KFree),
  };
  if (validPaidPro && monetization.proProductId) {
    payload.proProductId = monetization.proProductId.slice(0, 120);
  }
  if (validPaidPro && monetization.purchaseToken) {
    payload.purchaseToken = monetization.purchaseToken.slice(0, 2048);
  }
  if (validPaidPro && monetization.proVerifiedAt) {
    payload.proVerifiedAt = monetization.proVerifiedAt;
  }

  try {
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      await updateDoc(refDoc, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        uid: safeUid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    console.warn('Could not sync PRO entitlement to cloud:', err);
    return false;
  }
}

export async function restoreProFromCloud(
  uid: string,
): Promise<RestoredProEntitlement | null> {
  if (!isFirebaseConfigured || !firebaseDb || !uid) return null;
  const safeUid = sanitizeCloudId(uid);
  const path = `users/${safeUid}/entitlements/pro`;
  const refDoc = doc(firebaseDb, 'users', safeUid, 'entitlements', 'pro');
  try {
    const snap = await getDoc(refDoc);
    if (!snap.exists()) return null;
    const d = snap.data();
    const billingSource: BillingEntitlementSource =
      d.billingSource === 'google_play' || d.billingSource === 'twa_digital_goods'
        ? d.billingSource
        : 'none';
    const isAdFree = Boolean(
      d.isAdFree &&
        billingSource !== 'none' &&
        typeof d.purchaseToken === 'string' &&
        d.purchaseToken.length >= 8,
    );
    return {
      isAdFree,
      billingSource: isAdFree ? billingSource : 'none',
      proProductId: isAdFree && typeof d.proProductId === 'string' ? d.proProductId : null,
      purchaseToken: isAdFree && typeof d.purchaseToken === 'string' ? d.purchaseToken : null,
      unlocked4KFree: Boolean(d.unlocked4KFree),
      proVerifiedAt:
        isAdFree && typeof d.proVerifiedAt === 'number' ? d.proVerifiedAt : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

/**
 * Collects every `idb://media/...` reference used in a VideoProject so media files
 * can be backed up and restored losslessly across devices.
 */
function collectIdbMediaIds(project: VideoProject): string[] {
  const ids = new Set<string>();
  const addRef = (val?: string | null) => {
    if (typeof val === 'string' && val.startsWith(IDB_MEDIA_PREFIX)) {
      ids.add(val.slice(IDB_MEDIA_PREFIX.length));
    }
  };
  addRef(project.customBackgroundUrl);
  addRef(project.customAudioUrl);
  addRef(project.audioMix?.musicTrackUrl);
  addRef(project.audioMix?.voiceOverUrl);
  addRef(project.pip?.dataUrl);
  addRef(project.logo?.dataUrl);
  for (const p of project.extraPhotos || []) addRef(p.dataUrl);
  for (const c of project.clips || []) addRef(c.url);
  return Array.from(ids);
}

/**
 * Lightweight metadata-only auto-sync to Firestore (never uploads heavy videos on cellular).
 */
export async function syncProjectsMetadataToCloud(
  user: CloudUser,
  projects: SavedProjectSummary[],
): Promise<CloudSyncResult> {
  if (!isFirebaseConfigured || !firebaseDb) {
    return {
      ok: false,
      syncedProjects: 0,
      uploadedMediaFiles: 0,
      skippedMediaForCellular: false,
      lastSyncedAt: loadLastSyncAt(),
      error: 'Firebase not configured.',
    };
  }

  const uid = sanitizeCloudId(user.uid);
  let syncedProjects = 0;

  try {
    for (const p of projects.slice(0, 100)) {
      const pid = sanitizeCloudId(p.id);
      const path = `users/${uid}/projects/${pid}`;
      const docRef = doc(firebaseDb, 'users', uid, 'projects', pid);

      const thumb = clampThumbnail(p.thumbnailDataUrl);
      const commonFields: Record<string, unknown> = {
        title: (p.title || 'Atlas Video').slice(0, 200),
        mode: p.mode === 'general' ? 'general' : 'quran',
        backgroundId: (p.backgroundId || 'kaaba').slice(0, 100),
        aspectRatio: (p.aspectRatio || '9:16').slice(0, 20),
        durationSec: Math.max(0, Math.min(86400, Number(p.durationSec) || 0)),
        clipCount: Math.max(0, Math.min(5000, Number(p.clipCount) || 0)),
        sizeBytes: Math.max(0, Number(p.sizeBytes) || 0),
        projectUpdatedAt: Math.max(0, Number(p.updatedAt) || Date.now()),
        mediaSynced: false,
      };
      if (thumb) commonFields.thumbnailDataUrl = thumb;

      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const prev = snap.data();
          await updateDoc(docRef, {
            ...commonFields,
            mediaSynced: Boolean(prev.mediaSynced),
            ...(typeof prev.snapshotStoragePath === 'string'
              ? {snapshotStoragePath: prev.snapshotStoragePath}
              : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(docRef, {
            projectId: pid,
            ownerId: uid,
            ...commonFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        syncedProjects += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    }

    const now = Date.now();
    saveLastSyncAt(now);
    await upsertUserProfile(user, true).catch(() => {});

    return {
      ok: true,
      syncedProjects,
      uploadedMediaFiles: 0,
      skippedMediaForCellular: false,
      lastSyncedAt: now,
    };
  } catch (err) {
    return {
      ok: false,
      syncedProjects,
      uploadedMediaFiles: 0,
      skippedMediaForCellular: false,
      lastSyncedAt: loadLastSyncAt(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Full Cloud Sync: syncs metadata to Firestore, and uploads project JSON snapshots + binary
 * media files to Firebase Storage ONLY when on WiFi or when the user manually clicks "مزامنة سحابية".
 */
export async function syncFullProjectsToCloud(
  user: CloudUser,
  projects: SavedProjectSummary[],
  opts: {
    isWifi: boolean;
    forceMediaUpload: boolean;
    onProgress?: (msg: string) => void;
  },
): Promise<CloudSyncResult> {
  if (!isFirebaseConfigured || !firebaseDb) {
    return {
      ok: false,
      syncedProjects: 0,
      uploadedMediaFiles: 0,
      skippedMediaForCellular: false,
      lastSyncedAt: loadLastSyncAt(),
      error: 'Firebase not configured.',
    };
  }

  const allowMediaUpload = Boolean(firebaseStorage && (opts.isWifi || opts.forceMediaUpload));
  const uid = sanitizeCloudId(user.uid);
  let syncedProjects = 0;
  let uploadedMediaFiles = 0;

  try {
    for (let i = 0; i < Math.min(projects.length, 100); i++) {
      const summary = projects[i];
      const pid = sanitizeCloudId(summary.id);
      const path = `users/${uid}/projects/${pid}`;
      const docRef = doc(firebaseDb, 'users', uid, 'projects', pid);

      opts.onProgress?.(`${i + 1}/${projects.length} · ${summary.title}`);

      const thumb = clampThumbnail(summary.thumbnailDataUrl);
      const baseFields: Record<string, unknown> = {
        title: (summary.title || 'Atlas Video').slice(0, 200),
        mode: summary.mode === 'general' ? 'general' : 'quran',
        backgroundId: (summary.backgroundId || 'kaaba').slice(0, 100),
        aspectRatio: (summary.aspectRatio || '9:16').slice(0, 20),
        durationSec: Math.max(0, Math.min(86400, Number(summary.durationSec) || 0)),
        clipCount: Math.max(0, Math.min(5000, Number(summary.clipCount) || 0)),
        sizeBytes: Math.max(0, Number(summary.sizeBytes) || 0),
        projectUpdatedAt: Math.max(0, Number(summary.updatedAt) || Date.now()),
      };
      if (thumb) baseFields.thumbnailDataUrl = thumb;

      let mediaSynced = false;
      let snapshotStoragePath: string | undefined;

      // Ensure parent project doc exists BEFORE writing any master-gated media subcollection docs
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        await setDoc(docRef, {
          projectId: pid,
          ownerId: uid,
          ...baseFields,
          mediaSynced: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (allowMediaUpload && firebaseStorage) {
        const rawBackup = await getRawProjectBackupFromDb(summary.id);
        if (rawBackup?.project) {
          const mediaIds = collectIdbMediaIds(rawBackup.project);
          let allMediaOk = true;

          for (const rawMediaId of mediaIds) {
            const safeMediaId = sanitizeCloudId(rawMediaId);
            const mediaBlob = await getRawMediaBlobFromDb(rawMediaId);
            if (!mediaBlob) continue;

            const storagePath = `users/${uid}/projects/${pid}/media/${safeMediaId}`;
            try {
              const storageRef = ref(firebaseStorage, storagePath);
              await uploadBytes(storageRef, mediaBlob.blob, {
                contentType: mediaBlob.mimeType || 'application/octet-stream',
              });

              const mediaDocRef = doc(
                firebaseDb,
                'users',
                uid,
                'projects',
                pid,
                'media',
                safeMediaId,
              );
              const mediaSnap = await getDoc(mediaDocRef);
              if (mediaSnap.exists()) {
                await updateDoc(mediaDocRef, {
                  storagePath,
                  mimeType: (mediaBlob.mimeType || 'application/octet-stream').slice(0, 120),
                  sizeBytes: Math.max(0, mediaBlob.sizeBytes || 0),
                  updatedAt: serverTimestamp(),
                });
              } else {
                await setDoc(mediaDocRef, {
                  mediaId: safeMediaId,
                  projectId: pid,
                  ownerId: uid,
                  storagePath,
                  mimeType: (mediaBlob.mimeType || 'application/octet-stream').slice(0, 120),
                  sizeBytes: Math.max(0, mediaBlob.sizeBytes || 0),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              uploadedMediaFiles += 1;
            } catch (uploadErr) {
              allMediaOk = false;
              console.warn('Media upload failed for', rawMediaId, uploadErr);
            }
          }

          // Save complete lossless project JSON snapshot in Firebase Storage
          try {
            const snapshotPath = `users/${uid}/projects/${pid}/project.json`;
            const jsonBytes = new TextEncoder().encode(
              JSON.stringify({
                version: 1,
                project: rawBackup.project,
                summary: rawBackup.summary,
                mediaMap: mediaIds.map((rawId) => ({
                  rawId,
                  safeId: sanitizeCloudId(rawId),
                  storagePath: `users/${uid}/projects/${pid}/media/${sanitizeCloudId(rawId)}`,
                })),
              }),
            );
            await uploadBytes(ref(firebaseStorage, snapshotPath), jsonBytes, {
              contentType: 'application/json',
            });
            snapshotStoragePath = snapshotPath;
            mediaSynced = allMediaOk;
          } catch (snapErr) {
            console.warn('Snapshot upload failed for', pid, snapErr);
          }
        }
      }

      try {
        const updatePayload: Record<string, unknown> = {
          ...baseFields,
          mediaSynced: allowMediaUpload
            ? mediaSynced
            : Boolean(existingSnap.data()?.mediaSynced),
          updatedAt: serverTimestamp(),
        };
        if (snapshotStoragePath) {
          updatePayload.snapshotStoragePath = snapshotStoragePath;
        }
        await updateDoc(docRef, updatePayload);
        syncedProjects += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }

    const now = Date.now();
    saveLastSyncAt(now);
    await upsertUserProfile(user, true).catch(() => {});

    return {
      ok: true,
      syncedProjects,
      uploadedMediaFiles,
      skippedMediaForCellular: !allowMediaUpload,
      lastSyncedAt: now,
    };
  } catch (err) {
    return {
      ok: false,
      syncedProjects,
      uploadedMediaFiles,
      skippedMediaForCellular: !allowMediaUpload,
      lastSyncedAt: loadLastSyncAt(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Restores backed-up projects & media files from Firebase into local IndexedDB.
 */
export async function restoreAllProjectsFromCloud(
  user: CloudUser,
  onProgress?: (msg: string) => void,
): Promise<CloudRestoreResult> {
  if (!isFirebaseConfigured || !firebaseDb) {
    return {
      ok: false,
      restoredProjects: 0,
      restoredMediaFiles: 0,
      error: 'Firebase not configured.',
    };
  }

  const uid = sanitizeCloudId(user.uid);
  const path = `users/${uid}/projects`;
  let restoredProjects = 0;
  let restoredMediaFiles = 0;

  try {
    const q = query(
      collection(firebaseDb, 'users', uid, 'projects'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const snap = await getDocs(q);

    for (let i = 0; i < snap.docs.length; i++) {
      const d = snap.docs[i].data();
      const title = String(d.title || 'Atlas Video');
      onProgress?.(`${i + 1}/${snap.docs.length} · ${title}`);

      const snapshotPath =
        typeof d.snapshotStoragePath === 'string' && d.snapshotStoragePath
          ? d.snapshotStoragePath
          : null;

      if (snapshotPath && firebaseStorage) {
        try {
          const bytes = await getBytes(ref(firebaseStorage, snapshotPath));
          const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
            project?: VideoProject;
            summary?: SavedProjectSummary;
            mediaMap?: Array<{rawId: string; safeId: string; storagePath: string}>;
          };

          if (parsed?.project && parsed?.summary) {
            for (const m of parsed.mediaMap || []) {
              try {
                const fileBytes = await getBytes(ref(firebaseStorage, m.storagePath));
                const blob = new Blob([fileBytes]);
                await saveRawMediaBlobToDb(
                  m.rawId,
                  parsed.project.id,
                  blob,
                  blob.type || 'application/octet-stream',
                );
                restoredMediaFiles += 1;
              } catch {
                // Skip individual missing file and continue restoring project
              }
            }
            const saveRes = await importCloudProjectEntryToDb(
              parsed.project,
              parsed.summary,
            );
            if (saveRes.ok) restoredProjects += 1;
            continue;
          }
        } catch {
          // Fall through to metadata-only restore below
        }
      }

      // Metadata-only fallback restore (e.g., synced on cellular before WiFi upload)
      const fallbackId = String(d.projectId || snap.docs[i].id);
      const fallbackProject: VideoProject = {
        id: fallbackId,
        mode: d.mode === 'general' ? 'general' : 'quran',
        title,
        surahNumber: 1,
        startAyah: 1,
        endAyah: 3,
        reciterId: 'mishary-rashid',
        backgroundId: (d.backgroundId || 'kaaba') as VideoProject['backgroundId'],
        canvasBgMode: 'photo',
        canvasBgColor: '#0A0A0A',
        aspectRatio: (d.aspectRatio || '9:16') as VideoProject['aspectRatio'],
        filterId: 'natural',
        effectId: 'none',
        adjustments: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          warmth: 0,
          shadows: 30,
          sharpness: 0,
        },
        transform: {
          cropZoom: 1,
          cropX: 0,
          cropY: 0,
          rotation: 0,
          flipH: false,
          flipV: false,
        },
        customTexts: [],
        pip: null,
        logo: {
          dataUrl: null,
          opacity: 0.9,
          size: 64,
          position: 'top-left',
        },
        trimStartSec: 0,
        trimEndSec: Number(d.durationSec) || 15,
        reversed: false,
        audioVolume: 0.95,
        playbackSpeed: 1,
        segments: [],
        clips: [],
        stickers: [],
        updatedAt: Number(d.projectUpdatedAt) || Date.now(),
        textStyle: {
          arabicFont: 'Amiri',
          arabicSize: 29,
          translationSize: 15,
          color: '#C4B5FD',
          outlineColor: '#0A0A0A',
          outlineWidth: 0,
          glow: true,
          showTranslation: true,
          showAyahNumber: true,
          verticalPosition: 50,
          animation: 'fade',
        },
        audioMix: {
          reciterVolume: 0.95,
          musicVolume: 0.35,
          sfxId: 'none',
          sfxVolume: 0.35,
          fadeIn: true,
          fadeOut: true,
        },
      };
      const fallbackSummary: SavedProjectSummary = {
        id: fallbackId,
        title,
        mode: fallbackProject.mode,
        backgroundId: fallbackProject.backgroundId,
        aspectRatio: fallbackProject.aspectRatio,
        durationSec: Number(d.durationSec) || 0,
        clipCount: Number(d.clipCount) || 0,
        sizeBytes: Number(d.sizeBytes) || 0,
        thumbnailDataUrl:
          typeof d.thumbnailDataUrl === 'string' ? d.thumbnailDataUrl : null,
        updatedAt: fallbackProject.updatedAt,
      };
      const res = await importCloudProjectEntryToDb(fallbackProject, fallbackSummary);
      if (res.ok) restoredProjects += 1;
    }

    const now = Date.now();
    saveLastSyncAt(now);
    return {
      ok: true,
      restoredProjects,
      restoredMediaFiles,
    };
  } catch (err) {
    return {
      ok: false,
      restoredProjects,
      restoredMediaFiles,
      error:
        err instanceof Error
          ? err.message
          : (() => {
              try {
                handleFirestoreError(err, OperationType.LIST, path);
              } catch (wrapped) {
                return wrapped instanceof Error ? wrapped.message : String(wrapped);
              }
            })(),
    };
  }
}

async function deleteStoragePrefixRecursive(prefixPath: string): Promise<void> {
  if (!firebaseStorage) return;
  try {
    const folderRef = ref(firebaseStorage, prefixPath);
    const listing = await listAll(folderRef);
    for (const item of listing.items) {
      await deleteObject(item).catch(() => {});
    }
    for (const sub of listing.prefixes) {
      await deleteStoragePrefixRecursive(sub.fullPath);
    }
  } catch {
    // Empty prefix or already deleted
  }
}

/**
 * Deletes ALL cloud data (Firebase Storage files + Firestore media, projects, PRO, profile)
 * for the authenticated user UID.
 */
export async function deleteAllCloudUserData(uid: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!isFirebaseConfigured || !firebaseDb || !uid) {
    return {ok: true};
  }

  const safeUid = sanitizeCloudId(uid);

  try {
    // 1) Delete all uploaded Storage files under users/{uid}/
    await deleteStoragePrefixRecursive(`users/${safeUid}`);

    // 2) Delete all project docs and their master-gated media subcollections
    const projQuery = query(
      collection(firebaseDb, 'users', safeUid, 'projects'),
      where('ownerId', '==', safeUid),
      limit(200),
    );
    const projSnap = await getDocs(projQuery);
    for (const projDoc of projSnap.docs) {
      const pid = projDoc.id;
      const mediaQuery = query(
        collection(firebaseDb, 'users', safeUid, 'projects', pid, 'media'),
        where('ownerId', '==', safeUid),
        limit(200),
      );
      const mediaSnap = await getDocs(mediaQuery).catch(() => null);
      if (mediaSnap) {
        for (const mDoc of mediaSnap.docs) {
          await deleteDoc(mDoc.ref).catch(() => {});
        }
      }
      await deleteDoc(projDoc.ref).catch(() => {});
    }

    // 3) Delete PRO entitlement + profile docs
    await deleteDoc(doc(firebaseDb, 'users', safeUid, 'entitlements', 'pro')).catch(() => {});
    await deleteDoc(doc(firebaseDb, 'users', safeUid, 'profile', 'info')).catch(() => {});

    // 4) Clear local last sync timestamp
    try {
      localStorage.removeItem(LAST_SYNC_KEY);
    } catch {
      // ignore
    }

    return {ok: true};
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
