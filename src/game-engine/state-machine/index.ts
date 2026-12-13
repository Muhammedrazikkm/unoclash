import {
  createDeck,
  createSeededRng,
  cryptoRandomInt,
  shuffleDeck,
} from '../deck';
import { normalizeClassicHouseRules } from '../house-rules';
import { getPlayableCards, needsPassAndPlayHandover } from '../rules';
import {
  CURRENT_GAME_SCHEMA_VERSION,
  validateAction,
} from '../validation';
import {
  catchMissedUno,
  closeJumpInWindow,
  closeUnoCatchWindow,
  declareUno,
  drawCard,
  handleMatchTimeout,
  handleTurnTimeout,
  passTurn,
  playCard,
  playMultipleCards,
  resolveDrawFourChallenge,
  resolveJumpIn,
  resolvePendingPenalty,
  selectWildColor,
  swapHands,
} from '../actions/combat';
import {
  appendLog,
  createTurnTimer,
  emptyStatsSnapshot,
  nowDefault,
} from '../actions/helpers';
import {
  dealCards,
  resolveOpeningCard,
  selectDealer,
  selectOpeningCard,
} from '../actions/opening';
import type {
  AIObservation,
  Card,
  GameAction,
  GamePhase,
  GameState,
  MatchConfig,
  NowFn,
  PlayerState,
  PlayerView,
  RngFn,
} from '../types';

export function initializeMatch(
  config: MatchConfig,
  rng?: RngFn,
  nowFn?: NowFn
): GameState {
  const effectiveRng =
    rng ?? (config.seed !== undefined ? createSeededRng(config.seed) : cryptoRandomInt);
  const nowMs = nowDefault(nowFn);

  const normalizedHouseRules = normalizeClassicHouseRules(config.settings.houseRules);
  const normalizedSettings = {
    ...config.settings,
    houseRules: normalizedHouseRules,
    totalRounds:
      config.settings.format === 'single_round' ? 1 : config.settings.totalRounds,
    targetScore:
      config.settings.format === 'official_500' ? 500 : config.settings.targetScore,
  };

  const players: PlayerState[] = config.players.map((p, idx) => ({
    id: p.id,
    profileId: p.profileId ?? null,
    name: p.name.trim() || `Player ${idx + 1}`,
    avatarId: p.avatarId,
    customAvatarUrl: p.customAvatarUrl ?? null,
    isAI: p.isAI,
    aiDifficulty: p.aiDifficulty ?? 'medium',
    aiPersonality: p.aiPersonality ?? 'balanced',
    isGuest: p.isGuest ?? !p.profileId,
    seatIndex: idx,
    score: 0,
    roundsWon: 0,
    unoDeclared: false,
    unoVulnerable: false,
    unoPreDeclared: false,
    roundStats: emptyStatsSnapshot(),
    matchStats: emptyStatsSnapshot(),
  }));

  const fullDeck = createDeck();
  const { dealerIndex, draws } = selectDealer(players, fullDeck, effectiveRng);

  const matchId =
    config.matchId ??
    (typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `match-${nowMs}`);

  const initialState: GameState = {
    schemaVersion: CURRENT_GAME_SCHEMA_VERSION,
    matchId,
    stateVersion: 1,
    phase: 'ROUND_INITIALIZING',
    phaseBeforePause: null,
    settings: normalizedSettings,
    players,
    hands: Object.fromEntries(players.map((p) => [p.id, []])),
    drawPile: [],
    discardPile: [],
    activeColor: 'red',
    direction: 1,
    dealerIndex,
    currentPlayerIndex: 0,
    roundNumber: 0,
    roundStartedAt: nowMs,
    matchStartedAt: nowMs,
    roundStartScores: Object.fromEntries(players.map((p) => [p.id, 0])),
    roundStartRoundsWon: Object.fromEntries(players.map((p) => [p.id, 0])),
    dealerDraws: draws,
    pendingPenalty: null,
    pendingChallenge: null,
    pendingColorSelection: null,
    pendingSwapSelection: null,
    unoReaction: null,
    jumpInWindow: null,
    newlyDrawnCardId: null,
    consecutivePassesWithoutProgress: 0,
    handoverTargetPlayerId: null,
    lastChallengeOutcome: null,
    lastActionNotice: null,
    timer: {
      enabled: Boolean(normalizedSettings.turnTimerSeconds),
      durationSeconds: normalizedSettings.turnTimerSeconds ?? 0,
      remainingMs: (normalizedSettings.turnTimerSeconds ?? 0) * 1000,
      lastTickAt: null,
      paused: false,
    },
    matchRemainingMs: normalizedSettings.matchDurationMinutes
      ? normalizedSettings.matchDurationMinutes * 60_000
      : null,
    roundHistory: [],
    winnerIds: [],
    isTiebreakerRound: false,
    stalemateCount: 0,
    logs: [],
    seed: config.seed,
  };

  return initializeRound(initialState, effectiveRng, nowFn, { keepDealer: true });
}

