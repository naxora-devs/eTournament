import { MatchResult, Player } from '../types/tournament';
import { TodaysCardMatchupGroup } from './tournamentEngine';

export interface SingleMatchCardInput {
  result: MatchResult;
  homePlayer?: Player;
  awayPlayer?: Player;
  legNumber?: 1 | 2;
  isDoubleLeg?: boolean;
  isEarlySecondLeg?: boolean;
  tournamentTitle?: string;
  dateLabel?: string;
  hubUrl?: string;
  brandLogoDataUri?: string;
}

export interface TodaysResultsCardInput {
  groups: TodaysCardMatchupGroup[];
  playerMap: Map<string, Player>;
  activeMatchday: number;
  todayFormattedDate: string;
  tournamentTitle?: string;
  hubUrl?: string;
  brandLogoDataUri?: string;
}

function escapeXml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateText(text: string, maxChars: number): string {
  const clean = String(text ?? '').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 1))}…`;
}

function getInitials(name: string): string {
  const parts = String(name || 'FC')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const CREST_PALETTES: ReadonlyArray<[string, string]> = [
  ['#1d4ed8', '#3ce7ff'],
  ['#7e22ce', '#38bdf8'],
  ['#0f766e', '#eaff28'],
  ['#b91c1c', '#fbbf24'],
  ['#4338ca', '#22d3ee'],
  ['#0369a1', '#a3e635'],
  ['#6d28d9', '#f472b6'],
];

function getPaletteForName(name: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return CREST_PALETTES[Math.abs(hash) % CREST_PALETTES.length];
}

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '169.254.169.254' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^127\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

/**
 * Safely prepares an avatar image URI for SVG embedding (allows safe base64 PNG/JPEG data URIs
 * or fetches safe public HTTPS avatars up to 512KB). Falls back to null so a clean crest renders.
 */
export async function resolveSafeAvatarDataUri(
  avatarUrl: string | undefined
): Promise<string | null> {
  if (!avatarUrl || typeof avatarUrl !== 'string') return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;

  // Allow safe raster data URIs directly (resvg supports png/jpeg; avoid svg data URIs)
  if (/^data:image\/(png|jpeg|jpg);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  // Only fetch safe public HTTPS image URLs
  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) {
        return null;
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const res = await fetch(parsed.toString(), { signal: controller.signal });
        if (!res.ok) return null;
        const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (ct !== 'image/png' && ct !== 'image/jpeg' && ct !== 'image/jpg') {
          return null;
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength === 0 || buf.byteLength > 512 * 1024) return null;
        return `data:${ct};base64,${bytesToBase64(new Uint8Array(buf))}`;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    }
  }

  return null;
}

function renderBrandLogoSvg(
  x: number,
  y: number,
  size: number,
  brandLogoDataUri?: string
): string {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const r = size / 2;
  const clipId = `brand-logo-clip-${x}-${y}`;

  if (brandLogoDataUri) {
    return `
      <defs>
        <clipPath id="${clipId}">
          <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" />
        </clipPath>
      </defs>
      <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" fill="#071360" stroke="#eaff28" stroke-width="2.5" />
      <image href="${brandLogoDataUri}" x="${x + 4}" y="${y + 4}" width="${size - 8}" height="${size - 8}" clip-path="url(#${clipId})" preserveAspectRatio="xMidYMid meet" />
    `;
  }

  // Crisp vector fallback emblem matching eTournament HUB gold/cyan crest
  return `
    <rect x="${x}" y="${y}" width="${size}" height="${size}" rx="14" fill="#071360" stroke="#eaff28" stroke-width="2.5" />
    <circle cx="${cx}" cy="${cy}" r="${r - 9}" fill="none" stroke="#3ce7ff" stroke-width="2" opacity="0.7" />
    <text x="${cx}" y="${cy + 7}" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="${Math.round(
      size * 0.44
    )}" font-weight="900">eT</text>
  `;
}

function renderClubAvatarSvg(params: {
  id: string;
  cx: number;
  cy: number;
  radius: number;
  teamName: string;
  avatarDataUri: string | null;
  borderColor: string;
  borderWidth?: number;
}): string {
  const { id, cx, cy, radius, teamName, avatarDataUri, borderColor, borderWidth = 3.5 } = params;
  const [c1, c2] = getPaletteForName(teamName);
  const initials = escapeXml(getInitials(teamName));

  if (avatarDataUri) {
    return `
      <defs>
        <clipPath id="clip-${id}">
          <circle cx="${cx}" cy="${cy}" r="${radius - 2}" />
        </clipPath>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="#071360" stroke="${borderColor}" stroke-width="${borderWidth}" />
      <image href="${avatarDataUri}" x="${cx - radius + 2}" y="${cy - radius + 2}" width="${(radius - 2) * 2}" height="${(radius - 2) * 2}" clip-path="url(#clip-${id})" preserveAspectRatio="xMidYMid slice" />
    `;
  }

  return `
    <defs>
      <linearGradient id="crest-${id}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="100%" stop-color="${c2}" />
      </linearGradient>
    </defs>
    <circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#crest-${id})" stroke="${borderColor}" stroke-width="${borderWidth}" />
    <circle cx="${cx}" cy="${cy}" r="${radius - 5}" fill="#050842" opacity="0.35" />
    <text x="${cx}" y="${cy + Math.round(radius * 0.34)}" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="${Math.round(
      radius * 0.72
    )}" font-weight="900" letter-spacing="1">${initials}</text>
  `;
}

// ============================================================================
// 1. High-Resolution Single-Match Result Card SVG (1200 x 675)
// ============================================================================

export async function buildSingleMatchResultSvg(
  input: SingleMatchCardInput
): Promise<string> {
  const {
    result,
    homePlayer,
    awayPlayer,
    legNumber,
    isDoubleLeg = false,
    isEarlySecondLeg = false,
    tournamentTitle = 'eTournament HUB',
    dateLabel,
    hubUrl = 'https://naxora-devs.github.io/eTournament/',
    brandLogoDataUri,
  } = input;

  const homeTeam = truncateText(homePlayer?.team || result.home_user, 20);
  const awayTeam = truncateText(awayPlayer?.team || result.away_user, 20);
  const homeUser = truncateText(`@${result.home_user}`, 22);
  const awayUser = truncateText(`@${result.away_user}`, 22);

  const [homeAvatar, awayAvatar] = await Promise.all([
    resolveSafeAvatarDataUri(homePlayer?.avatarUrl),
    resolveSafeAvatarDataUri(awayPlayer?.avatarUrl),
  ]);

  const homeWon =
    result.home_score > result.away_score ||
    (result.home_score === result.away_score && result.penaltyWinner === result.home_user);
  const awayWon =
    result.away_score > result.home_score ||
    (result.home_score === result.away_score && result.penaltyWinner === result.away_user);
  const isDraw = !homeWon && !awayWon;

  const legTag = result.isKnockout
    ? `${(result.stage || 'KNOCKOUT').toUpperCase()} · MD ${result.matchday}`
    : isDoubleLeg && legNumber
    ? `${legNumber === 1 ? '1ST LEG' : '2ND LEG'} · MD ${result.matchday}`
    : `MATCHDAY ${result.matchday}`;

  const legBorder = legNumber === 2 ? '#eaff28' : '#3ce7ff';
  const legFill = legNumber === 2 ? 'rgba(234,255,40,0.14)' : 'rgba(60,231,255,0.14)';
  const legTextColor = legNumber === 2 ? '#eaff28' : '#3ce7ff';

  const statusHeadline = isDraw
    ? 'HONORS EVEN · FULL TIME'
    : `${(homeWon ? homeTeam : awayTeam).toUpperCase()} VICTORY`;

  const displayDate =
    dateLabel ||
    new Date(result.submitted_at || Date.now()).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const cleanHubHost = hubUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#071261" />
      <stop offset="50%" stop-color="#050842" />
      <stop offset="100%" stop-color="#01041c" />
    </linearGradient>
    <radialGradient id="cyanGlow" cx="15%" cy="18%" r="48%">
      <stop offset="0%" stop-color="#3ce7ff" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#3ce7ff" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="goldGlow" cx="85%" cy="84%" r="48%">
      <stop offset="0%" stop-color="#eaff28" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#eaff28" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="scoreBoxGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0a1a78" />
      <stop offset="100%" stop-color="#03072d" />
    </linearGradient>
    <linearGradient id="dividerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3ce7ff" stop-opacity="0" />
      <stop offset="50%" stop-color="#3ce7ff" stop-opacity="0.6" />
      <stop offset="100%" stop-color="#3ce7ff" stop-opacity="0" />
    </linearGradient>
  </defs>

  <!-- Outer Canvas -->
  <rect x="0" y="0" width="1200" height="675" fill="url(#bgGrad)" />
  <rect x="0" y="0" width="1200" height="675" fill="url(#cyanGlow)" />
  <rect x="0" y="0" width="1200" height="675" fill="url(#goldGlow)" />

  <!-- Subtle Broadcast Frame -->
  <rect x="24" y="24" width="1152" height="627" rx="30" fill="none" stroke="#3ce7ff" stroke-opacity="0.38" stroke-width="2.5" />
  <rect x="34" y="34" width="1132" height="607" rx="24" fill="none" stroke="#eaff28" stroke-opacity="0.14" stroke-width="1" />

  <!-- Header Section -->
  ${renderBrandLogoSvg(58, 52, 68, brandLogoDataUri)}

  <circle cx="148" cy="68" r="5" fill="#eaff28" />
  <text x="162" y="73" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800" letter-spacing="2.2">
    OFFICIAL FULL-TIME MATCH RESULT
  </text>
  <text x="144" y="109" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="32" font-weight="900" letter-spacing="0.8">
    ${escapeXml(truncateText(tournamentTitle.toUpperCase(), 32))}
  </text>

  <!-- Right Header Leg & Matchday Pill -->
  <rect x="850" y="54" width="292" height="42" rx="21" fill="${legFill}" stroke="${legBorder}" stroke-width="1.8" />
  <text x="996" y="81" text-anchor="middle" fill="${legTextColor}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="17" font-weight="900" letter-spacing="1.6">
    ${escapeXml(legTag)}
  </text>
  ${
    isEarlySecondLeg
      ? `<rect x="914" y="104" width="164" height="24" rx="12" fill="rgba(234,255,40,0.18)" stroke="#eaff28" stroke-opacity="0.6" stroke-width="1.2" />
         <text x="996" y="120" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="11" font-weight="800" letter-spacing="1.2">PLAYED EARLY</text>`
      : `<text x="1140" y="118" text-anchor="end" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="13" font-weight="700">${escapeXml(
          displayDate
        )}</text>`
  }

  <rect x="58" y="142" width="1084" height="2" fill="url(#dividerGrad)" />

  <!-- Main Broadcast Match Panel -->
  <rect x="58" y="172" width="1084" height="378" rx="28" fill="#03072d" fill-opacity="0.82" stroke="#3ce7ff" stroke-opacity="0.28" stroke-width="2" />

  <!-- Home Side Card -->
  <rect x="86" y="200" width="368" height="322" rx="22" fill="#071360" fill-opacity="${
    homeWon ? '0.78' : '0.45'
  }" stroke="${homeWon ? '#eaff28' : '#3ce7ff'}" stroke-opacity="${
    homeWon ? '0.75' : '0.25'
  }" stroke-width="${homeWon ? '2.5' : '1.5'}" />
  <rect x="218" y="218" width="104" height="24" rx="12" fill="${
    homeWon ? 'rgba(234,255,40,0.18)' : 'rgba(60,231,255,0.12)'
  }" />
  <text x="270" y="234" text-anchor="middle" fill="${
    homeWon ? '#eaff28' : '#3ce7ff'
  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="800" letter-spacing="1.8">
    ${homeWon ? 'WINNER · HOME' : 'HOME'}
  </text>

  ${renderClubAvatarSvg({
    id: 'single-home',
    cx: 270,
    cy: 328,
    radius: 64,
    teamName: homeTeam,
    avatarDataUri: homeAvatar,
    borderColor: homeWon ? '#eaff28' : '#3ce7ff',
    borderWidth: 4,
  })}

  <text x="270" y="438" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="27" font-weight="900">
    ${escapeXml(homeTeam)}
  </text>
  <text x="270" y="468" text-anchor="middle" fill="#8ea4e6" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="16" font-weight="700">
    ${escapeXml(homeUser)}
  </text>

  <!-- Away Side Card -->
  <rect x="746" y="200" width="368" height="322" rx="22" fill="#071360" fill-opacity="${
    awayWon ? '0.78' : '0.45'
  }" stroke="${awayWon ? '#eaff28' : '#3ce7ff'}" stroke-opacity="${
    awayWon ? '0.75' : '0.25'
  }" stroke-width="${awayWon ? '2.5' : '1.5'}" />
  <rect x="878" y="218" width="104" height="24" rx="12" fill="${
    awayWon ? 'rgba(234,255,40,0.18)' : 'rgba(60,231,255,0.12)'
  }" />
  <text x="930" y="234" text-anchor="middle" fill="${
    awayWon ? '#eaff28' : '#3ce7ff'
  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="800" letter-spacing="1.8">
    ${awayWon ? 'WINNER · AWAY' : 'AWAY'}
  </text>

  ${renderClubAvatarSvg({
    id: 'single-away',
    cx: 930,
    cy: 328,
    radius: 64,
    teamName: awayTeam,
    avatarDataUri: awayAvatar,
    borderColor: awayWon ? '#eaff28' : '#3ce7ff',
    borderWidth: 4,
  })}

  <text x="930" y="438" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="27" font-weight="900">
    ${escapeXml(awayTeam)}
  </text>
  <text x="930" y="468" text-anchor="middle" fill="#8ea4e6" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="16" font-weight="700">
    ${escapeXml(awayUser)}
  </text>

  <!-- Center Scoreboard -->
  <rect x="476" y="246" width="248" height="170" rx="24" fill="url(#scoreBoxGrad)" stroke="#eaff28" stroke-opacity="0.7" stroke-width="2.5" />

  <!-- FT Badge -->
  <rect x="556" y="228" width="88" height="32" rx="16" fill="#10b981" stroke="#6ee7b7" stroke-width="1.5" />
  <text x="600" y="250" text-anchor="middle" fill="#022c22" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="16" font-weight="900" letter-spacing="2">
    FT
  </text>

  <text x="540" y="368" text-anchor="middle" fill="${
    homeWon ? '#eaff28' : '#ffffff'
  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="88" font-weight="900">
    ${result.home_score}
  </text>
  <text x="600" y="360" text-anchor="middle" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="56" font-weight="800">
    -
  </text>
  <text x="660" y="368" text-anchor="middle" fill="${
    awayWon ? '#eaff28' : '#ffffff'
  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="88" font-weight="900">
    ${result.away_score}
  </text>

  <!-- Result Banner Below Score -->
  <rect x="472" y="438" width="256" height="44" rx="14" fill="rgba(60,231,255,0.12)" stroke="#3ce7ff" stroke-opacity="0.35" stroke-width="1.2" />
  <text x="600" y="466" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="900" letter-spacing="1.2">
    ${escapeXml(truncateText(statusHeadline, 28))}
  </text>

  <!-- Footer -->
  <text x="58" y="606" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="15" font-weight="800" letter-spacing="1.2">
    eTOURNAMENT HUB · AUTOMATED MATCH DESK
  </text>
  <text x="1142" y="606" text-anchor="end" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="700">
    ${escapeXml(cleanHubHost)}
  </text>
</svg>`;
}

