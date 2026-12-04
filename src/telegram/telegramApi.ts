import { InlineKeyboardMarkup } from './types';

const TELEGRAM_API_BASE = 'https://api.telegram.org';
const MAX_DOWNLOAD_BYTES = 10 * 1024 * 1024; // 10 MB cap for match screenshots

export function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function stripTelegramHtml(html: string): string {
  return String(html ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
}

/**
 * Strictly escapes all &, <, and > characters FIRST, then converts Markdown
 * (**bold**, *italic*, `code`, ```code```, headings, bullets) into Telegram HTML tags.
 */
export function markdownToTelegramHtml(rawText: string): string {
  // 1. Strictly escape all &, <, and > characters before any HTML tags are inserted
  let text = String(rawText ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 2. Preserve fenced code blocks ```...```
  const codePlaceholders: string[] = [];
  text = text.replace(/```(?:[a-zA-Z0-9_-]+)?\n?([\s\S]*?)```/g, (_match, code: string) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<pre><code>${code.trimEnd()}</code></pre>`);
    return `\u0000CODEBLOCK${idx}\u0000`;
  });

  // 3. Preserve inline code `...`
  text = text.replace(/`([^`\n]+)`/g, (_match, code: string) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<code>${code}</code>`);
    return `\u0000CODEBLOCK${idx}\u0000`;
  });

  // 4. Convert Markdown headings (# Title -> <b>Title</b>)
  text = text.replace(/^[ \t]*#{1,6}[ \t]+(.+)$/gm, '<b>$1</b>');

  // 5. Convert leading bullet points (* item / - item -> • item) BEFORE italic parsing
  text = text.replace(/^([ \t]*)[*-][ \t]+/gm, '$1• ');

  // 6. Convert **bold** and __bold__ -> <b>...</b>
  text = text.replace(/\*\*([^\n*](?:[\s\S]*?[^\n*])?)\*\*/g, '<b>$1</b>');
  text = text.replace(
    /(^|[\s(>])__([^\s_](?:[^_\n]*?[^\s_])?)__(?=[\s.,!?:;)<]|$)/gm,
    '$1<b>$2</b>'
  );

  // 7. Convert *italic* -> <i>...</i>
  text = text.replace(
    /(^|[\s(>])\*([^\s*](?:[^*\n]*?[^\s*])?)\*(?=[\s.,!?:;)<]|$)/gm,
    '$1<i>$2</i>'
  );

  // 8. Restore code blocks and inline code
  text = text.replace(/\u0000CODEBLOCK(\d+)\u0000/g, (_m, i) => codePlaceholders[Number(i)] || '');

  return text;
}

function redactToken(message: string, botToken: string): string {
  if (!botToken) return message;
  return message.split(botToken).join('[REDACTED_TOKEN]');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export class TelegramClient {
  private readonly token: string;

  constructor(botToken: string) {
    if (!botToken || !botToken.trim()) {
      throw new Error('TELEGRAM_BOT_TOKEN is not configured.');
    }
    this.token = botToken.trim();
  }

  private async callJson<T = unknown>(
    method: string,
    payload: Record<string, unknown>
  ): Promise<T> {
    const res = await fetch(`${TELEGRAM_API_BASE}/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: T;
      description?: string;
      error_code?: number;
    } | null;

    if (!res.ok || !json?.ok) {
      const desc = json?.description || res.statusText || 'Telegram API error';
      throw new Error(
        redactToken(`Telegram ${method} failed (${res.status}): ${desc}`, this.token)
      );
    }
    return json.result as T;
  }

  async sendMessage(
    chatId: number | string,
    text: string,
    options?: {
      parseMode?: 'HTML' | 'Markdown' | 'NONE';
      plainTextFallback?: string;
      replyMarkup?: InlineKeyboardMarkup;
      replyToMessageId?: number;
      disableWebPagePreview?: boolean;
    }
  ): Promise<{ message_id: number }> {
    const mode = options?.parseMode ?? 'HTML';
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      text: text.slice(0, 4096),
      disable_web_page_preview: options?.disableWebPagePreview ?? true,
    };
    if (mode !== 'NONE') {
      payload.parse_mode = mode;
    }
    if (options?.replyMarkup) {
      payload.reply_markup = options.replyMarkup;
    }
    if (options?.replyToMessageId) {
      payload.reply_to_message_id = options.replyToMessageId;
    }

    try {
      return await this.callJson<{ message_id: number }>('sendMessage', payload);
    } catch (err) {
      // If formatted sendMessage fails (e.g. HTTP 400 entity parse error), automatically retry as plain text without parse_mode
      if (mode !== 'NONE') {
        const plainPayload: Record<string, unknown> = {
          chat_id: chatId,
          text: (options?.plainTextFallback ?? stripTelegramHtml(text)).slice(0, 4096),
          disable_web_page_preview: options?.disableWebPagePreview ?? true,
        };
        if (options?.replyMarkup) {
          plainPayload.reply_markup = options.replyMarkup;
        }
        if (options?.replyToMessageId) {
          plainPayload.reply_to_message_id = options.replyToMessageId;
        }
        return this.callJson<{ message_id: number }>('sendMessage', plainPayload);
      }
      throw err;
    }
  }

  async editMessageText(
    chatId: number | string,
    messageId: number,
    text: string,
    options?: {
      parseMode?: 'HTML' | 'Markdown' | 'NONE';
      plainTextFallback?: string;
      replyMarkup?: InlineKeyboardMarkup;
      disableWebPagePreview?: boolean;
    }
  ): Promise<unknown> {
    const mode = options?.parseMode ?? 'HTML';
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      message_id: messageId,
      text: text.slice(0, 4096),
      disable_web_page_preview: options?.disableWebPagePreview ?? true,
    };
    if (mode !== 'NONE') {
      payload.parse_mode = mode;
    }
    if (options?.replyMarkup) {
      payload.reply_markup = options.replyMarkup;
    }

    try {
      return await this.callJson('editMessageText', payload);
    } catch (err) {
      if (mode !== 'NONE') {
        const plainPayload: Record<string, unknown> = {
          chat_id: chatId,
          message_id: messageId,
          text: (options?.plainTextFallback ?? stripTelegramHtml(text)).slice(0, 4096),
          disable_web_page_preview: options?.disableWebPagePreview ?? true,
        };
        if (options?.replyMarkup) {
          plainPayload.reply_markup = options.replyMarkup;
        }
        return this.callJson('editMessageText', plainPayload);
      }
      throw err;
    }
  }

  async answerCallbackQuery(
    callbackQueryId: string,
    text?: string,
    showAlert = false
  ): Promise<boolean> {
    return this.callJson<boolean>('answerCallbackQuery', {
      callback_query_id: callbackQueryId,
      ...(text ? { text: text.slice(0, 200) } : {}),
      show_alert: showAlert,
    });
  }

  async sendChatAction(
    chatId: number | string,
    action: 'typing' | 'upload_photo'
  ): Promise<boolean> {
    try {
      return await this.callJson<boolean>('sendChatAction', {
        chat_id: chatId,
        action,
      });
    } catch {
      return false;
    }
  }

  /**
   * Sends a PNG buffer directly via multipart/form-data to Telegram `sendPhoto`.
   */
  async sendPhotoBuffer(
    chatId: number | string,
    pngBytes: Uint8Array,
    filename: string,
    options?: {
      caption?: string;
      parseMode?: 'HTML' | 'Markdown';
      replyMarkup?: InlineKeyboardMarkup;
      replyToMessageId?: number;
    }
  ): Promise<{ message_id: number }> {
    const form = new FormData();
    form.append('chat_id', String(chatId));
    const safeBytes = new Uint8Array(pngBytes);
    const blob = new Blob([safeBytes], { type: 'image/png' });
    form.append('photo', blob, filename);

    if (options?.caption) {
      form.append('caption', options.caption.slice(0, 1024));
      form.append('parse_mode', options.parseMode ?? 'HTML');
    }
    if (options?.replyMarkup) {
      form.append('reply_markup', JSON.stringify(options.replyMarkup));
    }
    if (options?.replyToMessageId) {
      form.append('reply_to_message_id', String(options.replyToMessageId));
    }

    const res = await fetch(`${TELEGRAM_API_BASE}/bot${this.token}/sendPhoto`, {
      method: 'POST',
      body: form,
    });

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      result?: { message_id: number };
      description?: string;
    } | null;

    if (!res.ok || !json?.ok) {
      const desc = json?.description || res.statusText || 'Telegram sendPhoto error';
      throw new Error(
        redactToken(`Telegram sendPhoto failed (${res.status}): ${desc}`, this.token)
      );
    }

    return json.result as { message_id: number };
  }

  /**
   * Forwards/sends a photo already hosted on Telegram by its `file_id` (used for /announce with photo).
   */
  async sendPhotoByFileId(
    chatId: number | string,
    fileId: string,
    options?: {
      caption?: string;
      parseMode?: 'HTML' | 'Markdown';
      replyMarkup?: InlineKeyboardMarkup;
    }
  ): Promise<{ message_id: number }> {
    const payload: Record<string, unknown> = {
      chat_id: chatId,
      photo: fileId,
    };
    if (options?.caption) {
      payload.caption = options.caption.slice(0, 1024);
      payload.parse_mode = options.parseMode ?? 'HTML';
    }
    if (options?.replyMarkup) {
      payload.reply_markup = options.replyMarkup;
    }
    return this.callJson<{ message_id: number }>('sendPhoto', payload);
  }

  /**
   * Resolves a Telegram file_id and downloads the image bytes as base64 + inferred MIME type.
   */
  async downloadPhotoAsBase64(fileId: string): Promise<{
    base64: string;
    mimeType: string;
    byteLength: number;
  }> {
    const fileInfo = await this.callJson<{
      file_id: string;
      file_path?: string;
      file_size?: number;
    }>('getFile', { file_id: fileId });

    const filePath = fileInfo.file_path || '';
    if (
      !filePath ||
      filePath.includes('..') ||
      filePath.includes('://') ||
      filePath.includes('?') ||
      filePath.startsWith('/')
    ) {
      throw new Error('Invalid Telegram file path returned by getFile.');
    }
    if (fileInfo.file_size && fileInfo.file_size > MAX_DOWNLOAD_BYTES) {
      throw new Error('Screenshot image exceeds the 10 MB size limit.');
    }

    const downloadUrl = `${TELEGRAM_API_BASE}/file/bot${this.token}/${filePath}`;
    const res = await fetch(downloadUrl);
    if (!res.ok) {
      throw new Error(
        redactToken(`Failed to download Telegram photo (${res.status}).`, this.token)
      );
    }

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_DOWNLOAD_BYTES) {
      throw new Error('Screenshot image exceeds the 10 MB size limit.');
    }

    const lower = filePath.toLowerCase();
    let mimeType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/jpeg';
    if (!mimeType.startsWith('image/')) {
      if (lower.endsWith('.png')) mimeType = 'image/png';
      else if (lower.endsWith('.webp')) mimeType = 'image/webp';
      else mimeType = 'image/jpeg';
    }

    return {
      base64: bytesToBase64(new Uint8Array(buffer)),
      mimeType,
      byteLength: buffer.byteLength,
    };
  }
}
