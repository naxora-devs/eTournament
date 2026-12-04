import React from 'react';
import { Calendar, CheckCircle2, Flame, Trophy, Sparkles } from 'lucide-react';
import { Player } from '../types/tournament';
import { MatchupLeg } from '../utils/fixtureGrouping';
import { EFootballLogo } from './EFootballLogo';

export interface TodaysResultLegItem {
  leg: MatchupLeg;
  isPlayedToday: boolean;
  isEarlySecondLeg: boolean;
}

export interface TodaysMatchupDisplayGroup {
  id: string;
  teamAUser: string;
  teamBUser: string;
  isDoubleLegTie: boolean;
  legs: TodaysResultLegItem[];
  bothLegsVisible: boolean;
  aggregateA: number;
  aggregateB: number;
  stageLabel?: string;
  group?: string;
}

export interface TodaysMatchResultsExportCardProps {
  groups: TodaysMatchupDisplayGroup[];
  playerMap: Map<string, Player>;
  activeMatchday: number;
  todayFormattedDate: string;
  tournamentTitle?: string;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

export const TodaysMatchResultsExportCard: React.FC<TodaysMatchResultsExportCardProps> = ({
  groups,
  playerMap,
  activeMatchday,
  todayFormattedDate,
  tournamentTitle = 'eTournament HUB',
  cardRef,
}) => {
  const totalMatchesShown = groups.reduce((acc, g) => acc + g.legs.length, 0);
  const totalGoalsShown = groups.reduce(
    (acc, g) =>
      acc +
      g.legs.reduce(
        (legSum, item) =>
          legSum + (item.leg.result?.home_score ?? 0) + (item.leg.result?.away_score ?? 0),
        0
      ),
    0
  );
  const earlySecondLegsCount = groups.reduce(
    (acc, g) => acc + g.legs.filter((item) => item.isEarlySecondLeg).length,
    0
  );
  const pairedTiesCount = groups.filter((g) => g.bothLegsVisible).length;

  return (
    <div
      ref={cardRef}
      className="relative overflow-hidden rounded-3xl border-2 border-[#3ce7ff]/45 bg-gradient-to-b from-[#060d4e] via-[#040836] to-[#01041c] text-white shadow-2xl p-8 select-none w-[1160px] min-w-[1160px] mx-auto"
      style={{
        boxSizing: 'border-box',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Broadcast ambient glows */}
      <div className="absolute -top-28 -right-24 w-96 h-96 rounded-full bg-[#3ce7ff]/14 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-[#eaff28]/12 blur-3xl pointer-events-none" />

      {/* Top Official Header */}
      <div className="relative z-10 flex items-center justify-between gap-6 border-b border-[#3ce7ff]/25 pb-5 mb-6">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-[#eaff28] bg-gradient-to-br from-[#091874] to-[#02062e] p-2.5 shadow-[0_0_24px_rgba(234,255,40,0.35)] shrink-0">
            <EFootballLogo className="h-10 w-10" priority />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="h-2 w-2 rounded-full bg-[#eaff28] shadow-[0_0_8px_#eaff28] shrink-0 inline-block" />
              <p
                className="font-efootball-stencil m-0 text-[11px] font-black uppercase tracking-[0.16em] text-[#eaff28] whitespace-nowrap"
                style={{ lineHeight: '1.2' }}
              >
                {tournamentTitle.toUpperCase()} &middot; OFFICIAL DAILY SCOREBOARD
              </p>
            </div>
            <h2
              className="font-efootball-stencil font-sports m-0 text-3xl font-black tracking-wide text-white whitespace-nowrap"
              style={{ lineHeight: '1.2' }}
            >
              TODAY&apos;S MATCH RESULTS
            </h2>
            <p className="m-0 mt-1 text-xs font-mono text-[#3ce7ff] whitespace-nowrap">
              {todayFormattedDate}
              {earlySecondLegsCount > 0
                ? ` · Includes ${earlySecondLegsCount} Early 2nd Leg ${
                    earlySecondLegsCount === 1 ? 'Match' : 'Matches'
                  }`
                : ' · Verified Full-Time Scores'}
            </p>
          </div>
        </div>

        {/* Right: Active Matchday & Date Badges */}
        <div className="shrink-0 flex flex-col items-end gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eaff28]/65 bg-[#eaff28]/15 px-4 py-1.5 text-xs font-sports font-black uppercase tracking-wider text-[#eaff28] shadow-sm whitespace-nowrap">
            <Calendar className="h-3.5 w-3.5" />
            <span>MATCHDAY {activeMatchday} &middot; ACTIVE</span>
          </span>
          <span className="text-[10.5px] font-mono text-[#9fb0e8] whitespace-nowrap">
            {todayFormattedDate}
          </span>
        </div>
      </div>

      {/* Quick Daily Summary Bar */}
      <div className="relative z-10 grid grid-cols-3 gap-4 mb-6 rounded-2xl border border-[#3ce7ff]/25 bg-[#040938]/90 px-5 py-3.5 text-center">
        <div>
          <span className="block font-sports text-2xl font-black text-[#eaff28] tabular-nums leading-none">
            {totalMatchesShown}
          </span>
          <span className="mt-1 block text-[10px] font-mono font-bold uppercase tracking-wider text-[#9fb0e8]">
            {totalMatchesShown === 1 ? 'Match Completed' : 'Matches Completed'}
          </span>
        </div>
        <div className="border-x border-[#3ce7ff]/20">
          <span className="block font-sports text-2xl font-black text-[#3ce7ff] tabular-nums leading-none">
            {totalGoalsShown}
          </span>
          <span className="mt-1 block text-[10px] font-mono font-bold uppercase tracking-wider text-[#9fb0e8]">
            Total Goals Scored
          </span>
        </div>
        <div>
          <span className="block font-sports text-2xl font-black text-emerald-300 tabular-nums leading-none">
            {pairedTiesCount > 0 ? pairedTiesCount : groups.length}
          </span>
          <span className="mt-1 block text-[10px] font-mono font-bold uppercase tracking-wider text-[#9fb0e8]">
            {pairedTiesCount > 0 ? '2-Leg Ties Completed' : 'Matchups Featured'}
          </span>
        </div>
      </div>

      {/* Results List */}
      <div className="relative z-10 space-y-3.5">
        {groups.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-[#3ce7ff]/30 bg-[#050842]/55 py-16 text-center">
            <p className="font-sports text-xl font-black text-white m-0">
              NO COMPLETED RESULTS FOR MATCHDAY {activeMatchday} OR TODAY YET
            </p>
            <p className="mt-1.5 text-xs font-mono text-[#9fb0e8] m-0">
              Record match results or choose another active Matchday above to populate Today&apos;s Match Results.
            </p>
          </div>
        ) : (
          groups.map((group) => {
            const teamA = playerMap.get(group.teamAUser);
            const teamB = playerMap.get(group.teamBUser);
            const teamAName = teamA?.team || group.teamAUser;
            const teamBName = teamB?.team || group.teamBUser;

            const aggAWins = group.aggregateA > group.aggregateB;
            const aggBWins = group.aggregateB > group.aggregateA;

            return (
              <div
                key={group.id}
                className={`rounded-2xl border overflow-hidden shadow-lg ${
                  group.bothLegsVisible
                    ? 'border-[#eaff28]/45 bg-gradient-to-r from-[#071158]/95 via-[#09145e]/95 to-[#0d1058]/95'
                    : 'border-[#3ce7ff]/30 bg-gradient-to-r from-[#060e4d]/95 via-[#081258]/95 to-[#060e4d]/95'
                }`}
              >
                {/* Pairing Top Bar when Both Legs are Visible (shows compact AGG pill) */}
                {group.bothLegsVisible && (
                  <div className="flex items-center justify-between gap-3 border-b border-[#3ce7ff]/20 bg-[#040836]/85 px-4 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[#3ce7ff]/40 bg-[#3ce7ff]/12 px-2 py-0.5 text-[10px] font-mono font-extrabold uppercase tracking-wider text-[#3ce7ff] whitespace-nowrap">
                        <Sparkles className="h-3 w-3" />
                        <span>Both Legs Played</span>
                      </span>
                      {group.group && (
                        <span className="text-[10px] font-mono font-bold text-[#9fb0e8] uppercase">
                          Group {group.group}
                        </span>
                      )}
                      {group.stageLabel && (
                        <span className="text-[10px] font-mono font-bold text-[#eaff28] uppercase">
                          {group.stageLabel}
                        </span>
                      )}
                    </div>

                    {/* Compact AGG Pill */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eaff28]/65 bg-[#eaff28]/15 px-3 py-0.5 font-sports text-[11px] font-black uppercase tracking-wider text-[#eaff28] whitespace-nowrap">
                        <Trophy className="h-3 w-3" />
                        <span>
                          AGG {group.aggregateA} - {group.aggregateB}
                        </span>
                      </span>
                      <span className="text-[10.5px] font-mono font-bold text-[#c5d0fa] whitespace-nowrap">
                        {aggAWins
                          ? `${teamAName} wins`
                          : aggBWins
                          ? `${teamBName} wins`
                          : 'Level on Agg'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Individual Result Rows */}
                <div className="divide-y divide-[#3ce7ff]/15">
                  {group.legs.map(({ leg, isEarlySecondLeg }) => {
                    // When both legs are shown in a paired tie, keep Team A on left & Team B on right
                    // so the AGG pill aligns intuitively across both legs.
                    // For a single un-paired leg, show the leg's actual Home on left & Away on right.
                    const useCanonicalSides = group.bothLegsVisible;
                    const leftUser = useCanonicalSides
                      ? group.teamAUser
                      : leg.result?.home_user || leg.fixture.home;
                    const rightUser = useCanonicalSides
                      ? group.teamBUser
                      : leg.result?.away_user || leg.fixture.away;

                    const leftPlayer = playerMap.get(leftUser);
                    const rightPlayer = playerMap.get(rightUser);
                    const leftName = leftPlayer?.team || leftUser;
                    const rightName = rightPlayer?.team || rightUser;

                    const leftScore = useCanonicalSides
                      ? (leg.teamAScore ?? 0)
                      : (leg.result?.home_score ?? 0);
                    const rightScore = useCanonicalSides
                      ? (leg.teamBScore ?? 0)
                      : (leg.result?.away_score ?? 0);

                    const leftWins =
                      leftScore > rightScore ||
                      Boolean(leg.result?.penaltyWinner && leg.result.penaltyWinner === leftUser);
                    const rightWins =
                      rightScore > leftScore ||
                      Boolean(leg.result?.penaltyWinner && leg.result.penaltyWinner === rightUser);

                    const isFirstLeg = leg.legNumber === 1;
                    const legBadgeText = group.isDoubleLegTie
                      ? isFirstLeg
                        ? `1ST LEG · MD ${leg.fixture.matchday}`
                        : `2ND LEG · MD ${leg.fixture.matchday}`
                      : `MD ${leg.fixture.matchday}`;

                    return (
                      <div
                        key={leg.fixture.id}
                        className="flex items-center gap-4 px-4 py-3"
                      >
                        {/* Left Leg Tag Column */}
                        <div className="w-[155px] shrink-0 flex flex-col items-start justify-center gap-1">
                          <span
                            className={`inline-flex items-center justify-center rounded-full border px-2.5 py-0.5 text-[10px] font-mono font-black uppercase tracking-wider whitespace-nowrap ${
                              !group.isDoubleLegTie
                                ? 'border-[#3ce7ff]/45 bg-[#071360] text-[#3ce7ff]'
                                : isFirstLeg
                                ? 'border-[#3ce7ff]/55 bg-[#3ce7ff]/15 text-[#3ce7ff]'
                                : 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                            }`}
                          >
                            {legBadgeText}
                          </span>
                          {isEarlySecondLeg && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#eaff28]/50 bg-[#eaff28]/12 px-2 py-0.5 text-[9px] font-mono font-extrabold uppercase tracking-wide text-[#eaff28] whitespace-nowrap">
                              <Flame className="h-2.5 w-2.5" />
                              <span>Played Early</span>
                            </span>
                          )}
                        </div>

                        {/* Center Matchup: Left Club — Score + FT — Right Club */}
                        <div className="grid flex-1 min-w-0 grid-cols-[1fr_140px_1fr] items-center gap-4">
                          {/* Left Player / Club */}
                          <div className="flex items-center justify-end gap-3 min-w-0">
                            <div className="min-w-0 text-right">
                              <p
                                className={`m-0 font-efootball-stencil font-club-name font-sports text-[15px] font-black truncate ${
                                  leftWins ? 'text-[#eaff28]' : 'text-white'
                                }`}
                                style={{ lineHeight: '1.2' }}
                                data-club-name="true"
                              >
                                {leftName}
                              </p>
                              <p
                                className="m-0 mt-0.5 text-[10px] font-mono text-[#3ce7ff] truncate"
                                style={{ lineHeight: '1.15' }}
                              >
                                @{leftUser}
                              </p>
                            </div>
                            {leftPlayer?.avatarUrl ? (
                              <img
                                src={leftPlayer.avatarUrl}
                                alt={leftName}
                                className={`h-10 w-10 rounded-full object-cover shrink-0 border-2 ${
                                  leftWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/55'
                                }`}
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div
                                className={`grid h-10 w-10 place-items-center rounded-full bg-[#071360] border-2 font-sports text-xs font-black text-white shrink-0 ${
                                  leftWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/55'
                                }`}
                              >
                                {leftUser.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>

                          {/* Center Score Box + FT Badge */}
                          <div className="flex flex-col items-center justify-center shrink-0">
                            <div className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3ce7ff]/55 bg-gradient-to-b from-[#071360] to-[#03072c] px-4 py-1.5 shadow-[0_4px_14px_rgba(0,0,0,0.45)] min-w-[96px]">
                              <span
                                className={`font-sports text-xl font-black tabular-nums leading-none ${
                                  leftWins ? 'text-[#eaff28]' : 'text-white'
                                }`}
                              >
                                {leftScore}
                              </span>
                              <span className="font-sports text-base font-bold text-[#3ce7ff]/80 leading-none">
                                -
                              </span>
                              <span
                                className={`font-sports text-xl font-black tabular-nums leading-none ${
                                  rightWins ? 'text-[#eaff28]' : 'text-white'
                                }`}
                              >
                                {rightScore}
                              </span>
                            </div>

                            <div className="mt-1 flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/18 border border-emerald-400/45 px-1.5 py-0.2 text-[9px] font-mono font-black uppercase tracking-wider text-emerald-300 leading-tight">
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                <span>FT</span>
                              </span>
                              {leg.result?.penaltyWinner && (
                                <span className="rounded bg-[#eaff28]/15 border border-[#eaff28]/45 px-1.5 py-0.2 text-[9px] font-mono font-black uppercase text-[#eaff28] leading-tight">
                                  PENS
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right Player / Club */}
                          <div className="flex items-center justify-start gap-3 min-w-0">
                            {rightPlayer?.avatarUrl ? (
                              <img
                                src={rightPlayer.avatarUrl}
                                alt={rightName}
                                className={`h-10 w-10 rounded-full object-cover shrink-0 border-2 ${
                                  rightWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/55'
                                }`}
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div
                                className={`grid h-10 w-10 place-items-center rounded-full bg-[#071360] border-2 font-sports text-xs font-black text-white shrink-0 ${
                                  rightWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/55'
                                }`}
                              >
                                {rightUser.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0 text-left">
                              <p
                                className={`m-0 font-efootball-stencil font-club-name font-sports text-[15px] font-black truncate ${
                                  rightWins ? 'text-[#eaff28]' : 'text-white'
                                }`}
                                style={{ lineHeight: '1.2' }}
                                data-club-name="true"
                              >
                                {rightName}
                              </p>
                              <p
                                className="m-0 mt-0.5 text-[10px] font-mono text-[#3ce7ff] truncate"
                                style={{ lineHeight: '1.15' }}
                              >
                                @{rightUser}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Right Side Context Badge (balances left 155px column cleanly) */}
                        <div className="w-[115px] shrink-0 flex flex-col items-end justify-center">
                          {group.bothLegsVisible ? (
                            <span className="text-[10px] font-mono font-bold text-[#9fb0e8] whitespace-nowrap">
                              Leg {leg.legNumber} of 2
                            </span>
                          ) : group.isDoubleLegTie ? (
                            <span className="text-[10px] font-mono font-bold text-[#9fb0e8] whitespace-nowrap">
                              {isFirstLeg ? '1st Leg FT' : '2nd Leg FT'}
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono font-bold text-[#9fb0e8] whitespace-nowrap">
                              Final Score
                            </span>
                          )}
                          {leg.result?.venue && (
                            <span className="mt-0.5 text-[9px] font-mono text-[#7f90cb] truncate max-w-full">
                              {leg.result.venue}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Official Footer Watermark */}
      <div className="relative z-10 mt-6 pt-4 border-t border-[#3ce7ff]/20 flex items-center justify-between text-[10.5px] text-[#8e9bd4] font-mono">
        <span className="flex items-center gap-2">
          <EFootballLogo className="h-4 w-4" priority />
          <span>{tournamentTitle} &middot; Official Today&apos;s Match Results Graphic</span>
        </span>
        <span>Matchday {activeMatchday} &middot; Telegram &amp; Social Ready</span>
      </div>
    </div>
  );
};

export default TodaysMatchResultsExportCard;
