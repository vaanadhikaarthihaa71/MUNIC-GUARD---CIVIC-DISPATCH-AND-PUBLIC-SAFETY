import { initializeApp, getApps, getApp, cert, ServiceAccount } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

export const EXPECTED_FIREBASE_PROJECT_ID = 'munic-guard-b5f3a';

export function isFirestoreConfigured(): boolean {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim());
}

let cachedDb: Firestore | null = null;

interface RawServiceAccount {
  project_id?: unknown;
  client_email?: unknown;
  private_key?: unknown;
}

function sanitizeErrorMessage(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && (err as any).code !== undefined
      ? `[code=${String((err as any).code)}] `
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err);
  const redacted = rawMessage
    .replace(/-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g, '[REDACTED_KEY]')
    .replace(/[A-Za-z0-9+/=]{120,}/g, '[REDACTED_TOKEN]');
  return `${code}${redacted}`.slice(0, 300);
}

function loadServiceAccountFromEnv(): ServiceAccount & { project_id: string } {
  const rawBase64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64?.trim();
  if (!rawBase64) {
    throw new Error(
      'Environment variable FIREBASE_SERVICE_ACCOUNT_BASE64 is missing or empty.'
    );
  }

  let decodedJson: string;
  try {
    decodedJson = Buffer.from(rawBase64, 'base64').toString('utf8');
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 could not be decoded as valid base64.');
  }

  let parsed: RawServiceAccount;
  try {
    const candidate = JSON.parse(decodedJson);
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw new Error('Decoded credential is not a JSON object.');
    }
    parsed = candidate as RawServiceAccount;
  } catch {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_BASE64 does not decode to valid service account JSON.'
    );
  }

  const projectId = typeof parsed.project_id === 'string' ? parsed.project_id.trim() : '';
  const clientEmail = typeof parsed.client_email === 'string' ? parsed.client_email.trim() : '';
  const privateKeyRaw = typeof parsed.private_key === 'string' ? parsed.private_key : '';

  if (!projectId || !clientEmail || !privateKeyRaw) {
    throw new Error(
      'Decoded service account JSON is missing one or more required fields (project_id, client_email, private_key).'
    );
  }

  if (projectId !== EXPECTED_FIREBASE_PROJECT_ID) {
    throw new Error(
      `Service account project_id "${projectId}" does not match expected project "${EXPECTED_FIREBASE_PROJECT_ID}".`
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
    project_id: projectId
  };
}

export function getFirestoreDb(): Firestore {
  if (cachedDb) {
    return cachedDb;
  }

  const serviceAccount = loadServiceAccountFromEnv();
  const app = getApps().length > 0
    ? getApp()
    : initializeApp({
        credential: cert(serviceAccount),
        projectId: EXPECTED_FIREBASE_PROJECT_ID
      });

  const db = getFirestore(app);
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Settings may already be locked if Firestore was initialized previously.
  }

  cachedDb = db;
  return db;
}

/**
 * Read-only startup check verifying Firebase Admin initialization and live
 * Firestore connectivity for project munic-guard-b5f3a without writing any data.
 */
export async function verifyFirestoreConnectivity(): Promise<boolean> {
  try {
    const db = getFirestoreDb();
    const snapshot = await db.collection('complaints').limit(1).get();
    console.log(
      `[Firebase] Firestore connectivity verified for project "${EXPECTED_FIREBASE_PROJECT_ID}" (read-only check on "complaints" succeeded; docs returned: ${snapshot.size}).`
    );
    return true;
  } catch (err) {
    console.error(
      `[Firebase] Firestore connectivity check failed for project "${EXPECTED_FIREBASE_PROJECT_ID}": ${sanitizeErrorMessage(err)}`
    );
    return false;
  }
}
