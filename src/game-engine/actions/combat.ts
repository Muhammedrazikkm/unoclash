import { cryptoRandomInt } from '../deck';
import { canStackCard } from '../house-rules';
import {
  canPlayCard,
  canPlayMultipleCards,
  getNextPlayerIndex,
  isExactJumpInMatch,
  isWildDrawFourLegal,
  needsPassAndPlayHandover,
} from '../rules';
import type {
  Card,
  CardColor,
  GameState,
  NowFn,
  PendingChallenge,
  PendingPenalty,
  RngFn,
} from '../types';
import {
  advanceIndex,
  appendLog,
  closeAnyOpenUnoVulnerability,
  createTurnTimer,
  drawNCardsFromPile,
  enterPlayerTurn,
  formatCardLabel,
  incrementPlayerStat,
  nowDefault,
  syncPlayerUnoFlags,
  updatePlayer,
} from './helpers';
import { finalizeRoundOutcome } from './opening';

function resolvePostActionTransition(
  state: GameState,
  actorId: string,
  nextIndex: number,
  nowMs: number,
  options?: { skipUnoWindow?: boolean; skipJumpInWindow?: boolean }
): GameState {
  // Check if any player has 0 cards (e.g. after 7-0 hand transfer or normal play)
  const emptyPlayer = state.players.find((p) => (state.hands[p.id]?.length ?? 0) === 0);
  if (emptyPlayer) {
    return finalizeRoundOutcome(state, emptyPlayer.id, nowMs);
  }

  // Check if actor dropped to 1 card without declaring UNO
  const actor = state.players.find((p) => p.id === actorId);
  if (
    !options?.skipUnoWindow &&
    actor &&
    (state.hands[actorId]?.length ?? 0) === 1 &&
    actor.unoVulnerable &&
    !actor.unoDeclared &&
    (needsPassAndPlayHandover(state) || state.settings.unoReactionWindowMs > 0)
  ) {
    const eligibleCatcherIds = state.players
      .filter((p) => p.id !== actorId)
      .map((p) => p.id);
    return {
      ...state,
      currentPlayerIndex: nextIndex,
      phase: 'UNO_REACTION_WINDOW',
      handoverTargetPlayerId: null,
      unoReaction: {
        targetPlayerId: actorId,
        openedAt: nowMs,
        eligibleCatcherIds,
      },
      timer: { ...createTurnTimer(state, nowMs), paused: true, lastTickAt: null },
    };
  }

  // Check Jump-In window if enabled and top card is colored (not pending penalty/challenge)
  const rules = state.settings.houseRules;
  const topDiscard = state.discardPile[state.discardPile.length - 1] ?? null;
  if (
    !options?.skipJumpInWindow &&
    rules.enabled &&
    rules.jumpIn &&
    topDiscard &&
    topDiscard.color !== null &&
    !state.pendingPenalty &&
    !state.pendingChallenge
  ) {
    const eligiblePlayerIds = state.players
      .filter((p) =>
        (state.hands[p.id] ?? []).some((c) => isExactJumpInMatch(c, topDiscard))
      )
      .map((p) => p.id);

    if (eligiblePlayerIds.length > 0) {
      return {
        ...state,
        currentPlayerIndex: nextIndex,
        phase: 'JUMP_IN_REACTION_WINDOW',
        handoverTargetPlayerId: null,
        jumpInWindow: {
          topCard: topDiscard,
          openedAt: nowMs,
          eligiblePlayerIds,
        },
        timer: { ...createTurnTimer(state, nowMs), paused: true, lastTickAt: null },
      };
    }
  }

  return enterPlayerTurn(state, nextIndex, nowMs);
}

export function drawPenaltyCards(
  state: GameState,
  playerId: string,
  count: number,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const { drawn, drawPile, discardPile, reshuffled } = drawNCardsFromPile(state, count, rng);
  const nextHands = {
    ...state.hands,
    [playerId]: [...(state.hands[playerId] ?? []), ...drawn],
  };

  let nextPlayers = incrementPlayerStat(state.players, playerId, {
    cardsDrawn: drawn.length,
  });
  nextPlayers = syncPlayerUnoFlags(nextPlayers, nextHands);

  let logs = state.logs;
  if (reshuffled) {
    logs = appendLog(
      { ...state, logs },
      {
        type: 'system',
        messageKey: 'log.reshuffled',
        fallbackText: 'Discard pile reshuffled into a new draw pile.',
      },
      nowMs
    );
  }

  const target = nextPlayers.find((p) => p.id === playerId);
  logs = appendLog(
    { ...state, logs },
    {
      type: 'penalty',
      targetId: playerId,
      messageKey: 'log.drew_penalty',
      params: { player: target?.name ?? playerId, count: drawn.length },
      fallbackText: `${target?.name ?? playerId} drew ${drawn.length} penalty card(s).`,
    },
    nowMs
  );

  return {
    ...state,
    drawPile,
    discardPile,
    hands: nextHands,
    players: nextPlayers,
    consecutivePassesWithoutProgress:
      drawn.length > 0 ? 0 : state.consecutivePassesWithoutProgress,
    logs,
  };
}

