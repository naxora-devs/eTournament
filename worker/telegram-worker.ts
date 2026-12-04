import { handleTelegramWebhookRequest } from '../src/telegram/webhookHandler';
import { TelegramBotEnv, TelegramWebhookRuntime } from '../src/telegram/types';

export interface CloudflareWorkerEnv extends TelegramBotEnv {
  /** Optional external SVG-to-PNG endpoint for match/daily cards (zero Worker CPU overhead) */
  PNG_RENDERER_URL?: string;
  PNG_RENDERER_SECRET?: string;
}

interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

/**
 * Lightweight Cloudflare Workers entrypoint for `/api/telegram-webhook`.
 * Optimized for Cloudflare Workers Free plan (10ms CPU limit) — zero WASM or bundled fonts.
 * League standings cards render via external QuickChart Table API with monospace fallback.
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
      };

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
          standingsCardEngine: 'quickchart-table-api',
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
