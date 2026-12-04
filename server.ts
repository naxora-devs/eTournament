import express from 'express';
import http from 'http';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { handleTelegramWebhookRequest } from './src/telegram/webhookHandler';
import {
  createNodeSvgToPngRenderer,
  loadNodeBrandLogoDataUri,
} from './src/telegram/nodePngRenderer';
import { TelegramBotEnv } from './src/telegram/types';

dotenv.config();

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const isProd = process.env.NODE_ENV === 'production';

// Support JSON payloads up to 25MB for avatars and tournament data
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'tournament.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadTournamentData() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && Array.isArray(parsed.players)) {
        const teamMap: Record<string, string> = {
          BIL: 'Bilal FC',
          AMN: 'Aman United',
          MAMD: 'Madridistas',
          TFK: 'Teshale Kings',
          ISC: 'Isaac Stars',
          MBK: 'Muby All-Stars',
          YONS: 'Yonas Warriors',
        };
        let changed = false;
        parsed.players = parsed.players.map((p: any) => {
          if (teamMap[p.team]) {
            p.team = teamMap[p.team];
            changed = true;
          }
          if (p.subtitle !== undefined) {
            delete p.subtitle;
            changed = true;
          }
          return p;
        });
        if (changed) {
          saveTournamentData(parsed);
        }
      }
      return parsed;
    } catch (e) {
      console.error('Error reading tournament data file:', e);
    }
  }
  return null;
}

function saveTournamentData(data: unknown) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Error saving tournament data:', e);
    return false;
  }
}

const DEFAULT_ADMIN_PASSCODE =
  process.env.ADMIN_PASSCODE || "-]MK3kMJPdLn]!1mX=81lbx";
const TWO_STEP_MASTER_KEY =
  process.env.TWO_STEP_MASTER_KEY ||
  "QurwyG{0P]}cuYX5dB[0f4X{PV59AtXbYhq2]ryL~9Nvm2]I7R";

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getActiveAdminPasscode(existingData: any): string {
  return (
    (typeof existingData?.adminPasscode === 'string' && existingData.adminPasscode) ||
    DEFAULT_ADMIN_PASSCODE
  );
}

function isAuthorizedAdminRequest(req: express.Request, existingData: any): boolean {
  const expected = getActiveAdminPasscode(existingData);
  const headerCode =
    typeof req.headers['x-admin-passcode'] === 'string'
      ? req.headers['x-admin-passcode'].trim()
      : '';
  const bodyCode =
    typeof req.body?.adminPasscode === 'string'
      ? req.body.adminPasscode.trim()
      : '';
  const supplied = headerCode || bodyCode;
  if (!supplied) return false;
  return timingSafeEqualStr(supplied, expected);
}

// GET current tournament data (accessible by anyone visiting)
app.get('/api/tournament', (_req, res) => {
  const data = loadTournamentData();
  res.json({
    success: true,
    data: data || null,
  });
});

// POST change admin password with 2-step verification master key
app.post('/api/admin/change-password', (req, res) => {
  const { twoStepKey, newPasscode } = req.body || {};
  if (
    typeof twoStepKey !== 'string' ||
    !timingSafeEqualStr(twoStepKey.trim(), TWO_STEP_MASTER_KEY)
  ) {
    return res.status(403).json({
      success: false,
      error: 'Invalid 2-step verification master key. Password change rejected.',
    });
  }

  if (typeof newPasscode !== 'string' || newPasscode.trim().length < 3) {
    return res.status(400).json({
      success: false,
      error: 'New passcode cannot be empty.',
    });
  }

  const existingData = loadTournamentData();
  const data = existingData || { players: [], results: [] };
  data.adminPasscode = newPasscode.trim();
  data.updatedAt = new Date().toISOString();
  saveTournamentData(data);

  res.json({
    success: true,
    message: 'Administrator password updated successfully.',
    passcode: data.adminPasscode,
  });
});

// POST update tournament data (players, profile pictures, results, registration & schedule config)
app.post('/api/tournament', (req, res) => {
  const existingData = loadTournamentData();
  if (!isAuthorizedAdminRequest(req, existingData)) {
    return res.status(403).json({
      success: false,
      error: 'Unauthorized: valid administrator credentials required.',
    });
  }

  const {
    players,
    results,
    adminPasscode,
    tournamentFormat,
    groupStageConfig,
    clockConfig,
    isRegistrationEnded,
    updatedAt,
    deletedResultIds: incomingDeletedIds,
    resultsResetAt: incomingResetAt,
  } = req.body;
  if (!Array.isArray(players) || !Array.isArray(results)) {
    return res.status(400).json({ success: false, error: 'Missing players or results' });
  }
  const prevResults: any[] = Array.isArray(existingData?.results)
    ? existingData.results
    : [];
  const nextResultIds = new Set(
    (Array.isArray(results) ? results : []).map((r: any) => r?.id).filter(Boolean)
  );
  const newlyDeletedIds = prevResults
    .map((r: any) => r?.id)
    .filter((id: string) => Boolean(id) && !nextResultIds.has(id));
  const combinedDeletedIds = Array.from(
    new Set([
      ...(Array.isArray(existingData?.deletedResultIds)
        ? existingData.deletedResultIds.filter((id: string) => !nextResultIds.has(id))
        : []),
      ...(Array.isArray(incomingDeletedIds)
        ? incomingDeletedIds.filter((id: string) => !nextResultIds.has(id))
        : []),
      ...newlyDeletedIds,
    ])
  ).slice(-100);

  const payload: Record<string, any> = {
    players,
    results,
    adminPasscode: adminPasscode || existingData?.adminPasscode || DEFAULT_ADMIN_PASSCODE,
    updatedAt: typeof updatedAt === 'string' && updatedAt ? updatedAt : new Date().toISOString(),
  };

  if (combinedDeletedIds.length > 0) {
    payload.deletedResultIds = combinedDeletedIds;
  }
  if (typeof incomingResetAt === 'string' && incomingResetAt) {
    payload.resultsResetAt = incomingResetAt;
  } else if (Array.isArray(results) && results.length === 0 && prevResults.length > 0) {
    payload.resultsResetAt = new Date().toISOString();
  } else if (existingData?.resultsResetAt) {
    payload.resultsResetAt = existingData.resultsResetAt;
  }

  if (tournamentFormat !== undefined) {
    payload.tournamentFormat = tournamentFormat;
  } else if (existingData?.tournamentFormat !== undefined) {
    payload.tournamentFormat = existingData.tournamentFormat;
  }

  if (groupStageConfig !== undefined) {
    payload.groupStageConfig = groupStageConfig;
  } else if (existingData?.groupStageConfig !== undefined) {
    payload.groupStageConfig = existingData.groupStageConfig;
  }

  if (clockConfig !== undefined) {
    payload.clockConfig = clockConfig;
  } else if (existingData?.clockConfig !== undefined) {
    payload.clockConfig = existingData.clockConfig;
  }

  if (typeof isRegistrationEnded === 'boolean') {
    payload.isRegistrationEnded = isRegistrationEnded;
  } else if (typeof existingData?.isRegistrationEnded === 'boolean') {
    payload.isRegistrationEnded = existingData.isRegistrationEnded;
  }

  const saved = saveTournamentData(payload);
  if (!saved) {
    return res.status(500).json({ success: false, error: 'Could not write to storage' });
  }

  res.json({ success: true, data: payload });
});