export function applyCardEffect(
  state: GameState,
  card: Card,
  actorIndex: number,
  declaredColor?: CardColor,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const actor = state.players[actorIndex];
  const actorHand = state.hands[actor.id] ?? [];
  const rules = state.settings.houseRules;
  const n = state.players.length;
  const isFinalCard = actorHand.length === 0;

  // Handle Seven-Zero before finalizing round if 7 or 0 played
  if (rules.enabled && rules.sevenZero) {
    if (card.type === 'number' && card.value === 7) {
      // Player must choose another player to swap hands with
      const nextState: GameState = {
        ...state,
        activeColor: card.color ?? state.activeColor,
        pendingSwapSelection: {
          playerId: actor.id,
          reason: 'seven_card',
        },
        phase: 'WAITING_FOR_SWAP_SELECTION',
        handoverTargetPlayerId: null,
        timer: createTurnTimer(state, nowMs),
      };
      return nextState;
    }

    if (card.type === 'number' && card.value === 0) {
      const rotated = rotateHands(
        {
          ...state,
          activeColor: card.color ?? state.activeColor,
        },
        actor.id,
        nowFn
      );
      const nextIdx = getNextPlayerIndex(n, actorIndex, rotated.direction, 1);
      return resolvePostActionTransition(rotated, actor.id, nextIdx, nowMs);
    }
  }

  // If hand is empty on non-draw-penalty cards (number, skip, reverse, wild), win immediately
  if (
    isFinalCard &&
    (card.type === 'number' ||
      card.type === 'skip' ||
      card.type === 'reverse' ||
      card.type === 'wild')
  ) {
    return finalizeRoundOutcome(
      {
        ...state,
        activeColor: card.color ?? declaredColor ?? state.activeColor,
      },
      actor.id,
      nowMs
    );
  }

  if (card.type === 'number') {
    const nextIdx = getNextPlayerIndex(n, actorIndex, state.direction, 1);
    return resolvePostActionTransition(
      { ...state, activeColor: card.color ?? state.activeColor },
      actor.id,
      nextIdx,
      nowMs
    );
  }

  if (card.type === 'skip') {
    const skippedIdx = getNextPlayerIndex(n, actorIndex, state.direction, 1);
    const skippedPlayer = state.players[skippedIdx];
    const nextIdx = getNextPlayerIndex(n, actorIndex, state.direction, 2);
    const nextState: GameState = {
      ...state,
      activeColor: card.color ?? state.activeColor,
      lastActionNotice: {
        id: `notice-${nowMs}-skip`,
        kind: 'skip',
        actorId: actor.id,
        targetId: skippedPlayer.id,
      },
      logs: appendLog(
        state,
        {
          type: 'skip',
          actorId: actor.id,
          targetId: skippedPlayer.id,
          messageKey: 'log.player_skipped',
          params: { player: skippedPlayer.name },
          fallbackText: `${skippedPlayer.name} was skipped.`,
        },
        nowMs
      ),
    };
    return resolvePostActionTransition(nextState, actor.id, nextIdx, nowMs);
  }

  if (card.type === 'reverse') {
    const newDir = state.direction === 1 ? -1 : 1;
    // In 2-player games, Reverse acts like Skip (same player goes again)
    const steps = n === 2 ? 2 : 1;
    const nextIdx = getNextPlayerIndex(n, actorIndex, newDir, steps);
    const nextState: GameState = {
      ...state,
      activeColor: card.color ?? state.activeColor,
      direction: newDir,
      lastActionNotice: {
        id: `notice-${nowMs}-rev`,
        kind: 'reverse',
        actorId: actor.id,
      },
      logs: appendLog(
        state,
        {
          type: 'reverse',
          actorId: actor.id,
          messageKey: 'log.direction_reversed',
          params: {
            direction: newDir === 1 ? 'clockwise' : 'counterclockwise',
          },
          fallbackText: `Direction changed to ${newDir === 1 ? 'clockwise' : 'counterclockwise'}.`,
        },
        nowMs
      ),
    };
    return resolvePostActionTransition(nextState, actor.id, nextIdx, nowMs);
  }

  if (card.type === 'draw_two') {
    const victimIdx = getNextPlayerIndex(n, actorIndex, state.direction, 1);
    const victim = state.players[victimIdx];

    // Final Draw Two: apply 2-card penalty before scoring round
    if (isFinalCard) {
      const afterPenalty = drawPenaltyCards(
        { ...state, activeColor: card.color ?? state.activeColor },
        victim.id,
        2,
        rng,
        nowFn
      );
      return finalizeRoundOutcome(afterPenalty, actor.id, nowMs);
    }

    // Check Draw Two stacking house rule
    if (rules.enabled && rules.drawTwoStacking) {
      const newPenalty: PendingPenalty = state.pendingPenalty
        ? {
            targetPlayerId: victim.id,
            sourcePlayerId: actor.id,
            count: state.pendingPenalty.count + 2,
            cardType: 'draw_two',
            stackDepth: state.pendingPenalty.stackDepth + 1,
          }
        : {
            targetPlayerId: victim.id,
            sourcePlayerId: actor.id,
            count: 2,
            cardType: 'draw_two',
            stackDepth: 1,
          };

      const victimHand = state.hands[victim.id] ?? [];
      const victimCanStack = victimHand.some((c) => canStackCard(c, newPenalty, rules));

      if (victimCanStack) {
        const nextState: GameState = {
          ...state,
          activeColor: card.color ?? state.activeColor,
          pendingPenalty: newPenalty,
          currentPlayerIndex: victimIdx,
          lastActionNotice: {
            id: `notice-${nowMs}-d2`,
            kind: 'draw_two',
            actorId: actor.id,
            targetId: victim.id,
            count: newPenalty.count,
          },
        };
        if (!victim.isAI && needsPassAndPlayHandover(nextState)) {
          return {
            ...nextState,
            phase: 'PLAYER_HANDOVER',
            handoverTargetPlayerId: victim.id,
            timer: { ...createTurnTimer(nextState, nowMs), paused: true, lastTickAt: null },
          };
        }
        return {
          ...nextState,
          phase: 'WAITING_FOR_STACK_RESPONSE',
          handoverTargetPlayerId: null,
          timer: createTurnTimer(nextState, nowMs),
        };
      }

      // Victim cannot stack -> resolve accumulated penalty immediately and skip victim
      const afterPenalty = drawPenaltyCards(
        { ...state, activeColor: card.color ?? state.activeColor },
        victim.id,
        newPenalty.count,
        rng,
        nowFn
      );
      const nextIdx = getNextPlayerIndex(n, actorIndex, state.direction, 2);
      return resolvePostActionTransition(
        {
          ...afterPenalty,
          pendingPenalty: null,
          lastActionNotice: {
            id: `notice-${nowMs}-d2`,
            kind: 'draw_two',
            actorId: actor.id,
            targetId: victim.id,
            count: newPenalty.count,
          },
        },
        actor.id,
        nextIdx,
        nowMs
      );
    }

    // Classic Draw Two: victim draws 2 and loses turn
    const afterPenalty = drawPenaltyCards(
      { ...state, activeColor: card.color ?? state.activeColor },
      victim.id,
      2,
      rng,
      nowFn
    );
    const nextIdx = getNextPlayerIndex(n, actorIndex, state.direction, 2);
    return resolvePostActionTransition(
      {
        ...afterPenalty,
        lastActionNotice: {
          id: `notice-${nowMs}-d2`,
          kind: 'draw_two',
          actorId: actor.id,
          targetId: victim.id,
          count: 2,
        },
      },
      actor.id,
      nextIdx,
      nowMs
    );
  }

  // Wild or Wild Draw Four
  if (card.type === 'wild') {
    if (!declaredColor) {
      return {
        ...state,
        phase: 'WAITING_FOR_COLOR_SELECTION',
        handoverTargetPlayerId: null,
        pendingColorSelection: {
          playerId: actor.id,
          cardId: card.id,
          reason: 'wild',
          advanceAfterSelection: true,
          pendingStepsAfter: 1,
          nextIsPenalty: false,
        },
        timer: createTurnTimer(state, nowMs),
      };
    }

    const nextIdx = getNextPlayerIndex(n, actorIndex, state.direction, 1);
    const coloredState: GameState = {
      ...state,
      activeColor: declaredColor,
      lastActionNotice: {
        id: `notice-${nowMs}-wild`,
        kind: 'wild',
        actorId: actor.id,
        color: declaredColor,
      },
      logs: appendLog(
        state,
        {
          type: 'color',
          actorId: actor.id,
          messageKey: 'log.selected_color',
          params: { player: actor.name, color: declaredColor },
          fallbackText: `${actor.name} selected ${declaredColor}.`,
        },
        nowMs
      ),
    };
    return resolvePostActionTransition(coloredState, actor.id, nextIdx, nowMs);
  }

  // Wild Draw Four
  if (!declaredColor) {
    return {
      ...state,
      phase: 'WAITING_FOR_COLOR_SELECTION',
      handoverTargetPlayerId: null,
      pendingColorSelection: {
        playerId: actor.id,
        cardId: card.id,
        reason: 'wild_draw_four',
        advanceAfterSelection: true,
        pendingStepsAfter: 1,
        nextIsPenalty: true,
      },
      timer: createTurnTimer(state, nowMs),
    };
  }

  return finalizeWildDrawFourAfterColor(state, actorIndex, card, declaredColor, rng, nowFn);
}

