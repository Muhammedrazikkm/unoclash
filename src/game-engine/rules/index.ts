import { canStackCard } from '../house-rules';
import type {
  Card,
  CardColor,
  GameState,
  PlayDirection,
} from '../types';

export function getNextPlayerIndex(
  playerCount: number,
  fromIndex: number,
  direction: PlayDirection,
  steps = 1
): number {
  if (playerCount <= 0) return 0;
  const raw = (fromIndex + direction * steps) % playerCount;
  return (raw + playerCount) % playerCount;
}

export function getNextPlayer(state: GameState, fromIndex?: number, steps = 1) {
  const start = fromIndex ?? state.currentPlayerIndex;
  const idx = getNextPlayerIndex(state.players.length, start, state.direction, steps);
  return state.players[idx];
}

export function reverseDirection(direction: PlayDirection): PlayDirection {
  return direction === 1 ? -1 : 1;
}

export function skipPlayer(state: GameState, steps = 1): number {
  return getNextPlayerIndex(
    state.players.length,
    state.currentPlayerIndex,
    state.direction,
    steps + 1
  );
}

/**
 * Classic UNO Wild Draw Four legality:
 * Legal ONLY when the player has NO card matching the current activeColor.
 * Matching number/action in another color or holding Wild cards does NOT make WD4 illegal.
 */
export function isWildDrawFourLegal(hand: readonly Card[], activeColor: CardColor): boolean {
  return !hand.some((card) => card.color === activeColor);
}

export function matchesTopCard(
  card: Card,
  topDiscard: Card | null,
  activeColor: CardColor
): boolean {
  if (card.type === 'wild' || card.type === 'wild_draw_four') {
    return true;
  }

  if (card.color === activeColor) {
    return true;
  }

  if (!topDiscard) {
    return false;
  }

  if (card.type === 'number' && topDiscard.type === 'number') {
    return card.value !== null && card.value === topDiscard.value;
  }

  if (
    card.type !== 'number' &&
    topDiscard.type !== 'number' &&
    topDiscard.type !== 'wild' &&
    topDiscard.type !== 'wild_draw_four'
  ) {
    return card.type === topDiscard.type;
  }

  return false;
}

export function isExactJumpInMatch(card: Card, topDiscard: Card | null): boolean {
  if (!topDiscard) return false;
  // Colorless Wild cards cannot be Jump-In played in classic/standard Jump-In policy
  if (card.color === null || topDiscard.color === null) return false;
  return (
    card.color === topDiscard.color &&
    card.type === topDiscard.type &&
    card.value === topDiscard.value
  );
}

export function canPlayCard(
  state: GameState,
  playerId: string,
  card: Card
): boolean {
  const hand = state.hands[playerId];
  if (!hand || !hand.some((c) => c.id === card.id)) {
    return false;
  }

  const topDiscard = state.discardPile[state.discardPile.length - 1] ?? null;
  const rules = state.settings.houseRules;

  if (state.phase === 'WAITING_FOR_STACK_RESPONSE') {
    if (!state.pendingPenalty || state.pendingPenalty.targetPlayerId !== playerId) {
      return false;
    }
    return canStackCard(card, state.pendingPenalty, rules);
  }

  if (state.phase === 'JUMP_IN_REACTION_WINDOW') {
    if (!rules.enabled || !rules.jumpIn || !state.jumpInWindow) return false;
    if (!state.jumpInWindow.eligiblePlayerIds.includes(playerId)) return false;
    return isExactJumpInMatch(card, state.jumpInWindow.topCard);
  }

  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return false;
  }

  if (state.phase === 'WAITING_FOR_DRAWN_CARD_DECISION') {
    if (card.id !== state.newlyDrawnCardId) {
      return false;
    }
    if (
      rules.enabled &&
      rules.noBluffing &&
      card.type === 'wild_draw_four' &&
      !isWildDrawFourLegal(hand, state.activeColor)
    ) {
      return false;
    }
    return matchesTopCard(card, topDiscard, state.activeColor);
  }

  if (state.phase !== 'WAITING_FOR_TURN' && state.phase !== 'AI_THINKING') {
    return false;
  }

  if (
    rules.enabled &&
    rules.noBluffing &&
    card.type === 'wild_draw_four' &&
    !isWildDrawFourLegal(hand, state.activeColor)
  ) {
    return false;
  }

  return matchesTopCard(card, topDiscard, state.activeColor);
}

export function getPlayableCards(state: GameState, playerId: string): Card[] {
  const hand = state.hands[playerId] ?? [];
  return hand.filter((card) => canPlayCard(state, playerId, card));
}

export function canPlayMultipleCards(
  state: GameState,
  playerId: string,
  cardIds: readonly string[]
): boolean {
  const rules = state.settings.houseRules;
  if (!rules.enabled || !rules.multipleCardPlay) return false;
  if (state.phase !== 'WAITING_FOR_TURN' && state.phase !== 'AI_THINKING') return false;

  const currentPlayer = state.players[state.currentPlayerIndex];
  if (!currentPlayer || currentPlayer.id !== playerId) return false;

  if (cardIds.length < 2) return false;
  const uniqueIds = new Set(cardIds);
  if (uniqueIds.size !== cardIds.length) return false;

  const hand = state.hands[playerId] ?? [];
  const selectedCards: Card[] = [];
  for (const id of cardIds) {
    const found = hand.find((c) => c.id === id);
    if (!found) return false;
    selectedCards.push(found);
  }

  const first = selectedCards[0];
  // Restricted to identical color + number cards per specification
  if (first.type !== 'number' || first.color === null || first.value === null) {
    return false;
  }

  const allIdentical = selectedCards.every(
    (c) => c.type === 'number' && c.color === first.color && c.value === first.value
  );
  if (!allIdentical) return false;

  return canPlayCard(state, playerId, first);
}

export function getHumanPlayers(state: GameState) {
  return state.players.filter((p) => !p.isAI);
}

export function needsPassAndPlayHandover(state: GameState): boolean {
  if (state.settings.mode === 'online') return false;
  return getHumanPlayers(state).length > 1;
}
