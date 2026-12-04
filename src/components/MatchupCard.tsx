import React, { useMemo } from 'react';
import {
  Clock,
  Edit3,
  CalendarClock,
  MapPin,
  Swords,
} from 'lucide-react';
import { Fixture, MatchResult, Player, TournamentSettings } from '../types/tournament';
import { MatchupGroup, MatchupLeg } from '../utils/fixtureGrouping';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  getFirstLegBadgeClasses,
  getMatchCardSurfaceClasses,
  getScoreTypographyClasses,
  getSecondLegBadgeClasses,
  getTeamLogoSizeClass,
} from '../utils/tournamentSettings';
import { computeHeadToHead, formatKickoffBadge } from '../utils/tournamentAnalytics';
import { TeamAvatar } from './EsportsUI';

interface MatchupCardProps {
  matchup: MatchupGroup;
  playerMap: Map<string, Player>;
  /** All tournament results used for optional Head-to-Head statistics */
  allResults?: MatchResult[];
  isAdmin: boolean;
  isGroupStage?: boolean;
  /** When a specific Matchday number filter is active, subtly highlight the leg on that matchday */
  highlightedMatchday?: number | null;
  /** Live administrator-controlled fixture & appearance settings */
  settings?: TournamentSettings;
  /** Optional controlled expanded state (used in 'single_accordion' mode) */
  controlledExpanded?: boolean;
  onToggleExpand?: (matchupId: string) => void;
  onSelectFixtureToRecord?: (fixture: Fixture, existingResult?: MatchResult) => void;
  onSelectPlayer?: (player: Player) => void;
}

const ClubIdentity: React.FC<{
  name: string;
  username: string;
  align: 'right' | 'left';
  isWinner?: boolean;
  showUsername?: boolean;
  compact?: boolean;
}> = ({ name, username, align, isWinner, showUsername = true, compact = false }) => (
  <div
    className={`w-full min-w-0 flex flex-col justify-center overflow-hidden ${
      align === 'right' ? 'text-right items-end pr-0.5' : 'text-left items-start pl-0.5'
    }`}
  >
    <span
      className={`font-efootball-stencil font-club-name font-sports block font-bold transition-colors leading-tight truncate max-w-full tracking-normal ${
        compact ? 'text-[10px] sm:text-[11px]' : 'text-[10.5px] sm:text-xs md:text-[13px]'
      } ${isWinner ? 'text-[#eaff28]' : 'text-white group-hover/team:text-[#eaff28]'}`}
      title={name}
      data-club-name="true"
    >
      {name}
    </span>
    {showUsername && (
      <span className="block text-[7.5px] sm:text-[8.5px] md:text-[9px] text-[#3ce7ff] font-mono leading-none truncate max-w-full mt-0.5 font-medium tracking-normal">
        @{username}
      </span>
    )}
  </div>
);

