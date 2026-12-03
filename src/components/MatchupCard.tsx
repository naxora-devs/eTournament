import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  CheckCircle2,
  Calendar,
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
  controlledExpanded,
  onToggleExpand,
  onSelectFixtureToRecord,
  onSelectPlayer,
}) => {
  const [localExpanded, setLocalExpanded] = useState(
    settings.expandableMatchupCards && settings.expandableBehavior === 'expanded_by_default'
  );

  // Keep default expansion state in sync when administrator updates expandableBehavior
  useEffect(() => {
    if (!settings.expandableMatchupCards) {
      setLocalExpanded(false);
    } else if (settings.expandableBehavior === 'expanded_by_default') {
      setLocalExpanded(true);
    } else if (settings.expandableBehavior === 'collapsed') {
      setLocalExpanded(false);
    }
  }, [settings.expandableMatchupCards, settings.expandableBehavior]);

  const isExpanded =
    settings.expandableMatchupCards &&
    (settings.expandableBehavior === 'single_accordion' && controlledExpanded !== undefined
      ? controlledExpanded
      : localExpanded);

  const handleToggleExpand = () => {
    if (!settings.expandableMatchupCards) return;
    if (settings.expandableBehavior === 'single_accordion' && onToggleExpand) {
      onToggleExpand(matchup.id);
    } else {
      setLocalExpanded((prev) => !prev);
    }
  };

  const teamA = playerMap.get(matchup.teamAUser);
  const teamB = playerMap.get(matchup.teamBUser);
  const teamAName = teamA?.team || matchup.teamAUser;
  const teamBName = teamB?.team || matchup.teamBUser;

  const hasPostponedLeg = matchup.postponedCount > 0;
  const isPartiallyPlayed =
    matchup.isDoubleLeg && matchup.completedCount === 1 && matchup.upcomingCount === 1;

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

  const showAggregateRibbon =
    matchup.isDoubleLeg &&
    settings.enableDoubleLegAggregate === true &&
    matchup.completedCount > 0;

  const aggregateStatusText = useMemo(() => {
    if (!showAggregateRibbon) return '';
    const isFinalized = matchup.completedCount >= matchup.totalMatchesCount;
    if (matchup.aggregateA > matchup.aggregateB) {
      return isFinalized ? `${teamAName} wins on agg` : `${teamAName} leads`;
    }
    if (matchup.aggregateB > matchup.aggregateA) {
      return isFinalized ? `${teamBName} wins on agg` : `${teamBName} leads`;
    }
    return isFinalized ? 'Level on aggregate' : 'All square';
  }, [showAggregateRibbon, matchup.completedCount, matchup.totalMatchesCount, matchup.aggregateA, matchup.aggregateB, teamAName, teamBName]);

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

        {/* Desktop Admin Quick Edit/Score button per leg */}
        {isAdmin && onSelectFixtureToRecord && (
          <div className="hidden md:flex shrink-0 ml-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectFixtureToRecord(leg.fixture, leg.result);
              }}
              className="flex items-center gap-1 rounded-md bg-[#eaff28]/15 border border-[#eaff28]/50 px-2 py-1 text-[10px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#08104e] transition-colors cursor-pointer"
              title={`Record or edit MD ${leg.fixture.matchday} (${leg.fixture.home} vs ${leg.fixture.away})`}
            >
              <Edit3 className="h-2.5 w-2.5" />
              <span>{leg.status === 'completed' ? 'Edit' : 'Score'}</span>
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

          {/* Expandable Chevron Button (44px+ touch target, hidden if expandableMatchupCards is disabled) */}
          {settings.expandableMatchupCards && (
            <button
              type="button"
              onClick={handleToggleExpand}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? 'Hide matchup leg details' : 'Show matchup leg details'}
              className="shrink-0 min-w-[40px] sm:min-w-[46px] flex flex-col items-center justify-center gap-1 border-l border-[#3ce7ff]/15 bg-[#040736]/55 text-[#b9c4f0] hover:bg-[#3ce7ff]/14 hover:text-[#eaff28] active:bg-[#3ce7ff]/20 transition-colors cursor-pointer px-1"
              title={isExpanded ? 'Collapse details' : 'View matchday details, home/away & aggregate'}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4 text-[#eaff28]" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
              {isPartiallyPlayed && (
                <span
                  className="text-[7px] font-mono font-bold text-[#eaff28] leading-none"
                  title="1 leg completed · 1 leg upcoming"
                >
                  1/2
                </span>
              )}
            </button>
          )}
        </div>

        {/* Optional Inline Broadcast Aggregate Strip for Double-Leg Matchups */}
        {showAggregateRibbon && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#3ce7ff]/18 bg-gradient-to-r from-[#071158]/90 via-[#0d1466]/85 to-[#1b115c]/90 px-3 py-1.5 text-[10.5px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="rounded-md border border-[#eaff28]/50 bg-[#eaff28]/15 px-1.5 py-0.5 font-sports text-[10px] font-black uppercase tracking-wider text-[#eaff28]">
                AGG {matchup.aggregateA} - {matchup.aggregateB}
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

        {/* Expandable Details Drawer */}
        {isExpanded && (
          <div className="border-t border-[#3ce7ff]/20 bg-[#040736]/90 px-2.5 sm:px-4 py-2.5 text-[11px] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#3ce7ff]/12">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#8e9bd4]">
                  Tie Summary
                </span>
                {matchup.completedCount > 0 ? (
                  settings.enableDoubleLegAggregate ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[#eaff28]/40 bg-[#eaff28]/10 px-2 py-0.5 font-sports text-[11px] font-black text-[#eaff28]">
                      <span>Aggregate:</span>
                      <span>
                        {matchup.aggregateA} - {matchup.aggregateB}
                      </span>
                      <span className="text-[9px] font-mono font-normal text-[#b9c4f0]">
                        ({matchup.completedCount}/{matchup.totalMatchesCount} played)
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>
                        {matchup.completedCount}/{matchup.totalMatchesCount} legs completed
                      </span>
                    </span>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-md border border-[#3ce7ff]/30 bg-[#071360] px-2 py-0.5 text-[10px] font-mono text-[#3ce7ff]">
                    <Clock className="h-3 w-3" />
                    <span>Both legs upcoming</span>
                  </span>
                )}
              </div>

              <span className="text-[10px] font-mono text-[#3ce7ff]">
                {matchup.matchdays.length > 1
                  ? `Matchdays ${matchup.matchdays.join(' & ')}`
                  : `Matchday ${matchup.primaryMatchday}`}
              </span>
            </div>

            {/* Optional Head-to-Head Summary Bar inside expanded double-leg card */}
            {headToHead && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-400/30 bg-[#081154]/85 px-2.5 py-1.5 text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[#3ce7ff]">
                  <Swords className="h-3 w-3" />
                  Head-to-Head
                </span>
                {headToHead.totalPlayed > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[#c5d0fa]">
                    <span>
                      <strong className="text-white">{teamAName}</strong> {headToHead.teamAWins}W
                    </span>
                    <span className="text-[#8e9bd4]">·</span>
                    <span>{headToHead.draws}D</span>
                    <span className="text-[#8e9bd4]">·</span>
                    <span>
                      {headToHead.teamBWins}W <strong className="text-white">{teamBName}</strong>
                    </span>
                    <span className="rounded bg-[#040732] border border-[#3ce7ff]/25 px-1.5 py-0.5 text-[9.5px] text-[#eaff28]">
                      Goals {headToHead.teamAGoals}-{headToHead.teamBGoals}
                    </span>
                  </div>
                ) : (
                  <span className="font-mono text-[#8e9bd4]">First competitive meeting</span>
                )}
              </div>
            )}

            <div className="grid gap-1.5 sm:grid-cols-2">
              {matchup.legs.map((leg) => {
                const origHome = playerMap.get(leg.fixture.home)?.team || leg.fixture.home;
                const origAway = playerMap.get(leg.fixture.away)?.team || leg.fixture.away;

                return (
                  <div
                    key={leg.fixture.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#3ce7ff]/18 bg-[#070d4a]/80 px-2.5 py-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold text-white ${
                            leg.legNumber === 1 ? firstLegTheme.solid : secondLegTheme.solid
                          }`}
                        >
                          {leg.legNumber === 1 ? 'First Leg' : 'Second Leg'}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-bold text-[#3ce7ff]">
                          <Calendar className="h-2.5 w-2.5" />
                          MD {leg.fixture.matchday}
                        </span>
                        {leg.status === 'completed' ? (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-mono font-bold text-emerald-400">
                            <CheckCircle2 className="h-2.5 w-2.5" />
                            FT ({leg.result?.home_score}-{leg.result?.away_score})
                          </span>
                        ) : leg.status === 'postponed' ? (
                          <span className="text-[9px] font-mono font-bold text-amber-300">
                            Postponed
                          </span>
                        ) : (
                          <span className="text-[9px] font-mono text-[#8e9bd4]">Upcoming</span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#b9c4f0] truncate">
                        Home: <strong className="text-white">{origHome}</strong> · Away:{' '}
                        <strong className="text-white">{origAway}</strong>
                      </p>
                      {leg.result?.venue && (
                        <p className="inline-flex items-center gap-1 text-[9px] font-mono text-[#8e9bd4]">
                          <MapPin className="h-2.5 w-2.5 text-[#3ce7ff]" />
                          <span>{leg.result.venue}</span>
                        </p>
                      )}
                      {settings.enableMatchScheduling &&
                        settings.fixtureSchedules?.[leg.fixture.id]?.note && (
                          <p className="text-[9.5px] text-amber-200/90 italic">
                            Note: {settings.fixtureSchedules[leg.fixture.id].note}
                          </p>
                        )}
                    </div>

                    {isAdmin && onSelectFixtureToRecord && (
                      <button
                        type="button"
                        onClick={() => onSelectFixtureToRecord(leg.fixture, leg.result)}
                        className="shrink-0 min-h-[32px] flex items-center gap-1 rounded-lg bg-[#eaff28]/15 border border-[#eaff28]/50 px-2.5 py-1 text-[10px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#08104e] transition-colors cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>{leg.status === 'completed' ? 'Edit' : 'Score'}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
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

        {/* Mobile Admin Quick Action for single-leg card */}
        {isAdmin && onSelectFixtureToRecord && (
          <div className="md:hidden shrink-0 ml-1">
            <button
              type="button"
              onClick={() => onSelectFixtureToRecord(singleLeg.fixture, singleLeg.result)}
              className="flex items-center justify-center min-h-[32px] min-w-[32px] rounded-lg bg-[#eaff28]/15 border border-[#eaff28]/50 px-2 py-1 text-[10px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#08104e] transition-colors cursor-pointer"
              title="Edit Score"
            >
              <Edit3 className="h-3 w-3" />
            </button>
          </div>
        )}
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
