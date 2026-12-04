export interface TelegramUser {
  id: number;
  is_bot?: boolean;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface TelegramChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
  first_name?: string;
  last_name?: string;
}

export interface TelegramPhotoSize {
  file_id: string;
  file_unique_id: string;
  width: number;
  height: number;
  file_size?: number;
}

export interface TelegramDocument {
  file_id: string;
  file_unique_id: string;
  file_name?: string;
  mime_type?: string;
  file_size?: number;
}

export interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  caption?: string;
  photo?: TelegramPhotoSize[];
  document?: TelegramDocument;
  reply_to_message?: TelegramMessage;
}

export interface TelegramCallbackQuery {
  id: string;
  from: TelegramUser;
  message?: TelegramMessage;
  data?: string;
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface TelegramBotEnv {
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  TELEGRAM_GROUP_ID?: string;
  ADMIN_TELEGRAM_IDS?: string;
  GEMINI_API_KEY?: string;
  GEMINI_VISION_MODEL?: string;
  GEMINI_ASK_MODEL?: string;
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_DATABASE_ID?: string;
  FIREBASE_API_KEY?: string;
  /** Bot Firebase Authentication email (e.g. bot@etournament.com) for Identity Toolkit signInWithPassword */
  FIREBASE_BOT_EMAIL?: string;
  /** Bot Firebase Authentication password for Identity Toolkit signInWithPassword */
  FIREBASE_BOT_PASSWORD?: string;
  /** Public site URL for links/buttons (defaults to https://naxora-devs.github.io/eTournament/) */
  HUB_URL?: string;
  /** Timezone offset or IANA zone for "today's date" grouping (defaults to Africa/Addis_Ababa) */
  TOURNAMENT_TIMEZONE?: string;
}

export type SvgToPngRenderer = (svg: string) => Promise<Uint8Array>;

export interface TelegramWebhookRuntime {
  renderSvgToPng?: SvgToPngRenderer;
  brandLogoDataUri?: string;
  /** Optional Node.js local storage mirror fallback when running alongside server.ts */
  onLocalTournamentPersist?: (payload: Record<string, unknown>) => void;
  /** Optional background task scheduler (e.g., Cloudflare Workers ctx.waitUntil) */
  waitUntil?: (promise: Promise<unknown>) => void;
}
