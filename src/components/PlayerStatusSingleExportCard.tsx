import React from 'react';
import {
  Trophy,
  Target,
  Shield,
  Award,
  AlertCircle,
  ShieldAlert,
  Crown,
} from 'lucide-react';
import { PlayerStatEntry } from './PlayerStatsExportCard';
import { EFootballLogo } from './EFootballLogo';

export type PlayerStatusMediaCategory =
  | 'most_clean_sheet'
  | 'most_goal_scored'
  | 'most_losses'
  | 'most_goal_conceded';

export interface PlayerStatusSingleExportCardProps {
  category: PlayerStatusMediaCategory;
  entries: PlayerStatEntry[];
  showAllPlayers?: boolean;
  totalCompletedMatches: number;
  totalFixturesCount: number;
  completionPct: number;
  totalGoalsScored: number;
  totalCleanSheets: number;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

interface CategoryTheme {
  title: string;
  subtitle: string;
  badgeText: string;
  metricUnit: string;
  metricFullLabel: string;
  sortHint: string;
  leaderBadge: string;
  emptyText: string;
  borderOuter: string;
  glowTop: string;
  glowBottom: string;
  iconBg: string;
  accentText: string;
  badgeBorderBg: string;
  firstCardBg: string;
  firstRankBg: string;
  firstAvatarBorder: string;
  spotlightBorder: string;
  spotlightBg: string;
  icon: React.ReactNode;
  footerIcon: React.ReactNode;
}

function getCategoryTheme(category: PlayerStatusMediaCategory): CategoryTheme {
  switch (category) {
    case 'most_clean_sheet':
      return {
        title: 'MOST CLEAN SHEET',
        subtitle: 'Golden Glove Defensive Wall Leaderboard',
        badgeText: 'Golden Glove',
        metricUnit: 'CS',
        metricFullLabel: 'Clean Sheets',
        sortHint: 'Sorted by clean sheets · fewest goals conceded',
        leaderBadge: 'Golden Glove Leader',
        emptyText: 'No clean sheet records logged yet.',
        borderOuter: 'border-emerald-400/50',
        glowTop: 'bg-emerald-400/15',
        glowBottom: 'bg-[#3ce7ff]/12',
        iconBg: 'bg-emerald-400 text-[#050842] shadow-[0_0_16px_rgba(52,211,153,0.45)]',
        accentText: 'text-emerald-300',
        badgeBorderBg: 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300',
        firstCardBg:
          'bg-gradient-to-r from-emerald-500/25 via-emerald-400/15 to-[#040938] border-emerald-400/70 shadow-[0_0_18px_rgba(52,211,153,0.2)]',
        firstRankBg:
          'bg-gradient-to-br from-emerald-300 to-emerald-500 text-[#050842] shadow-[0_0_10px_rgba(52,211,153,0.6)] ring-1 ring-white/50',
        firstAvatarBorder: 'border-emerald-400',
        spotlightBorder: 'border-emerald-400/60',
        spotlightBg: 'from-emerald-500/20 via-[#081a54] to-[#04083a]',
        icon: <Shield className="h-6 w-6 stroke-[2.5]" />,
        footerIcon: <Award className="h-3.5 w-3.5 text-emerald-300" />,
      };
    case 'most_goal_scored':
      return {
        title: 'MOST GOAL SCORED',
        subtitle: 'Golden Boot Top Scorers Leaderboard',
        badgeText: 'Golden Boot',
        metricUnit: 'GF',
        metricFullLabel: 'Goals Scored',
        sortHint: 'Sorted by goals scored · fewest matches played',
        leaderBadge: 'Golden Boot Leader',
        emptyText: 'No goal records logged yet.',
        borderOuter: 'border-[#eaff28]/50',
        glowTop: 'bg-[#eaff28]/14',
        glowBottom: 'bg-[#3ce7ff]/12',
        iconBg: 'bg-[#eaff28] text-[#050842] shadow-[0_0_16px_rgba(234,255,40,0.45)]',
        accentText: 'text-[#eaff28]',
        badgeBorderBg: 'border-[#eaff28]/60 bg-[#eaff28]/15 text-[#eaff28]',
        firstCardBg:
          'bg-gradient-to-r from-[#ffd700]/25 via-[#eaff28]/15 to-[#040938] border-[#eaff28]/70 shadow-[0_0_18px_rgba(234,255,40,0.2)]',
        firstRankBg:
          'bg-gradient-to-br from-[#ffd700] to-[#eaff28] text-[#050842] shadow-[0_0_10px_rgba(234,255,40,0.6)] ring-1 ring-white/50',
        firstAvatarBorder: 'border-[#eaff28]',
        spotlightBorder: 'border-[#eaff28]/60',
        spotlightBg: 'from-[#eaff28]/18 via-[#0a1458] to-[#04083a]',
        icon: <Target className="h-6 w-6 stroke-[2.5]" />,
        footerIcon: <Trophy className="h-3.5 w-3.5 text-[#eaff28]" />,
      };
    case 'most_losses':
      return {
        title: 'MOST LOSSES',
        subtitle: 'Tournament Defeats Status Leaderboard',
        badgeText: 'Defeats Status',
        metricUnit: 'L',
        metricFullLabel: 'Matches Lost',
        sortHint: 'Sorted by matches lost · most goals conceded',
        leaderBadge: 'Most Defeats',
        emptyText: 'No loss records logged yet.',
        borderOuter: 'border-rose-500/50',
        glowTop: 'bg-rose-500/15',
        glowBottom: 'bg-violet-500/12',
        iconBg: 'bg-rose-500 text-white shadow-[0_0_16px_rgba(244,63,94,0.45)]',
        accentText: 'text-rose-400',
        badgeBorderBg: 'border-rose-500/60 bg-rose-500/15 text-rose-300',
        firstCardBg:
          'bg-gradient-to-r from-rose-900/40 via-rose-700/20 to-[#040938] border-rose-500/70 shadow-[0_0_18px_rgba(244,63,94,0.22)]',
        firstRankBg:
          'bg-gradient-to-br from-rose-500 to-rose-700 text-white shadow-[0_0_10px_rgba(244,63,94,0.55)] ring-1 ring-rose-300/50',
        firstAvatarBorder: 'border-rose-400',
        spotlightBorder: 'border-rose-500/60',
        spotlightBg: 'from-rose-600/20 via-[#180a3a] to-[#04083a]',
        icon: <AlertCircle className="h-6 w-6 stroke-[2.5]" />,
        footerIcon: <AlertCircle className="h-3.5 w-3.5 text-rose-400" />,
      };
    case 'most_goal_conceded':
      return {
        title: 'MOST GOAL CONCEDED',
        subtitle: 'Defensive Goals Conceded Status Leaderboard',
        badgeText: 'Goals Conceded',
        metricUnit: 'GA',
        metricFullLabel: 'Goals Conceded',
        sortHint: 'Sorted by goals conceded · most defeats',
        leaderBadge: 'Most Conceded',
        emptyText: 'No conceded goal records logged yet.',
        borderOuter: 'border-orange-400/55',
        glowTop: 'bg-orange-500/15',
        glowBottom: 'bg-rose-500/12',
        iconBg: 'bg-orange-500 text-white shadow-[0_0_16px_rgba(249,115,22,0.45)]',
        accentText: 'text-orange-300',
        badgeBorderBg: 'border-orange-400/60 bg-orange-500/15 text-orange-300',
        firstCardBg:
          'bg-gradient-to-r from-orange-900/40 via-orange-600/20 to-[#040938] border-orange-400/70 shadow-[0_0_18px_rgba(249,115,22,0.22)]',
        firstRankBg:
          'bg-gradient-to-br from-orange-400 to-orange-600 text-[#050842] shadow-[0_0_10px_rgba(249,115,22,0.55)] ring-1 ring-orange-200/50',
        firstAvatarBorder: 'border-orange-400',
        spotlightBorder: 'border-orange-400/60',
        spotlightBg: 'from-orange-500/20 via-[#1b0e38] to-[#04083a]',
        icon: <ShieldAlert className="h-6 w-6 stroke-[2.5]" />,
        footerIcon: <ShieldAlert className="h-3.5 w-3.5 text-orange-300" />,
      };
  }
}

function getPrimaryMetricValue(category: PlayerStatusMediaCategory, p: PlayerStatEntry): number {
  switch (category) {
    case 'most_clean_sheet':
      return p.cleanSheets;
    case 'most_goal_scored':
      return p.gf;
    case 'most_losses':
      return p.l;
    case 'most_goal_conceded':
      return p.ga;
  }
}

function getSecondaryMetricLabel(category: PlayerStatusMediaCategory, p: PlayerStatEntry): string {
  switch (category) {
    case 'most_clean_sheet': {
      const pct = p.played > 0 ? Math.round((p.cleanSheets / p.played) * 100) : 0;
      return `${p.ga} GA · ${pct}% shutout (${p.played}m)`;
    }
    case 'most_goal_scored': {
      const gpm = p.played > 0 ? (p.gf / p.played).toFixed(2) : '0.00';
      return `${p.played}m · ${gpm} G/M · ${p.points} pts`;
    }
    case 'most_losses': {
      const lossPct = p.played > 0 ? Math.round((p.l / p.played) * 100) : 0;
      return `${p.played}m · ${p.ga} GA · ${lossPct}% defeats`;
    }
    case 'most_goal_conceded': {
      const gapm = p.played > 0 ? (p.ga / p.played).toFixed(2) : '0.00';
      return `${p.played}m · ${gapm} GA/M · ${p.l}L`;
    }
  }
}

export const PlayerStatusSingleExportCard: React.FC<PlayerStatusSingleExportCardProps> = ({
  category,
  entries,
  showAllPlayers = true,
  totalCompletedMatches,
  totalFixturesCount,
  completionPct,
  totalGoalsScored,
  totalCleanSheets,
  cardRef,
}) => {
  const theme = getCategoryTheme(category);
  const displayed = showAllPlayers ? entries : entries.slice(0, 5);
  const leader = displayed[0] || null;
  const useTwoColumns = displayed.length > 6;

  return (
    <div
      ref={cardRef}
      className={`relative overflow-hidden rounded-3xl border-2 ${theme.borderOuter} bg-gradient-to-b from-[#060c44] via-[#03062c] to-[#01041b] text-white shadow-2xl p-8 select-none w-[1080px] min-w-[1080px] mx-auto`}
      style={{
        boxSizing: 'border-box',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Ambient background glows */}
      <div
        className={`absolute top-0 right-0 -mr-24 -mt-24 w-96 h-96 rounded-full ${theme.glowTop} blur-3xl pointer-events-none`}
      />
      <div
        className={`absolute bottom-0 left-0 -ml-24 -mb-24 w-96 h-96 rounded-full ${theme.glowBottom} blur-3xl pointer-events-none`}
      />

      {/* Official Header Banner */}
      <div className="relative z-10 border-b border-[#3ce7ff]/25 pb-5 mb-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className={`grid h-14 w-14 place-items-center rounded-2xl shrink-0 ${theme.iconBg}`}>
              {theme.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="h-2 w-2 rounded-full bg-[#eaff28] shadow-[0_0_8px_#eaff28] shrink-0 inline-block" />
                <p
                  className="font-efootball-stencil m-0 text-[11px] font-black tracking-wider text-[#eaff28] uppercase whitespace-nowrap"
                  style={{ lineHeight: '1.2' }}
                >
                  ETHIOPIAN ESPORTS LEAGUE &middot; PLAYER STATUS REPORT
                </p>
              </div>
              <h2
                className="font-efootball-stencil font-sports text-3xl text-white font-black tracking-wide m-0 mt-0.5"
                style={{ lineHeight: '1.2' }}
              >
                {theme.title}
              </h2>
              <p className={`m-0 mt-1 text-xs font-semibold ${theme.accentText}`}>
                {theme.subtitle} &middot;{' '}
                {showAllPlayers ? `All ${displayed.length} Players Ranked` : 'Top 5 Focus'}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-end gap-1.5 pl-2">
            <span
              className={`rounded-full border px-3.5 py-1 text-[10.5px] font-black uppercase tracking-wider shadow-sm ${theme.badgeBorderBg}`}
            >
              {theme.badgeText}
            </span>
            <span className="text-[10px] text-[#8e9bd4] font-mono">
              {totalCompletedMatches}/{totalFixturesCount} Matches ({completionPct}%)
            </span>
          </div>
        </div>
      </div>

      {/* #1 Leader Spotlight Card */}
      {leader && (
        <div
          className={`relative z-10 mb-6 rounded-2xl border-2 ${theme.spotlightBorder} bg-gradient-to-r ${theme.spotlightBg} p-5 shadow-xl`}
        >
          <div className="flex items-center justify-between gap-5">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="relative shrink-0">
                {leader.avatarUrl ? (
                  <img
                    src={leader.avatarUrl}
                    alt={leader.team}
                    className={`h-20 w-20 rounded-full object-cover border-[3px] ${theme.firstAvatarBorder} shadow-lg`}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className={`grid h-20 w-20 place-items-center rounded-full bg-[#071360] border-[3px] ${theme.firstAvatarBorder} font-sports text-2xl font-black text-white shadow-lg`}
                  >
                    {leader.user.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span
                  className={`absolute -top-2 -right-2 grid h-8 w-8 place-items-center rounded-xl font-sports text-xs font-black ${theme.firstRankBg}`}
                >
                  #1
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Crown className={`h-4 w-4 shrink-0 ${theme.accentText}`} />
                  <span
                    className={`text-[10.5px] font-mono font-extrabold uppercase tracking-[0.16em] ${theme.accentText}`}
                  >
                    {theme.leaderBadge}
                  </span>
                </div>
                <h3
                  className="m-0 font-efootball-stencil font-club-name font-sports text-2xl font-black text-white truncate"
                  style={{ lineHeight: '1.2' }}
                  data-club-name="true"
                >
                  {leader.team || leader.user}
                </h3>
                <p className="m-0 mt-0.5 text-xs font-mono text-[#3ce7ff]">
                  @{leader.user} &middot; {leader.w}W-{leader.d}D-{leader.l}L ({leader.points} pts)
                </p>
              </div>
            </div>

            <div className="shrink-0 text-right rounded-2xl border border-white/15 bg-[#03072c]/85 px-6 py-3.5 min-w-[200px]">
              <div className="flex items-baseline justify-end gap-2">
                <span
                  className={`font-sports text-5xl font-black tabular-nums leading-none ${theme.accentText}`}
                >
                  {getPrimaryMetricValue(category, leader)}
                </span>
                <span className="font-mono text-sm font-black uppercase text-white/85">
                  {theme.metricUnit}
                </span>
              </div>
              <p className="m-0 mt-1.5 text-[10.5px] font-mono text-[#b9c4f0]">
                {getSecondaryMetricLabel(category, leader)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Ranked Leaderboard */}
      <div className="relative z-10">
        {displayed.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#3ce7ff]/25 bg-[#040938]/60 py-14 text-center text-sm text-[#8e9bd4] italic">
            {theme.emptyText}
          </div>
        ) : (
          <div className={`grid gap-2.5 ${useTwoColumns ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {displayed.map((player, idx) => {
              const rank = idx + 1;
              const isFirst = rank === 1;
              const isSecond = rank === 2;
              const isThird = rank === 3;
              const primaryVal = getPrimaryMetricValue(category, player);

              return (
                <div
                  key={`${category}-${player.user}`}
                  className={`flex items-center justify-between rounded-xl px-4 py-2.5 border transition-all ${
                    isFirst
                      ? theme.firstCardBg
                      : isSecond
                      ? 'bg-gradient-to-r from-slate-400/20 via-slate-600/10 to-[#040938] border-slate-300/45'
                      : isThird
                      ? 'bg-gradient-to-r from-amber-600/20 via-amber-800/10 to-[#040938] border-amber-500/45'
                      : 'bg-[#040a40]/80 border-[#3ce7ff]/18'
                  }`}
                >
                  {/* Left: Rank + Avatar + Club */}
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                    <div
                      className={`grid h-8 w-8 place-items-center rounded-lg font-sports text-xs font-black shrink-0 ${
                        isFirst
                          ? theme.firstRankBg
                          : isSecond
                          ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-[#050842]'
                          : isThird
                          ? 'bg-gradient-to-br from-amber-500 to-amber-700 text-white'
                          : 'bg-[#071360] text-[#3ce7ff] border border-[#3ce7ff]/30'
                      }`}
                    >
                      #{rank}
                    </div>

                    {player.avatarUrl ? (
                      <img
                        src={player.avatarUrl}
                        alt={player.team}
                        className={`h-9 w-9 rounded-full object-cover shrink-0 border-2 ${
                          isFirst
                            ? theme.firstAvatarBorder
                            : isSecond
                            ? 'border-slate-300'
                            : isThird
                            ? 'border-amber-400'
                            : 'border-[#3ce7ff]/40'
                        }`}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="grid h-9 w-9 place-items-center rounded-full bg-[#071360] border border-[#3ce7ff]/40 font-sports text-xs font-bold text-white shrink-0">
                        {player.user.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p
                        className="m-0 font-efootball-stencil font-club-name font-sports text-sm font-bold text-white whitespace-nowrap overflow-hidden text-ellipsis"
                        style={{ lineHeight: '1.25' }}
                        data-club-name="true"
                      >
                        {player.team || player.user}
                      </p>
                      <p
                        className="m-0 mt-0.5 text-[10px] text-[#3ce7ff] font-mono whitespace-nowrap overflow-hidden text-ellipsis"
                        style={{ lineHeight: '1.2' }}
                      >
                        @{player.user}
                      </p>
                    </div>
                  </div>

                  {/* Right: Stat Value */}
                  <div className="text-right shrink-0 whitespace-nowrap pl-2">
                    <div className="flex items-baseline justify-end gap-1">
                      <span
                        className={`font-sports text-xl font-black tabular-nums ${
                          isFirst ? theme.accentText : 'text-white'
                        }`}
                        style={{ lineHeight: '1.05' }}
                      >
                        {primaryVal}
                      </span>
                      <span className={`text-[10px] font-black uppercase ${theme.accentText}`}>
                        {theme.metricUnit}
                      </span>
                    </div>
                    <p
                      className="m-0 mt-0.5 text-[9.5px] text-[#b9c4f0] font-mono"
                      style={{ lineHeight: '1.2' }}
                    >
                      {getSecondaryMetricLabel(category, player)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Summary Strip + Official Footer */}
      <div className="relative z-10 mt-6 pt-4 border-t border-[#3ce7ff]/20 flex items-center justify-between text-[10.5px] text-[#8e9bd4] font-mono">
        <span className="flex items-center gap-2">
          <EFootballLogo className="h-4 w-4" />
          <span>{theme.sortHint}</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="text-[#c5d0fa]">
            {category === 'most_clean_sheet'
              ? `${totalCleanSheets} Total Shutouts`
              : `${totalGoalsScored} Total Tournament Goals`}
          </span>
          <span className={`font-bold flex items-center gap-1 ${theme.accentText}`}>
            {theme.footerIcon}
            <span>{theme.badgeText}</span>
          </span>
        </span>
      </div>
    </div>
  );
};

export default PlayerStatusSingleExportCard;
