import {
  Fixture,
  MatchResult,
  Player,
  TournamentFormat,
  TournamentSettings,
} from '../types/tournament';
import { generateTournamentFixturesByFormat } from '../data/tournamentData';
import {
  DEFAULT_GROUP_CONFIG,
  filterRealMatchesOnly,
  generateDirectKnockoutFixtures,
  generateGroupStageFixtures,
  generateKnockoutFixtures,
  partitionPlayersIntoGroups,
} from '../utils/groupStage';
import { calculateStandings } from '../utils/standings';
import {
  buildMatchupGroups,
  MatchupGroup,
  MatchupLeg,
} from '../utils/fixtureGrouping';
import { LiveTournamentDocument } from './firestoreRest';

export interface ResolvedFixtureMatch {
  fixture: Fixture;
  homePlayer: Player;
  awayPlayer: Player;
  homeScore: number;
  awayScore: number;
  legNumber: 1 | 2;
  isDoubleLeg: boolean;
  isEarlySecondLeg: boolean;
  activeMatchday: number;
}

export interface TodaysCardLegItem {
  leg: MatchupLeg;
  isPlayedToday: boolean;
  isEarlySecondLeg: boolean;
}

export interface TodaysCardMatchupGroup {
  id: string;
  teamAUser: string;
  teamBUser: string;
  isDoubleLegTie: boolean;
  legs: TodaysCardLegItem[];
  bothLegsVisible: boolean;
  aggregateA: number;
  aggregateB: number;
  stageLabel?: string;
  group?: string;
}

/**
 * Generates the exact same fixture schedule as the web application.
 */
export function buildTournamentFixtures(
  tournament: LiveTournamentDocument,
  settings: TournamentSettings
): Fixture[] {
  const format: TournamentFormat = tournament.tournamentFormat || 'league_double';
  const groupCfg = tournament.groupStageConfig || DEFAULT_GROUP_CONFIG;
  const autoProgressKnockout = settings.enableAutoKnockoutProgression !== false;

  if (format === 'knockout' || format === 'group_knockout' || format === 'knockout_cup') {
    const { knockoutFixtures } = generateDirectKnockoutFixtures(
      tournament.players,
      tournament.results,
      { autoProgressKnockout }
    );
    return filterRealMatchesOnly(knockoutFixtures);
  }

  if (format === 'group_stage') {
    const { groups } = partitionPlayersIntoGroups(
      tournament.players,
      groupCfg,
      tournament.results
    );
    const groupFixtures = generateGroupStageFixtures(groups);
    const { knockoutFixtures } = generateKnockoutFixtures(
      groups,
      tournament.results,
      groupCfg,
      { autoProgressKnockout }
    );
    return filterRealMatchesOnly([...groupFixtures, ...knockoutFixtures]);
  }

  const playerNames = tournament.players.map((p) => p.user);
  return generateTournamentFixturesByFormat(playerNames, format);
}

/**
 * Formats a timestamp or Date as YYYY-MM-DD in the tournament's timezone (defaults to Africa/Addis_Ababa).
 */
export function toTournamentDateKey(
  input: Date | string | undefined,
  timeZone = 'Africa/Addis_Ababa'
): string | null {
  if (!input) return null;
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fall back to UTC date key if invalid timezone
  }
  return date.toISOString().slice(0, 10);
}

export function formatTournamentDisplayDate(
  date = new Date(),
  timeZone = 'Africa/Addis_Ababa'
): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

/**
 * Detects the active matchday window (explicit setting > earliest matchday played today > earliest pending matchday).
 */
