import { Player, TournamentFormat } from '../types/tournament';
import { escapeHtml } from './telegramApi';

const QUICKCHART_CHART_URL = 'https://quickchart.io/chart';

const AVATAR_BG_PALETTE: ReadonlyArray<string> = [
  '#1d4ed8',
  '#7e22ce',
  '#0f766e',
  '#b91c1c',
  '#4338ca',
  '#0369a1',
  '#6d28d9',
  '#0e7490',
];

function truncateCell(text: string, maxLen: number): string {
  const clean = String(text ?? '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1))}…`;
}

function padRight(text: string, width: number): string {
  const s = truncateCell(text, width);
  return s.length >= width ? s : s + ' '.repeat(width - s.length);
}

function padLeft(text: string, width: number): string {
  const s = String(text ?? '');
  return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}

function getTeamInitials(name: string): string {
  const words = String(name || 'EF')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'EF';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function getAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_BG_PALETTE[Math.abs(hash) % AVATAR_BG_PALETTE.length];
}

function formatGeneratedDate(timeZone = 'Africa/Addis_Ababa'): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString('en-US');
  }
}

function interpolateHexColor(hexA: string, hexB: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const rr = Math.round(ar + (br - ar) * clamped);
  const rg = Math.round(ag + (bg - ag) * clamped);
  const rb = Math.round(ab + (bb - ab) * clamped);
  return `#${((1 << 24) | (rr << 16) | (rg << 8) | rb).toString(16).slice(1)}`;
}

export interface StandingsCardParams {
  standings: Player[];
  activeMatchday?: number;
  tournamentTitle?: string;
  tournamentFormat?: TournamentFormat;
  generatedDate?: string;
  timeZone?: string;
}

/**
 * Generates the official League Championship Table PNG card matching the website's
 * exported dark-navy championship standings poster via QuickChart's Chart.js v4
 * annotation renderer (pure JSON POST — near-zero Cloudflare Worker CPU usage).
 */
