import { describe, expect, it } from 'vitest';
import { assignUniqueBotNames, decideAIMove } from '@/ai-engine';
import {
  DEFAULT_CLASSIC_HOUSE_RULES,
  createAIObservation,
  createSeededRng,
  initializeMatch,
} from '@/game-engine';
import type { AIDifficulty, AIPersonality, GameState } from '@/game-engine/types';

function makeTestState(): GameState {
  const base = initializeMatch(
    {
      seed: 55,
      players: [
        { id: 'ai-1', name: 'Nova', avatarId: 'av-robot', isAI: true, aiDifficulty: 'hard', aiPersonality: 'strategic' },
        { id: 'ai-2', name: 'Blaze', avatarId: 'av-owl', isAI: true, aiDifficulty: 'medium', aiPersonality: 'aggressive' },
        { id: 'ai-3', name: 'Luna', avatarId: 'av-star', isAI: true, aiDifficulty: 'easy', aiPersonality: 'defensive' },
      ],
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
    },
    createSeededRng(55)
  );
  const top = base.discardPile[0];
  return {
    ...base,
    phase: 'AI_THINKING',
    currentPlayerIndex: 0,
    activeColor: top.color ?? 'red',
  };
}

describe('AI Engine & Information Isolation', () => {
  it('assigns unique bot names without colliding with human names', () => {
    const names = assignUniqueBotNames(7, ['Nova', 'Ace']);
    expect(names).toHaveLength(7);
    expect(names).not.toContain('Nova');
    expect(names).not.toContain('Ace');
    expect(new Set(names).size).toBe(7);
  });

  it('never leaks opponents hands or draw pile inside AIObservation', () => {
    const state = makeTestState();
    const obs = createAIObservation(state, 'ai-1');
    const serialized = JSON.stringify(obs);

    // None of ai-2's unique card IDs should appear in ai-1's observation
    for (const card of state.hands['ai-2']) {
      expect(serialized).not.toContain(card.id);
    }
    // None of drawPile's unique card IDs should appear in ai-1's observation
    for (const card of state.drawPile) {
      expect(serialized).not.toContain(card.id);
    }
  });

  it('produces valid legal actions across all difficulties and personalities', () => {
    const state = makeTestState();
    state.hands['ai-1'] = [
      { id: 'red-9-1', type: 'number', color: 'red', value: 9, points: 9 },
      { id: 'wild-1', type: 'wild', color: null, value: null, points: 50 },
    ];
    const obs = createAIObservation(state, 'ai-1');

    const diffs: AIDifficulty[] = ['easy', 'medium', 'hard'];
    const personalities: AIPersonality[] = [
      'balanced',
      'aggressive',
      'defensive',
      'strategic',
      'unpredictable',
    ];

    for (const d of diffs) {
      for (const p of personalities) {
        const actions = decideAIMove(obs, d, p, 42);
        expect(actions.length).toBeGreaterThan(0);
        const last = actions[actions.length - 1];
        expect(['PLAY_CARD', 'DRAW_CARD', 'DECLARE_UNO']).toContain(last.type);
      }
    }
  });
});
