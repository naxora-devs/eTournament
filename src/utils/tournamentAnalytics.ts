import { MatchResult, Player } from '../types/tournament';

export interface HeadToHeadMatchRecord {
  id: string;
  matchday: number;
  stage?: string;
  homeUser: string;
  awayUser: string;
  teamAScore: number;
  teamBScore: number;
  winner: 'A' | 'B' | 'draw';
  decidedByPenalties: boolean;
  submittedAt: string;
}

export interface HeadToHeadSummary {
  teamAUser: string;
  teamBUser: string;
  totalPlayed: number;
  teamAWins: number;
  teamBWins: number;
  draws: number;
  teamAGoals: number;
  teamBGoals: number;
  matches: HeadToHeadMatchRecord[];
}

/**
 * Computes exact head-to-head statistics between two clubs strictly from stored MatchResult records.
 * Never fabricates or extrapolates results.
 */
export function computeHeadToHead(
  teamAUser: string,
  teamBUser: string,
  results: MatchResult[]
): HeadToHeadSummary {
  const aKey = teamAUser.trim().toLowerCase();
  const bKey = teamBUser.trim().toLowerCase();

  let teamAWins = 0;
  let teamBWins = 0;
  let draws = 0;
  let teamAGoals = 0;
  let teamBGoals = 0;
  const matches: HeadToHeadMatchRecord[] = [];

  const relevant = results
    .filter((r) => {
      if (r.isPostponed) return false;
      const h = (r.home_user || '').trim().toLowerCase();
      const a = (r.away_user || '').trim().toLowerCase();
      return (h === aKey && a === bKey) || (h === bKey && a === aKey);
    })
    .sort((x, y) => {
      if (x.matchday !== y.matchday) return x.matchday - y.matchday;
      return (x.submitted_at || '').localeCompare(y.submitted_at || '');
    });

  relevant.forEach((r) => {
    const isTeamAHome = (r.home_user || '').trim().toLowerCase() === aKey;
    const teamAScore = isTeamAHome ? r.home_score : r.away_score;
    const teamBScore = isTeamAHome ? r.away_score : r.home_score;

    teamAGoals += teamAScore;
    teamBGoals += teamBScore;

    let winner: 'A' | 'B' | 'draw' = 'draw';
    let decidedByPenalties = false;

    if (teamAScore > teamBScore) {
      winner = 'A';
      teamAWins += 1;
    } else if (teamBScore > teamAScore) {
      winner = 'B';
      teamBWins += 1;
    } else if (r.penaltyWinner) {
      decidedByPenalties = true;
      if (r.penaltyWinner.trim().toLowerCase() === aKey) {
        winner = 'A';
        teamAWins += 1;
      } else {
        winner = 'B';
        teamBWins += 1;
      }
    } else {
      draws += 1;
    }

    matches.push({
      id: r.id,
      matchday: r.matchday,
      stage: r.stage,
      homeUser: r.home_user,
      awayUser: r.away_user,
      teamAScore,
      teamBScore,
      winner,
      decidedByPenalties,
      submittedAt: r.submitted_at || '',
    });
  });

  return {
    teamAUser,
    teamBUser,
    totalPlayed: matches.length,
    teamAWins,
    teamBWins,
    draws,
    teamAGoals,
    teamBGoals,
    matches,
  };
}

export interface TeamPerformanceMetrics {
  player: Player;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  winRate: number;
  pointsPerMatch: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  avgGoalsFor: number;
  avgGoalsAgainst: number;
  cleanSheets: number;
  cleanSheetRate: number;
  homeWins: number;
  homePlayed: number;
  awayWins: number;
  awayPlayed: number;
  biggestWinLabel: string | null;
  unbeatenRun: number;
}

/**
 * Computes comprehensive club performance metrics exclusively from actual stored MatchResult records.
 */
export function computeTeamPerformanceTable(
  players: Player[],
  results: MatchResult[]
): TeamPerformanceMetrics[] {
  const validResults = [...results]
    .filter((r) => !r.isPostponed)
    .sort((a, b) => {
      if (a.matchday !== b.matchday) return a.matchday - b.matchday;
      return (a.submitted_at || '').localeCompare(b.submitted_at || '');
    });

  const playerMap = new Map<string, Player>(players.map((p) => [p.user, p]));

  return players.map((player) => {
    let played = 0;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    let cleanSheets = 0;
    let homeWins = 0;
    let homePlayed = 0;
    let awayWins = 0;
    let awayPlayed = 0;
    let biggestMargin = 0;
    let biggestWinLabel: string | null = null;
    const outcomes: ('W' | 'D' | 'L')[] = [];

    validResults.forEach((r) => {
      const isHome = r.home_user === player.user;
      const isAway = r.away_user === player.user;
      if (!isHome && !isAway) return;

      const gf = isHome ? r.home_score : r.away_score;
      const ga = isHome ? r.away_score : r.home_score;
      const oppUser = isHome ? r.away_user : r.home_user;

      played += 1;
      goalsFor += gf;
      goalsAgainst += ga;
      if (ga === 0) cleanSheets += 1;
      if (isHome) homePlayed += 1;
      else awayPlayed += 1;

      if (gf > ga) {
        wins += 1;
        if (isHome) homeWins += 1;
        else awayWins += 1;
        outcomes.push('W');
        const margin = gf - ga;
        if (margin > biggestMargin) {
          biggestMargin = margin;
          const oppName = playerMap.get(oppUser)?.team || oppUser;
          biggestWinLabel = `${gf}-${ga} vs ${oppName}`;
        }
      } else if (gf < ga) {
        losses += 1;
        outcomes.push('L');
      } else {
        draws += 1;
        outcomes.push('D');
      }
    });

    let unbeatenRun = 0;
    for (let i = outcomes.length - 1; i >= 0; i--) {
      if (outcomes[i] !== 'L') unbeatenRun += 1;
      else break;
    }

    const points = wins * 3 + draws;

    return {
      player,
      played,
      wins,
      draws,
      losses,
      winRate: played > 0 ? Math.round((wins / played) * 100) : 0,
      pointsPerMatch: played > 0 ? Number((points / played).toFixed(2)) : 0,
      goalsFor,
      goalsAgainst,
      goalDifference: goalsFor - goalsAgainst,
      avgGoalsFor: played > 0 ? Number((goalsFor / played).toFixed(2)) : 0,
      avgGoalsAgainst: played > 0 ? Number((goalsAgainst / played).toFixed(2)) : 0,
      cleanSheets,
      cleanSheetRate: played > 0 ? Math.round((cleanSheets / played) * 100) : 0,
      homeWins,
      homePlayed,
      awayWins,
      awayPlayed,
      biggestWinLabel,
      unbeatenRun,
    };
  });
}

/**
 * Formats an optional kickoff date-time string (ISO or datetime-local) into a concise display label.
 */
export function formatKickoffBadge(kickoffAt?: string): string | null {
  if (!kickoffAt || !kickoffAt.trim()) return null;
  const parsed = new Date(kickoffAt);
  if (Number.isNaN(parsed.getTime())) {
    return kickoffAt.trim().slice(0, 28);
  }
  try {
    return parsed.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return kickoffAt.trim().slice(0, 28);
  }
}
