import { createDeck, EXPECTED_DECK_SIZE } from '../deck';
import { canPlayCard, canPlayMultipleCards } from '../rules';
import type {
  ActionValidationResult,
  Card,
  CardColor,
  GameAction,
  GamePhase,
  GameState,
} from '../types';

export const CURRENT_GAME_SCHEMA_VERSION = 1;

const VALID_COLORS = new Set<CardColor>(['red', 'blue', 'green', 'yellow']);

const VALID_PHASES = new Set<GamePhase>([
  'HOME',
  'GAME_SETUP',
  'MATCH_INITIALIZING',
  'ROUND_INITIALIZING',
  'DEALING',
  'PLAYER_HANDOVER',
  'WAITING_FOR_TURN',
  'AI_THINKING',
  'WAITING_FOR_DRAWN_CARD_DECISION',
  'WAITING_FOR_COLOR_SELECTION',
  'WAITING_FOR_SWAP_SELECTION',
  'WAITING_FOR_CHALLENGE',
  'WAITING_FOR_STACK_RESPONSE',
  'UNO_REACTION_WINDOW',
  'JUMP_IN_REACTION_WINDOW',
  'RESOLVING_ACTION',
  'PAUSED',
  'ROUND_ENDING',
  'ROUND_RESULTS',
  'WAITING_FOR_NEXT_ROUND',
  'MATCH_ENDING',
  'MATCH_RESULTS',
  'CANCELLED',
]);

const CANONICAL_CARD_IDS = new Set(createDeck().map((c) => c.id));

export interface InvariantCheckResult {
  valid: boolean;
  errors: string[];
}

