import { describe, expect, it } from 'vitest';
import {
  CARD_COLORS,
  DEFAULT_CLASSIC_HOUSE_RULES,
  calculateCardPoints,
  calculateHandPoints,
  canPlayCard,
  catchMissedUno,
  closeUnoCatchWindow,
  completeHandover,
  createDeck,
  createPlayerView,
  createSeededRng,
  declareUno,
  deserializeGame,
  dispatchGameAction,
  drawCard,
  handleMatchTimeout,
  initializeMatch,
  isWildDrawFourLegal,
  needsPassAndPlayHandover,
  passTurn,
  pauseGame,
  playCard,
  playMultipleCards,
  resolveDrawFourChallenge,
  resolveOpeningCard,
  restartMatch,
  restartRound,
  resumeGame,
  selectDealer,
  selectOpeningCard,
  selectWildColor,
  serializeGame,
  shuffleDeck,
  swapHands,
  validateGameInvariants,
  validateHouseRulesCompatibility,
  validateSavedGame,
} from '@/game-engine';
import type { Card, GameState, MatchConfig, PlayerConfig } from '@/game-engine/types';

function makePlayers(count: number, allHuman = false): PlayerConfig[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatarId: 'av-fox',
    isAI: allHuman ? false : i > 0,
    aiDifficulty: 'medium',
    aiPersonality: 'balanced',
  }));
}

function makeConfig(overrides?: Partial<MatchConfig['settings']> & { count?: number; allHuman?: boolean }): MatchConfig {
  const count = overrides?.count ?? 4;
  return {
    players: makePlayers(count, overrides?.allHuman ?? true),
    seed: 12345,
    settings: {
      mode: 'single',
      format: 'single_round',
      scoringMethod: 'winner_awarded',
      totalRounds: 1,
      targetScore: 500,
      turnTimerSeconds: null,
      aiSpeed: 'fast',
      unoReactionWindowMs: 0,
      houseRules: { ...DEFAULT_CLASSIC_HOUSE_RULES },
      enableTiebreakerRound: true,
      ...overrides,
    },
  };
}

function makeSimpleState(count = 3): GameState {
  const state = initializeMatch(makeConfig({ count, allHuman: true }), createSeededRng(42), () => 1000);
  // Ensure clean deterministic starting state in WAITING_FOR_TURN for tests
  return {
    ...state,
    phase: 'WAITING_FOR_TURN',
    handoverTargetPlayerId: null,
    pendingColorSelection: null,
    pendingChallenge: null,
    pendingPenalty: null,
    unoReaction: null,
    currentPlayerIndex: 0,
    direction: 1,
    activeColor: 'red',
    discardPile: [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }],
  };
}

describe('Deck & Points', () => {
  it('generates exactly 108 unique cards with official distribution', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(108);
    const ids = new Set(deck.map((c) => c.id));
    expect(ids.size).toBe(108);

    const numbers = deck.filter((c) => c.type === 'number');
    expect(numbers).toHaveLength(76);

    for (const color of CARD_COLORS) {
      const zeros = numbers.filter((c) => c.color === color && c.value === 0);
      expect(zeros).toHaveLength(1);
      for (let v = 1; v <= 9; v++) {
        expect(numbers.filter((c) => c.color === color && c.value === v)).toHaveLength(2);
      }
      expect(deck.filter((c) => c.color === color && c.type === 'skip')).toHaveLength(2);
      expect(deck.filter((c) => c.color === color && c.type === 'reverse')).toHaveLength(2);
      expect(deck.filter((c) => c.color === color && c.type === 'draw_two')).toHaveLength(2);
    }

    expect(deck.filter((c) => c.type === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.type === 'wild_draw_four')).toHaveLength(4);
  });

  it('shuffles deterministically with seeded RNG without losing cards', () => {
    const deck = createDeck();
    const s1 = shuffleDeck(deck, createSeededRng(99));
    const s2 = shuffleDeck(deck, createSeededRng(99));
    expect(s1.map((c) => c.id)).toEqual(s2.map((c) => c.id));
    expect(new Set(s1.map((c) => c.id)).size).toBe(108);
  });

  it('calculates card and hand points accurately', () => {
    expect(calculateCardPoints({ type: 'number', value: 0 })).toBe(0);
    expect(calculateCardPoints({ type: 'number', value: 9 })).toBe(9);
    expect(calculateCardPoints({ type: 'skip', value: null })).toBe(20);
    expect(calculateCardPoints({ type: 'reverse', value: null })).toBe(20);
    expect(calculateCardPoints({ type: 'draw_two', value: null })).toBe(20);
    expect(calculateCardPoints({ type: 'wild', value: null })).toBe(50);
    expect(calculateCardPoints({ type: 'wild_draw_four', value: null })).toBe(50);

    const sample: Card[] = [
      { id: 'a', type: 'number', color: 'red', value: 5, points: 5 },
      { id: 'b', type: 'skip', color: 'blue', value: null, points: 20 },
      { id: 'c', type: 'wild', color: null, value: null, points: 50 },
    ];
    expect(calculateHandPoints(sample)).toBe(75);
  });
});

