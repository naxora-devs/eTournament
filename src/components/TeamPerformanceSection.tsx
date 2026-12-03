import React, { useMemo, useState } from 'react';
import {
  Activity,
  Shield,
  Flame,
  TrendingUp,
  ArrowUpDown,
  BarChart3,
  Award,
} from 'lucide-react';
import { MatchResult, Player } from '../types/tournament';
import {
  computeTeamPerformanceTable,
  TeamPerformanceMetrics,
} from '../utils/tournamentAnalytics';
import { SectionEmptyState, TeamAvatar } from './EsportsUI';

interface TeamPerformanceSectionProps {
  players: Player[];
  results: MatchResult[];
  onSelectPlayer: (player: Player) => void;
  showGoalDifference?: boolean;
  showWDLStats?: boolean;
}

type SortKey =
  | 'winRate'
  | 'pointsPerMatch'
  | 'avgGoalsFor'
  | 'avgGoalsAgainst'
  | 'cleanSheets'
  | 'unbeatenRun'
  | 'played';

export const TeamPerformanceSection: React.FC<TeamPerformanceSectionProps> = ({
  players,
  results,
  onSelectPlayer,
  showGoalDifference = true,
  showWDLStats = true,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('pointsPerMatch');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const metrics = useMemo(
    () => computeTeamPerformanceTable(players, results),
    [players, results]
  );

  const activeTeams = useMemo(
    () => metrics.filter((m) => m.played > 0),
    [metrics]
  );

  const sortedMetrics = useMemo(() => {
    const list = [...metrics];
    list.sort((a, b) => {
      // Teams with 0 played always appear below active teams unless sorting by played asc
      if (a.played === 0 && b.played > 0) return 1;
      if (b.played === 0 && a.played > 0) return -1;

      const diff = a[sortBy] - b[sortBy];
      if (diff !== 0) return sortAsc ? diff : -diff;
      if (b.pointsPerMatch !== a.pointsPerMatch) return b.pointsPerMatch - a.pointsPerMatch;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      return b.goalsFor - a.goalsFor;
    });
    return list;
  }, [metrics, sortBy, sortAsc]);

  const highlights = useMemo(() => {
    if (activeTeams.length === 0) return null;

    const bestWinRate = [...activeTeams].sort(
      (a, b) => b.winRate - a.winRate || b.wins - a.wins || b.played - a.played
    )[0];

    const bestAttack = [...activeTeams].sort(
      (a, b) => b.avgGoalsFor - a.avgGoalsFor || b.goalsFor - a.goalsFor
    )[0];

    const bestDefense = [...activeTeams].sort(
      (a, b) =>
        a.avgGoalsAgainst - b.avgGoalsAgainst ||
        b.cleanSheets - a.cleanSheets ||
        b.played - a.played
    )[0];

    const bestUnbeaten = [...activeTeams].sort(
      (a, b) => b.unbeatenRun - a.unbeatenRun || b.pointsPerMatch - a.pointsPerMatch
    )[0];

    return { bestWinRate, bestAttack, bestDefense, bestUnbeaten };
  }, [activeTeams]);

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(key);
      // Lower GA/M is better by default
      setSortAsc(key === 'avgGoalsAgainst');
    }
  };

  const renderSortButton = (label: string, key: SortKey) => {
    const isActive = sortBy === key;
    return (
      <button
        type="button"
        onClick={() => handleSort(key)}
        className={`inline-flex items-center gap-1 font-extrabold uppercase tracking-wider transition-colors cursor-pointer ${
          isActive ? 'text-[#eaff28]' : 'text-[#9fb3ff] hover:text-white'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown className="h-3 w-3 opacity-80" />
      </button>
    );
  };

  const renderHighlightCard = (
    title: string,
    metricValue: string,
    subtext: string,
    item: TeamPerformanceMetrics,
    icon: React.ReactNode,
    accentClass: string
  ) => (
    <button
      type="button"
      onClick={() => onSelectPlayer(item.player)}
      className={`text-left rounded-xl border bg-[#050b42]/90 p-3 transition-all hover:bg-[#09135c] cursor-pointer ${accentClass}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#9fb3ff]">
          {title}
        </span>
        {icon}
      </div>
      <div className="flex items-center gap-2.5 min-w-0">
        <TeamAvatar src={item.player.avatarUrl} name={item.player.team} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="text-xs sm:text-sm font-extrabold text-white truncate">
            {item.player.team}
          </div>
          <div className="text-[11px] text-[#9aa8df] truncate">{subtext}</div>
        </div>
        <div className="font-sports text-base sm:text-lg font-black text-[#eaff28] shrink-0">
          {metricValue}
        </div>
      </div>
    </button>
  );

  return (
    <section
      id="team-performance"
      aria-label="Team performance statistics"
      className="mx-auto max-w-6xl px-2.5 sm:px-4 mt-5 sm:mt-7"
    >
      <div className="esports-panel rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3ce7ff]/18 bg-gradient-to-r from-[#0a1466]/90 via-[#0e156e]/80 to-[#1f1368]/85 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#3ce7ff]/40 bg-[#3ce7ff]/15 text-[#3ce7ff]">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-sports text-base sm:text-lg font-black uppercase tracking-wide text-white">
                Team Performance Analytics
              </h2>
              <p className="text-[11px] text-[#9fb3ff]">
                Live club efficiency derived exclusively from completed match results
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[#3ce7ff]/30 bg-[#050b40]/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#c5d0fa]">
            {activeTeams.length} Active {activeTeams.length === 1 ? 'Club' : 'Clubs'}
          </span>
        </div>

        <div className="p-3 sm:p-4">
          {activeTeams.length === 0 ? (
            <SectionEmptyState
              icon={<Activity className="h-6 w-6" />}
              tone="violet"
              title="No Performance Data Yet"
              description="Team analytics such as win rate, goals per match, clean sheets, and unbeaten streaks will populate automatically once official match results are recorded."
            />
          ) : (
            <div className="space-y-4">
              {highlights && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {renderHighlightCard(
                    'Highest Win Rate',
                    `${highlights.bestWinRate.winRate}%`,
                    showWDLStats
                      ? `${highlights.bestWinRate.wins}W · ${highlights.bestWinRate.draws}D · ${highlights.bestWinRate.losses}L`
                      : `${highlights.bestWinRate.played} matches played`,
                    highlights.bestWinRate,
                    <TrendingUp className="h-4 w-4 text-emerald-300" />,
                    'border-emerald-400/30 hover:border-emerald-300/60'
                  )}
                  {renderHighlightCard(
                    'Best Attack',
                    `${highlights.bestAttack.avgGoalsFor.toFixed(2)}`,
                    `${highlights.bestAttack.goalsFor} goals in ${highlights.bestAttack.played} matches`,
                    highlights.bestAttack,
                    <Flame className="h-4 w-4 text-amber-300" />,
                    'border-amber-400/30 hover:border-amber-300/60'
                  )}
                  {renderHighlightCard(
                    'Tightest Defense',
                    `${highlights.bestDefense.avgGoalsAgainst.toFixed(2)}`,
                    `${highlights.bestDefense.cleanSheets} clean ${highlights.bestDefense.cleanSheets === 1 ? 'sheet' : 'sheets'} · ${highlights.bestDefense.goalsAgainst} GA`,
                    highlights.bestDefense,
                    <Shield className="h-4 w-4 text-[#3ce7ff]" />,
                    'border-[#3ce7ff]/30 hover:border-[#3ce7ff]/60'
                  )}
                  {renderHighlightCard(
                    'Active Unbeaten',
                    `${highlights.bestUnbeaten.unbeatenRun}`,
                    highlights.bestUnbeaten.biggestWinLabel
                      ? `Best: ${highlights.bestUnbeaten.biggestWinLabel}`
                      : `${highlights.bestUnbeaten.pointsPerMatch.toFixed(2)} pts/match`,
                    highlights.bestUnbeaten,
                    <Award className="h-4 w-4 text-violet-300" />,
                    'border-violet-400/30 hover:border-violet-300/60'
                  )}
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-[#3ce7ff]/18 bg-[#040938]/80">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#3ce7ff]/20 bg-[#08125a]/85 text-[10px]">
                      <th className="py-2.5 px-3 font-extrabold uppercase tracking-wider text-[#9fb3ff]">
                        Club
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('MP', 'played')}
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('Win %', 'winRate')}
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('Pts/M', 'pointsPerMatch')}
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('GF/M', 'avgGoalsFor')}
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('GA/M', 'avgGoalsAgainst')}
                      </th>
                      {showGoalDifference && (
                        <th className="py-2.5 px-2 text-center font-extrabold uppercase tracking-wider text-[#9fb3ff]">
                          GD
                        </th>
                      )}
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('CS', 'cleanSheets')}
                      </th>
                      <th className="py-2.5 px-2 text-center font-extrabold uppercase tracking-wider text-[#9fb3ff]">
                        H / A Wins
                      </th>
                      <th className="py-2.5 px-2 text-center">
                        {renderSortButton('Unbeaten', 'unbeatenRun')}
                      </th>
                      <th className="py-2.5 px-3 font-extrabold uppercase tracking-wider text-[#9fb3ff]">
                        Biggest Win
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3ce7ff]/10 text-xs">
                    {sortedMetrics.map((row) => (
                      <tr
                        key={row.player.user}
                        onClick={() => onSelectPlayer(row.player)}
                        className="hover:bg-[#101c78]/55 transition-colors cursor-pointer"
                      >
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TeamAvatar
                              src={row.player.avatarUrl}
                              name={row.player.team}
                              size="xs"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate max-w-[140px]">
                                {row.player.team}
                              </div>
                              <div className="text-[10px] text-[#8e9bd4] truncate max-w-[140px]">
                                {row.player.user}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold text-[#c5d0fa]">
                          {row.played}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${
                              row.winRate >= 60
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : row.winRate >= 35
                                ? 'bg-sky-500/20 text-sky-200'
                                : 'bg-white/5 text-[#b9c4f0]'
                            }`}
                          >
                            {row.played > 0 ? `${row.winRate}%` : '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-extrabold text-[#eaff28]">
                          {row.played > 0 ? row.pointsPerMatch.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-white">
                          {row.played > 0 ? row.avgGoalsFor.toFixed(2) : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-[#c5d0fa]">
                          {row.played > 0 ? row.avgGoalsAgainst.toFixed(2) : '—'}
                        </td>
                        {showGoalDifference && (
                          <td
                            className={`py-2.5 px-2 text-center font-bold ${
                              row.goalDifference > 0
                                ? 'text-emerald-300'
                                : row.goalDifference < 0
                                ? 'text-rose-300'
                                : 'text-[#9aa8df]'
                            }`}
                          >
                            {row.played > 0
                              ? `${row.goalDifference > 0 ? '+' : ''}${row.goalDifference}`
                              : '—'}
                          </td>
                        )}
                        <td className="py-2.5 px-2 text-center font-bold text-[#3ce7ff]">
                          {row.played > 0 ? row.cleanSheets : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-center text-[11px] font-semibold text-[#b9c4f0]">
                          {row.played > 0 ? `${row.homeWins}W / ${row.awayWins}W` : '—'}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span className="inline-flex items-center justify-center rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-200">
                            {row.played > 0 ? row.unbeatenRun : '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#c5d0fa] whitespace-nowrap">
                          {row.biggestWinLabel || (
                            <span className="text-[#7887c7]">No win yet</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