export function detectActiveMatchday(
  fixtures: Fixture[],
  results: MatchResult[],
  settings: TournamentSettings,
  timeZone = 'Africa/Addis_Ababa'
): number {
  if (settings.activeMatchday && settings.activeMatchday >= 1) {
    return settings.activeMatchday;
  }

  const todayKey = toTournamentDateKey(new Date(), timeZone);
  const completed = results.filter((r) => !r.isPostponed);

  // Check if any matchdays still have unplayed fixtures
  const pendingDays = fixtures
    .filter((f) => {
      const matched = completed.find(
        (r) =>
          Boolean(r.isKnockout) === Boolean(f.isKnockout) &&
          r.matchday === f.matchday &&
          ((r.home_user === f.home && r.away_user === f.away) ||
            (r.home_user === f.away && r.away_user === f.home))
      );
      return !matched;
    })
    .map((f) => f.matchday);

  const playedTodayMds = completed
    .filter((r) => toTournamentDateKey(r.submitted_at, timeZone) === todayKey)
    .map((r) => r.matchday)
    .filter((md) => md >= 1);

  if (playedTodayMds.length > 0) {
    return Math.min(...playedTodayMds);
  }

  if (pendingDays.length > 0) {
    return Math.min(...pendingDays);
  }

  const allCompletedMds = completed.map((r) => r.matchday).filter((md) => md >= 1);
  if (allCompletedMds.length > 0) {
    return Math.max(...allCompletedMds);
  }

  return 1;
}

/**
 * Checks whether EVERY fixture scheduled in the target active matchday has a completed (non-postponed) result.
 */
export function isMatchdayFullyCompleted(
  matchday: number,
  fixtures: Fixture[],
  results: MatchResult[]
): { complete: boolean; total: number; completedCount: number } {
  const mdFixtures = fixtures.filter((f) => f.matchday === matchday);
  if (mdFixtures.length === 0) {
    return { complete: false, total: 0, completedCount: 0 };
  }

  const completedResults = results.filter((r) => !r.isPostponed);
  let completedCount = 0;

  for (const f of mdFixtures) {
    const matched = completedResults.some(
      (r) =>
        Boolean(r.isKnockout) === Boolean(f.isKnockout) &&
        r.matchday === f.matchday &&
        ((r.home_user === f.home && r.away_user === f.away) ||
          (r.home_user === f.away && r.away_user === f.home))
    );
    if (matched) completedCount++;
  }

  return {
    complete: completedCount === mdFixtures.length,
    total: mdFixtures.length,
    completedCount,
  };
}

/**
 * Builds the Today's Match Results display groups, including:
 * - All completed matches recorded today
 * - All completed matches from the active Matchday
 * - CRUCIAL EARLY 2ND LEG RULE: Any completed 2nd Leg belonging to a matchup scheduled in the active Matchday
 *   (or played today), even if that 2nd Leg is scheduled on a later Matchday, with accurate AGG totals!
 */
export function buildTodaysResultsGroups(
  fixtures: Fixture[],
  results: MatchResult[],
  tournamentFormat: TournamentFormat,
  activeMatchday: number,
  timeZone = 'Africa/Addis_Ababa'
): TodaysCardMatchupGroup[] {
  const todayKey = toTournamentDateKey(new Date(), timeZone) || '';
  const pairedMatchups: MatchupGroup[] = buildMatchupGroups(
    fixtures,
    results,
    tournamentFormat,
    {
      enableDoubleLegGrouping: true,
      includeOrphanResults: true,
    }
  );

  const output: TodaysCardMatchupGroup[] = [];

  for (const matchup of pairedMatchups) {
    const completedLegs = matchup.legs.filter(
      (leg) => leg.status === 'completed' && leg.result && !leg.result.isPostponed
    );
    if (completedLegs.length === 0) continue;

    const scheduledInActiveMd = matchup.legs.some(
      (leg) => leg.fixture.matchday === activeMatchday
    );
    const playedAnyLegToday = completedLegs.some(
      (leg) => toTournamentDateKey(leg.result?.submitted_at, timeZone) === todayKey
    );

    if (!scheduledInActiveMd && !playedAnyLegToday) continue;

    const visibleLegs: TodaysCardLegItem[] = completedLegs
      .filter((leg) => {
        const isInActiveMd = leg.fixture.matchday === activeMatchday;
        const isToday = toTournamentDateKey(leg.result?.submitted_at, timeZone) === todayKey;
        const isIncludedEarlySecondLeg =
          leg.legNumber === 2 && (scheduledInActiveMd || playedAnyLegToday);
        const isPairedFirstLeg = leg.legNumber === 1 && playedAnyLegToday;
        return isInActiveMd || isToday || isIncludedEarlySecondLeg || isPairedFirstLeg;
      })
      .sort((a, b) => a.legNumber - b.legNumber)
      .map((leg) => ({
        leg,
        isPlayedToday: toTournamentDateKey(leg.result?.submitted_at, timeZone) === todayKey,
        isEarlySecondLeg: leg.legNumber === 2 && leg.fixture.matchday > activeMatchday,
      }));

    if (visibleLegs.length === 0) continue;

    const bothLegsVisible =
      matchup.isDoubleLeg &&
      visibleLegs.some((v) => v.leg.legNumber === 1) &&
      visibleLegs.some((v) => v.leg.legNumber === 2);

    let aggA = 0;
    let aggB = 0;
    for (const { leg } of visibleLegs) {
      aggA += leg.teamAScore ?? 0;
      aggB += leg.teamBScore ?? 0;
    }

    output.push({
      id: matchup.id,
      teamAUser: matchup.teamAUser,
      teamBUser: matchup.teamBUser,
      isDoubleLegTie: matchup.isDoubleLeg,
      legs: visibleLegs,
      bothLegsVisible,
      aggregateA: aggA,
      aggregateB: aggB,
      stageLabel: matchup.isKnockout ? matchup.stage : undefined,
      group: matchup.group,
    });
  }

  return output.sort((a, b) => {
    const aActive = a.legs.some((l) => l.leg.fixture.matchday === activeMatchday) ? 0 : 1;
    const bActive = b.legs.some((l) => l.leg.fixture.matchday === activeMatchday) ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    if (a.bothLegsVisible !== b.bothLegsVisible) return a.bothLegsVisible ? -1 : 1;
    return a.legs[0].leg.fixture.matchday - b.legs[0].leg.fixture.matchday;
  });
}

