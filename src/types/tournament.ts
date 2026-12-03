export interface Player {
  id: string;
  user: string; // Username (displayed small/tiny)
  team: string; // Team Name (displayed bigger)
  subtitle?: string;
  avatarUrl: string;
  phoneNumber?: string; // Player contact phone number (e.g. +251 9... / 09...)
  telegramUsername?: string; // Player Telegram handle (e.g. @username)
  registeredAt?: string; // Player registration timestamp (ISO string)
  played: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  rank: number;
  winStreak?: number;
  form?: ('W' | 'D' | 'L')[];
  group?: string; // e.g. "A", "B", "C", "D"
  groupRank?: number;
  qualificationStatus?: 'qualified' | 'qualifying' | 'eliminated' | 'pending';
}

export type TournamentFormat =
  | 'knockout'
  | 'group_knockout'
  | 'group_stage'
  | 'league_single'
  | 'league_double'
  | 'knockout_cup';
export type MatchType = 'Knockout' | 'League Format';

export type KnockoutStageType =
  | 'playoff'
  | 'round_of_16'
  | 'quarter_final'
  | 'semi_final'
  | 'third_place'
  | 'final';

export interface Fixture {
  id: string;
  matchday: number;
  home: string;
  away: string;
  rest: string | null;
  stage?: string;
  group?: string; // "A", "B", "C", "D" etc.
  round?: number; // intra-group round: 1, 2, 3...
  isKnockout?: boolean;
  knockoutStage?: KnockoutStageType;
}

export interface MatchResult {
  id: string;
  matchday: number;
  home_user: string;
  away_user: string;
  home_score: number;
  away_score: number;
  venue: string;
  submitted_at: string;
  notes?: string;
  isPostponed?: boolean;
  postponedReason?: string;
  rescheduledMatchday?: number;
  stage?: string;
  group?: string;
  isKnockout?: boolean;
  penaltyWinner?: string; // home_user or away_user when level score in knockout
  penaltyHomeScore?: number;
  penaltyAwayScore?: number;
}

export interface GroupStageConfig {
  targetGroupSize: number; // default 4 (range 3-5)
  qualifiersPerGroup: number; // default 2
  autoExpandGroups: boolean; // default true
  wildcardMethod: 'best_thirds' | 'byes'; // when qualifiers not power of 2
  groupAssignments?: Record<string, string>; // username -> group letter ("A", "B", ...)
  manualTieBreakers?: Record<string, string[]>; // group -> ordered array of usernames if manual decision made
}

export type TableSortField = 'rank' | 'user' | 'played' | 'w' | 'd' | 'l' | 'gd' | 'points' | 'winStreak';

export type ClockScheduleMode = 'once' | 'daily' | 'weekly';

export interface MatchClockConfig {
  enabled: boolean;
  matchday?: number; // Active matchday being counted (e.g. 1)
  matchdayLabel?: string; // Optional label (e.g. "Matchday 1")
  matchDate?: string; // Date of matchday (YYYY-MM-DD)
  startTime?: string; // Starting kickoff time (e.g. "21:00")
  endTime?: string; // Ending due time (e.g. "23:00")
  startDate: string; // ISO string for matchday start date & time
  endDate: string; // ISO string for matchday ending due date
  scheduleMode?: ClockScheduleMode; // 'once' | 'daily' (every day) | 'weekly' (selected days per week)
  weeklyDays?: number[]; // JS weekdays 0 (Sun) - 6 (Sat) active when scheduleMode === 'weekly'
  daysPerWeek?: number; // 1-7 number of days per week when scheduleMode === 'weekly'
  countryZone: 'Africa/Addis_Ababa' | 'local' | 'both'; // Country clock mode (defaults to 'both')
  timeFormat?: '24h' | '12h' | 'auto'; // Local phone counting style (24-hour e.g. 21:00 or 12-hour e.g. 9:00 PM)
  title?: string; // Optional custom banner title (e.g. "Matchday 1 Kickoff & Due Date")
  subtitle?: string; // Optional announcement subtitle
}

