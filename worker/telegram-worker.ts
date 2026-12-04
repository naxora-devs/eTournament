import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import efootballFontData from '../public/fonts/eFootballSans-Regular.ttf';
import brandLogoPngData from '../public/pwa-192x192.png';
import { createWasmSvgToPngRenderer } from '../src/telegram/wasmPngRenderer';
import { handleTelegramWebhookRequest } from '../src/telegram/webhookHandler';
import { TelegramBotEnv, TelegramWebhookRuntime } from '../src/telegram/types';

export interface CloudflareWorkerEnv extends TelegramBotEnv {
  /** Optional base64 PNG data URI override for the eTournament HUB emblem */
  BRAND_LOGO_DATA_URI?: string;
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// Pre-initialize static font buffer, bundled logo data URI, and native WASM PNG renderer once per Worker isolate
const bundledFontBytes = new Uint8Array(efootballFontData);
const bundledBrandLogoDataUri = `data:image/png;base64,${arrayBufferToBase64(brandLogoPngData)}`;
const workerSvgToPngRenderer = createWasmSvgToPngRenderer({
  wasmModule: resvgWasm,
  fontBuffers: [bundledFontBytes],
  defaultFontFamily: 'eFootball Sans',
});

/**
 * Cloudflare Workers entrypoint for `/api/telegram-webhook` with native @resvg/resvg-wasm PNG card rendering.
 *
 * Deploy via Cloudflare Workers Git integration (`wrangler.toml`) or `npx wrangler deploy`.
 */
export default {
  async fetch(
    request: Request,
    env: CloudflareWorkerEnv,
    ctx: ExecutionContextLike
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/telegram-webhook' || url.pathname === '/telegram-webhook') {
      const runtime: TelegramWebhookRuntime = {
        waitUntil: (p) => ctx.waitUntil(p),
        renderSvgToPng: workerSvgToPngRenderer,
        brandLogoDataUri: env.BRAND_LOGO_DATA_URI || bundledBrandLogoDataUri,
      };

      return handleTelegramWebhookRequest(request, env, runtime);
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'eTournament HUB Telegram Bot Worker',
          webhookPath: '/api/telegram-webhook',
          nativePngRenderer: 'resvg-wasm',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ ok: false, error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  },
};