function finalizeWildDrawFourAfterColor(
  state: GameState,
  actorIndex: number,
  card: Card,
  selectedColor: CardColor,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const actor = state.players[actorIndex];
  const n = state.players.length;
  const victimIdx = getNextPlayerIndex(n, actorIndex, state.direction, 1);
  const victim = state.players[victimIdx];
  const rules = state.settings.houseRules;
  const isFinalCard = (state.hands[actor.id]?.length ?? 0) === 0;

  let working: GameState = {
    ...state,
    activeColor: selectedColor,
    lastActionNotice: {
      id: `notice-${nowMs}-wd4`,
      kind: 'wild_draw_four',
      actorId: actor.id,
      targetId: victim.id,
      color: selectedColor,
      count: (state.pendingPenalty?.count ?? 0) + 4,
    },
    logs: appendLog(
      state,
      {
        type: 'color',
        actorId: actor.id,
        messageKey: 'log.selected_color',
        params: { player: actor.name, color: selectedColor },
        fallbackText: `${actor.name} selected ${selectedColor}.`,
      },
      nowMs
    ),
  };

  // If Wild Draw Four stacking is enabled and not final card
  if (!isFinalCard && rules.enabled && rules.wildDrawFourStacking) {
    const newPenalty: PendingPenalty = working.pendingPenalty
      ? {
          targetPlayerId: victim.id,
          sourcePlayerId: actor.id,
          count: working.pendingPenalty.count + 4,
          cardType: 'wild_draw_four',
          stackDepth: working.pendingPenalty.stackDepth + 1,
        }
      : {
          targetPlayerId: victim.id,
          sourcePlayerId: actor.id,
          count: 4,
          cardType: 'wild_draw_four',
          stackDepth: 1,
        };

    const victimHand = working.hands[victim.id] ?? [];
    if (victimHand.some((c) => canStackCard(c, newPenalty, rules))) {
      const stackState: GameState = {
        ...working,
        pendingPenalty: newPenalty,
        currentPlayerIndex: victimIdx,
      };
      if (!victim.isAI && needsPassAndPlayHandover(stackState)) {
        return {
          ...stackState,
          phase: 'PLAYER_HANDOVER',
          handoverTargetPlayerId: victim.id,
          timer: { ...createTurnTimer(stackState, nowMs), paused: true, lastTickAt: null },
        };
      }
      return {
        ...stackState,
        phase: 'WAITING_FOR_STACK_RESPONSE',
        handoverTargetPlayerId: null,
        timer: createTurnTimer(stackState, nowMs),
      };
    }

    // Cannot stack -> apply penalty and skip victim
    const afterPenalty = drawPenaltyCards(working, victim.id, newPenalty.count, rng, nowFn);
    const nextIdx = getNextPlayerIndex(n, actorIndex, working.direction, 2);
    return resolvePostActionTransition(
      { ...afterPenalty, pendingPenalty: null },
      actor.id,
      nextIdx,
      nowMs
    );
  }

  // If No Bluffing is enabled -> skip challenge, victim draws 4 immediately
  if (rules.enabled && rules.noBluffing) {
    const afterPenalty = drawPenaltyCards(working, victim.id, 4, rng, nowFn);
    if (isFinalCard) {
      return finalizeRoundOutcome(afterPenalty, actor.id, nowMs);
    }
    const nextIdx = getNextPlayerIndex(n, actorIndex, working.direction, 2);
    return resolvePostActionTransition(afterPenalty, actor.id, nextIdx, nowMs);
  }

  // Classic Wild Draw Four Challenge opportunity (including on final card!)
  if (!working.pendingChallenge) {
    // Fallback if caller didn't pre-create challenge snapshot
    const handSnapshot = [...(working.hands[actor.id] ?? [])];
    working = createDrawFourChallenge(
      working,
      actor.id,
      victim.id,
      card.id,
      working.activeColor,
      false,
      handSnapshot
    );
  } else {
    working = {
      ...working,
      pendingChallenge: {
        ...working.pendingChallenge,
        selectedColor,
      },
    };
  }

  working = {
    ...working,
    currentPlayerIndex: victimIdx,
    timer: createTurnTimer(working, nowMs),
  };

  if (!victim.isAI && needsPassAndPlayHandover(working)) {
    return {
      ...working,
      phase: 'PLAYER_HANDOVER',
      handoverTargetPlayerId: victim.id,
      timer: { ...working.timer, paused: true, lastTickAt: null },
    };
  }

  return {
    ...working,
    phase: 'WAITING_FOR_CHALLENGE',
    handoverTargetPlayerId: null,
  };
}

export function createDrawFourChallenge(
  state: GameState,
  offenderId: string,
  victimId: string,
  cardId: string,
  previousActiveColor: CardColor,
  wasIllegalBluff: boolean,
  offenderHandSnapshot: Card[]
): GameState {
  const challenge: PendingChallenge = {
    offenderId,
    victimId,
    cardId,
    previousActiveColor,
    selectedColor: state.activeColor,
    wasIllegalBluff,
    offenderHandSnapshot,
  };
  return {
    ...state,
    pendingChallenge: challenge,
  };
}

