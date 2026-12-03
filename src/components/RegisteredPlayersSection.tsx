import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  UserPlus,
  Send,
  Phone,
  Calendar,
  Check,
  Copy,
  Lock,
  Unlock,
  Eye,
  Trophy,
  Activity,
  Clock,
} from 'lucide-react';
import { Player, Fixture, MatchResult, TournamentFormat } from '../types/tournament';
import { getPlayerRegistrationTimestamp } from '../utils/playerDate';
import {
  getPlayerAdvancedAverages,
  getPlayerMatchHistory,
  getPlayerUpcomingFixtures,
  getPlayerStatusAndCondition,
} from '../utils/standings';
import { TeamAvatar, SectionEmptyState } from './EsportsUI';

interface RegisteredPlayersSectionProps {
  players: Player[];
  fixtures?: Fixture[];
  results?: MatchResult[];
  tournamentFormat?: TournamentFormat;
  isRegistrationOpen: boolean;
  isAdmin: boolean;
  resultsCount?: number;
  onOpenRegisterPlayer?: () => void;
  onSelectPlayer?: (player: Player) => void;
  onToggleRegistration?: (ended?: boolean) => void;
  onToast?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const RegisteredPlayersSection: React.FC<RegisteredPlayersSectionProps> = ({
  players,
  fixtures = [],
  results = [],
  tournamentFormat,
  isRegistrationOpen,
  isAdmin,
  resultsCount = 0,
  onOpenRegisterPlayer,
  onSelectPlayer,
  onToggleRegistration,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const playerMap = useMemo(
    () => new Map<string, Player>(players.map((pl) => [pl.user, pl])),
    [players]
  );

  const handleCopy = (text: string, key: string, label?: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
      if (onToast) onToast(`Copied ${label || text} to clipboard!`, 'info');
    } catch {
      if (onToast) onToast('Failed to copy to clipboard', 'error');
    }
  };

  const filteredPlayers = useMemo(() => {
    if (!searchQuery.trim()) return players;
    const q = searchQuery.toLowerCase().trim();
    return players.filter(
      (p) =>
        p.user.toLowerCase().includes(q) ||
        p.team.toLowerCase().includes(q) ||
        (p.telegramUsername && p.telegramUsername.toLowerCase().includes(q)) ||
        (p.phoneNumber && p.phoneNumber.includes(q))
    );
  }, [players, searchQuery]);

  return (
    <section
      id="registered-players"
      className="py-6 sm:py-8 border-b border-[#3ce7ff]/15 scroll-mt-[72px] font-efootball-stencil"
    >
      <div className="mx-auto max-w-6xl px-2.5 sm:px-4">
        {/* Header Block */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#3ce7ff]/15 pb-5">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono font-bold uppercase tracking-[0.18em]">
              <span className="text-[#3ce7ff]">Verified Contender Lineup</span>
              <span className="text-[#3ce7ff]/40">·</span>
              {isRegistrationOpen ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Registration Open</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Lock className="h-3 w-3" />
                  <span>Roster Locked · Season Active</span>
                </span>
              )}
            </p>

            <h2 className="mt-1 font-sports text-2xl sm:text-3xl font-black uppercase tracking-wide text-white m-0">
              Registered Clubs &amp; Players
            </h2>

            <p className="mt-1.5 text-xs sm:text-sm font-mono text-[#b9c4f0] max-w-2xl leading-relaxed">
              {isRegistrationOpen ? (
                <>
                  <strong className="text-[#eaff28]">Player registration is underway.</strong> Upcoming fixtures are hidden until registration closes.
                </>
              ) : (
                <>
                  Official competitor roster is finalized. Tap any club card to inspect full stats, match history, and upcoming fixtures.
                </>
              )}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-xl bg-[#050a3e] border border-[#3ce7ff]/30 px-3.5 py-2.5 text-xs font-mono font-bold text-[#3ce7ff] tabular-nums">
              {players.length} Contenders
            </span>

            {isRegistrationOpen && onOpenRegisterPlayer && (
              <button
                type="button"
                onClick={onOpenRegisterPlayer}
                className="min-h-[42px] flex items-center gap-1.5 rounded-xl bg-[#eaff28] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#050842] shadow-[0_0_16px_rgba(234,255,40,0.3)] hover:bg-[#f2ff66] active:scale-[0.98] transition-all cursor-pointer font-sports"
              >
                <UserPlus className="h-4 w-4" />
                <span>Register as Player</span>
              </button>
            )}

            {/* Admin Quick Registration Toggle */}
            {isAdmin && onToggleRegistration && (
              <button
                type="button"
                onClick={() => onToggleRegistration(isRegistrationOpen)}
                disabled={!isRegistrationOpen && resultsCount > 0}
                className={`min-h-[42px] flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-mono font-bold uppercase tracking-wider transition-colors ${
                  !isRegistrationOpen && resultsCount > 0
                    ? 'border-gray-600 bg-gray-800/70 text-gray-400 cursor-not-allowed opacity-60'
                    : isRegistrationOpen
                    ? 'border-amber-400/60 bg-amber-950/70 text-amber-300 hover:bg-amber-900/80 hover:text-white cursor-pointer'
                    : 'border-emerald-500/60 bg-emerald-950/70 text-emerald-300 hover:bg-emerald-900/80 hover:text-white cursor-pointer'
                }`}
                title={
                  !isRegistrationOpen && resultsCount > 0
                    ? 'Locked because match results have already been recorded'
                    : isRegistrationOpen
                    ? 'End registration and reveal upcoming matches on the main page'
                    : 'Re-open registration (hides upcoming matches again)'
                }
              >
                {isRegistrationOpen ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>End Registration &amp; Reveal Matches</span>
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    <span>{resultsCount > 0 ? 'Locked (Matches Started)' : 'Re-Open Registration'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Search Bar & Filter Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#3ce7ff]/80 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search club, @handle, or phone..."
              className="w-full min-h-[42px] rounded-xl border border-[#3ce7ff]/35 bg-[#050a3c]/90 pl-10 pr-4 py-2 text-xs font-mono text-white placeholder-[#8e9bd4] focus:border-[#3ce7ff] focus:outline-none transition-colors"
            />
          </div>

          <div className="text-xs font-mono text-[#9db0e8] tabular-nums">
            Showing <strong className="text-white">{filteredPlayers.length}</strong> of{' '}
            <strong className="text-[#eaff28]">{players.length}</strong> competitors
          </div>
        </div>

        {/* Players Roster Grid */}
        {players.length === 0 ? (
          <div className="mt-5">
            <SectionEmptyState
              icon={<Users className="h-7 w-7" />}
              title="No Contenders Registered Yet"
              description="The competitor lineup is open for enlistment. Register the first club to start building the tournament."
              tone="blue"
              action={
                onOpenRegisterPlayer ? (
                  <button
                    type="button"
                    onClick={onOpenRegisterPlayer}
                    className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-[#eaff28] px-5 py-2 text-xs font-black uppercase text-[#050842] shadow-lg hover:bg-[#f2ff66] transition-colors cursor-pointer font-sports"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>Register First Player</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="mt-5">
            <SectionEmptyState
              icon={<Search className="h-6 w-6" />}
              title="No Matching Competitors"
              description={`No registered club or handle matches "${searchQuery}".`}
              tone="violet"
              action={
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[40px] rounded-xl bg-[#3ce7ff] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#050842] hover:bg-[#7ef0ff] transition-colors cursor-pointer"
                >
                  Clear Search
                </button>
              }
            />
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredPlayers.map((p, idx) => {
              const reg = getPlayerRegistrationTimestamp(p);
              const upcoming = !isRegistrationOpen
                ? getPlayerUpcomingFixtures(p.user, fixtures, results)
                : [];
              const history = !isRegistrationOpen
                ? getPlayerMatchHistory(p.user, results)
                : [];
              const adv = !isRegistrationOpen
                ? getPlayerAdvancedAverages(p.user, results)
                : null;
              const statusCond = !isRegistrationOpen
                ? getPlayerStatusAndCondition(p, upcoming, history, tournamentFormat)
                : null;
              const lastMatch = history[0] || null;
              const recentForm = (p.form && p.form.length > 0
                ? p.form
                : [...history].reverse().map((m) => m.outcome)
              ).slice(-5);

              return (
                <div
                  key={p.id}
                  className="esports-panel flex flex-col justify-between rounded-2xl p-4 transition-colors hover:border-[#3ce7ff]/60 group relative"
                >
                  <div>
                    {/* Top Row: Avatar, Club Name, Seed/Rank Number */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectPlayer?.(p)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectPlayer?.(p);
                          }
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer text-left focus:outline-none"
                        title={`View ${p.team} (@${p.user}) official contender profile`}
                      >
                        <div className="relative shrink-0">
                          <TeamAvatar
                            src={p.avatarUrl}
                            name={p.team}
                            size="lg"
                            highlighted={!isRegistrationOpen && p.rank === 1 && p.points > 0}
                          />
                          <span
                            className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] text-[#050842] font-black border border-[#050842]"
                            aria-label="Verified"
                          >
                            ✓
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <strong className="block text-sm font-black text-white truncate font-sports group-hover:text-[#eaff28] transition-colors">
                            {p.team}
                          </strong>
                          <span className="block text-[11px] text-[#3ce7ff] font-mono truncate leading-tight mt-0.5 whitespace-nowrap">
                            @{p.user}
                          </span>
                        </div>
                      </div>

                      <span className="rounded-lg bg-[#050842] border border-[#3ce7ff]/30 px-2 py-0.5 text-[10px] font-mono font-bold text-[#8e9bd4] shrink-0">
                        #{!isRegistrationOpen ? p.rank : idx + 1}
                      </span>
                    </div>

                    {/* Contact Channels Row: Telegram & Phone */}
                    <div className="mt-3.5 pt-2.5 border-t border-[#3ce7ff]/15 space-y-2">
                      {/* Telegram Handle - Strictly separate from eFootball username */}
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#8e9bd4] flex items-center gap-1.5 shrink-0">
                          <Send className="h-3 w-3 text-[#3ce7ff]" />
                          <span>Telegram:</span>
                        </span>
                        <div className="flex items-center gap-1 min-w-0">
                          {p.telegramUsername?.trim() ? (
                            <>
                              <a
                                href={`https://t.me/${p.telegramUsername.trim().replace(/^@/, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-[#3ce7ff] truncate max-w-[120px] bg-[#071360] hover:bg-[#3ce7ff] hover:text-[#050842] px-2 py-0.5 rounded border border-[#3ce7ff]/30 transition-colors cursor-pointer"
                                title={`Open Telegram profile: @${p.telegramUsername.trim().replace(/^@/, '')}`}
                              >
                                @{p.telegramUsername.trim().replace(/^@/, '')}
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(
                                    `@${p.telegramUsername!.trim().replace(/^@/, '')}`,
                                    `tg-card-${p.id}`,
                                    `@${p.telegramUsername!.trim().replace(/^@/, '')}`
                                  )
                                }
                                className="rounded p-1 text-[#3ce7ff] hover:bg-[#3ce7ff]/20 transition-colors shrink-0"
                                title="Copy Telegram username"
                              >
                                {copiedKey === `tg-card-${p.id}` ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </>
                          ) : (
                            <span className="text-[10px] text-[#8e9bd4] italic px-1.5 py-0.5 rounded bg-[#050842]/60">
                              Not Provided
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Phone Number */}
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#8e9bd4] flex items-center gap-1.5 shrink-0">
                          <Phone className="h-3 w-3 text-[#eaff28]" />
                          <span>Phone:</span>
                        </span>
                        {p.phoneNumber ? (
                          <div className="flex items-center gap-1 min-w-0">
                            <a
                              href={`tel:${p.phoneNumber.replace(/[^\d+]/g, '')}`}
                              className="font-bold text-[#eaff28] truncate max-w-[120px] bg-[#071360] hover:bg-[#eaff28] hover:text-[#050842] px-2 py-0.5 rounded border border-[#eaff28]/30 transition-colors cursor-pointer"
                              title={`Direct dial: ${p.phoneNumber}`}
                            >
                              {p.phoneNumber}
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(p.phoneNumber!, `phone-card-${p.id}`, p.phoneNumber)}
                              className="rounded p-1 text-[#eaff28] hover:bg-[#eaff28]/20 transition-colors shrink-0"
                              title="Copy phone number"
                            >
                              {copiedKey === `phone-card-${p.id}` ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-[#8e9bd4] text-[10px] italic">Not provided</span>
                        )}
                      </div>
                    </div>

                    {/* POST-REGISTRATION ONLY: Status, Condition, Goals Scored/Conceded, Upcoming Fixtures & Last Result */}
                    {!isRegistrationOpen && statusCond && adv && (
                      <div className="mt-3 pt-2.5 border-t border-[#3ce7ff]/20 space-y-2.5">
                        {/* Status & Condition Badges */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9.5px] font-mono font-bold uppercase ${
                              statusCond.statusTone === 'champion'
                                ? 'border-[#eaff28]/70 bg-[#eaff28]/15 text-[#eaff28]'
                                : statusCond.statusTone === 'qualified'
                                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                                : statusCond.statusTone === 'qualifying'
                                ? 'border-[#3ce7ff]/60 bg-[#3ce7ff]/15 text-[#3ce7ff]'
                                : statusCond.statusTone === 'eliminated'
                                ? 'border-rose-500/60 bg-rose-500/15 text-rose-300'
                                : statusCond.statusTone === 'ready'
                                ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                                : 'border-[#3ce7ff]/40 bg-[#050842] text-[#3ce7ff]'
                            }`}
                          >
                            <Trophy className="h-2.5 w-2.5 shrink-0" />
                            <span>{statusCond.statusLabel}</span>
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[9.5px] font-mono font-bold uppercase ${
                              statusCond.conditionTone === 'peak'
                                ? 'border-[#eaff28]/70 bg-[#eaff28]/15 text-[#eaff28]'
                                : statusCond.conditionTone === 'good'
                                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                                : statusCond.conditionTone === 'pressure'
                                ? 'border-rose-400/60 bg-rose-500/15 text-rose-300'
                                : statusCond.conditionTone === 'steady'
                                ? 'border-[#3ce7ff]/60 bg-[#3ce7ff]/15 text-[#3ce7ff]'
                                : 'border-[#8e9bd4]/40 bg-[#050842] text-[#b9c4f0]'
                            }`}
                            title={statusCond.conditionNote}
                          >
                            <Activity className="h-2.5 w-2.5 shrink-0" />
                            <span>
                              {statusCond.conditionArrow} {statusCond.conditionLabel}
                            </span>
                          </span>
                        </div>

                        {/* Total Goals Scored / Conceded / GD / PTS Strip */}
                        <div className="grid grid-cols-4 gap-1 text-center">
                          <div className="rounded-lg border border-emerald-400/25 bg-[#050842]/80 py-1 px-1">
                            <span className="block text-[8px] font-mono uppercase text-emerald-300">
                              Scored
                            </span>
                            <span className="font-sports text-xs font-black text-[#eaff28]">
                              {adv.goalsScored}
                            </span>
                          </div>
                          <div className="rounded-lg border border-rose-400/25 bg-[#050842]/80 py-1 px-1">
                            <span className="block text-[8px] font-mono uppercase text-rose-300">
                              Conceded
                            </span>
                            <span className="font-sports text-xs font-black text-rose-300">
                              {adv.goalsConceded}
                            </span>
                          </div>
                          <div className="rounded-lg border border-[#3ce7ff]/20 bg-[#050842]/80 py-1 px-1">
                            <span className="block text-[8px] font-mono uppercase text-[#8e9bd4]">
                              GD
                            </span>
                            <span
                              className={`font-sports text-xs font-black ${
                                p.gd >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {p.gd > 0 ? `+${p.gd}` : p.gd}
                            </span>
                          </div>
                          <div className="rounded-lg border border-[#3ce7ff]/20 bg-[#050842]/80 py-1 px-1">
                            <span className="block text-[8px] font-mono uppercase text-[#3ce7ff]">
                              PTS
                            </span>
                            <span className="font-sports text-xs font-black text-white">
                              {p.points}
                            </span>
                          </div>
                        </div>

                        {/* Recent Form Badges (if played) */}
                        {recentForm.length > 0 && (
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span className="text-[#8e9bd4]">
                              Record: <strong className="text-white">{p.w}W-{p.d}D-{p.l}L</strong>
                            </span>
                            <div className="flex items-center gap-0.5">
                              {recentForm.map((res, fIdx) => (
                                <span
                                  key={fIdx}
                                  className={`inline-flex h-4 w-4 items-center justify-center rounded text-[8.5px] font-black border ${
                                    res === 'W'
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                                      : res === 'D'
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                                      : 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                                  }`}
                                >
                                  {res}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Upcoming Fixtures (Up to 2 shown directly on card) */}
                        <div className="rounded-xl border border-[#3ce7ff]/20 bg-[#050842]/75 p-2 space-y-1">
                          <div className="flex items-center justify-between text-[9.5px] font-mono uppercase text-[#3ce7ff]">
                            <span className="flex items-center gap-1 font-bold">
                              <Clock className="h-2.5 w-2.5" />
                              <span>Upcoming ({upcoming.length})</span>
                            </span>
                            {upcoming.length > 2 && (
                              <span className="text-[9px] text-[#eaff28]">+{upcoming.length - 2} more</span>
                            )}
                          </div>
                          {upcoming.length > 0 ? (
                            upcoming.slice(0, 2).map((uf) => {
                              const isHome = uf.home === p.user;
                              const oppUser = isHome ? uf.away : uf.home;
                              const oppName = playerMap.get(oppUser)?.team || oppUser;
                              return (
                                <div
                                  key={uf.id}
                                  className="flex items-center justify-between gap-1.5 text-[10.5px] font-mono bg-[#071056]/70 rounded px-1.5 py-0.5"
                                >
                                  <span className="text-white truncate">
                                    {isHome ? 'vs' : '@'} <strong className="text-[#eaff28]">{oppName}</strong>
                                  </span>
                                  <span className="text-[9px] text-[#3ce7ff] shrink-0">
                                    {uf.stage ? uf.stage : `MD ${uf.matchday}`}
                                  </span>
                                </div>
                              );
                            })
                          ) : (
                            <p className="text-[10px] font-mono text-[#8e9bd4] italic m-0">
                              No upcoming fixtures
                            </p>
                          )}
                        </div>

                        {/* Last Match Result */}
                        <div className="rounded-xl border border-[#3ce7ff]/20 bg-[#050842]/75 p-2">
                          <span className="block text-[9.5px] font-mono font-bold uppercase text-[#b9c4f0] mb-1">
                            Last Match Result
                          </span>
                          {lastMatch ? (
                            <div className="flex items-center justify-between gap-1.5 text-[10.5px] font-mono bg-[#071056]/70 rounded px-1.5 py-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`inline-flex h-4 w-4 items-center justify-center rounded text-[9px] font-black shrink-0 border ${
                                    lastMatch.outcome === 'W'
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                                      : lastMatch.outcome === 'D'
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                                      : 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                                  }`}
                                >
                                  {lastMatch.outcome}
                                </span>
                                <span className="text-white truncate">
                                  {lastMatch.isHome ? 'vs' : '@'}{' '}
                                  {playerMap.get(lastMatch.opponent)?.team || lastMatch.opponent}
                                </span>
                              </div>
                              <span className="font-sports font-black text-[#eaff28] shrink-0">
                                {lastMatch.myScore}-{lastMatch.opponentScore}
                              </span>
                            </div>
                          ) : (
                            <p className="text-[10px] font-mono text-[#8e9bd4] italic m-0">
                              No matches played yet
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Registration Date & Time Stamp */}
                  <div className="mt-3 pt-2.5 border-t border-[#3ce7ff]/15">
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-[#8e9bd4]">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#3ce7ff]" />
                        <span>Registered:</span>
                      </span>
                      <span className="text-white font-semibold">
                        {reg.dateStr} &middot; <strong className="text-[#eaff28]">{reg.timeStr}</strong>
                      </span>
                    </div>

                    {/* View Profile Action Link */}
                    <button
                      type="button"
                      onClick={() => onSelectPlayer?.(p)}
                      className="mt-2.5 w-full min-h-[40px] flex items-center justify-center gap-1.5 rounded-xl border border-[#3ce7ff]/30 bg-[#060e4a] hover:bg-[#3ce7ff] hover:text-[#050842] py-2 text-[11px] font-mono font-bold text-[#3ce7ff] transition-colors cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Contender Profile</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
