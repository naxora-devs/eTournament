import {
  TournamentSettings,
  FixtureLegsDisplayMode,
  FixtureLayoutDensity,
  MatchdaySortOrder,
  MatchStatusDisplayMode,
  DefaultFixtureView,
  MatchCardAppearanceStyle,
  MatchCardSpacing,
  TeamLogoSize,
  ScoreTypographyStyle,
  FirstLegAccentColor,
  SecondLegAccentColor,
  ExpandableCardBehavior,
  AnnouncementCategory,
  TournamentAnnouncement,
  FixtureScheduleStatus,
  FixtureScheduleEntry,
} from '../types/tournament';

export const TOURNAMENT_SETTINGS_LIMITS = {
  tournamentNameMax: 100,
  tournamentDescriptionMax: 320,
  tournamentBadgeTextMax: 80,
  maxMatchdaysMin: 1,
  maxMatchdaysMax: 60,
  maxAnnouncements: 15,
  announcementTitleMax: 100,
  announcementBodyMax: 320,
  maxFixtureSchedules: 150,
  scheduleVenueMax: 80,
  scheduleNoteMax: 140,
} as const;

export const DEFAULT_TOURNAMENT_SETTINGS: TournamentSettings = {
  // A. Fixture configuration
  doubleLegGrouping: true,
  legsDisplayMode: 'together',
  showFirstLegLabel: true,
  showSecondLegLabel: true,
  showConnectingBracket: true,
  expandableMatchupCards: true,
  fixtureLayoutDensity: 'comfortable',

  // B. Match statistics visibility
  showIndividualMatches: true,
  showTotalMatchups: true,
  showCompletedMatches: true,
  showUpcomingMatches: true,
  showMatchdayStatistics: true,

  // C. Tournament management
  tournamentName: 'eFootball tournament challenge',
  tournamentDescription: '',
  tournamentBadgeText: 'Season One · Official Championship',
  maxVisibleMatchdays: null,
  matchdayOrder: 'asc',
  activeMatchday: null,
  matchStatusDisplay: 'full',
  defaultFixtureView: 'all',

  // D. Appearance controls
  cardStyle: 'stadium_glow',
  cardSpacing: 'normal',
  teamLogoSize: 'md',
  scoreTypography: 'bold',
  firstLegColor: 'blue',
  secondLegColor: 'purple',
  showPlayerUsernames: true,
  showMatchdayTagOnLegs: true,
  showRestingPlayer: true,
  expandableBehavior: 'collapsed',

  // E. Modular Platform Features (new optional modules default OFF so admin chooses when to enable)
  enableAutoStandings: true,
  showGoalDifference: true,
  showWDLStats: true,
  enableHeadToHeadStats: false,
  enableDoubleLegAggregate: false,
  enableTopScorersLeaderboard: true,
  enableTeamPerformanceStats: false,
  enableMatchHistory: true,
  enableAnnouncements: false,
  enableMatchScheduling: false,
  enableAutoKnockoutProgression: true,
  announcements: [],
  fixtureSchedules: {},
};

const VALID_LEGS_DISPLAY: FixtureLegsDisplayMode[] = ['together', 'separate'];
const VALID_DENSITY: FixtureLayoutDensity[] = ['compact', 'comfortable'];
const VALID_ORDER: MatchdaySortOrder[] = ['asc', 'desc'];
const VALID_STATUS_DISPLAY: MatchStatusDisplayMode[] = ['full', 'minimal', 'scores_only'];
const VALID_DEFAULT_VIEW: DefaultFixtureView[] = ['all', 'upcoming', 'past', 'active_matchday'];
const VALID_CARD_STYLE: MatchCardAppearanceStyle[] = [
  'stadium_glow',
  'obsidian_flat',
  'electric_border',
];
const VALID_CARD_SPACING: MatchCardSpacing[] = ['tight', 'normal', 'relaxed'];
const VALID_LOGO_SIZE: TeamLogoSize[] = ['sm', 'md', 'lg'];
const VALID_SCORE_TYPO: ScoreTypographyStyle[] = ['standard', 'bold', 'broadcast'];
const VALID_FIRST_LEG_COLORS: FirstLegAccentColor[] = ['blue', 'cyan', 'emerald', 'amber'];
const VALID_SECOND_LEG_COLORS: SecondLegAccentColor[] = ['purple', 'indigo', 'pink', 'cyan'];
const VALID_EXPANDABLE_BEHAVIOR: ExpandableCardBehavior[] = [
  'collapsed',
  'expanded_by_default',
  'single_accordion',
];

function sanitizeEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

function sanitizeBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

function sanitizeString(val: unknown, fallback: string, maxLen: number): string {
  if (typeof val !== 'string') return fallback;
  return val.trim().slice(0, maxLen);
}

function sanitizeNullableMatchday(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isInteger(num)) return null;
  if (
    num < TOURNAMENT_SETTINGS_LIMITS.maxMatchdaysMin ||
    num > TOURNAMENT_SETTINGS_LIMITS.maxMatchdaysMax
  ) {
    return null;
  }
  return num;
}

const VALID_ANNOUNCEMENT_CATEGORIES: AnnouncementCategory[] = [
  'info',
  'matchday',
  'urgent',
  'trophy',
];
const VALID_SCHEDULE_STATUSES: FixtureScheduleStatus[] = [
  'scheduled',
  'rescheduled',
  'postponed',
];

function sanitizeAnnouncements(raw: unknown): TournamentAnnouncement[] {
  if (!Array.isArray(raw)) return [];
  const result: TournamentAnnouncement[] = [];
  for (const item of raw) {
    if (result.length >= TOURNAMENT_SETTINGS_LIMITS.maxAnnouncements) break;
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<TournamentAnnouncement>;
    const title = sanitizeString(rec.title, '', TOURNAMENT_SETTINGS_LIMITS.announcementTitleMax);
    const body = sanitizeString(rec.body, '', TOURNAMENT_SETTINGS_LIMITS.announcementBodyMax);
    if (!title && !body) continue;
    const id =
      sanitizeString(rec.id, '', 64).replace(/[^a-zA-Z0-9_-]/g, '') ||
      `ann_${Date.now()}_${result.length}`;
    result.push({
      id,
      title: title || 'Tournament Notice',
      body,
      category: sanitizeEnum(rec.category, VALID_ANNOUNCEMENT_CATEGORIES, 'info'),
      pinned: sanitizeBool(rec.pinned, false),
      createdAt: sanitizeString(rec.createdAt, new Date().toISOString(), 64),
    });
  }
  return result;
}

function sanitizeFixtureSchedules(raw: unknown): Record<string, FixtureScheduleEntry> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, FixtureScheduleEntry> = {};
  let count = 0;
  for (const [fixtureId, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= TOURNAMENT_SETTINGS_LIMITS.maxFixtureSchedules) break;
    const cleanKey = fixtureId.trim().slice(0, 80);
    if (!cleanKey || !entry || typeof entry !== 'object') continue;
    const rec = entry as Partial<FixtureScheduleEntry>;
    const kickoffAt = sanitizeString(rec.kickoffAt, '', 40);
    const venue = sanitizeString(rec.venue, '', TOURNAMENT_SETTINGS_LIMITS.scheduleVenueMax);
    const note = sanitizeString(rec.note, '', TOURNAMENT_SETTINGS_LIMITS.scheduleNoteMax);
    const rescheduledMatchday = sanitizeNullableMatchday(rec.rescheduledMatchday);
    const status = sanitizeEnum(rec.status, VALID_SCHEDULE_STATUSES, 'scheduled');

    if (!kickoffAt && !venue && !note && rescheduledMatchday === null && status === 'scheduled') {
      continue;
    }

    result[cleanKey] = {
      status,
      ...(kickoffAt ? { kickoffAt } : {}),
      ...(rescheduledMatchday !== null ? { rescheduledMatchday } : {}),
      ...(venue ? { venue } : {}),
      ...(note ? { note } : {}),
      updatedAt: sanitizeString(rec.updatedAt, new Date().toISOString(), 64),
    };
    count += 1;
  }
  return result;
}

