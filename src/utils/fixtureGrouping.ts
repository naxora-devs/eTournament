import { Fixture, MatchResult, Player, TournamentFormat } from '../types/tournament';

export type LegStatus = 'completed' | 'upcoming' | 'postponed';

export type FixtureFilterValue =
  | 'all'
  | 'past'
  | 'upcoming'
  | 'postponed'
  | number
  | string;

export interface MatchupLeg {
  legNumber: 1 | 2;
  fixture: Fixture;
  result?: MatchResult;
  status: LegStatus;
  /** True when matchup.teamAUser is the home side of this specific leg */
  isTeamAHome: boolean;
  /** Score for matchup.teamAUser in this leg (aligned to left side of matchup card) */
  teamAScore?: number;
  /** Score for matchup.teamBUser in this leg (aligned to right side of matchup card) */
  teamBScore?: number;
}

export interface MatchupGroup {
  id: string;
  pairKey: string;
  /** Canonical left-side player username (First Leg home team) */
  teamAUser: string;
  /** Canonical right-side player username (First Leg away team) */
  teamBUser: string;
  legs: MatchupLeg[];
  isDoubleLeg: boolean;
  /** Earliest matchday among the legs (used for chronological ordering and grouping) */
  primaryMatchday: number;
  /** All distinct matchdays belonging to this matchup in ascending order */
  matchdays: number[];
  group?: string;
  stage?: string;
  isKnockout: boolean;
  knockoutStage?: Fixture['knockoutStage'];
  rest?: string | null;
  completedCount: number;
  upcomingCount: number;
  postponedCount: number;
  totalMatchesCount: number;
  aggregateA: number;
  aggregateB: number;
  orderIndex: number;
}

export interface MatchupCountsSummary {
  totalMatchups: number;
  totalMatches: number;
  completedMatches: number;
  upcomingMatches: number;
  postponedMatches: number;
  hasDoubleLegMatchups: boolean;
}

export interface FilteredMatchupsResult {
  matchups: MatchupGroup[];
  matchupsCount: number;
  /** Exact individual matches matching the active filter (e.g., completed legs in Past, upcoming legs in Upcoming, legs on MD X in Matchday X) */
  matchingIndividualMatchesCount: number;
  /** Total individual legs displayed inside the shown matchup cards */
  totalLegsInShownMatchups: number;
  completedMatchesInShown: number;
  upcomingMatchesInShown: number;
  postponedMatchesInShown: number;
}

function normalizeUser(user: string | undefined | null): string {
  return (user || '').trim().toLowerCase();
}

/**
 * Builds a lookup map from MatchResult[] for fast fixture-to-result matching.
 * Exact directed (matchday-home-away) keys always take precedence over reversed fallbacks.
 * Never mutates results.
 */
export function buildResultLookup(results: MatchResult[]): Map<string, MatchResult> {
  const map = new Map<string, MatchResult>();
  // Pass 1: exact directed keys first so reversed fallbacks never overwrite an exact leg
  results.forEach((r) => {
    const h = normalizeUser(r.home_user);
    const a = normalizeUser(r.away_user);
    map.set(`${r.matchday}-${h}-${a}`, r);
    if (r.isKnockout) {
      map.set(`ko-${h}-${a}`, r);
    }
  });
  // Pass 2: reversed fallback keys only if no exact directed result exists for that slot
  results.forEach((r) => {
    const h = normalizeUser(r.home_user);
    const a = normalizeUser(r.away_user);
    const revKey = `${r.matchday}-${a}-${h}`;
    if (!map.has(revKey)) {
      map.set(revKey, r);
    }
    if (r.isKnockout) {
      const koRevKey = `ko-${a}-${h}`;
      if (!map.has(koRevKey)) {
        map.set(koRevKey, r);
      }
    }
  });
  return map;
}

/**
 * Finds the recorded MatchResult (if any) for a given Fixture.
 */
