import {getApps, initializeApp, type FirebaseApp} from 'firebase/app';
import {getAuth, type Auth} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import {getStorage, type FirebaseStorage} from 'firebase/storage';
import provisionedConfig from '../../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  appId: string;
  databaseId?: string;
}

function readEnv(key: string): string {
  try {
    const val = (import.meta.env as Record<string, string | undefined>)[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig | null {
  const envApiKey = readEnv('VITE_FIREBASE_API_KEY');
  const envAuthDomain = readEnv('VITE_FIREBASE_AUTH_DOMAIN');
  const envProjectId = readEnv('VITE_FIREBASE_PROJECT_ID');
  const envStorageBucket = readEnv('VITE_FIREBASE_STORAGE_BUCKET');
  const envAppId = readEnv('VITE_FIREBASE_APP_ID');
  const envDatabaseId = readEnv('VITE_FIREBASE_DATABASE_ID');

  const hasCompleteEnv =
    Boolean(envApiKey) &&
    Boolean(envAuthDomain) &&
    Boolean(envProjectId) &&
    Boolean(envAppId);

  if (hasCompleteEnv) {
    return {
      apiKey: envApiKey,
      authDomain: envAuthDomain,
      projectId: envProjectId,
      storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
      appId: envAppId,
      databaseId: envDatabaseId || undefined,
    };
  }

  // Fallback to provisioned AI Studio config if present and valid
  const p = provisionedConfig as Partial<{
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    appId: string;
    firestoreDatabaseId: string;
  }>;

  if (p?.apiKey && p?.authDomain && p?.projectId && p?.appId) {
    return {
      apiKey: p.apiKey,
      authDomain: p.authDomain,
      projectId: p.projectId,
      storageBucket: p.storageBucket || `${p.projectId}.firebasestorage.app`,
      appId: p.appId,
      databaseId: p.firestoreDatabaseId || undefined,
    };
  }

  return null;
}

const resolvedConfig = resolveFirebaseConfig();

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;

if (resolvedConfig) {
  try {
    appInstance =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey: resolvedConfig.apiKey,
            authDomain: resolvedConfig.authDomain,
            projectId: resolvedConfig.projectId,
            storageBucket: resolvedConfig.storageBucket,
            appId: resolvedConfig.appId,
          });
    authInstance = getAuth(appInstance);
    dbInstance = resolvedConfig.databaseId
      ? getFirestore(appInstance, resolvedConfig.databaseId)
      : getFirestore(appInstance);
    storageInstance = getStorage(appInstance);
  } catch (err) {
    console.warn('Firebase initialization skipped (running offline):', err);
    appInstance = null;
    authInstance = null;
    dbInstance = null;
    storageInstance = null;
  }
}

export const isFirebaseConfigured = Boolean(appInstance && authInstance && dbInstance);
export const firebaseProjectId = resolvedConfig?.projectId || null;
export const firebaseApp = appInstance;
export const firebaseAuth = authInstance;
export const firebaseDb = dbInstance;
export const firebaseStorage = storageInstance;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const user = authInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: user?.uid ?? null,
      email: user?.email ?? null,
      emailVerified: user?.emailVerified ?? null,
      isAnonymous: user?.isAnonymous ?? null,
      tenantId: user?.tenantId ?? null,
      providerInfo:
        user?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirebaseConnection(): Promise<void> {
  if (connectionTested || !dbInstance) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase Firestore client is offline; using IndexedDB local mode.');
    }
  }
}
