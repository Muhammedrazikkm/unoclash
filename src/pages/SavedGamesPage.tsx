import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Edit2, Play, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  deleteSavedGame,
  listSavedGames,
  renameSavedGame,
} from '@/database/repository';
import { useGameStore } from '@/stores/useGameStore';
import { useToastStore } from '@/stores/useToastStore';
import type { SavedGameRecord } from '@/types/app';

export function SavedGamesPage() {
  const navigate = useNavigate();
  const loadMatch = useGameStore((s) => s.loadMatch);
  const pushToast = useToastStore((s) => s.pushToast);

  const [saves, setSaves] = useState<SavedGameRecord[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SavedGameRecord | null>(null);

  const refresh = async () => {
    const all = await listSavedGames();
    setSaves(all);
  };

  useEffect(() => {
    void refresh();
  }, []);

  const handleResume = async (save: SavedGameRecord) => {
    const ok = await loadMatch(save.saveId);
    if (!ok) {
      pushToast({
        type: 'error',
        title: 'Cannot Resume Save',
        message: 'The saved game failed validation or could not be loaded.',
      });
      return;
    }
    navigate(`/game/${save.matchId}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Saved Games</h1>
          <p className="text-sm text-slate-300">
            Resume auto-saved matches or manage your manual save slots.
          </p>
        </div>
        <Link
          to="/play"
          className="min-h-[44px] inline-flex items-center rounded-xl bg-yellow-400 px-4 text-sm font-black text-slate-950"
        >
          New Match
        </Link>
      </div>

      {saves.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-8 text-center space-y-3">
          <p className="text-slate-300 font-semibold">No saved matches found on this device.</p>
          <Link
            to="/play/single"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-yellow-400 px-5 text-sm font-black text-slate-950"
          >
            Start a Match
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {saves.map((s) => (
            <div
              key={s.saveId}
              className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0 flex-1">
                {editingId === s.saveId ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-white/15 bg-slate-950 px-3 text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await renameSavedGame(s.saveId, editLabel);
                        setEditingId(null);
                        void refresh();
                      }}
                      className="min-h-[38px] rounded-lg bg-yellow-400 px-3 text-xs font-bold text-slate-950"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="font-extrabold text-white truncate">{s.label}</h2>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {s.isAutoSave ? 'Auto' : 'Manual'}
                    </span>
                  </div>
                )}
                <p className="text-xs text-slate-400">
                  {s.gameState.players.length} Players • Round {s.gameState.roundNumber} • Updated{' '}
                  {new Date(s.updatedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleResume(s)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-black text-slate-950 hover:bg-emerald-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </button>
                <button
                  type="button"
                  aria-label="Rename save"
                  onClick={() => {
                    setEditingId(s.saveId);
                    setEditLabel(s.label);
                  }}
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Delete save"
                  onClick={() => setDeleteTarget(s)}
                  className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-red-500/30 bg-red-950/40 text-red-300 hover:bg-red-900/50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Game?"
        description={`Delete "${deleteTarget?.label}" permanently from this device?`}
        confirmLabel="Delete Save"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSavedGame(deleteTarget.saveId);
            setDeleteTarget(null);
            void refresh();
          }
        }}
      />
    </div>
  );
}
