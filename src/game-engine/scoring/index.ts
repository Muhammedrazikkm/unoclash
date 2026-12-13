import { calculateHandPoints } from '../deck';
import type {
  GameState,
  RoundPlayerResult,
  RoundSummary,
} from '../types';

export function determineRoundWinner(state: GameState): string | null {
  for (const player of state.players) {
    if ((state.hands[player.id]?.length ?? 0) === 0) {
      return player.id;
    }
  }
  return null;
}

export function calculateRoundScore(
  state: GameState,
  winnerId: string | null,
  nowMs: number
): RoundSummary {
  const isStalemate = winnerId === null;
  const scoringMethod = state.settings.scoringMethod;

  let winnerAwardedPoints = 0;
  const remainingByPlayer: Record<string, number> = {};

  for (const player of state.players) {
    const hand = state.hands[player.id] ?? [];
    const pts = calculateHandPoints(hand);
    remainingByPlayer[player.id] = pts;
    if (!isStalemate && player.id !== winnerId) {
      winnerAwardedPoints += pts;
    }
  }

  const playerResults: RoundPlayerResult[] = state.players.map((player) => {
    const hand = state.hands[player.id] ?? [];
    const remainingPoints = remainingByPlayer[player.id] ?? 0;
    const previousScore = player.score;

    let awardedPoints = 0;
    let roundsWonDelta = 0;

    if (!isStalemate) {
      if (scoringMethod === 'winner_awarded') {
        if (player.id === winnerId) {
          awardedPoints = winnerAwardedPoints;
          roundsWonDelta = 1;
        }
      } else {
        // Alternative scoring: each player accumulates points remaining in their own hand
        awardedPoints = remainingPoints;
        if (player.id === winnerId) {
          roundsWonDelta = 1;
        }
      }
    }

    return {
      playerId: player.id,
      name: player.name,
      avatarId: player.avatarId,
      remainingCards: [...hand],
      remainingPoints,
      awardedPoints,
      previousScore,
      newScore: previousScore + awardedPoints,
      roundsWon: player.roundsWon + roundsWonDelta,
      stats: { ...player.roundStats },
    };
  });

  return {
    roundNumber: state.roundNumber,
    winnerId,
    isStalemate,
    isTiebreaker: state.isTiebreakerRound || undefined,
    durationMs: Math.max(0, nowMs - state.roundStartedAt),
    playerResults,
  };
}

export function updateMatchScore(
  state: GameState,
  summary: RoundSummary
): GameState {
  const resultMap = new Map(summary.playerResults.map((r) => [r.playerId, r]));

  const updatedPlayers = state.players.map((player) => {
    const res = resultMap.get(player.id);
    if (!res) return player;
    return {
      ...player,
      score: res.newScore,
      roundsWon: res.roundsWon,
    };
  });

  return {
    ...state,
    players: updatedPlayers,
    roundHistory: [...state.roundHistory, summary],
  };
}

export interface MatchWinnerEvaluation {
  matchOver: boolean;
  winnerIds: string[];
  isTie: boolean;
  needsTiebreakerOption: boolean;
}

export function determineMatchWinner(state: GameState): MatchWinnerEvaluation {
  const { format, scoringMethod, totalRounds, targetScore, enableTiebreakerRound } =
    state.settings;

  if (state.players.length === 0) {
    return { matchOver: true, winnerIds: [], isTie: false, needsTiebreakerOption: false };
  }

  if (format === 'single_round') {
    const lastRound = state.roundHistory[state.roundHistory.length - 1];
    if (!lastRound) {
      return { matchOver: false, winnerIds: [], isTie: false, needsTiebreakerOption: false };
    }
    if (lastRound.isStalemate) {
      // Stalemate in single round: no winner
      return { matchOver: true, winnerIds: [], isTie: false, needsTiebreakerOption: false };
    }
    return {
      matchOver: true,
      winnerIds: lastRound.winnerId ? [lastRound.winnerId] : [],
      isTie: false,
      needsTiebreakerOption: false,
    };
  }

  if (format === 'official_500' || format === 'custom_target') {
    const threshold = format === 'official_500' ? 500 : targetScore;
    const someoneReached = state.players.some((p) => p.score >= threshold);
    if (!someoneReached) {
      return { matchOver: false, winnerIds: [], isTie: false, needsTiebreakerOption: false };
    }

    if (scoringMethod === 'winner_awarded') {
      const maxScore = Math.max(...state.players.map((p) => p.score));
      const winners = state.players.filter((p) => p.score === maxScore).map((p) => p.id);
      return {
        matchOver: true,
        winnerIds: winners,
        isTie: winners.length > 1,
        needsTiebreakerOption: false,
      };
    } else {
      // Alternative lowest score wins when any player reaches threshold
      const minScore = Math.min(...state.players.map((p) => p.score));
      const winners = state.players.filter((p) => p.score === minScore).map((p) => p.id);
      return {
        matchOver: true,
        winnerIds: winners,
        isTie: winners.length > 1,
        needsTiebreakerOption: false,
      };
    }
  }

  // fixed_rounds
  if (state.roundNumber < totalRounds && !state.isTiebreakerRound) {
    return { matchOver: false, winnerIds: [], isTie: false, needsTiebreakerOption: false };
  }

  if (state.isTiebreakerRound) {
    const last = state.roundHistory[state.roundHistory.length - 1];
    if (last?.winnerId) {
      return {
        matchOver: true,
        winnerIds: [last.winnerId],
        isTie: false,
        needsTiebreakerOption: false,
      };
    }
  }

  if (scoringMethod === 'winner_awarded') {
    const maxScore = Math.max(...state.players.map((p) => p.score));
    let top = state.players.filter((p) => p.score === maxScore);
    if (top.length > 1) {
      const maxRounds = Math.max(...top.map((p) => p.roundsWon));
      top = top.filter((p) => p.roundsWon === maxRounds);
    }
    const isTie = top.length > 1;
    return {
      matchOver: true,
      winnerIds: top.map((p) => p.id),
      isTie,
      needsTiebreakerOption: isTie && enableTiebreakerRound,
    };
  } else {
    const minScore = Math.min(...state.players.map((p) => p.score));
    let top = state.players.filter((p) => p.score === minScore);
    if (top.length > 1) {
      const maxRounds = Math.max(...top.map((p) => p.roundsWon));
      top = top.filter((p) => p.roundsWon === maxRounds);
    }
    const isTie = top.length > 1;
    return {
      matchOver: true,
      winnerIds: top.map((p) => p.id),
      isTie,
      needsTiebreakerOption: isTie && enableTiebreakerRound,
    };
  }
}
