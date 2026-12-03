import React, { useRef, useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Filter,
  Flame,
  Layers,
  Swords,
  Trophy,
} from 'lucide-react';
import { Fixture, MatchResult, TournamentFormat, TournamentSettings } from '../types/tournament';
import {
  buildMatchupGroups,
  summarizeMatchupGroups,
} from '../utils/fixtureGrouping';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  isDoubleLegGroupingActive,
} from '../utils/tournamentSettings';

export type MatchdayFilter = 'all' | 'past' | 'upcoming' | 'postponed' | number | string;

interface MatchdayHistoryProps {
  totalMatchdays: number;
  currentFilter: MatchdayFilter;
  fixtures: Fixture[];
  results: MatchResult[];
  tournamentFormat?: TournamentFormat;
  settings?: TournamentSettings;
  onSelectFilter: (filter: MatchdayFilter) => void;
  onNavigateToBracket?: () => void;
}

export const MatchdayHistory: React.FC<MatchdayHistoryProps> = ({
  totalMatchdays,
  currentFilter,
  fixtures,
  results,
  tournamentFormat = 'league_double',
  settings = DEFAULT_TOURNAMENT_SETTINGS,
  onSelectFilter,
  onNavigateToBracket,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isGroupStage = tournamentFormat === 'group_stage';
  const groupingEnabled = isDoubleLegGroupingActive(settings);

  // Derive exact individual match counts and matchup counts from shared grouping engine
  const matchupGroups = useMemo(
    () =>
      buildMatchupGroups(fixtures, results, tournamentFormat, {
        enableDoubleLegGrouping: groupingEnabled,
        matchdayOrder: settings.matchdayOrder,
      }),
    [fixtures, results, tournamentFormat, groupingEnabled, settings.matchdayOrder]
  );

  const summary = useMemo(() => summarizeMatchupGroups(matchupGroups), [matchupGroups]);

  const {
    totalMatches,
    totalMatchups,
    completedMatches,
    postponedMatches,
    upcomingMatches,
    hasDoubleLegMatchups,
  } = summary;

  // Unique groups in fixtures (Group A, Group B, Group C...)
  const groupList = useMemo(() => {
    const set = new Set<string>();
    fixtures.forEach((f) => {
      if (f.group) set.add(f.group);
    });
    return Array.from(set).sort();
  }, [fixtures]);

  // Existing knockout stages with real known players in fixtures
  const existingKnockoutStages = useMemo(() => {
    const stageMap: { id: string; name: string; count: number }[] = [];
    const qf = fixtures.filter((f) => f.knockoutStage === 'quarter_final');
    if (qf.length > 0) stageMap.push({ id: 'ko_quarter_final', name: 'Quarter-finals', count: qf.length });

    const sf = fixtures.filter((f) => f.knockoutStage === 'semi_final');
    if (sf.length > 0) stageMap.push({ id: 'ko_semi_final', name: 'Semi-finals', count: sf.length });

    const third = fixtures.filter((f) => f.knockoutStage === 'third_place');
    if (third.length > 0) stageMap.push({ id: 'ko_third_place', name: '3rd Place', count: third.length });

    const fin = fixtures.filter((f) => f.knockoutStage === 'final');
    if (fin.length > 0) stageMap.push({ id: 'ko_final', name: 'Final', count: fin.length });

    return stageMap;
  }, [fixtures]);

  // Calculate exact individual match & matchup stats for each matchday from matchupGroups
  const { matchdayStats, autoNextDay } = useMemo(() => {
    const ascendingList = Array.from({ length: totalMatchdays }, (_, i) => {
      const day = i + 1;
      const dayMatchups = matchupGroups.filter((m) => m.matchdays.includes(day));
      const dayMatchupsCount = dayMatchups.length;
      let dayTotal = 0;
      let dayCompleted = 0;
      let dayPostponed = 0;

      dayMatchups.forEach((m) => {
        m.legs.forEach((leg) => {
          if (leg.fixture.matchday !== day) return;
          dayTotal += 1;
          if (leg.status === 'completed') {
            dayCompleted += 1;
          } else if (leg.status === 'postponed') {
            dayPostponed += 1;
          }
        });
      });

      const isFullyPlayed = dayTotal > 0 && dayCompleted === dayTotal;
      const isPartiallyPlayed = dayCompleted > 0 && dayCompleted < dayTotal;
      const isUpcoming = dayCompleted === 0 && dayPostponed === 0;

      return {
        day,
        dayTotal,
        dayMatchupsCount,
        dayCompleted,
        dayPostponed,
        isFullyPlayed,
        isPartiallyPlayed,
        isUpcoming,
      };
    });

    // Always detect earliest unfinished matchday in ascending chronological order
    const detectedNextDay =
      ascendingList.find((s) => !s.isFullyPlayed)?.day || 1;

    return {
      matchdayStats:
        settings.matchdayOrder === 'desc'
          ? [...ascendingList].reverse()
          : ascendingList,
      autoNextDay: detectedNextDay,
    };
  }, [totalMatchdays, matchupGroups, settings.matchdayOrder]);

  const nextActiveDay =
    settings.activeMatchday !== null &&
    settings.activeMatchday >= 1 &&
    settings.activeMatchday <= totalMatchdays
      ? settings.activeMatchday
      : autoNextDay;

  const headerSubtitle = useMemo(() => {
    if (isGroupStage) {
      return 'Filter by groups, active knockout stages, or past and upcoming games';
    }
    const parts: string[] = [];
    if (hasDoubleLegMatchups && settings.showTotalMatchups) {
      parts.push(`${totalMatchups} double-leg matchups`);
    } else if (settings.showTotalMatchups) {
      parts.push(`${totalMatchups} matchups`);
    }
    if (settings.showIndividualMatches) {
      parts.push(`${totalMatches} individual matches`);
    }
    if (parts.length > 0) {
      return parts.join(' · ');
    }
    return 'Filter past results, upcoming matches, or toggle specific matchdays';
  }, [
    isGroupStage,
    hasDoubleLegMatchups,
    settings.showTotalMatchups,
    settings.showIndividualMatches,
    totalMatchups,
    totalMatches,
  ]);

  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: -220, behavior: 'smooth' });
    }
  };

  const scrollRight = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollBy({ left: 220, behavior: 'smooth' });
    }
  };

  return (
    <div className="rounded-2xl esports-panel p-3 sm:p-4 mb-4 w-full">
      {/* Top Title & Quick Filters Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3ce7ff]/15 pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-violet-400/40 bg-gradient-to-br from-[#0d1975] to-[#23126b] text-[#eaff28] shadow-inner">
            <Layers className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-sports text-sm sm:text-base text-white tracking-wide leading-tight">
              {isGroupStage ? 'Group Stage & Knockout Navigator' : 'Matchday Navigator'}
            </h3>
            <p className="text-[11px] text-[#b9c4f0] font-efootball truncate">
              {headerSubtitle}
            </p>
          </div>
        </div>

        {/* View Mode Segmented Control: All | Past Games | Upcoming (42px mobile touch targets) */}
        <div className="flex items-center gap-1 bg-[#040732]/90 p-1 rounded-xl border border-[#3ce7ff]/25 text-xs font-bold w-full sm:w-auto md:min-w-[430px]">
          <button
            type="button"
            onClick={() => onSelectFilter('all')}
            className={`flex-1 min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3 py-1.5 text-[11px] whitespace-nowrap transition-all duration-150 cursor-pointer ${
              currentFilter === 'all'
                ? 'bg-gradient-to-r from-[#3ce7ff] to-[#60a5fa] text-[#050842] shadow-[0_4px_14px_rgba(60,231,255,0.35)] font-black'
                : 'text-[#c2cdf8] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <span>All</span>
            <span className="hidden xs:inline">Fixtures</span>
            {settings.showIndividualMatches && (
              <span className="font-mono tabular-nums text-[10px] opacity-85">
                ({totalMatches})
              </span>
            )}
          </button>

          {settings.enableMatchHistory !== false && (
            <button
              type="button"
              onClick={() => onSelectFilter('past')}
              className={`flex-1 min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3 py-1.5 text-[11px] whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentFilter === 'past'
                  ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-[#050842] shadow-[0_4px_14px_rgba(52,211,153,0.35)] font-black'
                  : 'text-[#c2cdf8] hover:text-white hover:bg-white/[0.06]'
              }`}
              title="Filter past played games with recorded scores"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Past</span>
              {settings.showCompletedMatches && (
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  ({completedMatches})
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectFilter('upcoming')}
            className={`flex-1 min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg px-2 sm:px-3 py-1.5 text-[11px] whitespace-nowrap transition-all duration-150 cursor-pointer ${
              currentFilter === 'upcoming'
                ? 'bg-gradient-to-r from-[#eaff28] to-[#d4f538] text-[#050842] shadow-[0_4px_14px_rgba(234,255,40,0.35)] font-black'
                : 'text-[#c2cdf8] hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Filter upcoming pending fixtures"
          >
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span>Upcoming</span>
            {settings.showUpcomingMatches && (
              <span className="font-mono tabular-nums text-[10px] opacity-85">
                ({upcomingMatches})
              </span>
            )}
          </button>

          {postponedMatches > 0 && (
            <button
              type="button"
              onClick={() => onSelectFilter('postponed')}
              className={`min-h-[38px] flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentFilter === 'postponed'
                  ? 'bg-amber-400 text-[#050842] shadow-[0_4px_14px_rgba(251,191,36,0.4)] font-black'
                  : 'text-amber-300 hover:text-white hover:bg-amber-500/20'
              }`}
              title="Filter postponed matches"
            >
              <span>PPD</span>
              {settings.showIndividualMatches && (
                <span className="font-mono tabular-nums text-[10px] opacity-90">
                  ({postponedMatches})
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Group Stage Navigator: Group Chips + Confirmed Knockout Chips */}
      {isGroupStage ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#b9c4f0] mr-1">
            Browse By Stage:
          </span>

          {/* Bracket Chip: Takes visitor straight to the official bracket */}
          <button
            type="button"
            onClick={() => {
              if (onNavigateToBracket) {
                onNavigateToBracket();
              } else {
                const el = document.getElementById('bracket');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }
            }}
            className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-sports uppercase transition-all border border-[#eaff28]/60 bg-[#071360] text-[#eaff28] hover:bg-[#eaff28] hover:text-[#050842] shadow-[0_0_12px_rgba(234,255,40,0.25)]"
            title="Jump to the official cup knockout bracket"
          >
            <Trophy className="h-3.5 w-3.5 text-[#eaff28]" />
            <span>Bracket 🏆</span>
          </button>

          {/* Group Chips: Group A, Group B, Group C... */}
          {groupList.map((letter) => {
            const filterKey = `group_${letter}`;
            const isSelected = currentFilter === filterKey;
            const grpMatchups = matchupGroups.filter((m) => !m.isKnockout && m.group === letter);
            const grpTotal = grpMatchups.reduce((sum, m) => sum + m.totalMatchesCount, 0);
            const grpCompleted = grpMatchups.reduce((sum, m) => sum + m.completedCount, 0);

            return (
              <button
                key={letter}
                type="button"
                onClick={() => onSelectFilter(filterKey)}
                className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-sports uppercase transition-all border ${
                  isSelected
                    ? 'border-[#eaff28] bg-gradient-to-r from-[#eaff28] to-[#99ff33] text-[#050842] shadow-[0_0_15px_rgba(234,255,40,0.4)] font-black scale-105'
                    : 'border-[#3ce7ff]/30 bg-[#060a48] text-white hover:border-[#3ce7ff]'
                }`}
              >
                <span>GROUP {letter}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                    isSelected ? 'bg-[#050842] text-[#eaff28]' : 'bg-[#040632] text-[#3ce7ff]'
                  }`}
                >
                  {grpCompleted}/{grpTotal}
                </span>
              </button>
            );
          })}

          {/* Knockout Chips: ONLY rendered if at least one match has both players known! */}
          {existingKnockoutStages.map((stage) => {
            const isSelected = currentFilter === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectFilter(stage.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-sports uppercase transition-all border ${
                  isSelected
                    ? 'border-[#eaff28] bg-gradient-to-r from-[#eaff28] to-[#99ff33] text-[#050842] shadow-[0_0_15px_rgba(234,255,40,0.4)] font-black scale-105'
                    : 'border-[#3ce7ff] bg-[#071360] text-[#eaff28] hover:border-[#eaff28]'
                }`}
              >
                <Swords className="h-3 w-3" />
                <span>{stage.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                    isSelected ? 'bg-[#050842] text-[#eaff28]' : 'bg-[#040632] text-white'
                  }`}
                >
                  {stage.count}m
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        /* League Format: Specific Matchdays Horizontal Carousel Bar */
        <div className="mt-3 relative flex items-center w-full">
          <button
            type="button"
            onClick={scrollLeft}
            className="hidden sm:flex shrink-0 h-7 w-7 items-center justify-center rounded-lg border border-[#3ce7ff]/30 bg-[#060a48] text-white hover:bg-[#3ce7ff] hover:text-[#050842] transition-colors mr-1.5 z-10"
            aria-label="Scroll matchdays left"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div
            ref={scrollContainerRef}
            className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-1 scrollbar-none scroll-smooth w-full md:justify-between"
          >
            {matchdayStats.map((stat) => {
              const isSelected = currentFilter === stat.day;
              const isExplicitActive = settings.activeMatchday === stat.day;
              const isNextUp =
                isExplicitActive || (stat.day === nextActiveDay && !stat.isFullyPlayed);

              return (
                <button
                  key={stat.day}
                  type="button"
                  onClick={() => onSelectFilter(stat.day)}
                  title={`Matchday ${stat.day}: ${stat.dayTotal} individual ${stat.dayTotal === 1 ? 'match' : 'matches'} (${stat.dayMatchupsCount} ${stat.dayMatchupsCount === 1 ? 'matchup' : 'matchups'})`}
                  className={`group shrink-0 md:shrink md:flex-1 min-h-[38px] flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-sports uppercase whitespace-nowrap transition-all duration-150 border cursor-pointer ${
                    isSelected
                      ? 'border-[#eaff28] bg-gradient-to-r from-[#eaff28] to-[#b7f83c] text-[#050842] shadow-[0_4px_16px_rgba(234,255,40,0.35)] font-black'
                      : isNextUp
                      ? 'border-[#3ce7ff]/70 bg-gradient-to-r from-[#09166e] to-[#17166e] text-white hover:border-[#eaff28]'
                      : stat.isFullyPlayed
                      ? 'border-emerald-500/35 bg-[#061e38]/75 text-[#9fe6bc] hover:border-emerald-400'
                      : 'border-[#3ce7ff]/20 bg-[#050942]/80 text-[#b9c4f0] hover:border-[#3ce7ff]/60 hover:text-white'
                  }`}
                >
                  <span>Matchday {stat.day}</span>

                  {settings.showMatchdayStatistics &&
                    (isExplicitActive ? (
                      <span
                        className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                          isSelected
                            ? 'bg-[#050842] text-[#eaff28]'
                            : 'bg-[#eaff28]/15 text-[#eaff28] border border-[#eaff28]/40 animate-pulse'
                        }`}
                        title="Administrator-activated matchday"
                      >
                        <Flame className="h-2.5 w-2.5" />
                        <span>Active</span>
                      </span>
                    ) : stat.isFullyPlayed ? (
                      <span
                        className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                          isSelected
                            ? 'bg-[#050842] text-emerald-300'
                            : 'bg-emerald-950 text-emerald-400 border border-emerald-500/40'
                        }`}
                        title="All matches completed"
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        <span>Done</span>
                      </span>
                    ) : isNextUp ? (
                      <span
                        className={`flex items-center gap-0.5 rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                          isSelected
                            ? 'bg-[#050842] text-[#eaff28]'
                            : 'bg-[#eaff28]/15 text-[#eaff28] border border-[#eaff28]/40 animate-pulse'
                        }`}
                        title="Current active / upcoming matchday"
                      >
                        <Flame className="h-2.5 w-2.5" />
                        <span>Next</span>
                      </span>
                    ) : stat.isPartiallyPlayed ? (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                          isSelected
                            ? 'bg-[#050842] text-[#3ce7ff]'
                            : 'bg-[#071056] text-[#3ce7ff] border border-[#3ce7ff]/30'
                        }`}
                      >
                        {stat.dayCompleted}/{stat.dayTotal}
                      </span>
                    ) : (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[9px] font-mono ${
                          isSelected ? 'bg-[#050842] text-gray-300' : 'text-[#8e9bd4]'
                        }`}
                      >
                        {stat.dayTotal}m
                      </span>
                    ))}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={scrollRight}
            className="hidden sm:flex shrink-0 h-7 w-7 items-center justify-center rounded-lg border border-[#3ce7ff]/30 bg-[#060a48] text-white hover:bg-[#3ce7ff] hover:text-[#050842] transition-colors ml-1.5 z-10"
            aria-label="Scroll matchdays right"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
