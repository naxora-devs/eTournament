import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { TournamentSettings } from '../types/tournament';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  normalizeTournamentSettings,
} from '../utils/tournamentSettings';
import { sanitizeForFirestore } from './tournamentSync';

export const SETTINGS_COLLECTION = 'tournament_settings';
export const SETTINGS_DOC_ID = 'global';
export const STORAGE_KEY_TOURNAMENT_SETTINGS = 'efootball_tournament_settings_v1';

// Authorized administrator emails matching Firestore security rules
const BOOTSTRAPPED_ADMIN_EMAILS = new Set([
  'mubyzeru@gmail.com',
  'mubarekzeru@gmail.com',
]);

export function isBootstrappedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return BOOTSTRAPPED_ADMIN_EMAILS.has(email.trim().toLowerCase());
}

/**
 * Verifies whether the currently signed-in Firebase user is an authorized cloud administrator
 * (either bootstrapped owner email with verified email, or listed in /admins/{uid}).
 */
export async function checkCurrentUserIsCloudAdmin(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (isBootstrappedAdminEmail(user.email)) return true;

  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export function loadCachedTournamentSettings(): TournamentSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_TOURNAMENT_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      return normalizeTournamentSettings(parsed);
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_TOURNAMENT_SETTINGS;
}

export function cacheTournamentSettingsLocally(settings: TournamentSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY_TOURNAMENT_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

/**
 * Subscribes to live Firestore settings updates across all devices and visitors.
 */
export function subscribeTournamentSettings(
  onData: (settings: TournamentSettings) => void,
  onError?: (err: Error) => void
) {
  const docPath = `${SETTINGS_COLLECTION}/${SETTINGS_DOC_ID}`;
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const normalized = normalizeTournamentSettings(
          snapshot.data() as Partial<TournamentSettings>
        );
        cacheTournamentSettingsLocally(normalized);
        onData(normalized);
      }
    },
    (error) => {
      console.warn(`Firestore settings subscription notice (${docPath}):`, error);
      if (onError) onError(error);
    }
  );
}

/**
 * Fetches settings snapshot once from Firestore.
 */
export async function getTournamentSettingsOnce(): Promise<TournamentSettings | null> {
  const docPath = `${SETTINGS_COLLECTION}/${SETTINGS_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID));
    if (snap.exists()) {
      const normalized = normalizeTournamentSettings(
        snap.data() as Partial<TournamentSettings>
      );
      cacheTournamentSettingsLocally(normalized);
      return normalized;
    }
  } catch (err) {
    console.warn(`Could not fetch ${docPath}:`, err);
  }
  return null;
}

function toRestValue(val: any): Record<string, any> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toRestValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toRestValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function writeSettingsViaRestFallback(cleanPayload: Record<string, any>): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Google Sign-In with an authorized administrator account is required.');
  }
  const { default: firebaseConfig } = await import('../../firebase-applet-config.json');
  const idToken = await user.getIdToken(true);
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${encodeURIComponent(
    databaseId
  )}/documents/${SETTINGS_COLLECTION}/${SETTINGS_DOC_ID}?key=${encodeURIComponent(
    firebaseConfig.apiKey
  )}`;

  const fields: Record<string, any> = {};
  for (const [k, v] of Object.entries(cleanPayload)) {
    if (v !== undefined) fields[k] = toRestValue(v);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ fields }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Missing or insufficient permissions (${res.status}): ${errBody}`);
      }
      throw new Error(`Firestore REST settings write failed (${res.status}): ${errBody || res.statusText}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

export interface SaveSettingsResult {
  ok: boolean;
  savedSettings?: TournamentSettings;
  reason?: 'auth_required' | 'permission_denied' | 'error';
  errorMessage?: string;
}

/**
 * Persists global TournamentSettings strictly to Firebase Firestore.
 * Firestore security rules enforce that ONLY verified authenticated administrators
 * can create/update this document — regular users and visitors are rejected server-side.
 */
export async function saveTournamentSettingsToFirestore(
  draft: TournamentSettings
): Promise<SaveSettingsResult> {
  const user = auth.currentUser;
  if (!user) {
    return {
      ok: false,
      reason: 'auth_required',
      errorMessage:
        'Please sign in with your authorized Administrator Google account (top right) to save global tournament settings.',
    };
  }

  const normalized = normalizeTournamentSettings({
    ...draft,
    updatedAt: new Date().toISOString(),
    updatedByUid: user.uid,
    updatedByEmail: user.email || '',
  });

  const cleanPayload = sanitizeForFirestore(normalized) as Record<string, any>;
  const docPath = `${SETTINGS_COLLECTION}/${SETTINGS_DOC_ID}`;
  const docRef = doc(db, SETTINGS_COLLECTION, SETTINGS_DOC_ID);

  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      setDoc(docRef, cleanPayload),
      new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          reject(new Error('FIRESTORE_SDK_TIMEOUT'));
        }, 10000);
      }),
    ]);

    cacheTournamentSettingsLocally(normalized);
    return { ok: true, savedSettings: normalized };
  } catch (err: any) {
    const msg = String(err?.message || err);
    const code = String(err?.code || '');

    if (
      code.includes('permission') ||
      msg.toLowerCase().includes('permission') ||
      code === 'unauthenticated'
    ) {
      try {
        handleFirestoreError(err, OperationType.WRITE, docPath);
      } catch {
        // Structured error logged for diagnostics
      }
      return {
        ok: false,
        reason: 'permission_denied',
        errorMessage:
          'Permission denied by Firebase Security Rules. Only authorized tournament administrators can modify global settings.',
      };
    }

    if (
      msg === 'FIRESTORE_SDK_TIMEOUT' ||
      code === 'unavailable' ||
      code === 'deadline-exceeded' ||
      msg.toLowerCase().includes('offline') ||
      msg.toLowerCase().includes('network')
    ) {
      try {
        await writeSettingsViaRestFallback(cleanPayload);
        cacheTournamentSettingsLocally(normalized);
        return { ok: true, savedSettings: normalized };
      } catch (restErr: any) {
        const restMsg = String(restErr?.message || restErr);
        if (restMsg.toLowerCase().includes('permission') || restMsg.includes('403')) {
          return {
            ok: false,
            reason: 'permission_denied',
            errorMessage:
              'Permission denied by Firebase Security Rules. Only authorized tournament administrators can modify global settings.',
          };
        }
        return {
          ok: false,
          reason: 'error',
          errorMessage: restMsg,
        };
      }
    }

    return {
      ok: false,
      reason: 'error',
      errorMessage: msg || 'Failed to save settings to Firebase.',
    };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
}
