import { CARD_COLORS } from '@/game-engine/deck';
import type {
  AIObservation,
  Card,
  CardColor,
  GameAction,
  RngFn,
} from '@/game-engine/types';
import type { PersonalityWeights } from '../personalities';

export function pickDominantColor(hand: readonly Card[], rng: RngFn): CardColor {
  const counts: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of hand) {
    if (c.color) counts[c.color]++;
  }
  const bestCount = Math.max(...Object.values(counts));
  if (bestCount === 0) {
    return CARD_COLORS[rng(CARD_COLORS.length)];
  }
  const topColors = CARD_COLORS.filter((c) => counts[c] === bestCount);
  return topColors[rng(topColors.length)];
}

export function decideEasyMove(
  obs: AIObservation,
  weights: PersonalityWeights,
  rng: RngFn
): GameAction[] {
  const actions: GameAction[] = [];

  // Occasionally catch vulnerable UNO
  if (obs.unoReaction) {
    if (rng(100) < Math.round(weights.catchUnoProbability * 55)) {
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
    const color = rng(100) < 60 ? pickDominantColor(obs.myHand, rng) : CARD_COLORS[rng(4)];
    actions.push({ type: 'SELECT_WILD_COLOR', playerId: obs.aiPlayerId, color });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_SWAP_SELECTION') {
    const others = obs.players.filter((p) => p.id !== obs.aiPlayerId);
    const target = others[rng(others.length)];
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
    const doChallenge = rng(100) < Math.round(weights.challengeTendency * 45);
    actions.push({
      type: 'RESPOND_CHALLENGE',
      playerId: obs.aiPlayerId,
      decision: doChallenge ? 'challenge' : 'accept',
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_STACK_RESPONSE') {
    if (obs.playableCardIds.length > 0) {
      const cardId = obs.playableCardIds[rng(obs.playableCardIds.length)];
      const card = obs.myHand.find((c) => c.id === cardId);
      actions.push({
        type: 'PLAY_CARD',
        playerId: obs.aiPlayerId,
        cardId,
        declaredColor:
          card?.type === 'wild_draw_four' ? pickDominantColor(obs.myHand, rng) : undefined,
      });
    } else {
      actions.push({ type: 'ACCEPT_STACK_PENALTY', playerId: obs.aiPlayerId });
    }
    return actions;
  }

  if (obs.phase === 'JUMP_IN_REACTION_WINDOW') {
    if (obs.playableCardIds.length > 0 && rng(100) < 55) {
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

  // Normal turn
  const playable = obs.myHand.filter((c) => obs.playableCardIds.includes(c.id));
  if (playable.length === 0) {
    actions.push({ type: 'DRAW_CARD', playerId: obs.aiPlayerId });
    return actions;
  }

  // Easy AI picks a random playable card (mild preference for non-WD4)
  const nonWd4 = playable.filter((c) => c.type !== 'wild_draw_four');
  const pool = nonWd4.length > 0 && rng(100) < 75 ? nonWd4 : playable;
  const chosen = pool[rng(pool.length)];

  if (obs.myHand.length === 2 && rng(100) >= Math.round(weights.forgetUnoProbability * 250)) {
    actions.push({ type: 'DECLARE_UNO', playerId: obs.aiPlayerId });
  }

  actions.push({
    type: 'PLAY_CARD',
    playerId: obs.aiPlayerId,
    cardId: chosen.id,
    declaredColor:
      chosen.type === 'wild' || chosen.type === 'wild_draw_four'
        ? pickDominantColor(
            obs.myHand.filter((c) => c.id !== chosen.id),
            rng
          )
        : undefined,
  });

  return actions;
}
