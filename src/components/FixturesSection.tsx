import React, { useState, useMemo, useEffect } from 'react';
import {
  Clock,
  Search,
  Swords,
  Lock,
  Unlock,
  Users,
} from 'lucide-react';
import {
  Fixture,
  MatchResult,
  Player,
  TournamentFormat,
  GroupStageConfig,
  TournamentSettings,
} from '../types/tournament';
import { MatchdayHistory, MatchdayFilter } from './MatchdayHistory';
import { KnockoutBracket } from './KnockoutBracket';
import { MatchupCard } from './MatchupCard';
import { filterRealMatchesOnly } from '../utils/groupStage';
import {
  MatchupGroup,
  buildMatchupGroups,
  filterMatchupGroups,
  summarizeMatchupGroups,
} from '../utils/fixtureGrouping';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  getCardSpacingClass,
  isDoubleLegGroupingActive,
} from '../utils/tournamentSettings';
import { FixturesLoadingSkeleton, SectionEmptyState } from './EsportsUI';

interface FixturesSectionProps {
  fixtures: Fixture[];
  results: MatchResult[];
  players: Player[];
  isAdmin: boolean;
  isLoading?: boolean;
  isRegistrationOpen?: boolean;
  tournamentFormat?: TournamentFormat;
  config?: GroupStageConfig;
  settings?: TournamentSettings;
  onSelectFixtureToRecord: (fixture: Fixture, existingResult?: MatchResult) => void;
  onDeleteResult: (resultId: string) => void;
  onNavigateToBracket?: () => void;
  onSelectPlayer?: (player: Player) => void;
  onToggleRegistration?: (ended?: boolean) => void;
}

interface MatchupSectionItem {
  key: string;
  title: string;
  centerLabel?: string;
  matchups: MatchupGroup[];
  matchupsCount: number;
  /** Exact individual matches belonging to the active filter in this section */
  matchingMatchesCount: number;
  /** Total individual legs displayed inside the matchup cards of this section */
  totalMatchesShown: number;
  rest?: string | null;
  isKnockout?: boolean;
  isDoubleLegSection?: boolean;
}