export function playCard(
  state: GameState,
  playerId: string,
  cardId: string,
  options?: { declaredColor?: CardColor },
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const hand = state.hands[playerId] ?? [];
  const card = hand.find((c) => c.id === cardId);
  if (!card || !canPlayCard(state, playerId, card)) {
    return state;
  }

  // If in JUMP_IN_REACTION_WINDOW, delegate to resolveJumpIn
  if (state.phase === 'JUMP_IN_REACTION_WINDOW') {
    return resolveJumpIn(state, playerId, cardId, rng, nowFn);
  }

  // If in WAITING_FOR_STACK_RESPONSE, delegate to resolveStacking
  if (state.phase === 'WAITING_FOR_STACK_RESPONSE') {
    return resolveStacking(state, playerId, cardId, options?.declaredColor, rng, nowFn);
  }

  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  if (actorIndex === -1) return state;

  // Record WD4 legality BEFORE removing card from hand
  const previousActiveColor = state.activeColor;
  const handBeforePlay = [...hand];
  const wasIllegalBluff =
    card.type === 'wild_draw_four' && !isWildDrawFourLegal(handBeforePlay, previousActiveColor);

  // Close any open UNO vulnerability from a previous player
  let nextPlayers = closeAnyOpenUnoVulnerability(state.players);

  const newHand = hand.filter((c) => c.id !== cardId);
  const nextHands = {
    ...state.hands,
    [playerId]: newHand,
  };

  // Update stats
  nextPlayers = incrementPlayerStat(nextPlayers, playerId, {
    cardsPlayed: 1,
    actionCardsPlayed: card.type !== 'number' ? 1 : 0,
    reverseCardsPlayed: card.type === 'reverse' ? 1 : 0,
    wildCardsPlayed: card.type === 'wild' || card.type === 'wild_draw_four' ? 1 : 0,
  });

  // Evaluate UNO pre-declaration and vulnerability when dropping to 1 card
  const actorBefore = nextPlayers[actorIndex];
  let justDeclaredPreUno = false;
  if (newHand.length === 1) {
    if (actorBefore.unoPreDeclared) {
      justDeclaredPreUno = true;
      nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
        ...p,
        unoDeclared: true,
        unoPreDeclared: false,
        unoVulnerable: false,
      }));
      nextPlayers = incrementPlayerStat(nextPlayers, playerId, { unoDeclarations: 1 });
    } else {
      nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
        ...p,
        unoDeclared: false,
        unoPreDeclared: false,
        unoVulnerable: true,
      }));
    }
  } else {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: false,
      unoPreDeclared: false,
      unoVulnerable: false,
    }));
  }

  let logs = appendLog(
    state,
    {
      type: 'play',
      actorId: playerId,
      messageKey: 'log.played_card',
      params: { player: actorBefore.name, card: formatCardLabel(card) },
      fallbackText: `${actorBefore.name} played ${formatCardLabel(card)}.`,
    },
    nowMs
  );

  if (justDeclaredPreUno) {
    logs = appendLog(
      { ...state, logs },
      {
        type: 'uno',
        actorId: playerId,
        messageKey: 'log.declared_uno',
        params: { player: actorBefore.name },
        fallbackText: `${actorBefore.name} declared UNO!`,
      },
      nowMs
    );
  }

  let workingState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    players: nextPlayers,
    hands: nextHands,
    discardPile: [...state.discardPile, card],
    newlyDrawnCardId: null,
    unoReaction: null,
    jumpInWindow: null,
    lastChallengeOutcome: null,
    consecutivePassesWithoutProgress: 0,
    logs,
  };

  if (card.type === 'wild_draw_four' && !(state.settings.houseRules.enabled && state.settings.houseRules.noBluffing)) {
    const victimIdx = getNextPlayerIndex(
      workingState.players.length,
      actorIndex,
      workingState.direction,
      1
    );
    const victim = workingState.players[victimIdx];
    workingState = createDrawFourChallenge(
      workingState,
      playerId,
      victim.id,
      card.id,
      previousActiveColor,
      wasIllegalBluff,
      handBeforePlay
    );
  }

  return applyCardEffect(workingState, card, actorIndex, options?.declaredColor, rng, nowFn);
}

export function playMultipleCards(
  state: GameState,
  playerId: string,
  cardIds: readonly string[],
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  if (!canPlayMultipleCards(state, playerId, cardIds)) {
    return state;
  }

  const nowMs = nowDefault(nowFn);
  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  const hand = state.hands[playerId] ?? [];
  const cardsToPlay = cardIds
    .map((id) => hand.find((c) => c.id === id)!)
    .filter(Boolean);

  let nextPlayers = closeAnyOpenUnoVulnerability(state.players);
  const idSet = new Set(cardIds);
  const newHand = hand.filter((c) => !idSet.has(c.id));

  nextPlayers = incrementPlayerStat(nextPlayers, playerId, {
    cardsPlayed: cardsToPlay.length,
  });

  const actorBefore = nextPlayers[actorIndex];
  if (newHand.length === 1) {
    if (actorBefore.unoPreDeclared) {
      nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
        ...p,
        unoDeclared: true,
        unoPreDeclared: false,
        unoVulnerable: false,
      }));
      nextPlayers = incrementPlayerStat(nextPlayers, playerId, { unoDeclarations: 1 });
    } else {
      nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
        ...p,
        unoDeclared: false,
        unoPreDeclared: false,
        unoVulnerable: true,
      }));
    }
  } else {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: false,
      unoPreDeclared: false,
      unoVulnerable: false,
    }));
  }

  const lastCard = cardsToPlay[cardsToPlay.length - 1];
  const workingState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    players: nextPlayers,
    hands: { ...state.hands, [playerId]: newHand },
    discardPile: [...state.discardPile, ...cardsToPlay],
    newlyDrawnCardId: null,
    unoReaction: null,
    jumpInWindow: null,
    consecutivePassesWithoutProgress: 0,
    logs: appendLog(
      state,
      {
        type: 'play',
        actorId: playerId,
        messageKey: 'log.played_multiple',
        params: {
          player: actorBefore.name,
          count: cardsToPlay.length,
          card: formatCardLabel(lastCard),
        },
        fallbackText: `${actorBefore.name} played ${cardsToPlay.length}x ${formatCardLabel(lastCard)}.`,
      },
      nowMs
    ),
  };

  return applyCardEffect(workingState, lastCard, actorIndex, undefined, rng, nowFn);
}

