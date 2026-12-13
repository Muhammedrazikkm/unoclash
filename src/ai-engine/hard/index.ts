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

interface PublicCardAnalysis {
  discardedByColor: Record<CardColor, number>;
  remainingByColorEstimate: Record<CardColor, number>;
  remainingWildsEstimate: number;
}

function analyzePublicDiscardHistory(obs: AIObservation): PublicCardAnalysis {
  const discardedByColor: Record<CardColor, number> = {
    red: 0,
    blue: 0,
    green: 0,
    yellow: 0,
  };
  let discardedWilds = 0;

  for (const c of obs.discardHistory) {
    if (c.color) discardedByColor[c.color]++;
    else discardedWilds++;
  }
  for (const c of obs.myHand) {
    if (c.color) discardedByColor[c.color]++;
    else discardedWilds++;
  }

  // Each color has 25 cards in a 108-card deck; 8 total wilds
  const remainingByColorEstimate: Record<CardColor, number> = {
    red: Math.max(0, 25 - discardedByColor.red),
    blue: Math.max(0, 25 - discardedByColor.blue),
    green: Math.max(0, 25 - discardedByColor.green),
    yellow: Math.max(0, 25 - discardedByColor.yellow),
  };

  return {
    discardedByColor,
    remainingByColorEstimate,
    remainingWildsEstimate: Math.max(0, 8 - discardedWilds),
  };
}

function chooseStrategicWildColor(
  hand: readonly Card[],
  analysis: PublicCardAnalysis,
  obs: AIObservation
): CardColor {
  const myColors: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  const myColorPoints: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };

  for (const c of hand) {
    if (c.color) {
      myColors[c.color]++;
      myColorPoints[c.color] += calculateCardPoints(c);
    }
  }

  // Prefer color where we hold many cards AND fewer remain in opponents' pool (harder for them to match!)
  let bestColor: CardColor = 'red';
  let bestScore = -Infinity;
  const maxThreat = Math.min(...obs.players.filter((p) => p.id !== obs.aiPlayerId).map((p) => p.cardCount));

  for (const color of CARD_COLORS) {
    const scarcityBonus = (25 - analysis.remainingByColorEstimate[color]) * 0.45;
    const score =
      myColors[color] * 10 +
      myColorPoints[color] * 0.25 +
      scarcityBonus * (maxThreat <= 2 ? 1.5 : 1);
    if (score > bestScore) {
      bestScore = score;
      bestColor = color;
    }
  }

  return bestColor;
}

