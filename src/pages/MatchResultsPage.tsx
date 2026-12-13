import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Copy,
  Download,
  History,
  Home,
  RotateCcw,
  Settings,
  Share2,
  Trophy,
} from 'lucide-react';
import { ConfettiBurst } from '@/components/animations/ConfettiBurst';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { getMatchHistoryById } from '@/database/repository';
import { useGameStore } from '@/stores/useGameStore';
import { playerViewToRenderState, useOnlineStore } from '@/stores/useOnlineStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useToastStore } from '@/stores/useToastStore';
import type { MatchHistoryRecord } from '@/types/app';

export function MatchResultsPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const navigate = useNavigate();
  const storeGameState = useGameStore((s) => s.gameState);
  const startMatch = useGameStore((s) => s.startMatch);
  const dispatch = useGameStore((s) => s.dispatch);
  const clearActiveGame = useGameStore((s) => s.clearActiveGame);
  const preferences = useSettingsStore((s) => s.preferences);
  const pushToast = useToastStore((s) => s.pushToast);

  const onlineRole = useOnlineStore((s) => s.role);
  const guestView = useOnlineStore((s) => s.guestView);
  const leaveRoom = useOnlineStore((s) => s.leaveRoom);
  const isOnlineGuest = onlineRole === 'guest' && guestView?.matchId === matchId;
  const gameState =
    isOnlineGuest && guestView ? playerViewToRenderState(guestView) : storeGameState;

  useEffect(() => {
    if (isOnlineGuest && guestView && guestView.phase !== 'MATCH_RESULTS' && guestView.phase !== 'ROUND_RESULTS') {
      navigate(`/game/${matchId}`, { replace: true });
    }
  }, [isOnlineGuest, guestView?.phase, matchId, navigate]);

  const [historyRecord, setHistoryRecord] = useState<MatchHistoryRecord | null>(null);

  useEffect(() => {
    if (!matchId) return;
    void getMatchHistoryById(matchId).then((rec) => {
      if (rec) setHistoryRecord(rec);
    });
  }, [matchId, gameState?.winnerIds]);

  const players = gameState
    ? gameState.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        score: p.score,
        roundsWon: p.roundsWon,
        isWinner: gameState.winnerIds.includes(p.id),
        stats: p.matchStats,
      }))
    : historyRecord?.participants.map((p) => ({
        id: p.playerId,
        name: p.name,
        avatarId: p.avatarId,
        score: p.finalScore,
        roundsWon: p.roundsWon,
        isWinner: p.isWinner,
        stats: p.stats,
      })) ?? [];

  const scoringMethod =
    gameState?.settings.scoringMethod ?? historyRecord?.scoringMethod ?? 'winner_awarded';

  const sortedRankings = [...players].sort((a, b) => {
    if (scoringMethod === 'alternative_lowest') {
      return a.score - b.score || b.roundsWon - a.roundsWon;
    }
    return b.score - a.score || b.roundsWon - a.roundsWon;
  });

  const champions = sortedRankings.filter((p) => p.isWinner);
  const roundHistory = gameState?.roundHistory ?? historyRecord?.roundResults ?? [];
  const durationSec = Math.round(
    (gameState
      ? Date.now() - gameState.matchStartedAt
      : historyRecord?.durationMs ?? 0) / 1000
  );

  const shareSummaryText = `UNO Clash Match Result!\nChampion: ${
    champions.map((c) => c.name).join(' & ') || 'Stalemate'
  }\n${sortedRankings
    .map((p, i) => `${i + 1}. ${p.name} — ${p.score} pts (${p.roundsWon} rounds)`)
    .join('\n')}`;

  const renderShareImageBlob = async (): Promise<Blob | null> => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 520;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#0B1020';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#FACC15';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.fillText('UNO CLASH — MATCH RESULTS', 48, 72);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(
      `Champion: ${champions.map((c) => c.name).join(' & ') || 'Stalemate'}`,
      48,
      128
    );

    sortedRankings.slice(0, 8).forEach((p, i) => {
      const y = 185 + i * 38;
      ctx.fillStyle = p.isWinner ? '#FACC15' : '#CBD5E1';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`${i + 1}. ${p.name}`, 48, y);
      ctx.fillText(`${p.score} pts (${p.roundsWon}W)`, 620, y);
    });

    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  };

  const handleDownloadResultImage = async () => {
    const blob = await renderShareImageBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uno-clash-result-${matchId ?? 'match'}.png`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareSummaryText);
      pushToast({ type: 'success', title: 'Result copied to clipboard' });
    } catch {
      pushToast({ type: 'warning', title: 'Clipboard unavailable' });
    }
  };

  const handleWebShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'UNO Clash Result',
          text: shareSummaryText,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyText();
  };

  const handleRematch = async () => {
    if (gameState) {
      dispatch({ type: 'RESTART_MATCH' });
      navigate(`/game/${gameState.matchId}`);
      return;
    }
    if (historyRecord) {
      const next = await startMatch({
        players: historyRecord.participants.map((p) => ({
          id: p.playerId,
          profileId: p.profileId,
          name: p.name,
          avatarId: p.avatarId,
          isAI: p.isAI,
          aiDifficulty: p.aiDifficulty,
        })),
        settings: historyRecord.settings,
      });
      navigate(`/game/${next.matchId}`);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B1020] text-slate-100 py-8 px-4">
      <ConfettiBurst
        active={champions.length > 0}
        reducedMotion={preferences.reducedMotion || preferences.animationSpeed === 'off'}
      />

      <div className="mx-auto max-w-4xl space-y-6">
        {/* Champion Banner */}
        <section className="rounded-3xl border border-yellow-400/40 bg-gradient-to-br from-slate-900 via-[#111D35] to-amber-950/40 p-6 sm:p-10 text-center shadow-2xl space-y-4">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-yellow-400/20 text-yellow-400 mx-auto">
            <Trophy className="h-10 w-10" />
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-yellow-400">
            Final Match Results • {roundHistory.length} Round(s) • {durationSec}s
          </p>
          <h1 className="text-3xl sm:text-5xl font-black text-white">
            {champions.length > 0
              ? `${champions.map((c) => c.name).join(' & ')} ${
                  champions.length > 1 ? 'Tie for Victory!' : 'Wins the Match!'
                }`
              : 'Match Complete'}
          </h1>
          <div className="flex justify-center gap-3 pt-2">
            {champions.map((c) => (
              <AvatarBadge key={c.id} avatarId={c.avatarId} name={c.name} size="lg" />
            ))}
          </div>
        </section>

        {/* Cumulative Standings */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-3 overflow-x-auto">
          <h2 className="text-lg font-extrabold text-white">Final Standings &amp; Cumulative Scoreboard</h2>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3">Player</th>
                {roundHistory.map((r) => (
                  <th key={r.roundNumber} className="py-2 px-2 text-right">
                    R{r.roundNumber}
                  </th>
                ))}
                <th className="py-2 px-2 text-right">Rounds</th>
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {sortedRankings.map((p, idx) => (
                <tr key={p.id} className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-black text-yellow-400">#{idx + 1}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <AvatarBadge avatarId={p.avatarId} name={p.name} size="xs" />
                      <span className="font-bold text-white">{p.name}</span>
                    </div>
                  </td>
                  {roundHistory.map((r) => {
                    const rr = r.playerResults.find((x) => x.playerId === p.id);
                    return (
                      <td key={r.roundNumber} className="py-2.5 px-2 text-right text-slate-300">
                        {rr?.awardedPoints ?? 0}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-2 text-right text-slate-300">{p.roundsWon}</td>
                  <td className="py-2.5 pl-2 text-right font-black text-white">{p.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Share & Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isOnlineGuest && (
            <button
              type="button"
              data-testid="rematch-btn"
              onClick={handleRematch}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl bg-yellow-400 px-5 py-2.5 font-black text-slate-950 hover:bg-yellow-300"
            >
              <RotateCcw className="h-4 w-4" />
              Rematch
            </button>
          )}
          <Link
            to="/game/setup"
            onClick={() => {
              if (onlineRole !== 'none') leaveRoom();
              clearActiveGame();
            }}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" />
            Change Settings
          </Link>
          <Link
            to="/history"
            onClick={() => clearActiveGame()}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <History className="h-4 w-4" />
            Match History
          </Link>
          <button
            type="button"
            onClick={handleWebShare}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <Share2 className="h-4 w-4" />
            Share
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <Copy className="h-4 w-4" />
            Copy
          </button>
          <button
            type="button"
            onClick={handleDownloadResultImage}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Image
          </button>
          <Link
            to="/"
            onClick={() => {
              if (onlineRole !== 'none') leaveRoom();
              clearActiveGame();
            }}
            className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-bold hover:bg-slate-800"
          >
            <Home className="h-4 w-4" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
