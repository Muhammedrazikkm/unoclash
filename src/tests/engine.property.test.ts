import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { decideAIMove } from '@/ai-engine';
import {
  DEFAULT_CLASSIC_HOUSE_RULES,
  createAIObservation,
  createSeededRng,
  dispatchGameAction,
  initializeMatch,
  validateGameInvariants,
} from '@/game-engine';
import type { AIDifficulty, GameState, MatchConfig } from '@/game-engine/types';

function runSimulatedGame(playerCount: number, seed: number, difficulty: AIDifficulty): GameState {
  const rng = createSeededRng(seed);
  const config: MatchConfig = {
    seed,
    players: Array.from({ length: playerCount }, (_, i) => ({
      id: `ai-${i + 1}`,
      name: `Bot ${i + 1}`,
      avatarId: 'av-robot',
      isAI: true,
      aiDifficulty: difficulty,
      aiPersonality: 'balanced',
    })),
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
      enableTiebreakerRound: false,
    },
  };

  let state = initializeMatch(config, rng, () => 1000);
  expect(validateGameInvariants(state).valid).toBe(true);

  const MAX_STEPS = 800;
  let steps = 0;

  while (
    state.phase !== 'ROUND_RESULTS' &&
    state.phase !== 'MATCH_RESULTS' &&
    steps < MAX_STEPS
  ) {
    steps++;

    let actorId = state.players[state.currentPlayerIndex]?.id;
    if (state.phase === 'WAITING_FOR_COLOR_SELECTION' && state.pendingColorSelection) {
      actorId = state.pendingColorSelection.playerId;
    } else if (state.phase === 'WAITING_FOR_CHALLENGE' && state.pendingChallenge) {
      actorId = state.pendingChallenge.victimId;
    } else if (state.phase === 'WAITING_FOR_STACK_RESPONSE' && state.pendingPenalty) {
      actorId = state.pendingPenalty.targetPlayerId;
    } else if (state.phase === 'UNO_REACTION_WINDOW' && state.unoReaction) {
      actorId = state.unoReaction.eligibleCatcherIds[0] ?? actorId;
    }

    const actor = state.players.find((p) => p.id === actorId)!;
    const obs = createAIObservation(state, actor.id);

    // Ensure AI observation never exposes hidden opponent hands or drawPile array
    expect('drawPile' in obs).toBe(false);
    expect('hands' in obs).toBe(false);

    const actions = decideAIMove(obs, actor.aiDifficulty, actor.aiPersonality, seed + steps);
    for (const act of actions) {
      const res = dispatchGameAction(state, act, rng, () => 1000 + steps * 500);
      expect(res.error).toBeUndefined();
      state = res.state;
      const check = validateGameInvariants(state);
      if (!check.valid) {
        throw new Error(`Invariant failed at step ${steps}: ${check.errors.join(', ')}`);
      }
    }
  }

  return state;
}

describe('Property-Based Game Engine Simulation (2 to 8 players)', () => {
  it('maintains all 108-card and state invariants across hundreds of simulated games', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 8 }),
        fc.integer({ min: 1, max: 100000 }),
        fc.constantFrom<AIDifficulty>('easy', 'medium', 'hard'),
        (playerCount, seed, difficulty) => {
          const finalState = runSimulatedGame(playerCount, seed, difficulty);
          const check = validateGameInvariants(finalState);
          expect(check.valid).toBe(true);
          expect(['ROUND_RESULTS', 'MATCH_RESULTS', 'WAITING_FOR_TURN', 'AI_THINKING', 'WAITING_FOR_CHALLENGE', 'WAITING_FOR_COLOR_SELECTION', 'WAITING_FOR_DRAWN_CARD_DECISION']).toContain(finalState.phase);
          // Verify no negative scores or duplicated winners
          for (const p of finalState.players) {
            expect(p.score).toBeGreaterThanOrEqual(0);
          }
          expect(new Set(finalState.winnerIds).size).toBe(finalState.winnerIds.length);
        }
      ),
      { numRuns: 140 }
    );
  });
});