/**
 * Strictly validates, clamps, and merges any partial/incoming TournamentSettings object
 * so both Firestore payloads and UI state always adhere to schema bounds.
 */
export function normalizeTournamentSettings(
  raw?: Partial<TournamentSettings> | null
): TournamentSettings {
  const input = raw && typeof raw === 'object' ? raw : {};

  const tournamentName = sanitizeString(
    input.tournamentName,
    DEFAULT_TOURNAMENT_SETTINGS.tournamentName,
    TOURNAMENT_SETTINGS_LIMITS.tournamentNameMax
  );

  return {
    doubleLegGrouping: sanitizeBool(
      input.doubleLegGrouping,
      DEFAULT_TOURNAMENT_SETTINGS.doubleLegGrouping
    ),
    legsDisplayMode: sanitizeEnum(
      input.legsDisplayMode,
      VALID_LEGS_DISPLAY,
      DEFAULT_TOURNAMENT_SETTINGS.legsDisplayMode
    ),
    showFirstLegLabel: sanitizeBool(
      input.showFirstLegLabel,
      DEFAULT_TOURNAMENT_SETTINGS.showFirstLegLabel
    ),
    showSecondLegLabel: sanitizeBool(
      input.showSecondLegLabel,
      DEFAULT_TOURNAMENT_SETTINGS.showSecondLegLabel
    ),
    showConnectingBracket: sanitizeBool(
      input.showConnectingBracket,
      DEFAULT_TOURNAMENT_SETTINGS.showConnectingBracket
    ),
    expandableMatchupCards: sanitizeBool(
      input.expandableMatchupCards,
      DEFAULT_TOURNAMENT_SETTINGS.expandableMatchupCards
    ),
    fixtureLayoutDensity: sanitizeEnum(
      input.fixtureLayoutDensity,
      VALID_DENSITY,
      DEFAULT_TOURNAMENT_SETTINGS.fixtureLayoutDensity
    ),

    showIndividualMatches: sanitizeBool(
      input.showIndividualMatches,
      DEFAULT_TOURNAMENT_SETTINGS.showIndividualMatches
    ),
    showTotalMatchups: sanitizeBool(
      input.showTotalMatchups,
      DEFAULT_TOURNAMENT_SETTINGS.showTotalMatchups
    ),
    showCompletedMatches: sanitizeBool(
      input.showCompletedMatches,
      DEFAULT_TOURNAMENT_SETTINGS.showCompletedMatches
    ),
    showUpcomingMatches: sanitizeBool(
      input.showUpcomingMatches,
      DEFAULT_TOURNAMENT_SETTINGS.showUpcomingMatches
    ),
    showMatchdayStatistics: sanitizeBool(
      input.showMatchdayStatistics,
      DEFAULT_TOURNAMENT_SETTINGS.showMatchdayStatistics
    ),

    tournamentName: tournamentName || DEFAULT_TOURNAMENT_SETTINGS.tournamentName,
    tournamentDescription: sanitizeString(
      input.tournamentDescription,
      DEFAULT_TOURNAMENT_SETTINGS.tournamentDescription,
      TOURNAMENT_SETTINGS_LIMITS.tournamentDescriptionMax
    ),
    tournamentBadgeText:
      sanitizeString(
        input.tournamentBadgeText,
        DEFAULT_TOURNAMENT_SETTINGS.tournamentBadgeText,
        TOURNAMENT_SETTINGS_LIMITS.tournamentBadgeTextMax
      ) || DEFAULT_TOURNAMENT_SETTINGS.tournamentBadgeText,
    maxVisibleMatchdays: sanitizeNullableMatchday(input.maxVisibleMatchdays),
    matchdayOrder: sanitizeEnum(
      input.matchdayOrder,
      VALID_ORDER,
      DEFAULT_TOURNAMENT_SETTINGS.matchdayOrder
    ),
    activeMatchday: sanitizeNullableMatchday(input.activeMatchday),
    matchStatusDisplay: sanitizeEnum(
      input.matchStatusDisplay,
      VALID_STATUS_DISPLAY,
      DEFAULT_TOURNAMENT_SETTINGS.matchStatusDisplay
    ),
    defaultFixtureView: sanitizeEnum(
      input.defaultFixtureView,
      VALID_DEFAULT_VIEW,
      DEFAULT_TOURNAMENT_SETTINGS.defaultFixtureView
    ),

    cardStyle: sanitizeEnum(
      input.cardStyle,
      VALID_CARD_STYLE,
      DEFAULT_TOURNAMENT_SETTINGS.cardStyle
    ),
    cardSpacing: sanitizeEnum(
      input.cardSpacing,
      VALID_CARD_SPACING,
      DEFAULT_TOURNAMENT_SETTINGS.cardSpacing
    ),
    teamLogoSize: sanitizeEnum(
      input.teamLogoSize,
      VALID_LOGO_SIZE,
      DEFAULT_TOURNAMENT_SETTINGS.teamLogoSize
    ),
    scoreTypography: sanitizeEnum(
      input.scoreTypography,
      VALID_SCORE_TYPO,
      DEFAULT_TOURNAMENT_SETTINGS.scoreTypography
    ),
    firstLegColor: sanitizeEnum(
      input.firstLegColor,
      VALID_FIRST_LEG_COLORS,
      DEFAULT_TOURNAMENT_SETTINGS.firstLegColor
    ),
    secondLegColor: sanitizeEnum(
      input.secondLegColor,
      VALID_SECOND_LEG_COLORS,
      DEFAULT_TOURNAMENT_SETTINGS.secondLegColor
    ),
    showPlayerUsernames: sanitizeBool(
      input.showPlayerUsernames,
      DEFAULT_TOURNAMENT_SETTINGS.showPlayerUsernames
    ),
    showMatchdayTagOnLegs: sanitizeBool(
      input.showMatchdayTagOnLegs,
      DEFAULT_TOURNAMENT_SETTINGS.showMatchdayTagOnLegs
    ),
    showRestingPlayer: sanitizeBool(
      input.showRestingPlayer,
      DEFAULT_TOURNAMENT_SETTINGS.showRestingPlayer
    ),
    expandableBehavior: sanitizeEnum(
      input.expandableBehavior,
      VALID_EXPANDABLE_BEHAVIOR,
      DEFAULT_TOURNAMENT_SETTINGS.expandableBehavior
    ),

    // E. Modular Platform Features
    enableAutoStandings: sanitizeBool(
      input.enableAutoStandings,
      DEFAULT_TOURNAMENT_SETTINGS.enableAutoStandings
    ),
    showGoalDifference: sanitizeBool(
      input.showGoalDifference,
      DEFAULT_TOURNAMENT_SETTINGS.showGoalDifference
    ),
    showWDLStats: sanitizeBool(
      input.showWDLStats,
      DEFAULT_TOURNAMENT_SETTINGS.showWDLStats
    ),
    enableHeadToHeadStats: sanitizeBool(
      input.enableHeadToHeadStats,
      DEFAULT_TOURNAMENT_SETTINGS.enableHeadToHeadStats
    ),
    enableDoubleLegAggregate: sanitizeBool(
      input.enableDoubleLegAggregate,
      DEFAULT_TOURNAMENT_SETTINGS.enableDoubleLegAggregate
    ),
    enableTopScorersLeaderboard: sanitizeBool(
      input.enableTopScorersLeaderboard,
      DEFAULT_TOURNAMENT_SETTINGS.enableTopScorersLeaderboard
    ),
    enableTeamPerformanceStats: sanitizeBool(
      input.enableTeamPerformanceStats,
      DEFAULT_TOURNAMENT_SETTINGS.enableTeamPerformanceStats
    ),
    enableMatchHistory: sanitizeBool(
      input.enableMatchHistory,
      DEFAULT_TOURNAMENT_SETTINGS.enableMatchHistory
    ),
    enableAnnouncements: sanitizeBool(
      input.enableAnnouncements,
      DEFAULT_TOURNAMENT_SETTINGS.enableAnnouncements
    ),
    enableMatchScheduling: sanitizeBool(
      input.enableMatchScheduling,
      DEFAULT_TOURNAMENT_SETTINGS.enableMatchScheduling
    ),
    enableAutoKnockoutProgression: sanitizeBool(
      input.enableAutoKnockoutProgression,
      DEFAULT_TOURNAMENT_SETTINGS.enableAutoKnockoutProgression
    ),
    announcements: sanitizeAnnouncements(input.announcements),
    fixtureSchedules: sanitizeFixtureSchedules(input.fixtureSchedules),

    ...(typeof input.updatedAt === 'string' && input.updatedAt.length <= 64
      ? { updatedAt: input.updatedAt }
      : {}),
    ...(typeof input.updatedByUid === 'string' && input.updatedByUid.length <= 128
      ? { updatedByUid: input.updatedByUid }
      : {}),
    ...(typeof input.updatedByEmail === 'string' && input.updatedByEmail.length <= 160
      ? { updatedByEmail: input.updatedByEmail }
      : {}),
  };
}

