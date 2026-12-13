import { decideAIMove } from '@/ai-engine';
import type {
  AIDifficulty,
  AIObservation,
  AIPersonality,
  GameAction,
} from '@/game-engine/types';

export interface AIWorkerRequest {
  requestId: string;
  stateVersion: number;
  observation: AIObservation;
  difficulty: AIDifficulty;
  personality: AIPersonality;
  seed?: number;
}

export interface AIWorkerResponse {
  requestId: string;
  stateVersion: number;
  actions: GameAction[];
  error?: string;
}

self.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { requestId, stateVersion, observation, difficulty, personality, seed } =
    event.data;
  try {
    const actions = decideAIMove(observation, difficulty, personality, seed);
    const response: AIWorkerResponse = {
      requestId,
      stateVersion,
      actions,
    };
    self.postMessage(response);
  } catch (err) {
    const response: AIWorkerResponse = {
      requestId,
      stateVersion,
      actions: [],
      error: err instanceof Error ? err.message : 'AI computation failed',
    };
    self.postMessage(response);
  }
};