export function findResultForFixture(
  fixture: Fixture,
  resultMap: Map<string, MatchResult>
): MatchResult | undefined {
  const h = normalizeUser(fixture.home);
  const a = normalizeUser(fixture.away);
  const exact = resultMap.get(`${fixture.matchday}-${h}-${a}`);
  if (exact) return exact;
  if (fixture.isKnockout) {
    return resultMap.get(`ko-${h}-${a}`);
  }
  return undefined;
}

/**
 * Computes canonical score aligned to (teamAUser, teamBUser) so scores are never inverted
 * even when Home and Away reverse in the Second Leg.
 */
function resolveAlignedScores(
  result: MatchResult | undefined,
  teamAUser: string,
  teamBUser: string
): { teamAScore?: number; teamBScore?: number } {
  if (!result || result.isPostponed) {
    return {};
  }
  const rHome = normalizeUser(result.home_user);
  const rAway = normalizeUser(result.away_user);
  const aNorm = normalizeUser(teamAUser);
  const bNorm = normalizeUser(teamBUser);
  if (rHome === aNorm && rAway === bNorm) {
    return { teamAScore: result.home_score, teamBScore: result.away_score };
  }
  if (rHome === bNorm && rAway === aNorm) {
    return { teamAScore: result.away_score, teamBScore: result.home_score };
  }
  return { teamAScore: result.home_score, teamBScore: result.away_score };
}

function getLegStatus(result: MatchResult | undefined): LegStatus {
  if (!result) return 'upcoming';
  if (result.isPostponed) return 'postponed';
  return 'completed';
}

function getCanonicalPairKey(fixture: Fixture): string {
  const sortedPair = [normalizeUser(fixture.home), normalizeUser(fixture.away)]
    .sort()
    .join('::');
  if (fixture.isKnockout) {
    return `ko::${fixture.knockoutStage || fixture.stage || fixture.matchday}::${sortedPair}`;
  }
  if (fixture.group) {
    return `group::${fixture.group}::${sortedPair}`;
  }
  return `league::${sortedPair}`;
}

export interface BuildMatchupOptions {
  /** Include any recorded MatchResult that does not match a generated fixture (useful in Admin) */
  includeOrphanResults?: boolean;
  /** When false, renders every individual leg as its own single-leg card instead of pairing */
  enableDoubleLegGrouping?: boolean;
  /** Chronological ordering of grouped matchups ('asc' = MD 1 -> N, 'desc' = latest first) */
  matchdayOrder?: 'asc' | 'desc';
}

/**
 * Pairs double-leg fixtures (First Leg + Second Leg between the same two teams)
 * into unified MatchupGroup cards without modifying any existing database records or fixtures.
 *
 * Guarantees:
 * - Each matchup appears exactly once.
 * - First Leg and Second Leg are always kept together in the same MatchupGroup (when grouping enabled).
 * - Each MatchResult is consumed at most once (preventing duplicate scores on same-matchday double-leg ties).
 * - Original matchday, home/away sides, and results are preserved on every leg.
 * - Chronological matchday order is strictly maintained.
 */
