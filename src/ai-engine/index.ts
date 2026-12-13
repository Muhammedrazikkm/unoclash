import { createSeededRng, cryptoRandomInt } from '@/game-engine/deck';
import type {
  AIDifficulty,
  AIObservation,
  AIPersonality,
  AISpeed,
  GameAction,
  RngFn,
} from '@/game-engine/types';
import { decideEasyMove } from './easy';
import { decideHardMove } from './hard';
import { decideMediumMove } from './medium';
import { PERSONALITY_WEIGHTS } from './personalities';

export * from './personalities';
export * from './easy';
export * from './medium';
export * from './hard';

export function decideAIMove(
  observation: AIObservation,
  difficulty: AIDifficulty,
  personality: AIPersonality = 'balanced',
  seed?: number
): GameAction[] {
  const rng: RngFn =
    seed !== undefined ? createSeededRng(seed) : cryptoRandomInt;
  const weights = PERSONALITY_WEIGHTS[personality] ?? PERSONALITY_WEIGHTS.balanced;

  switch (difficulty) {
    case 'easy':
      return decideEasyMove(observation, weights, rng);
    case 'medium':
      return decideMediumMove(observation, weights, rng);
    case 'hard':
      return decideHardMove(observation, weights, rng);
  }
}

export function getAIThinkDelayMs(
  speed: AISpeed,
  rng: RngFn = cryptoRandomInt
): number {
  switch (speed) {
    case 'fast':
      return 200 + rng(301); // 200..500ms
    case 'normal':
      return 500 + rng(701); // 500..1200ms
    case 'relaxed':
      return 1000 + rng(1001); // 1000..2000ms
  }
}