export function drawCard(
  state: GameState,
  playerId: string,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  if (actorIndex === -1) return state;

  const rules = state.settings.houseRules;
  const drawUntilPlayable = rules.enabled && rules.drawUntilPlayable;

  // Close open UNO vulnerability from previous player and clear pre-UNO on drawer
  let nextPlayers = closeAnyOpenUnoVulnerability(state.players);
  nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
    ...p,
    unoDeclared: false,
    unoPreDeclared: false,
    unoVulnerable: false,
  }));

  let workingState: GameState = {
    ...state,
    players: nextPlayers,
    unoReaction: null,
    jumpInWindow: null,
    lastChallengeOutcome: null,
  };

  const drawnCards: Card[] = [];
  let reshuffledAny = false;
  const topDiscard = workingState.discardPile[workingState.discardPile.length - 1] ?? null;

  const maxDraws = drawUntilPlayable ? 108 : 1;
  for (let i = 0; i < maxDraws; i++) {
    const res = drawNCardsFromPile(workingState, 1, rng);
    if (res.reshuffled) reshuffledAny = true;
    workingState = {
      ...workingState,
      drawPile: res.drawPile,
      discardPile: res.discardPile,
    };
    if (res.drawn.length === 0) {
      break;
    }
    const card = res.drawn[0];
    drawnCards.push(card);

    // Check if newly drawn card is playable
    const candidateHand = [...(workingState.hands[playerId] ?? []), ...drawnCards];
    const testState: GameState = {
      ...workingState,
      hands: { ...workingState.hands, [playerId]: candidateHand },
      phase: 'WAITING_FOR_DRAWN_CARD_DECISION',
      newlyDrawnCardId: card.id,
    };
    if (canPlayCard(testState, playerId, card)) {
      break;
    }
  }

  // No cards available anywhere (deck + discard exhausted)
  if (drawnCards.length === 0) {
    const passes = workingState.consecutivePassesWithoutProgress + 1;
    const logs = appendLog(
      workingState,
      {
        type: 'draw',
        actorId: playerId,
        messageKey: 'log.draw_empty',
        params: { player: workingState.players[actorIndex].name },
        fallbackText: `${workingState.players[actorIndex].name} could not draw (deck empty).`,
      },
      nowMs
    );

    if (passes >= workingState.players.length) {
      return finalizeRoundOutcome(
        {
          ...workingState,
          consecutivePassesWithoutProgress: passes,
          logs,
        },
        null,
        nowMs
      );
    }

    const nextIdx = advanceIndex(workingState, 1);
    return enterPlayerTurn(
      {
        ...workingState,
        stateVersion: workingState.stateVersion + 1,
        consecutivePassesWithoutProgress: passes,
        logs,
      },
      nextIdx,
      nowMs
    );
  }

  const updatedHand = [...(workingState.hands[playerId] ?? []), ...drawnCards];
  const updatedPlayers = incrementPlayerStat(workingState.players, playerId, {
    cardsDrawn: drawnCards.length,
  });
  const lastDrawn = drawnCards[drawnCards.length - 1];

  let logs = workingState.logs;
  if (reshuffledAny) {
    logs = appendLog(
      { ...workingState, logs },
      {
        type: 'system',
        messageKey: 'log.reshuffled',
        fallbackText: 'Discard pile reshuffled into a new draw pile.',
      },
      nowMs
    );
  }
  logs = appendLog(
    { ...workingState, logs },
    {
      type: 'draw',
      actorId: playerId,
      messageKey: 'log.drew_cards',
      params: {
        player: workingState.players[actorIndex].name,
        count: drawnCards.length,
      },
      fallbackText: `${workingState.players[actorIndex].name} drew ${drawnCards.length} card(s).`,
    },
    nowMs
  );

  const afterDrawState: GameState = {
    ...workingState,
    stateVersion: workingState.stateVersion + 1,
    hands: { ...workingState.hands, [playerId]: updatedHand },
    players: updatedPlayers,
    newlyDrawnCardId: lastDrawn.id,
    consecutivePassesWithoutProgress: 0,
    logs,
    lastActionNotice: reshuffledAny
      ? { id: `notice-${nowMs}-reshuffle`, kind: 'reshuffle' }
      : workingState.lastActionNotice,
  };

  // Check if the newly drawn card is playable
  const testPlayableState: GameState = {
    ...afterDrawState,
    phase: 'WAITING_FOR_DRAWN_CARD_DECISION',
  };
  const isDrawnPlayable =
    topDiscard !== null && canPlayCard(testPlayableState, playerId, lastDrawn);

  if (isDrawnPlayable) {
    // If Force Play is enabled, auto-play if non-wild or ask color/play
    if (rules.enabled && rules.forcePlayDrawn && lastDrawn.type !== 'wild' && lastDrawn.type !== 'wild_draw_four') {
      return playCard(testPlayableState, playerId, lastDrawn.id, undefined, rng, nowFn);
    }

    const actor = afterDrawState.players[actorIndex];
    return {
      ...afterDrawState,
      phase: actor.isAI ? 'AI_THINKING' : 'WAITING_FOR_DRAWN_CARD_DECISION',
      newlyDrawnCardId: lastDrawn.id,
      timer: createTurnTimer(afterDrawState, nowMs),
    };
  }

  // Drawn card not playable -> automatically end turn
  const nextIdx = advanceIndex(afterDrawState, 1);
  return enterPlayerTurn(
    {
      ...afterDrawState,
      newlyDrawnCardId: null,
    },
    nextIdx,
    nowMs
  );
}

export function passTurn(state: GameState, playerId: string, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  const current = state.players[state.currentPlayerIndex];
  if (!current || current.id !== playerId || state.phase !== 'WAITING_FOR_DRAWN_CARD_DECISION') {
    return state;
  }
  if (state.settings.houseRules.enabled && state.settings.houseRules.forcePlayDrawn) {
    return state;
  }

  const nextIdx = advanceIndex(state, 1);
  const nextState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    newlyDrawnCardId: null,
    logs: appendLog(
      state,
      {
        type: 'draw',
        actorId: playerId,
        messageKey: 'log.kept_drawn_card',
        params: { player: current.name },
        fallbackText: `${current.name} kept the drawn card.`,
      },
      nowMs
    ),
  };

  return enterPlayerTurn(nextState, nextIdx, nowMs);
}

export function selectWildColor(
  state: GameState,
  playerId: string,
  color: CardColor,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const pending = state.pendingColorSelection;
  if (!pending || pending.playerId !== playerId || state.phase !== 'WAITING_FOR_COLOR_SELECTION') {
    return state;
  }

  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  if (actorIndex === -1) return state;
  const actor = state.players[actorIndex];

  const baseState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    activeColor: color,
    pendingColorSelection: null,
  };

  if (pending.reason === 'opening_wild') {
    const withLog: GameState = {
      ...baseState,
      lastActionNotice: {
        id: `notice-${nowMs}-wild`,
        kind: 'wild',
        actorId: actor.id,
        color,
      },
      logs: appendLog(
        baseState,
        {
          type: 'color',
          actorId: actor.id,
          messageKey: 'log.selected_color',
          params: { player: actor.name, color },
          fallbackText: `${actor.name} selected ${color} to start.`,
        },
        nowMs
      ),
    };
    return enterPlayerTurn(withLog, actorIndex, nowMs);
  }

  if (pending.reason === 'wild') {
    const withLog: GameState = {
      ...baseState,
      lastActionNotice: {
        id: `notice-${nowMs}-wild`,
        kind: 'wild',
        actorId: actor.id,
        color,
      },
      logs: appendLog(
        baseState,
        {
          type: 'color',
          actorId: actor.id,
          messageKey: 'log.selected_color',
          params: { player: actor.name, color },
          fallbackText: `${actor.name} selected ${color}.`,
        },
        nowMs
      ),
    };
    const nextIdx = getNextPlayerIndex(
      withLog.players.length,
      actorIndex,
      withLog.direction,
      pending.pendingStepsAfter
    );
    return resolvePostActionTransition(withLog, actor.id, nextIdx, nowMs);
  }

  // wild_draw_four
  const card = state.discardPile[state.discardPile.length - 1];
  return finalizeWildDrawFourAfterColor(baseState, actorIndex, card, color, rng, nowFn);
}