describe('Dealer & Opening Card Rules', () => {
  it('selects dealer by highest number (action/wild = 0, ties redraw)', () => {
    const players = makeSimpleState(3).players;
    const riggedDeck: Card[] = [
      { id: 'r1', type: 'wild', color: null, value: null, points: 50 }, // p1 -> 0
      { id: 'r2', type: 'number', color: 'red', value: 8, points: 8 }, // p2 -> 8
      { id: 'r3', type: 'number', color: 'blue', value: 8, points: 8 }, // p3 -> 8 (tie!)
      { id: 'r4', type: 'number', color: 'green', value: 2, points: 2 }, // p2 redraw -> 2
      { id: 'r5', type: 'number', color: 'yellow', value: 9, points: 9 }, // p3 redraw -> 9 (winner!)
    ];
    // Use identity rng so order stays rigged
    const identityRng = (max: number) => max - 1;
    const res = selectDealer(players, riggedDeck, identityRng);
    expect(res.dealerIndex).toBe(2);
    expect(res.draws.length).toBeGreaterThanOrEqual(5);
  });

  it('returns opening Wild Draw Four back to draw pile', () => {
    const drawPile: Card[] = [
      { id: 'wild_draw_four-1', type: 'wild_draw_four', color: null, value: null, points: 50 },
      { id: 'red-3-1', type: 'number', color: 'red', value: 3, points: 3 },
    ];
    const res = selectOpeningCard(drawPile, createSeededRng(7));
    expect(res.openingCard.type).not.toBe('wild_draw_four');
    expect(res.drawPile.length + res.discardPile.length).toBe(2);
  });

  it('handles opening Skip, Reverse, Draw Two, and Wild accurately', () => {
    const base = makeSimpleState(4);
    const dealerIdx = base.dealerIndex; // say 0..3

    const afterSkip = resolveOpeningCard(
      base,
      { id: 'red-skip-1', type: 'skip', color: 'red', value: null, points: 20 },
      2000
    );
    expect(afterSkip.currentPlayerIndex).toBe((dealerIdx + 2) % 4);

    const afterRev = resolveOpeningCard(
      base,
      { id: 'blue-reverse-1', type: 'reverse', color: 'blue', value: null, points: 20 },
      2000
    );
    expect(afterRev.direction).toBe(-1);
    expect(afterRev.currentPlayerIndex).toBe(dealerIdx);

    const leftIdx = (dealerIdx + 1) % 4;
    const leftId = base.players[leftIdx].id;
    const beforeCount = base.hands[leftId].length;
    const afterD2 = resolveOpeningCard(
      base,
      { id: 'green-draw_two-1', type: 'draw_two', color: 'green', value: null, points: 20 },
      2000
    );
    expect(afterD2.hands[leftId]).toHaveLength(beforeCount + 2);
    expect(afterD2.currentPlayerIndex).toBe((dealerIdx + 2) % 4);

    const afterWild = resolveOpeningCard(
      base,
      { id: 'wild-1', type: 'wild', color: null, value: null, points: 50 },
      2000
    );
    expect(afterWild.pendingColorSelection?.reason).toBe('opening_wild');
    expect(afterWild.pendingColorSelection?.playerId).toBe(leftId);
  });
});

