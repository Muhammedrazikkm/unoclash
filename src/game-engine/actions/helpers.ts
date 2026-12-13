import { cryptoRandomInt, shuffleDeck } from '../deck';
import { getNextPlayerIndex, needsPassAndPlayHandover } from '../rules';
import type {
  Card,
  GameLogEntry,
  GamePhase,
  GameState,
  NowFn,
  PlayerState,
  PlayerStatsSnapshot,
  RngFn,
  TimerState,
} from '../types';

export const MAX_GAME_LOGS = 150;

export function emptyStatsSnapshot(): PlayerStatsSnapshot {
  return {
    cardsPlayed: 0,
    cardsDrawn: 0,
    actionCardsPlayed: 0,
    reverseCardsPlayed: 0,
    wildCardsPlayed: 0,
    unoDeclarations: 0,
    unoPenalties: 0,
    successfulChallenges: 0,
    failedChallenges: 0,
    missedUnoCaught: 0,
  };
}

export function createTurnTimer(state: GameState, nowMs: number): TimerState {
  const sec = state.settings.turnTimerSeconds;
  if (!sec || sec <= 0) {
    return {
      enabled: false,
      durationSeconds: 0,
      remainingMs: 0,
      lastTickAt: null,
      paused: false,
    };
  }
  return {
    enabled: true,
    durationSeconds: sec,
    remainingMs: sec * 1000,
    lastTickAt: nowMs,
    paused: false,
  };
}

export function appendLog(
  state: GameState,
  entry: Omit<GameLogEntry, 'id' | 'timestamp' | 'roundNumber'>,
  nowMs: number
): GameLogEntry[] {
  const newEntry: GameLogEntry = {
    ...entry,
    id: `log-${state.stateVersion + 1}-${state.logs.length + 1}-${nowMs}`,
    timestamp: nowMs,
    roundNumber: state.roundNumber,
  };
  const combined = [...state.logs, newEntry];
  if (combined.length > MAX_GAME_LOGS) {
    return combined.slice(combined.length - MAX_GAME_LOGS);
  }
  return combined;
}

export function updatePlayer(
  players: readonly PlayerState[],
  playerId: string,
  updater: (p: PlayerState) => PlayerState
): PlayerState[] {
  return players.map((p) => (p.id === playerId ? updater(p) : p));
}

export function incrementPlayerStat(
  players: readonly PlayerState[],
  playerId: string,
  deltas: Partial<PlayerStatsSnapshot>
): PlayerState[] {
  return updatePlayer(players, playerId, (p) => {
    const nextRound = { ...p.roundStats };
    const nextMatch = { ...p.matchStats };
    for (const key of Object.keys(deltas) as Array<keyof PlayerStatsSnapshot>) {
      const val = deltas[key] ?? 0;
      nextRound[key] += val;
      nextMatch[key] += val;
    }
    return {
      ...p,
      roundStats: nextRound,
      matchStats: nextMatch,
    };
  });
}

export function syncPlayerUnoFlags(
  players: readonly PlayerState[],
  hands: Record<string, Card[]>
): PlayerState[] {
  return players.map((p) => {
    const count = hands[p.id]?.length ?? 0;
    if (count > 1) {
      return {
        ...p,
        unoDeclared: false,
        unoVulnerable: false,
      };
    }
    if (count === 0) {
      return {
        ...p,
        unoVulnerable: false,
        unoPreDeclared: false,
      };
    }
    // count === 1: preserve existing unoDeclared / unoVulnerable
    return p;
  });
}

export function closeAnyOpenUnoVulnerability(players: readonly PlayerState[]): PlayerState[] {
  return players.map((p) =>
    p.unoVulnerable ? { ...p, unoVulnerable: false } : p
  );
}

export function reshuffleDiscardPile(
  state: GameState,
  rng: RngFn = cryptoRandomInt
): { drawPile: Card[]; discardPile: Card[]; reshuffled: boolean } {
  if (state.discardPile.length <= 1) {
    return {
      drawPile: state.drawPile,
      discardPile: state.discardPile,
      reshuffled: false,
    };
  }
  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const recyclable = state.discardPile.slice(0, state.discardPile.length - 1);
  const newDrawPile = shuffleDeck([...state.drawPile, ...recyclable], rng);
  return {
    drawPile: newDrawPile,
    discardPile: [topDiscard],
    reshuffled: true,
  };
}

