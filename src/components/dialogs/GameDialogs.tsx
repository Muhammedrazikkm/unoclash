import { useEffect, useState } from 'react';
import {
  AlertCircle,
  EyeOff,
  Flame,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Shuffle,
  SlidersHorizontal,
  LogOut,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CARD_COLORS } from '@/game-engine/deck';
import type { GameAction, GameState } from '@/game-engine/types';
import { CARD_THEMES, COLOR_SYMBOLS } from '@/themes';
import type { CardThemeId } from '@/types/app';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ClashCard } from '@/components/cards/ClashCard';
import { isExactJumpInMatch } from '@/game-engine/rules';

interface GameDialogsProps {
  gameState: GameState;
  cardTheme: CardThemeId;
  onDispatch: (action: GameAction) => void;
  onSaveAndExit: () => Promise<void>;
  onExitWithoutSaving: () => void;
  onOpenManualSave: () => void;
}

export function GameDialogs({
  gameState,
  cardTheme,
  onDispatch,
  onSaveAndExit,
  onExitWithoutSaving,
  onOpenManualSave,
}: GameDialogsProps) {
  const { t } = useTranslation();
  const [confirmKind, setConfirmKind] = useState<
    null | 'restart_round' | 'restart_match' | 'exit_no_save'
  >(null);
  const [selectedCatcherId, setSelectedCatcherId] = useState<string>('');
  const [selectedJumpPlayerId, setSelectedJumpPlayerId] = useState<string>('');

  const theme = CARD_THEMES[cardTheme] ?? CARD_THEMES.classic_inspired;

  // Keyboard shortcuts 1-4 for Wild color selection
  useEffect(() => {
    if (gameState.phase !== 'WAITING_FOR_COLOR_SELECTION' || !gameState.pendingColorSelection) {
      return;
    }
    const actor = gameState.players.find(
      (p) => p.id === gameState.pendingColorSelection?.playerId
    );
    if (!actor || actor.isAI) return;

    const onKey = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1) {
        onDispatch({
          type: 'SELECT_WILD_COLOR',
          playerId: actor.id,
          color: CARD_COLORS[idx],
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState.phase, gameState.pendingColorSelection, gameState.players, onDispatch]);

  // 1. Pass-and-Play Privacy Handover Screen
  if (gameState.phase === 'PLAYER_HANDOVER') {
    const targetId =
      gameState.handoverTargetPlayerId ??
      gameState.players[gameState.currentPlayerIndex]?.id;
    const targetPlayer = gameState.players.find((p) => p.id === targetId);
    if (!targetPlayer) return null;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pass device handover"
        data-testid="handover-overlay"
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070B17] p-6 text-center"
      >
        <div className="max-w-md w-full rounded-3xl border border-white/15 bg-slate-900/95 p-8 shadow-2xl flex flex-col items-center gap-5">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-yellow-400/15 text-yellow-400">
            <EyeOff className="h-7 w-7" />
          </span>

          <AvatarBadge
            avatarId={targetPlayer.avatarId}
            customAvatarUrl={targetPlayer.customAvatarUrl}
            name={targetPlayer.name}
            size="xl"
          />

          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-yellow-400">
              Private Handover
            </p>
            <h2 className="mt-1 text-2xl font-black text-white">
              {t('game.handoverTitle', { name: targetPlayer.name })}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {t('game.handoverSubtitle', { name: targetPlayer.name })}
            </p>
          </div>

          <button
            type="button"
            data-testid="handover-ready-btn"
            onClick={() =>
              onDispatch({ type: 'COMPLETE_HANDOVER', playerId: targetPlayer.id })
            }
            className="w-full min-h-[52px] rounded-2xl bg-yellow-400 px-6 py-3 text-base font-black text-slate-950 shadow-lg hover:bg-yellow-300 transition-transform active:scale-[0.98]"
          >
            {t('game.imReady')}
          </button>
        </div>
      </div>
    );
  }

  // 2. Wild Color Selection Dialog (human only)
  if (
    gameState.phase === 'WAITING_FOR_COLOR_SELECTION' &&
    gameState.pendingColorSelection
  ) {
    const actor = gameState.players.find(
      (p) => p.id === gameState.pendingColorSelection?.playerId
    );
    if (actor && !actor.isAI) {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wild-color-title"
          data-testid="color-selection-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl text-center">
            <h2 id="wild-color-title" className="text-xl font-black text-white">
              {t('game.selectColor')}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {actor.name}, pick the next active color (or press 1–4).
            </p>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {CARD_COLORS.map((color, idx) => {
                const palette = theme.colors[color];
                return (
                  <button
                    key={color}
                    type="button"
                    data-testid={`select-color-${color}`}
                    onClick={() =>
                      onDispatch({
                        type: 'SELECT_WILD_COLOR',
                        playerId: actor.id,
                        color,
                      })
                    }
                    style={{
                      backgroundColor: palette.bg,
                      color: palette.text,
                      borderColor: palette.border,
                    }}
                    className="min-h-[76px] rounded-2xl border-2 p-4 font-black text-lg flex flex-col items-center justify-center gap-1 shadow-lg hover:scale-[1.03] transition-transform"
                  >
                    <span className="text-2xl" aria-hidden="true">
                      {COLOR_SYMBOLS[color]}
                    </span>
                    <span className="capitalize">
                      {t(`colors.${color}`)} ({idx + 1})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }
  }

  // 3. Wild Draw Four Challenge Dialog (human victim only)
  if (gameState.phase === 'WAITING_FOR_CHALLENGE' && gameState.pendingChallenge) {
    const challenge = gameState.pendingChallenge;
    const victim = gameState.players.find((p) => p.id === challenge.victimId);
    const offender = gameState.players.find((p) => p.id === challenge.offenderId);
    if (victim && offender && !victim.isAI) {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wd4-challenge-title"
          data-testid="challenge-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 text-amber-400">
                <ShieldAlert className="h-6 w-6" />
              </span>
              <div>
                <h2 id="wd4-challenge-title" className="text-lg font-black text-white">
                  {t('game.challengeTitle')}
                </h2>
                <p className="text-xs text-slate-300">
                  {t('game.challengeDesc', {
                    offender: offender.name,
                    color: challenge.selectedColor.toUpperCase(),
                  })}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/10 bg-slate-800/70 p-3.5 text-xs text-slate-200 space-y-1.5">
              <p>
                • <strong>Accept +4:</strong> Draw 4 cards and lose your turn.
              </p>
              <p>
                • <strong>Challenge Bluff:</strong> Inspect {offender.name}&apos;s hand. If they
                held a <strong>{challenge.previousActiveColor}</strong> card, they draw 4 and you
                play! If legal, you draw <strong>6 cards</strong> and lose your turn.
              </p>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="accept-plus4-btn"
                onClick={() =>
                  onDispatch({
                    type: 'RESPOND_CHALLENGE',
                    playerId: victim.id,
                    decision: 'accept',
                  })
                }
                className="min-h-[48px] rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700"
              >
                {t('game.acceptPlus4')}
              </button>
              <button
                type="button"
                data-testid="challenge-wd4-btn"
                onClick={() =>
                  onDispatch({
                    type: 'RESPOND_CHALLENGE',
                    playerId: victim.id,
                    decision: 'challenge',
                  })
                }
                className="min-h-[48px] rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300"
              >
                {t('game.challengeWd4')}
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // 4. Hand Swap Selection Dialog (7 rule)
  if (gameState.phase === 'WAITING_FOR_SWAP_SELECTION' && gameState.pendingSwapSelection) {
    const actor = gameState.players.find(
      (p) => p.id === gameState.pendingSwapSelection?.playerId
    );
    if (actor && !actor.isAI) {
      const others = gameState.players.filter((p) => p.id !== actor.id);
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="swap-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 mb-3">
              <Shuffle className="h-5 w-5 text-yellow-400" />
              <h2 id="swap-dialog-title" className="text-lg font-black text-white">
                {t('game.selectSwapTarget')}
              </h2>
            </div>
            <div className="flex flex-col gap-2.5">
              {others.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'SELECT_SWAP_TARGET',
                      playerId: actor.id,
                      targetPlayerId: other.id,
                    })
                  }
                  className="min-h-[54px] flex items-center justify-between rounded-xl border border-white/15 bg-slate-800 px-4 py-2.5 hover:border-yellow-400 hover:bg-slate-700"
                >
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatarId={other.avatarId} name={other.name} size="sm" />
                    <span className="font-bold text-white">{other.name}</span>
                  </div>
                  <span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-bold text-yellow-400">
                    {gameState.hands[other.id]?.length ?? 0} cards
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }
  }

  // 5. Stack Response Dialog when human cannot or chooses to accept vs stack
  if (gameState.phase === 'WAITING_FOR_STACK_RESPONSE' && gameState.pendingPenalty) {
    const victim = gameState.players.find(
      (p) => p.id === gameState.pendingPenalty?.targetPlayerId
    );
    if (victim && !victim.isAI) {
      return (
        <div className="fixed top-20 inset-x-4 z-40 mx-auto max-w-md rounded-2xl border border-red-500/40 bg-slate-900/95 p-4 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Flame className="h-6 w-6 text-red-400 shrink-0" />
            <div>
              <p className="text-sm font-black text-white">
                {t('game.stackTitle', { count: gameState.pendingPenalty.count })}
              </p>
              <p className="text-xs text-slate-300">
                Play a matching draw card from your hand to stack, or accept the penalty.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onDispatch({ type: 'ACCEPT_STACK_PENALTY', playerId: victim.id })
            }
            className="min-h-[44px] shrink-0 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-500"
          >
            {t('game.acceptPenalty', { count: gameState.pendingPenalty.count })}
          </button>
        </div>
      );
    }
  }

  // 6. UNO Reaction Window (Neutral Pass-and-Play & Quick Catch Screen)
  if (gameState.phase === 'UNO_REACTION_WINDOW' && gameState.unoReaction) {
    const offender = gameState.players.find(
      (p) => p.id === gameState.unoReaction?.targetPlayerId
    );
    const eligibleHumans = gameState.players.filter(
      (p) => !p.isAI && gameState.unoReaction?.eligibleCatcherIds.includes(p.id)
    );
    const activeCatcherId = selectedCatcherId || eligibleHumans[0]?.id || '';

    if (offender) {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('game.unoWindowTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-yellow-400/40 bg-slate-900 p-6 shadow-2xl text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/20 text-red-400 mb-3">
              <AlertCircle className="h-7 w-7" />
            </span>
            <h2 className="text-xl font-black text-white">{t('game.unoWindowTitle')}</h2>
            <p className="mt-1 text-sm text-slate-300">
              <strong>{offender.name}</strong> has <strong>1 card left</strong> without declaring
              UNO!
            </p>

            <div className="mt-5 flex flex-col gap-3">
              {!offender.isAI && (
                <button
                  type="button"
                  onClick={() => onDispatch({ type: 'DECLARE_UNO', playerId: offender.id })}
                  className="min-h-[48px] rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-yellow-300"
                >
                  {offender.name}: Shout UNO Now!
                </button>
              )}

              {eligibleHumans.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-slate-800/70 p-3 space-y-2">
                  {eligibleHumans.length > 1 && (
                    <select
                      aria-label="Identify catching player"
                      value={activeCatcherId}
                      onChange={(e) => setSelectedCatcherId(e.target.value)}
                      className="w-full min-h-[40px] rounded-lg bg-slate-900 border border-white/15 px-3 text-sm text-white"
                    >
                      {eligibleHumans.map((h) => (
                        <option key={h.id} value={h.id}>
                          Catching as: {h.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onDispatch({
                        type: 'CATCH_UNO',
                        catcherId: activeCatcherId,
                        targetId: offender.id,
                      })
                    }
                    className="w-full min-h-[46px] rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-500"
                  >
                    Catch {offender.name} (+2 Penalty)
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => onDispatch({ type: 'CLOSE_UNO_WINDOW' })}
                className="min-h-[44px] rounded-xl border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                Continue Turn
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // 7. Jump-In Reaction Window (Neutral screen for multi-human or human Jump-In)
  if (gameState.phase === 'JUMP_IN_REACTION_WINDOW' && gameState.jumpInWindow) {
    const eligibleHumans = gameState.players.filter(
      (p) => !p.isAI && gameState.jumpInWindow?.eligiblePlayerIds.includes(p.id)
    );
    if (eligibleHumans.length > 0) {
      const selectedHuman =
        eligibleHumans.find((h) => h.id === selectedJumpPlayerId) ?? eligibleHumans[0];
      const matchingCard = (gameState.hands[selectedHuman.id] ?? []).find((c) =>
        isExactJumpInMatch(c, gameState.jumpInWindow!.topCard)
      );

      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('game.jumpInWindowTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md rounded-3xl border border-sky-400/35 bg-slate-900 p-6 shadow-2xl text-center">
            <Zap className="h-8 w-8 text-sky-400 mx-auto mb-2" />
            <h2 className="text-xl font-black text-white">{t('game.jumpInWindowTitle')}</h2>
            <p className="mt-1 text-xs text-slate-300">
              Any player holding an exact match can Jump In out of turn!
            </p>
            <div className="mt-4 flex justify-center">
              <ClashCard
                card={gameState.jumpInWindow.topCard}
                themeId={cardTheme}
                size="sm"
                interactive={false}
              />
            </div>

            <div className="mt-4 space-y-2.5">
              {eligibleHumans.length > 1 && (
                <select
                  aria-label="Select jumping player"
                  value={selectedHuman.id}
                  onChange={(e) => setSelectedJumpPlayerId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-slate-800 border border-white/15 px-3 text-sm text-white"
                >
                  {eligibleHumans.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              )}

              {matchingCard && (
                <button
                  type="button"
                  onClick={() =>
                    onDispatch({
                      type: 'JUMP_IN',
                      playerId: selectedHuman.id,
                      cardId: matchingCard.id,
                    })
                  }
                  className="w-full min-h-[48px] rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-sky-400"
                >
                  {selectedHuman.name}: Jump In!
                </button>
              )}

              <button
                type="button"
                onClick={() => onDispatch({ type: 'CLOSE_JUMP_IN_WINDOW' })}
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
              >
                No Jump-In — Continue
              </button>
            </div>
          </div>
        </div>
      );
    }
  }

  // 8. Pause Menu Modal
  if (gameState.phase === 'PAUSED') {
    return (
      <>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game paused"
          data-testid="pause-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-2xl font-black text-white text-center">Game Paused</h2>
            <p className="mt-1 text-xs text-slate-400 text-center">
              All private hands are hidden while paused.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onDispatch({ type: 'RESUME' })}
                className="min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-yellow-400 px-4 font-black text-slate-950 hover:bg-yellow-300"
              >
                <Play className="h-4 w-4 fill-current" />
                {t('game.resume')}
              </button>

              <button
                type="button"
                onClick={onOpenManualSave}
                className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <Save className="h-4 w-4 text-sky-400" />
                Save to Slot
              </button>

              <button
                type="button"
                onClick={() => setConfirmKind('restart_round')}
                className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4 text-amber-400" />
                {t('game.restartRound')}
              </button>

              <button
                type="button"
                onClick={() => setConfirmKind('restart_match')}
                className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                <SlidersHorizontal className="h-4 w-4 text-orange-400" />
                {t('game.restartMatch')}
              </button>

              <button
                type="button"
                onClick={onSaveAndExit}
                className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <Save className="h-4 w-4" />
                {t('game.saveAndExit')}
              </button>

              <button
                type="button"
                onClick={() => setConfirmKind('exit_no_save')}
                className="min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/50 px-4 text-sm font-semibold text-red-300 hover:bg-red-900/50"
              >
                <LogOut className="h-4 w-4" />
                {t('game.exitWithoutSaving')}
              </button>
            </div>
          </div>
        </div>

        <ConfirmDialog
          open={confirmKind === 'restart_round'}
          title="Restart Current Round?"
          description="This will re-deal Round cards and restore all scores to their values before this round started."
          confirmLabel="Restart Round"
          destructive
          onCancel={() => setConfirmKind(null)}
          onConfirm={() => {
            setConfirmKind(null);
            onDispatch({ type: 'RESTART_ROUND' });
          }}
        />

        <ConfirmDialog
          open={confirmKind === 'restart_match'}
          title="Restart Entire Match?"
          description="All round scores and progress in this match will be reset to zero."
          confirmLabel="Restart Match"
          destructive
          onCancel={() => setConfirmKind(null)}
          onConfirm={() => {
            setConfirmKind(null);
            onDispatch({ type: 'RESTART_MATCH' });
          }}
        />

        <ConfirmDialog
          open={confirmKind === 'exit_no_save'}
          title="Leave Current Match?"
          description="Return to the home screen without creating a new manual save."
          confirmLabel="Leave Match"
          destructive
          onCancel={() => setConfirmKind(null)}
          onConfirm={() => {
            setConfirmKind(null);
            onExitWithoutSaving();
          }}
        />
      </>
    );
  }

  return null;
}