/**
 * Compares two settings objects ignoring metadata timestamps to detect unsaved edits.
 */
export function areSettingsEqual(a: TournamentSettings, b: TournamentSettings): boolean {
  const stripMeta = (s: TournamentSettings) => {
    const { updatedAt: _u, updatedByUid: _uid, updatedByEmail: _em, ...rest } =
      normalizeTournamentSettings(s);
    return rest;
  };
  return JSON.stringify(stripMeta(a)) === JSON.stringify(stripMeta(b));
}

/**
 * Resolves whether fixtures should be paired into double-leg matchup cards
 * based on administrator settings.
 */
export function isDoubleLegGroupingActive(settings: TournamentSettings): boolean {
  return settings.doubleLegGrouping && settings.legsDisplayMode === 'together';
}

export function getFirstLegBadgeClasses(color: FirstLegAccentColor): {
  pill: string;
  solid: string;
  bracketTop: string;
  bracketFrom: string;
} {
  switch (color) {
    case 'cyan':
      return {
        pill: 'bg-gradient-to-r from-[#0891b2] to-[#0284c7] border-[#3ce7ff]/70 text-white shadow-[0_0_10px_rgba(60,231,255,0.35)]',
        solid: 'bg-cyan-600',
        bracketTop: 'bg-[#3ce7ff]',
        bracketFrom: 'from-[#3ce7ff]',
      };
    case 'emerald':
      return {
        pill: 'bg-gradient-to-r from-[#059669] to-[#047857] border-emerald-400/65 text-white shadow-[0_0_10px_rgba(16,185,129,0.35)]',
        solid: 'bg-emerald-600',
        bracketTop: 'bg-emerald-400',
        bracketFrom: 'from-emerald-400',
      };
    case 'amber':
      return {
        pill: 'bg-gradient-to-r from-[#d97706] to-[#b45309] border-amber-300/70 text-white shadow-[0_0_10px_rgba(245,158,11,0.35)]',
        solid: 'bg-amber-600',
        bracketTop: 'bg-amber-400',
        bracketFrom: 'from-amber-400',
      };
    case 'blue':
    default:
      return {
        pill: 'bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] border-[#60a5fa]/60 text-white shadow-[0_0_10px_rgba(37,99,235,0.35)]',
        solid: 'bg-blue-600',
        bracketTop: 'bg-[#3ce7ff]',
        bracketFrom: 'from-[#3ce7ff]',
      };
  }
}

