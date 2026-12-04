import React, { useMemo } from 'react';
import {
  Users,
  Shield,
  CheckCircle2,
  Clock,
  Trophy,
  UserPlus,
  CalendarClock,
  Megaphone,
  Image as ImageIcon,
  SlidersHorizontal,
  Download,
  CloudUpload,
  AlertTriangle,
  ArrowRight,
  Lock,
  Unlock,
  Activity,
  Edit3,
  Check,
  Swords,
  Layers,
  CalendarDays,
  Bell,
} from 'lucide-react';
import {
  Player,
  Fixture,
  MatchResult,
  TournamentFormat,
  MatchClockConfig,
  TournamentSettings,
} from '../types/tournament';
import { getMatchClockStatus } from '../utils/countryClock';
import { getPlayerRegistrationTimestamp } from '../utils/playerDate';
import { buildMatchupGroups } from '../utils/fixtureGrouping';
import { isDoubleLegGroupingActive } from '../utils/tournamentSettings';
import { TeamAvatar } from './EsportsUI';

export type AdminSectionId =
  | 'dashboard'
  | 'tournament'
  | 'players'
  | 'content'
  | 'settings';

export type AdminSubTabId =
  | 'results'
  | 'clock'
  | 'format'
  | 'roster'
  | 'stats'
  | 'media'
  | 'announcements'
  | 'preferences'
  | 'maintenance';

interface AdminDashboardOverviewProps {
  players: Player[];
  fixtures: Fixture[];
  results: MatchResult[];
  isRegistrationOpen: boolean;
  tournamentFormat: TournamentFormat;
  tournamentSettings: TournamentSettings;
  clockConfig: MatchClockConfig;
  totalMatchdays: number;
  nextPendingMatchday: { matchday: number; pendingCount: number } | null;
  isCloudSignedIn: boolean;
  isCloudAdminVerified: boolean;
  hasPendingCloudSync: boolean;
  isPublishingCloud: boolean;
  publishFeedback: { text: string; isError: boolean } | null;
  onPublishCloudNow?: () => void;
  onOpenAuthModal?: () => void;
  onNavigateSection: (section: AdminSectionId, subTab?: AdminSubTabId) => void;
  onOpenRegisterPlayer: () => void;
  onToggleRegistration?: (ended?: boolean) => void;
  onExportData: () => void;
  onSelectPlayer?: (player: Player) => void;
  onQuickScoreFixture?: (fixture: Fixture) => void;
}