export function initializeRound(
  state: GameState,
  rng?: RngFn,
  nowFn?: NowFn,
  options?: { keepDealer?: boolean; isTiebreaker?: boolean; isRestart?: boolean }
): GameState {
  const effectiveRng = rng ?? cryptoRandomInt;
  const nowMs = nowDefault(nowFn);

  const nextRoundNumber = options?.isRestart ? state.roundNumber : state.roundNumber + 1;
  const nextDealerIndex = options?.keepDealer
    ? state.dealerIndex
    : (state.dealerIndex + 1) % state.players.length;

  const shuffled = shuffleDeck(createDeck(), effectiveRng);
  const handSize = state.settings.houseRules.enabled
    ? state.settings.houseRules.startingHandSize
    : 7;

  const { hands, remainingDeck } = dealCards(state.players, shuffled, handSize);
  const { openingCard, drawPile, discardPile } = selectOpeningCard(remainingDeck, effectiveRng);

  const resetPlayers = state.players.map((p) => ({
    ...p,
    unoDeclared: false,
    unoVulnerable: false,
    unoPreDeclared: false,
    roundStats: emptyStatsSnapshot(),
  }));

  const roundStartScores = Object.fromEntries(resetPlayers.map((p) => [p.id, p.score]));
  const roundStartRoundsWon = Object.fromEntries(resetPlayers.map((p) => [p.id, p.roundsWon]));

  const dealer = resetPlayers[nextDealerIndex];
  let roundState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: 'DEALING',
    phaseBeforePause: null,
    players: resetPlayers,
    hands,
    drawPile,
    discardPile,
    activeColor: openingCard.color ?? 'red',
    direction: 1,
    dealerIndex: nextDealerIndex,
    roundNumber: nextRoundNumber,
    roundStartedAt: nowMs,
    roundStartScores,
    roundStartRoundsWon,
    pendingPenalty: null,
    pendingChallenge: null,
    pendingColorSelection: null,
    pendingSwapSelection: null,
    unoReaction: null,
    jumpInWindow: null,
    newlyDrawnCardId: null,
    consecutivePassesWithoutProgress: 0,
    handoverTargetPlayerId: null,
    lastChallengeOutcome: null,
    lastActionNotice: null,
    isTiebreakerRound: Boolean(options?.isTiebreaker),
    logs: appendLog(
      state,
      {
        type: 'system',
        messageKey: 'log.round_started',
        params: { round: nextRoundNumber, dealer: dealer.name },
        fallbackText: `Round ${nextRoundNumber} started. Dealer: ${dealer.name}.`,
      },
      nowMs
    ),
  };

  roundState = resolveOpeningCard(roundState, openingCard, nowMs);
  return roundState;
}