// Reset tournament data (administrator-only)
app.post('/api/tournament/reset', (req, res) => {
  const existingData = loadTournamentData();
  if (!isAuthorizedAdminRequest(req, existingData)) {
    return res.status(403).json({
      success: false,
      error: 'Unauthorized: valid administrator credentials required.',
    });
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      fs.unlinkSync(DATA_FILE);
    }
    res.json({ success: true, message: 'Tournament data reset successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Could not reset tournament data' });
  }
});

// ============================================================================
// Telegram Bot Webhook Endpoint (/api/telegram-webhook)
// Compatible with both Node.js (Express) and Cloudflare Workers
// ============================================================================
const nodeSvgToPngRenderer = createNodeSvgToPngRenderer();
const nodeBrandLogoDataUri = loadNodeBrandLogoDataUri();

function buildNodeTelegramEnv(): TelegramBotEnv {
  return {
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
    TELEGRAM_GROUP_ID: process.env.TELEGRAM_GROUP_ID,
    ADMIN_TELEGRAM_IDS: process.env.ADMIN_TELEGRAM_IDS,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_VISION_MODEL: process.env.GEMINI_VISION_MODEL,
    GEMINI_ASK_MODEL: process.env.GEMINI_ASK_MODEL,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    FIREBASE_DATABASE_ID: process.env.FIREBASE_DATABASE_ID,
    FIREBASE_API_KEY: process.env.FIREBASE_API_KEY,
    FIREBASE_BOT_EMAIL: process.env.FIREBASE_BOT_EMAIL,
    FIREBASE_BOT_PASSWORD: process.env.FIREBASE_BOT_PASSWORD,
    HUB_URL: process.env.HUB_URL,
    TOURNAMENT_TIMEZONE: process.env.TOURNAMENT_TIMEZONE,
  };
}

app.all('/api/telegram-webhook', async (req, res) => {
  try {
    const protocol = req.protocol || 'https';
    const host = req.get('host') || `localhost:${PORT}`;
    const fullUrl = `${protocol}://${host}${req.originalUrl}`;

    const headers = new Headers();
    for (const [key, val] of Object.entries(req.headers)) {
      if (typeof val === 'string') {
        headers.set(key, val);
      } else if (Array.isArray(val)) {
        headers.set(key, val.join(', '));
      }
    }

    const webRequest = new Request(fullUrl, {
      method: req.method,
      headers,
      body:
        req.method !== 'GET' && req.method !== 'HEAD'
          ? JSON.stringify(req.body ?? {})
          : undefined,
    });

    const webResponse = await handleTelegramWebhookRequest(
      webRequest,
      buildNodeTelegramEnv(),
      {
        renderSvgToPng: nodeSvgToPngRenderer,
        brandLogoDataUri: nodeBrandLogoDataUri,
        onLocalTournamentPersist: (payload) => {
          saveTournamentData(payload);
        },
      }
    );

    res.status(webResponse.status);
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });
    const textBody = await webResponse.text();
    res.send(textBody);
  } catch (err: any) {
    console.error('[Express /api/telegram-webhook] Error:', err?.message || err);
    res.status(500).json({ ok: false, error: 'Internal webhook error' });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    // Mount Vite middlewares in development
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (disableHmr) {
      // Prevent @vite/client from opening a failing WebSocket or throwing SendBeforeConnectError when HMR is disabled
      app.get(['/@vite/client', '/Tournamentchallenge/@vite/client'], async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) return next();
          const code = transformed.code
            .replace(
              /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
              '/* HMR WebSocket disabled */'
            )
            .replace(
              /else throw new SendBeforeConnectError\("send was called before connect"\);/g,
              'else return;'
            )
            .replace(
              /else throw new SendBeforeConnectError\("invoke was called before connect"\);/g,
              'else return;'
            );
          res.status(200).setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.end(code);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    // Serve static files in production under /eTournament, /Tournamentchallenge, and /
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use('/eTournament', express.static(distPath));
    app.use('/Tournamentchallenge', express.static(distPath));
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