export function getSecondLegBadgeClasses(color: SecondLegAccentColor): {
  pill: string;
  solid: string;
  bracketBottom: string;
  bracketTo: string;
} {
  switch (color) {
    case 'indigo':
      return {
        pill: 'bg-gradient-to-r from-[#4f46e5] to-[#3730a3] border-indigo-400/60 text-white shadow-[0_0_10px_rgba(99,102,241,0.35)]',
        solid: 'bg-indigo-600',
        bracketBottom: 'bg-indigo-400',
        bracketTo: 'to-indigo-400',
      };
    case 'pink':
      return {
        pill: 'bg-gradient-to-r from-[#db2777] to-[#9d174d] border-pink-400/60 text-white shadow-[0_0_10px_rgba(236,72,153,0.35)]',
        solid: 'bg-pink-600',
        bracketBottom: 'bg-pink-400',
        bracketTo: 'to-pink-400',
      };
    case 'cyan':
      return {
        pill: 'bg-gradient-to-r from-[#0e7490] to-[#155e75] border-[#3ce7ff]/60 text-white shadow-[0_0_10px_rgba(60,231,255,0.3)]',
        solid: 'bg-cyan-700',
        bracketBottom: 'bg-[#3ce7ff]',
        bracketTo: 'to-[#3ce7ff]',
      };
    case 'purple':
    default:
      return {
        pill: 'bg-gradient-to-r from-[#7c3aed] to-[#5b21b6] border-[#c084fc]/55 text-white shadow-[0_0_10px_rgba(124,58,237,0.35)]',
        solid: 'bg-purple-600',
        bracketBottom: 'bg-[#a855f7]',
        bracketTo: 'to-[#a855f7]',
      };
  }
}