export function resolveStacking(
  state: GameState,
  playerId: string,
  cardId: string,
  declaredColor?: CardColor,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'WAITING_FOR_STACK_RESPONSE' || !state.pendingPenalty) {
    return state;
  }

  const hand = state.hands[playerId] ?? [];
  const card = hand.find((c) => c.id === cardId);
  if (!card || !canStackCard(card, state.pendingPenalty, state.settings.houseRules)) {
    return state;
  }

  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  const newHand = hand.filter((c) => c.id !== cardId);
  const actor = state.players[actorIndex];

  let nextPlayers = incrementPlayerStat(state.players, playerId, {
    cardsPlayed: 1,
    actionCardsPlayed: 1,
    wildCardsPlayed: card.type === 'wild_draw_four' ? 1 : 0,
  });

  if (newHand.length === 1) {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: p.unoPreDeclared,
      unoVulnerable: !p.unoPreDeclared,
      unoPreDeclared: false,
    }));
  } else {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: false,
      unoPreDeclared: false,
      unoVulnerable: false,
    }));
  }

  const working: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    players: nextPlayers,
    hands: { ...state.hands, [playerId]: newHand },
    discardPile: [...state.discardPile, card],
    logs: appendLog(
      state,
      {
        type: 'play',
        actorId: playerId,
        messageKey: 'log.stacked_card',
        params: {
          player: actor.name,
          card: formatCardLabel(card),
          total: state.pendingPenalty.count + (card.type === 'wild_draw_four' ? 4 : 2),
        },
        fallbackText: `${actor.name} stacked ${formatCardLabel(card)}!`,
      },
      nowMs
    ),
  };

  return applyCardEffect(working, card, actorIndex, declaredColor, rng, nowFn);
}

export function resolvePendingPenalty(
  state: GameState,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (!state.pendingPenalty) return state;

  const { targetPlayerId, count } = state.pendingPenalty;
  const victimIdx = state.players.findIndex((p) => p.id === targetPlayerId);
  const afterPenalty = drawPenaltyCards(state, targetPlayerId, count, rng, nowFn);
  const nextIdx = getNextPlayerIndex(
    afterPenalty.players.length,
    victimIdx,
    afterPenalty.direction,
    1
  );

  return enterPlayerTurn(
    {
      ...afterPenalty,
      stateVersion: afterPenalty.stateVersion + 1,
      pendingPenalty: null,
    },
    nextIdx,
    nowMs
  );
}

export function resolveDrawFourChallenge(
  state: GameState,
  playerId: string,
  decision: 'accept' | 'challenge',
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const challenge = state.pendingChallenge;
  if (!challenge || challenge.victimId !== playerId || state.phase !== 'WAITING_FOR_CHALLENGE') {
    return state;
  }

  const offenderIdx = state.players.findIndex((p) => p.id === challenge.offenderId);
  const victimIdx = state.players.findIndex((p) => p.id === challenge.victimId);
  const offender = state.players[offenderIdx];
  const victim = state.players[victimIdx];
  const offenderHadEmptyHand = (state.hands[challenge.offenderId]?.length ?? 0) === 0;

  let working: GameState = {
    ...state,
    players: closeAnyOpenUnoVulnerability(state.players),
    pendingChallenge: null,
    unoReaction: null,
  };

  if (decision === 'accept') {
    working = drawPenaltyCards(working, victim.id, 4, rng, nowFn);
    if (offenderHadEmptyHand) {
      return finalizeRoundOutcome(working, offender.id, nowMs);
    }
    const nextIdx = getNextPlayerIndex(working.players.length, victimIdx, working.direction, 1);
    return enterPlayerTurn(
      {
        ...working,
        stateVersion: working.stateVersion + 1,
      },
      nextIdx,
      nowMs
    );
  }

  // Challenger challenges!
  if (challenge.wasIllegalBluff) {
    // Challenge succeeded: offender draws 4 cards, challenger keeps normal turn
    working = drawPenaltyCards(working, offender.id, 4, rng, nowFn);
    working = {
      ...working,
      players: incrementPlayerStat(working.players, victim.id, { successfulChallenges: 1 }),
      lastChallengeOutcome: {
        challengerId: victim.id,
        offenderId: offender.id,
        success: true,
        penaltyPlayerId: offender.id,
        cardsDrawn: 4,
        revealedHand: challenge.offenderHandSnapshot,
      },
      lastActionNotice: {
        id: `notice-${nowMs}-chal-win`,
        kind: 'challenge_success',
        actorId: victim.id,
        targetId: offender.id,
        count: 4,
      },
      logs: appendLog(
        working,
        {
          type: 'challenge',
          actorId: victim.id,
          targetId: offender.id,
          messageKey: 'log.challenge_success',
          params: { challenger: victim.name, offender: offender.name },
          fallbackText: `${victim.name} challenged ${offender.name}'s Wild Draw Four — Challenge successful! ${offender.name} draws 4.`,
        },
        nowMs
      ),
    };

    // Even if offender had 0 cards, they now have 4 cards -> round continues!
    return enterPlayerTurn(
      {
        ...working,
        stateVersion: working.stateVersion + 1,
      },
      victimIdx,
      nowMs
    );
  }

  // Challenge failed: challenger draws 6 cards and loses turn
  working = drawPenaltyCards(working, victim.id, 6, rng, nowFn);
  working = {
    ...working,
    players: incrementPlayerStat(working.players, victim.id, { failedChallenges: 1 }),
    lastChallengeOutcome: {
      challengerId: victim.id,
      offenderId: offender.id,
      success: false,
      penaltyPlayerId: victim.id,
      cardsDrawn: 6,
      revealedHand: challenge.offenderHandSnapshot,
    },
    lastActionNotice: {
      id: `notice-${nowMs}-chal-fail`,
      kind: 'challenge_fail',
      actorId: victim.id,
      targetId: offender.id,
      count: 6,
    },
    logs: appendLog(
      working,
      {
        type: 'challenge',
        actorId: victim.id,
        targetId: offender.id,
        messageKey: 'log.challenge_fail',
        params: { challenger: victim.name, offender: offender.name },
        fallbackText: `${victim.name} challenged ${offender.name}'s Wild Draw Four — Challenge failed! ${victim.name} draws 6.`,
      },
      nowMs
    ),
  };

  if (offenderHadEmptyHand) {
    return finalizeRoundOutcome(working, offender.id, nowMs);
  }

  const nextIdx = getNextPlayerIndex(working.players.length, victimIdx, working.direction, 1);
  return enterPlayerTurn(
    {
      ...working,
      stateVersion: working.stateVersion + 1,
    },
    nextIdx,
    nowMs
  );
}

