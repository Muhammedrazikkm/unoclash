import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Home, Save, Trophy } from 'lucide-react';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { ClashCard } from '@/components/cards/ClashCard';
import { ConfettiBurst } from '@/components/animations/ConfettiBurst';
import { useGameStore } from '@/stores/useGameStore';
import { playerViewToRenderState, useOnlineStore } from '@/stores/useOnlineStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { determineMatchWinner } from '@/game-engine/scoring';

export function RoundResultsPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const storeGameState = useGameStore((s) => s.gameState);
  const loadMatch = useGameStore((s) => s.loadMatch);
  const dispatch = useGameStore((s) => s.dispatch);
  const saveManualSlot = useGameStore((s) => s.saveManualSlot);
  const clearActiveGame = useGameStore((s) => s.clearActiveGame);
  const preferences = useSettingsStore((s) => s.preferences);

  const onlineRole = useOnlineStore((s) => s.role);
  const guestView = useOnlineStore((s) => s.guestView);
  const leaveRoom = useOnlineStore((s) => s.leaveRoom);
  const isOnlineGuest = onlineRole === 'guest' && guestView?.matchId === matchId;
  const gameState =
    isOnlineGuest && guestView ? playerViewToRenderState(guestView) : storeGameState;

  useEffect(() => {
    if (matchId && !isOnlineGuest && (!storeGameState || storeGameState.matchId !== matchId)) {
      void loadMatch(matchId);
    }
  }, [matchId, isOnlineGuest, storeGameState, loadMatch]);

  useEffect(() => {
    if (gameState && matchId && gameState.phase !== 'ROUND_RESULTS' && gameState.phase !== 'MATCH_RESULTS') {
      navigate(`/game/${matchId}`, { replace: true });
    }
  }, [gameState?.phase, matchId, navigate]);

  if (!gameState) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-[#0B1020] text-slate-200 p-4">
        <Link to="/" className="rounded-xl bg-yellow-400 px-5 py-3 font-bold text-slate-950">
          Return Home
        </Link>
      </div>
    );
  }

  const lastRound = gameState.roundHistory[gameState.roundHistory.length - 1];
  const winner = lastRound?.winnerId
    ? gameState.players.find((p) => p.id === lastRound.winnerId)
    : null;
  const matchEval = determineMatchWinner(gameState);

  return (
    <div className="min-h-[100dvh] bg-[#0B1020] text-slate-100 py-8 px-4">
      <ConfettiBurst
        active={Boolean(winner)}
        reducedMotion={preferences.reducedMotion || preferences.animationSpeed === 'off'}
      />

      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-3xl border border-yellow-400/30 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/50 p-6 sm:p-8 text-center shadow-2xl space-y-4">
          <Trophy className="h-12 w-12 text-yellow-400 mx-auto" />
          <p className="text-xs font-bold uppercase tracking-widest text-yellow-400">
            Round {lastRound?.roundNumber ?? gameState.roundNumber} Complete
          </p>

          {winner ? (
            <div className="flex flex-col items-center gap-3">
              <AvatarBadge avatarId={winner.avatarId} name={winner.name} size="lg" />
              <h1 className="text-2xl sm:text-4xl font-black text-white">
                {winner.name} Wins Round {lastRound?.roundNumber}!
              </h1>
              <p className="text-sm text-emerald-300 font-bold">
                +
                {lastRound?.playerResults.find((r) => r.playerId === winner.id)?.awardedPoints ??
                  0}{' '}
                points awarded • Duration: {Math.round((lastRound?.durationMs ?? 0) / 1000)}s
              </p>
            </div>
          ) : (
            <div>
              <h1 className="text-2xl sm:text-4xl font-black text-white">
                Round Ended in Stalemate
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                No legal moves or recyclable draw cards remained. Zero points awarded.
              </p>
            </div>
          )}
        </div>

        {/* Player Breakdown & Revealed Hands */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-4">
          <h2 className="text-lg font-extrabold text-white">Round Breakdown &amp; Remaining Hands</h2>
          <div className="space-y-3">
            {lastRound?.playerResults.map((res) => (
              <div
                key={res.playerId}
                className="rounded-xl border border-white/10 bg-slate-950/70 p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <AvatarBadge avatarId={res.avatarId} name={res.name} size="sm" />
                    <div>
                      <p className="font-bold text-white">{res.name}</p>
                      <p className="text-xs text-slate-400">
                        Played: {res.stats.cardsPlayed} • Drawn: {res.stats.cardsDrawn} • UNO:{' '}
                        {res.stats.unoDeclarations} • Penalties: {res.stats.unoPenalties}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black text-yellow-400">
                      {res.newScore} pts total
                    </p>
                    <p className="text-xs text-slate-400">
                      Prev: {res.previousScore} (+{res.awardedPoints}) • {res.roundsWon} rounds won
                    </p>
                  </div>
                </div>

                {res.remainingCards.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-xs text-slate-400 mr-1">
                      Remaining ({res.remainingPoints} pts):
                    </span>
                    {res.remainingCards.map((c) => (
                      <ClashCard
                        key={c.id}
                        card={c}
                        themeId={preferences.cardTheme}
                        size="xs"
                        interactive={false}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-bold text-emerald-400">Hand Cleared!</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {isOnlineGuest ? (
            <div className="rounded-2xl border border-sky-400/30 bg-sky-950/50 px-5 py-3 text-sm font-bold text-sky-200">
              Waiting for the room host to start the next round...
            </div>
          ) : matchEval.needsTiebreakerOption ? (
            <button
              type="button"
              onClick={() => dispatch({ type: 'START_TIEBREAKER' })}
              className="min-h-[50px] inline-flex items-center gap-2 rounded-2xl bg-yellow-400 px-6 py-3 font-black text-slate-950 hover:bg-yellow-300"
            >
              Play Tiebreaker Round
              <ArrowRight className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="next-round-btn"
              onClick={() => dispatch({ type: 'START_NEXT_ROUND' })}
              className="min-h-[50px] inline-flex items-center gap-2 rounded-2xl bg-yellow-400 px-6 py-3 font-black text-slate-950 hover:bg-yellow-300"
            >
              Next Round
              <ArrowRight className="h-5 w-5" />
            </button>
          )}

          {!isOnlineGuest && gameState.stalemateCount >= 2 && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'END_MATCH_STALEMATE' })}
              className="min-h-[50px] rounded-2xl border border-amber-400/35 bg-amber-500/15 px-5 py-3 text-sm font-bold text-amber-200"
            >
              End Match Due to Stalemate
            </button>
          )}

          {!isOnlineGuest && (
            <button
              type="button"
              onClick={async () => {
                await saveManualSlot(`After Round ${gameState.roundNumber}`);
                if (onlineRole !== 'none') leaveRoom();
                clearActiveGame();
                navigate('/');
              }}
              className="min-h-[50px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-5 py-3 text-sm font-bold hover:bg-slate-800"
            >
              <Save className="h-4 w-4" />
              Save &amp; Exit
            </button>
          )}

          <Link
            to="/"
            onClick={() => {
              if (onlineRole !== 'none') leaveRoom();
              clearActiveGame();
            }}
            className="min-h-[50px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-5 py-3 text-sm font-bold hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