// ============================================================================
// 2. High-Resolution "TODAY'S MATCH RESULTS" Summary Card SVG (1160 x dynamic)
// ============================================================================

export async function buildTodaysMatchResultsSvg(
  input: TodaysResultsCardInput
): Promise<string> {
  const {
    groups,
    playerMap,
    activeMatchday,
    todayFormattedDate,
    tournamentTitle = 'eTournament HUB',
    hubUrl = 'https://naxora-devs.github.io/eTournament/',
    brandLogoDataUri,
  } = input;

  const totalMatches = groups.reduce((acc, g) => acc + g.legs.length, 0);
  const totalGoals = groups.reduce(
    (acc, g) =>
      acc +
      g.legs.reduce(
        (sum, item) =>
          sum + (item.leg.result?.home_score ?? 0) + (item.leg.result?.away_score ?? 0),
        0
      ),
    0
  );
  const pairedTies = groups.filter((g) => g.bothLegsVisible).length;
  const earlySecondLegs = groups.reduce(
    (acc, g) => acc + g.legs.filter((l) => l.isEarlySecondLeg).length,
    0
  );

  // Preload safe avatar data URIs for all players shown on card
  const avatarCache = new Map<string, string | null>();
  const uniqueUsers = new Set<string>();
  for (const g of groups) {
    for (const item of g.legs) {
      if (item.leg.result) {
        uniqueUsers.add(item.leg.result.home_user);
        uniqueUsers.add(item.leg.result.away_user);
      }
    }
  }
  await Promise.all(
    Array.from(uniqueUsers).map(async (user) => {
      const p = playerMap.get(user);
      const uri = await resolveSafeAvatarDataUri(p?.avatarUrl);
      avatarCache.set(user, uri);
    })
  );

  // Dynamic layout metrics
  const CARD_WIDTH = 1160;
  const HEADER_H = 166;
  const KPI_H = 92;
  const BODY_START_Y = HEADER_H + KPI_H + 18;
  const ROW_H = 88;
  const ROW_GAP = 10;
  const GROUP_HEADER_H = 44;
  const GROUP_PAD = 14;
  const GROUP_GAP = 18;
  const FOOTER_H = 84;

  let currentY = BODY_START_Y;
  const groupLayouts = groups.map((group) => {
    const startY = currentY;
    const hasHeader = group.bothLegsVisible || Boolean(group.stageLabel) || Boolean(group.group);
    const headerHeight = hasHeader ? GROUP_HEADER_H : 8;
    const rowsHeight =
      group.legs.length * ROW_H + Math.max(0, group.legs.length - 1) * ROW_GAP;
    const boxHeight = headerHeight + rowsHeight + GROUP_PAD * 2;
    currentY += boxHeight + GROUP_GAP;
    return { group, startY, boxHeight, hasHeader, headerHeight };
  });

  const emptyStateH = groups.length === 0 ? 180 : 0;
  const totalHeight = Math.max(
    540,
    (groups.length === 0 ? BODY_START_Y + emptyStateH : currentY) + FOOTER_H
  );

  const cleanHubHost = hubUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const kpiCards = [
    { label: 'RESULTS SHOWN', value: String(totalMatches), accent: '#3ce7ff' },
    { label: 'GOALS SCORED', value: String(totalGoals), accent: '#eaff28' },
    { label: 'BOTH LEGS PLAYED', value: String(pairedTies), accent: '#a855f7' },
    { label: 'EARLY 2ND LEGS', value: String(earlySecondLegs), accent: '#34d399' },
  ];

  const kpiSvg = kpiCards
    .map((kpi, idx) => {
      const x = 52 + idx * 268;
      return `
        <rect x="${x}" y="176" width="252" height="72" rx="16" fill="#071360" fill-opacity="0.72" stroke="${kpi.accent}" stroke-opacity="0.4" stroke-width="1.5" />
        <text x="${x + 18}" y="203" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="11" font-weight="800" letter-spacing="1.4">${kpi.label}</text>
        <text x="${x + 18}" y="236" fill="${kpi.accent}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="30" font-weight="900">${kpi.value}</text>
      `;
    })
    .join('\n');

  let avatarCounter = 0;
  const groupsSvg =
    groups.length === 0
      ? `
        <rect x="52" y="${BODY_START_Y}" width="1056" height="148" rx="22" fill="#071360" fill-opacity="0.55" stroke="#3ce7ff" stroke-opacity="0.3" stroke-width="1.5" />
        <text x="580" y="${BODY_START_Y + 68}" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="24" font-weight="900">NO COMPLETED RESULTS YET FOR MATCHDAY ${activeMatchday}</text>
        <text x="580" y="${BODY_START_Y + 102}" text-anchor="middle" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="15" font-weight="600">Completed results and early 2nd-leg matches will appear here automatically.</text>
      `
      : groupLayouts
          .map(({ group, startY, boxHeight, hasHeader, headerHeight }) => {
            const borderCol = group.bothLegsVisible ? '#eaff28' : '#3ce7ff';
            const borderOp = group.bothLegsVisible ? '0.62' : '0.32';

            const teamAObj = playerMap.get(group.teamAUser);
            const teamBObj = playerMap.get(group.teamBUser);
            const teamAName = truncateText(teamAObj?.team || group.teamAUser, 18);
            const teamBName = truncateText(teamBObj?.team || group.teamBUser, 18);

            const groupHeaderSvg = hasHeader
              ? `
                <rect x="68" y="${startY + 12}" width="1024" height="34" rx="10" fill="#050842" fill-opacity="0.8" />
                <text x="86" y="${startY + 34}" fill="${
                  group.bothLegsVisible ? '#eaff28' : '#3ce7ff'
                }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="13" font-weight="900" letter-spacing="1.4">
                  ${escapeXml(
                    group.bothLegsVisible
                      ? `BOTH LEGS PLAYED · ${teamAName.toUpperCase()} VS ${teamBName.toUpperCase()}`
                      : group.stageLabel
                      ? group.stageLabel.toUpperCase()
                      : group.group
                      ? `GROUP ${group.group.toUpperCase()}`
                      : 'MATCHUP'
                  )}
                </text>
                ${
                  group.bothLegsVisible
                    ? `
                      <rect x="910" y="${startY + 16}" width="168" height="26" rx="13" fill="rgba(234,255,40,0.18)" stroke="#eaff28" stroke-width="1.4" />
                      <text x="994" y="${startY + 34}" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="900" letter-spacing="1.1">
                        AGG ${group.aggregateA} - ${group.aggregateB}
                      </text>
                    `
                    : ''
                }
              `
              : '';

            const legsSvg = group.legs
              .map((item, legIdx) => {
                const res = item.leg.result;
                if (!res) return '';
                const rowY =
                  startY + GROUP_PAD + headerHeight + legIdx * (ROW_H + ROW_GAP);

                const hPlayer = playerMap.get(res.home_user);
                const aPlayer = playerMap.get(res.away_user);
                const hTeam = truncateText(hPlayer?.team || res.home_user, 19);
                const aTeam = truncateText(aPlayer?.team || res.away_user, 19);
                const hUser = truncateText(`@${res.home_user}`, 20);
                const aUser = truncateText(`@${res.away_user}`, 20);

                const hWon = res.home_score > res.away_score;
                const aWon = res.away_score > res.home_score;

                const isSecond = item.leg.legNumber === 2;
                const legLabel = group.isDoubleLegTie
                  ? `${isSecond ? '2ND LEG' : '1ST LEG'} · MD ${item.leg.fixture.matchday}`
                  : `MD ${item.leg.fixture.matchday}`;
                const badgeStroke = isSecond ? '#eaff28' : '#3ce7ff';
                const badgeFill = isSecond
                  ? 'rgba(234,255,40,0.16)'
                  : 'rgba(60,231,255,0.14)';
                const badgeColor = isSecond ? '#eaff28' : '#3ce7ff';

                const hAvId = `today-av-${++avatarCounter}`;
                const aAvId = `today-av-${++avatarCounter}`;

                return `
                  <rect x="68" y="${rowY}" width="1024" height="${ROW_H}" rx="18" fill="#071360" fill-opacity="0.74" stroke="${badgeStroke}" stroke-opacity="0.28" stroke-width="1.3" />

                  <!-- Leg Tag Column -->
                  <rect x="84" y="${rowY + (item.isEarlySecondLeg ? 15 : 27)}" width="150" height="32" rx="10" fill="${badgeFill}" stroke="${badgeStroke}" stroke-opacity="0.6" stroke-width="1.2" />
                  <text x="159" y="${rowY + (item.isEarlySecondLeg ? 36 : 48)}" text-anchor="middle" fill="${badgeColor}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="13" font-weight="900" letter-spacing="0.9">
                    ${escapeXml(legLabel)}
                  </text>
                  ${
                    item.isEarlySecondLeg
                      ? `<rect x="94" y="${rowY + 53}" width="130" height="20" rx="10" fill="rgba(52,211,153,0.18)" stroke="#34d399" stroke-opacity="0.6" stroke-width="1" />
                         <text x="159" y="${rowY + 67}" text-anchor="middle" fill="#6ee7b7" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="10" font-weight="800" letter-spacing="0.9">PLAYED EARLY</text>`
                      : ''
                  }

                  <!-- Home Player (Right Aligned toward Score) -->
                  <text x="488" y="${rowY + 41}" text-anchor="end" fill="${
                    hWon ? '#eaff28' : '#ffffff'
                  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="21" font-weight="900">
                    ${escapeXml(hTeam)}
                  </text>
                  <text x="488" y="${rowY + 63}" text-anchor="end" fill="#8ea4e6" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="13" font-weight="700">
                    ${escapeXml(hUser)}
                  </text>
                  ${renderClubAvatarSvg({
                    id: hAvId,
                    cx: 526,
                    cy: rowY + 44,
                    radius: 26,
                    teamName: hTeam,
                    avatarDataUri: avatarCache.get(res.home_user) || null,
                    borderColor: hWon ? '#eaff28' : '#3ce7ff',
                    borderWidth: 2.5,
                  })}

                  <!-- Score Box + FT Badge -->
                  <rect x="570" y="${rowY + 14}" width="144" height="60" rx="16" fill="#03072d" stroke="#3ce7ff" stroke-opacity="0.55" stroke-width="1.8" />
                  <text x="642" y="${rowY + 51}" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="32" font-weight="900" letter-spacing="2">
                    ${res.home_score} - ${res.away_score}
                  </text>
                  <rect x="622" y="${rowY + 62}" width="40" height="18" rx="9" fill="#10b981" />
                  <text x="642" y="${rowY + 75}" text-anchor="middle" fill="#022c22" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="10" font-weight="900" letter-spacing="1">
                    FT
                  </text>

                  <!-- Away Player (Left Aligned from Score) -->
                  ${renderClubAvatarSvg({
                    id: aAvId,
                    cx: 758,
                    cy: rowY + 44,
                    radius: 26,
                    teamName: aTeam,
                    avatarDataUri: avatarCache.get(res.away_user) || null,
                    borderColor: aWon ? '#eaff28' : '#3ce7ff',
                    borderWidth: 2.5,
                  })}
                  <text x="796" y="${rowY + 41}" text-anchor="start" fill="${
                    aWon ? '#eaff28' : '#ffffff'
                  }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="21" font-weight="900">
                    ${escapeXml(aTeam)}
                  </text>
                  <text x="796" y="${rowY + 63}" text-anchor="start" fill="#8ea4e6" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="13" font-weight="700">
                    ${escapeXml(aUser)}
                  </text>
                `;
              })
              .join('\n');

            return `
              <rect x="52" y="${startY}" width="1056" height="${boxHeight}" rx="22" fill="#03072d" fill-opacity="0.82" stroke="${borderCol}" stroke-opacity="${borderOp}" stroke-width="2" />
              ${groupHeaderSvg}
              ${legsSvg}
            `;
          })
          .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${totalHeight}" viewBox="0 0 ${CARD_WIDTH} ${totalHeight}">
  <defs>
    <linearGradient id="todayBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#071261" />
      <stop offset="45%" stop-color="#050842" />
      <stop offset="100%" stop-color="#01041c" />
    </linearGradient>
    <radialGradient id="todayCyanGlow" cx="10%" cy="10%" r="45%">
      <stop offset="0%" stop-color="#3ce7ff" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#3ce7ff" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="todayGoldGlow" cx="92%" cy="90%" r="45%">
      <stop offset="0%" stop-color="#eaff28" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#eaff28" stop-opacity="0" />
    </radialGradient>
  </defs>

  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#todayBg)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#todayCyanGlow)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#todayGoldGlow)" />

  <rect x="22" y="22" width="${CARD_WIDTH - 44}" height="${totalHeight - 44}" rx="28" fill="none" stroke="#3ce7ff" stroke-opacity="0.4" stroke-width="2.5" />

  <!-- Header -->
  ${renderBrandLogoSvg(52, 48, 72, brandLogoDataUri)}
  <circle cx="146" cy="64" r="5" fill="#eaff28" />
  <text x="160" y="69" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800" letter-spacing="2">
    ${escapeXml(truncateText(tournamentTitle.toUpperCase(), 34))} · DAILY BULLETIN
  </text>
  <text x="142" y="108" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="38" font-weight="900" letter-spacing="1">
    TODAY&apos;S MATCH RESULTS
  </text>
  <text x="142" y="134" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="15" font-weight="700">
    ${escapeXml(todayFormattedDate)}
  </text>

  <!-- Active Matchday Badge -->
  <rect x="854" y="54" width="254" height="44" rx="22" fill="rgba(60,231,255,0.14)" stroke="#3ce7ff" stroke-width="2" />
  <text x="981" y="82" text-anchor="middle" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="17" font-weight="900" letter-spacing="1.5">
    MATCHDAY ${activeMatchday} · ACTIVE
  </text>

  <line x1="52" y1="154" x2="1108" y2="154" stroke="#3ce7ff" stroke-opacity="0.3" stroke-width="1.5" />

  <!-- KPI Summary Row -->
  ${kpiSvg}

  <!-- Matchup Groups -->
  ${groupsSvg}

  <!-- Footer -->
  <line x1="52" y1="${totalHeight - 66}" x2="1108" y2="${totalHeight - 66}" stroke="#3ce7ff" stroke-opacity="0.25" stroke-width="1.2" />
  <text x="52" y="${totalHeight - 36}" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2">
    OFFICIAL eTOURNAMENT HUB DAILY SUMMARY · VERIFIED SCORES
  </text>
  <text x="1108" y="${totalHeight - 36}" text-anchor="end" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800">
    ${escapeXml(cleanHubHost)}
  </text>
</svg>`;
}

// ============================================================================
// 3. High-Resolution League Standings Table Card SVG (1160 x dynamic)
// ============================================================================

export interface StandingsTableCardInput {
  standings: Player[];
  activeMatchday: number;
  totalMatchesPlayed: number;
  todayFormattedDate: string;
  tournamentTitle?: string;
  hubUrl?: string;
  brandLogoDataUri?: string;
}

export async function buildStandingsTableSvg(
  input: StandingsTableCardInput
): Promise<string> {
  const {
    standings,
    activeMatchday,
    totalMatchesPlayed,
    todayFormattedDate,
    tournamentTitle = 'eTournament HUB',
    hubUrl = 'https://naxora-devs.github.io/eTournament/',
    brandLogoDataUri,
  } = input;

  const totalGoals = standings.reduce((acc, p) => acc + (p.gf || 0), 0);
  const leader = standings[0];
  const leaderName = leader ? truncateText(leader.team || leader.user, 16) : 'TBD';

  // Preload safe club avatars in parallel
  const avatarCache = new Map<string, string | null>();
  await Promise.all(
    standings.map(async (p) => {
      const uri = await resolveSafeAvatarDataUri(p.avatarUrl);
      avatarCache.set(p.user, uri);
    })
  );

  const CARD_WIDTH = 1160;
  const HEADER_H = 166;
  const KPI_H = 92;
  const TABLE_TOP_Y = HEADER_H + KPI_H + 18;
  const TABLE_HEADER_H = 48;
  const ROW_H = 68;
  const ROW_GAP = 8;
  const FOOTER_H = 84;

  const rowsBlockH =
    standings.length > 0
      ? standings.length * ROW_H + Math.max(0, standings.length - 1) * ROW_GAP
      : 140;
  const tablePanelH = TABLE_HEADER_H + rowsBlockH + 28;
  const totalHeight = Math.max(580, TABLE_TOP_Y + tablePanelH + FOOTER_H);

  const cleanHubHost = hubUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');

  const kpiCards = [
    { label: 'CLUBS', value: String(standings.length), accent: '#3ce7ff' },
    { label: 'MATCHES PLAYED', value: String(totalMatchesPlayed), accent: '#eaff28' },
    { label: 'TOTAL GOALS', value: String(totalGoals), accent: '#34d399' },
    { label: 'TABLE LEADER', value: leaderName.toUpperCase(), accent: '#c084fc', small: true },
  ];

  const kpiSvg = kpiCards
    .map((kpi, idx) => {
      const x = 52 + idx * 268;
      return `
        <rect x="${x}" y="176" width="252" height="72" rx="16" fill="#071360" fill-opacity="0.72" stroke="${kpi.accent}" stroke-opacity="0.4" stroke-width="1.5" />
        <text x="${x + 18}" y="203" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="11" font-weight="800" letter-spacing="1.4">${escapeXml(kpi.label)}</text>
        <text x="${x + 18}" y="236" fill="${kpi.accent}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="${
        kpi.small ? '21' : '30'
      }" font-weight="900">${escapeXml(kpi.value)}</text>
      `;
    })
    .join('\n');

  const rowsSvg =
    standings.length === 0
      ? `
        <text x="580" y="${TABLE_TOP_Y + TABLE_HEADER_H + 74}" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="22" font-weight="900">NO PLAYERS REGISTERED YET</text>
      `
      : standings
          .map((p, idx) => {
            const rowY = TABLE_TOP_Y + TABLE_HEADER_H + 12 + idx * (ROW_H + ROW_GAP);
            const rank = p.rank || idx + 1;
            const isFirst = rank === 1;
            const isSecond = rank === 2;
            const isThird = rank === 3;

            const rankFill = isFirst
              ? '#eaff28'
              : isSecond
              ? '#cbd5e1'
              : isThird
              ? '#f59e0b'
              : 'rgba(60,231,255,0.16)';
            const rankText = isFirst || isSecond || isThird ? '#050842' : '#3ce7ff';
            const rowStroke = isFirst
              ? '#eaff28'
              : isSecond || isThird
              ? '#3ce7ff'
              : '#3ce7ff';
            const rowStrokeOpacity = isFirst ? '0.62' : isSecond || isThird ? '0.35' : '0.16';
            const rowFillOpacity = isFirst ? '0.88' : idx % 2 === 0 ? '0.68' : '0.52';

            const teamName = truncateText(p.team || p.user, 20);
            const userLabel = truncateText(`@${p.user}`, 20);
            const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
            const gdColor = p.gd > 0 ? '#34d399' : p.gd < 0 ? '#fb7185' : '#9fb0e8';

            const recentForm = (p.form || []).slice(-5);
            const formSvg =
              recentForm.length === 0
                ? `<text x="920" y="${rowY + 39}" text-anchor="middle" fill="#64748b" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="700">-</text>`
                : recentForm
                    .map((outcome, fIdx) => {
                      const dotX = 874 + fIdx * 23;
                      const dotCy = rowY + 34;
                      const fill =
                        outcome === 'W'
                          ? '#10b981'
                          : outcome === 'D'
                          ? '#f59e0b'
                          : '#ef4444';
                      const labelColor = outcome === 'L' ? '#ffffff' : '#022c22';
                      return `
                        <circle cx="${dotX}" cy="${dotCy}" r="9.5" fill="${fill}" />
                        <text x="${dotX}" y="${dotCy + 4}" text-anchor="middle" fill="${labelColor}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="10" font-weight="900">${outcome}</text>
                      `;
                    })
                    .join('');

            return `
              <rect x="68" y="${rowY}" width="1024" height="${ROW_H}" rx="15" fill="#071360" fill-opacity="${rowFillOpacity}" stroke="${rowStroke}" stroke-opacity="${rowStrokeOpacity}" stroke-width="${
              isFirst ? '2' : '1.2'
            }" />

              <!-- Rank Pill -->
              <rect x="84" y="${rowY + 17}" width="38" height="34" rx="10" fill="${rankFill}" />
              <text x="103" y="${rowY + 40}" text-anchor="middle" fill="${rankText}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="17" font-weight="900">${rank}</text>

              <!-- Club Avatar & Name -->
              ${renderClubAvatarSvg({
                id: `tbl-av-${idx}`,
                cx: 158,
                cy: rowY + 34,
                radius: 22,
                teamName,
                avatarDataUri: avatarCache.get(p.user) || null,
                borderColor: isFirst ? '#eaff28' : '#3ce7ff',
                borderWidth: 2.2,
              })}
              <text x="194" y="${rowY + 31}" fill="${
              isFirst ? '#eaff28' : '#ffffff'
            }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="19" font-weight="900">${escapeXml(
              teamName
            )}</text>
              <text x="194" y="${rowY + 51}" fill="#8ea4e6" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="700">${escapeXml(
              userLabel
            )}</text>

              <!-- Stats Columns -->
              <text x="488" y="${rowY + 40}" text-anchor="middle" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="800">${p.played}</text>
              <text x="550" y="${rowY + 40}" text-anchor="middle" fill="#6ee7b7" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="800">${p.w}</text>
              <text x="608" y="${rowY + 40}" text-anchor="middle" fill="#fcd34d" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="800">${p.d}</text>
              <text x="666" y="${rowY + 40}" text-anchor="middle" fill="#fda4af" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="800">${p.l}</text>
              <text x="738" y="${rowY + 40}" text-anchor="middle" fill="#cbd5e1" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="16" font-weight="700">${p.gf}:${p.ga}</text>
              <text x="810" y="${rowY + 40}" text-anchor="middle" fill="${gdColor}" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="900">${gdStr}</text>

              <!-- Form Dots -->
              ${formSvg}

              <!-- Points Pill -->
              <rect x="1008" y="${rowY + 14}" width="68" height="40" rx="12" fill="${
              isFirst ? '#eaff28' : 'rgba(60,231,255,0.16)'
            }" stroke="${isFirst ? '#eaff28' : '#3ce7ff'}" stroke-opacity="${
              isFirst ? '1' : '0.55'
            }" stroke-width="1.5" />
              <text x="1042" y="${rowY + 41}" text-anchor="middle" fill="${
              isFirst ? '#050842' : '#ffffff'
            }" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="22" font-weight="900">${p.points}</text>
            `;
          })
          .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${totalHeight}" viewBox="0 0 ${CARD_WIDTH} ${totalHeight}">
  <defs>
    <linearGradient id="tableBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#071261" />
      <stop offset="45%" stop-color="#050842" />
      <stop offset="100%" stop-color="#01041c" />
    </linearGradient>
    <radialGradient id="tableCyanGlow" cx="12%" cy="10%" r="45%">
      <stop offset="0%" stop-color="#3ce7ff" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#3ce7ff" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="tableGoldGlow" cx="90%" cy="90%" r="45%">
      <stop offset="0%" stop-color="#eaff28" stop-opacity="0.15" />
      <stop offset="100%" stop-color="#eaff28" stop-opacity="0" />
    </radialGradient>
  </defs>

  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#tableBg)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#tableCyanGlow)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${totalHeight}" fill="url(#tableGoldGlow)" />

  <rect x="22" y="22" width="${CARD_WIDTH - 44}" height="${totalHeight - 44}" rx="28" fill="none" stroke="#3ce7ff" stroke-opacity="0.4" stroke-width="2.5" />

  <!-- Header -->
  ${renderBrandLogoSvg(52, 48, 72, brandLogoDataUri)}
  <circle cx="146" cy="64" r="5" fill="#eaff28" />
  <text x="160" y="69" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800" letter-spacing="2">
    ${escapeXml(truncateText(tournamentTitle.toUpperCase(), 34))} · LIVE TABLE
  </text>
  <text x="142" y="108" fill="#ffffff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="38" font-weight="900" letter-spacing="1">
    OFFICIAL LEAGUE STANDINGS
  </text>
  <text x="142" y="134" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="15" font-weight="700">
    ${escapeXml(todayFormattedDate)}
  </text>

  <!-- Active Matchday Badge -->
  <rect x="854" y="54" width="254" height="44" rx="22" fill="rgba(234,255,40,0.14)" stroke="#eaff28" stroke-width="2" />
  <text x="981" y="82" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="17" font-weight="900" letter-spacing="1.5">
    MATCHDAY ${activeMatchday} · LIVE
  </text>

  <line x1="52" y1="154" x2="1108" y2="154" stroke="#3ce7ff" stroke-opacity="0.3" stroke-width="1.5" />

  <!-- KPI Row -->
  ${kpiSvg}

  <!-- Standings Table Container -->
  <rect x="52" y="${TABLE_TOP_Y}" width="1056" height="${tablePanelH}" rx="22" fill="#03072d" fill-opacity="0.84" stroke="#3ce7ff" stroke-opacity="0.34" stroke-width="2" />

  <!-- Table Header Bar -->
  <rect x="68" y="${TABLE_TOP_Y + 10}" width="1024" height="36" rx="10" fill="#050842" fill-opacity="0.9" />
  <text x="103" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900" letter-spacing="1">#</text>
  <text x="142" y="${TABLE_TOP_Y + 33}" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900" letter-spacing="1.2">CLUB / PLAYER</text>
  <text x="488" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">P</text>
  <text x="550" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#6ee7b7" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">W</text>
  <text x="608" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#fcd34d" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">D</text>
  <text x="666" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#fda4af" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">L</text>
  <text x="738" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">GF:GA</text>
  <text x="810" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">GD</text>
  <text x="920" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#9fb0e8" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">FORM</text>
  <text x="1042" y="${TABLE_TOP_Y + 33}" text-anchor="middle" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="12" font-weight="900">PTS</text>

  <!-- Standings Rows -->
  ${rowsSvg}

  <!-- Footer -->
  <line x1="52" y1="${totalHeight - 66}" x2="1108" y2="${totalHeight - 66}" stroke="#3ce7ff" stroke-opacity="0.25" stroke-width="1.2" />
  <text x="52" y="${totalHeight - 36}" fill="#3ce7ff" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2">
    OFFICIAL eTOURNAMENT HUB STANDINGS · LIVE FIRESTORE SYNC
  </text>
  <text x="1108" y="${totalHeight - 36}" text-anchor="end" fill="#eaff28" font-family="'eFootball Sans', DejaVu Sans, Noto Sans, sans-serif" font-size="14" font-weight="800">
    ${escapeXml(cleanHubHost)}
  </text>
</svg>`;
}
