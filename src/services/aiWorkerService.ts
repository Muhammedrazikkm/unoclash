import { decideAIMove } from '@/ai-engine';
import type {
  AIDifficulty,
  AIObservation,
  AIPersonality,
  GameAction,
} from '@/game-engine/types';
import type { AIWorkerRequest, AIWorkerResponse } from '@/workers/ai.worker';

class AIWorkerManager {
  private worker: Worker | null = null;
  private pending = new Map<
    string,
    {
      resolve: (actions: GameAction[]) => void;
      stateVersion: number;
      timeoutId: ReturnType<typeof setTimeout>;
    }
  >();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      try {
        this.worker = new Worker(new URL('../workers/ai.worker.ts', import.meta.url), {
          type: 'module',
        });
        this.worker.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
          const { requestId, actions, error } = event.data;
          const entry = this.pending.get(requestId);
          if (!entry) return;
          clearTimeout(entry.timeoutId);
          this.pending.delete(requestId);
          if (error || !actions || actions.length === 0) {
            entry.resolve([]);
          } else {
            entry.resolve(actions);
          }
        };
        this.worker.onerror = () => {
          this.cancelAll();
          this.terminate();
        };
      } catch {
        return null;
      }
    }
    return this.worker;
  }

  async computeMove(
    observation: AIObservation,
    difficulty: AIDifficulty,
    personality: AIPersonality,
    stateVersion: number,
    budgetMs = 1500
  ): Promise<{ stateVersion: number; actions: GameAction[] }> {
    const worker = this.ensureWorker();
    if (!worker) {
      const actions = decideAIMove(observation, difficulty, personality);
      return { stateVersion, actions };
    }

    const requestId = `ai-${stateVersion}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const actions = await new Promise<GameAction[]>((resolve) => {
      const timeoutId = setTimeout(() => {
        if (this.pending.has(requestId)) {
          this.pending.delete(requestId);
          // Fallback legal move synchronously on timeout
          resolve(decideAIMove(observation, difficulty, personality));
        }
      }, budgetMs);

      this.pending.set(requestId, { resolve, stateVersion, timeoutId });

      const payload: AIWorkerRequest = {
        requestId,
        stateVersion,
        observation,
        difficulty,
        personality,
      };
      worker.postMessage(payload);
    });

    const finalActions =
      actions.length > 0
        ? actions
        : decideAIMove(observation, difficulty, personality);

    return { stateVersion, actions: finalActions };
  }

  cancelAll(): void {
    for (const [id, entry] of this.pending.entries()) {
      clearTimeout(entry.timeoutId);
      entry.resolve([]);
      this.pending.delete(id);
    }
  }

  terminate(): void {
    this.cancelAll();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}

export const aiWorkerService = new AIWorkerManager();