export function completeHandover(
  state: GameState,
  playerId: string,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'PLAYER_HANDOVER') return state;

  const expectedId =
    state.handoverTargetPlayerId ?? state.players[state.currentPlayerIndex]?.id;
  if (playerId !== expectedId) return state;

  let targetPhase: GamePhase = 'WAITING_FOR_TURN';
  if (state.pendingColorSelection?.playerId === playerId) {
    targetPhase = 'WAITING_FOR_COLOR_SELECTION';
  } else if (state.pendingChallenge?.victimId === playerId) {
    targetPhase = 'WAITING_FOR_CHALLENGE';
  } else if (state.pendingPenalty?.targetPlayerId === playerId) {
    targetPhase = 'WAITING_FOR_STACK_RESPONSE';
  } else if (state.pendingSwapSelection?.playerId === playerId) {
    targetPhase = 'WAITING_FOR_SWAP_SELECTION';
  } else if (state.newlyDrawnCardId) {
    targetPhase = 'WAITING_FOR_DRAWN_CARD_DECISION';
  }

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: targetPhase,
    handoverTargetPlayerId: null,
    timer: createTurnTimer(state, nowMs),
  };
}

export function pauseGame(state: GameState, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase === 'PAUSED' || state.phase === 'ROUND_RESULTS' || state.phase === 'MATCH_RESULTS') {
    return state;
  }

  let remainingMs = state.timer.remainingMs;
  if (state.timer.enabled && !state.timer.paused && state.timer.lastTickAt !== null) {
    remainingMs = Math.max(0, remainingMs - (nowMs - state.timer.lastTickAt));
  }

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phaseBeforePause: state.phase,
    phase: 'PAUSED',
    timer: {
      ...state.timer,
      remainingMs,
      lastTickAt: null,
      paused: true,
    },
  };
}

export function resumeGame(state: GameState, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'PAUSED') return state;

  const restorePhase = state.phaseBeforePause ?? 'WAITING_FOR_TURN';
  const currentPlayer = state.players[state.currentPlayerIndex];

  // In pass-and-play, resuming into an active human turn returns to handover if privacy was exposed?
  // Note: during PAUSED cards are hidden, so if multi-human, ensure safe handover or same player!
  const shouldPauseTimer = restorePhase === 'PLAYER_HANDOVER' || restorePhase === 'UNO_REACTION_WINDOW';

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: restorePhase,
    phaseBeforePause: null,
    handoverTargetPlayerId:
      restorePhase === 'PLAYER_HANDOVER' ? currentPlayer?.id ?? null : state.handoverTargetPlayerId,
    timer: {
      ...state.timer,
      paused: shouldPauseTimer,
      lastTickAt: shouldPauseTimer ? null : nowMs,
    },
  };
}

export function restartRound(
  state: GameState,
  rng?: RngFn,
  nowFn?: NowFn
): GameState {
  // Restore scores and roundsWon to values before this round started
  const restoredPlayers = state.players.map((p) => ({
    ...p,
    score: state.roundStartScores[p.id] ?? p.score,
    roundsWon: state.roundStartRoundsWon[p.id] ?? p.roundsWon,
    unoDeclared: false,
    unoVulnerable: false,
    unoPreDeclared: false,
    roundStats: emptyStatsSnapshot(),
  }));

  // Remove current round summary if round already finished
  const filteredHistory = state.roundHistory.filter(
    (r) => r.roundNumber < state.roundNumber
  );

  const restored: GameState = {
    ...state,
    players: restoredPlayers,
    roundHistory: filteredHistory,
    winnerIds: [],
  };

  return initializeRound(restored, rng, nowFn, { keepDealer: true, isRestart: true });
}

export function restartMatch(
  state: GameState,
  rng?: RngFn,
  nowFn?: NowFn
): GameState {
  const effectiveRng = rng ?? cryptoRandomInt;
  const nowMs = nowDefault(nowFn);

  const resetPlayers = state.players.map((p) => ({
    ...p,
    score: 0,
    roundsWon: 0,
    unoDeclared: false,
    unoVulnerable: false,
    unoPreDeclared: false,
    roundStats: emptyStatsSnapshot(),
    matchStats: emptyStatsSnapshot(),
  }));

  const fullDeck = createDeck();
  const { dealerIndex, draws } = selectDealer(resetPlayers, fullDeck, effectiveRng);

  const baseState: GameState = {
    ...state,
    players: resetPlayers,
    dealerIndex,
    dealerDraws: draws,
    roundNumber: 0,
    roundHistory: [],
    winnerIds: [],
    isTiebreakerRound: false,
    stalemateCount: 0,
    matchRemainingMs: state.settings.matchDurationMinutes
      ? state.settings.matchDurationMinutes * 60_000
      : null,
    matchStartedAt: nowMs,
    logs: [],
  };

  return initializeRound(baseState, effectiveRng, nowFn, { keepDealer: true });
}

