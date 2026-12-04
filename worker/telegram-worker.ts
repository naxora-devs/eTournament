import { handleTelegramWebhookRequest } from '../src/telegram/webhookHandler';
import { TelegramBotEnv, TelegramWebhookRuntime } from '../src/telegram/types';

export interface CloudflareWorkerEnv extends TelegramBotEnv {
  /** Optional base64 PNG data URI for the eTournament HUB emblem on Cloudflare Workers */
  BRAND_LOGO_DATA_URI?: string;
  /** Optional external SVG-to-PNG microservice URL if not bundling @resvg/resvg-wasm */
  PNG_RENDERER_URL?: string;
  PNG_RENDERER_SECRET?: string;
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

/**
 * Cloudflare Workers entrypoint for `/api/telegram-webhook`.
 *
 * Deploy with: `npx wrangler deploy`
 * Register webhook with Telegram:
 *   https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook?url=https://<your-worker>.workers.dev/api/telegram-webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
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
        brandLogoDataUri: env.BRAND_LOGO_DATA_URI,
      };

      // Optional remote/WASM PNG renderer hook for Cloudflare Workers
      if (env.PNG_RENDERER_URL) {
        runtime.renderSvgToPng = async (svg: string): Promise<Uint8Array> => {
          const res = await fetch(env.PNG_RENDERER_URL!, {
            method: 'POST',
            headers: {
              'Content-Type': 'image/svg+xml',
              ...(env.PNG_RENDERER_SECRET
                ? { Authorization: `Bearer ${env.PNG_RENDERER_SECRET}` }
                : {}),
            },
            body: svg,
          });
          if (!res.ok) {
            throw new Error(`PNG renderer returned ${res.status}`);
          }
          return new Uint8Array(await res.arrayBuffer());
        };
      }

      return handleTelegramWebhookRequest(request, env, runtime);
    }

    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(
        JSON.stringify({
          ok: true,
          service: 'eTournament HUB Telegram Bot Worker',
          webhookPath: '/api/telegram-webhook',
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
