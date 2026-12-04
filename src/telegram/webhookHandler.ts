import { MatchResult, TournamentFormat } from '../types/tournament';
import { calculateStandings } from '../utils/standings';
import {
  fetchLiveTournamentSnapshot,
  writeLiveTournamentDocument,
} from './firestoreRest';
import {
  analyzeMatchScreenshot,
  answerTournamentQuestion,
} from './geminiService';
import {
  buildSingleMatchResultSvg,
  buildTodaysMatchResultsSvg,
} from './svgCardGenerator';
import {
  formatMonospaceStandingsTable,
  generateQuickChartStandingsPng,
} from './quickChartTable';
import {
  escapeHtml,
  markdownToTelegramHtml,
  TelegramClient,
} from './telegramApi';
import {
  buildLiveContextForAsk,
  buildTodaysResultsGroups,
  buildTournamentFixtures,
  detectActiveMatchday,
  formatTournamentDisplayDate,
  isMatchdayFullyCompleted,
  resolveUnplayedFixture,
} from './tournamentEngine';
import {
  InlineKeyboardMarkup,
  TelegramBotEnv,
  TelegramCallbackQuery,
  TelegramMessage,
  TelegramUpdate,
  TelegramWebhookRuntime,
} from './types';

const DEFAULT_HUB_URL = 'https://naxora-devs.github.io/eTournament/';
const DEFAULT_TIMEZONE = 'Africa/Addis_Ababa';

// Track auto-posted daily summary cards in memory to avoid double-sending the same snapshot
const sentDailyCardSignatures = new Set<string>();

function getHubUrl(env: TelegramBotEnv): string {
  return (env.HUB_URL || DEFAULT_HUB_URL).trim() || DEFAULT_HUB_URL;
}

function getTimeZone(env: TelegramBotEnv): string {
  return (env.TOURNAMENT_TIMEZONE || DEFAULT_TIMEZONE).trim() || DEFAULT_TIMEZONE;
}

function parseAdminIds(env: TelegramBotEnv): Set<string> {
  const raw = env.ADMIN_TELEGRAM_IDS || '';
  return new Set(
    raw
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
  );
}

function isAuthorizedAdmin(userId: number | undefined, env: TelegramBotEnv): boolean {
  if (typeof userId !== 'number') return false;
  const admins = parseAdminIds(env);
  return admins.has(String(userId));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function buildMainMenuKeyboard(hubUrl: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [
      [{ text: '📸 Submit Match Screenshot', callback_data: 'submit_guide' }],
      [
        { text: "📅 Today's Fixtures", callback_data: 'my_fixtures' },
        { text: '🏆 Live Standings', callback_data: 'live_table' },
      ],
      [{ text: '🤖 Ask Tournament AI', callback_data: 'ask_help' }],
      [{ text: '🌐 Open eTournament Hub', url: hubUrl }],
    ],
  };
}

function buildWelcomeText(firstName?: string): string {
  const greeting = firstName ? `Welcome, <b>${escapeHtml(firstName)}</b>!` : 'Welcome to <b>eTournament HUB</b>!';
  return [
    `⚽ <b>${greeting}</b>`,
    '',
    'I am your official <b>Ethiopian eFootball Tournament</b> Match Desk & AI Assistant.',
    '',
    '<b>What you can do here:</b>',
    '• 📸 <b>Submit Match Screenshot</b> — Send your full-time result photo in this DM to record scores automatically.',
    '• 📅 <b>Today\'s Fixtures</b> — Check the active Matchday schedule & played results.',
    '• 🏆 <b>Live Standings</b> — View the table or send <code>/table</code> for a styled PNG standings card.',
    '• 🤖 <b>Ask Tournament AI</b> — Use <code>/ask</code> in English or Amharic (አማርኛ).',
    '',
    'Choose an option below to get started:',
  ].join('\n');
}

function buildOpenLiveTableKeyboard(hubUrl: string): InlineKeyboardMarkup {
  return {
    inline_keyboard: [[{ text: '🏆 Open Live Table', url: hubUrl }]],
  };
}

function extractCommandAndArgs(rawText: string): {
  command: string | null;
  args: string;
} {
  const trimmed = (rawText || '').trim();
  const match = trimmed.match(/^\/([a-zA-Z0-9_]+)(?:@[a-zA-Z0-9_]+)?(?:\s+([\s\S]*))?$/);
  if (!match) return { command: null, args: '' };
  return {
    command: match[1].toLowerCase(),
    args: (match[2] || '').trim(),
  };
}

function formatStandingsTelegramMessage(
  tournamentName: string,
  standings: ReturnType<typeof calculateStandings>
): string {
  if (standings.length === 0) {
    return `🏆 <b>${escapeHtml(tournamentName)} — Live Standings</b>\n\nNo players are registered yet.`;
  }

  const lines = standings.map((p) => {
    const medal =
      p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : `<b>#${p.rank}</b>`;
    const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
    return `${medal} <b>${escapeHtml(p.team)}</b> (<code>@${escapeHtml(p.user)}</code>)\n    P:${p.played} · W:${p.w} D:${p.d} L:${p.l} · GD:${gdStr} · <b>${p.points} PTS</b>`;
  });

  return [
    `🏆 <b>${escapeHtml(tournamentName)} — LIVE STANDINGS</b>`,
    '',
    ...lines,
  ].join('\n');
}