describe('Classic Card Matching, Action Cards, and 2-Player Rules', () => {
  it('validates matching by color, number, and same action symbol only', () => {
    const state = makeSimpleState(3);
    state.activeColor = 'red';
    state.discardPile = [{ id: 'red-skip-1', type: 'skip', color: 'red', value: null, points: 20 }];
    state.hands.p1 = [
      { id: 'blue-skip-1', type: 'skip', color: 'blue', value: null, points: 20 },
      { id: 'blue-reverse-1', type: 'reverse', color: 'blue', value: null, points: 20 },
      { id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 },
    ];

    expect(canPlayCard(state, 'p1', state.hands.p1[0])).toBe(true); // Skip on Skip
    expect(canPlayCard(state, 'p1', state.hands.p1[1])).toBe(false); // Reverse on Skip invalid
    expect(canPlayCard(state, 'p1', state.hands.p1[2])).toBe(true); // Red on Red
  });

  it('treats Reverse as Skip in 2-player games', () => {
    const state = makeSimpleState(2);
    state.phase = 'WAITING_FOR_TURN';
    state.hands.p1 = [
      { id: 'red-reverse-1', type: 'reverse', color: 'red', value: null, points: 20 },
      { id: 'red-1-1', type: 'number', color: 'red', value: 1, points: 1 },
      { id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 },
    ];
    const next = playCard(state, 'p1', 'red-reverse-1', undefined, createSeededRng(1));
    expect(next.currentPlayerIndex).toBe(0); // p1 goes again!
  });

  it('enforces drawn-card-only restriction and passing rules', () => {
    const state = makeSimpleState(3);
    state.hands.p1 = [
      { id: 'red-1-1', type: 'number', color: 'red', value: 1, points: 1 },
      { id: 'blue-9-1', type: 'number', color: 'blue', value: 9, points: 9 },
    ];
    // Cannot pass before drawing
    const invalidPass = dispatchGameAction(state, { type: 'PASS_TURN', playerId: 'p1' });
    expect(invalidPass.error).toBeDefined();

    // Put a playable Red 8 on top of drawPile
    state.drawPile = [
      { id: 'red-8-1', type: 'number', color: 'red', value: 8, points: 8 },
      ...state.drawPile,
    ];
    const afterDraw = drawCard(state, 'p1', createSeededRng(1));
    expect(afterDraw.phase).toBe('WAITING_FOR_DRAWN_CARD_DECISION');
    expect(afterDraw.newlyDrawnCardId).toBe('red-8-1');

    // Old card red-1-1 CANNOT be played during drawn card decision
    expect(canPlayCard(afterDraw, 'p1', afterDraw.hands.p1[0])).toBe(false);
    // Newly drawn card red-8-1 CAN be played
    expect(canPlayCard(afterDraw, 'p1', afterDraw.hands.p1[2])).toBe(true);

    // Passing is now legal
    const afterPass = passTurn(afterDraw, 'p1');
    expect(afterPass.currentPlayerIndex).toBe(1);
    expect(afterPass.newlyDrawnCardId).toBeNull();
  });
});

