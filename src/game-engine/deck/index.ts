import type { Card, CardColor, RngFn } from '../types';

export const CARD_COLORS: readonly CardColor[] = ['red', 'blue', 'green', 'yellow'] as const;

export const EXPECTED_DECK_SIZE = 108;

/**
 * Generates an unbiased random integer in [0, maxExclusive) using Web Crypto API
 * with rejection sampling to eliminate modulo bias.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error(`maxExclusive must be a positive integer, got ${maxExclusive}`);
  }
  if (maxExclusive === 1) return 0;

  const uint32Max = 0x100000000;
  const limit = uint32Max - (uint32Max % maxExclusive);
  const buf = new Uint32Array(1);

  while (true) {
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0];
    if (val < limit) {
      return val % maxExclusive;
    }
  }
}

/**
 * Deterministic seeded PRNG (Mulberry32) for automated tests and controlled tutorials.
 */
export function createSeededRng(seed: number): RngFn {
  let state = seed >>> 0;
  return (maxExclusive: number) => {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error(`maxExclusive must be a positive integer, got ${maxExclusive}`);
    }
    if (maxExclusive === 1) return 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const float = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(float * maxExclusive);
  };
}

export function calculateCardPoints(card: Pick<Card, 'type' | 'value'>): number {
  switch (card.type) {
    case 'number':
      return card.value ?? 0;
    case 'skip':
    case 'reverse':
    case 'draw_two':
      return 20;
    case 'wild':
    case 'wild_draw_four':
      return 50;
  }
}

export function calculateHandPoints(hand: readonly Card[]): number {
  return hand.reduce((sum, card) => sum + calculateCardPoints(card), 0);
}

/**
 * Creates the exact 108-card classic deck:
 * - 4 colors x (one 0 + two each of 1..9) = 76 number cards
 * - 4 colors x (two Skip + two Reverse + two Draw Two) = 24 action cards
 * - 4 Wild + 4 Wild Draw Four = 8 wild cards
 */
export function createDeck(): Card[] {
  const deck: Card[] = [];

  for (const color of CARD_COLORS) {
    // One 0 per color
    deck.push({
      id: `${color}-0-1`,
      type: 'number',
      color,
      value: 0,
      points: 0,
    });

    // Two each of 1..9 per color
    for (let value = 1; value <= 9; value++) {
      for (let copy = 1; copy <= 2; copy++) {
        deck.push({
          id: `${color}-${value}-${copy}`,
          type: 'number',
          color,
          value,
          points: value,
        });
      }
    }

    // Two each of Skip, Reverse, Draw Two per color
    for (const actionType of ['skip', 'reverse', 'draw_two'] as const) {
      for (let copy = 1; copy <= 2; copy++) {
        deck.push({
          id: `${color}-${actionType}-${copy}`,
          type: actionType,
          color,
          value: null,
          points: 20,
        });
      }
    }
  }

  // Four Wild and Four Wild Draw Four
  for (let copy = 1; copy <= 4; copy++) {
    deck.push({
      id: `wild-${copy}`,
      type: 'wild',
      color: null,
      value: null,
      points: 50,
    });
    deck.push({
      id: `wild_draw_four-${copy}`,
      type: 'wild_draw_four',
      color: null,
      value: null,
      points: 50,
    });
  }

  return deck;
}

/**
 * Fisher-Yates shuffle returning a new array without mutating the input.
 */
export function shuffleDeck(cards: readonly Card[], rng: RngFn = cryptoRandomInt): Card[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}