export function buildMatchupGroups(
  fixtures: Fixture[],
  results: MatchResult[],
  _tournamentFormat?: TournamentFormat,
  options: BuildMatchupOptions = {}
): MatchupGroup[] {
  const matchedResultIds = new Set<string>();
  const shouldGroupDoubleLegs = options.enableDoubleLegGrouping !== false;
  const orderDirection = options.matchdayOrder === 'desc' ? -1 : 1;

  // Build ordered buckets of results by exact directed key, matchday+pair, and knockout+pair
  // so every MatchResult can be claimed at most once without collision.
  const exactDirBuckets = new Map<string, MatchResult[]>();
  const pairMdBuckets = new Map<string, MatchResult[]>();
  const koDirBuckets = new Map<string, MatchResult[]>();
  const koPairBuckets = new Map<string, MatchResult[]>();

  const pushBucket = (map: Map<string, MatchResult[]>, key: string, item: MatchResult) => {
    const arr = map.get(key);
    if (arr) {
      arr.push(item);
    } else {
      map.set(key, [item]);
    }
  };

  results.forEach((r) => {
    const h = normalizeUser(r.home_user);
    const a = normalizeUser(r.away_user);
    const sortedPair = [h, a].sort().join('::');
    pushBucket(exactDirBuckets, `${r.matchday}::${h}::${a}`, r);
    pushBucket(pairMdBuckets, `${r.matchday}::${sortedPair}`, r);
    if (r.isKnockout) {
      pushBucket(koDirBuckets, `${h}::${a}`, r);
      pushBucket(koPairBuckets, sortedPair, r);
    }
  });

  const claimUnused = (bucket: MatchResult[] | undefined): MatchResult | undefined => {
    if (!bucket) return undefined;
    for (const r of bucket) {
      if (!matchedResultIds.has(r.id)) {
        matchedResultIds.add(r.id);
        return r;
      }
    }
    return undefined;
  };

  // Match results to chunks in priority order:
  // 1. Exact directed matchday + home + away for every leg in the chunk first
  // 2. Unused matchday + pair fallback (handles swapped home/away on same matchday)
  // 3. Unused knockout exact directed, then knockout pair fallback
  const claimChunkResults = (chunkFixtures: Fixture[]): (MatchResult | undefined)[] => {
    const claimed: (MatchResult | undefined)[] = new Array(chunkFixtures.length).fill(undefined);

    // Pass 1: exact directed matchday + home + away
    chunkFixtures.forEach((f, idx) => {
      const h = normalizeUser(f.home);
      const a = normalizeUser(f.away);
      claimed[idx] = claimUnused(exactDirBuckets.get(`${f.matchday}::${h}::${a}`));
    });

    // Pass 2: matchday + unordered pair (reversed home/away or same-day 2nd leg)
    chunkFixtures.forEach((f, idx) => {
      if (claimed[idx]) return;
      const sortedPair = [normalizeUser(f.home), normalizeUser(f.away)].sort().join('::');
      claimed[idx] = claimUnused(pairMdBuckets.get(`${f.matchday}::${sortedPair}`));
    });

    // Pass 3: knockout exact directed then knockout pair
    chunkFixtures.forEach((f, idx) => {
      if (claimed[idx] || !f.isKnockout) return;
      const h = normalizeUser(f.home);
      const a = normalizeUser(f.away);
      const sortedPair = [h, a].sort().join('::');
      claimed[idx] =
        claimUnused(koDirBuckets.get(`${h}::${a}`)) ||
        claimUnused(koPairBuckets.get(sortedPair));
    });

    return claimed;
  };

  // Collect fixtures grouped by canonical pair key (or individually if grouping disabled)
  const pairBuckets = new Map<string, { fixture: Fixture; index: number }[]>();

  fixtures.forEach((fixture, index) => {
    const key = shouldGroupDoubleLegs
      ? getCanonicalPairKey(fixture)
      : `single::${fixture.id}::${index}`;
    const bucket = pairBuckets.get(key);
    if (bucket) {
      bucket.push({ fixture, index });
    } else {
      pairBuckets.set(key, [{ fixture, index }]);
    }
  });

  const groups: MatchupGroup[] = [];

  pairBuckets.forEach((entries, pairKey) => {
    // Sort legs chronologically by matchday ascending, then original fixture index
    const sortedEntries = [...entries].sort((a, b) => {
      if (a.fixture.matchday !== b.fixture.matchday) {
        return a.fixture.matchday - b.fixture.matchday;
      }
      return a.index - b.index;
    });

    // Chunk into pairs of at most 2 legs (First Leg + Second Leg)
    for (let i = 0; i < sortedEntries.length; i += 2) {
      const chunk = sortedEntries.slice(i, i + 2);
      const firstEntry = chunk[0];
      const firstFixture = firstEntry.fixture;

      const teamAUser = firstFixture.home;
      const teamBUser = firstFixture.away;

      const chunkResults = claimChunkResults(chunk.map((c) => c.fixture));

      const legs: MatchupLeg[] = chunk.map((entry, idx) => {
        const res = chunkResults[idx];
        const status = getLegStatus(res);
        const { teamAScore, teamBScore } = resolveAlignedScores(res, teamAUser, teamBUser);

        return {
          legNumber: (idx + 1) as 1 | 2,
          fixture: entry.fixture,
          result: res,
          status,
          isTeamAHome: normalizeUser(entry.fixture.home) === normalizeUser(teamAUser),
          teamAScore,
          teamBScore,
        };
      });

      let completedCount = 0;
      let upcomingCount = 0;
      let postponedCount = 0;
      let aggregateA = 0;
      let aggregateB = 0;

      legs.forEach((leg) => {
        if (leg.status === 'completed') {
          completedCount += 1;
          aggregateA += leg.teamAScore ?? 0;
          aggregateB += leg.teamBScore ?? 0;
        } else if (leg.status === 'postponed') {
          postponedCount += 1;
        } else {
          upcomingCount += 1;
        }
      });

      const matchdays = Array.from(new Set(legs.map((l) => l.fixture.matchday))).sort(
        (a, b) => a - b
      );

      groups.push({
        id:
          chunk.length > 1
            ? `matchup-${pairKey}-${firstFixture.id}-${chunk[1].fixture.id}`
            : `matchup-${firstFixture.id}`,
        pairKey,
        teamAUser,
        teamBUser,
        legs,
        isDoubleLeg: legs.length >= 2,
        primaryMatchday: matchdays[0],
        matchdays,
        group: firstFixture.group,
        stage: firstFixture.stage,
        isKnockout: !!firstFixture.isKnockout,
        knockoutStage: firstFixture.knockoutStage,
        rest: firstFixture.rest,
        completedCount,
        upcomingCount,
        postponedCount,
        totalMatchesCount: legs.length,
        aggregateA,
        aggregateB,
        orderIndex: firstEntry.index,
      });
    }
  });

  // Optional: preserve any recorded result whose fixture is not in the current schedule
  if (options.includeOrphanResults) {
    results.forEach((res, idx) => {
      if (matchedResultIds.has(res.id)) return;
      const syntheticFixture: Fixture = {
        id: `orphan-${res.id}`,
        matchday: res.matchday,
        home: res.home_user,
        away: res.away_user,
        rest: null,
        stage: res.stage,
        group: res.group,
        isKnockout: res.isKnockout,
      };
      const status = getLegStatus(res);
      groups.push({
        id: `matchup-orphan-${res.id}`,
        pairKey: `orphan::${res.id}`,
        teamAUser: res.home_user,
        teamBUser: res.away_user,
        legs: [
          {
            legNumber: 1,
            fixture: syntheticFixture,
            result: res,
            status,
            isTeamAHome: true,
            teamAScore: status === 'completed' ? res.home_score : undefined,
            teamBScore: status === 'completed' ? res.away_score : undefined,
          },
        ],
        isDoubleLeg: false,
        primaryMatchday: res.matchday,
        matchdays: [res.matchday],
        group: res.group,
        stage: res.stage,
        isKnockout: !!res.isKnockout,
        rest: null,
        completedCount: status === 'completed' ? 1 : 0,
        upcomingCount: status === 'upcoming' ? 1 : 0,
        postponedCount: status === 'postponed' ? 1 : 0,
        totalMatchesCount: 1,
        aggregateA: status === 'completed' ? res.home_score : 0,
        aggregateB: status === 'completed' ? res.away_score : 0,
        orderIndex: fixtures.length + idx,
      });
    });
  }

  // Strictly maintain chronological matchday order (ascending or descending), then original fixture sequence
  groups.sort((a, b) => {
    if (a.primaryMatchday !== b.primaryMatchday) {
      return (a.primaryMatchday - b.primaryMatchday) * orderDirection;
    }
    return a.orderIndex - b.orderIndex;
  });

  return groups;
}