interface ActivityItem {
  id: string;
  kind: 'match' | 'postponed' | 'player';
  title: string;
  detail: string;
  timestampMs: number;
  timeLabel: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface UpcomingSummaryItem {
  key: string;
  fixture: Fixture;
  isPostponed: boolean;
  stageLabel: string;
  homePlayer?: Player;
  awayPlayer?: Player;
}

function formatRelativeTime(timestampMs: number): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return 'Recorded';
  const diffSec = Math.floor((Date.now() - timestampMs) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export const AdminDashboardOverview: React.FC<AdminDashboardOverviewProps> = ({
  players,
  fixtures,
  results,
  isRegistrationOpen,
  tournamentFormat,
  tournamentSettings,
  clockConfig,
  totalMatchdays,
  nextPendingMatchday,
  isCloudSignedIn,
  isCloudAdminVerified,
  hasPendingCloudSync,
  isPublishingCloud,
  publishFeedback,
  onPublishCloudNow,
  onOpenAuthModal,
  onNavigateSection,
  onOpenRegisterPlayer,
  onToggleRegistration,
  onExportData,
  onSelectPlayer,
  onQuickScoreFixture,
}) => {
  const playerMap = useMemo(
    () => new Map(players.map((p) => [p.user, p])),
    [players]
  );

  const completedResults = useMemo(
    () => results.filter((r) => !r.isPostponed),
    [results]
  );
  const postponedResults = useMemo(
    () => results.filter((r) => r.isPostponed),
    [results]
  );

  const uniqueTeamsCount = useMemo(() => {
    const names = new Set(
      players
        .map((p) => (p.team || '').trim().toLowerCase())
        .filter(Boolean)
    );
    return names.size;
  }, [players]);

  const doubleLegActive = isDoubleLegGroupingActive(tournamentSettings);

  const matchupGroups = useMemo(
    () =>
      buildMatchupGroups(fixtures, results, tournamentFormat, {
        enableDoubleLegGrouping: doubleLegActive,
        matchdayOrder: tournamentSettings.matchdayOrder,
      }),
    [fixtures, results, tournamentFormat, doubleLegActive, tournamentSettings.matchdayOrder]
  );

  const individualMatchesCount = fixtures.length;
  const totalMatchupsCount = matchupGroups.length;
  const upcomingCount = Math.max(
    0,
    fixtures.length - completedResults.length - postponedResults.length
  );
  const completionPct =
    fixtures.length > 0
      ? Math.min(100, Math.round((completedResults.length / fixtures.length) * 100))
      : 0;

  const totalGoals = useMemo(
    () =>
      completedResults.reduce(
        (sum, r) => sum + (r.home_score || 0) + (r.away_score || 0),
        0
      ),
    [completedResults]
  );

  const formatLabel =
    tournamentFormat === 'knockout' ||
    tournamentFormat === 'group_knockout' ||
    tournamentFormat === 'knockout_cup'
      ? 'Knockout Cup'
      : tournamentFormat === 'group_stage'
      ? 'Group Stage & Playoffs'
      : tournamentFormat === 'league_single'
      ? 'Single-Leg League'
      : 'Double-Leg League';

  const clockStatus = useMemo(
    () => getMatchClockStatus(clockConfig, new Date()),
    [clockConfig]
  );

  // Upcoming Match Summary: next 5 pending or postponed fixtures ready to be played & scored
  const upcomingMatchesList = useMemo<UpcomingSummaryItem[]>(() => {
    const resultByKey = new Map<string, MatchResult>();
    results.forEach((r) => {
      resultByKey.set(`${r.matchday}|${r.home_user}|${r.away_user}`, r);
    });

    const pending: UpcomingSummaryItem[] = [];
    for (const f of fixtures) {
      const existing = resultByKey.get(`${f.matchday}|${f.home}|${f.away}`);
      if (existing && !existing.isPostponed) continue;

      const stageParts: string[] = [];
      if (f.stage && f.stage !== 'League') {
        stageParts.push(f.stage);
      } else {
        stageParts.push(`Matchday ${f.matchday}`);
      }
      if (f.group) stageParts.push(`Group ${f.group}`);
      if (existing?.isPostponed) stageParts.push('Postponed');

      pending.push({
        key: `${f.matchday}-${f.home}-${f.away}`,
        fixture: f,
        isPostponed: Boolean(existing?.isPostponed),
        stageLabel: stageParts.join(' · '),
        homePlayer: playerMap.get(f.home),
        awayPlayer: playerMap.get(f.away),
      });

      if (pending.length >= 5) break;
    }

    return pending;
  }, [fixtures, results, playerMap]);

  // Actionable notifications built strictly from live tournament state
  const notifications = useMemo(() => {
    const items: {
      id: string;
      tone: 'warning' | 'info' | 'success';
      title: string;
      description: string;
      actionLabel?: string;
      onAction?: () => void;
    }[] = [];

    if (!isCloudSignedIn) {
      items.push({
        id: 'cloud-auth',
        tone: 'warning',
        title: 'Cloud sync not connected',
        description:
          'Sign in with your Google admin account so score and setting updates sync to all visitors.',
        actionLabel: 'Sign In',
        onAction: onOpenAuthModal,
      });
    } else if (hasPendingCloudSync) {
      items.push({
        id: 'pending-sync',
        tone: 'warning',
        title: 'Unpublished local changes pending',
        description:
          'Recent updates are saved on this device. Publish now to push live standings and fixtures.',
        actionLabel: isPublishingCloud ? 'Publishing...' : 'Publish Live',
        onAction: onPublishCloudNow,
      });
    }

    if (postponedResults.length > 0) {
      items.push({
        id: 'postponed-matches',
        tone: 'warning',
        title: `${postponedResults.length} postponed ${
          postponedResults.length === 1 ? 'match requires' : 'matches require'
        } attention`,
        description:
          'Open Match Results to record final scores once postponed fixtures are completed.',
        actionLabel: 'Review',
        onAction: () => onNavigateSection('tournament', 'results'),
      });
    }

    if (players.length === 0) {
      items.push({
        id: 'empty-roster',
        tone: 'info',
        title: 'No players registered yet',
        description:
          'Add competitors to generate the match schedule and activate live standings.',
        actionLabel: 'Register',
        onAction: onOpenRegisterPlayer,
      });
    } else if (isRegistrationOpen) {
      items.push({
        id: 'reg-open',
        tone: 'info',
        title: 'Player registration is open',
        description:
          'Public fixture pairings remain hidden until you conclude registration.',
        actionLabel: onToggleRegistration ? 'End Registration' : 'Manage Roster',
        onAction: onToggleRegistration
          ? () => onToggleRegistration(true)
          : () => onNavigateSection('players', 'roster'),
      });
    }

    if (clockConfig.enabled) {
      items.push({
        id: 'clock-active',
        tone: 'success',
        title: `Countdown active · ${clockStatus.matchdayLabel} (${clockStatus.scheduleSummary})`,
        description: `Window ${clockStatus.startTimePhone} — ${clockStatus.endTimePhone} · ${clockStatus.phaseLabel}.`,
        actionLabel: 'Edit Clock',
        onAction: () => onNavigateSection('tournament', 'clock'),
      });
    }

    if (
      tournamentSettings.enableAnnouncements &&
      tournamentSettings.announcements.length > 0
    ) {
      items.push({
        id: 'announcements-live',
        tone: 'info',
        title: `${tournamentSettings.announcements.length} public ${
          tournamentSettings.announcements.length === 1
            ? 'announcement is'
            : 'announcements are'
        } active`,
        description: 'Displayed in the public tournament banner.',
        actionLabel: 'Manage',
        onAction: () => onNavigateSection('content', 'announcements'),
      });
    }

    return items;
  }, [
    isCloudSignedIn,
    hasPendingCloudSync,
    isPublishingCloud,
    postponedResults.length,
    players.length,
    isRegistrationOpen,
    clockConfig.enabled,
    clockStatus,
    tournamentSettings.enableAnnouncements,
    tournamentSettings.announcements.length,
    onOpenAuthModal,
    onPublishCloudNow,
    onNavigateSection,
    onOpenRegisterPlayer,
    onToggleRegistration,
  ]);

  // Recent tournament activity feed strictly from stored results & registrations
  const recentActivities = useMemo<ActivityItem[]>(() => {
    const feed: ActivityItem[] = [];

    results.forEach((r) => {
      const homeName = playerMap.get(r.home_user)?.team || r.home_user;
      const awayName = playerMap.get(r.away_user)?.team || r.away_user;
      const ts = r.submitted_at ? new Date(r.submitted_at).getTime() : 0;
      if (r.isPostponed) {
        feed.push({
          id: `res-${r.id}`,
          kind: 'postponed',
          title: `${homeName} vs ${awayName} postponed`,
          detail: `Matchday ${r.matchday}${
            r.rescheduledMatchday ? ` · Rescheduled to MD ${r.rescheduledMatchday}` : ''
          }`,
          timestampMs: Number.isFinite(ts) ? ts : 0,
          timeLabel: formatRelativeTime(ts),
          actionLabel: 'Open',
          onAction: () => onNavigateSection('tournament', 'results'),
        });
      } else {
        feed.push({
          id: `res-${r.id}`,
          kind: 'match',
          title: `${homeName} ${r.home_score} – ${r.away_score} ${awayName}`,
          detail: `Matchday ${r.matchday}${r.stage ? ` · ${r.stage}` : ''}${
            r.penaltyWinner ? ` · Pens: ${r.penaltyWinner}` : ''
          }`,
          timestampMs: Number.isFinite(ts) ? ts : 0,
          timeLabel: formatRelativeTime(ts),
          actionLabel: 'Edit',
          onAction: () => onNavigateSection('tournament', 'results'),
        });
      }
    });

    players.forEach((p) => {
      const reg = getPlayerRegistrationTimestamp(p);
      const rawIso = p.registeredAt;
      const ts = rawIso ? new Date(rawIso).getTime() : 0;
      feed.push({
        id: `player-${p.id}`,
        kind: 'player',
        title: `${p.team || p.user} registered`,
        detail: `@${p.user} · ${reg.dateStr}`,
        timestampMs: Number.isFinite(ts) ? ts : 0,
        timeLabel: ts > 0 ? formatRelativeTime(ts) : reg.dateStr,
        actionLabel: 'Profile',
        onAction: () => onSelectPlayer?.(p),
      });
    });

    return feed
      .sort((a, b) => b.timestampMs - a.timestampMs)
      .slice(0, 6);
  }, [results, players, playerMap, onNavigateSection, onSelectPlayer]);

  const topStandings = useMemo(() => players.slice(0, 4), [players]);

  const kpiCards = [
    {
      id: 'players',
      label: 'Registered Players',
      value: players.length,
      sub: isRegistrationOpen ? 'Registration open' : 'Roster locked',
      icon: <Users className="h-4 w-4 text-[#3ce7ff]" />,
      iconBg: 'bg-[#3ce7ff]/12 border-[#3ce7ff]/25',
      valueClass: 'text-white',
    },
    {
      id: 'teams',
      label: 'Total Teams',
      value: uniqueTeamsCount,
      sub: formatLabel,
      icon: <Shield className="h-4 w-4 text-[#60a5fa]" />,
      iconBg: 'bg-[#3b82f6]/14 border-[#3b82f6]/28',
      valueClass: 'text-white',
    },
    {
      id: 'individual-matches',
      label: 'Individual Matches',
      value: individualMatchesCount,
      sub: `${totalMatchdays} ${totalMatchdays === 1 ? 'matchday' : 'matchdays'}`,
      icon: <Swords className="h-4 w-4 text-[#a78bfa]" />,
      iconBg: 'bg-[#8b5cf6]/14 border-[#8b5cf6]/28',
      valueClass: 'text-white',
    },
    {
      id: 'matchups',
      label: 'Total Matchups',
      value: totalMatchupsCount,
      sub:
        doubleLegActive && totalMatchupsCount < individualMatchesCount
          ? 'Two-leg pairings'
          : 'Fixture pairings',
      icon: <Layers className="h-4 w-4 text-[#c084fc]" />,
      iconBg: 'bg-purple-500/14 border-purple-400/28',
      valueClass: 'text-white',
    },
    {
      id: 'completed',
      label: 'Completed Matches',
      value: completedResults.length,
      sub: `${totalGoals} goals scored`,
      progressPct: completionPct,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" />,
      iconBg: 'bg-emerald-500/12 border-emerald-400/25',
      valueClass: 'text-emerald-300',
    },
    {
      id: 'upcoming',
      label: 'Upcoming Matches',
      value: upcomingCount,
      sub:
        postponedResults.length > 0
          ? `${postponedResults.length} postponed`
          : nextPendingMatchday
          ? `Next: MD ${nextPendingMatchday.matchday}`
          : 'Schedule finished',
      icon: <Clock className="h-4 w-4 text-[#3ce7ff]" />,
      iconBg: 'bg-[#2563eb]/16 border-[#3ce7ff]/25',
      valueClass: 'text-[#3ce7ff]',
    },
  ];

  const quickActions = [
    {
      id: 'record-score',
      label: 'Record Match Score',
      subtitle: nextPendingMatchday
        ? `MD ${nextPendingMatchday.matchday} · ${nextPendingMatchday.pendingCount} pending`
        : 'All fixtures up to date',
      icon: <Edit3 className="h-4 w-4 text-white" />,
      primary: true,
      onClick: () => onNavigateSection('tournament', 'results'),
    },
    {
      id: 'register-player',
      label: 'Register Player',
      subtitle: isRegistrationOpen ? 'Add new competitor' : 'Roster currently locked',
      icon: <UserPlus className="h-4 w-4 text-[#3ce7ff]" />,
      disabled: !isRegistrationOpen,
      onClick: onOpenRegisterPlayer,
    },
    {
      id: 'clock-schedule',
      label: 'Matchday Clock',
      subtitle: clockConfig.enabled ? clockStatus.scheduleSummary : 'Countdown paused',
      icon: <CalendarClock className="h-4 w-4 text-[#60a5fa]" />,
      onClick: () => onNavigateSection('tournament', 'clock'),
    },
    {
      id: 'announcements',
      label: 'Announcements',
      subtitle: `${tournamentSettings.announcements.length} published`,
      icon: <Megaphone className="h-4 w-4 text-[#a78bfa]" />,
      onClick: () => onNavigateSection('content', 'announcements'),
    },
    {
      id: 'media-posters',
      label: 'Export Posters',
      subtitle: 'Standings, fixtures & reveals',
      icon: <ImageIcon className="h-4 w-4 text-[#c084fc]" />,
      onClick: () => onNavigateSection('content', 'media'),
    },
    {
      id: 'feature-settings',
      label: 'Advanced Settings',
      subtitle: 'Display, modules & backup',
      icon: <SlidersHorizontal className="h-4 w-4 text-[#3ce7ff]" />,
      onClick: () => onNavigateSection('settings', 'preferences'),
    },
  ];

  const shortcutSections: {
    id: AdminSectionId;
    subTab?: AdminSubTabId;
    title: string;
    meta: string;
    description: string;
    icon: React.ReactNode;
    accentBg: string;
  }[] = [
    {
      id: 'tournament',
      subTab: 'results',
      title: 'Tournament Management',
      meta: `${formatLabel} · ${totalMatchdays} MDs`,
      description: 'Score matches, schedule matchday countdowns, and configure competition format.',
      icon: <Trophy className="h-4 w-4 text-[#3ce7ff]" />,
      accentBg: 'bg-[#3ce7ff]/12 border-[#3ce7ff]/25',
    },
    {
      id: 'players',
      subTab: 'roster',
      title: 'Players & Teams',
      meta: `${players.length} players · ${uniqueTeamsCount} teams`,
      description: 'Manage competitor registrations, club profiles, contacts, and player statistics.',
      icon: <Users className="h-4 w-4 text-[#60a5fa]" />,
      accentBg: 'bg-[#3b82f6]/14 border-[#3b82f6]/28',
    },
    {
      id: 'content',
      subTab: 'media',
      title: 'Content & Media',
      meta: `${tournamentSettings.announcements.length} notices · PNG Studio`,
      description: 'Publish tournament notices and export broadcast-ready roster and match graphics.',
      icon: <ImageIcon className="h-4 w-4 text-[#a78bfa]" />,
      accentBg: 'bg-[#8b5cf6]/14 border-[#8b5cf6]/28',
    },
    {
      id: 'settings',
      subTab: 'preferences',
      title: 'Advanced Settings',
      meta: isCloudAdminVerified ? 'Cloud verified' : 'Security & backup',
      description: 'Configure appearance, feature modules, passcode security, and JSON data backups.',
      icon: <SlidersHorizontal className="h-4 w-4 text-[#c084fc]" />,
      accentBg: 'bg-purple-500/14 border-purple-400/28',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Cloud Publish Feedback */}
      {publishFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium animate-toast-in ${
            publishFeedback.isError
              ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
              : 'border-emerald-400/35 bg-emerald-950/45 text-emerald-200'
          }`}
        >
          <span>{publishFeedback.text}</span>
          {!publishFeedback.isError && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
        </div>
      )}

      {/* 1. MAIN OVERVIEW: 6 Responsive Statistics Cards */}
      <section aria-label="Tournament statistics overview">
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {kpiCards.map((card) => (
            <div
              key={card.id}
              className="group relative rounded-2xl border border-[#3ce7ff]/16 bg-gradient-to-b from-[#09125e]/90 to-[#050a40]/95 p-3.5 sm:p-4 flex flex-col justify-between transition-colors duration-150 hover:border-[#3ce7ff]/38"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[#9aaae0] leading-snug">
                  {card.label}
                </span>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.iconBg}`}
                >
                  {card.icon}
                </span>
              </div>

              <div className="mt-3">
                <p
                  className={`font-sports text-2xl sm:text-[28px] font-bold tabular-nums leading-none ${card.valueClass}`}
                >
                  {card.value}
                </p>

                {typeof card.progressPct === 'number' ? (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#03062c]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2563eb] via-[#3ce7ff] to-emerald-400 transition-all duration-300"
                          style={{ width: `${card.progressPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-mono text-[#c5d0fa] tabular-nums">
                        {card.progressPct}%
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-[#8495d1] truncate tabular-nums">
                    {card.sub}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. QUICK MANAGEMENT ACTIONS */}
      <section
        aria-label="Quick management actions"
        className="rounded-2xl border border-[#3ce7ff]/18 bg-[#050b42]/92 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#3ce7ff]/14">
          <div>
            <h3 className="font-sports text-base sm:text-lg text-white">
              Quick Management Actions
            </h3>
            <p className="text-xs text-[#9aaae0]">
              Direct access to frequent matchday and roster operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onToggleRegistration && (
              <button
                type="button"
                onClick={() => onToggleRegistration(isRegistrationOpen)}
                disabled={!isRegistrationOpen && results.length > 0}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#3ce7ff]/24 bg-[#040836] px-3.5 py-2 text-xs font-semibold text-[#dbe6ff] hover:border-[#3ce7ff]/60 hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {isRegistrationOpen ? (
                  <Lock className="h-3.5 w-3.5 text-amber-400" />
                ) : (
                  <Unlock className="h-3.5 w-3.5 text-emerald-400" />
                )}
                <span>{isRegistrationOpen ? 'End Registration' : 'Reopen Registration'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExportData}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#3ce7ff]/24 bg-[#040836] px-3.5 py-2 text-xs font-semibold text-[#dbe6ff] hover:border-[#3ce7ff]/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5 text-[#3ce7ff]" />
              <span>Export Backup</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {quickActions.map((act) => (
            <button
              key={act.id}
              type="button"
              disabled={act.disabled}
              onClick={act.onClick}
              className={`group min-h-[60px] flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.99] ${
                act.primary
                  ? 'border-[#3ce7ff]/50 bg-gradient-to-r from-[#1d4ed8]/45 via-[#3b82f6]/30 to-[#06b6d4]/25 hover:border-[#3ce7ff] hover:brightness-110'
                  : 'border-[#3ce7ff]/14 bg-[#081054]/70 hover:border-[#3ce7ff]/42 hover:bg-[#0d176c]/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    act.primary
                      ? 'bg-[#2563eb] border-[#3ce7ff]/45'
                      : 'bg-[#040836] border-[#3ce7ff]/18'
                  }`}
                >
                  {act.icon}
                </span>
                <div className="min-w-0">
                  <span className="block text-xs sm:text-sm font-semibold text-white truncate">
                    {act.label}
                  </span>
                  <span className="block text-[11px] text-[#9aaae0] truncate mt-0.5">
                    {act.subtitle}
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-[#7f90cb] group-hover:text-[#3ce7ff] group-hover:translate-x-0.5 transition-all duration-150" />
            </button>
          ))}
        </div>
      </section>

      {/* 3. OPERATIONAL SPLIT: Upcoming Match Summary & Recent Tournament Activities */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Upcoming Match Summary */}
        <section
          aria-label="Upcoming match summary"
          className="xl:col-span-6 rounded-2xl border border-[#3ce7ff]/18 bg-[#050b42]/92 p-4 sm:p-5 flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#3ce7ff]/14">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#3ce7ff] shrink-0" />
                <h3 className="font-sports text-base sm:text-lg text-white truncate">
                  Upcoming Match Summary
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#9aaae0] tabular-nums">
                {upcomingCount > 0
                  ? `${upcomingCount} scheduled · ${postponedResults.length} postponed`
                  : 'All scheduled fixtures have recorded scores'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('tournament', 'results')}
              className="text-xs font-semibold text-[#3ce7ff] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              All fixtures →
            </button>
          </div>

          <div className="mt-2 divide-y divide-[#3ce7ff]/10 flex-1">
            {upcomingMatchesList.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center justify-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-400" />
                <p className="mt-2.5 text-sm font-semibold text-white">
                  {fixtures.length === 0
                    ? 'No fixtures generated yet'
                    : 'All matches completed'}
                </p>
                <p className="mt-1 text-xs text-[#9aaae0] max-w-xs">
                  {fixtures.length === 0
                    ? 'Register players or configure tournament format to build the match schedule.'
                    : 'Every fixture on the current schedule has an official score recorded.'}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    fixtures.length === 0
                      ? onNavigateSection('players', 'roster')
                      : onNavigateSection('tournament', 'results')
                  }
                  className="mt-4 min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#3ce7ff]/35 bg-[#091362] px-4 py-1.5 text-xs font-semibold text-white hover:border-[#3ce7ff] transition-colors cursor-pointer"
                >
                  <span>{fixtures.length === 0 ? 'Manage Players' : 'View Results'}</span>
                </button>
              </div>
            ) : (
              upcomingMatchesList.map((item) => {
                const homeName = item.homePlayer?.team || item.fixture.home;
                const awayName = item.awayPlayer?.team || item.fixture.away;
                return (
                  <div
                    key={item.key}
                    className="py-3 first:pt-2 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-[11px] font-medium tabular-nums ${
                          item.isPostponed ? 'text-amber-300' : 'text-[#8495d1]'
                        }`}
                      >
                        {item.stageLabel}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TeamAvatar
                            src={item.homePlayer?.avatarUrl}
                            name={homeName}
                            size="xs"
                          />
                          <span className="text-xs sm:text-[13px] font-semibold text-white truncate">
                            {homeName}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono text-[#7f90cb] shrink-0">vs</span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <TeamAvatar
                            src={item.awayPlayer?.avatarUrl}
                            name={awayName}
                            size="xs"
                          />
                          <span className="text-xs sm:text-[13px] font-semibold text-white truncate">
                            {awayName}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onQuickScoreFixture
                          ? onQuickScoreFixture(item.fixture)
                          : onNavigateSection('tournament', 'results')
                      }
                      className="min-h-[38px] shrink-0 whitespace-nowrap rounded-xl border border-[#3ce7ff]/30 bg-[#08125c] px-3 py-1.5 text-xs font-semibold text-[#dbe6ff] hover:border-[#3ce7ff] hover:bg-[#101f84] hover:text-white transition-colors cursor-pointer"
                    >
                      Score
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Recent Tournament Activities */}
        <section
          aria-label="Recent tournament activities"
          className="xl:col-span-6 rounded-2xl border border-[#3ce7ff]/18 bg-[#050b42]/92 p-4 sm:p-5 flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-[#3ce7ff]/14">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#a78bfa] shrink-0" />
                <h3 className="font-sports text-base sm:text-lg text-white truncate">
                  Recent Tournament Activities
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#9aaae0]">
                Latest scores, schedule changes, and competitor registrations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateSection('tournament', 'results')}
              className="text-xs font-semibold text-[#3ce7ff] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              History →
            </button>
          </div>

          <div className="mt-2 divide-y divide-[#3ce7ff]/10 flex-1">
            {recentActivities.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center justify-center">
                <Activity className="h-7 w-7 text-[#7f90cb]" />
                <p className="mt-2.5 text-sm font-semibold text-white">No activity logged yet</p>
                <p className="mt-1 text-xs text-[#9aaae0] max-w-xs">
                  Register players or record match results to see real-time updates here.
                </p>
              </div>
            ) : (
              recentActivities.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-2 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        item.kind === 'match'
                          ? 'bg-[#3b82f6]/14 border-[#3b82f6]/28 text-[#60a5fa]'
                          : item.kind === 'postponed'
                          ? 'bg-amber-500/12 border-amber-400/28 text-amber-300'
                          : 'bg-[#8b5cf6]/14 border-[#8b5cf6]/28 text-[#a78bfa]'
                      }`}
                    >
                      {item.kind === 'match' ? (
                        <Trophy className="h-3.5 w-3.5" />
                      ) : item.kind === 'postponed' ? (
                        <Clock className="h-3.5 w-3.5" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-semibold text-white truncate tabular-nums">
                        {item.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#8495d1] tabular-nums">
                        <span className="truncate">{item.detail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0 font-mono">{item.timeLabel}</span>
                      </div>
                    </div>
                  </div>
                  {item.actionLabel && item.onAction && (
                    <button
                      type="button"
                      onClick={item.onAction}
                      className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-[#3ce7ff]/20 bg-[#040836] px-2.5 py-1 text-[11px] font-semibold text-[#c5d0fa] hover:border-[#3ce7ff]/55 hover:text-white transition-colors cursor-pointer"
                    >
                      {item.actionLabel}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* 4. NOTIFICATIONS + MANAGEMENT SHORTCUTS & STANDINGS SNAPSHOT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Notifications Feed */}
        <section
          id="admin-notifications"
          aria-label="Important notifications"
          className="xl:col-span-5 scroll-mt-[84px] rounded-2xl border border-[#3ce7ff]/18 bg-[#050b42]/92 p-4 sm:p-5 flex flex-col"
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-[#3ce7ff]/14">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#3ce7ff] shrink-0" />
                <h3 className="font-sports text-base sm:text-lg text-white">
                  Notifications
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-[#9aaae0]">
                Sync health and actionable tournament notices.
              </p>
            </div>
            {onPublishCloudNow && isCloudSignedIn && (
              <button
                type="button"
                onClick={onPublishCloudNow}
                disabled={isPublishingCloud}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#06b6d4] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                <span>{isPublishingCloud ? 'Syncing...' : 'Sync Cloud'}</span>
              </button>
            )}
          </div>

          <div className="mt-2 divide-y divide-[#3ce7ff]/10 flex-1">
            {notifications.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
                <p className="mt-2 text-sm font-semibold text-white">All systems ready</p>
                <p className="mt-1 text-xs text-[#9aaae0]">
                  Cloud sync is up to date and no urgent actions are pending.
                </p>
              </div>
            ) : (
              notifications.map((note) => (
                <div
                  key={note.id}
                  className="py-3 first:pt-2 last:pb-0 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="mt-0.5 shrink-0">
                      {note.tone === 'warning' ? (
                        <AlertTriangle className="h-4 w-4 text-amber-400" />
                      ) : note.tone === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Clock className="h-4 w-4 text-[#3ce7ff]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-semibold text-white leading-snug">
                        {note.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[#9aaae0] leading-relaxed">
                        {note.description}
                      </p>
                    </div>
                  </div>
                  {note.actionLabel && note.onAction && (
                    <button
                      type="button"
                      onClick={note.onAction}
                      className="min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border border-[#3ce7ff]/28 bg-[#08125c] px-2.5 py-1.5 text-xs font-semibold text-[#dbe6ff] hover:border-[#3ce7ff] hover:text-white transition-colors cursor-pointer"
                    >
                      {note.actionLabel}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {/* Management Shortcuts + Compact Leaders Strip */}
        <section
          aria-label="Management shortcuts"
          className="xl:col-span-7 rounded-2xl border border-[#3ce7ff]/18 bg-[#050b42]/92 p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="pb-3.5 border-b border-[#3ce7ff]/14">
              <h3 className="font-sports text-base sm:text-lg text-white">
                Management Shortcuts
              </h3>
              <p className="mt-0.5 text-xs text-[#9aaae0]">
                Dedicated workspaces keeping advanced configuration neatly organized.
              </p>
            </div>

            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {shortcutSections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => onNavigateSection(sec.id, sec.subTab)}
                  className="group flex flex-col justify-between rounded-xl border border-[#3ce7ff]/14 bg-[#081054]/70 p-3.5 text-left hover:border-[#3ce7ff]/45 hover:bg-[#0d176c]/80 transition-all duration-150 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${sec.accentBg}`}
                        >
                          {sec.icon}
                        </span>
                        <span className="text-sm font-semibold text-white truncate">
                          {sec.title}
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#7f90cb] group-hover:text-[#3ce7ff] group-hover:translate-x-0.5 transition-all duration-150" />
                    </div>
                    <p className="mt-2 text-[11px] font-mono text-[#3ce7ff] tabular-nums">
                      {sec.meta}
                    </p>
                    <p className="mt-1 text-xs text-[#9aaae0] leading-relaxed">
                      {sec.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Compact Current Leaders Strip (zero extra card box, clean hairline divider) */}
          {topStandings.length > 0 && (
            <div className="pt-3.5 border-t border-[#3ce7ff]/14">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-[#c5d0fa]">Current Leaders</span>
                <button
                  type="button"
                  onClick={() => onNavigateSection('players', 'stats')}
                  className="text-xs font-semibold text-[#3ce7ff] hover:text-white transition-colors cursor-pointer"
                >
                  Full standings →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {topStandings.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPlayer?.(p)}
                    className="min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 text-center font-mono text-xs font-bold tabular-nums ${
                          idx === 0 ? 'text-[#3ce7ff]' : 'text-[#7f90cb]'
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <TeamAvatar
                        src={p.avatarUrl}
                        name={p.team || p.user}
                        size="xs"
                        highlighted={idx === 0}
                      />
                      <span className="text-xs font-semibold text-white truncate">
                        {p.team || p.user}
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#c5d0fa] shrink-0">
                      <strong className="text-white">{p.points}</strong> pts ·{' '}
                      <span className="text-[#8495d1]">
                        {p.gd > 0 ? `+${p.gd}` : p.gd}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
