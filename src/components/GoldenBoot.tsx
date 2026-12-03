import React from 'react';
import { Trophy, Flame, Target, Award, Sparkles, ChevronRight } from 'lucide-react';
import { Player, MatchResult } from '../types/tournament';
import { TeamAvatar, SectionEmptyState } from './EsportsUI';

interface GoldenBootProps {
  players: Player[];
  results: MatchResult[];
  onSelectPlayer: (player: Player) => void;
}

export const GoldenBoot: React.FC<GoldenBootProps> = ({
  players,
  results,
  onSelectPlayer,
}) => {
  // Sort players by goals scored (gf) descending
  // Tiebreakers: fewer matches played, then higher points, then alphabetical
  const scorers = [...players].sort((a, b) => {
    if (b.gf !== a.gf) return b.gf - a.gf;
    if (a.played !== b.played) return a.played - b.played;
    if (b.points !== a.points) return b.points - a.points;
    return a.user.localeCompare(b.user);
  });

  const topScorer = scorers[0];
  const hasGoals = topScorer && topScorer.gf > 0;
  const maxGoals = hasGoals ? topScorer.gf : 1;

  // Calculate total tournament goals from completed matches only (exclude postponed)
  const completedResults = results.filter((r) => !r.isPostponed);
  const totalGoals = completedResults.reduce(
    (sum, r) => sum + (r.home_score || 0) + (r.away_score || 0),
    0
  );
  const avgGoalsPerMatch =
    completedResults.length > 0 ? (totalGoals / completedResults.length).toFixed(1) : '0.0';

  return (
    <section className="py-5 sm:py-7 w-full">
      <div className="mx-auto max-w-6xl px-2.5 sm:px-4">
        <div className="esports-panel relative overflow-hidden rounded-2xl border border-[#eaff28]/30 p-4 sm:p-6">
          {/* Subtle top gold-to-violet broadcast accent hairline */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#eaff28]/80 via-[#3ce7ff]/60 to-[#8b5cf6]/80"
            aria-hidden="true"
          />

          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#3ce7ff]/15 pb-4 sm:pb-5">
            <div className="flex items-center gap-3.5">
              <div className="relative grid h-11 w-11 sm:h-12 sm:w-12 shrink-0 place-items-center rounded-2xl border border-[#eaff28]/80 bg-gradient-to-br from-[#ffd700] via-[#eaff28] to-[#b39800] text-[#050842] shadow-[0_0_20px_rgba(234,255,40,0.35)]">
                <Trophy className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.5]" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#eaff28]">
                  Official Award <span className="text-[#3ce7ff]/50 mx-1">·</span>{' '}
                  <span className="text-[#3ce7ff]">Golden Boot Race</span>
                </p>
                <h2 className="font-sports text-xl sm:text-3xl text-white tracking-wide leading-tight mt-0.5">
                  Top Scorers Leaderboard
                </h2>
                <p className="text-xs text-[#b9c4f0] mt-0.5">
                  Tracking the deadliest finishers across all completed matches.
                </p>
              </div>
            </div>

            {/* Global Goal Stats */}
            <div className="flex items-center gap-2.5">
              <div className="rounded-xl border border-[#3ce7ff]/25 bg-[#050a3e]/90 px-3.5 py-2 text-center min-w-[92px]">
                <span className="block text-[9px] uppercase font-bold tracking-wider text-[#3ce7ff]">
                  Total Goals
                </span>
                <span className="font-sports text-xl text-[#eaff28] tabular-nums">{totalGoals}</span>
              </div>
              <div className="rounded-xl border border-violet-400/25 bg-[#050a3e]/90 px-3.5 py-2 text-center min-w-[92px]">
                <span className="block text-[9px] uppercase font-bold tracking-wider text-violet-300">
                  Avg / Match
                </span>
                <span className="font-sports text-xl text-white tabular-nums">{avgGoalsPerMatch}</span>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          {hasGoals ? (
            <div className="mt-5 grid gap-5 lg:grid-cols-12 items-center">
              {/* Spotlight Hero Card: Top Scorer */}
              <div
                onClick={() => onSelectPlayer(topScorer)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectPlayer(topScorer);
                  }
                }}
                className="lg:col-span-5 group relative cursor-pointer overflow-hidden rounded-2xl border border-[#eaff28]/60 bg-gradient-to-b from-[#111c72] via-[#09104d] to-[#04072e] p-4 sm:p-5 shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-colors hover:border-[#eaff28]"
              >
                {/* Crown Ribbon */}
                <div className="absolute top-0 right-0 rounded-bl-xl bg-gradient-to-l from-[#eaff28] to-[#ffd700] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#050842] flex items-center gap-1">
                  <Sparkles className="h-3 w-3 fill-[#050842]" />
                  <span>#1 Leader</span>
                </div>

                <div className="flex items-center gap-3.5 pt-2">
                  <div className="relative shrink-0">
                    <TeamAvatar
                      src={topScorer.avatarUrl}
                      name={topScorer.team}
                      size="xl"
                      shape="rounded"
                      highlighted
                    />
                    <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-lg bg-[#eaff28] text-xs font-black text-[#050842] shadow-md border border-[#050842]">
                      #1
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#3ce7ff]">
                      Golden Boot Leader
                    </p>
                    <h3
                      className="font-efootball-stencil font-club-name font-sports text-xl sm:text-2xl text-white group-hover:text-[#eaff28] transition-colors leading-tight truncate font-bold"
                      data-club-name="true"
                    >
                      {topScorer.team}
                    </h3>
                    <span className="block text-xs font-mono text-[#3ce7ff] truncate">
                      @{topScorer.user}
                    </span>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#eaff28]/40 bg-[#eaff28]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#eaff28]">
                        <Flame className="h-3 w-3 fill-[#eaff28]" />
                        <span>Leading</span>
                      </span>
                      {topScorer.winStreak && topScorer.winStreak >= 3 ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/60 bg-orange-950/80 px-2 py-0.5 text-[10px] font-black text-amber-300 tabular-nums">
                          <span>🔥</span>
                          <span>{topScorer.winStreak}W Streak</span>
                        </span>
                      ) : topScorer.winStreak && topScorer.winStreak > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#3ce7ff]/30 bg-[#071056] px-2 py-0.5 text-[10px] font-bold text-[#3ce7ff] tabular-nums">
                          <span>{topScorer.winStreak}W Streak</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Big Stat Showcase */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[#eaff28]/25 bg-[#050938]/90 p-3 text-center">
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-[#9db0e8]">
                      Goals
                    </span>
                    <span className="font-sports text-2xl sm:text-3xl font-black text-[#eaff28] leading-tight tabular-nums">
                      {topScorer.gf}
                    </span>
                  </div>
                  <div className="border-x border-[#3ce7ff]/15">
                    <span className="block text-[9px] uppercase font-bold text-[#9db0e8]">
                      Matches
                    </span>
                    <span className="font-sports text-2xl sm:text-3xl font-black text-white leading-tight tabular-nums">
                      {topScorer.played}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[9px] uppercase font-bold text-[#9db0e8]">
                      Goals / M
                    </span>
                    <span className="font-sports text-2xl sm:text-3xl font-black text-[#3ce7ff] leading-tight tabular-nums">
                      {topScorer.played > 0
                        ? (topScorer.gf / topScorer.played).toFixed(1)
                        : '0.0'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Golden Boot Race Leaderboard */}
              <div className="lg:col-span-7">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#b9c4f0] flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-[#eaff28]" />
                    <span>Top Scorers Standings</span>
                  </span>
                  <span className="text-[11px] text-[#8e9bd4]">
                    Ranked by Goals Scored (GF)
                  </span>
                </div>

                <div className="space-y-2">
                  {scorers.slice(0, 5).map((player, idx) => {
                    const isLeader = idx === 0;
                    const ratio = Math.round((player.gf / maxGoals) * 100);
                    const goalsPerGame =
                      player.played > 0 ? (player.gf / player.played).toFixed(1) : '0.0';

                    return (
                      <div
                        key={player.id}
                        onClick={() => onSelectPlayer(player)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectPlayer(player);
                          }
                        }}
                        className={`group flex items-center gap-3 rounded-xl border p-2.5 transition-colors cursor-pointer ${
                          isLeader
                            ? 'border-[#eaff28]/50 bg-[#eaff28]/[0.08]'
                            : 'border-[#3ce7ff]/15 bg-[#050a3c]/75 hover:border-[#3ce7ff]/45 hover:bg-[#091254]/85'
                        }`}
                      >
                        {/* Rank Badge */}
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center font-sports text-sm font-bold tabular-nums">
                          {idx === 0 ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#eaff28] text-[11px] font-black text-[#050842]">
                              1
                            </span>
                          ) : idx === 1 ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#3ce7ff]/60 bg-[#3ce7ff]/15 text-[11px] font-bold text-[#3ce7ff]">
                              2
                            </span>
                          ) : idx === 2 ? (
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-violet-400/50 bg-violet-500/15 text-[11px] font-bold text-violet-300">
                              3
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-[#8e9bd4]">#{idx + 1}</span>
                          )}
                        </div>

                        {/* Avatar */}
                        <TeamAvatar
                          src={player.avatarUrl}
                          name={player.team}
                          size="sm"
                          highlighted={isLeader}
                        />

                        {/* Name & Progress Bar */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span
                              className="font-efootball-stencil font-club-name font-sports font-bold text-white group-hover:text-[#eaff28] transition-colors truncate"
                              data-club-name="true"
                            >
                              {player.team}
                            </span>
                            <div className="flex items-center gap-2 shrink-0 tabular-nums">
                              <span className="text-[10px] font-mono text-[#8e9bd4] hidden sm:inline">
                                {goalsPerGame} G/M
                              </span>
                              <span className="font-sports text-sm font-black text-[#eaff28]">
                                {player.gf}{' '}
                                <span className="text-[10px] font-normal text-[#9db0e8]">goals</span>
                              </span>
                            </div>
                          </div>

                          {/* Goal visual bar */}
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#04072c]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isLeader
                                  ? 'bg-gradient-to-r from-[#ffd700] to-[#eaff28]'
                                  : 'bg-gradient-to-r from-[#3ce7ff] to-[#8b5cf6]'
                              }`}
                              style={{ width: `${Math.max(ratio, 5)}%` }}
                            />
                          </div>
                        </div>

                        <ChevronRight className="h-4 w-4 text-[#8e9bd4] group-hover:text-white transition-colors shrink-0" />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <SectionEmptyState
                icon={<Award className="h-7 w-7" />}
                title="The Golden Boot Race Awaits"
                description="No goals recorded yet. As match results are entered, the tournament's top goalscorers will appear here automatically."
                tone="gold"
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