export function createAIObservation(
  state: GameState,
  aiPlayerId: string
): AIObservation {
  const myHand = [...(state.hands[aiPlayerId] ?? [])];
  const playableCardIds = getPlayableCards(state, aiPlayerId).map((c) => c.id);
  const topDiscard = state.discardPile[state.discardPile.length - 1] ?? null;

  return {
    aiPlayerId,
    phase: state.phase,
    myHand,
    playableCardIds,
    topDiscard,
    discardHistory: [...state.discardPile],
    drawPileCount: state.drawPile.length,
    activeColor: state.activeColor,
    direction: state.direction,
    currentPlayerId: state.players[state.currentPlayerIndex]?.id ?? '',
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      seatIndex: p.seatIndex,
      cardCount: state.hands[p.id]?.length ?? 0,
      score: p.score,
      unoDeclared: p.unoDeclared,
      unoVulnerable: p.unoVulnerable,
    })),
    pendingPenalty: state.pendingPenalty ? { ...state.pendingPenalty } : null,
    pendingChallenge: state.pendingChallenge
      ? {
          offenderId: state.pendingChallenge.offenderId,
          victimId: state.pendingChallenge.victimId,
          previousActiveColor: state.pendingChallenge.previousActiveColor,
          selectedColor: state.pendingChallenge.selectedColor,
        }
      : null,
    unoReaction: state.unoReaction ? { ...state.unoReaction } : null,
    newlyDrawnCardId: state.newlyDrawnCardId,
    settings: state.settings,
  };
}

export function createPlayerView(
  state: GameState,
  viewerId: string | null
): PlayerView {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const isOnline = state.settings.mode === 'online';
  const isPrivacyLocked =
    !isOnline &&
    (state.phase === 'PLAYER_HANDOVER' ||
      state.phase === 'PAUSED' ||
      state.phase === 'UNO_REACTION_WINDOW' ||
      state.phase === 'JUMP_IN_REACTION_WINDOW');

  const multiHuman = needsPassAndPlayHandover(state);
  let viewerHand: Card[] = [];

  if (!isPrivacyLocked && viewerId) {
    if (isOnline || !multiHuman || currentPlayer?.id === viewerId) {
      viewerHand = [...(state.hands[viewerId] ?? [])];
    }
  }

  const playableCardIds =
    viewerId && viewerHand.length > 0
      ? getPlayableCards(state, viewerId).map((c) => c.id)
      : [];

  const opponentCardCounts: Record<string, number> = {};
  for (const p of state.players) {
    opponentCardCounts[p.id] = state.hands[p.id]?.length ?? 0;
  }

  let safeChallenge: PlayerView['pendingChallenge'] = null;
  if (state.pendingChallenge) {
    const { offenderHandSnapshot: _hidden, ...rest } = state.pendingChallenge;
    safeChallenge = rest;
  }

  return {
    matchId: state.matchId,
    stateVersion: state.stateVersion,
    viewerId,
    phase: state.phase,
    settings: state.settings,
    activeColor: state.activeColor,
    direction: state.direction,
    topDiscard: state.discardPile[state.discardPile.length - 1] ?? null,
    drawPileCount: state.drawPile.length,
    dealerIndex: state.dealerIndex,
    currentPlayerIndex: state.currentPlayerIndex,
    currentPlayerId: currentPlayer?.id ?? '',
    viewerHand,
    playableCardIds,
    newlyDrawnCardId: viewerId === currentPlayer?.id ? state.newlyDrawnCardId : null,
    opponentCardCounts,
    players: state.players,
    pendingPenalty: state.pendingPenalty,
    pendingChallenge: safeChallenge,
    pendingColorSelection: state.pendingColorSelection,
    pendingSwapSelection: state.pendingSwapSelection,
    unoReaction: state.unoReaction,
    jumpInWindow: state.jumpInWindow,
    handoverTargetPlayerId: state.handoverTargetPlayerId,
    lastChallengeOutcome: state.lastChallengeOutcome,
    lastActionNotice: state.lastActionNotice,
    timer: state.timer,
    matchRemainingMs: state.matchRemainingMs,
    roundNumber: state.roundNumber,
    roundHistory: state.roundHistory,
    winnerIds: state.winnerIds,
    stalemateCount: state.stalemateCount,
    isTiebreakerRound: state.isTiebreakerRound,
    logs: state.logs,
  };
}

