import React, { useState, useMemo } from 'react';
import { Search, ArrowUpDown, Trophy, Shield, Users, Clock } from 'lucide-react';
import {
  Player,
  TableSortField,
  MatchResult,
  TournamentFormat,
  GroupStageConfig,
  TournamentSettings,
} from '../types/tournament';
import {
  partitionPlayersIntoGroups,
  calculateGroupStandings,
  DEFAULT_GROUP_CONFIG,
} from '../utils/groupStage';
import { DEFAULT_TOURNAMENT_SETTINGS } from '../utils/tournamentSettings';
import { TeamAvatar, SectionEmptyState } from './EsportsUI';

interface LeagueTableProps {
  players: Player[];
  results?: MatchResult[];
  tournamentFormat?: TournamentFormat;
  config?: GroupStageConfig;
  settings?: TournamentSettings;
  onSelectPlayer: (player: Player) => void;
}

export const LeagueTable: React.FC<LeagueTableProps> = ({
  players,
  results = [],
  tournamentFormat = 'league_double',
  config = DEFAULT_GROUP_CONFIG,
  settings = DEFAULT_TOURNAMENT_SETTINGS,
  onSelectPlayer,
}) => {
  const showWDL = settings.showWDLStats !== false;
  const showGD = settings.showGoalDifference !== false;
  const [searchTerm, setSearchTerm] = useState('');
  const [isCompact, setIsCompact] = useState(false);
  const [sortField, setSortField] = useState<TableSortField>('rank');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [activeGroupTab, setActiveGroupTab] = useState<string>('A');

  const isGroupStageMode = tournamentFormat === 'group_knockout' || tournamentFormat === 'group_stage';

  // Group stage partition
  const { groups, groupLetters } = useMemo(() => {
    return partitionPlayersIntoGroups(players, config, results);
  }, [players, config, results]);

  // Keep activeGroupTab valid
  const currentTab = groupLetters.includes(activeGroupTab) ? activeGroupTab : (groupLetters[0] || 'A');

  const handleSort = (field: TableSortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      if (['points', 'gd', 'w', 'played', 'winStreak'].includes(field)) {
        setSortDirection('desc');
      } else {
        setSortDirection('asc');
      }
    }
  };

  // Group stage current group calculation
  const currentGroupCalc = useMemo(() => {
    if (!isGroupStageMode) return null;
    const members = groups[currentTab] || [];
    return calculateGroupStandings(
      members,
      results,
      config.qualifiersPerGroup,
      config.manualTieBreakers?.[currentTab]
    );
  }, [isGroupStageMode, groups, currentTab, results, config]);

  // Players to display
  const displayedPlayers = useMemo(() => {
    const list = isGroupStageMode ? (currentGroupCalc?.standings || []) : players;
    return list
      .filter((p) => {
        const term = searchTerm.trim().toLowerCase();
        return p.user.toLowerCase().includes(term) || p.team.toLowerCase().includes(term);
      })
      .sort((a, b) => {
        const modifier = sortDirection === 'asc' ? 1 : -1;
        if (sortField === 'user') {
          return a.user.localeCompare(b.user) * modifier;
        }
        const valA = ((a[sortField] as number) ?? 0);
        const valB = ((b[sortField] as number) ?? 0);
        return (valA - valB) * modifier;
      });
  }, [isGroupStageMode, currentGroupCalc, players, searchTerm, sortField, sortDirection]);

  return (
    <section id="table" className="py-5 sm:py-7 border-b border-[#3ce7ff]/15 scroll-mt-[72px] w-full">
      <div className="mx-auto max-w-6xl px-2.5 sm:px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-extrabold tracking-[0.22em] uppercase text-[#eaff28]">
              {isGroupStageMode ? 'Group Stage Standings' : 'Live Championship Rankings'}
            </p>
            <h2 className="font-efootball-stencil mt-1 text-2xl sm:text-3xl text-white font-bold tracking-wide">
              League Table
            </h2>
            {isGroupStageMode && (
              <p className="text-xs text-[#b9c4f0] mt-1">
                Individual group standings · Top {config.qualifiersPerGroup} from each group qualify for knockout playoffs
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto md:justify-end">
            <div className="relative flex-1 sm:flex-none sm:w-60 md:w-72">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#3ce7ff]/75 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search player or club..."
                className="w-full min-h-[40px] rounded-xl border border-[#3ce7ff]/35 bg-[#050a3c]/90 py-2 pl-10 pr-3.5 text-xs text-white placeholder-[#8e9bd4] focus:border-[#3ce7ff] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsCompact((prev) => !prev)}
              className={`min-h-[40px] rounded-xl border px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                isCompact
                  ? 'border-[#3ce7ff] bg-[#3ce7ff] text-[#050842]'
                  : 'border-[#3ce7ff]/35 bg-[#080f4e]/90 text-[#dbe6ff] hover:border-[#3ce7ff]/70 hover:text-white'
              }`}
            >
              {isCompact ? 'Comfortable' : 'Compact'}
            </button>
          </div>
        </div>

        {/* In Group Stage Mode: Show Group Tabs */}
        {isGroupStageMode && (
          <div className="mt-5">
            {groupLetters.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-[#3ce7ff]/15 pb-3.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#9db0e8] mr-1">
                  Select Group:
                </span>
                {groupLetters.map((letter) => {
                  const isSelected = currentTab === letter;
                  const grpMembers = groups[letter] || [];
                  return (
                    <button
                      key={letter}
                      type="button"
                      onClick={() => setActiveGroupTab(letter)}
                      className={`min-h-[40px] flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-sports font-bold tracking-wider transition-colors border cursor-pointer ${
                        isSelected
                          ? 'border-[#eaff28] bg-gradient-to-r from-[#eaff28] to-[#b8ff3b] text-[#050842] shadow-[0_0_16px_rgba(234,255,40,0.3)]'
                          : 'border-[#3ce7ff]/25 bg-[#071054]/85 text-[#dbe6ff] hover:border-[#3ce7ff]/60 hover:text-white'
                      }`}
                    >
                      <span>GROUP {letter}</span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono tabular-nums ${
                          isSelected ? 'bg-[#050842] text-[#eaff28]' : 'bg-[#040632] text-[#3ce7ff]'
                        }`}
                      >
                        {grpMembers.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4">
                <SectionEmptyState
                  icon={<Users className="h-6 w-6" />}
                  title="Groups Not Drawn Yet"
                  description="Group tables will appear here once the tournament administrator runs the group stage draw."
                  tone="blue"
                />
              </div>
            )}
          </div>
        )}

        {/* Table Container */}
        <div className="mt-4 overflow-hidden rounded-2xl esports-panel w-full">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs text-white">
              <thead className="bg-gradient-to-r from-[#0c166b] via-[#13146a] to-[#1e1268] border-b border-[#3ce7ff]/25 text-[#c8d4ff] font-sports text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-3.5 w-12 text-center">
                    <button
                      type="button"
                      onClick={() => handleSort('rank')}
                      className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-[#3ce7ff] transition-colors cursor-pointer"
                    >
                      <span>#</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3.5 px-3.5">
                    <button
                      type="button"
                      onClick={() => handleSort('user')}
                      className="flex items-center gap-1 font-extrabold hover:text-[#3ce7ff] transition-colors cursor-pointer"
                    >
                      <span>Club / Player</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  <th className="py-3.5 px-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleSort('played')}
                      className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-[#3ce7ff] transition-colors cursor-pointer"
                    >
                      <span>P</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  {showWDL && (
                    <>
                      <th className="py-3.5 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleSort('w')}
                          className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          <span>W</span>
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </th>
                      <th className="py-3.5 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleSort('d')}
                          className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-white transition-colors cursor-pointer"
                        >
                          <span>D</span>
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </th>
                      <th className="py-3.5 px-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleSort('l')}
                          className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <span>L</span>
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      </th>
                    </>
                  )}
                  {showGD && (
                    <th className="py-3.5 px-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => handleSort('gd')}
                        className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-[#3ce7ff] transition-colors cursor-pointer"
                      >
                        <span>GD</span>
                        <ArrowUpDown className="h-3 w-3 opacity-60" />
                      </button>
                    </th>
                  )}
                  <th className="py-3.5 px-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleSort('points')}
                      className="mx-auto flex items-center justify-center gap-1 font-black text-[#eaff28] hover:text-white transition-colors cursor-pointer"
                    >
                      <span>PTS</span>
                      <ArrowUpDown className="h-3 w-3 opacity-75" />
                    </button>
                  </th>
                  {/* Form Column */}
                  <th className="py-3.5 px-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleSort('winStreak')}
                      className="mx-auto flex items-center justify-center gap-1 font-extrabold hover:text-[#3ce7ff] transition-colors cursor-pointer"
                      title="Sort by current win streak"
                    >
                      <span>Form</span>
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  </th>
                  {isGroupStageMode && (
                    <th className="py-3.5 px-3.5 text-right">Status</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-[#3ce7ff]/10">
                {displayedPlayers.map((player, idx) => {
                  const rankNum = isGroupStageMode ? (player.groupRank || idx + 1) : player.rank;
                  const isLeader = rankNum === 1 && player.points > 0;
                  const isPodium = rankNum <= 3 && player.points > 0;
                  const isQualifyingRow = isGroupStageMode && idx < config.qualifiersPerGroup;
                  const isClinched = isGroupStageMode && currentGroupCalc?.isGroupComplete && isQualifyingRow;

                  return (
                    <tr
                      key={player.id}
                      onClick={() => onSelectPlayer(player)}
                      className={`group cursor-pointer transition-colors hover:bg-[#3ce7ff]/[0.08] ${
                        isQualifyingRow
                          ? 'bg-[#3ce7ff]/[0.04]'
                          : isLeader
                          ? 'bg-[#eaff28]/[0.05]'
                          : ''
                      }`}
                    >
                      {/* Rank */}
                      <td className={`px-3.5 font-bold text-center ${isCompact ? 'py-2' : 'py-3'}`}>
                        <div className="flex items-center justify-center">
                          {isLeader ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#eaff28] text-xs font-black text-[#050842] shadow-[0_0_12px_rgba(234,255,40,0.45)] tabular-nums">
                              1
                            </span>
                          ) : isPodium ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#3ce7ff]/60 bg-[#3ce7ff]/10 text-[11px] font-bold text-[#3ce7ff] tabular-nums">
                              {rankNum}
                            </span>
                          ) : (
                            <span className="text-xs text-[#9db0e8] font-mono tabular-nums">
                              {rankNum}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Player / Team */}
                      <td className={`px-3.5 ${isCompact ? 'py-2' : 'py-3'}`}>
                        <div className="flex items-center gap-2.5">
                          <TeamAvatar
                            src={player.avatarUrl}
                            name={player.team}
                            size="sm"
                            highlighted={isLeader}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-efootball-stencil font-club-name font-sports text-sm font-bold text-white group-hover:text-[#eaff28] transition-colors leading-tight truncate"
                                data-club-name="true"
                              >
                                {player.team}
                              </span>
                              {isLeader && (
                                <Trophy className="h-3.5 w-3.5 text-[#eaff28] shrink-0" />
                              )}
                            </div>
                            <span className="block text-[10.5px] text-[#3ce7ff]/90 font-mono truncate">
                              @{player.user}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Stats */}
                      <td className={`px-2.5 text-center font-mono tabular-nums font-semibold text-white ${isCompact ? 'py-2' : 'py-3'}`}>
                        {player.played}
                      </td>

                      {showWDL && (
                        <>
                          <td className={`px-2.5 text-center font-mono tabular-nums font-semibold text-emerald-400 ${isCompact ? 'py-2' : 'py-3'}`}>
                            {player.w}
                          </td>

                          <td className={`px-2.5 text-center font-mono tabular-nums font-semibold text-[#b9c4f0] ${isCompact ? 'py-2' : 'py-3'}`}>
                            {player.d}
                          </td>

                          <td className={`px-2.5 text-center font-mono tabular-nums font-semibold text-rose-400 ${isCompact ? 'py-2' : 'py-3'}`}>
                            {player.l}
                          </td>
                        </>
                      )}

                      {showGD && (
                        <td
                          className={`px-2.5 text-center font-mono tabular-nums font-semibold ${isCompact ? 'py-2' : 'py-3'} ${
                            player.gd > 0
                              ? 'text-emerald-400'
                              : player.gd < 0
                              ? 'text-rose-400'
                              : 'text-[#b9c4f0]'
                          }`}
                        >
                          {player.gd > 0 ? `+${player.gd}` : player.gd}
                        </td>
                      )}

                      <td className={`px-3.5 text-center font-mono tabular-nums font-black text-sm text-[#eaff28] ${isCompact ? 'py-2' : 'py-3'}`}>
                        {player.points}
                      </td>

                      {/* Form Column */}
                      <td className={`px-3.5 text-center ${isCompact ? 'py-2' : 'py-3'}`}>
                        <div className="flex items-center justify-center gap-2">
                          {player.form && player.form.length > 0 ? (
                            <div className="flex items-center gap-1">
                              {player.form.slice(-5).map((outcome, fIdx) => (
                                <span
                                  key={fIdx}
                                  className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded-[4px] text-[9px] font-extrabold ${
                                    outcome === 'W'
                                      ? 'bg-emerald-500 text-[#050842]'
                                      : outcome === 'D'
                                      ? 'bg-amber-400 text-[#050842]'
                                      : 'bg-rose-500 text-white'
                                  }`}
                                  title={`Match: ${outcome === 'W' ? 'Win' : outcome === 'D' ? 'Draw' : 'Loss'}`}
                                >
                                  {outcome}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#8e9bd4]">—</span>
                          )}

                          {(player.winStreak ?? 0) >= 3 ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-md border border-orange-500/70 bg-gradient-to-r from-orange-500/25 to-amber-500/25 px-1.5 py-0.5 text-[10px] font-black text-[#eaff28] shadow-[0_0_10px_rgba(255,115,0,0.3)] tabular-nums"
                              title={`Hot Streak! ${player.winStreak} consecutive wins in a row`}
                            >
                              <span>🔥</span>
                              <span>{player.winStreak}W</span>
                            </span>
                          ) : (player.winStreak ?? 0) > 0 ? (
                            <span
                              className="inline-flex items-center rounded-md border border-[#3ce7ff]/25 bg-[#060a48] px-1.5 py-0.5 text-[9.5px] font-bold text-[#b9c4f0] tabular-nums"
                              title={`Current Win Streak: ${player.winStreak} win${player.winStreak === 1 ? '' : 's'} in a row`}
                            >
                              {player.winStreak}W
                            </span>
                          ) : player.played > 0 ? (
                            <span className="text-[10px] font-mono text-[#8e9bd4] tabular-nums">
                              0W
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* In Group Stage Mode: Status Badge */}
                      {isGroupStageMode && (
                        <td className="px-3.5 text-right whitespace-nowrap">
                          {isClinched ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 text-[9.5px] font-black uppercase text-emerald-300">
                              <Trophy className="h-2.5 w-2.5" />
                              <span>Qualified</span>
                            </span>
                          ) : isQualifyingRow ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#3ce7ff]/50 bg-[#3ce7ff]/15 px-2 py-0.5 text-[9.5px] font-bold uppercase text-[#3ce7ff]">
                              <Shield className="h-2.5 w-2.5" />
                              <span>Qualifying</span>
                            </span>
                          ) : (
                            <span className="text-[9.5px] text-[#8e9bd4]/70 uppercase font-semibold">
                              Pending
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {displayedPlayers.length === 0 && (
            <div className="p-4 sm:p-6">
              {players.length === 0 ? (
                <SectionEmptyState
                  icon={<Clock className="h-7 w-7" />}
                  title="Match Starts Soon"
                  description="Standings, goal difference, and championship points will go live as soon as competitors are registered and the season kicks off."
                  tone="gold"
                />
              ) : (
                <SectionEmptyState
                  icon={<Search className="h-6 w-6" />}
                  title="No Matching Players"
                  description={`No club or player matched "${searchTerm}".`}
                  tone="blue"
                  action={
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="min-h-[40px] rounded-xl bg-[#3ce7ff] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#050842] hover:bg-[#7ef0ff] transition-colors cursor-pointer"
                    >
                      Clear Search
                    </button>
                  }
                />
              )}
            </div>
          )}
        </div>

        {/* Tiebreak Explainer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8e9bd4]">
          <p className="flex flex-wrap items-center gap-1.5">
            <span>Tiebreaker order:</span>
            <span className="font-semibold text-[#c9d4f7]">Points (PTS)</span>
            <span>→</span>
            <span className="font-semibold text-[#c9d4f7]">Goal Difference (GD)</span>
            <span>→</span>
            <span className="font-semibold text-[#c9d4f7]">Goals Scored</span>
            <span>→</span>
            <span className="font-semibold text-[#c9d4f7]">Head-to-Head</span>
            {isGroupStageMode && (
              <>
                <span>→</span>
                <span className="font-semibold text-amber-300">Admin Manual Decision</span>
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
};