export type FixtureLegsDisplayMode = 'together' | 'separate';
export type FixtureLayoutDensity = 'compact' | 'comfortable';
export type MatchdaySortOrder = 'asc' | 'desc';
export type MatchStatusDisplayMode = 'full' | 'minimal' | 'scores_only';
export type DefaultFixtureView = 'all' | 'upcoming' | 'past' | 'active_matchday';
export type MatchCardAppearanceStyle = 'stadium_glow' | 'obsidian_flat' | 'electric_border';
export type MatchCardSpacing = 'tight' | 'normal' | 'relaxed';
export type TeamLogoSize = 'sm' | 'md' | 'lg';
export type ScoreTypographyStyle = 'standard' | 'bold' | 'broadcast';
export type FirstLegAccentColor = 'blue' | 'cyan' | 'emerald' | 'amber';
export type SecondLegAccentColor = 'purple' | 'indigo' | 'pink' | 'cyan';
export type ExpandableCardBehavior = 'collapsed' | 'expanded_by_default' | 'single_accordion';

export type AnnouncementCategory = 'info' | 'matchday' | 'urgent' | 'trophy';

export interface TournamentAnnouncement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  createdAt: string;
}

export type FixtureScheduleStatus = 'scheduled' | 'rescheduled' | 'postponed';

export interface FixtureScheduleEntry {
  kickoffAt?: string;
  rescheduledMatchday?: number | null;
  status: FixtureScheduleStatus;
  venue?: string;
  note?: string;
  updatedAt?: string;
}

export interface TournamentSettings {
  // A. Fixture configuration
  doubleLegGrouping: boolean;
  legsDisplayMode: FixtureLegsDisplayMode;
  showFirstLegLabel: boolean;
  showSecondLegLabel: boolean;
  showConnectingBracket: boolean;
  expandableMatchupCards: boolean;
  fixtureLayoutDensity: FixtureLayoutDensity;

  // B. Match statistics visibility
  showIndividualMatches: boolean;
  showTotalMatchups: boolean;
  showCompletedMatches: boolean;
  showUpcomingMatches: boolean;
  showMatchdayStatistics: boolean;

  // C. Tournament management
  tournamentName: string;
  tournamentDescription: string;
  tournamentBadgeText: string;
  maxVisibleMatchdays: number | null; // null = show all generated matchdays
  matchdayOrder: MatchdaySortOrder;
  activeMatchday: number | null; // null = auto detect next active matchday
  matchStatusDisplay: MatchStatusDisplayMode;
  defaultFixtureView: DefaultFixtureView;

  // D. Appearance controls (preserving dark esports stadium theme)
  cardStyle: MatchCardAppearanceStyle;
  cardSpacing: MatchCardSpacing;
  teamLogoSize: TeamLogoSize;
  scoreTypography: ScoreTypographyStyle;
  firstLegColor: FirstLegAccentColor;
  secondLegColor: SecondLegAccentColor;
  showPlayerUsernames: boolean;
  showMatchdayTagOnLegs: boolean;
  showRestingPlayer: boolean;
  expandableBehavior: ExpandableCardBehavior;

  // E. Modular Platform Features (Admin-controlled opt-in / toggleable capabilities)
  enableAutoStandings: boolean;
  showGoalDifference: boolean;
  showWDLStats: boolean;
  enableHeadToHeadStats: boolean;
  enableDoubleLegAggregate: boolean;
  enableTopScorersLeaderboard: boolean;
  enableTeamPerformanceStats: boolean;
  enableMatchHistory: boolean;
  enableAnnouncements: boolean;
  enableMatchScheduling: boolean;
  enableAutoKnockoutProgression: boolean;
  announcements: TournamentAnnouncement[];
  fixtureSchedules: Record<string, FixtureScheduleEntry>;

  // Metadata
  updatedAt?: string;
  updatedByUid?: string;
  updatedByEmail?: string;
}

