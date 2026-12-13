import { CARD_COLORS, calculateCardPoints } from '@/game-engine/deck';
import { getNextPlayerIndex, isWildDrawFourLegal } from '@/game-engine/rules';
import type {
  AIObservation,
  Card,
  CardColor,
  GameAction,
  RngFn,
} from '@/game-engine/types';
import type { PersonalityWeights } from '../personalities';
import { pickDominantColor } from '../easy';

function findNextOpponent(obs: AIObservation) {
  const myIdx = obs.players.findIndex((p) => p.id === obs.aiPlayerId);
  if (myIdx === -1) return null;
  const nextIdx = getNextPlayerIndex(obs.players.length, myIdx, obs.direction, 1);
  return obs.players[nextIdx] ?? null;
}

function findLowestCardPlayer(obs: AIObservation) {
  const others = obs.players.filter((p) => p.id !== obs.aiPlayerId);
  if (others.length === 0) return null;
  return others.reduce((min, p) => (p.cardCount < min.cardCount ? p : min));
}

function findMultiPlayCombo(obs: AIObservation, playable: Card[]): Card[] | null {
  if (!obs.settings.houseRules.enabled || !obs.settings.houseRules.multipleCardPlay) {
    return null;
  }
  const byKey = new Map<string, Card[]>();
  for (const card of obs.myHand) {
    if (card.type === 'number' && card.color !== null && card.value !== null) {
      const key = `${card.color}-${card.value}`;
      const list = byKey.get(key) ?? [];
      list.push(card);
      byKey.set(key, list);
    }
  }
  for (const group of byKey.values()) {
    if (group.length >= 2 && playable.some((p) => p.id === group[0].id)) {
      return group;
    }
  }
  return null;
}