/**
 * Computes exact tournament-wide counts distinguishing total matchups vs individual matches.
 */
export function summarizeMatchupGroups(groups: MatchupGroup[]): MatchupCountsSummary {
  let totalMatches = 0;
  let completedMatches = 0;
  let upcomingMatches = 0;
  let postponedMatches = 0;
  let hasDoubleLegMatchups = false;

  groups.forEach((g) => {
    totalMatches += g.totalMatchesCount;
    completedMatches += g.completedCount;
    upcomingMatches += g.upcomingCount;
    postponedMatches += g.postponedCount;
    if (g.isDoubleLeg) hasDoubleLegMatchups = true;
  });

  return {
    totalMatchups: groups.length,
    totalMatches,
    completedMatches,
    upcomingMatches,
    postponedMatches,
    hasDoubleLegMatchups,
  };
}

/**
 * Checks whether a matchup matches the user's team/username search query.
 */
export function matchesMatchupSearch(
  matchup: MatchupGroup,
  searchQuery: string,
  playerMap: Map<string, Player>
): boolean {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;

  const teamA = playerMap.get(matchup.teamAUser);
  const teamB = playerMap.get(matchup.teamBUser);

  return (
    matchup.teamAUser.toLowerCase().includes(q) ||
    matchup.teamBUser.toLowerCase().includes(q) ||
    Boolean(teamA?.team && teamA.team.toLowerCase().includes(q)) ||
    Boolean(teamB?.team && teamB.team.toLowerCase().includes(q))
  );
}

