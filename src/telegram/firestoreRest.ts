import firebaseConfig from '../../firebase-applet-config.json';
import {
  GroupStageConfig,
  MatchClockConfig,
  MatchResult,
  Player,
  TournamentFormat,
  TournamentSettings,
} from '../types/tournament';
import { DEFAULT_TOURNAMENT_SETTINGS } from '../utils/tournamentSettings';
import { TelegramBotEnv } from './types';

export interface LiveTournamentDocument {
  players: Player[];
  results: MatchResult[];
  adminPasscode?: string;
  tournamentFormat?: TournamentFormat;
  groupStageConfig?: GroupStageConfig;
  clockConfig?: MatchClockConfig;
  isRegistrationEnded?: boolean;
  deletedResultIds?: string[];
  resultsResetAt?: string;
  updatedAt: string;
}

export interface LiveTournamentSnapshot {
  tournament: LiveTournamentDocument;
  settings: TournamentSettings;
}

const ALLOWED_TOURNAMENT_KEYS = new Set([
  'players',
  'results',
  'adminPasscode',
  'tournamentFormat',
  'groupStageConfig',
  'clockConfig',
  'isRegistrationEnded',
  'deletedResultIds',
  'resultsResetAt',
  'updatedAt',
]);

// In-memory cache for Firebase Auth ID token (reused across warm requests in Node.js & Workers)
let cachedBotAuth: {
  idToken: string;
  refreshToken?: string;
  expiresAtMs: number;
  email: string;
} | null = null;

function getFirebaseCoordinates(env: TelegramBotEnv) {
  return {
    projectId: (
      env.FIREBASE_PROJECT_ID ||
      firebaseConfig.projectId ||
      'ambient-flames-t4mm2'
    ).trim(),
    databaseId: (
      env.FIREBASE_DATABASE_ID ||
      firebaseConfig.firestoreDatabaseId ||
      '(default)'
    ).trim(),
    apiKey: (env.FIREBASE_API_KEY || firebaseConfig.apiKey || '').trim(),
  };
}