export function dispatchGameAction(
  state: GameState,
  action: GameAction,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): { state: GameState; error?: string } {
  const validation = validateAction(state, action);
  if (!validation.valid) {
    return { state, error: validation.reason ?? 'Invalid action.' };
  }

  switch (action.type) {
    case 'PLAY_CARD':
      return {
        state: playCard(
          state,
          action.playerId,
          action.cardId,
          { declaredColor: action.declaredColor },
          rng,
          nowFn
        ),
      };
    case 'PLAY_MULTIPLE_CARDS':
      return {
        state: playMultipleCards(state, action.playerId, action.cardIds, rng, nowFn),
      };
    case 'DRAW_CARD':
      return { state: drawCard(state, action.playerId, rng, nowFn) };
    case 'KEEP_DRAWN_CARD':
    case 'PASS_TURN':
      return { state: passTurn(state, action.playerId, nowFn) };
    case 'SELECT_WILD_COLOR':
      return {
        state: selectWildColor(state, action.playerId, action.color, rng, nowFn),
      };
    case 'SELECT_SWAP_TARGET':
      return {
        state: swapHands(state, action.playerId, action.targetPlayerId, nowFn),
      };
    case 'RESPOND_CHALLENGE':
      return {
        state: resolveDrawFourChallenge(
          state,
          action.playerId,
          action.decision,
          rng,
          nowFn
        ),
      };
    case 'ACCEPT_STACK_PENALTY':
      return { state: resolvePendingPenalty(state, rng, nowFn) };
    case 'DECLARE_UNO':
      return { state: declareUno(state, action.playerId, nowFn) };
    case 'CATCH_UNO':
      return {
        state: catchMissedUno(state, action.catcherId, action.targetId, rng, nowFn),
      };
    case 'CLOSE_UNO_WINDOW':
      return { state: closeUnoCatchWindow(state, nowFn) };
    case 'JUMP_IN':
      return { state: resolveJumpIn(state, action.playerId, action.cardId, rng, nowFn) };
    case 'CLOSE_JUMP_IN_WINDOW':
      return { state: closeJumpInWindow(state, nowFn) };
    case 'COMPLETE_HANDOVER':
      return { state: completeHandover(state, action.playerId, nowFn) };
    case 'PAUSE':
      return { state: pauseGame(state, nowFn) };
    case 'RESUME':
      return { state: resumeGame(state, nowFn) };
    case 'START_NEXT_ROUND':
      return { state: initializeRound(state, rng, nowFn) };
    case 'START_TIEBREAKER':
      return { state: initializeRound(state, rng, nowFn, { isTiebreaker: true }) };
    case 'END_MATCH_STALEMATE':
      return {
        state: {
          ...state,
          stateVersion: state.stateVersion + 1,
          phase: 'MATCH_RESULTS',
          winnerIds: [],
        },
      };
    case 'RESTART_ROUND':
      return { state: restartRound(state, rng, nowFn) };
    case 'RESTART_MATCH':
      return { state: restartMatch(state, rng, nowFn) };
    case 'TURN_TIMEOUT':
      return { state: handleTurnTimeout(state, rng, nowFn) };
    case 'MATCH_TIMEOUT':
      return { state: handleMatchTimeout(state, nowFn) };
  }
}
