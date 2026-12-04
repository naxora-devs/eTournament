import { Player } from '../types/tournament';
import { escapeHtml } from './telegramApi';

const QUICKCHART_TABLE_URL = 'https://quickchart.io/v1/table';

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

/**
 * Generates a dark-theme League Standings PNG via QuickChart's external Table Image API
 * (https://quickchart.io/v1/table) with near-zero Worker CPU usage.
 */
export async function generateQuickChartStandingsPng(params: {
  standings: Player[];
  activeMatchday: number;
  tournamentTitle?: string;
}): Promise<Uint8Array> {
  const {
    standings,
    activeMatchday,
    tournamentTitle = 'eTournament HUB',
  } = params;

  const rows = standings.map((p, idx) => {
    const rank = p.rank || idx + 1;
    const clubLabel = truncateCell(
      p.team && p.team.toLowerCase() !== p.user.toLowerCase()
        ? `${p.team} (@${p.user})`
        : p.team || p.user,
      24
    );
    const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
    return {
      rank: String(rank),
      club: clubLabel,
      p: String(p.played),
      w: String(p.w),
      d: String(p.d),
      l: String(p.l),
      goals: `${p.gf}:${p.ga}`,
      gd: gdStr,
      pts: String(p.points),
    };
  });

  const payload = {
    data: {
      title: `${truncateCell(tournamentTitle.toUpperCase(), 32)} — LIVE STANDINGS (MD ${activeMatchday})`,
      columns: [
        { title: '#', dataIndex: 'rank', width: 44, align: 'center' },
        { title: 'CLUB / PLAYER', dataIndex: 'club', width: 225, align: 'left' },
        { title: 'P', dataIndex: 'p', width: 42, align: 'center' },
        { title: 'W', dataIndex: 'w', width: 42, align: 'center' },
        { title: 'D', dataIndex: 'd', width: 42, align: 'center' },
        { title: 'L', dataIndex: 'l', width: 42, align: 'center' },
        { title: 'GF:GA', dataIndex: 'goals', width: 72, align: 'center' },
        { title: 'GD', dataIndex: 'gd', width: 52, align: 'center' },
        { title: 'PTS', dataIndex: 'pts', width: 56, align: 'center' },
      ],
      dataSource:
        rows.length > 0
          ? rows
          : [
              {
                rank: '-',
                club: 'No players registered yet',
                p: '0',
                w: '0',
                d: '0',
                l: '0',
                goals: '0:0',
                gd: '0',
                pts: '0',
              },
            ],
    },
    options: {
      backgroundColor: '#050842',
      textColor: '#ffffff',
      headerFill: '#0a1a78',
      headerColor: '#eaff28',
      borderColor: '#3ce7ff',
      paddingVertical: 20,
      paddingHorizontal: 20,
      cellHeight: 40,
      titleSpacing: 16,
      fontFamily: 'sans-serif',
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(QUICKCHART_TABLE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'image/png',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`QuickChart Table API returned HTTP ${res.status}`);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('image/png')) {
      throw new Error(`QuickChart Table API returned unexpected content-type: ${contentType}`);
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
      throw new Error('QuickChart Table API returned invalid PNG bytes.');
    }

    return bytes;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Formats a clean aligned monospace standings table (HTML + plain text fallback)
 * used whenever QuickChart image generation is unavailable.
 */
export function formatMonospaceStandingsTable(params: {
  tournamentTitle: string;
  activeMatchday: number;
  standings: Player[];
}): { html: string; plain: string } {
  const { tournamentTitle, activeMatchday, standings } = params;

  if (standings.length === 0) {
    const plain = `🏆 ${tournamentTitle} — LIVE STANDINGS (MD ${activeMatchday})\n\nNo players are registered yet.`;
    return {
      html: `🏆 <b>${escapeHtml(tournamentTitle)} — LIVE STANDINGS (MD ${activeMatchday})</b>\n\nNo players are registered yet.`,
      plain,
    };
  }

  const headerLine = `${padLeft('#', 2)} ${padRight('CLUB', 13)} ${padLeft('P', 2)} ${padLeft('W', 2)} ${padLeft('D', 2)} ${padLeft('L', 2)} ${padLeft('GD', 3)} ${padLeft('PTS', 3)}`;
  const dividerLine = '-'.repeat(headerLine.length);

  const bodyLines = standings.map((p, idx) => {
    const rank = p.rank || idx + 1;
    const gdStr = p.gd > 0 ? `+${p.gd}` : `${p.gd}`;
    return `${padLeft(String(rank), 2)} ${padRight(p.team || p.user, 13)} ${padLeft(String(p.played), 2)} ${padLeft(String(p.w), 2)} ${padLeft(String(p.d), 2)} ${padLeft(String(p.l), 2)} ${padLeft(gdStr, 3)} ${padLeft(String(p.points), 3)}`;
  });

  const monoBlock = [headerLine, dividerLine, ...bodyLines].join('\n');

  return {
    html: [
      `🏆 <b>${escapeHtml(tournamentTitle)} — LIVE STANDINGS (MD ${activeMatchday})</b>`,
      `<pre>${escapeHtml(monoBlock)}</pre>`,
    ].join('\n\n'),
    plain: [
      `🏆 ${tournamentTitle} — LIVE STANDINGS (MD ${activeMatchday})`,
      '',
      monoBlock,
    ].join('\n'),
  };
}
