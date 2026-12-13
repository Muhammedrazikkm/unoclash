import { create } from 'zustand';
import { getAIThinkDelayMs } from '@/ai-engine';
import { soundEngine } from '@/audio/soundEngine';
import {
  loadSavedGameByMatchOrSaveId,
  recordCompletedMatch,
  saveGameState,
} from '@/database/repository';
import {
  createAIObservation,
  dispatchGameAction,
  initializeMatch,
} from '@/game-engine';
import type { GameAction, GameState, MatchConfig } from '@/game-engine/types';
import { aiWorkerService } from '@/services/aiWorkerService';
import { useSettingsStore } from './useSettingsStore';
import { useToastStore } from './useToastStore';

interface GameStoreState {
  gameState: GameState | null;
  saveRevision: number;
  recordedMatchIds: Record<string, boolean>;
  isLoading: boolean;
  loadError: string | null;
  startMatch: (config: MatchConfig) => Promise<GameState>;
  loadMatch: (matchOrSaveId: string) => Promise<boolean>;
  dispatch: (action: GameAction) => void;
  saveManualSlot: (label: string) => Promise<boolean>;
  clearActiveGame: () => void;
  tickTimer: (deltaMs: number) => void;
}

let aiTimerHandle: ReturnType<typeof setTimeout> | null = null;
let unoWindowHandle: ReturnType<typeof setTimeout> | null = null;

function clearAsyncTimers() {
  if (aiTimerHandle) {
    clearTimeout(aiTimerHandle);
    aiTimerHandle = null;
  }
  if (unoWindowHandle) {
    clearTimeout(unoWindowHandle);
    unoWindowHandle = null;
  }
  aiWorkerService.cancelAll();
}

function playFeedbackForTransition(prev: GameState | null, next: GameState, action: GameAction) {
  if (action.type === 'PLAY_CARD' || action.type === 'PLAY_MULTIPLE_CARDS' || action.type === 'JUMP_IN') {
    const notice = next.lastActionNotice;
    if (notice?.kind === 'skip') soundEngine.play('skip');
    else if (notice?.kind === 'reverse') soundEngine.play('reverse');
    else if (notice?.kind === 'draw_two') soundEngine.play('draw_two');
    else if (notice?.kind === 'wild_draw_four') soundEngine.play('draw_four');
    else if (notice?.kind === 'wild') soundEngine.play('wild');
    else soundEngine.play('play');
    soundEngine.vibrate(15);
  } else if (action.type === 'DRAW_CARD') {
    soundEngine.play('draw');
  } else if (action.type === 'DECLARE_UNO') {
    soundEngine.play('uno');
    soundEngine.vibrate([25, 30, 25]);
  } else if (action.type === 'CATCH_UNO') {
    soundEngine.play('uno_penalty');
  } else if (action.type === 'SELECT_WILD_COLOR') {
    soundEngine.play('wild');
  } else if (action.type === 'RESPOND_CHALLENGE') {
    if (next.lastChallengeOutcome?.success) soundEngine.play('challenge_success');
    else if (next.lastChallengeOutcome && !next.lastChallengeOutcome.success) {
      soundEngine.play('challenge_fail');
    } else {
      soundEngine.play('draw_four');
    }
  }

  if (prev?.phase !== 'ROUND_RESULTS' && next.phase === 'ROUND_RESULTS') {
    const humanWon = next.players.some(
      (p) => !p.isAI && next.roundHistory[next.roundHistory.length - 1]?.winnerId === p.id
    );
    soundEngine.play(humanWon ? 'victory' : 'defeat');
  }
}

