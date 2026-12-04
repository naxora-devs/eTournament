import React from 'react';
import { Trophy, Calendar, MapPin, CheckCircle2, Flame } from 'lucide-react';
import { MatchResult, Player } from '../types/tournament';
import { EFootballLogo } from './EFootballLogo';

export interface SingleMatchResultExportCardProps {
  result: MatchResult;
  homePlayer?: Player;
  awayPlayer?: Player;
  cardRef?: React.RefObject<HTMLDivElement | null>;
}

export const SingleMatchResultExportCard: React.FC<SingleMatchResultExportCardProps> = ({
  result,
  homePlayer,
  awayPlayer,
  cardRef,
}) => {
  const homeTeam = homePlayer?.team || result.home_user;
  const awayTeam = awayPlayer?.team || result.away_user;
  const homeScore = result.home_score ?? 0;
  const awayScore = result.away_score ?? 0;

  const isPenaltyDecided = Boolean(result.penaltyWinner);
  const homeWins =
    homeScore > awayScore || (isPenaltyDecided && result.penaltyWinner === result.home_user);
  const awayWins =
    awayScore > homeScore || (isPenaltyDecided && result.penaltyWinner === result.away_user);
  const isDraw = !homeWins && !awayWins;

  const totalGoals = homeScore + awayScore;

  const stageLabel = result.isKnockout
    ? (result.stage || 'KNOCKOUT MATCH').toUpperCase()
    : result.group
    ? `GROUP ${result.group} · MATCHDAY ${result.matchday}`
    : `MATCHDAY ${result.matchday}`;

  const resultHeadline = homeWins
    ? `${homeTeam} VICTORY`
    : awayWins
    ? `${awayTeam} VICTORY`
    : 'HONORS EVEN · FULL-TIME DRAW';

  return (
    <div
      ref={cardRef}
      className="relative overflow-hidden rounded-3xl border-2 border-[#3ce7ff]/45 bg-gradient-to-b from-[#071056] via-[#040836] to-[#01041c] text-white shadow-2xl p-8 select-none w-[1080px] min-w-[1080px] mx-auto"
      style={{
        boxSizing: 'border-box',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Broadcast background glows */}
      <div className="absolute -top-28 -left-28 w-96 h-96 rounded-full bg-[#3ce7ff]/14 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-28 -right-28 w-96 h-96 rounded-full bg-[#eaff28]/14 blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[220px] rounded-full bg-[#3b82f6]/12 blur-3xl pointer-events-none" />

      {/* Top Official Header */}
      <div className="relative z-10 flex items-center justify-between gap-4 border-b border-[#3ce7ff]/25 pb-5 mb-7">
        <div className="flex items-center gap-3.5">
          <div className="grid h-13 w-13 place-items-center rounded-2xl border-2 border-[#eaff28] bg-gradient-to-br from-[#0a1874] to-[#02062d] p-2 shadow-[0_0_20px_rgba(234,255,40,0.35)]">
            <EFootballLogo className="h-8 w-8" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="h-2 w-2 rounded-full bg-[#eaff28] shadow-[0_0_8px_#eaff28] inline-block" />
              <p className="font-efootball-stencil m-0 text-[11px] font-black uppercase tracking-[0.16em] text-[#eaff28]">
                ETHIOPIAN ESPORTS LEAGUE &middot; OFFICIAL MATCH RESULT
              </p>
            </div>
            <h2 className="font-efootball-stencil font-sports m-0 text-2xl font-black tracking-wide text-white">
              FULL-TIME SCOREBOARD
            </h2>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3ce7ff]/50 bg-[#081566] px-4 py-1 text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#3ce7ff]">
            <Calendar className="h-3.5 w-3.5" />
            <span>{stageLabel}</span>
          </span>
          {result.submitted_at && (
            <span className="text-[10px] font-mono text-[#8e9bd4]">
              Recorded {new Date(result.submitted_at).toLocaleDateString()}
            </span>
          )}
        </div>
      </div>

      {/* Main Broadcast Scoreboard Stage */}
      <div className="relative z-10 rounded-3xl border border-[#3ce7ff]/30 bg-gradient-to-r from-[#071158]/95 via-[#0b1566]/95 to-[#071158]/95 px-8 py-9 shadow-[inset_0_1px_0_rgba(60,231,255,0.22),0_20px_50px_rgba(2,4,28,0.65)]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-6">
          {/* Home Team Side */}
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="relative mb-4">
              {homePlayer?.avatarUrl ? (
                <img
                  src={homePlayer.avatarUrl}
                  alt={homeTeam}
                  className={`h-28 w-28 rounded-full object-cover border-4 shadow-xl ${
                    homeWins
                      ? 'border-[#eaff28] shadow-[0_0_28px_rgba(234,255,40,0.45)]'
                      : 'border-[#3ce7ff]/60'
                  }`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className={`grid h-28 w-28 place-items-center rounded-full bg-[#050b44] border-4 font-sports text-3xl font-black text-white shadow-xl ${
                    homeWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/60'
                  }`}
                >
                  {result.home_user.slice(0, 2).toUpperCase()}
                </div>
              )}
              {homeWins && (
                <span className="absolute -top-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-[#eaff28] text-[#050842] shadow-[0_0_14px_rgba(234,255,40,0.6)]">
                  <Trophy className="h-4 w-4 stroke-[2.5]" />
                </span>
              )}
            </div>

            <span className="mb-1.5 rounded-full border border-[#3ce7ff]/35 bg-[#040938] px-3 py-0.5 text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-[#3ce7ff]">
              HOME
            </span>
            <h3
              className={`m-0 font-efootball-stencil font-club-name font-sports text-2xl font-black leading-tight max-w-full truncate ${
                homeWins ? 'text-[#eaff28]' : 'text-white'
              }`}
              data-club-name="true"
            >
              {homeTeam}
            </h3>
            <p className="m-0 mt-1 text-xs font-mono font-semibold text-[#3ce7ff]">
              @{result.home_user}
            </p>
            {homePlayer && (
              <p className="m-0 mt-1.5 text-[10.5px] font-mono text-[#9fb0e8]">
                {homePlayer.w}W-{homePlayer.d}D-{homePlayer.l}L &middot; {homePlayer.points} PTS
              </p>
            )}
          </div>

          {/* Center Massive Score Box */}
          <div className="flex flex-col items-center justify-center px-3">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-1 text-[10.5px] font-mono font-extrabold uppercase tracking-[0.18em] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>FULL TIME</span>
            </span>

            <div className="flex items-center justify-center gap-4 rounded-2xl border-2 border-[#3ce7ff]/55 bg-gradient-to-b from-[#040836] to-[#020520] px-8 py-5 shadow-[0_12px_35px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(60,231,255,0.28)]">
              <span
                className={`font-sports text-6xl font-black tabular-nums leading-none ${
                  homeWins ? 'text-[#eaff28]' : 'text-white'
                }`}
              >
                {homeScore}
              </span>
              <span className="font-sports text-4xl font-black text-[#3ce7ff]/75 leading-none">
                -
              </span>
              <span
                className={`font-sports text-6xl font-black tabular-nums leading-none ${
                  awayWins ? 'text-[#eaff28]' : 'text-white'
                }`}
              >
                {awayScore}
              </span>
            </div>

            {isPenaltyDecided && (
              <span className="mt-3 rounded-lg border border-[#eaff28]/55 bg-[#eaff28]/15 px-3 py-1 text-[11px] font-mono font-black uppercase tracking-wider text-[#eaff28]">
                Penalties: {result.penaltyHomeScore ?? '—'} - {result.penaltyAwayScore ?? '—'}
              </span>
            )}

            <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#040938]/90 px-3 py-1 text-[10.5px] font-mono font-bold text-[#c5d0fa]">
              <Flame className="h-3.5 w-3.5 text-[#eaff28]" />
              <span>
                {totalGoals} {totalGoals === 1 ? 'Total Goal' : 'Total Goals'}
              </span>
            </span>
          </div>

          {/* Away Team Side */}
          <div className="flex flex-col items-center text-center min-w-0">
            <div className="relative mb-4">
              {awayPlayer?.avatarUrl ? (
                <img
                  src={awayPlayer.avatarUrl}
                  alt={awayTeam}
                  className={`h-28 w-28 rounded-full object-cover border-4 shadow-xl ${
                    awayWins
                      ? 'border-[#eaff28] shadow-[0_0_28px_rgba(234,255,40,0.45)]'
                      : 'border-[#3ce7ff]/60'
                  }`}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className={`grid h-28 w-28 place-items-center rounded-full bg-[#050b44] border-4 font-sports text-3xl font-black text-white shadow-xl ${
                    awayWins ? 'border-[#eaff28]' : 'border-[#3ce7ff]/60'
                  }`}
                >
                  {result.away_user.slice(0, 2).toUpperCase()}
                </div>
              )}
              {awayWins && (
                <span className="absolute -top-2 -right-2 grid h-9 w-9 place-items-center rounded-full bg-[#eaff28] text-[#050842] shadow-[0_0_14px_rgba(234,255,40,0.6)]">
                  <Trophy className="h-4 w-4 stroke-[2.5]" />
                </span>
              )}
            </div>

            <span className="mb-1.5 rounded-full border border-violet-400/40 bg-[#040938] px-3 py-0.5 text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-violet-300">
              AWAY
            </span>
            <h3
              className={`m-0 font-efootball-stencil font-club-name font-sports text-2xl font-black leading-tight max-w-full truncate ${
                awayWins ? 'text-[#eaff28]' : 'text-white'
              }`}
              data-club-name="true"
            >
              {awayTeam}
            </h3>
            <p className="m-0 mt-1 text-xs font-mono font-semibold text-[#3ce7ff]">
              @{result.away_user}
            </p>
            {awayPlayer && (
              <p className="m-0 mt-1.5 text-[10.5px] font-mono text-[#9fb0e8]">
                {awayPlayer.w}W-{awayPlayer.d}D-{awayPlayer.l}L &middot; {awayPlayer.points} PTS
              </p>
            )}
          </div>
        </div>

        {/* Verdict Ribbon */}
        <div className="mt-7 pt-5 border-t border-[#3ce7ff]/20 flex flex-wrap items-center justify-center gap-3">
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-5 py-1.5 font-sports text-xs font-black uppercase tracking-[0.14em] ${
              isDraw
                ? 'border-[#3ce7ff]/50 bg-[#3ce7ff]/15 text-[#3ce7ff]'
                : 'border-[#eaff28]/60 bg-[#eaff28]/15 text-[#eaff28]'
            }`}
          >
            {!isDraw && <Trophy className="h-3.5 w-3.5" />}
            <span>{resultHeadline}</span>
          </span>

          {result.venue && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3ce7ff]/30 bg-[#040938] px-3.5 py-1.5 text-[11px] font-mono text-[#c5d0fa]">
              <MapPin className="h-3.5 w-3.5 text-[#3ce7ff]" />
              <span>{result.venue}</span>
            </span>
          )}
        </div>
      </div>

      {/* Official Footer Stamp */}
      <div className="relative z-10 mt-6 pt-4 border-t border-[#3ce7ff]/20 flex items-center justify-between text-[10.5px] text-[#8e9bd4] font-mono">
        <span className="flex items-center gap-2">
          <EFootballLogo className="h-4 w-4" />
          <span>Official Single Match Result &middot; Ethiopian Esports League</span>
        </span>
        <span>Telegram &amp; Social Broadcast Ready</span>
      </div>
    </div>
  );
};

export default SingleMatchResultExportCard;
