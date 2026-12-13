import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Layers,
  Pause,
  RotateCw,
  RotateCcw,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ClashCard } from '@/components/cards/ClashCard';
import { CardBack } from '@/components/cards/CardBack';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { GameDialogs } from '@/components/dialogs/GameDialogs';
import { DynamicTableLayout } from '@/components/game/DynamicTableLayout';
import { PlayerHand } from '@/components/game/PlayerHand';
import { getPlayableCards, needsPassAndPlayHandover } from '@/game-engine';
import type { Card, GameAction } from '@/game-engine/types';
import { useGameStore } from '@/stores/useGameStore';
import { playerViewToRenderState, useOnlineStore } from '@/stores/useOnlineStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { CARD_THEMES, COLOR_SYMBOLS, TABLE_THEMES } from '@/themes';
import type { HandSortMode } from '@/types/app';

function formatMatchClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function GameArenaPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const storeGameState = useGameStore((s) => s.gameState);
  const isLoading = useGameStore((s) => s.isLoading);
  const loadError = useGameStore((s) => s.loadError);
  const loadMatch = useGameStore((s) => s.loadMatch);
  const localDispatch = useGameStore((s) => s.dispatch);
  const saveManualSlot = useGameStore((s) => s.saveManualSlot);
  const clearActiveGame = useGameStore((s) => s.clearActiveGame);
  const tickTimer = useGameStore((s) => s.tickTimer);

  const onlineRole = useOnlineStore((s) => s.role);
  const roomCode = useOnlineStore((s) => s.roomCode);
  const localOnlinePlayerId = useOnlineStore((s) => s.localPlayerId);
  const guestView = useOnlineStore((s) => s.guestView);
  const sendGuestAction = useOnlineStore((s) => s.sendGuestAction);
  const leaveRoom = useOnlineStore((s) => s.leaveRoom);

  const isOnlineGuest = onlineRole === 'guest' && guestView?.matchId === matchId;
  const gameState = isOnlineGuest && guestView ? playerViewToRenderState(guestView) : storeGameState;
  const dispatch = (action: GameAction) => {
    if (isOnlineGuest) {
      sendGuestAction(action);
    } else {
      localDispatch(action);
    }
  };

  const preferences = useSettingsStore((s) => s.preferences);
  const updatePreferences = useSettingsStore((s) => s.updatePreferences);

  const [sortMode, setSortMode] = useState<HandSortMode>(
    preferences.autoSortHand ? preferences.defaultHandSort : 'manual'
  );
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);
  const [manualSaveOpen, setManualSaveOpen] = useState(false);
  const [manualSaveLabel, setManualSaveLabel] = useState('');
  const [dragOverDiscard, setDragOverDiscard] = useState(false);

  // Load saved match if navigated directly or after browser refresh (skip for P2P guests)
  useEffect(() => {
    if (!matchId || isOnlineGuest) return;
    if (!storeGameState || storeGameState.matchId !== matchId) {
      void loadMatch(matchId);
    }
  }, [matchId, isOnlineGuest, storeGameState, loadMatch]);

  // Navigate to round/match results when round ends
  useEffect(() => {
    if (!gameState || !matchId) return;
    if (gameState.phase === 'ROUND_RESULTS') {
      if (gameState.winnerIds.length > 0) {
        navigate(`/game/${matchId}/results`, { replace: true });
      } else {
        navigate(`/game/${matchId}/round-results`, { replace: true });
      }
    } else if (gameState.phase === 'MATCH_RESULTS') {
      navigate(`/game/${matchId}/results`, { replace: true });
    }
  }, [gameState?.phase, gameState?.winnerIds.length, matchId, navigate]);

  // Monotonic turn & match timer loop (host / local only; guests receive synced state)
  useEffect(() => {
    if (isOnlineGuest) return;
    if (!gameState?.timer.enabled && gameState?.matchRemainingMs === null) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      tickTimer(delta);
    }, 250);
    return () => clearInterval(id);
  }, [isOnlineGuest, gameState?.timer.enabled, gameState?.matchRemainingMs !== null, tickTimer]);

  // Pause & hide private cards if browser tab is backgrounded in multi-human mode
  useEffect(() => {
    const onVis = () => {
      const curr = useGameStore.getState().gameState;
      if (!curr) return;
      if (
        document.hidden &&
        needsPassAndPlayHandover(curr) &&
        curr.phase !== 'PAUSED' &&
        curr.phase !== 'PLAYER_HANDOVER' &&
        curr.phase !== 'ROUND_RESULTS'
      ) {
        dispatch({ type: 'PAUSE' });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [dispatch]);

  const currentPlayer = gameState?.players[gameState.currentPlayerIndex] ?? null;
  const multiHuman = gameState ? needsPassAndPlayHandover(gameState) : false;

  // Determine which human sits at the bottom
  const bottomHuman = useMemo(() => {
    if (!gameState) return null;
    if (gameState.settings.mode === 'online' && localOnlinePlayerId) {
      return gameState.players.find((p) => p.id === localOnlinePlayerId) ?? gameState.players[0];
    }
    if (multiHuman) {
      if (currentPlayer && !currentPlayer.isAI) return currentPlayer;
      return gameState.players.find((p) => !p.isAI) ?? gameState.players[0];
    }
    return gameState.players.find((p) => !p.isAI) ?? gameState.players[0];
  }, [gameState, multiHuman, currentPlayer, localOnlinePlayerId]);

  const isPrivacyLocked =
    !gameState ||
    gameState.phase === 'PLAYER_HANDOVER' ||
    gameState.phase === 'PAUSED' ||
    gameState.phase === 'UNO_REACTION_WINDOW' ||
    gameState.phase === 'JUMP_IN_REACTION_WINDOW';

  const bottomHand = useMemo(() => {
    if (!gameState || !bottomHuman || isPrivacyLocked) return [];
    if (multiHuman && currentPlayer?.id !== bottomHuman.id) return [];
    return gameState.hands[bottomHuman.id] ?? [];
  }, [gameState, bottomHuman, isPrivacyLocked, multiHuman, currentPlayer?.id]);

  const isBottomHumanTurn = Boolean(
    gameState &&
      bottomHuman &&
      currentPlayer?.id === bottomHuman.id &&
      !bottomHuman.isAI &&
      (gameState.phase === 'WAITING_FOR_TURN' ||
        gameState.phase === 'WAITING_FOR_DRAWN_CARD_DECISION' ||
        gameState.phase === 'WAITING_FOR_STACK_RESPONSE')
  );

  const playableIds = useMemo(() => {
    if (!gameState || !bottomHuman || !isBottomHumanTurn) return new Set<string>();
    if (isOnlineGuest && guestView) {
      return new Set(guestView.playableCardIds);
    }
    return new Set(getPlayableCards(gameState, bottomHuman.id).map((c) => c.id));
  }, [gameState, bottomHuman, isBottomHumanTurn, isOnlineGuest, guestView]);

  const vulnerableOpponent = useMemo(() => {
    if (!gameState || !bottomHuman) return null;
    return (
      gameState.players.find(
        (p) => p.id !== bottomHuman.id && p.unoVulnerable && !p.unoDeclared
      ) ?? null
    );
  }, [gameState, bottomHuman]);

  // Global keyboard shortcuts (D=Draw, P=Pass, U=UNO, Escape=Pause)
  useEffect(() => {
    if (!preferences.keyboardShortcuts || !gameState) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (gameState.phase === 'PAUSED') dispatch({ type: 'RESUME' });
        else if (gameState.phase !== 'PLAYER_HANDOVER') dispatch({ type: 'PAUSE' });
        return;
      }

      if (!bottomHuman || !isBottomHumanTurn) return;
      const lower = e.key.toLowerCase();
      if (lower === 'd' && gameState.phase === 'WAITING_FOR_TURN') {
        dispatch({ type: 'DRAW_CARD', playerId: bottomHuman.id });
      } else if (lower === 'p' && gameState.phase === 'WAITING_FOR_DRAWN_CARD_DECISION') {
        dispatch({ type: 'PASS_TURN', playerId: bottomHuman.id });
      } else if (lower === 'u') {
        dispatch({ type: 'DECLARE_UNO', playerId: bottomHuman.id });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preferences.keyboardShortcuts, gameState, bottomHuman, isBottomHumanTurn, dispatch]);

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-[#0B1020] text-slate-200">
        <div className="text-center space-y-2">
          <RotateCw className="h-8 w-8 animate-spin text-yellow-400 mx-auto" />
          <p className="text-sm font-bold">Loading match...</p>
        </div>
      </div>
    );
  }

  if (!gameState || !bottomHuman || loadError) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-[#0B1020] p-4 text-slate-100">
        <div className="max-w-md w-full rounded-2xl border border-white/15 bg-slate-900 p-6 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-amber-400 mx-auto" />
          <h1 className="text-xl font-black">Match Unavailable</h1>
          <p className="text-sm text-slate-300">
            {loadError ?? 'This match could not be found in local storage.'}
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/"
              className="min-h-[44px] inline-flex items-center rounded-xl bg-yellow-400 px-4 py-2 text-sm font-bold text-slate-950"
            >
              Return Home
            </Link>
            <Link
              to="/saved-games"
              className="min-h-[44px] inline-flex items-center rounded-xl border border-white/15 bg-slate-800 px-4 py-2 text-sm font-bold text-white"
            >
              Saved Games
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tableTheme = TABLE_THEMES[preferences.tableTheme] ?? TABLE_THEMES.classic_green;
  const cardTheme = CARD_THEMES[preferences.cardTheme] ?? CARD_THEMES.classic_inspired;
  const activeColorPalette = cardTheme.colors[gameState.activeColor];
  const topDiscard = gameState.discardPile[gameState.discardPile.length - 1] ?? null;
  const dealer = gameState.players[gameState.dealerIndex];
  const handsCount =
    isOnlineGuest && guestView
      ? guestView.opponentCardCounts
      : Object.fromEntries(
          gameState.players.map((p) => [p.id, gameState.hands[p.id]?.length ?? 0])
        );
  const drawPileCount =
    isOnlineGuest && guestView ? guestView.drawPileCount : gameState.drawPile.length;
  const timerPercent =
    gameState.timer.enabled && gameState.timer.durationSeconds > 0
      ? (gameState.timer.remainingMs / (gameState.timer.durationSeconds * 1000)) * 100
      : null;

  const canDeclareUno =
    (bottomHand.length === 2 && isBottomHumanTurn && !bottomHuman.unoPreDeclared) ||
    (bottomHand.length === 1 && !bottomHuman.unoDeclared);

  const canPass =
    isBottomHumanTurn &&
    gameState.phase === 'WAITING_FOR_DRAWN_CARD_DECISION' &&
    !(gameState.settings.houseRules.enabled && gameState.settings.houseRules.forcePlayDrawn);

  const canDraw = isBottomHumanTurn && gameState.phase === 'WAITING_FOR_TURN';

  const handlePlayCard = (card: Card) => {
    if (!bottomHuman) return;
    dispatch({ type: 'PLAY_CARD', playerId: bottomHuman.id, cardId: card.id });
  };

  const centerTable = (
    <div
      className={`relative w-full max-w-md rounded-[2rem] border-2 ${tableTheme.borderColor} bg-gradient-to-br ${tableTheme.feltClass} p-4 sm:p-6 shadow-2xl flex flex-col items-center gap-3`}
    >
      {/* Active Color & Direction Pill */}
      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
        <div
          data-testid="active-color-indicator"
          style={{
            backgroundColor: activeColorPalette.bg,
            color: activeColorPalette.text,
            borderColor: activeColorPalette.border,
          }}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-black shadow"
        >
          <span aria-hidden="true">{COLOR_SYMBOLS[gameState.activeColor]}</span>
          <span className="capitalize">{t(`colors.${gameState.activeColor}`)}</span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/70 px-3 py-1 font-bold text-slate-100">
          {gameState.direction === 1 ? (
            <RotateCw className="h-3.5 w-3.5 text-yellow-400" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5 text-yellow-400" />
          )}
          <span>
            {gameState.direction === 1 ? t('game.clockwise') : t('game.counterclockwise')}
          </span>
        </div>
      </div>

      {/* Draw & Discard Piles */}
      <div className="flex items-center justify-center gap-5 sm:gap-8 py-1">
        {/* Draw Pile */}
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            data-testid="draw-pile-btn"
            disabled={!canDraw}
            onClick={() => dispatch({ type: 'DRAW_CARD', playerId: bottomHuman.id })}
            aria-label={`Draw card (${drawPileCount} left in pile)`}
            className="relative group rounded-xl disabled:opacity-75 disabled:cursor-not-allowed transition-transform hover:scale-105 active:scale-95"
          >
            <CardBack backId={preferences.cardBack} size="md" label="Draw pile" />
            <span className="absolute -bottom-2 -right-2 rounded-full bg-slate-950 border border-white/25 px-2 py-0.5 text-[11px] font-black text-yellow-400 shadow">
              {drawPileCount}
            </span>
          </button>
          <span className="text-[11px] font-semibold text-slate-200/90 mt-1">
            {t('game.drawPile')}
          </span>
        </div>

        {/* Discard Pile (also drag-drop target) */}
        <div
          className="flex flex-col items-center gap-1"
          onDragOver={(e) => {
            if (preferences.dragAndDrop && isBottomHumanTurn) {
              e.preventDefault();
              setDragOverDiscard(true);
            }
          }}
          onDragLeave={() => setDragOverDiscard(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverDiscard(false);
            const cardId = e.dataTransfer.getData('text/plain');
            if (cardId && playableIds.has(cardId)) {
              dispatch({ type: 'PLAY_CARD', playerId: bottomHuman.id, cardId });
            }
          }}
        >
          <div
            data-testid="discard-pile"
            className={`rounded-2xl transition-all ${
              dragOverDiscard ? 'ring-4 ring-yellow-400 scale-105' : ''
            }`}
          >
            {topDiscard && (
              <ClashCard
                card={topDiscard}
                themeId={preferences.cardTheme}
                activeColorOverride={gameState.activeColor}
                size="md"
                interactive={false}
              />
            )}
          </div>
          <span className="text-[11px] font-semibold text-slate-200/90 mt-1">
            {t('game.discardPile')}
          </span>
        </div>
      </div>

      {/* Status banner: AI thinking, drawn decision, or challenge outcome */}
      <div aria-live="polite" className="min-h-[24px] text-center">
        {currentPlayer?.isAI ? (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/70 px-3 py-1 text-xs font-bold text-sky-300">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            {t('game.aiThinking', { name: currentPlayer.name })}
          </p>
        ) : gameState.phase === 'WAITING_FOR_DRAWN_CARD_DECISION' ? (
          <p className="rounded-full bg-yellow-400/20 border border-yellow-400/40 px-3 py-1 text-xs font-bold text-yellow-200">
            Drawn card is playable! Play it now or click Pass / Keep.
          </p>
        ) : (
          <p className="text-xs font-bold text-slate-200">
            {currentPlayer?.id === bottomHuman.id
              ? t('game.yourTurn')
              : `${currentPlayer?.name}'s Turn`}
            {gameState.timer.enabled && (
              <span className="ml-2 text-yellow-300">
                ({Math.ceil(gameState.timer.remainingMs / 1000)}s)
              </span>
            )}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <div
      style={{ background: tableTheme.bgGradient }}
      className="min-h-[100dvh] flex flex-col justify-between text-slate-100 safe-area-pt safe-area-pb overflow-x-hidden"
    >
      {/* Top Game Info Bar */}
      <header className="border-b border-white/10 bg-slate-950/75 backdrop-blur-md px-3 py-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setLeaveConfirmOpen(true)}
              aria-label={t('game.leave')}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black">
                <span className="text-yellow-400">
                  {t('game.round')} {gameState.roundNumber}
                  {gameState.settings.format === 'fixed_rounds'
                    ? `/${gameState.settings.totalRounds}`
                    : ''}
                </span>
                <span className="text-slate-400 hidden sm:inline">•</span>
                <span className="hidden sm:inline capitalize text-slate-200">
                  {gameState.settings.mode}
                  {roomCode ? ` (${roomCode})` : ''}
                </span>
                {gameState.matchRemainingMs !== null && (
                  <span className="rounded-full bg-amber-400/20 border border-amber-400/35 px-2 py-0.5 text-[11px] font-mono text-amber-300">
                    {formatMatchClock(gameState.matchRemainingMs)}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {gameState.settings.houseRules.enabled ? 'Custom Rules' : 'Classic Rules'} •{' '}
                {bottomHuman.name}: {bottomHuman.score} pts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => updatePreferences({ muted: !preferences.muted })}
              aria-label={preferences.muted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-slate-900 hover:bg-slate-800"
            >
              {preferences.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowScoreboard((v) => !v)}
              aria-label={t('game.scoreboard')}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs font-bold hover:bg-slate-800"
            >
              <Trophy className="h-4 w-4 text-yellow-400" />
              <span className="hidden sm:inline">{t('game.scoreboard')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              aria-label={t('game.activityLog')}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs font-bold hover:bg-slate-800"
            >
              <ScrollText className="h-4 w-4 text-sky-400" />
              <span className="hidden sm:inline">{t('game.activityLog')}</span>
            </button>

            {!isOnlineGuest && (
              <button
                type="button"
                data-testid="pause-btn"
                onClick={() => dispatch({ type: 'PAUSE' })}
                aria-label={t('game.pause')}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-2.5 text-xs font-bold hover:bg-slate-800"
              >
                <Pause className="h-4 w-4" />
                <span className="hidden sm:inline">{t('game.pause')}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Arena + Optional Desktop Side Panels */}
      <div className="flex-1 mx-auto w-full max-w-7xl px-2 sm:px-4 py-2 sm:py-3 grid grid-cols-1 xl:grid-cols-[1fr_290px] gap-4 items-center">
        <div className="flex flex-col items-center justify-center gap-3 min-w-0">
          {/* Last Challenge Outcome Banner */}
          {gameState.lastChallengeOutcome && (
            <div className="w-full max-w-xl rounded-2xl border border-amber-400/35 bg-slate-900/95 p-3 text-xs flex flex-col gap-2 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-amber-300">
                  {gameState.lastChallengeOutcome.success
                    ? 'Challenge Successful! Offender drew 4 cards.'
                    : 'Challenge Failed! Challenger drew 6 cards.'}
                </span>
                <span className="text-slate-400">Revealed Hand:</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {gameState.lastChallengeOutcome.revealedHand.map((c) => (
                  <ClashCard
                    key={c.id}
                    card={c}
                    themeId={preferences.cardTheme}
                    size="xs"
                    interactive={false}
                  />
                ))}
              </div>
            </div>
          )}

          <DynamicTableLayout
            players={gameState.players}
            handsCount={handsCount}
            bottomPlayerId={bottomHuman.id}
            currentPlayerId={currentPlayer?.id ?? ''}
            dealerId={dealer?.id ?? ''}
            direction={gameState.direction}
            cardBack={preferences.cardBack}
            timerPercent={timerPercent}
            onCatchUno={(targetId) =>
              dispatch({ type: 'CATCH_UNO', catcherId: bottomHuman.id, targetId })
            }
            centerTable={centerTable}
          />
        </div>

        {/* Desktop Side Panel (Scoreboard + Activity Log) */}
        <aside className="hidden xl:flex flex-col gap-3 h-full max-h-[520px]">
          <div className="rounded-2xl border border-white/10 bg-slate-950/75 p-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-yellow-400 mb-2 flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5" />
              {t('game.scoreboard')}
            </h2>
            <div className="space-y-1.5 text-xs">
              {gameState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg bg-slate-900/80 px-2.5 py-1.5"
                >
                  <span className="font-semibold truncate max-w-[130px]">{p.name}</span>
                  <span className="text-slate-400">
                    {handsCount[p.id]}c • <strong className="text-white">{p.score}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 flex flex-col rounded-2xl border border-white/10 bg-slate-950/75 p-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-sky-400 mb-2 flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" />
              {t('game.activityLog')}
            </h2>
            <div className="clash-scroll flex-1 overflow-y-auto space-y-1.5 text-[11px] text-slate-300 pr-1">
              {[...gameState.logs].reverse().map((entry) => (
                <p key={entry.id} className="leading-snug border-b border-white/5 pb-1">
                  {entry.fallbackText}
                </p>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Controls + Player Hand */}
      <div className="mx-auto w-full max-w-7xl px-2 sm:px-4 pb-2 space-y-2">
        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-black text-white">{bottomHuman.name}</span>
            <span className="rounded-full bg-slate-900/80 border border-white/10 px-2.5 py-0.5 text-slate-300">
              {bottomHuman.score} pts • {bottomHuman.roundsWon} rounds won
            </span>
            {bottomHuman.unoPreDeclared && (
              <span className="rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                UNO Ready!
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="draw-btn"
              disabled={!canDraw}
              onClick={() => dispatch({ type: 'DRAW_CARD', playerId: bottomHuman.id })}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Layers className="h-4 w-4 text-sky-400" />
              {t('game.draw')}
            </button>

            <button
              type="button"
              data-testid="pass-btn"
              disabled={!canPass}
              onClick={() => dispatch({ type: 'PASS_TURN', playerId: bottomHuman.id })}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-slate-900 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowRight className="h-4 w-4 text-amber-400" />
              {t('game.pass')}
            </button>

            <button
              type="button"
              data-testid="uno-btn"
              disabled={!canDeclareUno}
              onClick={() => dispatch({ type: 'DECLARE_UNO', playerId: bottomHuman.id })}
              className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs sm:text-sm font-black shadow-lg transition-transform ${
                canDeclareUno
                  ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white hover:scale-105 animate-pulse'
                  : 'bg-slate-800/80 text-slate-400 border border-white/10 opacity-50 cursor-not-allowed'
              }`}
            >
              {t('game.uno')}
            </button>

            {vulnerableOpponent && (
              <button
                type="button"
                data-testid="catch-uno-btn"
                onClick={() =>
                  dispatch({
                    type: 'CATCH_UNO',
                    catcherId: bottomHuman.id,
                    targetId: vulnerableOpponent.id,
                  })
                }
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs sm:text-sm font-black text-slate-950 hover:bg-amber-300 animate-bounce"
              >
                <ShieldAlert className="h-4 w-4" />
                Catch {vulnerableOpponent.name}!
              </button>
            )}
          </div>
        </div>

        <PlayerHand
          hand={bottomHand}
          playableCardIds={playableIds}
          isMyTurn={isBottomHumanTurn}
          cardTheme={preferences.cardTheme}
          cardSizePref={preferences.cardSize}
          animationSpeed={preferences.animationSpeed}
          playableHints={preferences.playableHints}
          confirmCardPlay={preferences.confirmCardPlay}
          doubleTapToPlay={preferences.doubleTapToPlay}
          dragAndDrop={preferences.dragAndDrop}
          keyboardShortcuts={preferences.keyboardShortcuts}
          multipleCardPlayEnabled={
            gameState.settings.houseRules.enabled &&
            gameState.settings.houseRules.multipleCardPlay
          }
          isPracticeMode={gameState.settings.mode === 'practice'}
          activeColor={gameState.activeColor}
          topDiscard={topDiscard}
          sortMode={sortMode}
          onChangeSortMode={setSortMode}
          onPlayCard={handlePlayCard}
          onPlayMultiple={(cardIds) =>
            dispatch({ type: 'PLAY_MULTIPLE_CARDS', playerId: bottomHuman.id, cardIds })
          }
        />
      </div>

      {/* Collapsible Scoreboard Drawer (mobile/tablet) */}
      {showScoreboard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Match scoreboard"
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-white">{t('game.scoreboard')}</h2>
              <button
                type="button"
                onClick={() => setShowScoreboard(false)}
                className="min-h-[40px] px-3 rounded-lg bg-slate-800 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 text-sm">
              {gameState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl bg-slate-800/80 px-3 py-2"
                >
                  <span className="font-bold">{p.name}</span>
                  <span>
                    {handsCount[p.id]} cards • <strong>{p.score} pts</strong> ({p.roundsWon}W)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Activity Log Drawer (mobile/tablet) */}
      {showLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Game activity log"
          className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-md max-h-[75dvh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-black text-white">{t('game.activityLog')}</h2>
              <button
                type="button"
                onClick={() => setShowLog(false)}
                className="min-h-[40px] px-3 rounded-lg bg-slate-800 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="clash-scroll flex-1 overflow-y-auto space-y-2 text-xs text-slate-300">
              {[...gameState.logs].reverse().map((entry) => (
                <p key={entry.id} className="border-b border-white/10 pb-1.5">
                  {entry.fallbackText}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Game Overlays */}
      <GameDialogs
        gameState={gameState}
        cardTheme={preferences.cardTheme}
        onDispatch={dispatch}
        onSaveAndExit={async () => {
          await saveManualSlot(`${gameState.settings.mode} • Round ${gameState.roundNumber}`);
          clearActiveGame();
          navigate('/');
        }}
        onExitWithoutSaving={() => {
          clearActiveGame();
          navigate('/');
        }}
        onOpenManualSave={() => {
          setManualSaveLabel(`${gameState.settings.mode} • Round ${gameState.roundNumber}`);
          setManualSaveOpen(true);
        }}
      />

      {/* Manual Save Modal */}
      {manualSaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save game slot"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-5 space-y-4">
            <h2 className="text-lg font-black text-white">Save Game Slot</h2>
            <input
              type="text"
              value={manualSaveLabel}
              onChange={(e) => setManualSaveLabel(e.target.value)}
              placeholder="Save name"
              className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualSaveOpen(false)}
                className="min-h-[42px] rounded-xl bg-slate-800 px-4 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveManualSlot(manualSaveLabel || 'Saved Match');
                  setManualSaveOpen(false);
                }}
                className="min-h-[42px] rounded-xl bg-yellow-400 px-4 text-xs font-black text-slate-950"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Leave Match Confirmation */}
      <ConfirmDialog
        open={leaveConfirmOpen}
        title="Leave Game?"
        description="Your match is auto-saved after every turn. Return to the Home menu?"
        confirmLabel="Leave to Home"
        onCancel={() => setLeaveConfirmOpen(false)}
        onConfirm={() => {
          setLeaveConfirmOpen(false);
          if (onlineRole !== 'none') leaveRoom();
          clearActiveGame();
          navigate('/');
        }}
      />
    </div>
  );
}
