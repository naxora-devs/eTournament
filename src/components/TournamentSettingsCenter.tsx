import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sliders,
  BarChart3,
  Trophy,
  Palette,
  Save,
  RotateCcw,
  X,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Lock,
  Sparkles,
  RefreshCw,
  Eye,
  Blocks,
  Megaphone,
  CalendarClock,
  Pin,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  AnnouncementCategory,
  Fixture,
  FixtureScheduleStatus,
  Player,
  TournamentAnnouncement,
  TournamentFormat,
  TournamentSettings,
} from '../types/tournament';
import {
  DEFAULT_TOURNAMENT_SETTINGS,
  TOURNAMENT_SETTINGS_LIMITS,
  areSettingsEqual,
  normalizeTournamentSettings,
} from '../utils/tournamentSettings';
import { formatKickoffBadge } from '../utils/tournamentAnalytics';
import { MatchupCard } from './MatchupCard';
import { MatchupGroup } from '../utils/fixtureGrouping';

interface TournamentSettingsCenterProps {
  savedSettings: TournamentSettings;
  tournamentFormat: TournamentFormat;
  totalGeneratedMatchdays: number;
  players: Player[];
  fixtures?: Fixture[];
  isCloudSignedIn: boolean;
  isCloudAdminVerified: boolean;
  currentUserEmail?: string | null;
  onOpenAuthModal?: () => void;
  onSaveSettings: (
    nextSettings: TournamentSettings,
    nextFormat?: TournamentFormat
  ) => Promise<{ ok: boolean; error?: string }>;
  onToast?: (message: string, type?: 'success' | 'info' | 'error') => void;
}

type SettingsTabId = 'fixtures' | 'statistics' | 'management' | 'appearance' | 'modules';