/**
 * Filters MatchupGroup[] while preserving grouped double-leg cards and accurately
 * counting individual matches vs grouped matchups.
 */
export function filterMatchupGroups(
  groups: MatchupGroup[],
  filter: FixtureFilterValue,
  searchQuery: string,
  playerMap: Map<string, Player>
): FilteredMatchupsResult {
  let filtered = groups;

  if (filter === 'past') {
    filtered = groups.filter((g) => g.completedCount > 0);
  } else if (filter === 'upcoming') {
    filtered = groups.filter((g) => g.upcomingCount > 0);
  } else if (filter === 'postponed') {
    filtered = groups.filter((g) => g.postponedCount > 0);
  } else if (typeof filter === 'number') {
    filtered = groups.filter((g) => g.matchdays.includes(filter));
  } else if (typeof filter === 'string' && filter.startsWith('group_')) {
    const letter = filter.replace('group_', '');
    filtered = groups.filter((g) => !g.isKnockout && g.group === letter);
  } else if (typeof filter === 'string' && filter.startsWith('ko_')) {
    const stageType = filter.replace('ko_', '');
    filtered = groups.filter((g) => g.isKnockout && g.knockoutStage === stageType);
  }

  if (searchQuery.trim()) {
    filtered = filtered.filter((g) => matchesMatchupSearch(g, searchQuery, playerMap));
  }

  // Compute exact individual match counts
  let totalLegsInShownMatchups = 0;
  let completedMatchesInShown = 0;
  let upcomingMatchesInShown = 0;
  let postponedMatchesInShown = 0;
  let matchingIndividualMatchesCount = 0;

  filtered.forEach((g) => {
    totalLegsInShownMatchups += g.totalMatchesCount;
    completedMatchesInShown += g.completedCount;
    upcomingMatchesInShown += g.upcomingCount;
    postponedMatchesInShown += g.postponedCount;

    if (filter === 'past') {
      matchingIndividualMatchesCount += g.completedCount;
    } else if (filter === 'upcoming') {
      matchingIndividualMatchesCount += g.upcomingCount;
    } else if (filter === 'postponed') {
      matchingIndividualMatchesCount += g.postponedCount;
    } else if (typeof filter === 'number') {
      matchingIndividualMatchesCount += g.legs.filter(
        (l) => l.fixture.matchday === filter
      ).length;
    } else {
      matchingIndividualMatchesCount += g.totalMatchesCount;
    }
  });

  return {
    matchups: filtered,
    matchupsCount: filtered.length,
    matchingIndividualMatchesCount,
    totalLegsInShownMatchups,
    completedMatchesInShown,
    upcomingMatchesInShown,
    postponedMatchesInShown,
  };
}
