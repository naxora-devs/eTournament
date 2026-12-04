import React, { useMemo } from 'react';
import {
  Users,
  Trophy,
  PlayCircle,
  Clock,
  Target,
  Calendar,
  ChevronRight,
} from 'lucide-react';
import {
  Player,
  MatchResult,
  TournamentFormat,
  Fixture,
  GroupStageConfig,
  MatchClockConfig,
  TournamentSettings,
} from '../types/tournament';
import { CountryMatchClockBanner } from './CountryMatchClockBanner';
import { getDefaultClockConfig } from '../utils/countryClock';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  isDoubleLegGroupingActive,
} from '../utils/tournamentSettings';
import {
  buildMatchupGroups,
  summarizeMatchupGroups,
} from '../utils/fixtureGrouping';
import { TeamAvatar } from './EsportsUI';
import { EFootballLogo, ETournamentHeaderLogo } from './EFootballLogo';

interface HeroProps {
  players: Player[];
  results: MatchResult[];
  fixtures?: Fixture[];
  totalMatches?: number;
  totalMatchdays?: number;
  tournamentFormat?: TournamentFormat;
  config?: GroupStageConfig;
  settings?: TournamentSettings;
  showCountdown?: boolean;
  countdownTargetDate?: string;
  matchClockConfig?: MatchClockConfig;
  isAdmin?: boolean;
  onNavigateToAdminClock?: () => void;
  onToggleShowCountdown?: () => void;
  onScrollToFixtures: () => void;
  onScrollToTable: () => void;
  onSelectPlayer?: (player: Player) => void;
}