export function validateGameInvariants(state: GameState): InvariantCheckResult {
  const errors: string[] = [];

  if (!VALID_PHASES.has(state.phase)) {
    errors.push(`Invalid phase: ${String(state.phase)}`);
  }

  if (state.players.length < 2 || state.players.length > 8) {
    errors.push(`Invalid player count: ${state.players.length}`);
  }

  if (
    state.currentPlayerIndex < 0 ||
    state.currentPlayerIndex >= state.players.length
  ) {
    errors.push(`Invalid currentPlayerIndex: ${state.currentPlayerIndex}`);
  }

  if (!VALID_COLORS.has(state.activeColor)) {
    errors.push(`Invalid activeColor: ${String(state.activeColor)}`);
  }

  if (state.direction !== 1 && state.direction !== -1) {
    errors.push(`Invalid direction: ${String(state.direction)}`);
  }

  const allCards: Card[] = [...state.drawPile, ...state.discardPile];
  const playerIds = new Set(state.players.map((p) => p.id));

  for (const player of state.players) {
    const hand = state.hands[player.id];
    if (!Array.isArray(hand)) {
      errors.push(`Missing hand array for player ${player.id}`);
      continue;
    }
    if (player.score < 0 || !Number.isFinite(player.score)) {
      errors.push(`Invalid score for player ${player.id}: ${player.score}`);
    }
    if (player.roundsWon < 0) {
      errors.push(`Invalid roundsWon for player ${player.id}: ${player.roundsWon}`);
    }
    allCards.push(...hand);
  }

  for (const handOwnerId of Object.keys(state.hands)) {
    if (!playerIds.has(handOwnerId)) {
      errors.push(`Orphan hand found for unknown player ${handOwnerId}`);
    }
  }

  const seenIds = new Set<string>();
  for (const card of allCards) {
    if (!card || typeof card.id !== 'string') {
      errors.push('Invalid card object encountered');
      continue;
    }
    if (seenIds.has(card.id)) {
      errors.push(`Duplicate card ID found: ${card.id}`);
    }
    seenIds.add(card.id);
    if (!state.settings.isTutorial && !CANONICAL_CARD_IDS.has(card.id)) {
      errors.push(`Non-canonical card ID: ${card.id}`);
    }
  }

  if (
    !state.settings.isTutorial &&
    state.phase !== 'MATCH_INITIALIZING' &&
    state.phase !== 'ROUND_INITIALIZING' &&
    allCards.length !== EXPECTED_DECK_SIZE
  ) {
    errors.push(`Expected ${EXPECTED_DECK_SIZE} total cards, found ${allCards.length}`);
  }

  if (state.pendingPenalty && state.pendingPenalty.count <= 0) {
    errors.push(`Pending penalty must be positive, got ${state.pendingPenalty.count}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateAction(state: GameState, action: GameAction): ActionValidationResult {
  if (state.phase === 'PAUSED') {
    if (action.type === 'RESUME' || action.type === 'RESTART_ROUND' || action.type === 'RESTART_MATCH') {
      return { valid: true };
    }
    return { valid: false, reasonCode: 'GAME_PAUSED', reason: 'Game is currently paused.' };
  }

  switch (action.type) {
    case 'PAUSE':
      return state.phase === 'ROUND_RESULTS' || state.phase === 'MATCH_RESULTS'
        ? { valid: false, reasonCode: 'CANNOT_PAUSE', reason: 'Cannot pause on results screen.' }
        : { valid: true };

    case 'RESUME':
      return { valid: false, reasonCode: 'NOT_PAUSED', reason: 'Game is not paused.' };

    case 'RESTART_ROUND':
    case 'RESTART_MATCH':
      return { valid: true };

    case 'COMPLETE_HANDOVER': {
      if (state.phase !== 'PLAYER_HANDOVER') {
        return { valid: false, reasonCode: 'INVALID_PHASE', reason: 'Not in handover phase.' };
      }
      const target = state.handoverTargetPlayerId ?? state.players[state.currentPlayerIndex]?.id;
      if (action.playerId !== target) {
        return { valid: false, reasonCode: 'WRONG_PLAYER', reason: 'Handover is for another player.' };
      }
      return { valid: true };
    }

    case 'PLAY_CARD': {
      const hand = state.hands[action.playerId] ?? [];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card) {
        return { valid: false, reasonCode: 'CARD_NOT_IN_HAND', reason: 'Card not found in hand.' };
      }
      if (!canPlayCard(state, action.playerId, card)) {
        return {
          valid: false,
          reasonCode: 'CARD_NOT_PLAYABLE',
          reason: 'Card does not match the active color, number, or symbol.',
        };
      }
      if (
        action.declaredColor &&
        !VALID_COLORS.has(action.declaredColor)
      ) {
        return { valid: false, reasonCode: 'INVALID_COLOR', reason: 'Invalid wild color.' };
      }
      return { valid: true };
    }

    case 'PLAY_MULTIPLE_CARDS': {
      if (!canPlayMultipleCards(state, action.playerId, action.cardIds)) {
        return {
          valid: false,
          reasonCode: 'INVALID_MULTI_PLAY',
          reason: 'Selected cards must be identical numbers and legally playable.',
        };
      }
      return { valid: true };
    }

    case 'DRAW_CARD': {
      const current = state.players[state.currentPlayerIndex];
      if (!current || current.id !== action.playerId) {
        return { valid: false, reasonCode: 'NOT_YOUR_TURN', reason: 'It is not your turn.' };
      }
      if (state.phase !== 'WAITING_FOR_TURN' && state.phase !== 'AI_THINKING') {
        return { valid: false, reasonCode: 'CANNOT_DRAW_NOW', reason: 'Cannot draw in current phase.' };
      }
      return { valid: true };
    }

    case 'KEEP_DRAWN_CARD':
    case 'PASS_TURN': {
      const current = state.players[state.currentPlayerIndex];
      if (!current || current.id !== action.playerId) {
        return { valid: false, reasonCode: 'NOT_YOUR_TURN', reason: 'It is not your turn.' };
      }
      if (state.phase !== 'WAITING_FOR_DRAWN_CARD_DECISION') {
        return {
          valid: false,
          reasonCode: 'CANNOT_PASS_WITHOUT_DRAW',
          reason: 'You must draw a card before passing.',
        };
      }
      if (state.settings.houseRules.enabled && state.settings.houseRules.forcePlayDrawn) {
        return {
          valid: false,
          reasonCode: 'FORCE_PLAY_ENABLED',
          reason: 'Force Play is enabled: you must play the drawn playable card.',
        };
      }
      return { valid: true };
    }

    case 'SELECT_WILD_COLOR': {
      if (state.phase !== 'WAITING_FOR_COLOR_SELECTION' || !state.pendingColorSelection) {
        return { valid: false, reasonCode: 'NO_COLOR_SELECTION', reason: 'No wild color selection pending.' };
      }
      if (state.pendingColorSelection.playerId !== action.playerId) {
        return { valid: false, reasonCode: 'WRONG_PLAYER', reason: 'Another player must select the color.' };
      }
      if (!VALID_COLORS.has(action.color)) {
        return { valid: false, reasonCode: 'INVALID_COLOR', reason: 'Invalid color choice.' };
      }
      return { valid: true };
    }

    case 'SELECT_SWAP_TARGET': {
      if (state.phase !== 'WAITING_FOR_SWAP_SELECTION' || !state.pendingSwapSelection) {
        return { valid: false, reasonCode: 'NO_SWAP_PENDING', reason: 'No hand swap pending.' };
      }
      if (state.pendingSwapSelection.playerId !== action.playerId) {
        return { valid: false, reasonCode: 'WRONG_PLAYER', reason: 'Not your swap selection.' };
      }
      if (action.targetPlayerId === action.playerId) {
        return { valid: false, reasonCode: 'INVALID_SWAP_TARGET', reason: 'Cannot swap with yourself.' };
      }
      if (!state.players.some((p) => p.id === action.targetPlayerId)) {
        return { valid: false, reasonCode: 'INVALID_SWAP_TARGET', reason: 'Target player does not exist.' };
      }
      return { valid: true };
    }

    case 'RESPOND_CHALLENGE': {
      if (state.phase !== 'WAITING_FOR_CHALLENGE' || !state.pendingChallenge) {
        return { valid: false, reasonCode: 'NO_CHALLENGE_PENDING', reason: 'No Wild Draw Four challenge pending.' };
      }
      if (state.pendingChallenge.victimId !== action.playerId) {
        return { valid: false, reasonCode: 'NOT_CHALLENGER', reason: 'Only the affected player can challenge.' };
      }
      return { valid: true };
    }

    case 'ACCEPT_STACK_PENALTY': {
      if (state.phase !== 'WAITING_FOR_STACK_RESPONSE' || !state.pendingPenalty) {
        return { valid: false, reasonCode: 'NO_STACK_PENDING', reason: 'No pending draw stack.' };
      }
      if (state.pendingPenalty.targetPlayerId !== action.playerId) {
        return { valid: false, reasonCode: 'WRONG_PLAYER', reason: 'Penalty targets another player.' };
      }
      return { valid: true };
    }

    case 'DECLARE_UNO': {
      const player = state.players.find((p) => p.id === action.playerId);
      const hand = state.hands[action.playerId];
      if (!player || !hand) {
        return { valid: false, reasonCode: 'UNKNOWN_PLAYER', reason: 'Player not found.' };
      }
      const isCurrent = state.players[state.currentPlayerIndex]?.id === action.playerId;
      // Allow pre-declaring when at 2 cards on own turn (with at least 1 playable card) or declaring when at 1 card and vulnerable
      const canPreDeclare =
        isCurrent &&
        hand.length === 2 &&
        (state.phase === 'WAITING_FOR_TURN' ||
          state.phase === 'AI_THINKING' ||
          state.phase === 'WAITING_FOR_DRAWN_CARD_DECISION');
      const canPostDeclare = hand.length === 1 && !player.unoDeclared;

      if (!canPreDeclare && !canPostDeclare) {
        return {
          valid: false,
          reasonCode: 'INVALID_UNO_DECLARATION',
          reason: 'UNO can only be declared with 1 card remaining or right before playing your second-to-last card.',
        };
      }
      return { valid: true };
    }

    case 'CATCH_UNO': {
      if (action.catcherId === action.targetId) {
        return { valid: false, reasonCode: 'SELF_CATCH', reason: 'You cannot catch yourself.' };
      }
      const target = state.players.find((p) => p.id === action.targetId);
      const targetHand = state.hands[action.targetId] ?? [];
      if (!target || targetHand.length !== 1 || !target.unoVulnerable || target.unoDeclared) {
        return {
          valid: false,
          reasonCode: 'NOT_CATCHABLE',
          reason: 'Player is not vulnerable to an UNO catch.',
        };
      }
      if (!state.players.some((p) => p.id === action.catcherId)) {
        return { valid: false, reasonCode: 'UNKNOWN_CATCHER', reason: 'Catching player not found.' };
      }
      return { valid: true };
    }

    case 'CLOSE_UNO_WINDOW':
      return state.phase === 'UNO_REACTION_WINDOW'
        ? { valid: true }
        : { valid: false, reasonCode: 'NO_UNO_WINDOW', reason: 'No UNO reaction window active.' };

    case 'JUMP_IN': {
      if (!state.settings.houseRules.enabled || !state.settings.houseRules.jumpIn) {
        return { valid: false, reasonCode: 'JUMP_IN_DISABLED', reason: 'Jump-In rule is disabled.' };
      }
      if (state.phase !== 'JUMP_IN_REACTION_WINDOW' || !state.jumpInWindow) {
        return { valid: false, reasonCode: 'NO_JUMP_IN_WINDOW', reason: 'Jump-In is not open right now.' };
      }
      const hand = state.hands[action.playerId] ?? [];
      const card = hand.find((c) => c.id === action.cardId);
      if (!card || !canPlayCard(state, action.playerId, card)) {
        return { valid: false, reasonCode: 'INVALID_JUMP_IN', reason: 'Card does not exactly match top discard.' };
      }
      return { valid: true };
    }

    case 'CLOSE_JUMP_IN_WINDOW':
      return state.phase === 'JUMP_IN_REACTION_WINDOW'
        ? { valid: true }
        : { valid: false, reasonCode: 'NO_JUMP_IN_WINDOW', reason: 'No Jump-In window active.' };

    case 'START_NEXT_ROUND':
      return state.phase === 'ROUND_RESULTS' || state.phase === 'WAITING_FOR_NEXT_ROUND'
        ? { valid: true }
        : { valid: false, reasonCode: 'INVALID_PHASE', reason: 'Round has not finished.' };

    case 'START_TIEBREAKER':
      return state.phase === 'ROUND_RESULTS' || state.phase === 'MATCH_RESULTS'
        ? { valid: true }
        : { valid: false, reasonCode: 'INVALID_PHASE', reason: 'Cannot start tiebreaker now.' };

    case 'END_MATCH_STALEMATE':
      return state.phase === 'ROUND_RESULTS'
        ? { valid: true }
        : { valid: false, reasonCode: 'INVALID_PHASE', reason: 'Can only end stalemate from round results.' };

    case 'TURN_TIMEOUT':
    case 'MATCH_TIMEOUT':
      return { valid: true };
  }
}

export function serializeGame(state: GameState): string {
  return JSON.stringify(state);
}

export function validateSavedGame(candidate: unknown): ActionValidationResult {
  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, reasonCode: 'INVALID_JSON', reason: 'Saved game is not a valid object.' };
  }

  const state = candidate as GameState;
  if (state.schemaVersion !== CURRENT_GAME_SCHEMA_VERSION) {
    return {
      valid: false,
      reasonCode: 'UNSUPPORTED_VERSION',
      reason: `Incompatible saved game version: ${String(state.schemaVersion)}.`,
    };
  }

  if (!state.matchId || typeof state.matchId !== 'string') {
    return { valid: false, reasonCode: 'MISSING_MATCH_ID', reason: 'Saved game lacks a matchId.' };
  }

  const invariantCheck = validateGameInvariants(state);
  if (!invariantCheck.valid) {
    return {
      valid: false,
      reasonCode: 'INVARIANT_VIOLATION',
      reason: invariantCheck.errors.join('; '),
    };
  }

  return { valid: true };
}

export function deserializeGame(json: string): { state?: GameState; error?: string } {
  try {
    const parsed = JSON.parse(json) as unknown;
    const validation = validateSavedGame(parsed);
    if (!validation.valid) {
      return { error: validation.reason ?? 'Invalid saved game.' };
    }
    return { state: parsed as GameState };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to parse saved game JSON.' };
  }
}