interface SettingToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  disabled?: boolean;
  badge?: string;
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  badge,
}) => (
  <div
    className={`flex items-center justify-between gap-3 rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 transition-colors ${
      disabled ? 'opacity-50' : 'hover:border-[#3ce7ff]/45'
    }`}
  >
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs sm:text-sm font-bold text-white">{label}</span>
        {badge && (
          <span className="rounded-full border border-[#3ce7ff]/30 bg-[#071360] px-2 py-0.5 text-[9px] font-mono font-bold text-[#3ce7ff]">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-0.5 text-[11px] leading-snug text-[#9fb0e8]">{description}</p>
    </div>

    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative shrink-0 inline-flex h-7 w-12 items-center rounded-full border transition-all cursor-pointer disabled:cursor-not-allowed ${
        checked
          ? 'bg-[#eaff28] border-[#eaff28] shadow-[0_0_12px_rgba(234,255,40,0.35)]'
          : 'bg-[#08104a] border-[#3ce7ff]/35'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full transition-transform shadow-sm ${
          checked
            ? 'translate-x-6 bg-[#050842]'
            : 'translate-x-1 bg-[#8e9bd4]'
        }`}
      />
    </button>
  </div>
);

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
}

function SettingSegmentedControl<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  description: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (val: T) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-2.5 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      <div>
        <span className="block text-xs sm:text-sm font-bold text-white">{label}</span>
        <p className="mt-0.5 text-[11px] leading-snug text-[#9fb0e8]">{description}</p>
      </div>
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`min-h-[40px] flex-1 flex flex-col items-center justify-center rounded-lg border px-3 py-1.5 text-center transition-all cursor-pointer disabled:cursor-not-allowed ${
                active
                  ? 'border-[#eaff28] bg-[#eaff28] text-[#050842] font-black shadow-[0_0_12px_rgba(234,255,40,0.3)]'
                  : 'border-[#3ce7ff]/25 bg-[#071056] text-[#c5d0f7] hover:border-[#3ce7ff] hover:text-white font-bold'
              }`}
            >
              <span className="text-[11px] sm:text-xs leading-tight">{opt.label}</span>
              {opt.sublabel && (
                <span
                  className={`text-[9px] font-mono mt-0.5 leading-none ${
                    active ? 'text-[#050842]/80' : 'text-[#8e9bd4]'
                  }`}
                >
                  {opt.sublabel}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const TournamentSettingsCenter: React.FC<TournamentSettingsCenterProps> = ({
  savedSettings,
  tournamentFormat,
  totalGeneratedMatchdays,
  players,
  fixtures = [],
  isCloudSignedIn,
  isCloudAdminVerified,
  currentUserEmail,
  onOpenAuthModal,
  onSaveSettings,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('fixtures');
  const [draft, setDraft] = useState<TournamentSettings>(() =>
    normalizeTournamentSettings(savedSettings)
  );
  const [draftFormat, setDraftFormat] = useState<TournamentFormat>(tournamentFormat);
  const [isSaving, setIsSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    mode: 'save_important' | 'reset_defaults';
    title: string;
    details: string[];
  } | null>(null);

  // Announcement composer local inputs
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('info');
  const [annPinned, setAnnPinned] = useState(false);

  // Match scheduling / rescheduling composer local inputs
  const [selectedFixtureId, setSelectedFixtureId] = useState<string>('');
  const [schedStatus, setSchedStatus] = useState<FixtureScheduleStatus>('scheduled');
  const [schedKickoff, setSchedKickoff] = useState<string>('');
  const [schedRescheduledMd, setSchedRescheduledMd] = useState<string>('');
  const [schedVenue, setSchedVenue] = useState<string>('');
  const [schedNote, setSchedNote] = useState<string>('');

  const playerMap = useMemo(
    () => new Map<string, Player>(players.map((p) => [p.user, p])),
    [players]
  );

  const fixtureMap = useMemo(
    () => new Map<string, Fixture>(fixtures.map((f) => [f.id, f])),
    [fixtures]
  );

  // Load existing schedule values into composer when selecting a fixture
  useEffect(() => {
    if (!selectedFixtureId) return;
    const existing = draft.fixtureSchedules?.[selectedFixtureId];
    if (existing) {
      setSchedStatus(existing.status);
      setSchedKickoff(existing.kickoffAt || '');
      setSchedRescheduledMd(
        existing.rescheduledMatchday ? String(existing.rescheduledMatchday) : ''
      );
      setSchedVenue(existing.venue || '');
      setSchedNote(existing.note || '');
    } else {
      setSchedStatus('scheduled');
      setSchedKickoff('');
      setSchedRescheduledMd('');
      setSchedVenue('');
      setSchedNote('');
    }
  }, [selectedFixtureId]);

  const handleAddAnnouncement = () => {
    const cleanTitle = annTitle.trim().slice(0, TOURNAMENT_SETTINGS_LIMITS.announcementTitleMax);
    const cleanBody = annBody.trim().slice(0, TOURNAMENT_SETTINGS_LIMITS.announcementBodyMax);
    if (!cleanTitle) {
      setStatusBanner({ type: 'error', text: 'Enter an announcement title before adding.' });
      return;
    }
    const existing = draft.announcements || [];
    if (existing.length >= TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements) {
      setStatusBanner({
        type: 'error',
        text: `Maximum ${TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements} announcements allowed. Delete an old announcement first.`,
      });
      return;
    }
    const newItem: TournamentAnnouncement = {
      id: `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      body: cleanBody,
      category: annCategory,
      pinned: annPinned,
      createdAt: new Date().toISOString(),
    };
    updateDraft('announcements', [newItem, ...existing]);
    setAnnTitle('');
    setAnnBody('');
    setAnnPinned(false);
    setStatusBanner({
      type: 'info',
      text: 'Announcement added to draft. Click "Save Changes" below to publish it live.',
    });
  };

  const handleTogglePinAnnouncement = (id: string) => {
    const next = (draft.announcements || []).map((item) =>
      item.id === id ? { ...item, pinned: !item.pinned } : item
    );
    updateDraft('announcements', next);
  };

  const handleRemoveAnnouncement = (id: string) => {
    const next = (draft.announcements || []).filter((item) => item.id !== id);
    updateDraft('announcements', next);
  };

  const handleApplyFixtureSchedule = () => {
    if (!selectedFixtureId) {
      setStatusBanner({ type: 'error', text: 'Select a fixture to schedule or reschedule.' });
      return;
    }
    const current = { ...(draft.fixtureSchedules || {}) };
    if (
      !current[selectedFixtureId] &&
      Object.keys(current).length >= TOURNAMENT_SETTINGS_LIMITS.maxFixtureSchedules
    ) {
      setStatusBanner({
        type: 'error',
        text: `Maximum ${TOURNAMENT_SETTINGS_LIMITS.maxFixtureSchedules} scheduled fixtures reached.`,
      });
      return;
    }

    const resMd = schedRescheduledMd ? Number(schedRescheduledMd) : null;
    current[selectedFixtureId] = {
      status: schedStatus,
      ...(schedKickoff.trim() ? { kickoffAt: schedKickoff.trim() } : {}),
      ...(resMd && Number.isInteger(resMd) ? { rescheduledMatchday: resMd } : {}),
      ...(schedVenue.trim()
        ? { venue: schedVenue.trim().slice(0, TOURNAMENT_SETTINGS_LIMITS.scheduleVenueMax) }
        : {}),
      ...(schedNote.trim()
        ? { note: schedNote.trim().slice(0, TOURNAMENT_SETTINGS_LIMITS.scheduleNoteMax) }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    updateDraft('fixtureSchedules', current);
    setStatusBanner({
      type: 'info',
      text: 'Fixture schedule updated in draft. Click "Save Changes" below to publish live.',
    });
  };

  const handleRemoveFixtureSchedule = (fixtureId: string) => {
    const current = { ...(draft.fixtureSchedules || {}) };
    delete current[fixtureId];
    updateDraft('fixtureSchedules', current);
    if (selectedFixtureId === fixtureId) {
      setSchedStatus('scheduled');
      setSchedKickoff('');
      setSchedRescheduledMd('');
      setSchedVenue('');
      setSchedNote('');
    }
  };

  // Sync draft when remote settings update ONLY if user has no unsaved local edits
  const prevSavedRef = useRef<TournamentSettings>(normalizeTournamentSettings(savedSettings));
  const prevFormatRef = useRef<TournamentFormat>(tournamentFormat);

  const hasUnsavedSettings = useMemo(
    () => !areSettingsEqual(draft, savedSettings),
    [draft, savedSettings]
  );
  const hasUnsavedFormat = draftFormat !== tournamentFormat;
  const hasUnsavedChanges = hasUnsavedSettings || hasUnsavedFormat;

  useEffect(() => {
    const normalizedNext = normalizeTournamentSettings(savedSettings);
    setDraft((currentDraft) => {
      // Only adopt remote changes automatically if the admin hasn't modified the draft
      if (areSettingsEqual(currentDraft, prevSavedRef.current)) {
        return normalizedNext;
      }
      return currentDraft;
    });
    prevSavedRef.current = normalizedNext;
  }, [savedSettings]);

  useEffect(() => {
    setDraftFormat((currentFormat) =>
      currentFormat === prevFormatRef.current ? tournamentFormat : currentFormat
    );
    prevFormatRef.current = tournamentFormat;
  }, [tournamentFormat]);

  const updateDraft = <K extends keyof TournamentSettings>(
    key: K,
    value: TournamentSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setStatusBanner(null);
  };

  // Sample double-leg matchup for real-time visual preview inside the Control Center
  const { previewMatchup, previewPlayerMap } = useMemo(() => {
    const pA: Player = players[0] || {
      id: 'preview-a',
      user: 'mubyzeru',
      team: 'Real Madrid',
      avatarUrl:
        'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=120&h=120&fit=crop',
      played: 2,
      w: 2,
      d: 0,
      l: 0,
      gf: 3,
      ga: 1,
      gd: 2,
      points: 6,
      rank: 1,
    };
    const pB: Player = players[1] || {
      id: 'preview-b',
      user: 'rival_fc',
      team: 'Manchester United',
      avatarUrl:
        'https://images.unsplash.com/photo-1517466787929-bc90951d0974?w=120&h=120&fit=crop',
      played: 2,
      w: 0,
      d: 0,
      l: 2,
      gf: 1,
      ga: 3,
      gd: -2,
      points: 0,
      rank: 2,
    };

    const map = new Map<string, Player>([
      [pA.user, pA],
      [pB.user, pB],
    ]);

    const grouped = draft.doubleLegGrouping && draft.legsDisplayMode === 'together';
    const sample: MatchupGroup = {
      id: 'preview-matchup',
      pairKey: 'preview',
      teamAUser: pA.user,
      teamBUser: pB.user,
      isDoubleLeg: grouped,
      primaryMatchday: 1,
      matchdays: grouped ? [1, 8] : [1],
      isKnockout: false,
      completedCount: 1,
      upcomingCount: grouped ? 1 : 0,
      postponedCount: 0,
      totalMatchesCount: grouped ? 2 : 1,
      aggregateA: 2,
      aggregateB: 1,
      orderIndex: 0,
      legs: grouped
        ? [
            {
              legNumber: 1,
              fixture: {
                id: 'prev-leg-1',
                matchday: 1,
                home: pA.user,
                away: pB.user,
                rest: null,
              },
              result: {
                id: 'prev-res-1',
                matchday: 1,
                home_user: pA.user,
                away_user: pB.user,
                home_score: 2,
                away_score: 1,
                venue: 'Online Stadium',
                submitted_at: new Date().toISOString(),
              },
              status: 'completed',
              isTeamAHome: true,
              teamAScore: 2,
              teamBScore: 1,
            },
            {
              legNumber: 2,
              fixture: {
                id: 'prev-leg-2',
                matchday: 8,
                home: pB.user,
                away: pA.user,
                rest: null,
              },
              status: 'upcoming',
              isTeamAHome: false,
            },
          ]
        : [
            {
              legNumber: 1,
              fixture: {
                id: 'prev-leg-1',
                matchday: 1,
                home: pA.user,
                away: pB.user,
                rest: null,
              },
              result: {
                id: 'prev-res-1',
                matchday: 1,
                home_user: pA.user,
                away_user: pB.user,
                home_score: 2,
                away_score: 1,
                venue: 'Online Stadium',
                submitted_at: new Date().toISOString(),
              },
              status: 'completed',
              isTeamAHome: true,
              teamAScore: 2,
              teamBScore: 1,
            },
          ],
    };

    return { previewMatchup: sample, previewPlayerMap: map };
  }, [players, draft.doubleLegGrouping, draft.legsDisplayMode]);

  // Detect high-impact changes that require explicit administrator confirmation
  const getImportantChangesList = (): string[] => {
    const warnings: string[] = [];
    if (draftFormat !== tournamentFormat) {
      const label = (f: TournamentFormat) =>
        f === 'league_double'
          ? 'Double-Leg League'
          : f === 'league_single'
          ? 'Single-Leg League'
          : f === 'group_stage'
          ? 'Group Stage + Playoffs'
          : 'Knockout';
      warnings.push(`Tournament format will switch from ${label(tournamentFormat)} to ${label(draftFormat)}.`);
    }
    if (savedSettings.doubleLegGrouping && !draft.doubleLegGrouping) {
      warnings.push('Double-Leg Grouping will be disabled across all public fixture views.');
    }
    if (savedSettings.legsDisplayMode === 'together' && draft.legsDisplayMode === 'separate') {
      warnings.push('First Leg and Second Leg will be shown separately instead of inside one matchup card.');
    }
    if (
      draft.maxVisibleMatchdays !== null &&
      draft.maxVisibleMatchdays < totalGeneratedMatchdays &&
      draft.maxVisibleMatchdays !== savedSettings.maxVisibleMatchdays
    ) {
      warnings.push(
        `Public schedule will display only Matchdays 1–${draft.maxVisibleMatchdays} (out of ${totalGeneratedMatchdays} generated). Stored match records will not be deleted.`
      );
    }
    if (savedSettings.enableAutoStandings && !draft.enableAutoStandings) {
      warnings.push('Automatic League Standings table will be hidden from the public hub.');
    }
    if (savedSettings.enableAutoKnockoutProgression && !draft.enableAutoKnockoutProgression) {
      warnings.push('Automatic Knockout Round Progression will be paused; winners will not auto-advance into later bracket rounds.');
    }
    return warnings;
  };

  const executePersist = async (
    targetSettings: TournamentSettings,
    targetFormat?: TournamentFormat,
    successText?: string
  ) => {
    setIsSaving(true);
    setStatusBanner(null);
    try {
      const result = await onSaveSettings(targetSettings, targetFormat);
      if (result.ok) {
        const normalizedSaved = normalizeTournamentSettings(targetSettings);
        prevSavedRef.current = normalizedSaved;
        setDraft(normalizedSaved);
        if (targetFormat) {
          prevFormatRef.current = targetFormat;
          setDraftFormat(targetFormat);
        }
        const msg =
          successText ||
          'Tournament settings saved to Firebase and synced across all devices!';
        setStatusBanner({ type: 'success', text: msg });
        onToast?.(msg, 'success');
      } else {
        const errMsg =
          result.error || 'Could not save settings to Firebase. Check administrator sign-in.';
        setStatusBanner({ type: 'error', text: errMsg });
        onToast?.(errMsg, 'error');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Unexpected error saving settings.';
      setStatusBanner({ type: 'error', text: errMsg });
      onToast?.(errMsg, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClickSave = () => {
    const importantChanges = getImportantChangesList();
    if (importantChanges.length > 0) {
      setConfirmDialog({
        mode: 'save_important',
        title: 'Confirm Important Tournament Changes',
        details: importantChanges,
      });
      return;
    }
    executePersist(draft, hasUnsavedFormat ? draftFormat : undefined);
  };

  const handleClickCancel = () => {
    setDraft(normalizeTournamentSettings(savedSettings));
    setDraftFormat(tournamentFormat);
    setStatusBanner({
      type: 'info',
      text: 'Unsaved edits discarded. Restored currently saved settings.',
    });
  };

  const handleClickReset = () => {
    setConfirmDialog({
      mode: 'reset_defaults',
      title: 'Reset All Settings to Default?',
      details: [
        'All fixture configuration, statistics visibility, tournament management text, and appearance settings will return to their default esports configuration.',
        'Your players, fixtures, and recorded match scores will NOT be modified or deleted.',
      ],
    });
  };

  const handleConfirmDialogProceed = async () => {
    if (!confirmDialog) return;
    const mode = confirmDialog.mode;
    setConfirmDialog(null);

    if (mode === 'reset_defaults') {
      const defaults = normalizeTournamentSettings(DEFAULT_TOURNAMENT_SETTINGS);
      setDraft(defaults);
      await executePersist(
        defaults,
        undefined,
        'All tournament settings have been reset to defaults and synced live!'
      );
    } else {
      await executePersist(draft, hasUnsavedFormat ? draftFormat : undefined);
    }
  };

  const tabs: { id: SettingsTabId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    {
      id: 'fixtures',
      label: 'A. Fixture Config',
      shortLabel: 'Fixtures',
      icon: <Sliders className="h-3.5 w-3.5" />,
    },
    {
      id: 'statistics',
      label: 'B. Match Stats',
      shortLabel: 'Stats',
      icon: <BarChart3 className="h-3.5 w-3.5" />,
    },
    {
      id: 'management',
      label: 'C. Management',
      shortLabel: 'Manage',
      icon: <Trophy className="h-3.5 w-3.5" />,
    },
    {
      id: 'appearance',
      label: 'D. Appearance',
      shortLabel: 'Style',
      icon: <Palette className="h-3.5 w-3.5" />,
    },
    {
      id: 'modules',
      label: 'E. Features',
      shortLabel: 'Modules',
      icon: <Blocks className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <section
      id="tournament-settings-center"
      className="esports-panel relative overflow-hidden scroll-mt-[76px] rounded-2xl border border-[#3ce7ff]/35 p-4 sm:p-6 space-y-5"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#3ce7ff]/80 via-[#8b5cf6]/80 to-[#eaff28]/70"
        aria-hidden="true"
      />
      {/* Header + Cloud Authorization Indicator */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#3ce7ff]/20 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#eaff28]/60 bg-[#050842] text-[#eaff28] shadow-[0_0_14px_rgba(234,255,40,0.2)]">
              <Sliders className="h-4.5 w-4.5" />
            </div>
            <div>
              <span className="block text-[9.5px] font-mono font-bold uppercase tracking-[0.18em] text-[#eaff28]">
                Global Cloud Configuration
              </span>
              <h3 className="font-sports text-lg sm:text-xl font-black text-white tracking-wide">
                Tournament Settings &amp; Feature Control Center
              </h3>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-[#b9c4f0] max-w-2xl">
            Configure fixtures, double-leg display, match statistics, tournament metadata, and dark esports styling. Saved changes persist in Firebase and update all visitors in real time.
          </p>
        </div>

        {/* Cloud Auth & Security Verification Status */}
        <div className="flex flex-col items-end gap-1.5">
          {isCloudSignedIn && isCloudAdminVerified ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 text-[10.5px] font-mono font-bold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Cloud Admin Verified</span>
            </div>
          ) : isCloudSignedIn ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/15 px-3 py-1 text-[10.5px] font-mono font-bold text-rose-200">
              <Lock className="h-3.5 w-3.5 text-rose-400" />
              <span>Account Not Authorized to Save</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/60 bg-amber-500/15 px-3 py-1 text-[10.5px] font-mono font-bold text-amber-200 hover:bg-amber-400 hover:text-[#050842] transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Sign in with Admin Google Account to Save</span>
            </button>
          )}

          {savedSettings.updatedAt && (
            <span className="text-[10px] font-mono text-[#8e9bd4]">
              Last synced: {new Date(savedSettings.updatedAt).toLocaleString()}
            </span>
          )}
        </div>
      </div>

      {/* Warning banner if signed in with a non-admin Google account */}
      {isCloudSignedIn && !isCloudAdminVerified && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/45 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            <span>
              Signed in as <strong className="text-white">{currentUserEmail}</strong>, which does not have Firebase write permissions for global tournament settings. Sign in with the authorized owner Google account.
            </span>
          </div>
          {onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="rounded-lg border border-rose-300/50 bg-rose-500/20 px-3 py-1 text-[11px] font-bold text-white hover:bg-rose-500/35 cursor-pointer"
            >
              Switch Account
            </button>
          )}
        </div>
      )}

      {/* Status Notification Banner */}
      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            statusBanner.type === 'success'
              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              : statusBanner.type === 'error'
              ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
              : 'border-[#3ce7ff]/40 bg-[#071360] text-[#3ce7ff]'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : statusBanner.type === 'error' ? (
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="h-4 w-4 text-[#3ce7ff] shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 text-white/70 hover:text-white cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 rounded-xl border border-[#3ce7ff]/25 bg-[#040632] p-1.5">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-sports uppercase tracking-wide transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#3ce7ff] to-[#00b4d8] text-[#050842] font-black shadow-[0_0_15px_rgba(60,231,255,0.35)]'
                  : 'text-[#b9c4f0] hover:bg-[#081058] hover:text-white font-bold'
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Live Preview Strip for Fixtures & Appearance tabs */}
      {(activeTab === 'fixtures' || activeTab === 'appearance') && (
        <div className="rounded-xl border border-[#3ce7ff]/25 bg-[#040736]/85 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-[#3ce7ff]">
              <Eye className="h-3.5 w-3.5" />
              <span>Live Public Card Preview (Draft)</span>
            </span>
            <span className="text-[10px] font-mono text-[#8e9bd4]">
              Reflects unsaved toggles immediately
            </span>
          </div>
          <MatchupCard
            matchup={previewMatchup}
            playerMap={previewPlayerMap}
            isAdmin={false}
            settings={draft}
          />
        </div>
      )}

      {/* TAB A: FIXTURE CONFIGURATION */}
      {activeTab === 'fixtures' && (
        <div className="grid gap-3 md:grid-cols-2">
          <SettingToggleRow
            label="Double-Leg Grouping"
            description="Automatically pairs First Leg and Second Leg matches between the same two teams into one matchup card across All Fixtures, Past Games, Upcoming Matches, and Matchdays."
            checked={draft.doubleLegGrouping}
            onChange={(val) => updateDraft('doubleLegGrouping', val)}
            badge="Core Logic"
          />

          <SettingSegmentedControl
            label="Tournament Leg Format"
            description="Choose whether the tournament uses Double-Leg (Home & Away), Single-Leg, Group Stage + Playoffs, or Knockout format."
            value={draftFormat === 'group_knockout' || draftFormat === 'knockout_cup' ? 'knockout' : draftFormat}
            options={[
              { value: 'league_double', label: 'Double-Leg', sublabel: 'Home & Away' },
              { value: 'league_single', label: 'Single-Leg', sublabel: '1x Round Robin' },
              { value: 'group_stage', label: 'Group Stage', sublabel: 'Groups + KO' },
              { value: 'knockout', label: 'Knockout', sublabel: 'Elimination' },
            ]}
            onChange={(val) => setDraftFormat(val as TournamentFormat)}
          />

          <SettingSegmentedControl
            label="Leg Display Mode"
            description="Show both legs stacked inside one unified matchup card or render every leg as an individual separate fixture row."
            value={draft.legsDisplayMode}
            disabled={!draft.doubleLegGrouping}
            options={[
              { value: 'together', label: 'Both Legs Together', sublabel: 'Unified Card' },
              { value: 'separate', label: 'Display Separately', sublabel: 'Individual Rows' },
            ]}
            onChange={(val) => updateDraft('legsDisplayMode', val)}
          />

          <SettingSegmentedControl
            label="Fixture Layout Density"
            description="Switch between compact rows (more matches visible per screen) and comfortable spacing (easier tapping on phones)."
            value={draft.fixtureLayoutDensity}
            options={[
              { value: 'compact', label: 'Compact', sublabel: 'High Density' },
              { value: 'comfortable', label: 'Comfortable', sublabel: 'Recommended' },
            ]}
            onChange={(val) => updateDraft('fixtureLayoutDensity', val)}
          />

          <SettingToggleRow
            label="Show First Leg Labels"
            description="Display the First Leg pill badge beside the opening leg inside grouped double-leg matchup cards."
            checked={draft.showFirstLegLabel}
            onChange={(val) => updateDraft('showFirstLegLabel', val)}
            disabled={!draft.doubleLegGrouping || draft.legsDisplayMode === 'separate'}
          />

          <SettingToggleRow
            label="Show Second Leg Labels"
            description="Display the Second Leg pill badge beside the return leg inside grouped double-leg matchup cards."
            checked={draft.showSecondLegLabel}
            onChange={(val) => updateDraft('showSecondLegLabel', val)}
            disabled={!draft.doubleLegGrouping || draft.legsDisplayMode === 'separate'}
          />

          <SettingToggleRow
            label="Connecting Bracket"
            description="Show the glowing vertical bracket line visually linking First Leg and Second Leg inside each matchup card."
            checked={draft.showConnectingBracket}
            onChange={(val) => updateDraft('showConnectingBracket', val)}
            disabled={!draft.doubleLegGrouping || draft.legsDisplayMode === 'separate'}
          />

          <SettingToggleRow
            label="Expandable Matchup Cards"
            description="Allow visitors and administrators to expand each double-leg card to inspect original matchdays, Home/Away sides, venue, and aggregate score."
            checked={draft.expandableMatchupCards}
            onChange={(val) => updateDraft('expandableMatchupCards', val)}
            disabled={!draft.doubleLegGrouping || draft.legsDisplayMode === 'separate'}
          />
        </div>
      )}

      {/* TAB B: MATCH STATISTICS VISIBILITY */}
      {activeTab === 'statistics' && (
        <div className="grid gap-3 md:grid-cols-2">
          <SettingToggleRow
            label="Show Individual Matches Count"
            description="Display exact individual match counts (e.g., 12 Matches) on filter tabs, hero badges, and matchday headers."
            checked={draft.showIndividualMatches}
            onChange={(val) => updateDraft('showIndividualMatches', val)}
          />

          <SettingToggleRow
            label="Show Total Matchups Count"
            description="Display grouped matchup totals (e.g., 6 Matchups) alongside individual match counts in double-leg headers and summaries."
            checked={draft.showTotalMatchups}
            onChange={(val) => updateDraft('showTotalMatchups', val)}
          />

          <SettingToggleRow
            label="Show Completed Matches"
            description="Display completed match counters on the Past Games filter button and the Hero tournament progress tracker."
            checked={draft.showCompletedMatches}
            onChange={(val) => updateDraft('showCompletedMatches', val)}
          />

          <SettingToggleRow
            label="Show Upcoming Matches"
            description="Display pending/upcoming match counters on the Upcoming Matches filter button and fixture summaries."
            checked={draft.showUpcomingMatches}
            onChange={(val) => updateDraft('showUpcomingMatches', val)}
          />

          <SettingToggleRow
            label="Show Matchday Statistics"
            description="Display per-matchday completion indicators (Done, Next, X/Y played, and match count pills) inside the horizontal Matchday Navigator."
            checked={draft.showMatchdayStatistics}
            onChange={(val) => updateDraft('showMatchdayStatistics', val)}
          />
        </div>
      )}

      {/* TAB C: TOURNAMENT MANAGEMENT */}
      {activeTab === 'management' && (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            {/* Tournament Name */}
            <div className="rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cfg-tournament-name" className="text-xs sm:text-sm font-bold text-white">
                  Tournament Name
                </label>
                <span className="text-[10px] font-mono text-[#8e9bd4]">
                  {draft.tournamentName.length}/{TOURNAMENT_SETTINGS_LIMITS.tournamentNameMax}
                </span>
              </div>
              <p className="text-[11px] text-[#9fb0e8]">
                Main championship headline displayed at the top of the public tournament hub.
              </p>
              <input
                id="cfg-tournament-name"
                type="text"
                maxLength={TOURNAMENT_SETTINGS_LIMITS.tournamentNameMax}
                value={draft.tournamentName}
                onChange={(e) => updateDraft('tournamentName', e.target.value)}
                placeholder="eFootball tournament challenge"
                className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#040632] px-3 py-2 text-xs text-white placeholder-[#8e9bd4] focus:border-[#eaff28] focus:outline-none"
              />
            </div>

            {/* Season / Championship Badge */}
            <div className="rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cfg-tournament-badge" className="text-xs sm:text-sm font-bold text-white">
                  Season / Edition Badge
                </label>
                <span className="text-[10px] font-mono text-[#8e9bd4]">
                  {draft.tournamentBadgeText.length}/{TOURNAMENT_SETTINGS_LIMITS.tournamentBadgeTextMax}
                </span>
              </div>
              <p className="text-[11px] text-[#9fb0e8]">
                Short label displayed inside the glowing pill above the main tournament title.
              </p>
              <input
                id="cfg-tournament-badge"
                type="text"
                maxLength={TOURNAMENT_SETTINGS_LIMITS.tournamentBadgeTextMax}
                value={draft.tournamentBadgeText}
                onChange={(e) => updateDraft('tournamentBadgeText', e.target.value)}
                placeholder="Season One · Official Championship"
                className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#040632] px-3 py-2 text-xs text-white placeholder-[#8e9bd4] focus:border-[#eaff28] focus:outline-none"
              />
            </div>
          </div>

          {/* Tournament Description */}
          <div className="rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="cfg-tournament-desc" className="text-xs sm:text-sm font-bold text-white">
                Tournament Description
              </label>
              <span className="text-[10px] font-mono text-[#8e9bd4]">
                {draft.tournamentDescription.length}/{TOURNAMENT_SETTINGS_LIMITS.tournamentDescriptionMax}
              </span>
            </div>
            <p className="text-[11px] text-[#9fb0e8]">
              Custom overview shown beneath the title. Leave blank to use the automatic dynamic summary based on player count and format.
            </p>
            <textarea
              id="cfg-tournament-desc"
              rows={2}
              maxLength={TOURNAMENT_SETTINGS_LIMITS.tournamentDescriptionMax}
              value={draft.tournamentDescription}
              onChange={(e) => updateDraft('tournamentDescription', e.target.value)}
              placeholder="Leave empty for automatic format summary, or enter a custom tournament tagline..."
              className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#040632] px-3 py-2 text-xs text-white placeholder-[#8e9bd4] focus:border-[#eaff28] focus:outline-none resize-none"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {/* Tournament Format */}
            <SettingSegmentedControl
              label="Tournament Format"
              description="Switches how schedule fixtures and standings tables are structured without deleting existing players."
              value={draftFormat}
              options={[
                { value: 'league_double', label: 'Double League' },
                { value: 'league_single', label: 'Single League' },
                { value: 'knockout', label: 'Knockout' },
                { value: 'group_stage', label: 'Group Stage' },
              ]}
              onChange={(val) => setDraftFormat(val)}
            />

            {/* Matchday Ordering */}
            <SettingSegmentedControl
              label="Matchday Ordering"
              description="Control whether matchday sections appear in chronological order (Matchday 1 first) or reverse order (latest matchday on top)."
              value={draft.matchdayOrder}
              options={[
                { value: 'asc', label: 'Chronological (1 → N)', sublabel: 'Default' },
                { value: 'desc', label: 'Latest First (N → 1)', sublabel: 'Reverse' },
              ]}
              onChange={(val) => updateDraft('matchdayOrder', val)}
            />

            {/* Number of Visible Matchdays */}
            <div className="rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="cfg-max-matchdays" className="text-xs sm:text-sm font-bold text-white">
                  Number of Active / Visible Matchdays
                </label>
                <span className="text-[10px] font-mono text-[#3ce7ff]">
                  Generated: {totalGeneratedMatchdays}
                </span>
              </div>
              <p className="text-[11px] text-[#9fb0e8]">
                Show all generated matchdays or cap the public fixture list to the first N matchdays (stored database fixtures remain untouched).
              </p>
              <div className="flex items-center gap-2">
                <select
                  id="cfg-max-matchdays"
                  value={draft.maxVisibleMatchdays === null ? 'all' : String(draft.maxVisibleMatchdays)}
                  onChange={(e) => {
                    const v = e.target.value;
                    updateDraft('maxVisibleMatchdays', v === 'all' ? null : Number(v));
                  }}
                  className="flex-1 rounded-lg border border-[#3ce7ff]/35 bg-[#040632] px-3 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                >
                  <option value="all">All Generated Matchdays ({totalGeneratedMatchdays})</option>
                  {Array.from({ length: Math.max(totalGeneratedMatchdays, 1) }, (_, idx) => idx + 1).map(
                    (md) => (
                      <option key={md} value={String(md)}>
                        Show up to Matchday {md}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            {/* Matchday Activation */}
            <div className="rounded-xl border border-[#3ce7ff]/18 bg-[#050842]/80 px-3.5 py-3 space-y-2">
              <label htmlFor="cfg-active-matchday" className="block text-xs sm:text-sm font-bold text-white">
                Active Matchday Highlight
              </label>
              <p className="text-[11px] text-[#9fb0e8]">
                Select which matchday is highlighted as the active round ("Next / Live") in the Matchday Navigator and used when Default View is Active Matchday.
              </p>
              <select
                id="cfg-active-matchday"
                value={draft.activeMatchday === null ? 'auto' : String(draft.activeMatchday)}
                onChange={(e) => {
                  const v = e.target.value;
                  updateDraft('activeMatchday', v === 'auto' ? null : Number(v));
                }}
                className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#040632] px-3 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
              >
                <option value="auto">Auto-Detect Next Unfinished Matchday</option>
                {Array.from({ length: Math.max(totalGeneratedMatchdays, 1) }, (_, idx) => idx + 1).map(
                  (md) => (
                    <option key={md} value={String(md)}>
                      Activate Matchday {md}
                    </option>
                  )
                )}
              </select>
            </div>

            {/* Match Status Display */}
            <SettingSegmentedControl
              label="Match Status Display"
              description="Choose how match status labels (FT, SCH, PPD) appear next to scores and VS pills."
              value={draft.matchStatusDisplay}
              options={[
                { value: 'full', label: 'Full Badges', sublabel: 'FT / SCH / PPD' },
                { value: 'minimal', label: 'Minimal', sublabel: 'PPD / Pens Only' },
                { value: 'scores_only', label: 'Scores Only', sublabel: 'Cleanest' },
              ]}
              onChange={(val) => updateDraft('matchStatusDisplay', val)}
            />

            {/* Default Fixture View */}
            <SettingSegmentedControl
              label="Default Public Fixture View"
              description="Choose which fixture filter visitors land on automatically when opening the Fixtures section."
              value={draft.defaultFixtureView}
              options={[
                { value: 'all', label: 'All Fixtures' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'past', label: 'Past Games' },
                { value: 'active_matchday', label: 'Active MD' },
              ]}
              onChange={(val) => updateDraft('defaultFixtureView', val)}
            />
          </div>
        </div>
      )}

      {/* TAB E: PLATFORM MODULES, ANNOUNCEMENTS & MATCH SCHEDULING */}
      {activeTab === 'modules' && (
        <div className="space-y-5">
          {/* 1. Feature Modules Matrix */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-sports text-sm sm:text-base font-black uppercase tracking-wide text-white">
                  Tournament Features &amp; Modules
                </h4>
                <p className="text-[11px] text-[#9fb0e8]">
                  Enable or disable optional competition modules. All analytics compute strictly from recorded match results — no simulated or invented stats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('management')}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#3ce7ff]/35 bg-[#071056] px-2.5 py-1 text-[10.5px] font-bold text-[#3ce7ff] hover:border-[#eaff28] hover:text-[#eaff28] transition-colors cursor-pointer"
              >
                <Trophy className="h-3 w-3" />
                <span>
                  Active Format:{' '}
                  {draftFormat === 'knockout' || draftFormat === 'knockout_cup'
                    ? 'Knockout'
                    : draftFormat === 'group_stage' || draftFormat === 'group_knockout'
                    ? 'Group Stage + Knockout'
                    : draftFormat === 'league_single'
                    ? 'Single-Leg League'
                    : 'Double-Leg League'}
                </span>
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <SettingToggleRow
                label="Automatic League Standings"
                description="Automatically compute and display the live league standings table (points, rank, and qualification zones) from official results."
                checked={draft.enableAutoStandings}
                onChange={(val) => updateDraft('enableAutoStandings', val)}
                badge="Core"
              />
              <SettingToggleRow
                label="Goal Difference Calculations (GD)"
                description="Display Goal Difference columns and tie-break indicators across standings, club modals, and analytics."
                checked={draft.showGoalDifference}
                onChange={(val) => updateDraft('showGoalDifference', val)}
                badge="Standings"
              />
              <SettingToggleRow
                label="Win / Draw / Loss Columns (W · D · L)"
                description="Show individual Win, Draw, and Loss breakdown columns in the League Table and player profiles."
                checked={draft.showWDLStats}
                onChange={(val) => updateDraft('showWDLStats', val)}
                badge="Standings"
              />
              <SettingToggleRow
                label="Head-to-Head Statistics"
                description="Show real Head-to-Head records inside fixture cards and unlock an interactive Head-to-Head comparison tab in every player modal."
                checked={draft.enableHeadToHeadStats}
                onChange={(val) => updateDraft('enableHeadToHeadStats', val)}
                badge="Optional"
              />
              <SettingToggleRow
                label="Double-Leg Aggregate Score Badges"
                description="Display live broadcast AGG X - Y ribbons and tie leaders directly on grouped double-leg matchup cards."
                checked={draft.enableDoubleLegAggregate}
                onChange={(val) => updateDraft('enableDoubleLegAggregate', val)}
                badge="Optional"
              />
              <SettingToggleRow
                label="Top Scorers Leaderboard (Golden Boot)"
                description="Display the Golden Boot ranking calculated from total goals scored across completed tournament matches."
                checked={draft.enableTopScorersLeaderboard}
                onChange={(val) => updateDraft('enableTopScorersLeaderboard', val)}
                badge="Leaderboard"
              />
              <SettingToggleRow
                label="Team Performance Statistics"
                description="Publish a sortable Team Performance Analytics section (Win %, Pts/Match, Avg GF/GA, Clean Sheets, Home/Away wins, Unbeaten streaks)."
                checked={draft.enableTeamPerformanceStats}
                onChange={(val) => updateDraft('enableTeamPerformanceStats', val)}
                badge="Optional"
              />
              <SettingToggleRow
                label="Match History Views"
                description="Enable the Past Games filter in the schedule and the Results history tab inside player modals."
                checked={draft.enableMatchHistory}
                onChange={(val) => updateDraft('enableMatchHistory', val)}
                badge="Archive"
              />
              <SettingToggleRow
                label="Tournament Announcements Banner"
                description="Display official pinned announcements and tournament updates beneath the public Hero header."
                checked={draft.enableAnnouncements}
                onChange={(val) => updateDraft('enableAnnouncements', val)}
                badge="Optional"
              />
              <SettingToggleRow
                label="Match Scheduling & Rescheduling"
                description="Display kickoff times, rescheduled matchday tags, venues, and organizer notes on individual fixtures."
                checked={draft.enableMatchScheduling}
                onChange={(val) => updateDraft('enableMatchScheduling', val)}
                badge="Optional"
              />
              <SettingToggleRow
                label="Automatic Knockout Progression"
                description="Automatically advance match winners (and semifinal losers to 3rd place) into the next knockout bracket round when scores are saved."
                checked={draft.enableAutoKnockoutProgression}
                onChange={(val) => updateDraft('enableAutoKnockoutProgression', val)}
                badge="Knockout"
              />
            </div>
          </div>

          {/* 2. Tournament Announcements Manager */}
          <div className="rounded-2xl border border-[#3ce7ff]/25 bg-[#040736]/85 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3ce7ff]/15 pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg border border-[#3ce7ff]/35 bg-[#3ce7ff]/12 text-[#3ce7ff]">
                  <Megaphone className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-sports text-sm font-black uppercase tracking-wide text-white">
                    Tournament Announcements ({(draft.announcements || []).length}/
                    {TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements})
                  </h4>
                  <p className="text-[11px] text-[#9fb0e8]">
                    Post official schedule notices, rule reminders, or matchday spotlights.
                  </p>
                </div>
              </div>
              {!draft.enableAnnouncements && (
                <button
                  type="button"
                  onClick={() => updateDraft('enableAnnouncements', true)}
                  className="rounded-lg border border-[#eaff28]/50 bg-[#eaff28]/15 px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#050842] transition-colors cursor-pointer"
                >
                  Enable Banner Publicly
                </button>
              )}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="ann-title-input"
                  className="block text-[11px] font-bold text-[#c5d0f7]"
                >
                  Headline
                </label>
                <input
                  id="ann-title-input"
                  type="text"
                  maxLength={TOURNAMENT_SETTINGS_LIMITS.announcementTitleMax}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="e.g., Matchday 4 deadline is Sunday 21:00 EAT"
                  className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white placeholder-[#7f8ec8] focus:border-[#eaff28] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label
                    htmlFor="ann-category-select"
                    className="block text-[11px] font-bold text-[#c5d0f7]"
                  >
                    Category
                  </label>
                  <select
                    id="ann-category-select"
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                    className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-2.5 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                  >
                    <option value="info">General Update</option>
                    <option value="matchday">Matchday Notice</option>
                    <option value="urgent">Urgent Alert</option>
                    <option value="trophy">Tournament / Award</option>
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 rounded-lg border border-[#3ce7ff]/25 bg-[#050842] px-2.5 py-2 text-xs font-bold text-[#c5d0f7] cursor-pointer w-full">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                      className="accent-[#eaff28]"
                    />
                    <span>Pin to top</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="ann-body-input"
                className="block text-[11px] font-bold text-[#c5d0f7]"
              >
                Details (optional)
              </label>
              <textarea
                id="ann-body-input"
                rows={2}
                maxLength={TOURNAMENT_SETTINGS_LIMITS.announcementBodyMax}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Add match instructions, room settings, or deadline details..."
                className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white placeholder-[#7f8ec8] focus:border-[#eaff28] focus:outline-none resize-none"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleAddAnnouncement}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3ce7ff] to-[#6366f1] px-4 py-1.5 text-xs font-extrabold text-[#050842] hover:brightness-110 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Announcement to Draft</span>
              </button>
            </div>

            {(draft.announcements || []).length > 0 ? (
              <div className="space-y-2 pt-1">
                {(draft.announcements || []).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#3ce7ff]/18 bg-[#050942] px-3 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-[#3ce7ff]/30 bg-[#08125c] px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase text-[#3ce7ff]">
                          {item.category}
                        </span>
                        {item.pinned && (
                          <span className="rounded border border-[#eaff28]/40 bg-[#eaff28]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#eaff28]">
                            Pinned
                          </span>
                        )}
                        <span className="text-xs font-extrabold text-white break-words">
                          {item.title}
                        </span>
                      </div>
                      {item.body && (
                        <p className="mt-1 text-[11px] text-[#a9b7eb] break-words">{item.body}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleTogglePinAnnouncement(item.id)}
                        className={`min-h-[32px] rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                          item.pinned
                            ? 'border-[#eaff28]/50 bg-[#eaff28]/15 text-[#eaff28]'
                            : 'border-[#3ce7ff]/25 bg-[#071056] text-[#b9c4f0] hover:text-white'
                        }`}
                        title={item.pinned ? 'Unpin announcement' : 'Pin announcement to top'}
                      >
                        <Pin className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveAnnouncement(item.id)}
                        className="min-h-[32px] rounded-lg border border-rose-400/35 bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 transition-colors cursor-pointer"
                        title="Delete announcement"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-[11px] font-mono text-[#8e9bd4] py-2">
                No announcements drafted yet.
              </p>
            )}
          </div>

          {/* 3. Match Scheduling & Rescheduling Manager */}
          <div className="rounded-2xl border border-[#3ce7ff]/25 bg-[#040736]/85 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3ce7ff]/15 pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg border border-amber-400/40 bg-amber-500/12 text-amber-300">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-sports text-sm font-black uppercase tracking-wide text-white">
                    Match Scheduling &amp; Rescheduling (
                    {Object.keys(draft.fixtureSchedules || {}).length}/
                    {TOURNAMENT_SETTINGS_LIMITS.maxFixtureSchedules})
                  </h4>
                  <p className="text-[11px] text-[#9fb0e8]">
                    Assign kickoff times, venues, rescheduled matchdays, or organizer notes to individual fixtures without altering match records.
                  </p>
                </div>
              </div>
              {!draft.enableMatchScheduling && (
                <button
                  type="button"
                  onClick={() => updateDraft('enableMatchScheduling', true)}
                  className="rounded-lg border border-[#eaff28]/50 bg-[#eaff28]/15 px-2.5 py-1.5 text-[10.5px] font-extrabold text-[#eaff28] hover:bg-[#eaff28] hover:text-[#050842] transition-colors cursor-pointer"
                >
                  Show Schedules Publicly
                </button>
              )}
            </div>

            {fixtures.length === 0 ? (
              <p className="text-center text-xs font-mono text-[#8e9bd4] py-3">
                Generate tournament fixtures first to attach kickoff schedules or reschedule matches.
              </p>
            ) : (
              <>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1 sm:col-span-2">
                    <label
                      htmlFor="sched-fixture-select"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Select Fixture
                    </label>
                    <select
                      id="sched-fixture-select"
                      value={selectedFixtureId}
                      onChange={(e) => setSelectedFixtureId(e.target.value)}
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                    >
                      <option value="">— Choose a fixture to schedule or reschedule —</option>
                      {fixtures.map((f) => {
                        const homeName = playerMap.get(f.home)?.team || f.home;
                        const awayName = playerMap.get(f.away)?.team || f.away;
                        const hasSaved = Boolean(draft.fixtureSchedules?.[f.id]);
                        return (
                          <option key={f.id} value={f.id}>
                            MD {f.matchday}: {homeName} vs {awayName}
                            {hasSaved ? ' [Scheduled]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="sched-status-select"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Schedule Status
                    </label>
                    <select
                      id="sched-status-select"
                      value={schedStatus}
                      onChange={(e) => setSchedStatus(e.target.value as FixtureScheduleStatus)}
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-2.5 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                    >
                      <option value="scheduled">Scheduled (On Time)</option>
                      <option value="rescheduled">Rescheduled</option>
                      <option value="postponed">Postponed (TBD)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="sched-kickoff-input"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Kickoff Date &amp; Time
                    </label>
                    <input
                      id="sched-kickoff-input"
                      type="datetime-local"
                      value={schedKickoff}
                      onChange={(e) => setSchedKickoff(e.target.value)}
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="sched-resched-md"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Rescheduled Matchday (optional)
                    </label>
                    <select
                      id="sched-resched-md"
                      value={schedRescheduledMd}
                      onChange={(e) => setSchedRescheduledMd(e.target.value)}
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-2.5 py-2 text-xs text-white focus:border-[#eaff28] focus:outline-none"
                    >
                      <option value="">Keep original matchday</option>
                      {Array.from(
                        { length: Math.max(totalGeneratedMatchdays, 1) },
                        (_, i) => i + 1
                      ).map((md) => (
                        <option key={md} value={String(md)}>
                          Move notice to Matchday {md}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="sched-venue-input"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Lobby / Venue (optional)
                    </label>
                    <input
                      id="sched-venue-input"
                      type="text"
                      maxLength={TOURNAMENT_SETTINGS_LIMITS.scheduleVenueMax}
                      value={schedVenue}
                      onChange={(e) => setSchedVenue(e.target.value)}
                      placeholder="e.g., Room #402 · Server EU"
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white placeholder-[#7f8ec8] focus:border-[#eaff28] focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label
                      htmlFor="sched-note-input"
                      className="block text-[11px] font-bold text-[#c5d0f7]"
                    >
                      Organizer Note (optional)
                    </label>
                    <input
                      id="sched-note-input"
                      type="text"
                      maxLength={TOURNAMENT_SETTINGS_LIMITS.scheduleNoteMax}
                      value={schedNote}
                      onChange={(e) => setSchedNote(e.target.value)}
                      placeholder="e.g., Rescheduled by mutual player agreement"
                      className="w-full rounded-lg border border-[#3ce7ff]/35 bg-[#050842] px-3 py-2 text-xs text-white placeholder-[#7f8ec8] focus:border-[#eaff28] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {selectedFixtureId && draft.fixtureSchedules?.[selectedFixtureId] && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFixtureSchedule(selectedFixtureId)}
                      className="min-h-[36px] rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    >
                      Clear Schedule
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!selectedFixtureId}
                    onClick={handleApplyFixtureSchedule}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3ce7ff] to-[#6366f1] px-4 py-1.5 text-xs font-extrabold text-[#050842] hover:brightness-110 disabled:opacity-45 transition-all cursor-pointer"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Apply Schedule to Draft</span>
                  </button>
                </div>

                {Object.keys(draft.fixtureSchedules || {}).length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#3ce7ff]/12">
                    <span className="block text-[10px] font-mono uppercase tracking-wider text-[#9fb3ff]">
                      Active Scheduled / Rescheduled Fixtures
                    </span>
                    <div className="max-h-52 overflow-y-auto space-y-1.5 pr-0.5">
                      {Object.entries(draft.fixtureSchedules || {}).map(([fixtureId, entry]) => {
                        const fx = fixtureMap.get(fixtureId);
                        const homeName = fx ? playerMap.get(fx.home)?.team || fx.home : fixtureId;
                        const awayName = fx ? playerMap.get(fx.away)?.team || fx.away : '';
                        const kickoffText = formatKickoffBadge(entry.kickoffAt);

                        return (
                          <div
                            key={fixtureId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#3ce7ff]/18 bg-[#050942] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {fx && (
                                  <span className="font-mono text-[10px] font-bold text-[#3ce7ff]">
                                    MD {fx.matchday}
                                  </span>
                                )}
                                <span className="font-bold text-white truncate">
                                  {fx ? `${homeName} vs ${awayName}` : fixtureId}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase ${
                                    entry.status === 'rescheduled'
                                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                                      : entry.status === 'postponed'
                                      ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                                      : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                                  }`}
                                >
                                  {entry.status}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-mono text-[#9fb0e8]">
                                {kickoffText && <span>Kickoff: {kickoffText}</span>}
                                {entry.rescheduledMatchday && (
                                  <span className="text-amber-300">
                                    → MD {entry.rescheduledMatchday}
                                  </span>
                                )}
                                {entry.venue && <span>· {entry.venue}</span>}
                                {entry.note && <span className="italic">· {entry.note}</span>}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setSelectedFixtureId(fixtureId)}
                                className="min-h-[30px] rounded-lg border border-[#3ce7ff]/30 bg-[#071056] px-2.5 py-1 text-[10px] font-bold text-[#3ce7ff] hover:border-[#eaff28] hover:text-[#eaff28] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveFixtureSchedule(fixtureId)}
                                className="min-h-[30px] rounded-lg border border-rose-400/35 bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                                title="Remove schedule"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB D: APPEARANCE CONTROLS */}
      {activeTab === 'appearance' && (
        <div className="grid gap-3 md:grid-cols-2">
          <SettingSegmentedControl
            label="Match Card Appearance"
            description="Adjust surface depth and border contrast on fixture cards while preserving the dark esports stadium palette."
            value={draft.cardStyle}
            options={[
              { value: 'stadium_glow', label: 'Stadium Glow', sublabel: 'Default' },
              { value: 'obsidian_flat', label: 'Obsidian Flat', sublabel: 'Minimal' },
              { value: 'electric_border', label: 'Electric Rim', sublabel: 'High Contrast' },
            ]}
            onChange={(val) => updateDraft('cardStyle', val)}
          />

          <SettingSegmentedControl
            label="Card Spacing"
            description="Control vertical spacing between consecutive matchup cards inside each matchday block."
            value={draft.cardSpacing}
            options={[
              { value: 'tight', label: 'Tight' },
              { value: 'normal', label: 'Normal' },
              { value: 'relaxed', label: 'Relaxed' },
            ]}
            onChange={(val) => updateDraft('cardSpacing', val)}
          />

          <SettingSegmentedControl
            label="Team Logo / Avatar Size"
            description="Adjust club badge and player avatar circle sizes on all fixture rows."
            value={draft.teamLogoSize}
            options={[
              { value: 'sm', label: 'Small', sublabel: 'Compact' },
              { value: 'md', label: 'Medium', sublabel: 'Balanced' },
              { value: 'lg', label: 'Large', sublabel: 'Prominent' },
            ]}
            onChange={(val) => updateDraft('teamLogoSize', val)}
          />

          <SettingSegmentedControl
            label="Score Typography"
            description="Tune the font weight and prominence of center score boxes and VS badges."
            value={draft.scoreTypography}
            options={[
              { value: 'standard', label: 'Standard' },
              { value: 'bold', label: 'Bold Esports' },
              { value: 'broadcast', label: 'Broadcast XL' },
            ]}
            onChange={(val) => updateDraft('scoreTypography', val)}
          />

          <SettingSegmentedControl
            label="First Leg Accent Color"
            description="Choose the accent palette for the First Leg pill badge and upper bracket connector."
            value={draft.firstLegColor}
            options={[
              { value: 'blue', label: 'Royal Blue' },
              { value: 'cyan', label: 'Electric Cyan' },
              { value: 'emerald', label: 'Emerald' },
              { value: 'amber', label: 'Amber Gold' },
            ]}
            onChange={(val) => updateDraft('firstLegColor', val)}
          />

          <SettingSegmentedControl
            label="Second Leg Accent Color"
            description="Choose the accent palette for the Second Leg pill badge and lower bracket connector."
            value={draft.secondLegColor}
            options={[
              { value: 'purple', label: 'Esports Purple' },
              { value: 'indigo', label: 'Deep Indigo' },
              { value: 'pink', label: 'Neon Pink' },
              { value: 'cyan', label: 'Cyan' },
            ]}
            onChange={(val) => updateDraft('secondLegColor', val)}
          />

          <SettingSegmentedControl
            label="Expandable Card Behavior"
            description="Set whether matchup details drawers start collapsed, start expanded, or auto-close previous cards (accordion)."
            value={draft.expandableBehavior}
            disabled={!draft.expandableMatchupCards}
            options={[
              { value: 'collapsed', label: 'Collapsed' },
              { value: 'expanded_by_default', label: 'Expanded' },
              { value: 'single_accordion', label: 'Accordion' },
            ]}
            onChange={(val) => updateDraft('expandableBehavior', val)}
          />

          <div className="space-y-2.5">
            <SettingToggleRow
              label="Show Player @Usernames"
              description="Show each competitor's @username handle directly beneath their club name on fixture cards."
              checked={draft.showPlayerUsernames}
              onChange={(val) => updateDraft('showPlayerUsernames', val)}
            />
            <SettingToggleRow
              label="Show Matchday Tag on Legs"
              description="Show the original MD X tag beneath First Leg and Second Leg pills."
              checked={draft.showMatchdayTagOnLegs}
              onChange={(val) => updateDraft('showMatchdayTagOnLegs', val)}
            />
            <SettingToggleRow
              label="Show Resting Player Badge"
              description="Display the resting/bye player name in Matchday headers when there is an odd number of players."
              checked={draft.showRestingPlayer}
              onChange={(val) => updateDraft('showRestingPlayer', val)}
            />
          </div>
        </div>
      )}

      {/* E. SETTINGS MANAGEMENT FOOTER ACTION BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#3ce7ff]/20 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleClickReset}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25 hover:border-rose-400 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Default</span>
          </button>

          {hasUnsavedChanges && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eaff28]/45 bg-[#eaff28]/10 px-2.5 py-1 text-[10px] font-mono font-bold text-[#eaff28]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#eaff28] animate-pulse" />
              <span>Unsaved changes</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            disabled={!hasUnsavedChanges || isSaving}
            onClick={handleClickCancel}
            className="min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3ce7ff]/35 bg-[#040736] px-4 py-2 text-xs font-bold text-[#c5d0f7] hover:border-white hover:text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>

          <button
            type="button"
            disabled={!hasUnsavedChanges || isSaving}
            onClick={handleClickSave}
            className="min-h-[42px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#eaff28] px-5 py-2 text-xs font-black uppercase tracking-wider text-[#050842] shadow-[0_0_18px_rgba(234,255,40,0.35)] hover:brightness-105 active:scale-95 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Saving to Cloud...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Confirmation Modal for Important Changes & Reset to Default */}
      {confirmDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#030526]/85 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-2xl border-2 border-[#eaff28]/60 bg-gradient-to-b from-[#0b1366] to-[#050842] p-5 shadow-[0_0_40px_rgba(234,255,40,0.25)] space-y-4">
            <div className="flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[#eaff28]/50 bg-[#eaff28]/15 text-[#eaff28]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-sports text-base font-black text-white">
                  {confirmDialog.title}
                </h4>
                <p className="mt-1 text-xs text-[#b9c4f0]">
                  Please confirm before publishing these changes live to all visitors:
                </p>
              </div>
            </div>

            <ul className="space-y-1.5 rounded-xl border border-[#3ce7ff]/20 bg-[#040632] p-3 text-xs text-[#d6dffb]">
              {confirmDialog.details.map((line, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#eaff28] shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="min-h-[40px] rounded-xl border border-[#3ce7ff]/35 bg-[#040632] px-4 py-2 text-xs font-bold text-[#c5d0f7] hover:text-white cursor-pointer"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleConfirmDialogProceed}
                className="min-h-[40px] rounded-xl bg-[#eaff28] px-4 py-2 text-xs font-black uppercase tracking-wider text-[#050842] hover:brightness-105 cursor-pointer"
              >
                {confirmDialog.mode === 'reset_defaults' ? 'Confirm Reset' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