export const Hero: React.FC<HeroProps> = ({
  players,
  results,
  fixtures,
  totalMatches = 42,
  totalMatchdays = 14,
  tournamentFormat = 'league_double',
  settings = DEFAULT_TOURNAMENT_SETTINGS,
  showCountdown = true,
  countdownTargetDate,
  matchClockConfig,
  isAdmin = false,
  onNavigateToAdminClock,
  onScrollToFixtures,
  onScrollToTable,
  onSelectPlayer,
}) => {
  const effectiveClockConfig: MatchClockConfig = matchClockConfig || {
    ...getDefaultClockConfig(),
    enabled: showCountdown,
    startDate: countdownTargetDate || getDefaultClockConfig().startDate,
  };

  const leader = players[0];

  const isPureKnockout =
    tournamentFormat === 'knockout' || tournamentFormat === 'knockout_cup';

  const visibleFixtures = useMemo(() => {
    if (!fixtures) return null;
    if (
      settings.maxVisibleMatchdays !== null &&
      tournamentFormat !== 'knockout' &&
      tournamentFormat !== 'group_knockout' &&
      tournamentFormat !== 'knockout_cup' &&
      tournamentFormat !== 'group_stage'
    ) {
      return fixtures.filter((f) => f.matchday <= settings.maxVisibleMatchdays!);
    }
    return fixtures;
  }, [fixtures, settings.maxVisibleMatchdays, tournamentFormat]);

  const fixtureStats = useMemo(() => {
    if (!visibleFixtures) return null;
    const groups = buildMatchupGroups(visibleFixtures, results, tournamentFormat, {
      enableDoubleLegGrouping: isDoubleLegGroupingActive(settings),
      matchdayOrder: settings.matchdayOrder,
    });
    const summary = summarizeMatchupGroups(groups);
    let goals = 0;
    groups.forEach((g) => {
      g.legs.forEach((l) => {
        if (l.status === 'completed' && l.result) {
          goals += (l.result.home_score || 0) + (l.result.away_score || 0);
        }
      });
    });
    return { ...summary, totalGoals: goals };
  }, [visibleFixtures, results, tournamentFormat, settings]);

  const completedResults = useMemo(
    () => results.filter((r) => !r.isPostponed),
    [results]
  );

  const effectiveTotalMatches = fixtureStats ? fixtureStats.totalMatches : totalMatches;
  const completedMatches = fixtureStats
    ? fixtureStats.completedMatches
    : completedResults.length;
  const postponedMatches = fixtureStats
    ? fixtureStats.postponedMatches
    : results.length - completedResults.length;
  const upcomingMatches = fixtureStats
    ? fixtureStats.upcomingMatches
    : Math.max(0, effectiveTotalMatches - completedMatches - postponedMatches);

  const totalGoals = useMemo(
    () =>
      fixtureStats
        ? fixtureStats.totalGoals
        : completedResults.reduce(
            (sum, r) => sum + (r.home_score || 0) + (r.away_score || 0),
            0
          ),
    [fixtureStats, completedResults]
  );
  const avgGoals =
    completedMatches > 0 ? (totalGoals / completedMatches).toFixed(1) : '0.0';

  const effectiveMatchdays =
    settings.maxVisibleMatchdays !== null
      ? Math.min(totalMatchdays, settings.maxVisibleMatchdays)
      : totalMatchdays;
  const progressPct =
    effectiveTotalMatches > 0
      ? Math.min(100, Math.round((completedMatches / effectiveTotalMatches) * 100))
      : 0;

  const formatLabel =
    tournamentFormat === 'knockout' ||
    tournamentFormat === 'group_knockout' ||
    tournamentFormat === 'knockout_cup'
      ? 'Knockout Cup'
      : tournamentFormat === 'group_stage'
      ? 'Group Stage & Playoffs'
      : tournamentFormat === 'league_single'
      ? 'Single-Leg League'
      : 'Double-Leg League';

  const formatDescription =
    players.length === 0
      ? 'Tournament roster is awaiting player registration. Matches will kick off soon.'
      : tournamentFormat === 'knockout' ||
        tournamentFormat === 'group_knockout' ||
        tournamentFormat === 'knockout_cup'
      ? `${players.length} competitors battling in direct elimination through Quarter-Finals, Semi-Finals, and the Grand Final.`
      : tournamentFormat === 'group_stage'
      ? `${players.length} players competing across Group Stage rounds to qualify for the Knockout Playoffs.`
      : tournamentFormat === 'league_single'
      ? `${players.length} players across ${effectiveMatchdays} matchdays. Every competitor faces each rival once for the title.`
      : `${players.length} players across ${effectiveMatchdays} matchdays. Home & Away double-leg championship deciding the league champion.`;

  const displayDescription = settings.tournamentDescription.trim() || formatDescription;
  const badgeText =
    settings.tournamentBadgeText.trim() || DEFAULT_TOURNAMENT_SETTINGS.tournamentBadgeText;
  const rawTitle =
    settings.tournamentName.trim() || DEFAULT_TOURNAMENT_SETTINGS.tournamentName;
  const titleWords = rawTitle.split(/\s+/);
  const titleAccentWord = titleWords.length > 1 ? titleWords[titleWords.length - 1] : '';
  const titlePrefix = titleWords.length > 1 ? titleWords.slice(0, -1).join(' ') : rawTitle;

  const showStatsGrid =
    settings.showIndividualMatches ||
    settings.showCompletedMatches ||
    settings.showMatchdayStatistics ||
    settings.showUpcomingMatches;

  return (
    <section
      id="challenge"
      className="relative pt-4 sm:pt-6 pb-5 sm:pb-7 border-b border-[#3ce7ff]/20 scroll-mt-[72px] w-full px-2.5 sm:px-4 font-efootball-stencil"
    >
      <div className="mx-auto max-w-6xl">
        {/* Main Championship Overview Card */}
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl esports-panel px-4 py-6 sm:px-8 sm:py-8 text-center">
          {/* Subtle Electric Blue & Purple Broadcast Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-[85%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.28),rgba(139,92,246,0.16)_52%,transparent_75%)] blur-2xl"
          />

          <div className="relative z-10">
            {/* Primary Transparent Brand Header Lockup */}
            <div className="flex flex-col items-center justify-center">
              <ETournamentHeaderLogo priority className="h-14 sm:h-20 md:h-[92px] w-auto max-w-[92%] sm:max-w-[520px] drop-shadow-[0_6px_24px_rgba(20,227,126,0.2)]" />
            </div>

            {/* Clean Metadata Eyebrow */}
            <p className="mt-4 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs font-semibold tracking-[0.16em] uppercase text-[#14e37e]">
              <EFootballLogo priority size={16} className="h-4 w-4 shrink-0" />
              <span>{badgeText}</span>
              <span className="text-violet-400" aria-hidden="true">·</span>
              <span className="text-[#ffc42e]">{formatLabel}</span>
            </p>

            {/* Primary Championship Headline */}
            <h1 className="font-efootball-stencil mt-2 text-xl sm:text-3xl md:text-[2.25rem] leading-[1.1] tracking-tight text-white font-bold text-balance max-w-3xl mx-auto">
              {titlePrefix}
              {titleAccentWord ? (
                <>
                  {' '}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#14e37e] via-[#3ce7ff] to-[#ffc42e]">
                    {titleAccentWord}
                  </span>
                </>
              ) : null}
            </h1>

            <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-[#c5d0fa] max-w-2xl mx-auto font-efootball">
              {displayDescription}
            </p>

            {/* Primary Action Row */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onScrollToFixtures}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#eaff28] to-[#d9f94b] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#050842] shadow-[0_8px_24px_rgba(234,255,40,0.28)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer"
              >
                <PlayCircle className="h-4 w-4" />
                <span>View Match Fixtures</span>
              </button>

              {(isPureKnockout || settings.enableAutoStandings !== false) && (
                <button
                  type="button"
                  onClick={onScrollToTable}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#3ce7ff]/40 bg-[#081260]/90 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-[#3ce7ff] hover:bg-[#0e1b7a] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Trophy className="h-4 w-4 text-[#eaff28]" />
                  <span>
                    {isPureKnockout
                      ? 'View Bracket'
                      : tournamentFormat === 'group_stage'
                      ? 'Group Standings'
                      : 'League Standings'}
                  </span>
                </button>
              )}
            </div>

            {/* Tournament Statistics Overview Strip (4 Clean KPI Tiles) */}
            {showStatsGrid && (
              <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 text-left">
                {/* KPI 1: Competitors */}
                <div className="rounded-2xl border border-[#3ce7ff]/20 bg-[#050942]/80 px-3.5 py-3 transition-colors hover:border-[#3ce7ff]/40">
                  <div className="flex items-center justify-between text-[11px] text-[#9fb0e8]">
                    <span className="font-efootball font-medium">Competitors</span>
                    <Users className="h-3.5 w-3.5 text-[#3ce7ff]" />
                  </div>
                  <p className="font-sports mt-1 text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                    {players.length}
                  </p>
                  <p className="mt-1 text-[10.5px] font-efootball text-[#8e9bd4] truncate">
                    Registered clubs
                  </p>
                </div>

                {/* KPI 2: Match Progress */}
                <div className="rounded-2xl border border-[#3ce7ff]/20 bg-[#050942]/80 px-3.5 py-3 transition-colors hover:border-[#3ce7ff]/40">
                  <div className="flex items-center justify-between text-[11px] text-[#9fb0e8]">
                    <span className="font-efootball font-medium">Matches Played</span>
                    <PlayCircle className="h-3.5 w-3.5 text-[#eaff28]" />
                  </div>
                  <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                    <span className="font-sports text-xl sm:text-2xl font-bold text-[#eaff28] leading-none">
                      {settings.showCompletedMatches ? completedMatches : '—'}
                    </span>
                    {settings.showIndividualMatches && (
                      <span className="text-xs font-mono text-[#8e9bd4]">/ {effectiveTotalMatches}</span>
                    )}
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0c1464]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#3ce7ff] via-[#8b5cf6] to-[#eaff28] transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* KPI 3: Goals & Pace */}
                <div className="rounded-2xl border border-violet-400/22 bg-[#050942]/80 px-3.5 py-3 transition-colors hover:border-violet-400/45">
                  <div className="flex items-center justify-between text-[11px] text-[#9fb0e8]">
                    <span className="font-efootball font-medium">Goals Scored</span>
                    <Target className="h-3.5 w-3.5 text-violet-300" />
                  </div>
                  <p className="font-sports mt-1 text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                    {totalGoals}
                  </p>
                  <p className="mt-1 text-[10.5px] font-mono text-[#3ce7ff] tabular-nums">
                    {avgGoals} avg / match
                  </p>
                </div>

                {/* KPI 4: Matchdays & Remaining */}
                <div className="rounded-2xl border border-violet-400/22 bg-[#050942]/80 px-3.5 py-3 transition-colors hover:border-violet-400/45">
                  <div className="flex items-center justify-between text-[11px] text-[#9fb0e8]">
                    <span className="font-efootball font-medium">Schedule</span>
                    <Calendar className="h-3.5 w-3.5 text-[#3ce7ff]" />
                  </div>
                  <p className="font-sports mt-1 text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                    {settings.showMatchdayStatistics ? `${effectiveMatchdays} MDs` : `${progressPct}%`}
                  </p>
                  <p className="mt-1 text-[10.5px] font-mono text-[#b9c4f0] tabular-nums truncate">
                    {settings.showUpcomingMatches
                      ? `${upcomingMatches} remaining${postponedMatches > 0 ? ` · ${postponedMatches} ppd` : ''}`
                      : `${progressPct}% complete`}
                  </p>
                </div>
              </div>
            )}

            {/* Live Leaderboard Spotlight Strip */}
            {leader && leader.played > 0 && (
              <button
                type="button"
                onClick={() => onSelectPlayer?.(leader)}
                className="mt-4 w-full group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#3ce7ff]/28 bg-gradient-to-r from-[#081366]/90 via-[#12166c]/90 to-[#09125a]/90 px-3.5 sm:px-5 py-3 text-left transition-all hover:border-[#eaff28]/60 hover:bg-[#0d1975] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#eaff28] text-xs font-black text-[#050842]">
                    #1
                  </span>
                  <TeamAvatar
                    src={leader.avatarUrl}
                    name={leader.team || leader.user}
                    size="sm"
                    highlighted
                  />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-efootball text-[#9fb0e8] leading-none">
                      Championship Leader
                    </span>
                    <span
                      className="font-efootball-stencil font-club-name block text-sm sm:text-base font-bold text-[#eaff28] truncate mt-0.5"
                      data-club-name="true"
                    >
                      {leader.team || leader.user}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 text-xs font-mono tabular-nums ml-auto">
                  <span className="text-white font-bold">
                    {leader.points} <span className="text-[#8e9bd4] font-normal">PTS</span>
                  </span>
                  {settings.showGoalDifference !== false && (
                    <span className="hidden sm:inline text-emerald-300 font-semibold">
                      {leader.gd > 0 ? `+${leader.gd}` : leader.gd} GD
                    </span>
                  )}
                  {settings.showCompletedMatches && (
                    <span className="text-[#3ce7ff] font-semibold">
                      {progressPct}% season
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-[#8e9bd4] group-hover:text-[#eaff28] group-hover:translate-x-0.5 transition-all" />
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Live Country Clock, Match Starting Date & Ending Due Date Countdown Banner */}
        {effectiveClockConfig.enabled && (
          <div className="mt-4">
            <CountryMatchClockBanner
              config={effectiveClockConfig}
              isAdmin={isAdmin}
              onNavigateToAdminClock={onNavigateToAdminClock}
              onScrollToFixtures={onScrollToFixtures}
            />
          </div>
        )}

        {/* Match Starts Soon Announcement Banner when no players are registered */}
        {players.length === 0 && (
          <div className="mt-4 rounded-2xl border border-[#eaff28]/50 bg-gradient-to-r from-[#091364]/90 via-[#151468]/90 to-[#091364]/90 p-5 sm:p-6 text-center shadow-[0_0_30px_rgba(234,255,40,0.16)]">
            <div className="mx-auto inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#eaff28]">
              <Clock className="h-4 w-4" />
              <span>Season Kickoff Pending</span>
            </div>
            <h2 className="mt-2 font-efootball-stencil font-sports text-xl sm:text-3xl font-bold text-white tracking-wide">
              Match Starts Soon
            </h2>
            <p className="mt-1.5 mx-auto max-w-lg text-xs sm:text-sm text-[#c5d0fa] font-efootball leading-relaxed">
              Official player registration is underway. Live fixtures, matchday schedules, and championship standings will go live as soon as competitors are enlisted.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