export const FixturesSection: React.FC<FixturesSectionProps> = ({
  fixtures: rawFixtures,
  results,
  players,
  isAdmin,
  isLoading = false,
  isRegistrationOpen = false,
  tournamentFormat = 'league_double',
  settings = DEFAULT_TOURNAMENT_SETTINGS,
  onSelectFixtureToRecord,
  onNavigateToBracket,
  onSelectPlayer,
  onToggleRegistration,
}) => {
  // CRITICAL: NEVER show placeholder matches or unknown matchups
  const realFixtures = useMemo(() => filterRealMatchesOnly(rawFixtures), [rawFixtures]);

  // Apply non-destructive visible matchday cap when configured by administrator
  const fixtures = useMemo(() => {
    if (settings.maxVisibleMatchdays === null) return realFixtures;
    return realFixtures.filter(
      (f) => f.isKnockout || f.matchday <= settings.maxVisibleMatchdays!
    );
  }, [realFixtures, settings.maxVisibleMatchdays]);

  // Upcoming matches are hidden while player registration is active and no matches played
  const isScheduleLocked = isRegistrationOpen && results.length === 0;

  const isKnockout =
    tournamentFormat === 'knockout' ||
    tournamentFormat === 'group_knockout' ||
    tournamentFormat === 'knockout_cup';
  const isGroupStage = tournamentFormat === 'group_stage';
  const groupingEnabled = isDoubleLegGroupingActive(settings);

  const totalMatchdays = useMemo(() => {
    const rawMax =
      fixtures.length > 0 ? Math.max(...fixtures.map((f) => f.matchday)) : 14;
    if (settings.maxVisibleMatchdays !== null) {
      return Math.min(rawMax, settings.maxVisibleMatchdays);
    }
    return rawMax;
  }, [fixtures, settings.maxVisibleMatchdays]);

  const [matchdayFilter, setMatchdayFilter] = useState<MatchdayFilter>(() => {
    if (settings.defaultFixtureView === 'past' && settings.enableMatchHistory !== false) return 'past';
    if (settings.defaultFixtureView === 'upcoming') return 'upcoming';
    if (settings.defaultFixtureView === 'active_matchday') {
      return settings.activeMatchday && settings.activeMatchday >= 1
        ? settings.activeMatchday
        : 1;
    }
    return 'all';
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showBracket, setShowBracket] = useState<boolean>(false);
  const [expandedAccordionId, setExpandedAccordionId] = useState<string | null>(null);

  const playerMap = useMemo(
    () => new Map<string, Player>(players.map((p) => [p.user, p])),
    [players]
  );

  // Build unified double-leg matchups without mutating any fixture or database record
  const allMatchups = useMemo(
    () =>
      buildMatchupGroups(fixtures, results, tournamentFormat, {
        enableDoubleLegGrouping: groupingEnabled,
        matchdayOrder: settings.matchdayOrder,
      }),
    [fixtures, results, tournamentFormat, groupingEnabled, settings.matchdayOrder]
  );

  // Sync default fixture view when admin updates defaultFixtureView, activeMatchday, or enableMatchHistory
  useEffect(() => {
    if (settings.defaultFixtureView === 'past' && settings.enableMatchHistory !== false) {
      setMatchdayFilter('past');
    } else if (settings.defaultFixtureView === 'upcoming') {
      setMatchdayFilter('upcoming');
    } else if (settings.defaultFixtureView === 'active_matchday') {
      const targetDay =
        settings.activeMatchday &&
        settings.activeMatchday >= 1 &&
        settings.activeMatchday <= totalMatchdays
          ? settings.activeMatchday
          : allMatchups.find((m) => m.upcomingCount > 0)?.primaryMatchday || 1;
      setMatchdayFilter(targetDay);
    } else {
      setMatchdayFilter('all');
    }
  }, [settings.defaultFixtureView, settings.activeMatchday, settings.enableMatchHistory, totalMatchdays]);

  useEffect(() => {
    if (settings.enableMatchHistory === false && matchdayFilter === 'past') {
      setMatchdayFilter('all');
    }
  }, [settings.enableMatchHistory, matchdayFilter]);

  // Reset single-accordion expanded card if behavior changes
  useEffect(() => {
    setExpandedAccordionId(null);
  }, [settings.expandableBehavior, settings.expandableMatchupCards]);

  const overallSummary = useMemo(() => summarizeMatchupGroups(allMatchups), [allMatchups]);

  const isAll = matchdayFilter === 'all';
  const isPastOnly = matchdayFilter === 'past';
  const isUpcomingOnly = matchdayFilter === 'upcoming';
  const isPostponedOnly = matchdayFilter === 'postponed';
  const isSingleDay = typeof matchdayFilter === 'number';
  const isGroupFilter = typeof matchdayFilter === 'string' && matchdayFilter.startsWith('group_');
  const isKnockoutFilter = typeof matchdayFilter === 'string' && matchdayFilter.startsWith('ko_');

  // Apply unified filter & search while preserving grouped double-leg cards and accurate individual match counts
  const filteredResult = useMemo(
    () => filterMatchupGroups(allMatchups, matchdayFilter, searchQuery, playerMap),
    [allMatchups, matchdayFilter, searchQuery, playerMap]
  );

  const filteredMatchups = filteredResult.matchups;

  // Counts for Group / Knockout summary line
  const groupMatchesCount = useMemo(() => fixtures.filter((f) => !f.isKnockout).length, [fixtures]);
  const knockoutMatchesCount = useMemo(() => fixtures.filter((f) => f.isKnockout).length, [fixtures]);
  const knockoutFixturesList = useMemo(() => fixtures.filter((f) => f.isKnockout), [fixtures]);

  // Helper to compute section-level individual match counts accurately
  const computeSectionCounts = (sectionMatchups: MatchupGroup[], selectedDay?: number) => {
    let totalMatchesShown = 0;
    let matchingMatchesCount = 0;
    let isDoubleLegSection = false;

    sectionMatchups.forEach((m) => {
      totalMatchesShown += m.totalMatchesCount;
      if (m.isDoubleLeg) isDoubleLegSection = true;
      if (isPastOnly) {
        matchingMatchesCount += m.completedCount;
      } else if (isUpcomingOnly) {
        matchingMatchesCount += m.upcomingCount;
      } else if (isPostponedOnly) {
        matchingMatchesCount += m.postponedCount;
      } else if (typeof selectedDay === 'number') {
        matchingMatchesCount += m.legs.filter((l) => l.fixture.matchday === selectedDay).length;
      } else {
        matchingMatchesCount += m.totalMatchesCount;
      }
    });

    return { totalMatchesShown, matchingMatchesCount, isDoubleLegSection };
  };

  // Section Grouping:
  // - Knockout mode: group by Knockout rounds
  // - Group Stage mode: group by Group A, Group B, ... then Knockout rounds
  // - League mode:
  //   - When a specific Matchday X is selected: show ONE Matchday X section with all matchups belonging to MD X
  //   - Otherwise (All / Past / Upcoming / Postponed): group strictly by primaryMatchday in chronological order so each matchup appears ONCE
  const groupedSections = useMemo<MatchupSectionItem[]>(() => {
    if (isKnockout) {
      const sections: MatchupSectionItem[] = [];
      const koStages: { type: string; title: string }[] = [
        { type: 'quarter_final', title: 'QUARTER-FINALS' },
        { type: 'semi_final', title: 'SEMI-FINALS' },
        { type: 'third_place', title: '3RD PLACE PLAYOFF 🥉' },
        { type: 'final', title: 'GRAND FINAL 🏆' },
      ];

      koStages.forEach((st) => {
        const stageMatchups = filteredMatchups.filter(
          (m) => m.isKnockout && m.knockoutStage === st.type
        );
        if (stageMatchups.length > 0) {
          const counts = computeSectionCounts(stageMatchups);
          sections.push({
            key: `ko-${st.type}`,
            title: st.title,
            centerLabel: counts.isDoubleLegSection ? 'Double Leg Knockout Tie' : 'Knockout Tie',
            matchups: stageMatchups,
            matchupsCount: stageMatchups.length,
            ...counts,
            isKnockout: true,
          });
        }
      });
      return sections;
    }

    if (!isGroupStage) {
      // Specific Matchday selected: show all matchup cards belonging to that matchday together
      if (typeof matchdayFilter === 'number') {
        if (filteredMatchups.length === 0) return [];
        const counts = computeSectionCounts(filteredMatchups, matchdayFilter);
        const dayRest = fixtures.find((f) => f.matchday === matchdayFilter)?.rest ?? null;
        return [
          {
            key: `md-${matchdayFilter}`,
            title: `Matchday ${matchdayFilter}`,
            centerLabel: counts.isDoubleLegSection ? 'Double Leg Matches' : undefined,
            matchups: filteredMatchups,
            matchupsCount: filteredMatchups.length,
            ...counts,
            rest: dayRest,
            isKnockout: false,
          },
        ];
      }

      // All / Past / Upcoming / Postponed: group once per matchup by chronological primaryMatchday
      const orderDir = settings.matchdayOrder === 'desc' ? -1 : 1;
      const primaryDays = Array.from(
        new Set(filteredMatchups.map((m) => m.primaryMatchday))
      ).sort((a, b) => (a - b) * orderDir);

      return primaryDays.map((day): MatchupSectionItem => {
        const dayMatchups = filteredMatchups.filter((m) => m.primaryMatchday === day);
        const counts = computeSectionCounts(dayMatchups);
        const returnDays = Array.from(
          new Set(
            dayMatchups.flatMap((m) => m.matchdays.filter((md) => md !== day))
          )
        ).sort((a, b) => a - b);

        let centerLabel: string | undefined;
        if (counts.isDoubleLegSection) {
          centerLabel =
            returnDays.length === 1
              ? `Double Leg Matches · Return MD ${returnDays[0]}`
              : 'Double Leg Matches';
        }

        return {
          key: `md-${day}`,
          title: `Matchday ${day}`,
          centerLabel,
          matchups: dayMatchups,
          matchupsCount: dayMatchups.length,
          ...counts,
          rest: fixtures.find((f) => f.matchday === day)?.rest ?? null,
          isKnockout: false,
        };
      });
    }

    // Group Stage Mode
    const sections: MatchupSectionItem[] = [];
    const groupLetters = Array.from(
      new Set(filteredMatchups.filter((m) => !m.isKnockout && m.group).map((m) => m.group!))
    ).sort();

    groupLetters.forEach((letter) => {
      const grpMatchups = filteredMatchups.filter((m) => !m.isKnockout && m.group === letter);
      if (grpMatchups.length > 0) {
        const counts = computeSectionCounts(grpMatchups);
        sections.push({
          key: `group-${letter}`,
          title: `GROUP ${letter}`,
          centerLabel: counts.isDoubleLegSection ? 'Double Leg Group Stage' : 'Round-Robin',
          matchups: grpMatchups,
          matchupsCount: grpMatchups.length,
          ...counts,
          isKnockout: false,
        });
      }
    });

    const koStages: { type: string; title: string }[] = [
      { type: 'quarter_final', title: 'QUARTER-FINALS' },
      { type: 'semi_final', title: 'SEMI-FINALS' },
      { type: 'third_place', title: '3RD PLACE PLAYOFF' },
      { type: 'final', title: 'GRAND FINAL 🏆' },
    ];

    koStages.forEach((st) => {
      const stageMatchups = filteredMatchups.filter(
        (m) => m.isKnockout && m.knockoutStage === st.type
      );
      if (stageMatchups.length > 0) {
        const counts = computeSectionCounts(stageMatchups);
        sections.push({
          key: `ko-${st.type}`,
          title: st.title,
          centerLabel: counts.isDoubleLegSection ? 'Double Leg Playoff' : 'Knockout Playoff',
          matchups: stageMatchups,
          matchupsCount: stageMatchups.length,
          ...counts,
          isKnockout: true,
        });
      }
    });

    return sections;
  }, [
    isKnockout,
    isGroupStage,
    matchdayFilter,
    filteredMatchups,
    fixtures,
    isPastOnly,
    isUpcomingOnly,
    isPostponedOnly,
    settings.matchdayOrder,
  ]);

  const pluralize = (count: number, singular: string, plural: string) =>
    `${count} ${count === 1 ? singular : plural}`;

  // Clear section right-hand badge distinguishing individual matches vs matchups (respects visibility settings)
  const formatSectionCountPill = (section: MatchupSectionItem): string | null => {
    const parts: string[] = [];

    if (isPastOnly) {
      if (settings.showCompletedMatches) {
        parts.push(pluralize(section.matchingMatchesCount, 'Completed', 'Completed'));
      }
      if (section.isDoubleLegSection && settings.showTotalMatchups) {
        parts.push(pluralize(section.matchupsCount, 'Matchup', 'Matchups'));
      }
    } else if (isUpcomingOnly) {
      if (settings.showUpcomingMatches) {
        parts.push(pluralize(section.matchingMatchesCount, 'Upcoming', 'Upcoming'));
      }
      if (section.isDoubleLegSection && settings.showTotalMatchups) {
        parts.push(pluralize(section.matchupsCount, 'Matchup', 'Matchups'));
      }
    } else if (isPostponedOnly) {
      if (settings.showIndividualMatches) {
        parts.push(pluralize(section.matchingMatchesCount, 'Postponed', 'Postponed'));
      }
      if (section.isDoubleLegSection && settings.showTotalMatchups) {
        parts.push(pluralize(section.matchupsCount, 'Matchup', 'Matchups'));
      }
    } else {
      if (settings.showIndividualMatches) {
        parts.push(pluralize(section.totalMatchesShown, 'Match', 'Matches'));
      }
      if (section.isDoubleLegSection && settings.showTotalMatchups) {
        parts.push(pluralize(section.matchupsCount, 'Matchup', 'Matchups'));
      }
    }

    return parts.length > 0 ? parts.join(' · ') : null;
  };

  const showSummaryBar =
    isScheduleLocked ||
    settings.showIndividualMatches ||
    settings.showTotalMatchups ||
    settings.showCompletedMatches ||
    settings.showUpcomingMatches ||
    settings.showMatchdayStatistics;

  const summaryRightBadge = useMemo(() => {
    if (isScheduleLocked) return `${players.length} Competitors Enlisted`;
    const parts: string[] = [];
    if (overallSummary.hasDoubleLegMatchups && settings.showTotalMatchups) {
      parts.push(pluralize(filteredResult.matchupsCount, 'Matchup', 'Matchups'));
    }
    if (settings.showIndividualMatches) {
      parts.push(
        pluralize(
          filteredResult.matchingIndividualMatchesCount,
          overallSummary.hasDoubleLegMatchups ? 'Match' : 'Real Match',
          overallSummary.hasDoubleLegMatchups ? 'Matches' : 'Real Matches'
        )
      );
    }
    return parts.join(' · ');
  }, [
    isScheduleLocked,
    players.length,
    overallSummary.hasDoubleLegMatchups,
    settings.showTotalMatchups,
    settings.showIndividualMatches,
    filteredResult.matchupsCount,
    filteredResult.matchingIndividualMatchesCount,
  ]);

  return (
    <section
      id="fixtures"
      className="py-5 sm:py-7 border-b border-[#3ce7ff]/20 scroll-mt-[72px] w-full px-2.5 sm:px-4"
    >
      <div className="mx-auto max-w-6xl">
        {/* Title Header */}
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.18em] uppercase text-[#3ce7ff]">
              {isKnockout
                ? 'Knockout Fixtures & Bracket Ties'
                : isGroupStage
                ? 'Group Stage Fixtures & Playoffs'
                : overallSummary.hasDoubleLegMatchups
                ? 'Double-Leg Match Schedule'
                : 'Match Schedule'}
            </p>
            <h2 className="font-efootball-stencil mt-0.5 text-xl sm:text-3xl text-white font-bold">
              {isKnockout ? 'Knockout Fixtures' : isGroupStage ? 'Tournament Fixtures' : 'Match Fixtures'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {/* Knockout Bracket Toggle Button */}
            {isGroupStage && knockoutFixturesList.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBracket((prev) => !prev)}
                className={`min-h-[40px] flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-sports font-bold tracking-wider transition-all cursor-pointer ${
                  showBracket
                    ? 'border-[#eaff28] bg-[#eaff28] text-[#050842] shadow-[0_4px_14px_rgba(234,255,40,0.35)]'
                    : 'border-[#3ce7ff]/45 bg-[#081260] text-white hover:border-[#eaff28]'
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                <span>{showBracket ? 'Hide Bracket' : 'View Playoff Bracket'}</span>
              </button>
            )}

            {/* Search Bar */}
            <div className="relative flex-1 sm:flex-initial sm:w-64 md:w-80">
              <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3ce7ff]/80" />
              <input
                id="schedule-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team or player..."
                className="min-h-[40px] w-full rounded-xl border border-[#3ce7ff]/35 bg-[#060b4a]/90 py-2 pl-9 pr-3 text-xs text-white placeholder-[#8e9bd4] focus:border-[#eaff28] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>

      {/* Bracket View (if toggled) */}
      {isGroupStage && showBracket && knockoutFixturesList.length > 0 && (
        <KnockoutBracket
          knockoutFixtures={knockoutFixturesList}
          results={results}
          playerMap={playerMap}
          onSelectFixture={(f, r) => {
            if (isAdmin) onSelectFixtureToRecord(f, r);
          }}
          onSelectPlayer={onSelectPlayer}
        />
      )}

      {/* Dedicated Navigator */}
      <MatchdayHistory
        totalMatchdays={totalMatchdays}
        currentFilter={matchdayFilter}
        fixtures={fixtures}
        results={results}
        tournamentFormat={tournamentFormat}
        settings={settings}
        onSelectFilter={(filter) => setMatchdayFilter(filter)}
        onNavigateToBracket={onNavigateToBracket}
      />

      {/* Summary line: Clearly distinguishes individual matches vs grouped matchups */}
      {showSummaryBar && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-none sm:rounded-xl border-x-0 sm:border-x border-y border-[#3ce7ff]/20 bg-[#071056]/60 px-3 md:px-4 py-2 md:py-2.5 text-xs text-[#b9c4f0] w-full">
          <span>
            {isScheduleLocked ? (
              <span className="text-[#eaff28] font-bold">
                Upcoming matches confidential · Revealed after registration concludes
              </span>
            ) : isGroupStage ? (
              isAll ? (
                knockoutMatchesCount > 0
                  ? `${groupMatchesCount} group matches · ${knockoutMatchesCount} knockout matches (${overallSummary.totalMatches} total matches · ${overallSummary.totalMatchups} matchups)`
                  : `${groupMatchesCount} group matches (${overallSummary.totalMatchups} matchups across all groups)`
              ) : isPastOnly ? (
                `Past Games · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'completed match', 'completed matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
              ) : isUpcomingOnly ? (
                `Upcoming Matches · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'pending match', 'pending matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
              ) : isPostponedOnly ? (
                `Postponed · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'postponed match', 'postponed matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
              ) : isGroupFilter ? (
                `GROUP ${(matchdayFilter as string).replace('group_', '')} · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')} (${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')})`
              ) : isKnockoutFilter ? (
                `${pluralize(filteredResult.matchingIndividualMatchesCount, 'knockout match', 'knockout matches')} (${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')})`
              ) : (
                `Showing ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
              )
            ) : isAll ? (
              overallSummary.hasDoubleLegMatchups
                ? `All Fixtures · ${pluralize(filteredResult.matchupsCount, 'unique matchup', 'unique matchups')} · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'individual match', 'individual matches')} across ${totalMatchdays} matchdays`
                : `All Fixtures · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')} across ${totalMatchdays} matchdays`
            ) : isPastOnly ? (
              `Past Games · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'completed match', 'completed matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
            ) : isUpcomingOnly ? (
              `Upcoming Matches · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'upcoming match', 'upcoming matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
            ) : isPostponedOnly ? (
              `Postponed · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'postponed match', 'postponed matches')} across ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')}`
            ) : isSingleDay ? (
              filteredResult.totalLegsInShownMatchups > filteredResult.matchingIndividualMatchesCount
                ? `Matchday ${matchdayFilter} · ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')} · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')} on MD ${matchdayFilter} (${filteredResult.totalLegsInShownMatchups} total legs shown)`
                : `Matchday ${matchdayFilter} · ${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')} · ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')}`
            ) : (
              `Showing ${pluralize(filteredResult.matchingIndividualMatchesCount, 'match', 'matches')} (${pluralize(filteredResult.matchupsCount, 'matchup', 'matchups')})`
            )}
          </span>

          {summaryRightBadge && (
            <span className="text-[10px] uppercase font-bold text-[#3ce7ff] font-mono">
              {summaryRightBadge}
            </span>
          )}
        </div>
      )}

      {/* Fixtures List: Grouped Double-Leg Matchup Cards */}
      <div className="mt-3 overflow-hidden rounded-2xl esports-panel w-full">
        {isLoading ? (
          <FixturesLoadingSkeleton />
        ) : isScheduleLocked ? (
          <div className="p-6 sm:p-10 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(60,231,255,0.1)_0%,transparent_70%)] pointer-events-none" />
            <div className="relative z-10 max-w-xl mx-auto flex flex-col items-center">
              <div className="flex h-16 w-16 sm:h-18 sm:w-18 items-center justify-center rounded-2xl border border-[#3ce7ff]/55 bg-gradient-to-br from-[#0c1a7a] to-[#1c105e] text-[#3ce7ff] shadow-[0_0_30px_rgba(60,231,255,0.28)]">
                <Lock className="h-8 w-8 text-[#3ce7ff]" />
              </div>

              <p className="mt-4 text-xs font-mono font-bold uppercase tracking-wider text-emerald-300">
                Registration Open · {players.length} Competitors Enlisted
              </p>

              <h3 className="font-efootball-stencil mt-2 text-xl sm:text-2xl font-bold text-white tracking-wide text-balance">
                Upcoming Matches Locked During Registration
              </h3>

              <p className="mt-2 text-xs sm:text-sm text-[#c5d0fa] font-efootball leading-relaxed">
                Player registration is active. Match pairings and kickoff schedules are revealed immediately after registration concludes.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="#registered-players"
                  className="min-h-[44px] flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3ce7ff] to-[#6366f1] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-[#050842] shadow-[0_8px_20px_rgba(60,231,255,0.28)] hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <Users className="h-4 w-4" />
                  <span>View Registered Teams ({players.length})</span>
                </a>

                {isAdmin && onToggleRegistration && (
                  <button
                    type="button"
                    onClick={() => onToggleRegistration(true)}
                    className="min-h-[44px] flex items-center gap-2 rounded-xl border border-[#eaff28]/60 bg-[#eaff28]/15 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#050842] transition-all cursor-pointer"
                  >
                    <Unlock className="h-4 w-4" />
                    <span>End Registration &amp; Reveal Matches</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : groupedSections.length > 0 ? (
          <div className="divide-y divide-[#3ce7ff]/15">
            {groupedSections.map((section) => {
              const countPill = formatSectionCountPill(section);
              return (
                <div key={section.key} className="p-2.5 sm:p-4">
                  {/* Section Header Bar */}
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3ce7ff]/20 bg-gradient-to-r from-[#070e52]/95 via-[#0d125c]/95 to-[#161058]/95 px-3 sm:px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-sports text-xs sm:text-sm font-bold tracking-wide ${
                          section.isKnockout ? 'text-[#eaff28]' : 'text-[#eaff28]'
                        }`}
                      >
                        {section.title}
                      </span>
                      {settings.showRestingPlayer && !isGroupStage && section.rest && (
                        <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-[#b9c4f0]">
                          <span aria-hidden="true" className="text-[#3ce7ff]/50">·</span>
                          <span>Bye:</span>
                          <strong className="text-[#3ce7ff]">{section.rest}</strong>
                        </span>
                      )}
                    </div>

                    {section.centerLabel && (
                      <span className="text-[11px] sm:text-xs font-semibold text-[#d2dcff] tracking-wide">
                        {section.centerLabel}
                      </span>
                    )}

                    {countPill && (
                      <span className="text-[10.5px] sm:text-[11px] font-mono font-bold text-[#c4b5fd] tabular-nums">
                        {countPill}
                      </span>
                    )}
                  </div>

                  {settings.showRestingPlayer && !isGroupStage && section.rest && (
                    <div className="md:hidden mb-2 px-1 text-[11px] text-[#b9c4f0]">
                      Resting this matchday: <strong className="text-[#eaff28]">{section.rest}</strong>
                    </div>
                  )}

                  <div className={getCardSpacingClass(settings.cardSpacing)}>
                    {section.matchups.map((matchup) => (
                      <MatchupCard
                        key={matchup.id}
                        matchup={matchup}
                        playerMap={playerMap}
                        allResults={results}
                        isAdmin={isAdmin}
                        isGroupStage={isGroupStage}
                        highlightedMatchday={isSingleDay ? (matchdayFilter as number) : null}
                        settings={settings}
                        controlledExpanded={
                          settings.expandableBehavior === 'single_accordion'
                            ? expandedAccordionId === matchup.id
                            : undefined
                        }
                        onToggleExpand={
                          settings.expandableBehavior === 'single_accordion'
                            ? (id) =>
                                setExpandedAccordionId((prev) => (prev === id ? null : id))
                            : undefined
                        }
                        onSelectFixtureToRecord={onSelectFixtureToRecord}
                        onSelectPlayer={onSelectPlayer}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : players.length === 0 ? (
          <div className="p-3 sm:p-4">
            <SectionEmptyState
              icon={<Clock className="h-7 w-7" />}
              title="Match Starts Soon"
              description="Official schedule, double-leg pairings, and kickoff windows will appear here as soon as tournament teams are registered."
            />
          </div>
        ) : (
          <div className="p-3 sm:p-4">
            <SectionEmptyState
              icon={<Search className="h-6 w-6" />}
              title={
                searchQuery.trim()
                  ? `No matches found for "${searchQuery.trim()}"`
                  : isPastOnly
                  ? 'No Completed Games Yet'
                  : isUpcomingOnly
                  ? 'All Fixtures Completed'
                  : 'No Fixtures in This View'
              }
              description={
                searchQuery.trim()
                  ? 'Try searching by another club name or player handle, or reset the active filter.'
                  : isPastOnly
                  ? 'Recorded match scores will appear here as soon as games are played and published.'
                  : isUpcomingOnly
                  ? 'Every scheduled leg has been completed. Switch to Past Games or All Fixtures to review results.'
                  : 'Switch back to All Fixtures to view the complete tournament schedule.'
              }
              actionLabel="Show All Fixtures"
              onAction={() => {
                setMatchdayFilter('all');
                setSearchQuery('');
              }}
              secondaryLabel={searchQuery.trim() ? 'Clear Search' : undefined}
              onSecondaryAction={searchQuery.trim() ? () => setSearchQuery('') : undefined}
            />
          </div>
        )}
      </div>
      </div>
    </section>
  );
};