// ============================================================================
// Fuzzy Player / Team Resolution & Unplayed Fixture Matching
// ============================================================================

function normalizeName(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/@/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function similarityScore(queryRaw: string, candidateRaw: string): number {
  const q = normalizeName(queryRaw);
  const c = normalizeName(candidateRaw);
  if (!q || !c) return 0;
  if (q === c) return 100;
  if (c.includes(q) && q.length >= 3) return 85;
  if (q.includes(c) && c.length >= 3) return 82;

  const qTokens = q.split(' ').filter((t) => t.length >= 2);
  const cTokens = c.split(' ').filter((t) => t.length >= 2);
  if (qTokens.length === 0 || cTokens.length === 0) return 0;

  let matched = 0;
  for (const qt of qTokens) {
    if (cTokens.some((ct) => ct === qt || ct.startsWith(qt) || qt.startsWith(ct))) {
      matched++;
    }
  }
  const tokenRatio = matched / Math.max(qTokens.length, cTokens.length);
  return Math.round(tokenRatio * 78);
}

export function matchExtractedPlayer(
  extractedName: string,
  players: Player[],
  excludePlayerId?: string
): { player: Player; score: number } | null {
  let best: { player: Player; score: number } | null = null;

  for (const p of players) {
    if (excludePlayerId && p.id === excludePlayerId) continue;
    const candidates = [p.user, p.team, p.telegramUsername || ''];
    let playerBest = 0;
    for (const cand of candidates) {
      const score = similarityScore(extractedName, cand);
      if (score > playerBest) playerBest = score;
    }
    if (playerBest > (best?.score ?? 0)) {
      best = { player: p, score: playerBest };
    }
  }

  return best && best.score >= 45 ? best : null;
}

/**
 * Matches two OCR-extracted teams/players to an unplayed fixture in Firestore,
 * preserving exact Home/Away alignment and identifying 1st Leg vs 2nd Leg.
 */
export function resolveUnplayedFixture(params: {
  extractedHome: string;
  extractedAway: string;
  extractedHomeScore: number;
  extractedAwayScore: number;
  players: Player[];
  fixtures: Fixture[];
  results: MatchResult[];
  tournamentFormat: TournamentFormat;
  activeMatchday: number;
}):
  | { ok: true; match: ResolvedFixtureMatch }
  | { ok: false; code: 'player_not_found' | 'already_recorded' | 'no_fixture'; message: string } {
  const {
    extractedHome,
    extractedAway,
    extractedHomeScore,
    extractedAwayScore,
    players,
    fixtures,
    results,
    tournamentFormat,
    activeMatchday,
  } = params;

  const homeMatch = matchExtractedPlayer(extractedHome, players);
  const awayMatch = matchExtractedPlayer(extractedAway, players, homeMatch?.player.id);

  if (!homeMatch || !awayMatch) {
    const unmatched: string[] = [];
    if (!homeMatch) unmatched.push(`"${extractedHome}"`);
    if (!awayMatch) unmatched.push(`"${extractedAway}"`);
    return {
      ok: false,
      code: 'player_not_found',
      message: `Could not confidently match ${unmatched.join(' and ')} to registered tournament players/teams. Please send a clearer screenshot where both club/player names are fully visible.`,
    };
  }

  const pA = homeMatch.player;
  const pB = awayMatch.player;

  const pairedGroups = buildMatchupGroups(fixtures, results, tournamentFormat, {
    enableDoubleLegGrouping: true,
    includeOrphanResults: false,
  });

  // Find all legs involving pA and pB
  const pairLegs: Array<{ group: MatchupGroup; leg: MatchupLeg }> = [];
  for (const group of pairedGroups) {
    for (const leg of group.legs) {
      const h = leg.fixture.home;
      const a = leg.fixture.away;
      if ((h === pA.user && a === pB.user) || (h === pB.user && a === pA.user)) {
        pairLegs.push({ group, leg });
      }
    }
  }

  if (pairLegs.length === 0) {
    return {
      ok: false,
      code: 'no_fixture',
      message: `No scheduled fixture was found between ${pA.team} (@${pA.user}) and ${pB.team} (@${pB.user}) in the current tournament schedule.`,
    };
  }

  const unplayedLegs = pairLegs.filter(({ leg }) => leg.status !== 'completed');
  if (unplayedLegs.length === 0) {
    const scoresText = pairLegs
      .map(
        ({ leg }) =>
          `MD ${leg.fixture.matchday}: ${leg.result?.home_user} ${leg.result?.home_score}-${leg.result?.away_score} ${leg.result?.away_user}`
      )
      .join(' | ');
    return {
      ok: false,
      code: 'already_recorded',
      message: `This matchup between ${pA.team} and ${pB.team} has already been recorded (${scoresText}). If you think a score needs correction, please contact a tournament admin.`,
    };
  }

  // Prefer:
  // 1) An unplayed leg with exact Home/Away match in the active matchday
  // 2) Any unplayed leg in the active matchday
  // 3) An unplayed leg with exact Home/Away match (earliest MD)
  // 4) Earliest unplayed leg (e.g. 2nd leg played early, or swapped home/away in friendly room)
  const scored = unplayedLegs
    .map((entry) => {
      const f = entry.leg.fixture;
      const exactHomeAway = f.home === pA.user && f.away === pB.user;
      const inActiveMd = f.matchday === activeMatchday;
      let priority = 0;
      if (inActiveMd) priority += 100;
      if (exactHomeAway) priority += 50;
      // Prefer earlier matchdays (1st leg before 2nd leg)
      priority -= f.matchday * 2;
      return { ...entry, exactHomeAway, priority };
    })
    .sort((a, b) => b.priority - a.priority);

  const chosen = scored[0];
  const f = chosen.leg.fixture;

  // Align scores to the fixture's official home & away slots so standings & leg alignment are 100% accurate
  const isAlignedToFixture = f.home === pA.user && f.away === pB.user;
  const fixtureHomePlayer = isAlignedToFixture ? pA : pB;
  const fixtureAwayPlayer = isAlignedToFixture ? pB : pA;
  const fixtureHomeScore = isAlignedToFixture ? extractedHomeScore : extractedAwayScore;
  const fixtureAwayScore = isAlignedToFixture ? extractedAwayScore : extractedHomeScore;

  return {
    ok: true,
    match: {
      fixture: f,
      homePlayer: fixtureHomePlayer,
      awayPlayer: fixtureAwayPlayer,
      homeScore: fixtureHomeScore,
      awayScore: fixtureAwayScore,
      legNumber: chosen.leg.legNumber,
      isDoubleLeg: chosen.group.isDoubleLeg,
      isEarlySecondLeg: chosen.leg.legNumber === 2 && f.matchday > activeMatchday,
      activeMatchday,
    },
  };
}

/**
 * Builds a clean, PII-free live tournament context object for the Gemini /ask assistant.
 */
export function buildLiveContextForAsk(
  tournament: LiveTournamentDocument,
  settings: TournamentSettings,
  timeZone = 'Africa/Addis_Ababa',
  hubUrl = 'https://naxora-devs.github.io/eTournament/'
) {
  const format: TournamentFormat = tournament.tournamentFormat || 'league_double';
  const fixtures = buildTournamentFixtures(tournament, settings);
  const standings = calculateStandings(tournament.players, tournament.results);
  const activeMatchday = detectActiveMatchday(
    fixtures,
    tournament.results,
    settings,
    timeZone
  );
  const todaysGroups = buildTodaysResultsGroups(
    fixtures,
    tournament.results,
    format,
    activeMatchday,
    timeZone
  );

  const completedResults = tournament.results.filter((r) => !r.isPostponed);
  const playedKeys = new Set<string>();
  for (const r of completedResults) {
    playedKeys.add(`${r.matchday}:${r.home_user}:${r.away_user}`);
    playedKeys.add(`${r.matchday}:${r.away_user}:${r.home_user}`);
  }

  const remainingFixtures = fixtures
    .filter((f) => !playedKeys.has(`${f.matchday}:${f.home}:${f.away}`))
    .map((f) => ({
      matchday: f.matchday,
      home: f.home,
      away: f.away,
      rest: f.rest,
      stage: f.stage || null,
      group: f.group || null,
    }));

  const playerMap = new Map(tournament.players.map((p) => [p.user, p]));

  return {
    tournamentName: settings.tournamentName || 'eTournament HUB',
    tournamentDescription: settings.tournamentDescription || '',
    webHub: {
      url: hubUrl,
      howToUse: [
        'Open the web hub to browse live League Standings, full double-leg Fixtures & Aggregate Scores, Matchday History, and Player Stats.',
        'To submit a match result, send your full-time eFootball result screenshot directly to this bot in private chat (DM), not in the group.',
        'Once verified, the bot automatically updates the live table and posts the match result update to the group.',
      ],
    },
    format,
    activeMatchday,
    todayDate: formatTournamentDisplayDate(new Date(), timeZone),
    rules: {
      pointsForWin: 3,
      pointsForDraw: 1,
      pointsForLoss: 0,
      tieBreakers: ['Points', 'Goal Difference (GD)', 'Goals Scored (GF)', 'Wins (W)'],
      doubleLegAggregateEnabled: settings.enableDoubleLegAggregate !== false,
    },
    standings: standings.map((p) => ({
      rank: p.rank,
      user: p.user,
      team: p.team,
      telegramUsername: p.telegramUsername || null,
      played: p.played,
      w: p.w,
      d: p.d,
      l: p.l,
      gf: p.gf,
      ga: p.ga,
      gd: p.gd,
      points: p.points,
      winStreak: p.winStreak || 0,
      recentForm: (p.form || []).slice(-5),
    })),
    todaysVisibleResults: todaysGroups.map((g) => ({
      teamA: g.teamAUser,
      teamB: g.teamBUser,
      bothLegsVisible: g.bothLegsVisible,
      aggregate: g.bothLegsVisible ? `${g.aggregateA}-${g.aggregateB}` : null,
      legs: g.legs.map((l) => ({
        legNumber: l.leg.legNumber,
        matchday: l.leg.fixture.matchday,
        isEarlySecondLeg: l.isEarlySecondLeg,
        home: l.leg.result?.home_user,
        homeTeam: playerMap.get(l.leg.result?.home_user || '')?.team || l.leg.result?.home_user,
        away: l.leg.result?.away_user,
        awayTeam: playerMap.get(l.leg.result?.away_user || '')?.team || l.leg.result?.away_user,
        score: `${l.leg.result?.home_score}-${l.leg.result?.away_score}`,
      })),
    })),
    allCompletedResults: completedResults.map((r) => ({
      matchday: r.matchday,
      home: r.home_user,
      homeTeam: playerMap.get(r.home_user)?.team || r.home_user,
      away: r.away_user,
      awayTeam: playerMap.get(r.away_user)?.team || r.away_user,
      homeScore: r.home_score,
      awayScore: r.away_score,
      submittedAt: r.submitted_at,
      stage: r.stage || null,
      group: r.group || null,
    })),
    remainingFixtures,
    announcements: (settings.announcements || []).slice(0, 5).map((a) => ({
      title: a.title,
      body: a.body,
      category: a.category,
    })),
  };
}