function formatTodaysFixturesTelegramMessage(params: {
  tournamentName: string;
  activeMatchday: number;
  todayFormatted: string;
  fixtures: ReturnType<typeof buildTournamentFixtures>;
  results: MatchResult[];
  players: Map<string, { team: string; user: string }>;
  todaysGroups: ReturnType<typeof buildTodaysResultsGroups>;
}): string {
  const {
    tournamentName,
    activeMatchday,
    todayFormatted,
    fixtures,
    results,
    players,
    todaysGroups,
  } = params;

  const mdFixtures = fixtures.filter((f) => f.matchday === activeMatchday);
  const completed = results.filter((r) => !r.isPostponed);

  const lines: string[] = [
    `📅 <b>${escapeHtml(tournamentName)} — MATCHDAY ${activeMatchday}</b>`,
    `<i>${escapeHtml(todayFormatted)}</i>`,
    '',
  ];

  if (mdFixtures.length === 0) {
    lines.push('No fixtures are scheduled for this Matchday.');
  } else {
    for (const f of mdFixtures) {
      const hTeam = players.get(f.home)?.team || f.home;
      const aTeam = players.get(f.away)?.team || f.away;
      const res = completed.find(
        (r) =>
          Boolean(r.isKnockout) === Boolean(f.isKnockout) &&
          r.matchday === f.matchday &&
          ((r.home_user === f.home && r.away_user === f.away) ||
            (r.home_user === f.away && r.away_user === f.home))
      );

      if (res) {
        const hScore = res.home_user === f.home ? res.home_score : res.away_score;
        const aScore = res.home_user === f.home ? res.away_score : res.home_score;
        lines.push(
          `✅ <b>${escapeHtml(hTeam)}</b> ${hScore} - ${aScore} <b>${escapeHtml(aTeam)}</b> <i>(FT)</i>`
        );
      } else {
        lines.push(`⏳ <b>${escapeHtml(hTeam)}</b> vs <b>${escapeHtml(aTeam)}</b> <i>(Pending)</i>`);
      }
    }

    const restUser = mdFixtures[0]?.rest;
    if (restUser && restUser.toLowerCase() !== 'none') {
      const restTeam = players.get(restUser)?.team || restUser;
      lines.push('', `💤 <b>Resting this MD:</b> ${escapeHtml(restTeam)} (@${escapeHtml(restUser)})`);
    }
  }

  // Highlight any early 2nd-leg results already played today
  const earlyLegs = todaysGroups.flatMap((g) =>
    g.legs
      .filter((l) => l.isEarlySecondLeg && l.leg.result)
      .map((l) => ({ group: g, item: l }))
  );
  if (earlyLegs.length > 0) {
    lines.push('', '⚡ <b>Early 2nd Leg Results Played:</b>');
    for (const { group, item } of earlyLegs) {
      const r = item.leg.result!;
      const hTeam = players.get(r.home_user)?.team || r.home_user;
      const aTeam = players.get(r.away_user)?.team || r.away_user;
      const aggSuffix = group.bothLegsVisible
        ? ` · <b>AGG ${group.aggregateA}-${group.aggregateB}</b>`
        : '';
      lines.push(
        `🔥 <b>${escapeHtml(hTeam)}</b> ${r.home_score} - ${r.away_score} <b>${escapeHtml(aTeam)}</b> <i>(2ND LEG · MD ${r.matchday})</i>${aggSuffix}`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Generates and posts the combined "TODAY'S MATCH RESULTS" PNG summary card to the Telegram group.
 */
async function postTodaysSummaryCardToGroup(params: {
  telegram: TelegramClient;
  env: TelegramBotEnv;
  runtime: TelegramWebhookRuntime;
  targetChatId: string | number;
  overrideMatchday?: number | null;
}): Promise<{ ok: boolean; matchCount: number; matchday: number; error?: string }> {
  const { telegram, env, runtime, targetChatId, overrideMatchday } = params;
  const hubUrl = getHubUrl(env);
  const timeZone = getTimeZone(env);

  const { tournament, settings } = await fetchLiveTournamentSnapshot(env);
  const format: TournamentFormat = tournament.tournamentFormat || 'league_double';
  const fixtures = buildTournamentFixtures(tournament, settings);
  const activeMatchday =
    overrideMatchday && overrideMatchday >= 1
      ? overrideMatchday
      : detectActiveMatchday(fixtures, tournament.results, settings, timeZone);

  const groups = buildTodaysResultsGroups(
    fixtures,
    tournament.results,
    format,
    activeMatchday,
    timeZone
  );
  const matchCount = groups.reduce((acc, g) => acc + g.legs.length, 0);
  const earlyCount = groups.reduce(
    (acc, g) => acc + g.legs.filter((l) => l.isEarlySecondLeg).length,
    0
  );

  const playerMap = new Map(tournament.players.map((p) => [p.user, p]));
  const todayFormattedDate = formatTournamentDisplayDate(new Date(), timeZone);
  const tournamentTitle = settings.tournamentName || 'eTournament HUB';

  const captionLines = [
    `📊 <b>TODAY'S MATCH RESULTS — MATCHDAY ${activeMatchday}</b>`,
    `🗓 ${escapeHtml(todayFormattedDate)}`,
    `⚽ <b>${matchCount}</b> completed ${matchCount === 1 ? 'result' : 'results'}${
      earlyCount > 0
        ? ` (including <b>${earlyCount}</b> early 2nd ${earlyCount === 1 ? 'leg' : 'legs'})`
        : ''
    }`,
  ];

  const svg = await buildTodaysMatchResultsSvg({
    groups,
    playerMap,
    activeMatchday,
    todayFormattedDate,
    tournamentTitle,
    hubUrl,
    brandLogoDataUri: runtime.brandLogoDataUri,
  });

  if (runtime.renderSvgToPng) {
    const pngBytes = await runtime.renderSvgToPng(svg);
    await telegram.sendPhotoBuffer(
      targetChatId,
      pngBytes,
      `etournament-todays-match-results-md${activeMatchday}.png`,
      {
        caption: captionLines.join('\n'),
        parseMode: 'HTML',
        replyMarkup: buildOpenLiveTableKeyboard(hubUrl),
      }
    );
  } else {
    // Graceful text summary fallback if a worker deploys without WASM PNG renderer configured
    const summaryRows = groups.flatMap((g) =>
      g.legs.map((l) => {
        const r = l.leg.result!;
        const hTeam = playerMap.get(r.home_user)?.team || r.home_user;
        const aTeam = playerMap.get(r.away_user)?.team || r.away_user;
        const legBadge = g.isDoubleLegTie
          ? `${l.leg.legNumber === 2 ? '2ND LEG' : '1ST LEG'} · MD ${r.matchday}`
          : `MD ${r.matchday}`;
        return `• [${legBadge}] <b>${escapeHtml(hTeam)}</b> ${r.home_score} - ${r.away_score} <b>${escapeHtml(aTeam)}</b> (FT)`;
      })
    );
    await telegram.sendMessage(
      targetChatId,
      [...captionLines, '', ...summaryRows].join('\n'),
      { replyMarkup: buildOpenLiveTableKeyboard(hubUrl) }
    );
  }

  return { ok: true, matchCount, matchday: activeMatchday };
}

/**
 * Generates and sends the live League Standings PNG card via QuickChart Table API
 * (https://quickchart.io/v1/table) for minimal CPU usage on Cloudflare Workers Free plan.
 * Automatically falls back to a clean monospace standings table if the image API fails.
 */
async function sendStandingsCardToChat(params: {
  telegram: TelegramClient;
  env: TelegramBotEnv;
  runtime: TelegramWebhookRuntime;
  chatId: number | string;
  replyToMessageId?: number;
}): Promise<void> {
  const { telegram, env, chatId, replyToMessageId } = params;
  const hubUrl = getHubUrl(env);
  const timeZone = getTimeZone(env);

  await telegram.sendChatAction(chatId, 'upload_photo');

  const { tournament, settings } = await fetchLiveTournamentSnapshot(env);
  const fixtures = buildTournamentFixtures(tournament, settings);
  const standings = calculateStandings(tournament.players, tournament.results);
  const activeMatchday = detectActiveMatchday(
    fixtures,
    tournament.results,
    settings,
    timeZone
  );
  const todayFormattedDate = formatTournamentDisplayDate(new Date(), timeZone);
  const tournamentTitle = settings.tournamentName || 'eTournament HUB';

  const leader = standings[0];
  const captionLines = [
    `🏆 <b>${escapeHtml(tournamentTitle)} — LIVE LEAGUE STANDINGS</b>`,
    `📅 Matchday ${activeMatchday} · ${escapeHtml(todayFormattedDate)}`,
    leader
      ? `🥇 Leader: <b>${escapeHtml(leader.team)}</b> (@${escapeHtml(leader.user)}) — <b>${leader.points} PTS</b> (GD ${leader.gd >= 0 ? '+' : ''}${leader.gd})`
      : '',
  ].filter(Boolean);

  try {
    const pngBytes = await generateQuickChartStandingsPng({
      standings,
      activeMatchday,
      tournamentTitle,
      tournamentFormat: tournament.tournamentFormat,
      timeZone,
    });
    await telegram.sendPhotoBuffer(
      chatId,
      pngBytes,
      `etournament-league-standings-md${activeMatchday}.png`,
      {
        caption: captionLines.join('\n'),
        parseMode: 'HTML',
        replyMarkup: buildOpenLiveTableKeyboard(hubUrl),
        replyToMessageId,
      }
    );
  } catch (imgErr: any) {
    console.warn(
      '[Telegram Bot] QuickChart standings PNG failed, falling back to monospace table:',
      imgErr?.message || imgErr
    );
    const mono = formatMonospaceStandingsTable({
      tournamentTitle,
      activeMatchday,
      standings,
      tournamentFormat: tournament.tournamentFormat,
    });
    await telegram.sendMessage(chatId, mono.html, {
      parseMode: 'HTML',
      plainTextFallback: mono.plain,
      replyMarkup: buildOpenLiveTableKeyboard(hubUrl),
      replyToMessageId,
    });
  }
}

/**
 * Detects if a `/ask` prompt is requesting the League Standings table card/image.
 */
function isTableCardRequest(question: string): boolean {
  const q = (question || '').trim().toLowerCase();
  if (!q) return false;

  const hasTableKeyword =
    /\b(table|standings|leaderboard|rankings?|league\s+table|live\s+table)\b/.test(q) ||
    /ሰንጠረዥ|የደረጃ\s*ሰንጠረዥ|ደረጃ/.test(q);

  if (!hasTableKeyword) return false;

  // Explicit card / image / photo / graphic / show / send intent
  const hasVisualOrShowIntent =
    /\b(card|image|img|photo|pic|picture|poster|graphic|png|screenshot|show|send|give|get|share|post)\b/.test(
      q
    ) || /ፎቶ|ምስል|ካርድ|አሳይ|ላክ|ስጠኝ/.test(q);

  // Analytical questions like "who is top of the table?" should still be answered by Gemini
  // unless the user explicitly asked for a card/image/photo/graphic.
  const hasExplicitImageWord =
    /\b(card|image|img|photo|pic|picture|poster|graphic|png)\b/.test(q) ||
    /ፎቶ|ምስል|ካርድ/.test(q);
  if (hasExplicitImageWord) return true;

  const isAnalyticalQuestion =
    /\b(who|what|why|how|when|which|where|points|goals|difference|behind|ahead|lead|top|bottom|last|first|1st|2nd|3rd|ማን|ስንት|መቼ|የት|ለምን)\b/.test(
      q
    );
  if (isAnalyticalQuestion) return false;

  // Short direct commands like "/ask table", "/ask live standings", "/ask show table", "/ask ሰንጠረዥ"
  const wordCount = q.split(/\s+/).filter(Boolean).length;
  return hasVisualOrShowIntent || wordCount <= 4;
}

// ============================================================================
// Feature Handlers
// ============================================================================

async function handleCallbackQuery(
  query: TelegramCallbackQuery,
  telegram: TelegramClient,
  env: TelegramBotEnv
): Promise<void> {
  const hubUrl = getHubUrl(env);
  const timeZone = getTimeZone(env);
  const data = (query.data || '').trim();
  const chatId = query.message?.chat.id;
  const messageId = query.message?.message_id;

  await telegram.answerCallbackQuery(query.id).catch(() => {});
  if (!chatId) return;

  if (data === 'submit_guide') {
    const guideText = [
      '📸 <b>Submit Match Result Screenshot</b>',
      '',
      'Send your full-time eFootball match result screenshot right here in this chat (do not post it in the group). Make sure both team names and the final score are clearly visible.',
      '',
      '<b>Checklist for instant auto-recording:</b>',
      '1️⃣ Full-Time (FT) scoreboard clearly visible',
      '2️⃣ Both club/player names uncropped & sharp',
      '3️⃣ Send directly in this private chat',
      '',
      'I will verify the score with AI, update live standings automatically, and publish the official graphic card to the group!',
    ].join('\n');

    const keyboard: InlineKeyboardMarkup = {
      inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel_submit' }]],
    };

    if (messageId) {
      await telegram.editMessageText(chatId, messageId, guideText, { replyMarkup: keyboard }).catch(
        () => telegram.sendMessage(chatId, guideText, { replyMarkup: keyboard })
      );
    } else {
      await telegram.sendMessage(chatId, guideText, { replyMarkup: keyboard });
    }
    return;
  }

  if (data === 'cancel_submit' || data === 'back_home') {
    const welcome = buildWelcomeText(query.from.first_name);
    const keyboard = buildMainMenuKeyboard(hubUrl);
    if (messageId) {
      await telegram.editMessageText(chatId, messageId, welcome, { replyMarkup: keyboard }).catch(
        () => telegram.sendMessage(chatId, welcome, { replyMarkup: keyboard })
      );
    } else {
      await telegram.sendMessage(chatId, welcome, { replyMarkup: keyboard });
    }
    return;
  }

  if (data === 'ask_help') {
    const askText = [
      '🤖 <b>Ask Tournament AI (English & አማርኛ)</b>',
      '',
      'Use <code>/ask</code> followed by any tournament question in the group or right here in DM. I answer using live Firestore data in the exact language you write in!',
      '',
      '<b>English examples:</b>',
      '• <code>/ask who is top of the table?</code>',
      '• <code>/ask what are the remaining matches for Matchday 2?</code>',
      '• <code>/ask head to head between Bilal FC and Aman United</code>',
      '',
      '<b>የአማርኛ ምሳሌዎች (Amharic):</b>',
      '• <code>/ask ቀጣይ ጨዋታዬ ከማን ጋር ነው?</code>',
      '• <code>/ask አሁን በደረጃ ሰንጠረዥ 1ኛ ማን ነው?</code>',
    ].join('\n');

    const keyboard: InlineKeyboardMarkup = {
      inline_keyboard: [[{ text: '⬅️ Back to Menu', callback_data: 'back_home' }]],
    };
    if (messageId) {
      await telegram.editMessageText(chatId, messageId, askText, { replyMarkup: keyboard }).catch(
        () => telegram.sendMessage(chatId, askText, { replyMarkup: keyboard })
      );
    } else {
      await telegram.sendMessage(chatId, askText, { replyMarkup: keyboard });
    }
    return;
  }

  if (data === 'live_table') {
    try {
      const { tournament, settings } = await fetchLiveTournamentSnapshot(env);
      const standings = calculateStandings(tournament.players, tournament.results);
      const text = formatStandingsTelegramMessage(
        settings.tournamentName || 'eTournament HUB',
        standings
      );
      const keyboard: InlineKeyboardMarkup = {
        inline_keyboard: [
          [{ text: '🌐 Open Full Hub Table', url: hubUrl }],
          [{ text: '⬅️ Back to Menu', callback_data: 'back_home' }],
        ],
      };
      if (messageId) {
        await telegram.editMessageText(chatId, messageId, text, { replyMarkup: keyboard }).catch(
          () => telegram.sendMessage(chatId, text, { replyMarkup: keyboard })
        );
      } else {
        await telegram.sendMessage(chatId, text, { replyMarkup: keyboard });
      }
    } catch (err: any) {
      await telegram.sendMessage(
        chatId,
        `⚠️ Could not load live standings right now: ${escapeHtml(err?.message || 'Unknown error')}`
      );
    }
    return;
  }

  if (data === 'my_fixtures') {
    try {
      const { tournament, settings } = await fetchLiveTournamentSnapshot(env);
      const format: TournamentFormat = tournament.tournamentFormat || 'league_double';
      const fixtures = buildTournamentFixtures(tournament, settings);
      const activeMatchday = detectActiveMatchday(
        fixtures,
        tournament.results,
        settings,
        timeZone
      );
      const todaysGroups = buildTodaysResultsGroups(
        fixtures,
        tournament.results,
        format,
        activeMatchday,
        timeZone
      );
      const playerMap = new Map(tournament.players.map((p) => [p.user, p]));
      const text = formatTodaysFixturesTelegramMessage({
        tournamentName: settings.tournamentName || 'eTournament HUB',
        activeMatchday,
        todayFormatted: formatTournamentDisplayDate(new Date(), timeZone),
        fixtures,
        results: tournament.results,
        players: playerMap,
        todaysGroups,
      });
      const keyboard: InlineKeyboardMarkup = {
        inline_keyboard: [
          [{ text: '📸 Submit Match Screenshot', callback_data: 'submit_guide' }],
          [{ text: '⬅️ Back to Menu', callback_data: 'back_home' }],
        ],
      };
      if (messageId) {
        await telegram.editMessageText(chatId, messageId, text, { replyMarkup: keyboard }).catch(
          () => telegram.sendMessage(chatId, text, { replyMarkup: keyboard })
        );
      } else {
        await telegram.sendMessage(chatId, text, { replyMarkup: keyboard });
      }
    } catch (err: any) {
      await telegram.sendMessage(
        chatId,
        `⚠️ Could not load fixtures right now: ${escapeHtml(err?.message || 'Unknown error')}`
      );
    }
  }
}

async function handleDmScreenshotSubmission(
  message: TelegramMessage,
  fileId: string,
  telegram: TelegramClient,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime
): Promise<void> {
  const chatId = message.chat.id;
  const hubUrl = getHubUrl(env);
  const timeZone = getTimeZone(env);

  // 1. Immediate feedback
  await telegram.sendMessage(chatId, '🔍 Analyzing match screenshot...');
  await telegram.sendChatAction(chatId, 'typing');

  try {
    // 2. Fetch live Firestore tournament data + download Telegram photo in parallel
    const [{ tournament, settings }, downloaded] = await Promise.all([
      fetchLiveTournamentSnapshot(env),
      telegram.downloadPhotoAsBase64(fileId),
    ]);

    // 3. Gemini Vision (gemini-2.5-flash) OCR extraction
    const ocr = await analyzeMatchScreenshot(
      env,
      downloaded.base64,
      downloaded.mimeType,
      tournament.players
    );

    if (
      !ocr.isValidResultScreen ||
      !ocr.isFullTime ||
      ocr.confidence === 'low' ||
      ocr.homeScore < 0 ||
      ocr.awayScore < 0 ||
      !ocr.homeTeamOrPlayer ||
      !ocr.awayTeamOrPlayer
    ) {
      const reason =
        ocr.rejectionReason ||
        (!ocr.isFullTime
          ? 'The screenshot does not clearly show a finished Full-Time (FT) result screen.'
          : 'The image appears blurry or missing readable team names and final scores.');

      await telegram.sendMessage(
        chatId,
        [
          '⚠️ <b>Could Not Verify Match Screenshot</b>',
          '',
          `Reason: ${escapeHtml(reason)}`,
          '',
          'Please send a clearer, uncropped <b>Full-Time</b> eFootball match result screenshot where both team names and the final score are clearly visible.',
        ].join('\n'),
        {
          replyMarkup: {
            inline_keyboard: [[{ text: '❌ Cancel', callback_data: 'cancel_submit' }]],
          },
        }
      );
      return;
    }

    // 4. Match extracted teams against unplayed fixtures in Firestore
    const format: TournamentFormat = tournament.tournamentFormat || 'league_double';
    const fixtures = buildTournamentFixtures(tournament, settings);
    const activeMatchday = detectActiveMatchday(
      fixtures,
      tournament.results,
      settings,
      timeZone
    );

    const resolved = resolveUnplayedFixture({
      extractedHome: ocr.homeTeamOrPlayer,
      extractedAway: ocr.awayTeamOrPlayer,
      extractedHomeScore: ocr.homeScore,
      extractedAwayScore: ocr.awayScore,
      players: tournament.players,
      fixtures,
      results: tournament.results,
      tournamentFormat: format,
      activeMatchday,
    });

    if (!resolved.ok) {
      await telegram.sendMessage(
        chatId,
        [
          '⚠️ <b>Match Could Not Be Auto-Recorded</b>',
          '',
          escapeHtml(resolved.message),
          '',
          `<i>Detected from image:</i> ${escapeHtml(ocr.homeTeamOrPlayer)} ${ocr.homeScore} - ${ocr.awayScore} ${escapeHtml(ocr.awayTeamOrPlayer)}`,
        ].join('\n'),
        {
          replyMarkup: {
            inline_keyboard: [
              [{ text: "📅 Check Today's Fixtures", callback_data: 'my_fixtures' }],
              [{ text: '⬅️ Main Menu', callback_data: 'back_home' }],
            ],
          },
        }
      );
      return;
    }

    const match = resolved.match;
    const nowIso = new Date().toISOString();
    const newResult: MatchResult = {
      id: `tg-${match.fixture.matchday}-${match.homePlayer.user}-${match.awayPlayer.user}-${Date.now()}`,
      matchday: match.fixture.matchday,
      home_user: match.homePlayer.user,
      away_user: match.awayPlayer.user,
      home_score: match.homeScore,
      away_score: match.awayScore,
      venue: 'eFootball Online (Telegram Match Desk)',
      submitted_at: nowIso,
      notes: `Verified via Telegram Bot OCR (${message.from?.username ? '@' + message.from.username : message.from?.first_name || 'Player'})`,
      ...(match.fixture.stage ? { stage: match.fixture.stage } : {}),
      ...(match.fixture.group ? { group: match.fixture.group } : {}),
      ...(match.fixture.isKnockout ? { isKnockout: true } : {}),
    };

    const updatedResults = [...tournament.results, newResult];
    const updatedStandings = calculateStandings(tournament.players, updatedResults);

    // Preserve recalculated standings fields on players array too
    const standingsById = new Map(updatedStandings.map((p) => [p.id, p]));
    const updatedPlayers = tournament.players.map((p) => standingsById.get(p.id) || p);

    const updatedDoc = {
      ...tournament,
      players: updatedPlayers,
      results: updatedResults,
      updatedAt: nowIso,
    };

    // 5. Save result to Cloud Firestore
    const writeRes = await writeLiveTournamentDocument(env, updatedDoc);
    if (!writeRes.ok) {
      await telegram.sendMessage(
        chatId,
        [
          '⚠️ <b>Score Detected, But Cloud Save Failed</b>',
          '',
          `Detected: <b>${escapeHtml(match.homePlayer.team)}</b> ${match.homeScore} - ${match.awayScore} <b>${escapeHtml(match.awayPlayer.team)}</b> (MD ${match.fixture.matchday})`,
          '',
          `Error: <code>${escapeHtml(writeRes.reason || 'Firestore write rejected')}</code>`,
          'Please notify a tournament admin to check the bot Firestore write credentials.',
        ].join('\n')
      );
      return;
    }

    // Mirror locally when running on Node.js Express server alongside data/tournament.json
    if (runtime.onLocalTournamentPersist) {
      try {
        runtime.onLocalTournamentPersist(updatedDoc as unknown as Record<string, unknown>);
      } catch {
        // Non-fatal mirror error
      }
    }

    const legTag = match.isDoubleLeg
      ? `${match.legNumber === 2 ? '2ND LEG' : '1ST LEG'} · MD ${match.fixture.matchday}`
      : `MD ${match.fixture.matchday}`;

    const homeStanding = standingsById.get(match.homePlayer.id);
    const awayStanding = standingsById.get(match.awayPlayer.id);

    // 6. Confirm to the player in DM
    await telegram.sendMessage(
      chatId,
      [
        '✅ <b>Match Result Officially Recorded!</b>',
        '',
        `🏟 <b>${escapeHtml(match.homePlayer.team)}</b>  <b>${match.homeScore} - ${match.awayScore}</b>  <b>${escapeHtml(match.awayPlayer.team)}</b>`,
        `📌 <b>${escapeHtml(legTag)}</b> · Status: <b>FT</b>${match.isEarlySecondLeg ? ' · ⚡ <i>Played Early</i>' : ''}`,
        '',
        '<b>Updated Live Table Positions:</b>',
        homeStanding
          ? `• #${homeStanding.rank} <b>${escapeHtml(homeStanding.team)}</b> — ${homeStanding.points} PTS (GD ${homeStanding.gd >= 0 ? '+' : ''}${homeStanding.gd})`
          : '',
        awayStanding
          ? `• #${awayStanding.rank} <b>${escapeHtml(awayStanding.team)}</b> — ${awayStanding.points} PTS (GD ${awayStanding.gd >= 0 ? '+' : ''}${awayStanding.gd})`
          : '',
        '',
        '📣 Publishing the official high-resolution result card to the tournament group now...',
      ]
        .filter(Boolean)
        .join('\n'),
      { replyMarkup: buildOpenLiveTableKeyboard(hubUrl) }
    );

    // 7. Generate & publish the high-res PNG Single-Match Result Card to TELEGRAM_GROUP_ID
    const groupChatId = (env.TELEGRAM_GROUP_ID || '').trim();
    if (groupChatId) {
      const tournamentTitle = settings.tournamentName || 'eTournament HUB';
      const dateLabel = formatTournamentDisplayDate(new Date(), timeZone);
      const singleSvg = await buildSingleMatchResultSvg({
        result: newResult,
        homePlayer: match.homePlayer,
        awayPlayer: match.awayPlayer,
        legNumber: match.legNumber,
        isDoubleLeg: match.isDoubleLeg,
        isEarlySecondLeg: match.isEarlySecondLeg,
        tournamentTitle,
        dateLabel,
        hubUrl,
        brandLogoDataUri: runtime.brandLogoDataUri,
      });

      const groupCaption = [
        `⚽ <b>OFFICIAL FULL-TIME RESULT</b>`,
        `🏟 <b>${escapeHtml(match.homePlayer.team)}</b> ${match.homeScore} - ${match.awayScore} <b>${escapeHtml(match.awayPlayer.team)}</b>`,
        `📌 <code>${escapeHtml(legTag)}</code> · <b>FT</b>${match.isEarlySecondLeg ? ' · ⚡ Played Early' : ''}`,
      ].join('\n');

      if (runtime.renderSvgToPng) {
        const pngBytes = await runtime.renderSvgToPng(singleSvg);
        await telegram.sendPhotoBuffer(
          groupChatId,
          pngBytes,
          `etournament-result-md${match.fixture.matchday}-${match.homePlayer.user}-vs-${match.awayPlayer.user}.png`,
          {
            caption: groupCaption,
            parseMode: 'HTML',
            replyMarkup: buildOpenLiveTableKeyboard(hubUrl),
          }
        );
      } else {
        await telegram.sendMessage(groupChatId, groupCaption, {
          replyMarkup: buildOpenLiveTableKeyboard(hubUrl),
        });
      }

      // 8. Automatic "TODAY'S MATCH RESULTS" Summary Card check!
      // Check if all scheduled matches in today's active matchday window are now completed
      const completionCheck = isMatchdayFullyCompleted(
        activeMatchday,
        fixtures,
        updatedResults
      );
      if (completionCheck.complete) {
        const signature = `${activeMatchday}:${updatedResults.length}`;
        if (!sentDailyCardSignatures.has(signature)) {
          sentDailyCardSignatures.add(signature);
          await postTodaysSummaryCardToGroup({
            telegram,
            env,
            runtime,
            targetChatId: groupChatId,
            overrideMatchday: activeMatchday,
          });
        }
      }
    }
  } catch (err: any) {
    console.error('[Telegram Bot] Screenshot processing error:', err?.message || err);
    await telegram.sendMessage(
      chatId,
      [
        '⚠️ <b>Something went wrong while analyzing your screenshot.</b>',
        '',
        'Please wait a moment and try sending a clear Full-Time screenshot again.',
      ].join('\n')
    );
  }
}

async function handleAskCommand(
  message: TelegramMessage,
  question: string,
  telegram: TelegramClient,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime
): Promise<void> {
  const chatId = message.chat.id;
  const timeZone = getTimeZone(env);

  if (!question) {
    await telegram.sendMessage(
      chatId,
      [
        '🤖 <b>Ask Tournament AI</b>',
        'Please include a question after <code>/ask</code>!',
        '',
        '• English: <code>/ask who is top of the table?</code>',
        '• Standings Card: <code>/table</code> or <code>/ask standings card</code>',
        '• አማርኛ: <code>/ask ቀጣይ ጨዋታዬ ከማን ጋር ነው?</code>',
      ].join('\n'),
      { replyToMessageId: message.message_id }
    );
    return;
  }

  // If the user asked for the standings/table card or image, send the styled PNG table directly
  if (isTableCardRequest(question)) {
    try {
      await sendStandingsCardToChat({
        telegram,
        env,
        runtime,
        chatId,
        replyToMessageId: message.message_id,
      });
    } catch (err: any) {
      console.error('[Telegram Bot] /ask table card error:', err?.message || err);
      await telegram.sendMessage(
        chatId,
        '⚠️ Sorry, I could not generate the live standings card right now. Please try again in a moment.',
        { replyToMessageId: message.message_id }
      );
    }
    return;
  }

  await telegram.sendChatAction(chatId, 'typing');

  try {
    const { tournament, settings } = await fetchLiveTournamentSnapshot(env);
    const liveContext = buildLiveContextForAsk(tournament, settings, timeZone);
    const answer = await answerTournamentQuestion(
      env,
      question,
      {
        firstName: message.from?.first_name,
        username: message.from?.username,
      },
      liveContext
    );

    const formattedHtml = markdownToTelegramHtml(answer);
    await telegram.sendMessage(chatId, formattedHtml, {
      parseMode: 'HTML',
      plainTextFallback: answer,
      replyToMessageId: message.message_id,
    });
  } catch (err: any) {
    console.error('[Telegram Bot] /ask error:', err?.message || err);
    const isAmharic = /[\u1200-\u137F]/.test(question);
    await telegram.sendMessage(
      chatId,
      isAmharic
        ? '⚠️ ይቅርታ፣ አሁን የውድድሩን መረጃ ማምጣት አልተቻለም። እባክዎ ትንሽ ቆይተው እንደገና ይሞክሩ።'
        : '⚠️ Sorry, I could not reach live tournament data right now. Please try again in a moment.',
      { parseMode: 'NONE', replyToMessageId: message.message_id }
    );
  }
}

async function handleTableCommand(
  message: TelegramMessage,
  telegram: TelegramClient,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime
): Promise<void> {
  try {
    await sendStandingsCardToChat({
      telegram,
      env,
      runtime,
      chatId: message.chat.id,
      replyToMessageId: message.message_id,
    });
  } catch (err: any) {
    console.error('[Telegram Bot] /table error:', err?.message || err);
    await telegram.sendMessage(
      message.chat.id,
      `⚠️ Could not generate the live standings card right now: ${escapeHtml(err?.message || 'Unknown error')}`,
      { replyToMessageId: message.message_id }
    );
  }
}

async function handleAnnounceCommand(
  message: TelegramMessage,
  announcementBody: string,
  photoFileId: string | null,
  telegram: TelegramClient,
  env: TelegramBotEnv
): Promise<void> {
  const chatId = message.chat.id;
  const hubUrl = getHubUrl(env);

  if (!isAuthorizedAdmin(message.from?.id, env)) {
    await telegram.sendMessage(
      chatId,
      '⛔ Only authorized tournament administrators can use <code>/announce</code>.'
    );
    return;
  }

  if (message.chat.type !== 'private') {
    await telegram.sendMessage(
      chatId,
      'ℹ️ Please send <code>/announce</code> in a private chat (DM) with the bot so I can broadcast cleanly to the group.'
    );
    return;
  }

  const groupChatId = (env.TELEGRAM_GROUP_ID || '').trim();
  if (!groupChatId) {
    await telegram.sendMessage(
      chatId,
      '⚠️ <code>TELEGRAM_GROUP_ID</code> is not configured on the server.'
    );
    return;
  }

  if (!announcementBody && !photoFileId) {
    await telegram.sendMessage(
      chatId,
      'ℹ️ Usage: <code>/announce Your official message here</code> (or send a photo with caption <code>/announce Your caption</code>).'
    );
    return;
  }

  const formattedAnnouncement = [
    '📣 <b>OFFICIAL TOURNAMENT ANNOUNCEMENT</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    announcementBody ? escapeHtml(announcementBody) : '',
    '━━━━━━━━━━━━━━━━━━━━',
    '⚡ <i>eTournament HUB Administration</i>',
  ]
    .filter(Boolean)
    .join('\n');

  const keyboard = buildOpenLiveTableKeyboard(hubUrl);

  try {
    if (photoFileId) {
      await telegram.sendPhotoByFileId(groupChatId, photoFileId, {
        caption: formattedAnnouncement,
        parseMode: 'HTML',
        replyMarkup: keyboard,
      });
    } else {
      await telegram.sendMessage(groupChatId, formattedAnnouncement, {
        parseMode: 'HTML',
        replyMarkup: keyboard,
      });
    }

    await telegram.sendMessage(
      chatId,
      '✅ Official announcement has been published to the Telegram group!'
    );
  } catch (err: any) {
    await telegram.sendMessage(
      chatId,
      `⚠️ Failed to broadcast announcement: ${escapeHtml(err?.message || 'Unknown error')}`
    );
  }
}

async function handleDailyCardCommand(
  message: TelegramMessage,
  args: string,
  telegram: TelegramClient,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime
): Promise<void> {
  const chatId = message.chat.id;

  if (!isAuthorizedAdmin(message.from?.id, env)) {
    await telegram.sendMessage(
      chatId,
      '⛔ Only authorized tournament administrators can trigger <code>/dailycard</code>.',
      { replyToMessageId: message.message_id }
    );
    return;
  }

  const groupChatId = (env.TELEGRAM_GROUP_ID || '').trim() || chatId;
  const parsedMd = /^\d+$/.test(args) ? parseInt(args, 10) : null;

  await telegram.sendChatAction(chatId, 'upload_photo');
  if (message.chat.type === 'private') {
    await telegram.sendMessage(
      chatId,
      '🎨 Generating high-resolution Today\'s Match Results card...'
    );
  }

  try {
    const res = await postTodaysSummaryCardToGroup({
      telegram,
      env,
      runtime,
      targetChatId: groupChatId,
      overrideMatchday: parsedMd,
    });

    if (message.chat.type === 'private' && String(groupChatId) !== String(chatId)) {
      await telegram.sendMessage(
        chatId,
        `✅ Published <b>TODAY'S MATCH RESULTS (MD ${res.matchday})</b> card to the group (${res.matchCount} ${res.matchCount === 1 ? 'result' : 'results'}).`
      );
    }
  } catch (err: any) {
    await telegram.sendMessage(
      chatId,
      `⚠️ Failed to generate Today's Match Results card: ${escapeHtml(err?.message || 'Unknown error')}`
    );
  }
}

// ============================================================================
// Core Update Processor & Universal Fetch Handler
// ============================================================================

export async function processTelegramUpdate(
  update: TelegramUpdate,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime = {}
): Promise<void> {
  const botToken = (env.TELEGRAM_BOT_TOKEN || '').trim();
  if (!botToken) {
    throw new Error('TELEGRAM_BOT_TOKEN is not configured.');
  }

  const telegram = new TelegramClient(botToken);
  const fallbackChatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
  const fallbackReplyId = update.message?.message_id;

  try {
    if (update.callback_query) {
      await handleCallbackQuery(update.callback_query, telegram, env);
      return;
    }

    const message = update.message;
    if (!message) return;

    const isPrivate = message.chat.type === 'private';
    const textOrCaption = (message.text || message.caption || '').trim();
    const { command, args } = extractCommandAndArgs(textOrCaption);

    // Extract highest-resolution photo or image document file_id if attached
    const largestPhoto =
      Array.isArray(message.photo) && message.photo.length > 0
        ? message.photo[message.photo.length - 1]
        : null;
    const imageDoc =
      !largestPhoto &&
      message.document?.mime_type?.startsWith('image/')
        ? message.document
        : null;
    const attachedImageFileId = largestPhoto?.file_id || imageDoc?.file_id || null;

    // 1. /announce (supports text or photo + caption in DM)
    if (command === 'announce') {
      await handleAnnounceCommand(message, args, attachedImageFileId, telegram, env);
      return;
    }

    // 2. /dailycard (admin manual trigger for Today's Match Results card)
    if (command === 'dailycard') {
      await handleDailyCardCommand(message, args, telegram, env, runtime);
      return;
    }

    // 3. /table (and /standings) -> QuickChart PNG League Standings Card (with monospace fallback)
    if (command === 'table' || command === 'standings') {
      await handleTableCommand(message, telegram, env, runtime);
      return;
    }

    // 4. /ask (English & Amharic bilingual tournament AI in Group & DM, with table card trigger)
    if (command === 'ask') {
      await handleAskCommand(message, args, telegram, env, runtime);
      return;
    }

    // 5. /start (Interactive onboarding in Private Chat DM)
    if (command === 'start' && isPrivate) {
      await telegram.sendMessage(message.chat.id, buildWelcomeText(message.from?.first_name), {
        replyMarkup: buildMainMenuKeyboard(getHubUrl(env)),
      });
      return;
    }

    // 6. Private Chat photo screenshot -> Gemini Vision OCR + Auto-Recording + Result Card
    if (isPrivate && attachedImageFileId) {
      await handleDmScreenshotSubmission(
        message,
        attachedImageFileId,
        telegram,
        env,
        runtime
      );
      return;
    }

    // Helpful nudge if someone sends /start inside the group
    if (command === 'start' && !isPrivate) {
      await telegram.sendMessage(
        message.chat.id,
        '👋 Open a <b>private chat (DM)</b> with me to submit match screenshots or browse interactive menus, or ask any question here with <code>/ask</code>!',
        { replyToMessageId: message.message_id }
      );
    }
  } catch (err: any) {
    console.error('[Telegram Bot] Command handler error:', err?.message || err);
    if (fallbackChatId !== undefined) {
      await telegram
        .sendMessage(
          fallbackChatId,
          '⚠️ Something went wrong while processing your request. Please try again in a moment.',
          {
            parseMode: 'NONE',
            replyToMessageId: fallbackReplyId,
          }
        )
        .catch(() => {});
    }
  }
}

/**
 * Runtime-agnostic Web Standard Request -> Response handler for `/api/telegram-webhook`.
 * Works identically on Cloudflare Workers and Node.js / Express.
 */
export async function handleTelegramWebhookRequest(
  request: Request,
  env: TelegramBotEnv,
  runtime: TelegramWebhookRuntime = {}
): Promise<Response> {
  if (request.method === 'GET') {
    return new Response(
      JSON.stringify({
        ok: true,
        service: 'eTournament HUB Telegram Bot Webhook',
        configured: {
          botToken: Boolean(env.TELEGRAM_BOT_TOKEN),
          geminiApiKey: Boolean(env.GEMINI_API_KEY),
          groupId: Boolean(env.TELEGRAM_GROUP_ID),
          webhookSecret: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
          pngRenderer: Boolean(runtime.renderSvgToPng),
        },
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify Telegram webhook secret header if configured
  const expectedSecret = (env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  if (expectedSecret) {
    const providedSecret = (
      request.headers.get('x-telegram-bot-api-secret-token') || ''
    ).trim();
    if (!providedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
      return new Response(JSON.stringify({ ok: false, error: 'Unauthorized webhook token' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!update || typeof update.update_id !== 'number') {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid Telegram update object' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const work = processTelegramUpdate(update, env, runtime).catch((err) => {
    console.error('[Telegram Webhook] Unhandled update error:', err?.message || err);
  });

  // Return 200 OK quickly to Telegram so Telegram never retries long OCR/PNG jobs
  if (runtime.waitUntil) {
    runtime.waitUntil(work);
  } else {
    void work;
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
