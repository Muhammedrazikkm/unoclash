import { cryptoRandomInt, shuffleDeck } from '../deck';
import { getNextPlayerIndex, needsPassAndPlayHandover } from '../rules';
import {
  calculateRoundScore,
  determineMatchWinner,
  updateMatchScore,
} from '../scoring';
import type {
  Card,
  CardColor,
  DealerSelectionDraw,
  GameState,
  PlayerState,
  RngFn,
} from '../types';
import {
  appendLog,
  createTurnTimer,
  enterPlayerTurn,
  formatCardLabel,
  incrementPlayerStat,
} from './helpers';

export function selectDealer(
  players: readonly PlayerState[],
  deck: readonly Card[],
  rng: RngFn = cryptoRandomInt
): { dealerIndex: number; draws: DealerSelectionDraw[] } {
  let pool = shuffleDeck(deck, rng);
  let candidates = players.map((_, idx) => idx);
  const allDraws: DealerSelectionDraw[] = [];

  while (candidates.length > 1) {
    const roundDraws: Array<{ playerIndex: number; rank: number }> = [];
    for (const idx of candidates) {
      if (pool.length === 0) {
        pool = shuffleDeck(deck, rng);
      }
      const card = pool.shift()!;
      const rank = card.type === 'number' ? (card.value ?? 0) : 0;
      allDraws.push({
        playerId: players[idx].id,
        card,
        rank,
      });
      roundDraws.push({ playerIndex: idx, rank });
    }

    const maxRank = Math.max(...roundDraws.map((d) => d.rank));
    const tied = roundDraws.filter((d) => d.rank === maxRank).map((d) => d.playerIndex);
    if (tied.length === 1) {
      return { dealerIndex: tied[0], draws: allDraws };
    }
    candidates = tied;
  }

  return { dealerIndex: candidates[0] ?? 0, draws: allDraws };
}

export function dealCards(
  players: readonly PlayerState[],
  shuffledDeck: readonly Card[],
  handSize: number
): {
  hands: Record<string, Card[]>;
  remainingDeck: Card[];
} {
  const pool = [...shuffledDeck];
  const hands: Record<string, Card[]> = {};
  for (const p of players) {
    hands[p.id] = [];
  }

  for (let i = 0; i < handSize; i++) {
    for (const p of players) {
      const card = pool.shift();
      if (card) {
        hands[p.id].push(card);
      }
    }
  }

  return { hands, remainingDeck: pool };
}

export function selectOpeningCard(
  drawPile: readonly Card[],
  rng: RngFn = cryptoRandomInt
): {
  openingCard: Card;
  drawPile: Card[];
  discardPile: Card[];
} {
  let pool = [...drawPile];
  // Per official rules: if Wild Draw Four is turned up, return it to draw pile, shuffle, and draw another
  let safety = 0;
  while (pool.length > 0 && safety < 20) {
    const candidate = pool.shift()!;
    if (candidate.type !== 'wild_draw_four') {
      return {
        openingCard: candidate,
        drawPile: pool,
        discardPile: [candidate],
      };
    }
    pool.push(candidate);
    pool = shuffleDeck(pool, rng);
    safety++;
  }

  const fallback = pool.shift()!;
  return {
    openingCard: fallback,
    drawPile: pool,
    discardPile: [fallback],
  };
}