export function getCardSpacingClass(spacing: MatchCardSpacing): string {
  switch (spacing) {
    case 'tight':
      return 'space-y-1 sm:space-y-1.5';
    case 'relaxed':
      return 'space-y-3 sm:space-y-3.5';
    case 'normal':
    default:
      return 'space-y-2 sm:space-y-2.5';
  }
}

export function getTeamLogoSizeClass(size: TeamLogoSize): string {
  switch (size) {
    case 'sm':
      return 'h-4 w-4 sm:h-5 sm:w-5';
    case 'lg':
      return 'h-6 w-6 sm:h-8 sm:w-8';
    case 'md':
    default:
      return 'h-5 w-5 sm:h-6 sm:w-6';
  }
}

export function getScoreTypographyClasses(style: ScoreTypographyStyle): string {
  switch (style) {
    case 'standard':
      return 'min-w-[42px] sm:min-w-[50px] px-1.5 sm:px-2 py-0.5 text-[10.5px] sm:text-xs font-bold';
    case 'broadcast':
      return 'min-w-[50px] sm:min-w-[62px] px-2 sm:px-3 py-1 text-xs sm:text-sm md:text-[15px] font-black tracking-wider shadow-[0_0_12px_rgba(234,255,40,0.2)]';
    case 'bold':
    default:
      return 'min-w-[44px] sm:min-w-[54px] px-1.5 sm:px-2.5 py-0.5 text-[11px] sm:text-xs md:text-[13px] font-black';
  }
}

export function getMatchCardSurfaceClasses(
  cardStyle: MatchCardAppearanceStyle,
  hasPostponedLeg: boolean
): string {
  if (hasPostponedLeg) {
    return 'border-amber-400/45 bg-[#0c1152]/90 hover:border-amber-400/75';
  }
  switch (cardStyle) {
    case 'obsidian_flat':
      return 'border-[#3ce7ff]/15 bg-[#050838]/95 hover:border-[#3ce7ff]/40';
    case 'electric_border':
      return 'border-[#3ce7ff]/50 bg-gradient-to-r from-[#071055]/95 via-[#0b1669]/95 to-[#060d4c]/95 shadow-[0_0_16px_rgba(60,231,255,0.14)] hover:border-[#eaff28]/70';
    case 'stadium_glow':
    default:
      return 'border-[#3ce7ff]/22 bg-gradient-to-r from-[#08104f]/92 via-[#09125a]/92 to-[#070d48]/95 hover:border-[#3ce7ff]/55';
  }
}
