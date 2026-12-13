import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, Eye, RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  clearMatchHistory,
  deleteMatchHistoryItem,
  listMatchHistory,
  sanitizeExportFilename,
} from '@/database/repository';
import { useGameStore } from '@/stores/useGameStore';
import type { MatchHistoryRecord } from '@/types/app';

export function MatchHistoryPage() {
  const { matchId } = useParams<{ matchId?: string }>();
  const navigate = useNavigate();
  const startMatch = useGameStore((s) => s.startMatch);

  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [outcomeFilter, setOutcomeFilter] = useState<string>('all');
  const [aiFilter, setAiFilter] = useState<string>('all');
  const [clearConfirm, setClearConfirm] = useState(false);

  const refresh = async () => {
    const list = await listMatchHistory();
    setHistory(list);
  };

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    return history.filter((m) => {
      if (modeFilter !== 'all' && m.gameMode !== modeFilter) return false;
      if (aiFilter !== 'all' && m.aiDifficulty !== aiFilter) return false;
      if (outcomeFilter !== 'all') {
        const humanWinners = m.participants.filter((p) => !p.isAI && p.isWinner);
        if (outcomeFilter === 'wins' && humanWinners.length === 0) return false;
        if (outcomeFilter === 'losses' && humanWinners.length > 0) return false;
        if (outcomeFilter === 'ties' && m.winnerIds.length <= 1) return false;
      }
      return true;
    });
  }, [history, modeFilter, outcomeFilter, aiFilter]);

  const detail = matchId ? history.find((m) => m.matchId === matchId) : null;

  const handleRematch = async (rec: MatchHistoryRecord) => {
    const next = await startMatch({
      players: rec.participants.map((p) => ({
        id: p.playerId,
        profileId: p.profileId,
        name: p.name,
        avatarId: p.avatarId,
        isAI: p.isAI,
        aiDifficulty: p.aiDifficulty,
      })),
      settings: rec.settings,
    });
    navigate(`/game/${next.matchId}`);
  };

  const handleExport = () => {
    const json = JSON.stringify(filtered, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeExportFilename(
      `uno-clash-history-${new Date().toISOString().slice(0, 10)}.json`
    );
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Match History</h1>
          <p className="text-sm text-slate-300">
            Review completed local matches, statistics, and rematch configurations.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 text-xs font-bold disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Export History
          </button>
          <button
            type="button"
            onClick={() => setClearConfirm(true)}
            disabled={history.length === 0}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 text-xs font-bold text-red-300 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            Clear All
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4 text-xs">
        <select
          aria-label="Filter by mode"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
        >
          <option value="all">All Modes</option>
          <option value="single">Single Player</option>
          <option value="local">Local Multiplayer</option>
          <option value="mixed">Mixed Game</option>
          <option value="quick">Quick Play</option>
          <option value="practice">Practice</option>
        </select>

        <select
          aria-label="Filter by outcome"
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
        >
          <option value="all">All Outcomes</option>
          <option value="wins">Human Wins</option>
          <option value="losses">Losses</option>
          <option value="ties">Ties</option>
        </select>

        <select
          aria-label="Filter by AI difficulty"
          value={aiFilter}
          onChange={(e) => setAiFilter(e.target.value)}
          className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
        >
          <option value="all">All AI Difficulties</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
          <option value="mixed">Mixed AI</option>
        </select>
      </div>

      {detail && (
        <section className="rounded-2xl border border-yellow-400/35 bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-white">
              Match Details ({new Date(detail.matchDate).toLocaleString()})
            </h2>
            <Link to="/history" className="text-xs font-bold text-yellow-400 hover:underline">
              Close Details
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {detail.participants.map((p) => (
              <div key={p.playerId} className="rounded-xl bg-slate-950/70 p-3 space-y-1">
                <p className="font-bold text-white">
                  {p.name} {p.isWinner ? '🏆' : ''}
                </p>
                <p className="text-slate-400">
                  Score: {p.finalScore} • Rounds Won: {p.roundsWon} • Played: {p.stats.cardsPlayed} •
                  Drawn: {p.stats.cardsDrawn}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/70 p-8 text-center text-slate-300">
          No match records match your filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => {
            const winners = rec.participants.filter((p) => p.isWinner).map((p) => p.name);
            return (
              <div
                key={rec.matchId}
                className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-white capitalize">
                      {rec.gameMode} • {rec.playerCount} Players
                    </span>
                    {rec.isPractice && (
                      <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                        Practice
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">
                    Winner(s): <strong>{winners.join(', ') || 'None'}</strong> •{' '}
                    {rec.roundResults.length} Round(s) • {Math.round(rec.durationMs / 1000)}s
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(rec.matchDate).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/history/${rec.matchId}`}
                    className="min-h-[40px] inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-3 text-xs font-bold hover:bg-slate-700"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRematch(rec)}
                    className="min-h-[40px] inline-flex items-center gap-1 rounded-xl bg-yellow-400 px-3 text-xs font-black text-slate-950 hover:bg-yellow-300"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Rematch
                  </button>
                  <button
                    type="button"
                    aria-label="Delete match record"
                    onClick={async () => {
                      await deleteMatchHistoryItem(rec.matchId);
                      void refresh();
                    }}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-red-500/30 bg-red-950/40 text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={clearConfirm}
        title="Clear All Match History?"
        description="This deletes all recorded match history entries from this device."
        confirmLabel="Clear History"
        destructive
        onCancel={() => setClearConfirm(false)}
        onConfirm={async () => {
          await clearMatchHistory();
          setClearConfirm(false);
          void refresh();
        }}
      />
    </div>
  );
}