describe('Wild Draw Four Legality & Challenge', () => {
  it('computes legality strictly based on matching activeColor', () => {
    const handLegal: Card[] = [
      { id: 'b5', type: 'number', color: 'blue', value: 5, points: 5 },
      { id: 'w1', type: 'wild', color: null, value: null, points: 50 },
      { id: 'wd4', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ];
    expect(isWildDrawFourLegal(handLegal, 'red')).toBe(true);

    const handIllegal: Card[] = [
      { id: 'r2', type: 'number', color: 'red', value: 2, points: 2 },
      { id: 'wd4', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ];
    expect(isWildDrawFourLegal(handIllegal, 'red')).toBe(false);
  });

  it('penalizes offender +4 on successful challenge and challenger +6 on failed challenge', () => {
    const state = makeSimpleState(3);
    state.activeColor = 'red';
    // Bluffing (has red card)
    state.hands.p1 = [
      { id: 'red-3-1', type: 'number', color: 'red', value: 3, points: 3 },
      { id: 'wild_draw_four-1', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ];
    const p2Start = state.hands.p2.length;

    const afterWd4Raw = playCard(state, 'p1', 'wild_draw_four-1', { declaredColor: 'blue' });
    expect(afterWd4Raw.phase).toBe('PLAYER_HANDOVER');
    const afterWd4 = completeHandover(afterWd4Raw, 'p2');
    expect(afterWd4.phase).toBe('WAITING_FOR_CHALLENGE');
    expect(afterWd4.pendingChallenge?.wasIllegalBluff).toBe(true);

    const afterWinChallenge = resolveDrawFourChallenge(afterWd4, 'p2', 'challenge');
    expect(afterWinChallenge.hands.p1).toHaveLength(5); // 1 + 4 penalty
    expect(afterWinChallenge.hands.p2).toHaveLength(p2Start);
    expect(afterWinChallenge.currentPlayerIndex).toBe(1); // p2 gets turn

    // Honest play (no red card)
    const honestState = makeSimpleState(3);
    honestState.activeColor = 'red';
    honestState.hands.p1 = [
      { id: 'blue-3-1', type: 'number', color: 'blue', value: 3, points: 3 },
      { id: 'wild_draw_four-2', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ];
    const p2HonestStart = honestState.hands.p2.length;
    const afterHonestWd4Raw = playCard(honestState, 'p1', 'wild_draw_four-2', {
      declaredColor: 'green',
    });
    const afterHonestWd4 = completeHandover(afterHonestWd4Raw, 'p2');
    const afterFailChallenge = resolveDrawFourChallenge(afterHonestWd4, 'p2', 'challenge');
    expect(afterFailChallenge.hands.p2).toHaveLength(p2HonestStart + 6);
    expect(afterFailChallenge.currentPlayerIndex).toBe(2); // p2 loses turn
  });

  it('continues game if final Wild Draw Four is challenged successfully', () => {
    const state = makeSimpleState(3);
    state.activeColor = 'red';
    state.hands.p1 = [
      { id: 'wild_draw_four-1', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ];
    const p2Before = state.hands.p2.length;
    const afterFinalWd4Raw = playCard(state, 'p1', 'wild_draw_four-1', { declaredColor: 'yellow' });
    const afterFinalWd4 = completeHandover(afterFinalWd4Raw, 'p2');
    expect(afterFinalWd4.phase).toBe('WAITING_FOR_CHALLENGE');

    const afterAccept = resolveDrawFourChallenge(afterFinalWd4, 'p2', 'accept');
    expect(afterAccept.phase).toBe('ROUND_RESULTS');
    expect(afterAccept.roundHistory[0].winnerId).toBe('p1');
    const p2Res = afterAccept.roundHistory[0].playerResults.find((r) => r.playerId === 'p2');
    expect(p2Res?.remainingCards).toHaveLength(p2Before + 4);
  });
});

describe('UNO Declaration, Catching, Reshuffle, and Scoring', () => {
  it('supports pre-UNO, catch penalty, and closing catch window', () => {
    const state = makeSimpleState(3);
    state.hands.p1 = [
      { id: 'red-1-1', type: 'number', color: 'red', value: 1, points: 1 },
      { id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 },
    ];
    // Pre-declare UNO then play
    const pre = declareUno(state, 'p1');
    const playedSafe = playCard(pre, 'p1', 'red-1-1');
    expect(playedSafe.players[0].unoDeclared).toBe(true);
    expect(playedSafe.players[0].unoVulnerable).toBe(false);

    // Forget UNO -> vulnerable -> caught by p2
    const forgotPlayed = playCard(state, 'p1', 'red-1-1');
    expect(forgotPlayed.players[0].unoVulnerable).toBe(true);
    const caught = catchMissedUno(forgotPlayed, 'p2', 'p1');
    expect(caught.hands.p1).toHaveLength(3); // 1 + 2 penalty
    expect(caught.players[0].unoVulnerable).toBe(false);
  });

  it('closes UNO reaction window cleanly when requested', () => {
    const base = initializeMatch(
      makeConfig({ count: 3, allHuman: true, unoReactionWindowMs: 2000 }),
      createSeededRng(10)
    );
    const ready: GameState = {
      ...base,
      phase: 'WAITING_FOR_TURN',
      handoverTargetPlayerId: null,
      currentPlayerIndex: 0,
      activeColor: 'red',
      discardPile: [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }],
      hands: {
        ...base.hands,
        p1: [
          { id: 'red-1-1', type: 'number', color: 'red', value: 1, points: 1 },
          { id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 },
        ],
      },
    };
    const afterPlay = playCard(ready, 'p1', 'red-1-1');
    expect(afterPlay.phase).toBe('UNO_REACTION_WINDOW');
    const afterClose = closeUnoCatchWindow(afterPlay);
    expect(afterClose.phase).not.toBe('UNO_REACTION_WINDOW');
  });

  it('reshuffles discard pile when draw pile empties without losing or duplicating cards', () => {
    const state = initializeMatch(makeConfig({ count: 3, allHuman: true }), createSeededRng(77));
    const ready: GameState = {
      ...state,
      phase: 'WAITING_FOR_TURN',
      handoverTargetPlayerId: null,
      currentPlayerIndex: 0,
      discardPile: [...state.drawPile.slice(0, 10), state.discardPile[0]],
      drawPile: state.drawPile.slice(10, 11), // only 1 card left
    };
    // Make p1 draw 2 via Draw Two penalty
    const afterD2 = playCard(
      {
        ...ready,
        activeColor: 'red',
        hands: {
          ...ready.hands,
          p1: [{ id: 'red-draw_two-1', type: 'draw_two', color: 'red', value: null, points: 20 }, ...ready.hands.p1],
        },
      },
      'p1',
      'red-draw_two-1'
    );
    expect(afterD2.discardPile.length).toBeLessThanOrEqual(2);
    expect(afterD2.drawPile.length).toBeGreaterThan(0);
  });

  it('restores pre-round scores on restartRound and resets all scores on restartMatch', () => {
    const state = makeSimpleState(3);
    state.players[0].score = 120;
    state.roundStartScores = { p1: 120, p2: 0, p3: 0 };
    state.players[1].score = 999; // mutated mid/end round

    const rRound = restartRound(state, createSeededRng(5));
    expect(rRound.players[0].score).toBe(120);
    expect(rRound.players[1].score).toBe(0);

    const rMatch = restartMatch(state, createSeededRng(5));
    expect(rMatch.players.every((p) => p.score === 0)).toBe(true);
    expect(rMatch.roundNumber).toBe(1);
  });
});

describe('House Rules, Compatibility Matrix, Pause/Resume & Save Validation', () => {
  it('detects incompatible house rule combinations without mutating settings', () => {
    const bad = validateHouseRulesCompatibility(
      {
        ...DEFAULT_CLASSIC_HOUSE_RULES,
        enabled: true,
        wildDrawFourStacking: true,
        noBluffing: false,
      },
      4
    );
    expect(bad.valid).toBe(false);
    expect(bad.conflicts.some((c) => c.id === 'wd4_stack_requires_no_bluffing')).toBe(true);
  });

  it('supports Draw Two stacking, Seven-Zero swap, and Multiple Identical Number Cards', () => {
    const cfg = makeConfig({
      count: 3,
      allHuman: true,
      houseRules: {
        ...DEFAULT_CLASSIC_HOUSE_RULES,
        enabled: true,
        drawTwoStacking: true,
        sevenZero: true,
        multipleCardPlay: true,
      },
    });
    const base = initializeMatch(cfg, createSeededRng(11));
    const state: GameState = {
      ...base,
      phase: 'WAITING_FOR_TURN',
      handoverTargetPlayerId: null,
      currentPlayerIndex: 0,
      direction: 1,
      activeColor: 'red',
      discardPile: [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }],
      hands: {
        p1: [
          { id: 'red-draw_two-1', type: 'draw_two', color: 'red', value: null, points: 20 },
          { id: 'red-9-1', type: 'number', color: 'red', value: 9, points: 9 },
        ],
        p2: [
          { id: 'blue-draw_two-1', type: 'draw_two', color: 'blue', value: null, points: 20 },
          { id: 'blue-1-1', type: 'number', color: 'blue', value: 1, points: 1 },
        ],
        p3: [
          { id: 'green-1-1', type: 'number', color: 'green', value: 1, points: 1 },
        ],
      },
    };

    const s1Raw = playCard(state, 'p1', 'red-draw_two-1');
    const s1 = completeHandover(s1Raw, 'p2');
    expect(s1.phase).toBe('WAITING_FOR_STACK_RESPONSE');
    expect(s1.pendingPenalty?.count).toBe(2);

    const s2 = playCard(s1, 'p2', 'blue-draw_two-1');
    // p3 has no +2, so p3 immediately draws 4!
    expect(s2.hands.p3).toHaveLength(5);

    // Test Seven swap
    const sevenState: GameState = {
      ...state,
      hands: {
        p1: [
          { id: 'red-7-1', type: 'number', color: 'red', value: 7, points: 7 },
          { id: 'red-9-1', type: 'number', color: 'red', value: 9, points: 9 },
        ],
        p2: [{ id: 'blue-1-1', type: 'number', color: 'blue', value: 1, points: 1 }],
        p3: [{ id: 'green-1-1', type: 'number', color: 'green', value: 1, points: 1 }],
      },
    };
    const after7 = playCard(sevenState, 'p1', 'red-7-1');
    expect(after7.phase).toBe('WAITING_FOR_SWAP_SELECTION');
    const swapped = swapHands(after7, 'p1', 'p2');
    expect(swapped.hands.p1.map((c) => c.id)).toEqual(['blue-1-1']);
    expect(swapped.hands.p2.map((c) => c.id)).toEqual(['red-9-1']);

    // Test Multiple identical cards
    const multiState: GameState = {
      ...state,
      hands: {
        p1: [
          { id: 'red-5-2', type: 'number', color: 'red', value: 5, points: 5 },
          { id: 'red-5-3', type: 'number', color: 'red', value: 5, points: 5 },
          { id: 'green-2-1', type: 'number', color: 'green', value: 2, points: 2 },
        ],
        p2: state.hands.p2,
        p3: state.hands.p3,
      },
    };
    const afterMulti = playMultipleCards(multiState, 'p1', ['red-5-2', 'red-5-3']);
    expect(afterMulti.hands.p1).toHaveLength(1);
    expect(afterMulti.players[0].unoVulnerable).toBe(true);
  });

  it('pauses, resumes, serializes, deserializes, and rejects corrupted saves', () => {
    const state = initializeMatch(makeConfig({ count: 4, allHuman: false }), createSeededRng(33));
    const paused = pauseGame(state, () => 5000);
    expect(paused.phase).toBe('PAUSED');
    const resumed = resumeGame(paused, () => 6000);
    expect(resumed.phase).toBe(state.phase);

    const json = serializeGame(state);
    const loaded = deserializeGame(json);
    expect(loaded.state?.matchId).toBe(state.matchId);
    expect(validateGameInvariants(loaded.state!).valid).toBe(true);

    // Corrupt duplicate card
    const badState = JSON.parse(json) as GameState;
    badState.hands.p1.push(badState.drawPile[0]);
    const badCheck = validateSavedGame(badState);
    expect(badCheck.valid).toBe(false);
  });

  it('resolves pending wild color selection cleanly', () => {
    const state = makeSimpleState(3);
    state.hands.p1 = [
      { id: 'wild-1', type: 'wild', color: null, value: null, points: 50 },
      { id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 },
    ];
    const afterWild = playCard(state, 'p1', 'wild-1');
    expect(afterWild.phase).toBe('WAITING_FOR_COLOR_SELECTION');
    const afterColor = selectWildColor(afterWild, 'p1', 'yellow');
    expect(afterColor.activeColor).toBe('yellow');
    expect(afterColor.currentPlayerIndex).toBe(1);
  });

  it('calculates official 500-point scoring, alternative lowest scoring, and stalemate termination', () => {
    // Official 500-point match win
    const cfg = makeConfig({ count: 2, allHuman: false, format: 'official_500' });
    const base = initializeMatch(cfg, createSeededRng(21));
    const ready: GameState = {
      ...base,
      phase: 'WAITING_FOR_TURN',
      currentPlayerIndex: 0,
      activeColor: 'red',
      discardPile: [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }],
      players: base.players.map((p, i) => (i === 0 ? { ...p, score: 480 } : p)),
      hands: {
        p1: [{ id: 'red-9-1', type: 'number', color: 'red', value: 9, points: 9 }],
        p2: [{ id: 'wild-1', type: 'wild', color: null, value: null, points: 50 }],
      },
    };
    const won = playCard(ready, 'p1', 'red-9-1');
    expect(won.phase).toBe('ROUND_RESULTS');
    expect(won.players[0].score).toBe(530);
    expect(won.winnerIds).toEqual(['p1']);

    // Alternative lowest-score mode
    const altCfg = makeConfig({
      count: 2,
      allHuman: false,
      format: 'custom_target',
      targetScore: 100,
      scoringMethod: 'alternative_lowest',
    });
    const altBase = initializeMatch(altCfg, createSeededRng(22));
    const altReady: GameState = {
      ...altBase,
      phase: 'WAITING_FOR_TURN',
      currentPlayerIndex: 0,
      activeColor: 'red',
      discardPile: [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }],
      players: [
        { ...altBase.players[0], score: 20 },
        { ...altBase.players[1], score: 60 },
      ],
      hands: {
        p1: [{ id: 'red-2-1', type: 'number', color: 'red', value: 2, points: 2 }],
        p2: [{ id: 'wild-1', type: 'wild', color: null, value: null, points: 50 }],
      },
    };
    const altDone = playCard(altReady, 'p1', 'red-2-1');
    expect(altDone.players[0].score).toBe(20);
    expect(altDone.players[1].score).toBe(110); // 60 + 50
    expect(altDone.winnerIds).toEqual(['p1']); // lowest wins!

    // Stalemate when deck and discard are completely exhausted and all players pass
    const staleState = makeSimpleState(2);
    staleState.drawPile = [];
    staleState.discardPile = [{ id: 'red-5-1', type: 'number', color: 'red', value: 5, points: 5 }];
    staleState.hands = {
      p1: [{ id: 'blue-1-1', type: 'number', color: 'blue', value: 1, points: 1 }],
      p2: [{ id: 'green-2-1', type: 'number', color: 'green', value: 2, points: 2 }],
    };
    const s1 = drawCard(staleState, 'p1');
    expect(s1.consecutivePassesWithoutProgress).toBe(1);
    const s2 = drawCard(s1, 'p2');
    expect(s2.phase).toBe('ROUND_RESULTS');
    expect(s2.roundHistory[0].isStalemate).toBe(true);
    expect(s2.roundHistory[0].winnerId).toBeNull();
  });

  it('supports online P2P PlayerView isolation without handover and handles Match Duration Timeout', () => {
    const cfg = makeConfig({
      count: 3,
      allHuman: true,
      mode: 'online',
      matchDurationMinutes: 10,
    });
    const state = initializeMatch(cfg, createSeededRng(88));
    expect(needsPassAndPlayHandover(state)).toBe(false);
    expect(state.phase).not.toBe('PLAYER_HANDOVER');
    expect(state.matchRemainingMs).toBe(600000);

    // Guest p2 PlayerView contains ONLY p2's hand and never p1's cards
    const p2View = createPlayerView(state, 'p2');
    expect(p2View.viewerHand).toEqual(state.hands.p2);
    const serialized = JSON.stringify(p2View);
    for (const c of state.hands.p1) {
      expect(serialized).not.toContain(c.id);
    }
    for (const c of state.drawPile) {
      expect(serialized).not.toContain(c.id);
    }

    // Match timeout crowns player with highest score
    const scored: GameState = {
      ...state,
      players: state.players.map((p, i) => ({
        ...p,
        score: i === 1 ? 240 : 80,
      })),
    };
    const timedOut = handleMatchTimeout(scored, () => 9999);
    expect(timedOut.phase).toBe('MATCH_RESULTS');
    expect(timedOut.matchRemainingMs).toBe(0);
    expect(timedOut.winnerIds).toEqual(['p2']);
  });
});