const ScoreBadge: React.FC<{
  leg: MatchupLeg;
  settings: TournamentSettings;
}> = ({ leg, settings }) => {
  const scoreTypoClasses = getScoreTypographyClasses(settings.scoreTypography);
  const statusMode = settings.matchStatusDisplay;

  if (leg.status === 'completed') {
    return (
      <div className="flex flex-col items-center justify-center">
        <span
          className={`inline-flex items-center justify-center rounded-lg border border-[#3ce7ff]/50 bg-gradient-to-b from-[#071158] to-[#040732] font-sports text-[#eaff28] shadow-[0_2px_10px_rgba(4,7,50,0.65),inset_0_1px_0_rgba(60,231,255,0.2)] leading-tight tabular-nums ${scoreTypoClasses}`}
        >
          {leg.teamAScore} - {leg.teamBScore}
        </span>
        {leg.result?.penaltyWinner ? (
          <span className="text-[7.5px] sm:text-[8px] font-bold text-[#eaff28] uppercase mt-0.5 leading-none tracking-wide">
            Pens
          </span>
        ) : statusMode === 'full' ? (
          <span className="text-[7.5px] sm:text-[8px] font-mono font-bold text-emerald-400 mt-0.5 leading-none tracking-wider">
            FT
          </span>
        ) : null}
      </div>
    );
  }

  if (leg.status === 'postponed') {
    return (
      <div className="flex flex-col items-center justify-center">
        <span
          className={`inline-flex items-center justify-center rounded-lg border border-amber-400/55 bg-amber-500/18 text-[9.5px] sm:text-[10.5px] font-extrabold text-amber-300 leading-tight tracking-wide ${scoreTypoClasses}`}
        >
          PPD
        </span>
        {statusMode === 'full' && (
          <span className="mt-0.5 text-[7px] sm:text-[7.5px] font-mono font-semibold text-amber-300/80 leading-none">
            DELAYED
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center">
      <span
        className={`inline-flex items-center justify-center rounded-lg border border-violet-400/35 bg-gradient-to-b from-[#0c125c]/90 to-[#06093c]/95 font-extrabold text-[#c4d0ff] leading-tight tracking-wider ${scoreTypoClasses}`}
      >
        VS
      </span>
      {statusMode === 'full' && (
        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[7px] sm:text-[7.5px] font-mono text-[#9aaae0] leading-none">
          <Clock className="h-2 w-2 text-[#3ce7ff]" />
          <span>NEXT</span>
        </span>
      )}
    </div>
  );
};

export const MatchupCard: React.FC<MatchupCardProps> = ({
  matchup,
  playerMap,
  allResults,
  isAdmin,
  isGroupStage = false,
  highlightedMatchday = null,
  settings = DEFAULT_TOURNAMENT_SETTINGS,
  onSelectFixtureToRecord,
  onSelectPlayer,
}) => {
  const teamA = playerMap.get(matchup.teamAUser);
  const teamB = playerMap.get(matchup.teamBUser);
  const teamAName = teamA?.team || matchup.teamAUser;
  const teamBName = teamB?.team || matchup.teamBUser;

  const hasPostponedLeg = matchup.postponedCount > 0;

  const isCompact = settings.fixtureLayoutDensity === 'compact';
  const logoSizeClass = getTeamLogoSizeClass(settings.teamLogoSize);
  const surfaceClasses = getMatchCardSurfaceClasses(settings.cardStyle, hasPostponedLeg);
  const firstLegTheme = getFirstLegBadgeClasses(settings.firstLegColor);
  const secondLegTheme = getSecondLegBadgeClasses(settings.secondLegColor);

  const showAnyLegColumn =
    matchup.isDoubleLeg &&
    (settings.showFirstLegLabel || settings.showSecondLegLabel || settings.showMatchdayTagOnLegs);

  const headToHead = useMemo(() => {
    if (!settings.enableHeadToHeadStats || !allResults) return null;
    return computeHeadToHead(matchup.teamAUser, matchup.teamBUser, allResults);
  }, [settings.enableHeadToHeadStats, allResults, matchup.teamAUser, matchup.teamBUser]);

  // Accurately sum each player's goals across both legs even if home/away swap in Leg 2.
  // Unplayed ("NEXT") or postponed legs contribute 0; if neither leg is played, display "-".
  const { hasPlayedAnyLeg, aggFirstPlayer, aggSecondPlayer } = useMemo(() => {
    const normA = matchup.teamAUser.trim().toLowerCase();
    const normB = matchup.teamBUser.trim().toLowerCase();
    let played = 0;
    let totalA = 0;
    let totalB = 0;

    matchup.legs.forEach((leg) => {
      if (leg.status !== 'completed') return;
      played += 1;
      if (typeof leg.teamAScore === 'number' && typeof leg.teamBScore === 'number') {
        totalA += leg.teamAScore;
        totalB += leg.teamBScore;
      } else if (leg.result && !leg.result.isPostponed) {
        const rHome = (leg.result.home_user || '').trim().toLowerCase();
        const rAway = (leg.result.away_user || '').trim().toLowerCase();
        if (rHome === normA && rAway === normB) {
          totalA += leg.result.home_score ?? 0;
          totalB += leg.result.away_score ?? 0;
        } else if (rHome === normB && rAway === normA) {
          totalA += leg.result.away_score ?? 0;
          totalB += leg.result.home_score ?? 0;
        } else {
          totalA += leg.result.home_score ?? 0;
          totalB += leg.result.away_score ?? 0;
        }
      }
    });

    return {
      hasPlayedAnyLeg: played > 0,
      aggFirstPlayer: totalA,
      aggSecondPlayer: totalB,
    };
  }, [matchup.legs, matchup.teamAUser, matchup.teamBUser]);

  const showAggregateRibbon =
    matchup.isDoubleLeg &&
    settings.enableDoubleLegAggregate === true &&
    hasPlayedAnyLeg;

  const aggregateStatusText = useMemo(() => {
    if (!showAggregateRibbon) return '';
    const isFinalized = matchup.completedCount >= matchup.totalMatchesCount;
    if (aggFirstPlayer > aggSecondPlayer) {
      return isFinalized ? `${teamAName} wins on agg` : `${teamAName} leads`;
    }
    if (aggSecondPlayer > aggFirstPlayer) {
      return isFinalized ? `${teamBName} wins on agg` : `${teamBName} leads`;
    }
    return isFinalized ? 'Level on aggregate' : 'All square';
  }, [showAggregateRibbon, matchup.completedCount, matchup.totalMatchesCount, aggFirstPlayer, aggSecondPlayer, teamAName, teamBName]);

  const renderLegRow = (leg: MatchupLeg, showLegColumn: boolean) => {
    const isHighlighted =
      highlightedMatchday !== null && leg.fixture.matchday === highlightedMatchday;
    const isTeamAWinner =
      leg.status === 'completed' &&
      ((leg.teamAScore ?? 0) > (leg.teamBScore ?? 0) ||
        leg.result?.penaltyWinner === matchup.teamAUser);
    const isTeamBWinner =
      leg.status === 'completed' &&
      ((leg.teamBScore ?? 0) > (leg.teamAScore ?? 0) ||
        leg.result?.penaltyWinner === matchup.teamBUser);

    const showThisLegLabel =
      leg.legNumber === 1 ? settings.showFirstLegLabel : settings.showSecondLegLabel;

    const legSchedule = settings.enableMatchScheduling
      ? settings.fixtureSchedules?.[leg.fixture.id]
      : undefined;
    const kickoffBadge = legSchedule ? formatKickoffBadge(legSchedule.kickoffAt) : null;
    const hasScheduleMeta = Boolean(
      legSchedule &&
        (kickoffBadge ||
          legSchedule.status === 'rescheduled' ||
          legSchedule.status === 'postponed' ||
          legSchedule.rescheduledMatchday ||
          legSchedule.venue)
    );

    return (
      <div key={leg.fixture.id} className="flex flex-col">
        <div
          className={`flex items-center gap-1.5 sm:gap-2.5 rounded-lg transition-colors ${
            isCompact ? 'py-1 sm:py-1.5' : 'py-1.5 sm:py-2.5'
          } ${
            isHighlighted
              ? 'bg-[#3ce7ff]/[0.08] ring-1 ring-[#3ce7ff]/35 px-1 sm:px-1.5'
              : 'px-0.5 sm:px-1'
          }`}
        >
        {/* Left Leg Badge (First Leg / Second Leg) for Double-Leg cards */}
        {showLegColumn ? (
          <div className="shrink-0 w-[60px] sm:w-[82px] flex flex-col items-start justify-center">
            {showThisLegLabel && (
              <span
                className={`w-full text-center rounded-full px-1.5 sm:px-2.5 py-0.5 text-[8.5px] sm:text-[10px] font-extrabold tracking-tight border shadow-sm leading-tight whitespace-nowrap ${
                  leg.legNumber === 1 ? firstLegTheme.pill : secondLegTheme.pill
                }`}
              >
                <span className="hidden sm:inline">
                  {leg.legNumber === 1 ? 'First Leg' : 'Second Leg'}
                </span>
                <span className="sm:hidden">{leg.legNumber === 1 ? '1st Leg' : '2nd Leg'}</span>
              </span>
            )}
            {settings.showMatchdayTagOnLegs && (
              <span
                className={`mt-0.5 pl-1 text-[7.5px] sm:text-[8.5px] font-mono leading-none ${
                  isHighlighted ? 'text-[#eaff28] font-bold' : 'text-[#8e9bd4]'
                }`}
              >
                MD {leg.fixture.matchday}
              </span>
            )}
          </div>
        ) : (
          isGroupStage && (
            <div className="shrink-0 hidden md:block">
              <span className="rounded border border-[#3ce7ff]/30 bg-[#040632] px-1.5 py-0.5 text-[8.5px] font-mono font-bold text-[#3ce7ff]">
                {leg.fixture.isKnockout
                  ? leg.fixture.knockoutStage === 'final'
                    ? 'Final'
                    : leg.fixture.stage?.split(' ')[0] || 'KO'
                  : `R${leg.fixture.round || leg.fixture.matchday}`}
              </span>
            </div>
          )
        )}

        {/* Team A - Score/VS - Team B */}
        <div
          className={`grid flex-1 min-w-0 grid-cols-[1fr_auto_1fr] items-center gap-1.5 sm:gap-2.5 md:gap-3.5 ${
            showLegColumn && settings.showConnectingBracket ? 'pl-2.5 sm:pl-3.5' : ''
          }`}
        >
          {/* Left Team (Team A) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (teamA && onSelectPlayer) onSelectPlayer(teamA);
            }}
            className="group/team flex items-center justify-end gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden cursor-pointer text-right rounded-lg p-0.5 focus:outline-none focus:ring-1 focus:ring-[#3ce7ff]"
            title={`View ${teamAName} (@${matchup.teamAUser}) Profile Card`}
          >
            <ClubIdentity
              name={teamAName}
              username={matchup.teamAUser}
              align="right"
              isWinner={isTeamAWinner}
              showUsername={settings.showPlayerUsernames}
              compact={isCompact}
            />
            <TeamAvatar
              src={teamA?.avatarUrl}
              name={teamAName}
              sizeClassName={logoSizeClass}
              highlighted={isTeamAWinner}
              className="group-hover/team:scale-105 group-hover/team:border-[#eaff28]"
            />
          </button>

          {/* Center Score / VS Pill */}
          <div className="flex flex-col items-center justify-center shrink-0">
            <ScoreBadge leg={leg} settings={settings} />
          </div>

          {/* Right Team (Team B) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (teamB && onSelectPlayer) onSelectPlayer(teamB);
            }}
            className="group/team flex items-center justify-start gap-1.5 sm:gap-2 min-w-0 flex-1 overflow-hidden cursor-pointer text-left rounded-lg p-0.5 focus:outline-none focus:ring-1 focus:ring-[#3ce7ff]"
            title={`View ${teamBName} (@${matchup.teamBUser}) Profile Card`}
          >
            <TeamAvatar
              src={teamB?.avatarUrl}
              name={teamBName}
              sizeClassName={logoSizeClass}
              highlighted={isTeamBWinner}
              className="group-hover/team:scale-105 group-hover/team:border-[#eaff28]"
            />
            <ClubIdentity
              name={teamBName}
              username={matchup.teamBUser}
              align="left"
              isWinner={isTeamBWinner}
              showUsername={settings.showPlayerUsernames}
              compact={isCompact}
            />
          </button>
        </div>

        {/* Admin Quick Edit/Score button per leg (compact icon on mobile, pill on desktop) */}
        {isAdmin && onSelectFixtureToRecord && (
          <div className="flex shrink-0 ml-0.5 sm:ml-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectFixtureToRecord(leg.fixture, leg.result);
              }}
              className="flex items-center justify-center gap-1 rounded-md bg-[#eaff28]/15 border border-[#eaff28]/50 px-1.5 md:px-2 py-1 text-[10px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#08104e] transition-colors cursor-pointer"
              title={`Record or edit MD ${leg.fixture.matchday} (${leg.fixture.home} vs ${leg.fixture.away})`}
              aria-label={`Record or edit MD ${leg.fixture.matchday}`}
            >
              <Edit3 className="h-2.5 w-2.5" />
              <span className="hidden md:inline">{leg.status === 'completed' ? 'Edit' : 'Score'}</span>
            </button>
          </div>
        )}
        </div>

        {/* Optional Admin Match Schedule / Reschedule Strip */}
        {hasScheduleMeta && legSchedule && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pb-1.5 px-2 text-[9px] font-mono">
            {legSchedule.status === 'rescheduled' && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-200">
                <CalendarClock className="h-2.5 w-2.5" />
                {legSchedule.rescheduledMatchday
                  ? `Rescheduled → MD ${legSchedule.rescheduledMatchday}`
                  : 'Rescheduled'}
              </span>
            )}
            {legSchedule.status === 'postponed' && (
              <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/45 bg-rose-500/15 px-1.5 py-0.5 font-bold text-rose-200">
                Postponed
              </span>
            )}
            {kickoffBadge && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#3ce7ff]/30 bg-[#060d4a] px-1.5 py-0.5 text-[#c5d0fa]">
                <CalendarClock className="h-2.5 w-2.5 text-[#3ce7ff]" />
                {kickoffBadge}
              </span>
            )}
            {legSchedule.venue && (
              <span className="inline-flex items-center gap-1 text-[#9aa8df] truncate max-w-[160px]">
                <MapPin className="h-2.5 w-2.5 text-[#3ce7ff] shrink-0" />
                <span className="truncate">{legSchedule.venue}</span>
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // Double-leg stacked matchup card
  if (matchup.isDoubleLeg) {
    return (
      <div className={`rounded-xl border transition-all overflow-hidden ${surfaceClasses}`}>
        <div className="flex items-stretch">
          {/* Main Double-Leg Rows with optional Vertical Bracket Connector */}
          <div
            className={`flex-1 min-w-0 flex items-stretch ${
              isCompact ? 'px-1.5 sm:px-2.5 py-1' : 'px-1.5 sm:px-3 py-1.5 sm:py-2'
            }`}
          >
            <div className="relative flex-1 min-w-0 flex flex-col divide-y divide-[#3ce7ff]/12">
              {settings.showConnectingBracket && showAnyLegColumn && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none flex flex-col items-center justify-between absolute left-[66px] sm:left-[92px] top-[20%] bottom-[20%] w-2"
                >
                  <span className={`h-[1.5px] w-2 ${firstLegTheme.bracketTop}/80 rounded-full`} />
                  <span
                    className={`w-[2px] flex-1 bg-gradient-to-b ${firstLegTheme.bracketFrom} via-[#60a5fa] ${secondLegTheme.bracketTo} rounded-full shadow-[0_0_8px_rgba(60,231,255,0.45)]`}
                  />
                  <span className={`h-[1.5px] w-2 ${secondLegTheme.bracketBottom}/80 rounded-full`} />
                </div>
              )}

              {matchup.legs.map((leg) => (
                <div key={leg.fixture.id}>{renderLegRow(leg, showAnyLegColumn)}</div>
              ))}
            </div>
          </div>

          {/* Right-hand Stacked Vertical Aggregate Score Column (non-interactive) */}
          <div
            aria-label={
              hasPlayedAnyLeg
                ? `Aggregate score: ${teamAName} ${aggFirstPlayer}, ${teamBName} ${aggSecondPlayer}`
                : 'Aggregate score pending'
            }
            title={
              hasPlayedAnyLeg
                ? `Aggregate: ${teamAName} ${aggFirstPlayer} - ${aggSecondPlayer} ${teamBName}`
                : 'Aggregate score pending (no leg played yet)'
            }
            className="shrink-0 w-[44px] sm:w-[54px] flex flex-col items-center justify-center border-l border-[#3ce7ff]/18 bg-gradient-to-b from-[#060d4c]/90 via-[#040836]/95 to-[#060d4c]/90 px-1 py-1.5 select-none"
          >
            <span className="text-[7.5px] sm:text-[8.5px] font-mono font-extrabold uppercase tracking-[0.14em] text-[#3ce7ff] leading-none mb-1.5">
              AGG
            </span>

            {/* First player's total aggregate goals (1st Leg + 2nd Leg) */}
            <span
              className={`font-sports text-xs sm:text-sm font-black leading-none tabular-nums ${
                !hasPlayedAnyLeg
                  ? 'text-[#7f8ec9]'
                  : aggFirstPlayer > aggSecondPlayer
                  ? 'text-[#eaff28]'
                  : aggFirstPlayer === aggSecondPlayer
                  ? 'text-white'
                  : 'text-[#a9b7eb]'
              }`}
            >
              {hasPlayedAnyLeg ? aggFirstPlayer : '-'}
            </span>

            {/* Thin horizontal middle divider */}
            <span
              aria-hidden="true"
              className="my-1.5 h-[1px] w-5 sm:w-6 bg-gradient-to-r from-transparent via-[#3ce7ff]/55 to-transparent"
            />

            {/* Second player's total aggregate goals (1st Leg + 2nd Leg) */}
            <span
              className={`font-sports text-xs sm:text-sm font-black leading-none tabular-nums ${
                !hasPlayedAnyLeg
                  ? 'text-[#7f8ec9]'
                  : aggSecondPlayer > aggFirstPlayer
                  ? 'text-[#eaff28]'
                  : aggFirstPlayer === aggSecondPlayer
                  ? 'text-white'
                  : 'text-[#a9b7eb]'
              }`}
            >
              {hasPlayedAnyLeg ? aggSecondPlayer : '-'}
            </span>
          </div>
        </div>

        {/* Optional Inline Broadcast Aggregate Strip for Double-Leg Matchups */}
        {showAggregateRibbon && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#3ce7ff]/18 bg-gradient-to-r from-[#071158]/90 via-[#0d1466]/85 to-[#1b115c]/90 px-3 py-1.5 text-[10.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="rounded-md border border-[#eaff28]/50 bg-[#eaff28]/15 px-1.5 py-0.5 font-sports text-[10px] font-black uppercase tracking-wider text-[#eaff28]">
                AGG {aggFirstPlayer} - {aggSecondPlayer}
              </span>
              <span className="font-semibold text-[#c5d0fa] truncate">
                {aggregateStatusText}
              </span>
            </div>
            <span className="text-[9.5px] font-mono text-[#8e9bd4] shrink-0">
              {matchup.completedCount}/{matchup.totalMatchesCount} legs played
            </span>
          </div>
        )}
      </div>
    );
  }

  // Single-leg matchup card (League Single, separate legs mode, Group Stage single, or Knockout)
  const singleLeg = matchup.legs[0];
  return (
    <div
      className={`rounded-xl border transition-all ${
        isCompact ? 'px-1.5 sm:px-2 py-0.5 sm:py-1' : 'px-1.5 sm:px-2.5 md:px-3.5 py-1 sm:py-1.5'
      } ${surfaceClasses}`}
    >
      <div className="flex items-center justify-between gap-1">
        <div className="flex-1 min-w-0">{renderLegRow(singleLeg, false)}</div>
      </div>

      {/* Optional Head-to-Head Compact Footer for Single-Leg Cards */}
      {headToHead && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#3ce7ff]/12 pt-1.5 px-1 text-[9.5px] font-mono">
          <span className="inline-flex items-center gap-1 font-bold uppercase text-[#3ce7ff]">
            <Swords className="h-2.5 w-2.5" />
            H2H
          </span>
          {headToHead.totalPlayed > 0 ? (
            <span className="text-[#c5d0fa]">
              {teamAName} {headToHead.teamAWins}W · {headToHead.draws}D · {headToHead.teamBWins}W {teamBName}{' '}
              <span className="text-[#eaff28]">
                ({headToHead.teamAGoals}-{headToHead.teamBGoals})
              </span>
            </span>
          ) : (
            <span className="text-[#8e9bd4]">First competitive meeting</span>
          )}
        </div>
      )}
    </div>
  );
};