export function declareUno(state: GameState, playerId: string, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  const player = state.players.find((p) => p.id === playerId);
  const hand = state.hands[playerId] ?? [];
  if (!player) return state;

  const isCurrent = state.players[state.currentPlayerIndex]?.id === playerId;

  if (hand.length === 2 && isCurrent) {
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      players: updatePlayer(state.players, playerId, (p) => ({
        ...p,
        unoPreDeclared: true,
      })),
    };
  }

  if (hand.length === 1 && !player.unoDeclared) {
    let nextPlayers = updatePlayer(state.players, playerId, (p) => ({
      ...p,
      unoDeclared: true,
      unoVulnerable: false,
      unoPreDeclared: false,
    }));
    nextPlayers = incrementPlayerStat(nextPlayers, playerId, { unoDeclarations: 1 });

    const nextState: GameState = {
      ...state,
      stateVersion: state.stateVersion + 1,
      players: nextPlayers,
      lastActionNotice: {
        id: `notice-${nowMs}-uno`,
        kind: 'uno',
        actorId: playerId,
      },
      logs: appendLog(
        state,
        {
          type: 'uno',
          actorId: playerId,
          messageKey: 'log.declared_uno',
          params: { player: player.name },
          fallbackText: `${player.name} declared UNO!`,
        },
        nowMs
      ),
    };

    if (
      state.phase === 'UNO_REACTION_WINDOW' &&
      state.unoReaction?.targetPlayerId === playerId
    ) {
      return closeUnoCatchWindow(nextState, nowFn);
    }

    return nextState;
  }

  return state;
}

export function catchMissedUno(
  state: GameState,
  catcherId: string,
  targetId: string,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (catcherId === targetId) return state;
  const target = state.players.find((p) => p.id === targetId);
  const catcher = state.players.find((p) => p.id === catcherId);
  const targetHand = state.hands[targetId] ?? [];

  if (!target || !catcher || targetHand.length !== 1 || !target.unoVulnerable || target.unoDeclared) {
    return state;
  }

  let working = drawPenaltyCards(state, targetId, 2, rng, nowFn);
  working = {
    ...working,
    players: updatePlayer(working.players, targetId, (p) => ({
      ...p,
      unoVulnerable: false,
      unoDeclared: false,
      unoPreDeclared: false,
    })),
  };
  working = {
    ...working,
    players: incrementPlayerStat(working.players, targetId, { unoPenalties: 1 }),
  };
  working = {
    ...working,
    players: incrementPlayerStat(working.players, catcherId, { missedUnoCaught: 1 }),
    lastActionNotice: {
      id: `notice-${nowMs}-uno-catch`,
      kind: 'uno_penalty',
      actorId: catcherId,
      targetId,
      count: 2,
    },
    logs: appendLog(
      working,
      {
        type: 'uno_catch',
        actorId: catcherId,
        targetId,
        messageKey: 'log.caught_uno',
        params: { catcher: catcher.name, target: target.name },
        fallbackText: `${catcher.name} caught ${target.name} without UNO! ${target.name} draws 2 cards.`,
      },
      nowMs
    ),
  };

  if (working.phase === 'UNO_REACTION_WINDOW') {
    return closeUnoCatchWindow(working, nowFn);
  }

  return {
    ...working,
    stateVersion: working.stateVersion + 1,
  };
}

export function closeUnoCatchWindow(state: GameState, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'UNO_REACTION_WINDOW') return state;

  const cleared: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    unoReaction: null,
  };

  return resolvePostActionTransition(
    cleared,
    state.players[state.currentPlayerIndex]?.id ?? '',
    state.currentPlayerIndex,
    nowMs,
    { skipUnoWindow: true }
  );
}

export function swapHands(
  state: GameState,
  actorId: string,
  targetId: string,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (actorId === targetId) return state;
  const actor = state.players.find((p) => p.id === actorId);
  const target = state.players.find((p) => p.id === targetId);
  if (!actor || !target) return state;

  const actorHand = [...(state.hands[actorId] ?? [])];
  const targetHand = [...(state.hands[targetId] ?? [])];

  const nextHands = {
    ...state.hands,
    [actorId]: targetHand,
    [targetId]: actorHand,
  };

  let nextPlayers = syncPlayerUnoFlags(state.players, nextHands);
  // Reset UNO flags for swapped 1-card hands cleanly: a player receiving a 1-card hand must be marked vulnerable unless predeclared? Safer: mark 1-card swapped hand unoDeclared=false, unoVulnerable=false until next action, or unoVulnerable=true if they didn't declare! Let's set unoDeclared=false, unoVulnerable=false on newly swapped hands so no unfair instant penalty happens.
  nextPlayers = nextPlayers.map((p) =>
    p.id === actorId || p.id === targetId
      ? { ...p, unoDeclared: false, unoVulnerable: (nextHands[p.id]?.length ?? 0) === 1 }
      : p
  );

  const actorIdx = nextPlayers.findIndex((p) => p.id === actorId);
  const nextIdx = getNextPlayerIndex(nextPlayers.length, actorIdx, state.direction, 1);

  const updated: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    hands: nextHands,
    players: nextPlayers,
    pendingSwapSelection: null,
    lastActionNotice: {
      id: `notice-${nowMs}-swap`,
      kind: 'swap',
      actorId,
      targetId,
    },
    logs: appendLog(
      state,
      {
        type: 'swap',
        actorId,
        targetId,
        messageKey: 'log.swapped_hands',
        params: { actor: actor.name, target: target.name },
        fallbackText: `${actor.name} swapped hands with ${target.name} (7 rule).`,
      },
      nowMs
    ),
  };

  return resolvePostActionTransition(updated, actorId, nextIdx, nowMs);
}

export function rotateHands(
  state: GameState,
  actorId: string,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  const n = state.players.length;
  const nextHands: Record<string, Card[]> = {};

  for (let i = 0; i < n; i++) {
    const giver = state.players[i];
    const receiverIdx = getNextPlayerIndex(n, i, state.direction, 1);
    const receiver = state.players[receiverIdx];
    nextHands[receiver.id] = [...(state.hands[giver.id] ?? [])];
  }

  let nextPlayers = syncPlayerUnoFlags(state.players, nextHands);
  nextPlayers = nextPlayers.map((p) => ({
    ...p,
    unoDeclared: false,
    unoVulnerable: (nextHands[p.id]?.length ?? 0) === 1,
    unoPreDeclared: false,
  }));

  const actor = state.players.find((p) => p.id === actorId);

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    hands: nextHands,
    players: nextPlayers,
    lastActionNotice: {
      id: `notice-${nowMs}-rotate`,
      kind: 'rotate',
      actorId,
    },
    logs: appendLog(
      state,
      {
        type: 'rotate',
        actorId,
        messageKey: 'log.rotated_hands',
        params: { player: actor?.name ?? '' },
        fallbackText: 'All hands rotated in play direction (0 rule).',
      },
      nowMs
    ),
  };
}