export const useGameStore = create<GameStoreState>((set, get) => {
  const scheduleReactiveWork = (state: GameState) => {
    clearAsyncTimers();

    if (
      state.phase === 'PAUSED' ||
      state.phase === 'ROUND_RESULTS' ||
      state.phase === 'MATCH_RESULTS' ||
      state.phase === 'CANCELLED'
    ) {
      return;
    }

    // Record completed match atomically once
    if (state.winnerIds.length > 0 && !get().recordedMatchIds[state.matchId]) {
      set((s) => ({
        recordedMatchIds: { ...s.recordedMatchIds, [state.matchId]: true },
      }));
      void recordCompletedMatch(state).then((outcome) => {
        for (const ach of outcome.newlyUnlockedAchievements) {
          soundEngine.play('achievement');
          useToastStore.getState().pushToast({
            type: 'achievement',
            title: `${ach.icon} Achievement Unlocked: ${ach.title}`,
          });
        }
      });
    }

    // Handle UNO reaction window auto-close / AI catch
    if (state.phase === 'UNO_REACTION_WINDOW' && state.unoReaction) {
      const hasMultiHuman = state.players.filter((p) => !p.isAI).length > 1;
      const aiCatchers = state.players.filter(
        (p) => p.isAI && state.unoReaction?.eligibleCatcherIds.includes(p.id)
      );

      if (!hasMultiHuman && aiCatchers.length > 0) {
        const delayMs = Math.max(600, state.settings.unoReactionWindowMs || 1800);
        const expectedVersion = state.stateVersion;
        unoWindowHandle = setTimeout(async () => {
          const current = get().gameState;
          if (!current || current.stateVersion !== expectedVersion || current.phase !== 'UNO_REACTION_WINDOW') {
            return;
          }
          const ai = aiCatchers[0];
          const obs = createAIObservation(current, ai.id);
          const result = await aiWorkerService.computeMove(
            obs,
            ai.aiDifficulty,
            ai.aiPersonality,
            expectedVersion
          );
          const latest = get().gameState;
          if (!latest || latest.stateVersion !== expectedVersion) return;
          for (const act of result.actions) {
            get().dispatch(act);
          }
        }, delayMs);
      }
      return;
    }

    // Handle AI Jump-In window when only AI is eligible
    if (state.phase === 'JUMP_IN_REACTION_WINDOW' && state.jumpInWindow) {
      const eligibleHumans = state.players.filter(
        (p) => !p.isAI && state.jumpInWindow?.eligiblePlayerIds.includes(p.id)
      );
      if (eligibleHumans.length === 0) {
        const expectedVersion = state.stateVersion;
        const aiId = state.jumpInWindow.eligiblePlayerIds[0];
        const ai = state.players.find((p) => p.id === aiId);
        aiTimerHandle = setTimeout(async () => {
          const current = get().gameState;
          if (!current || current.stateVersion !== expectedVersion || current.phase !== 'JUMP_IN_REACTION_WINDOW') {
            return;
          }
          if (!ai) {
            get().dispatch({ type: 'CLOSE_JUMP_IN_WINDOW' });
            return;
          }
          const obs = createAIObservation(current, ai.id);
          const res = await aiWorkerService.computeMove(
            obs,
            ai.aiDifficulty,
            ai.aiPersonality,
            expectedVersion
          );
          const latest = get().gameState;
          if (!latest || latest.stateVersion !== expectedVersion) return;
          for (const act of res.actions) get().dispatch(act);
        }, 450);
      }
      return;
    }

    // Check if current actor is AI across active turn/decision phases
    let aiActorId: string | null = null;
    if (state.phase === 'AI_THINKING' || state.phase === 'WAITING_FOR_TURN') {
      const curr = state.players[state.currentPlayerIndex];
      if (curr?.isAI) aiActorId = curr.id;
    } else if (state.phase === 'WAITING_FOR_COLOR_SELECTION' && state.pendingColorSelection) {
      const p = state.players.find((x) => x.id === state.pendingColorSelection?.playerId);
      if (p?.isAI) aiActorId = p.id;
    } else if (state.phase === 'WAITING_FOR_SWAP_SELECTION' && state.pendingSwapSelection) {
      const p = state.players.find((x) => x.id === state.pendingSwapSelection?.playerId);
      if (p?.isAI) aiActorId = p.id;
    } else if (state.phase === 'WAITING_FOR_CHALLENGE' && state.pendingChallenge) {
      const p = state.players.find((x) => x.id === state.pendingChallenge?.victimId);
      if (p?.isAI) aiActorId = p.id;
    } else if (state.phase === 'WAITING_FOR_STACK_RESPONSE' && state.pendingPenalty) {
      const p = state.players.find((x) => x.id === state.pendingPenalty?.targetPlayerId);
      if (p?.isAI) aiActorId = p.id;
    }

    if (aiActorId) {
      const aiPlayer = state.players.find((p) => p.id === aiActorId);
      if (!aiPlayer) return;
      const expectedVersion = state.stateVersion;
      const speed = useSettingsStore.getState().preferences.aiSpeed || state.settings.aiSpeed;
      const delayMs = getAIThinkDelayMs(speed);

      aiTimerHandle = setTimeout(async () => {
        const current = get().gameState;
        if (!current || current.stateVersion !== expectedVersion || current.phase === 'PAUSED') {
          return;
        }
        const obs = createAIObservation(current, aiPlayer.id);
        const result = await aiWorkerService.computeMove(
          obs,
          aiPlayer.aiDifficulty,
          aiPlayer.aiPersonality,
          expectedVersion
        );
        const latest = get().gameState;
        if (!latest || latest.stateVersion !== expectedVersion || latest.phase === 'PAUSED') {
          return;
        }
        for (const act of result.actions) {
          get().dispatch(act);
        }
      }, delayMs);
    }
  };

  return {
    gameState: null,
    saveRevision: 0,
    recordedMatchIds: {},
    isLoading: false,
    loadError: null,

    startMatch: async (config) => {
      clearAsyncTimers();
      const state = initializeMatch(config);
      soundEngine.play('shuffle');
      set({ gameState: state, saveRevision: 0, loadError: null });

      if (!config.settings.isTutorial) {
        const res = await saveGameState(state, { isAutoSave: true });
        if (res.record) set({ saveRevision: res.record.revision });
      }
      scheduleReactiveWork(state);
      return state;
    },

    loadMatch: async (matchOrSaveId) => {
      clearAsyncTimers();
      set({ isLoading: true, loadError: null });
      const res = await loadSavedGameByMatchOrSaveId(matchOrSaveId);
      if (!res.record) {
        set({ isLoading: false, loadError: res.error ?? 'Could not load saved game.' });
        return false;
      }

      // On browser refresh recovery in multi-human mode, protect private hands by locking to handover if in a human turn
      let restored = res.record.gameState;
      const multiHuman = restored.players.filter((p) => !p.isAI).length > 1;
      const curr = restored.players[restored.currentPlayerIndex];
      if (
        multiHuman &&
        curr &&
        !curr.isAI &&
        (restored.phase === 'WAITING_FOR_TURN' ||
          restored.phase === 'WAITING_FOR_DRAWN_CARD_DECISION' ||
          restored.phase === 'WAITING_FOR_COLOR_SELECTION' ||
          restored.phase === 'WAITING_FOR_CHALLENGE' ||
          restored.phase === 'WAITING_FOR_STACK_RESPONSE' ||
          restored.phase === 'WAITING_FOR_SWAP_SELECTION')
      ) {
        restored = {
          ...restored,
          phase: 'PLAYER_HANDOVER',
          handoverTargetPlayerId: curr.id,
        };
      }

      set({
        gameState: restored,
        saveRevision: res.record.revision,
        isLoading: false,
        loadError: null,
      });
      scheduleReactiveWork(restored);
      return true;
    },

    dispatch: (action) => {
      const prev = get().gameState;
      if (!prev) return;

      const { state: next, error } = dispatchGameAction(prev, action);
      if (error) {
        soundEngine.play('invalid');
        useToastStore.getState().pushToast({
          type: 'warning',
          title: 'Invalid Action',
          message: error,
        });
        return;
      }

      playFeedbackForTransition(prev, next, action);
      set({ gameState: next });

      // Check match completion on ROUND_RESULTS if match ended
      if (next.phase === 'ROUND_RESULTS' && next.winnerIds.length > 0 && !get().recordedMatchIds[next.matchId]) {
        set((s) => ({
          recordedMatchIds: { ...s.recordedMatchIds, [next.matchId]: true },
        }));
        void recordCompletedMatch(next).then((outcome) => {
          for (const ach of outcome.newlyUnlockedAchievements) {
            soundEngine.play('achievement');
            useToastStore.getState().pushToast({
              type: 'achievement',
              title: `${ach.icon} Achievement Unlocked: ${ach.title}`,
            });
          }
        });
      }

      if (!next.settings.isTutorial && next.winnerIds.length === 0) {
        void saveGameState(next, {
          isAutoSave: true,
        }).then((saved) => {
          if (saved.record) set({ saveRevision: saved.record.revision });
        });
      }

      scheduleReactiveWork(next);
    },

    saveManualSlot: async (label) => {
      const state = get().gameState;
      if (!state) return false;
      const saveId = `manual-${state.matchId}-${Date.now()}`;
      const res = await saveGameState(state, {
        saveId,
        label,
        isAutoSave: false,
      });
      if (res.error) {
        useToastStore.getState().pushToast({
          type: 'error',
          title: 'Save Failed',
          message: res.error,
        });
        return false;
      }
      useToastStore.getState().pushToast({
        type: 'success',
        title: 'Game Saved',
        message: label,
      });
      return true;
    },

    clearActiveGame: () => {
      clearAsyncTimers();
      set({ gameState: null, saveRevision: 0, loadError: null });
    },

    tickTimer: (deltaMs) => {
      const state = get().gameState;
      if (!state) return;
      if (
        state.phase === 'PAUSED' ||
        state.phase === 'PLAYER_HANDOVER' ||
        state.phase === 'ROUND_RESULTS' ||
        state.phase === 'MATCH_RESULTS' ||
        state.phase === 'CANCELLED'
      ) {
        return;
      }

      const hasMatchTimer = state.matchRemainingMs !== null;
      const hasTurnTimer =
        state.timer.enabled && !state.timer.paused && state.phase !== 'AI_THINKING';

      if (!hasMatchTimer && !hasTurnTimer) return;

      let nextMatchMs = state.matchRemainingMs;
      if (hasMatchTimer && state.matchRemainingMs !== null) {
        nextMatchMs = Math.max(0, state.matchRemainingMs - deltaMs);
        if (nextMatchMs === 0) {
          get().dispatch({ type: 'MATCH_TIMEOUT' });
          return;
        }
      }

      let nextTurnRemaining = state.timer.remainingMs;
      if (hasTurnTimer) {
        nextTurnRemaining = Math.max(0, state.timer.remainingMs - deltaMs);
        if (nextTurnRemaining <= 5000 && state.timer.remainingMs > 5000) {
          soundEngine.play('countdown');
        }
        if (nextTurnRemaining === 0) {
          if (nextMatchMs !== state.matchRemainingMs) {
            set({ gameState: { ...state, matchRemainingMs: nextMatchMs } });
          }
          get().dispatch({ type: 'TURN_TIMEOUT' });
          return;
        }
      }

      set({
        gameState: {
          ...state,
          matchRemainingMs: nextMatchMs,
          timer: hasTurnTimer
            ? {
                ...state.timer,
                remainingMs: nextTurnRemaining,
                lastTickAt: Date.now(),
              }
            : state.timer,
        },
      });
    },
  };
});