export function resolveOpeningCard(
  state: GameState,
  openingCard: Card,
  nowMs: number
): GameState {
  const n = state.players.length;
  const leftOfDealer = getNextPlayerIndex(n, state.dealerIndex, 1, 1);
  let nextState: GameState = {
    ...state,
    logs: appendLog(
      state,
      {
        type: 'system',
        messageKey: 'log.opening_card',
        params: { card: formatCardLabel(openingCard) },
        fallbackText: `Opening card is ${formatCardLabel(openingCard)}.`,
      },
      nowMs
    ),
  };

  if (openingCard.type === 'number') {
    nextState = {
      ...nextState,
      activeColor: openingCard.color ?? 'red',
      direction: 1,
    };
    return enterPlayerTurn(nextState, leftOfDealer, nowMs);
  }

  if (openingCard.type === 'skip') {
    const skippedPlayer = state.players[leftOfDealer];
    const startIdx = getNextPlayerIndex(n, state.dealerIndex, 1, 2);
    nextState = {
      ...nextState,
      activeColor: openingCard.color ?? 'red',
      direction: 1,
      lastActionNotice: {
        id: `notice-${nowMs}-skip`,
        kind: 'skip',
        targetId: skippedPlayer.id,
      },
      logs: appendLog(
        nextState,
        {
          type: 'skip',
          targetId: skippedPlayer.id,
          messageKey: 'log.opening_skip',
          params: { player: skippedPlayer.name },
          fallbackText: `${skippedPlayer.name} is skipped by opening Skip card.`,
        },
        nowMs
      ),
    };
    return enterPlayerTurn(nextState, startIdx, nowMs);
  }

  if (openingCard.type === 'reverse') {
    const dealer = state.players[state.dealerIndex];
    nextState = {
      ...nextState,
      activeColor: openingCard.color ?? 'red',
      direction: -1,
      lastActionNotice: {
        id: `notice-${nowMs}-reverse`,
        kind: 'reverse',
      },
      logs: appendLog(
        nextState,
        {
          type: 'reverse',
          actorId: dealer.id,
          messageKey: 'log.opening_reverse',
          params: { player: dealer.name },
          fallbackText: `Opening Reverse! Direction is counterclockwise and ${dealer.name} starts.`,
        },
        nowMs
      ),
    };
    return enterPlayerTurn(nextState, state.dealerIndex, nowMs);
  }

  if (openingCard.type === 'draw_two') {
    const victim = state.players[leftOfDealer];
    const drawn = nextState.drawPile.slice(0, 2);
    const remainingDraw = nextState.drawPile.slice(drawn.length);
    const updatedHands = {
      ...nextState.hands,
      [victim.id]: [...(nextState.hands[victim.id] ?? []), ...drawn],
    };
    const updatedPlayers = incrementPlayerStat(nextState.players, victim.id, {
      cardsDrawn: drawn.length,
    });
    const startIdx = getNextPlayerIndex(n, state.dealerIndex, 1, 2);
    nextState = {
      ...nextState,
      activeColor: openingCard.color ?? 'red',
      direction: 1,
      drawPile: remainingDraw,
      hands: updatedHands,
      players: updatedPlayers,
      lastActionNotice: {
        id: `notice-${nowMs}-d2`,
        kind: 'draw_two',
        targetId: victim.id,
        count: drawn.length,
      },
      logs: appendLog(
        nextState,
        {
          type: 'penalty',
          targetId: victim.id,
          messageKey: 'log.opening_draw_two',
          params: { player: victim.name, count: drawn.length },
          fallbackText: `${victim.name} draws ${drawn.length} cards from opening Draw Two and is skipped.`,
        },
        nowMs
      ),
    };
    return enterPlayerTurn(nextState, startIdx, nowMs);
  }

  // Opening Wild card: left of dealer selects starting color and plays first
  const chooser = state.players[leftOfDealer];
  const defaultColor: CardColor = 'red';
  nextState = {
    ...nextState,
    activeColor: defaultColor,
    direction: 1,
    currentPlayerIndex: leftOfDealer,
    pendingColorSelection: {
      playerId: chooser.id,
      cardId: openingCard.id,
      reason: 'opening_wild',
      advanceAfterSelection: false,
      pendingStepsAfter: 0,
      nextIsPenalty: false,
    },
    timer: createTurnTimer(nextState, nowMs),
  };

  if (!chooser.isAI && needsPassAndPlayHandover(nextState)) {
    return {
      ...nextState,
      phase: 'PLAYER_HANDOVER',
      handoverTargetPlayerId: chooser.id,
      timer: { ...nextState.timer, paused: true, lastTickAt: null },
    };
  }

  return {
    ...nextState,
    phase: 'WAITING_FOR_COLOR_SELECTION',
    handoverTargetPlayerId: null,
  };
}

export function finalizeRoundOutcome(
  state: GameState,
  winnerId: string | null,
  nowMs: number
): GameState {
  const summary = calculateRoundScore(state, winnerId, nowMs);
  const scoredState = updateMatchScore(state, summary);
  const matchEval = determineMatchWinner(scoredState);

  const winnerPlayer = winnerId
    ? scoredState.players.find((p) => p.id === winnerId)
    : null;

  let nextLogs = appendLog(
    scoredState,
    winnerPlayer
      ? {
          type: 'round_end',
          actorId: winnerPlayer.id,
          messageKey: 'log.round_won',
          params: {
            player: winnerPlayer.name,
            round: scoredState.roundNumber,
          },
          fallbackText: `${winnerPlayer.name} won Round ${scoredState.roundNumber}!`,
        }
      : {
          type: 'round_end',
          messageKey: 'log.round_stalemate',
          params: { round: scoredState.roundNumber },
          fallbackText: `Round ${scoredState.roundNumber} ended in a stalemate.`,
        },
    nowMs
  );

  if (matchEval.matchOver && !matchEval.needsTiebreakerOption) {
    const names = scoredState.players
      .filter((p) => matchEval.winnerIds.includes(p.id))
      .map((p) => p.name)
      .join(', ');
    nextLogs = appendLog(
      { ...scoredState, logs: nextLogs },
      {
        type: 'match_end',
        messageKey: 'log.match_won',
        params: { winners: names || 'None' },
        fallbackText: names ? `Match complete! Winner: ${names}.` : 'Match ended in a stalemate.',
      },
      nowMs
    );
  }

  return {
    ...scoredState,
    stateVersion: scoredState.stateVersion + 1,
    phase: 'ROUND_RESULTS',
    winnerIds: matchEval.matchOver && !matchEval.needsTiebreakerOption ? matchEval.winnerIds : [],
    stalemateCount: summary.isStalemate ? scoredState.stalemateCount + 1 : 0,
    pendingPenalty: null,
    pendingChallenge: null,
    pendingColorSelection: null,
    pendingSwapSelection: null,
    unoReaction: null,
    jumpInWindow: null,
    newlyDrawnCardId: null,
    handoverTargetPlayerId: null,
    logs: nextLogs,
  };
}