export function decideMediumMove(
  obs: AIObservation,
  weights: PersonalityWeights,
  rng: RngFn
): GameAction[] {
  const actions: GameAction[] = [];

  if (obs.unoReaction) {
    if (rng(100) < Math.round(weights.catchUnoProbability * 95)) {
      actions.push({
        type: 'CATCH_UNO',
        catcherId: obs.aiPlayerId,
        targetId: obs.unoReaction.targetPlayerId,
      });
    } else {
      actions.push({ type: 'CLOSE_UNO_WINDOW' });
    }
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_COLOR_SELECTION') {
    actions.push({
      type: 'SELECT_WILD_COLOR',
      playerId: obs.aiPlayerId,
      color: pickDominantColor(obs.myHand, rng),
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_SWAP_SELECTION') {
    const target = findLowestCardPlayer(obs);
    if (target) {
      actions.push({
        type: 'SELECT_SWAP_TARGET',
        playerId: obs.aiPlayerId,
        targetPlayerId: target.id,
      });
    }
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_CHALLENGE') {
    const offender = obs.players.find((p) => p.id === obs.pendingChallenge?.offenderId);
    const offenderCards = offender?.cardCount ?? 7;
    // More likely to challenge if offender has many cards (higher chance they had matching color) or is about to win
    const baseProb = offenderCards >= 5 ? 0.52 : offenderCards <= 1 ? 0.7 : 0.28;
    const adjusted = baseProb * weights.challengeTendency * 1.4;
    actions.push({
      type: 'RESPOND_CHALLENGE',
      playerId: obs.aiPlayerId,
      decision: rng(100) < Math.round(adjusted * 100) ? 'challenge' : 'accept',
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_STACK_RESPONSE') {
    if (obs.playableCardIds.length > 0) {
      const card = obs.myHand.find((c) => c.id === obs.playableCardIds[0])!;
      actions.push({
        type: 'PLAY_CARD',
        playerId: obs.aiPlayerId,
        cardId: card.id,
        declaredColor:
          card.type === 'wild_draw_four' ? pickDominantColor(obs.myHand, rng) : undefined,
      });
    } else {
      actions.push({ type: 'ACCEPT_STACK_PENALTY', playerId: obs.aiPlayerId });
    }
    return actions;
  }

  if (obs.phase === 'JUMP_IN_REACTION_WINDOW') {
    if (obs.playableCardIds.length > 0) {
      actions.push({
        type: 'JUMP_IN',
        playerId: obs.aiPlayerId,
        cardId: obs.playableCardIds[0],
      });
    } else {
      actions.push({ type: 'CLOSE_JUMP_IN_WINDOW' });
    }
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_DRAWN_CARD_DECISION') {
    if (obs.newlyDrawnCardId && obs.playableCardIds.includes(obs.newlyDrawnCardId)) {
      const card = obs.myHand.find((c) => c.id === obs.newlyDrawnCardId);
      actions.push({
        type: 'PLAY_CARD',
        playerId: obs.aiPlayerId,
        cardId: obs.newlyDrawnCardId,
        declaredColor:
          card && (card.type === 'wild' || card.type === 'wild_draw_four')
            ? pickDominantColor(obs.myHand, rng)
            : undefined,
      });
    } else {
      actions.push({ type: 'PASS_TURN', playerId: obs.aiPlayerId });
    }
    return actions;
  }

  const playable = obs.myHand.filter((c) => obs.playableCardIds.includes(c.id));
  if (playable.length === 0) {
    actions.push({ type: 'DRAW_CARD', playerId: obs.aiPlayerId });
    return actions;
  }

  // Check multi-card play combo first
  const combo = findMultiPlayCombo(obs, playable);
  if (combo && combo.length >= 2) {
    if (obs.myHand.length - combo.length === 1) {
      actions.push({ type: 'DECLARE_UNO', playerId: obs.aiPlayerId });
    }
    actions.push({
      type: 'PLAY_MULTIPLE_CARDS',
      playerId: obs.aiPlayerId,
      cardIds: combo.map((c) => c.id),
    });
    return actions;
  }

  // Count colors in hand
  const colorFreq: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of obs.myHand) {
    if (c.color) colorFreq[c.color]++;
  }

  const nextPlayer = findNextOpponent(obs);
  const nextIsThreat = (nextPlayer?.cardCount ?? 7) <= 2;
  const wd4Legal = isWildDrawFourLegal(obs.myHand, obs.activeColor);

  let bestCard = playable[0];
  let bestScore = -Infinity;

  for (const card of playable) {
    let score = calculateCardPoints(card) * 0.4 * weights.pointDumpWeight;

    // Prefer dominant color in hand
    if (card.color) {
      score += colorFreq[card.color] * 3.5;
    }

    // Preserve Wilds unless necessary or shedding final cards
    if (card.type === 'wild') {
      score -= 12 * weights.defenseWeight;
      if (obs.myHand.length <= 2) score += 16;
    }

    if (card.type === 'wild_draw_four') {
      if (!wd4Legal) {
        score -= 22 - weights.bluffTendency * 15;
      } else {
        score -= 8 * weights.defenseWeight;
      }
      if (nextIsThreat) score += 20 * weights.aggressionWeight;
    }

    if (card.type === 'draw_two' || card.type === 'skip') {
      score += nextIsThreat ? 22 * weights.aggressionWeight : 4 * weights.aggressionWeight;
    }

    if (card.type === 'reverse') {
      if (obs.players.length === 2) {
        score += 14 * weights.aggressionWeight;
      } else {
        score += nextIsThreat ? 12 * weights.aggressionWeight : 2;
      }
    }

    // Small noise
    score += ((rng(100) / 100) - 0.5) * 8 * weights.noiseFactor;

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  if (obs.myHand.length === 2 && rng(100) >= Math.round(weights.forgetUnoProbability * 100)) {
    actions.push({ type: 'DECLARE_UNO', playerId: obs.aiPlayerId });
  }

  const remainingHand = obs.myHand.filter((c) => c.id !== bestCard.id);
  const chosenColor =
    bestCard.type === 'wild' || bestCard.type === 'wild_draw_four'
      ? pickDominantColor(remainingHand, rng)
      : undefined;

  actions.push({
    type: 'PLAY_CARD',
    playerId: obs.aiPlayerId,
    cardId: bestCard.id,
    declaredColor: chosenColor,
  });

  // Fallback color validity
  if (
    (bestCard.type === 'wild' || bestCard.type === 'wild_draw_four') &&
    !CARD_COLORS.includes(chosenColor!)
  ) {
    actions[actions.length - 1] = {
      type: 'PLAY_CARD',
      playerId: obs.aiPlayerId,
      cardId: bestCard.id,
      declaredColor: 'red',
    };
  }

  return actions;
}