export function resolveJumpIn(
  state: GameState,
  playerId: string,
  cardId: string,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'JUMP_IN_REACTION_WINDOW' || !state.jumpInWindow) {
    return state;
  }

  const hand = state.hands[playerId] ?? [];
  const card = hand.find((c) => c.id === cardId);
  if (!card || !isExactJumpInMatch(card, state.jumpInWindow.topCard)) {
    return state;
  }

  const jumperIdx = state.players.findIndex((p) => p.id === playerId);
  if (jumperIdx === -1) return state;

  const jumper = state.players[jumperIdx];
  const newHand = hand.filter((c) => c.id !== cardId);
  let nextPlayers = closeAnyOpenUnoVulnerability(state.players);
  nextPlayers = incrementPlayerStat(nextPlayers, playerId, {
    cardsPlayed: 1,
    actionCardsPlayed: card.type !== 'number' ? 1 : 0,
    reverseCardsPlayed: card.type === 'reverse' ? 1 : 0,
  });

  if (newHand.length === 1) {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: p.unoPreDeclared,
      unoVulnerable: !p.unoPreDeclared,
      unoPreDeclared: false,
    }));
  } else {
    nextPlayers = updatePlayer(nextPlayers, playerId, (p) => ({
      ...p,
      unoDeclared: false,
      unoVulnerable: false,
      unoPreDeclared: false,
    }));
  }

  const jumpedState: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    currentPlayerIndex: jumperIdx,
    players: nextPlayers,
    hands: { ...state.hands, [playerId]: newHand },
    discardPile: [...state.discardPile, card],
    jumpInWindow: null,
    consecutivePassesWithoutProgress: 0,
    lastActionNotice: {
      id: `notice-${nowMs}-jumpin`,
      kind: 'jump_in',
      actorId: playerId,
    },
    logs: appendLog(
      state,
      {
        type: 'jump_in',
        actorId: playerId,
        messageKey: 'log.jump_in',
        params: { player: jumper.name, card: formatCardLabel(card) },
        fallbackText: `${jumper.name} jumped in with ${formatCardLabel(card)}!`,
      },
      nowMs
    ),
  };

  return applyCardEffect(jumpedState, card, jumperIdx, undefined, rng, nowFn);
}

export function closeJumpInWindow(state: GameState, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase !== 'JUMP_IN_REACTION_WINDOW') return state;

  const cleared: GameState = {
    ...state,
    stateVersion: state.stateVersion + 1,
    jumpInWindow: null,
  };

  return enterPlayerTurn(cleared, cleared.currentPlayerIndex, nowMs);
}

export function handleTurnTimeout(
  state: GameState,
  rng: RngFn = cryptoRandomInt,
  nowFn?: NowFn
): GameState {
  const current = state.players[state.currentPlayerIndex];
  if (!current) return state;

  switch (state.phase) {
    case 'WAITING_FOR_TURN':
      return drawCard(state, current.id, rng, nowFn);

    case 'WAITING_FOR_DRAWN_CARD_DECISION': {
      if (state.settings.houseRules.enabled && state.settings.houseRules.forcePlayDrawn && state.newlyDrawnCardId) {
        const hand = state.hands[current.id] ?? [];
        const card = hand.find((c) => c.id === state.newlyDrawnCardId);
        if (card) {
          return playCard(state, current.id, card.id, { declaredColor: 'red' }, rng, nowFn);
        }
      }
      return passTurn(state, current.id, nowFn);
    }

    case 'WAITING_FOR_COLOR_SELECTION': {
      const hand = state.hands[current.id] ?? [];
      const firstColored = hand.find((c) => c.color !== null);
      const color = firstColored?.color ?? 'red';
      return selectWildColor(state, current.id, color, rng, nowFn);
    }

    case 'WAITING_FOR_SWAP_SELECTION': {
      const others = state.players.filter((p) => p.id !== current.id);
      if (others.length === 0) return state;
      const fewest = others.reduce((best, p) =>
        (state.hands[p.id]?.length ?? 99) < (state.hands[best.id]?.length ?? 99) ? p : best
      );
      return swapHands(state, current.id, fewest.id, nowFn);
    }

    case 'WAITING_FOR_CHALLENGE':
      return resolveDrawFourChallenge(state, current.id, 'accept', rng, nowFn);

    case 'WAITING_FOR_STACK_RESPONSE':
      return resolvePendingPenalty(state, rng, nowFn);

    case 'UNO_REACTION_WINDOW':
      return closeUnoCatchWindow(state, nowFn);

    case 'JUMP_IN_REACTION_WINDOW':
      return closeJumpInWindow(state, nowFn);

    default:
      return state;
  }
}

export function handleMatchTimeout(state: GameState, nowFn?: NowFn): GameState {
  const nowMs = nowDefault(nowFn);
  if (state.phase === 'MATCH_RESULTS') return state;

  const isLowest = state.settings.scoringMethod === 'alternative_lowest';
  // Rank players by cumulative score, then rounds won, then fewest remaining cards in hand
  const ranked = [...state.players].sort((a, b) => {
    const scoreDiff = isLowest ? a.score - b.score : b.score - a.score;
    if (scoreDiff !== 0) return scoreDiff;
    if (b.roundsWon !== a.roundsWon) return b.roundsWon - a.roundsWon;
    const aCards = state.hands[a.id]?.length ?? 0;
    const bCards = state.hands[b.id]?.length ?? 0;
    return aCards - bCards;
  });

  const best = ranked[0];
  const bestCards = best ? (state.hands[best.id]?.length ?? 0) : 0;
  const winnerIds = best
    ? ranked
        .filter(
          (p) =>
            p.score === best.score &&
            p.roundsWon === best.roundsWon &&
            (state.hands[p.id]?.length ?? 0) === bestCards
        )
        .map((p) => p.id)
    : [];

  return {
    ...state,
    stateVersion: state.stateVersion + 1,
    phase: 'MATCH_RESULTS',
    matchRemainingMs: 0,
    winnerIds,
    pendingPenalty: null,
    pendingChallenge: null,
    pendingColorSelection: null,
    pendingSwapSelection: null,
    unoReaction: null,
    jumpInWindow: null,
    handoverTargetPlayerId: null,
    logs: appendLog(
      state,
      {
        type: 'match_end',
        messageKey: 'log.match_timeout',
        params: {
          winners: state.players
            .filter((p) => winnerIds.includes(p.id))
            .map((p) => p.name)
            .join(', '),
        },
        fallbackText: 'Match timer expired! Final standings determined.',
      },
      nowMs
    ),
  };
}