function buildDocumentUrl(
  env: TelegramBotEnv,
  collection: string,
  documentId: string,
  includeApiKey = true
): string {
  const { projectId, databaseId, apiKey } = getFirebaseCoordinates(env);
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${encodeURIComponent(
    collection
  )}/${encodeURIComponent(documentId)}`;
  return includeApiKey && apiKey ? `${base}?key=${encodeURIComponent(apiKey)}` : base;
}

// ============================================================================
// Firestore REST Value Serialization / Deserialization
// ============================================================================

function fromFirestoreValue(val: Record<string, any> | undefined): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const items = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return items.map((item: Record<string, any>) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v as Record<string, any>);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDocument<T>(docJson: Record<string, any>): T | null {
  if (!docJson || !docJson.fields || typeof docJson.fields !== 'object') {
    return null;
  }
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreValue(v as Record<string, any>);
  }
  return out as T;
}

function toFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.filter((v) => v !== undefined).map((v) => toFirestoreValue(v)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

// ============================================================================
// Firebase Identity Toolkit REST Authentication (Starter Tier Compatible)
// ============================================================================

async function signInBotWithPassword(
  apiKey: string,
  email: string,
  password: string
): Promise<{ idToken: string; refreshToken?: string; expiresInSec: number }> {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      returnSecureToken: true,
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    idToken?: string;
    refreshToken?: string;
    expiresIn?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !data?.idToken) {
    const code = data?.error?.message || res.statusText || 'AUTH_FAILED';
    throw new Error(`Firebase bot sign-in failed (${res.status}): ${code}`);
  }

  return {
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresInSec: Number(data.expiresIn) || 3500,
  };
}

async function refreshBotIdToken(
  apiKey: string,
  refreshToken: string
): Promise<{ idToken: string; refreshToken?: string; expiresInSec: number } | null> {
  try {
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      id_token?: string;
      refresh_token?: string;
      expires_in?: string;
    };
    if (!data.id_token) return null;
    return {
      idToken: data.id_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresInSec: Number(data.expires_in) || 3500,
    };
  } catch {
    return null;
  }
}

/**
 * Obtains a Firebase Auth ID token via Identity Toolkit signInWithPassword
 * using FIREBASE_API_KEY, FIREBASE_BOT_EMAIL, and FIREBASE_BOT_PASSWORD.
 */
async function getBotAuthIdToken(
  env: TelegramBotEnv,
  forceRefresh = false
): Promise<string | null> {
  const email = (env.FIREBASE_BOT_EMAIL || '').trim();
  const password = env.FIREBASE_BOT_PASSWORD || '';
  if (!email || !password) {
    return null;
  }

  const { apiKey } = getFirebaseCoordinates(env);
  if (!apiKey) {
    throw new Error('FIREBASE_API_KEY is not configured.');
  }

  // Return cached ID token if valid for the same bot account
  if (
    !forceRefresh &&
    cachedBotAuth &&
    cachedBotAuth.email === email &&
    cachedBotAuth.expiresAtMs > Date.now() + 60_000
  ) {
    return cachedBotAuth.idToken;
  }

  // Try lightweight refresh token first if available and not forcing fresh password sign-in
  if (!forceRefresh && cachedBotAuth?.email === email && cachedBotAuth.refreshToken) {
    const refreshed = await refreshBotIdToken(apiKey, cachedBotAuth.refreshToken);
    if (refreshed) {
      cachedBotAuth = {
        idToken: refreshed.idToken,
        refreshToken: refreshed.refreshToken,
        expiresAtMs: Date.now() + refreshed.expiresInSec * 1000,
        email,
      };
      return refreshed.idToken;
    }
  }

  // Sign in via Identity Toolkit signInWithPassword
  const signedIn = await signInBotWithPassword(apiKey, email, password);
  cachedBotAuth = {
    idToken: signedIn.idToken,
    refreshToken: signedIn.refreshToken,
    expiresAtMs: Date.now() + signedIn.expiresInSec * 1000,
    email,
  };
  return signedIn.idToken;
}

// ============================================================================
// Authenticated Firestore REST Reads & Writes
// ============================================================================

async function fetchDocumentWithBotAuth(
  env: TelegramBotEnv,
  url: string
): Promise<Response> {
  let idToken: string | null = null;
  try {
    idToken = await getBotAuthIdToken(env, false);
  } catch (err: any) {
    // Allow public reads of tournament/live & tournament_settings/global to proceed even if bot sign-in fails
    console.warn('[Firestore REST] Bot auth notice on read:', err?.message || err);
  }

  const buildHeaders = (token: string | null): Record<string, string> => ({
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  let res = await fetch(url, { headers: buildHeaders(idToken) });

  // If cached token was rejected (401), refresh once and retry
  if (res.status === 401 && idToken) {
    try {
      const freshToken = await getBotAuthIdToken(env, true);
      res = await fetch(url, { headers: buildHeaders(freshToken) });
    } catch {
      // Return original response
    }
  }

  return res;
}

export async function fetchLiveTournamentSnapshot(
  env: TelegramBotEnv
): Promise<LiveTournamentSnapshot> {
  const tournamentUrl = buildDocumentUrl(env, 'tournament', 'live', true);
  const settingsUrl = buildDocumentUrl(env, 'tournament_settings', 'global', true);

  const [tournamentRes, settingsRes] = await Promise.all([
    fetchDocumentWithBotAuth(env, tournamentUrl),
    fetchDocumentWithBotAuth(env, settingsUrl).catch(() => null),
  ]);

  if (!tournamentRes.ok) {
    const errText = await tournamentRes.text().catch(() => '');
    throw new Error(
      `Failed to fetch live tournament from Firestore (${tournamentRes.status}): ${errText}`
    );
  }

  const tournamentDoc = parseFirestoreDocument<LiveTournamentDocument>(
    (await tournamentRes.json()) as Record<string, any>
  );
  if (!tournamentDoc || !Array.isArray(tournamentDoc.players)) {
    throw new Error('Firestore tournament/live document is empty or invalid.');
  }

  let settings: TournamentSettings = { ...DEFAULT_TOURNAMENT_SETTINGS };
  if (settingsRes && settingsRes.ok) {
    const parsedSettings = parseFirestoreDocument<Partial<TournamentSettings>>(
      (await settingsRes.json()) as Record<string, any>
    );
    if (parsedSettings) {
      settings = { ...DEFAULT_TOURNAMENT_SETTINGS, ...parsedSettings };
    }
  }

  return {
    tournament: {
      ...tournamentDoc,
      players: Array.isArray(tournamentDoc.players) ? tournamentDoc.players : [],
      results: Array.isArray(tournamentDoc.results) ? tournamentDoc.results : [],
      updatedAt: tournamentDoc.updatedAt || new Date().toISOString(),
    },
    settings,
  };
}

export async function writeLiveTournamentDocument(
  env: TelegramBotEnv,
  updatedDoc: LiveTournamentDocument
): Promise<{ ok: boolean; reason?: string }> {
  let idToken: string | null;
  try {
    idToken = await getBotAuthIdToken(env, false);
  } catch (err: any) {
    return {
      ok: false,
      reason: err?.message || 'Firebase bot authentication failed.',
    };
  }

  if (!idToken) {
    return {
      ok: false,
      reason:
        'Bot Firebase credentials are not configured (set FIREBASE_API_KEY, FIREBASE_BOT_EMAIL, and FIREBASE_BOT_PASSWORD).',
    };
  }

  // Strictly preserve only schema-allowed keys from firestore.rules isValidTournament()
  const fields: Record<string, unknown> = {};
  const payloadWithTimestamp: Record<string, unknown> = {
    ...updatedDoc,
    updatedAt: updatedDoc.updatedAt || new Date().toISOString(),
  };

  for (const [key, value] of Object.entries(payloadWithTimestamp)) {
    if (ALLOWED_TOURNAMENT_KEYS.has(key) && value !== undefined) {
      fields[key] = toFirestoreValue(value);
    }
  }

  const patchUrl = buildDocumentUrl(env, 'tournament', 'live', true);
  const bodyJson = JSON.stringify({ fields });

  const executePatch = (token: string) =>
    fetch(patchUrl, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: bodyJson,
    });

  let res = await executePatch(idToken);

  // Retry once with a freshly signed-in ID token if expired (401)
  if (res.status === 401) {
    try {
      const freshToken = await getBotAuthIdToken(env, true);
      if (freshToken) {
        res = await executePatch(freshToken);
      }
    } catch {
      // Keep original 401 response
    }
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return {
      ok: false,
      reason: `Firestore write failed (${res.status}): ${errText.slice(0, 300)}`,
    };
  }

  return { ok: true };
}