export function drawNCardsFromPile(
  state: GameState,
  count: number,
  rng: RngFn = cryptoRandomInt
): {
  drawn: Card[];
  drawPile: Card[];
  discardPile: Card[];
  reshuffled: boolean;
} {
  let drawPile = [...state.drawPile];
  let discardPile = [...state.discardPile];
  const drawn: Card[] = [];
  let reshuffled = false;

  for (let i = 0; i < count; i++) {
    if (drawPile.length === 0) {
      if (discardPile.length > 1) {
        const top = discardPile[discardPile.length - 1];
        const recyclable = discardPile.slice(0, discardPile.length - 1);
        drawPile = shuffleDeck(recyclable, rng);
        discardPile = [top];
        reshuffled = true;
      } else {
        break; // No cards left anywhere
      }
    }
    const card = drawPile.shift();
    if (card) {
      drawn.push(card);
    }
  }

  return { drawn, drawPile, discardPile, reshuffled };
}

export function getPhaseForPlayer(
  state: GameState,
  targetPlayerIndex: number,
  preferredHumanPhase: GamePhase = 'WAITING_FOR_TURN'
): { phase: GamePhase; handoverTargetPlayerId: string | null } {
  const player = state.players[targetPlayerIndex];
  if (!player) {
    return { phase: preferredHumanPhase, handoverTargetPlayerId: null };
  }
  if (player.isAI) {
    if (preferredHumanPhase === 'WAITING_FOR_TURN') {
      return { phase: 'AI_THINKING', handoverTargetPlayerId: null };
    }
    return { phase: preferredHumanPhase, handoverTargetPlayerId: null };
  }

  if (needsPassAndPlayHandover(state)) {
    return { phase: 'PLAYER_HANDOVER', handoverTargetPlayerId: player.id };
  }

  return { phase: preferredHumanPhase, handoverTargetPlayerId: null };
}

export function enterPlayerTurn(
  state: GameState,
  nextPlayerIndex: number,
  nowMs: number,
  preferredHumanPhase: GamePhase = 'WAITING_FOR_TURN'
): GameState {
  const nextPlayer = state.players[nextPlayerIndex];
  const { phase, handoverTargetPlayerId } = getPhaseForPlayer(
    state,
    nextPlayerIndex,
    preferredHumanPhase
  );

  // When entering a human handover for challenge/stack/color, remember which phase to enter after "I'm Ready"
  const nextState: GameState = {
    ...state,
    currentPlayerIndex: nextPlayerIndex,
    phase,
    handoverTargetPlayerId,
    newlyDrawnCardId:
      preferredHumanPhase === 'WAITING_FOR_DRAWN_CARD_DECISION'
        ? state.newlyDrawnCardId
        : null,
    timer: createTurnTimer(state, nowMs),
  };

  if (nextPlayer && !nextPlayer.isAI && phase === 'PLAYER_HANDOVER') {
    nextState.timer = {
      ...nextState.timer,
      paused: true,
      lastTickAt: null,
    };
  }

  return nextState;
}

export function formatCardLabel(card: Card): string {
  const colorMap: Record<string, string> = {
    red: 'Red',
    blue: 'Blue',
    green: 'Green',
    yellow: 'Yellow',
  };
  const prefix = card.color ? `${colorMap[card.color]} ` : '';
  switch (card.type) {
    case 'number':
      return `${prefix}${card.value ?? 0}`;
    case 'skip':
      return `${prefix}Skip`;
    case 'reverse':
      return `${prefix}Reverse`;
    case 'draw_two':
      return `${prefix}Draw Two`;
    case 'wild':
      return 'Wild';
    case 'wild_draw_four':
      return 'Wild Draw Four';
  }
}

export function advanceIndex(state: GameState, steps = 1): number {
  return getNextPlayerIndex(
    state.players.length,
    state.currentPlayerIndex,
    state.direction,
    steps
  );
}

export function nowDefault(nowFn?: NowFn): number {
  return nowFn ? nowFn() : Date.now();
}