export function decideHardMove(
  obs: AIObservation,
  weights: PersonalityWeights,
  rng: RngFn
): GameAction[] {
  const actions: GameAction[] = [];
  const analysis = analyzePublicDiscardHistory(obs);

  // Always catch missed UNO immediately unless unpredictable personality
  if (obs.unoReaction) {
    if (rng(100) < Math.round(weights.catchUnoProbability * 100)) {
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
      color: chooseStrategicWildColor(obs.myHand, analysis, obs),
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_SWAP_SELECTION') {
    const others = obs.players.filter((p) => p.id !== obs.aiPlayerId);
    // Swap with player who has fewest cards (or if we have fewer, the one with next fewest)
    const target = others.reduce((best, p) => (p.cardCount < best.cardCount ? p : best));
    actions.push({
      type: 'SELECT_SWAP_TARGET',
      playerId: obs.aiPlayerId,
      targetPlayerId: target.id,
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_CHALLENGE') {
    const challenge = obs.pendingChallenge!;
    const offender = obs.players.find((p) => p.id === challenge.offenderId);
    const offenderCount = offender?.cardCount ?? 7;

    // Estimate probability offender held previousActiveColor using remaining unknown pool
    const totalUnknown =
      CARD_COLORS.reduce((acc, c) => acc + analysis.remainingByColorEstimate[c], 0) +
      analysis.remainingWildsEstimate;
    const prevColorRemaining = analysis.remainingByColorEstimate[challenge.previousActiveColor];
    const pSingleNotPrev =
      totalUnknown > 0 ? Math.max(0, 1 - prevColorRemaining / totalUnknown) : 0.75;
    const pNoPrevColor = Math.pow(pSingleNotPrev, Math.max(1, offenderCount));
    const pBluff = 1 - pNoPrevColor;

    // Expected penalty: challenge gives 0 if bluff, 6 if honest; accept gives 4.
    // Challenge is +EV when pBluff > 2/6 = 0.333 (or always challenge if offender emptied hand!)
    const mustStopWin = offenderCount === 0;
    const threshold = 0.36 / Math.max(0.6, weights.challengeTendency * 1.3);
    const shouldChallenge = mustStopWin || pBluff >= threshold;

    actions.push({
      type: 'RESPOND_CHALLENGE',
      playerId: obs.aiPlayerId,
      decision: shouldChallenge ? 'challenge' : 'accept',
    });
    return actions;
  }

  if (obs.phase === 'WAITING_FOR_STACK_RESPONSE') {
    if (obs.playableCardIds.length > 0) {
      // Prefer Draw Two over Wild Draw Four when stacking so we save Wild Draw Four
      const playableStack = obs.myHand.filter((c) => obs.playableCardIds.includes(c.id));
      const d2 = playableStack.find((c) => c.type === 'draw_two');
      const chosen = d2 ?? playableStack[0];
      actions.push({
        type: 'PLAY_CARD',
        playerId: obs.aiPlayerId,
        cardId: chosen.id,
        declaredColor:
          chosen.type === 'wild_draw_four'
            ? chooseStrategicWildColor(
                obs.myHand.filter((c) => c.id !== chosen.id),
                analysis,
                obs
              )
            : undefined,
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
      const card = obs.myHand.find((c) => c.id === obs.newlyDrawnCardId)!;
      actions.push({
        type: 'PLAY_CARD',
        playerId: obs.aiPlayerId,
        cardId: card.id,
        declaredColor:
          card.type === 'wild' || card.type === 'wild_draw_four'
            ? chooseStrategicWildColor(
                obs.myHand.filter((c) => c.id !== card.id),
                analysis,
                obs
              )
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

  // Check multiple-card play opportunity first if enabled
  if (obs.settings.houseRules.enabled && obs.settings.houseRules.multipleCardPlay) {
    const groups = new Map<string, Card[]>();
    for (const c of obs.myHand) {
      if (c.type === 'number' && c.color && c.value !== null) {
        const key = `${c.color}-${c.value}`;
        const list = groups.get(key) ?? [];
        list.push(c);
        groups.set(key, list);
      }
    }
    let bestGroup: Card[] | null = null;
    for (const g of groups.values()) {
      if (g.length >= 2 && playable.some((p) => p.id === g[0].id)) {
        if (!bestGroup || g.length > bestGroup.length) bestGroup = g;
      }
    }
    if (bestGroup) {
      if (obs.myHand.length - bestGroup.length === 1) {
        actions.push({ type: 'DECLARE_UNO', playerId: obs.aiPlayerId });
      }
      actions.push({
        type: 'PLAY_MULTIPLE_CARDS',
        playerId: obs.aiPlayerId,
        cardIds: bestGroup.map((c) => c.id),
      });
      return actions;
    }
  }

  const myIdx = obs.players.findIndex((p) => p.id === obs.aiPlayerId);
  const n = obs.players.length;
  const nextPlayer = obs.players[getNextPlayerIndex(n, myIdx, obs.direction, 1)];
  const prevPlayer = obs.players[getNextPlayerIndex(n, myIdx, obs.direction, -1)];
  const nextNextPlayer = obs.players[getNextPlayerIndex(n, myIdx, obs.direction, 2)];

  const nextDanger = (nextPlayer?.cardCount ?? 7) <= 2;
  const nextOneCard = (nextPlayer?.cardCount ?? 7) === 1;
  const prevDanger = (prevPlayer?.cardCount ?? 7) <= 2;
  const wd4Legal = isWildDrawFourLegal(obs.myHand, obs.activeColor);

  const colorCounts: Record<CardColor, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
  for (const c of obs.myHand) {
    if (c.color) colorCounts[c.color]++;
  }

  // Evaluate every candidate move with bounded lookahead heuristic
  let bestCard = playable[0];
  let bestScore = -Infinity;

  for (const card of playable) {
    let score = 0;
    const remaining = obs.myHand.filter((c) => c.id !== card.id);
    const pts = calculateCardPoints(card);

    // Winning move always top priority!
    if (remaining.length === 0) {
      if (card.type === 'wild_draw_four' && !wd4Legal && !obs.settings.houseRules.noBluffing) {
        // Slightly risky if challenged on last card, still very high if no legal alternative
        score += 450;
      } else {
        score += 1000;
      }
    }

    // Shed high points when opponents are low
    const anyOpponentLow = obs.players.some((p) => p.id !== obs.aiPlayerId && p.cardCount <= 2);
    score += pts * (anyOpponentLow ? 0.65 : 0.35) * weights.pointDumpWeight;

    // Color continuity: prefer color we still have follow-ups for
    if (card.color) {
      const remainingSameColor = remaining.filter((c) => c.color === card.color).length;
      score += remainingSameColor * 5.5;
      // Bonus if color is scarce in remaining deck (harder for opponents)
      score += (25 - analysis.remainingByColorEstimate[card.color]) * 0.3;
      if (card.color !== obs.activeColor && colorCounts[card.color] > colorCounts[obs.activeColor]) {
        score += 7; // Smart color switch
      }
    }

    // Threat mitigation against next player
    if (card.type === 'draw_two') {
      if (nextOneCard) score += 55 * weights.aggressionWeight;
      else if (nextDanger) score += 32 * weights.aggressionWeight;
      else score += 5 * weights.aggressionWeight;
    }

    if (card.type === 'skip') {
      if (nextOneCard) score += 50 * weights.aggressionWeight;
      else if (nextDanger) score += 26 * weights.aggressionWeight;
      // Avoid skipping a safe player into a 1-card nextNextPlayer!
      if ((nextNextPlayer?.cardCount ?? 7) === 1 && (nextPlayer?.cardCount ?? 7) > 2) {
        score -= 22;
      }
    }

    if (card.type === 'reverse') {
      if (n === 2) {
        score += 22 * weights.aggressionWeight; // acts as skip -> extra turn!
      } else {
        if (nextDanger && !prevDanger) score += 28 * weights.aggressionWeight;
        if (prevDanger && !nextDanger) score -= 24;
      }
    }

    if (card.type === 'wild') {
      score -= 14 * weights.defenseWeight;
      if (remaining.length <= 2) score += 18;
    }

    if (card.type === 'wild_draw_four') {
      if (!wd4Legal) {
        score -= 38 - weights.bluffTendency * 18;
      } else {
        score -= 6 * weights.defenseWeight;
      }
      if (nextOneCard) score += 52 * weights.aggressionWeight;
    }

    // Seven-Zero awareness
    if (obs.settings.houseRules.enabled && obs.settings.houseRules.sevenZero) {
      const minOtherCount = Math.min(
        ...obs.players.filter((p) => p.id !== obs.aiPlayerId).map((p) => p.cardCount)
      );
      if (card.type === 'number' && card.value === 7) {
        const diff = remaining.length - minOtherCount;
        score += diff * 12; // Huge bonus if we have many cards and someone has few!
      }
    }

    score += ((rng(100) / 100) - 0.5) * 3 * weights.noiseFactor;

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  // Hard AI almost never forgets UNO
  if (obs.myHand.length === 2 && rng(100) >= Math.round(weights.forgetUnoProbability * 30)) {
    actions.push({ type: 'DECLARE_UNO', playerId: obs.aiPlayerId });
  }

  const remaining = obs.myHand.filter((c) => c.id !== bestCard.id);
  const declaredColor =
    bestCard.type === 'wild' || bestCard.type === 'wild_draw_four'
      ? chooseStrategicWildColor(remaining, analysis, obs)
      : undefined;

  actions.push({
    type: 'PLAY_CARD',
    playerId: obs.aiPlayerId,
    cardId: bestCard.id,
    declaredColor,
  });

  return actions;
}