export async function generateQuickChartStandingsPng(
  params: StandingsCardParams
): Promise<Uint8Array> {
  const {
    standings,
    tournamentFormat,
    generatedDate,
    timeZone = 'Africa/Addis_Ababa',
  } = params;

  const isGroupMode =
    tournamentFormat === 'group_knockout' || tournamentFormat === 'group_stage';
  const cardTitle = isGroupMode
    ? 'GROUP STAGE STANDINGS'
    : 'LEAGUE CHAMPIONSHIP TABLE';
  const dateStamp = generatedDate || formatGeneratedDate(timeZone);

  const rowCount = Math.max(standings.length, 1);
  const W = 1240;
  const CARD_MARGIN = 22;
  const CARD_PAD_X = 32;
  const HEADER_H = 122;
  const TABLE_HEAD_H = 44;
  const ROW_H = rowCount > 14 ? 54 : 62;
  const FOOTER_H = 52;

  const L = CARD_MARGIN + CARD_PAD_X;
  const R = W - CARD_MARGIN - CARD_PAD_X;
  const TABLE_TOP = CARD_MARGIN + HEADER_H + 20;
  const TABLE_H = TABLE_HEAD_H + rowCount * ROW_H;
  const FOOTER_TOP = TABLE_TOP + TABLE_H + 26;
  const H = FOOTER_TOP + FOOTER_H + CARD_MARGIN;

  const annotations: Record<string, Record<string, unknown>> = {};

  // Smooth vertical dark-navy gradient across the card (#050d4a -> #03072c -> #01041b)
  const cardTop = CARD_MARGIN;
  const cardBottom = H - CARD_MARGIN;
  const cardInnerH = cardBottom - cardTop;
  const BAND_COUNT = 12;
  const bandH = cardInnerH / BAND_COUNT;

  for (let i = 0; i < BAND_COUNT; i++) {
    const t = i / (BAND_COUNT - 1);
    const fill =
      t <= 0.5
        ? interpolateHexColor('#050d4a', '#03072c', t * 2)
        : interpolateHexColor('#03072c', '#01041b', (t - 0.5) * 2);
    const yMin = cardTop + i * bandH;
    const yMax = i === BAND_COUNT - 1 ? cardBottom : cardTop + (i + 1) * bandH + 1;
    annotations[`bgBand${i}`] = {
      type: 'box',
      xMin: CARD_MARGIN + 1,
      xMax: W - CARD_MARGIN - 1,
      yMin,
      yMax,
      backgroundColor: fill,
      borderWidth: 0,
      borderRadius:
        i === 0
          ? { topLeft: 23, topRight: 23, bottomLeft: 0, bottomRight: 0 }
          : i === BAND_COUNT - 1
          ? { topLeft: 0, topRight: 0, bottomLeft: 23, bottomRight: 23 }
          : 0,
      z: 0,
    };
  }

  // Outer card rounded cyan-tinted frame border
  annotations.cardFrame = {
    type: 'box',
    xMin: CARD_MARGIN,
    xMax: W - CARD_MARGIN,
    yMin: cardTop,
    yMax: cardBottom,
    backgroundColor: 'transparent',
    borderColor: 'rgba(60, 231, 255, 0.42)',
    borderWidth: 2,
    borderRadius: 24,
    z: 2,
  };

  // =========================================================================
  // Poster Header
  // =========================================================================
  // Left emblem box (matching EFootballLogo rounded-2xl border-2 border-[#3ce7ff])
  annotations.logoBox = {
    type: 'box',
    xMin: L,
    xMax: L + 52,
    yMin: CARD_MARGIN + 28,
    yMax: CARD_MARGIN + 80,
    backgroundColor: '#071360',
    borderColor: '#3ce7ff',
    borderWidth: 2,
    borderRadius: 14,
    z: 5,
  };
  annotations.logoAccent = {
    type: 'line',
    xMin: L + 10,
    xMax: L + 42,
    yMin: CARD_MARGIN + 71,
    yMax: CARD_MARGIN + 71,
    borderColor: 'rgba(234, 255, 40, 0.75)',
    borderWidth: 2,
    z: 6,
  };
  annotations.logoText = {
    type: 'label',
    xValue: L + 26,
    yValue: CARD_MARGIN + 52,
    position: { x: 'center', y: 'center' },
    content: 'eF',
    color: '#eaff28',
    font: { size: 22, weight: 'bold', family: 'sans-serif' },
    z: 6,
  };

  // Eyebrow glowing yellow dot + "OFFICIAL TABLE • ETHIOPIAN eFOOTBALL"
  annotations.eyebrowDot = {
    type: 'point',
    xValue: L + 72,
    yValue: CARD_MARGIN + 34,
    radius: 4.5,
    backgroundColor: '#eaff28',
    borderColor: 'rgba(234, 255, 40, 0.35)',
    borderWidth: 3,
    z: 5,
  };
  annotations.eyebrowText = {
    type: 'label',
    xValue: L + 84,
    yValue: CARD_MARGIN + 34,
    position: { x: 'start', y: 'center' },
    content: 'OFFICIAL TABLE  •  ETHIOPIAN eFOOTBALL',
    color: '#eaff28',
    font: { size: 12, weight: 'bold', family: 'sans-serif' },
    z: 5,
  };

  // Main championship title
  annotations.titleText = {
    type: 'label',
    xValue: L + 66,
    yValue: CARD_MARGIN + 64,
    position: { x: 'start', y: 'center' },
    content: cardTitle,
    color: '#ffffff',
    font: { size: 30, weight: 'bold', family: 'sans-serif' },
    z: 5,
  };

  // Criteria subtitle
  annotations.subtitleText = {
    type: 'label',
    xValue: L + 66,
    yValue: CARD_MARGIN + 92,
    position: { x: 'start', y: 'center' },
    content: 'Points • Goal Difference • Direct Head-to-Head Criteria',
    color: '#3ce7ff',
    font: { size: 13, family: 'monospace' },
    z: 5,
  };

  // Right-side "CERTIFIED STANDINGS" badge + Generated date
  annotations.certifiedBadge = {
    type: 'label',
    xValue: R,
    yValue: CARD_MARGIN + 46,
    position: { x: 'end', y: 'center' },
    content: 'CERTIFIED STANDINGS',
    color: '#eaff28',
    backgroundColor: '#050842',
    borderColor: 'rgba(60, 231, 255, 0.45)',
    borderWidth: 1,
    borderRadius: 999,
    padding: { top: 6, bottom: 6, left: 14, right: 14 },
    font: { size: 11, weight: 'bold', family: 'sans-serif' },
    z: 5,
  };
  annotations.generatedDate = {
    type: 'label',
    xValue: R,
    yValue: CARD_MARGIN + 75,
    position: { x: 'end', y: 'center' },
    content: `Generated ${dateStamp}`,
    color: '#8e9bd4',
    font: { size: 11, family: 'monospace' },
    z: 5,
  };

  // Header bottom divider
  annotations.headerDivider = {
    type: 'line',
    xMin: L,
    xMax: R,
    yMin: CARD_MARGIN + HEADER_H,
    yMax: CARD_MARGIN + HEADER_H,
    borderColor: 'rgba(60, 231, 255, 0.25)',
    borderWidth: 1,
    z: 4,
  };

  // =========================================================================
  // Standings Table Box & Column Headers
  // =========================================================================
  annotations.tableContainer = {
    type: 'box',
    xMin: L,
    xMax: R,
    yMin: TABLE_TOP,
    yMax: TABLE_TOP + TABLE_H,
    backgroundColor: '#040938',
    borderColor: 'rgba(60, 231, 255, 0.32)',
    borderWidth: 1.5,
    borderRadius: 16,
    z: 3,
  };
  annotations.tableHeaderBg = {
    type: 'box',
    xMin: L + 1,
    xMax: R - 1,
    yMin: TABLE_TOP + 1,
    yMax: TABLE_TOP + TABLE_HEAD_H,
    backgroundColor: '#071360',
    borderWidth: 0,
    borderRadius: { topLeft: 15, topRight: 15, bottomLeft: 0, bottomRight: 0 },
    z: 4,
  };
  annotations.tableHeaderDivider = {
    type: 'line',
    xMin: L + 1,
    xMax: R - 1,
    yMin: TABLE_TOP + TABLE_HEAD_H,
    yMax: TABLE_TOP + TABLE_HEAD_H,
    borderColor: 'rgba(60, 231, 255, 0.24)',
    borderWidth: 1,
    z: 5,
  };

  // Column x positions (table inner width = 1132px)
  const colPos = L + 38;
  const colTeamLeft = L + 86;
  const colP = L + 548;
  const colW = L + 612;
  const colD = L + 676;
  const colL = L + 740;
  const colGF = L + 804;
  const colGA = L + 868;
  const colGD = L + 944;
  const colPTS = L + 1054;

  const headerY = TABLE_TOP + TABLE_HEAD_H / 2;
  const headerDefs: ReadonlyArray<[string, number, string, 'start' | 'center', string]> = [
    ['hPos', colPos, 'POS', 'center', '#3ce7ff'],
    ['hTeam', colTeamLeft, 'TEAM & PLAYER', 'start', '#3ce7ff'],
    ['hP', colP, 'P', 'center', '#3ce7ff'],
    ['hW', colW, 'W', 'center', '#3ce7ff'],
    ['hD', colD, 'D', 'center', '#3ce7ff'],
    ['hL', colL, 'L', 'center', '#3ce7ff'],
    ['hGF', colGF, 'GF', 'center', '#3ce7ff'],
    ['hGA', colGA, 'GA', 'center', '#3ce7ff'],
    ['hGD', colGD, 'GD', 'center', '#3ce7ff'],
    ['hPTS', colPTS, 'PTS', 'center', '#eaff28'],
  ];

  for (const [key, xVal, label, align, color] of headerDefs) {
    annotations[key] = {
      type: 'label',
      xValue: xVal,
      yValue: headerY,
      position: { x: align, y: 'center' },
      content: label,
      color,
      font: { size: 11, weight: 'bold', family: 'sans-serif' },
      z: 6,
    };
  }

  // =========================================================================
  // Standings Rows
  // =========================================================================
  if (standings.length === 0) {
    annotations.emptyRow = {
      type: 'label',
      xValue: (L + R) / 2,
      yValue: TABLE_TOP + TABLE_HEAD_H + ROW_H / 2,
      position: { x: 'center', y: 'center' },
      content: 'No players registered yet',
      color: '#8e9bd4',
      font: { size: 14, family: 'monospace' },
      z: 6,
    };
  } else {
    const avatarRadius = ROW_H <= 54 ? 16 : 18;
    const rankRadius = ROW_H <= 54 ? 13 : 14;
    const teamFontSize = ROW_H <= 54 ? 14 : 15;
    const statFontSize = ROW_H <= 54 ? 13.5 : 14.5;
    const ptsBoxHalfW = 29;
    const ptsBoxHalfH = ROW_H <= 54 ? 14 : 16;

    standings.forEach((p, idx) => {
      const rowTop = TABLE_TOP + TABLE_HEAD_H + idx * ROW_H;
      const rowBottom = rowTop + ROW_H;
      const cy = rowTop + ROW_H / 2;
      const isLastRow = idx === standings.length - 1;

      // Subtle gold tint highlight for top 2 positions (matching idx < 2 ? 'bg-[#eaff28]/5' : '')
      if (idx < 2) {
        annotations[`rHighlight${idx}`] = {
          type: 'box',
          xMin: L + 1,
          xMax: R - 1,
          yMin: rowTop,
          yMax: isLastRow ? rowBottom - 1 : rowBottom,
          backgroundColor: 'rgba(234, 255, 40, 0.055)',
          borderWidth: 0,
          borderRadius: isLastRow
            ? { topLeft: 0, topRight: 0, bottomLeft: 14, bottomRight: 14 }
            : 0,
          z: 4,
        };
      }

      // Row divider
      if (idx > 0) {
        annotations[`rDiv${idx}`] = {
          type: 'line',
          xMin: L + 1,
          xMax: R - 1,
          yMin: rowTop,
          yMax: rowTop,
          borderColor: 'rgba(60, 231, 255, 0.12)',
          borderWidth: 1,
          z: 5,
        };
      }

      // POS circular badge
      const rankNum = p.rank || idx + 1;
      const posBg =
        idx === 0
          ? '#eaff28'
          : idx === 1
          ? '#e2e8f0'
          : idx === 2
          ? '#d97706'
          : '#050842';
      const posTextColor =
        idx === 0 || idx === 1 ? '#050842' : idx === 2 ? '#ffffff' : '#8e9bd4';
      const posBorderColor =
        idx === 0
          ? 'rgba(234, 255, 40, 0.45)'
          : idx >= 3
          ? 'rgba(60, 231, 255, 0.28)'
          : 'transparent';

      annotations[`rPosCircle${idx}`] = {
        type: 'point',
        xValue: colPos,
        yValue: cy,
        radius: rankRadius,
        backgroundColor: posBg,
        borderColor: posBorderColor,
        borderWidth: idx === 0 ? 3 : idx >= 3 ? 1 : 0,
        z: 6,
      };
      annotations[`rPosText${idx}`] = {
        type: 'label',
        xValue: colPos,
        yValue: cy,
        position: { x: 'center', y: 'center' },
        content: String(rankNum),
        color: posTextColor,
        font: { size: 12, weight: 'bold', family: 'sans-serif' },
        z: 7,
      };

      // TEAM & PLAYER avatar badge + stacked Team Name / @handle
      const teamLabel = truncateCell(p.team || p.user, 27);
      const handleLabel = `@${truncateCell(p.user || 'player', 26)}`;
      const initials = getTeamInitials(p.team || p.user);
      const avatarBg = getAvatarColor(`${p.team || ''}-${p.user || ''}`);

      annotations[`rAvCircle${idx}`] = {
        type: 'point',
        xValue: colTeamLeft + avatarRadius,
        yValue: cy,
        radius: avatarRadius,
        backgroundColor: avatarBg,
        borderColor: '#3ce7ff',
        borderWidth: 2,
        z: 6,
      };
      annotations[`rAvText${idx}`] = {
        type: 'label',
        xValue: colTeamLeft + avatarRadius,
        yValue: cy,
        position: { x: 'center', y: 'center' },
        content: initials,
        color: '#ffffff',
        font: { size: 11.5, weight: 'bold', family: 'sans-serif' },
        z: 7,
      };
      annotations[`rTeam${idx}`] = {
        type: 'label',
        xValue: colTeamLeft + avatarRadius * 2 + 12,
        yValue: cy - 9,
        position: { x: 'start', y: 'center' },
        content: teamLabel,
        color: '#ffffff',
        font: { size: teamFontSize, weight: 'bold', family: 'sans-serif' },
        z: 7,
      };
      annotations[`rUser${idx}`] = {
        type: 'label',
        xValue: colTeamLeft + avatarRadius * 2 + 12,
        yValue: cy + 10,
        position: { x: 'start', y: 'center' },
        content: handleLabel,
        color: '#3ce7ff',
        font: { size: 11.5, family: 'monospace' },
        z: 7,
      };

      // Numeric stats columns (exact website color palette)
      const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
      const statCells: ReadonlyArray<[string, number, string, string, 'normal' | 'bold']> = [
        ['P', colP, String(p.played), '#ffffff', 'normal'],
        ['W', colW, String(p.w), '#34d399', 'bold'],
        ['D', colD, String(p.d), '#fcd34d', 'normal'],
        ['L', colL, String(p.l), '#fb7185', 'normal'],
        ['GF', colGF, String(p.gf), '#ffffff', 'normal'],
        ['GA', colGA, String(p.ga), '#8e9bd4', 'normal'],
        ['GD', colGD, gdStr, '#3ce7ff', 'bold'],
      ];

      for (const [colKey, xVal, value, color, weight] of statCells) {
        annotations[`r${colKey}${idx}`] = {
          type: 'label',
          xValue: xVal,
          yValue: cy,
          position: { x: 'center', y: 'center' },
          content: value,
          color,
          font: { size: statFontSize, weight, family: 'monospace' },
          z: 7,
        };
      }

      // Highlighted uniform-width PTS badge
      annotations[`rPtsBox${idx}`] = {
        type: 'box',
        xMin: colPTS - ptsBoxHalfW,
        xMax: colPTS + ptsBoxHalfW,
        yMin: cy - ptsBoxHalfH,
        yMax: cy + ptsBoxHalfH,
        backgroundColor: '#050842',
        borderColor: 'rgba(234, 255, 40, 0.55)',
        borderWidth: 1.5,
        borderRadius: 8,
        z: 6,
      };
      annotations[`rPtsText${idx}`] = {
        type: 'label',
        xValue: colPTS,
        yValue: cy,
        position: { x: 'center', y: 'center' },
        content: String(p.points),
        color: '#eaff28',
        font: { size: 16, weight: 'bold', family: 'sans-serif' },
        z: 7,
      };
    });
  }

  // =========================================================================
  // Poster Footer Stamp
  // =========================================================================
  annotations.footerDivider = {
    type: 'line',
    xMin: L,
    xMax: R,
    yMin: FOOTER_TOP,
    yMax: FOOTER_TOP,
    borderColor: 'rgba(60, 231, 255, 0.22)',
    borderWidth: 1,
    z: 5,
  };
  annotations.footerTrophy = {
    type: 'label',
    xValue: L,
    yValue: FOOTER_TOP + 24,
    position: { x: 'start', y: 'center' },
    content: '★',
    color: '#eaff28',
    font: { size: 14, weight: 'bold', family: 'sans-serif' },
    z: 6,
  };
  annotations.footerLeft = {
    type: 'label',
    xValue: L + 20,
    yValue: FOOTER_TOP + 24,
    position: { x: 'start', y: 'center' },
    content: 'Official Standings • Certified League Table',
    color: '#8e9bd4',
    font: { size: 11.5, family: 'monospace' },
    z: 6,
  };
  annotations.footerRight = {
    type: 'label',
    xValue: R,
    yValue: FOOTER_TOP + 24,
    position: { x: 'end', y: 'center' },
    content: 'Telegram Announcement Ready',
    color: '#8e9bd4',
    font: { size: 11.5, family: 'monospace' },
    z: 6,
  };

  const chartConfig = {
    type: 'scatter',
    data: { datasets: [{ data: [] }] },
    options: {
      responsive: false,
      animation: false,
      layout: { padding: 0 },
      scales: {
        x: { type: 'linear', min: 0, max: W, display: false },
        y: { type: 'linear', min: 0, max: H, reverse: true, display: false },
      },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
        annotation: {
          clip: false,
          annotations,
        },
      },
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(QUICKCHART_CHART_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'image/png',
      },
      body: JSON.stringify({
        version: '4',
        width: W,
        height: H,
        devicePixelRatio: rowCount > 16 ? 1.5 : 2,
        backgroundColor: '#020520',
        format: 'png',
        chart: chartConfig,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errHeader = res.headers.get('x-quickchart-error');
      throw new Error(
        `QuickChart Chart API returned HTTP ${res.status}${errHeader ? `: ${errHeader}` : ''}`
      );
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('image/png')) {
      throw new Error(`QuickChart API returned unexpected content-type: ${contentType}`);
    }

    const bytes = new Uint8Array(await res.arrayBuffer());
    // Verify PNG magic signature (89 50 4E 47)
    if (
      bytes.length < 64 ||
      bytes[0] !== 0x89 ||
      bytes[1] !== 0x50 ||
      bytes[2] !== 0x4e ||
      bytes[3] !== 0x47
    ) {
      throw new Error('QuickChart API returned invalid PNG bytes.');
    }

    return bytes;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Formats a clean aligned monospace standings table (HTML + plain text fallback)
 * matching the League Championship Table columns whenever PNG generation fails.
 */
export function formatMonospaceStandingsTable(params: {
  tournamentTitle: string;
  activeMatchday: number;
  standings: Player[];
  tournamentFormat?: TournamentFormat;
}): { html: string; plain: string } {
  const { activeMatchday, standings, tournamentFormat } = params;
  const isGroupMode =
    tournamentFormat === 'group_knockout' || tournamentFormat === 'group_stage';
  const heading = isGroupMode ? 'GROUP STAGE STANDINGS' : 'LEAGUE CHAMPIONSHIP TABLE';

  if (standings.length === 0) {
    const plain = [
      `🏆 ${heading} (MD ${activeMatchday})`,
      'OFFICIAL TABLE · ETHIOPIAN eFOOTBALL',
      '',
      'No players are registered yet.',
    ].join('\n');
    return {
      html: [
        `🏆 <b>${escapeHtml(heading)} (MD ${activeMatchday})</b>`,
        '<i>OFFICIAL TABLE · ETHIOPIAN eFOOTBALL</i>',
        '',
        'No players are registered yet.',
      ].join('\n'),
      plain,
    };
  }

  const headerLine = `${padLeft('#', 2)} ${padRight('TEAM', 11)} ${padLeft('P', 2)} ${padLeft('W', 2)} ${padLeft('D', 2)} ${padLeft('L', 2)} ${padLeft('GF', 2)} ${padLeft('GA', 2)} ${padLeft('GD', 3)} ${padLeft('PTS', 3)}`;
  const dividerLine = '-'.repeat(headerLine.length);

  const bodyLines = standings.map((p, idx) => {
    const rank = p.rank || idx + 1;
    const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
    return `${padLeft(String(rank), 2)} ${padRight(p.team || p.user, 11)} ${padLeft(String(p.played), 2)} ${padLeft(String(p.w), 2)} ${padLeft(String(p.d), 2)} ${padLeft(String(p.l), 2)} ${padLeft(String(p.gf), 2)} ${padLeft(String(p.ga), 2)} ${padLeft(gdStr, 3)} ${padLeft(String(p.points), 3)}`;
  });

  const monoBlock = [headerLine, dividerLine, ...bodyLines].join('\n');

  return {
    html: [
      `🏆 <b>${escapeHtml(heading)} (MD ${activeMatchday})</b>`,
      '<i>OFFICIAL TABLE · ETHIOPIAN eFOOTBALL</i>',
      `<pre>${escapeHtml(monoBlock)}</pre>`,
      '<i>Points · Goal Difference · Direct Head-to-Head Criteria</i>',
    ].join('\n'),
    plain: [
      `🏆 ${heading} (MD ${activeMatchday})`,
      'OFFICIAL TABLE · ETHIOPIAN eFOOTBALL',
      '',
      monoBlock,
      '',
      'Points · Goal Difference · Direct Head-to-Head Criteria',
    ].join('\n'),
  };
}
