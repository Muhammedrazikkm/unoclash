import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock } from 'lucide-react';
import {
  ensureDefaultProfile,
  getDailyChallengesForProfile,
} from '@/database/repository';
import { getMsUntilNextLocalMidnight } from '@/services/dailyChallenges';
import { useSettingsStore } from '@/stores/useSettingsStore';
import type { DailyChallengeRecord } from '@/types/app';

function formatCountdown(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function DailyChallengesPage() {
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const [challenges, setChallenges] = useState<DailyChallengeRecord[]>([]);
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextLocalMidnight());

  useEffect(() => {
    const load = async () => {
      const def = await ensureDefaultProfile();
      const list = await getDailyChallengesForProfile(activeProfileId || def.id);
      setChallenges(list);
    };
    void load();

    const id = setInterval(() => {
      setCountdownMs(getMsUntilNextLocalMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, [activeProfileId]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Calendar className="h-7 w-7 text-yellow-400" />
            Daily Challenges
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Deterministic daily local challenges reset at midnight device time. Cosmetic rewards
            only.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-bold text-yellow-300">
          <Clock className="h-4 w-4" />
          Resets in {formatCountdown(countdownMs)}
        </div>
      </div>

      <div className="space-y-3">
        {challenges.map((c) => {
          const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
          return (
            <div
              key={c.id}
              className={`rounded-2xl border p-5 space-y-3 ${
                c.completed
                  ? 'border-emerald-400/50 bg-emerald-950/25'
                  : 'border-white/10 bg-slate-900/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-base font-extrabold text-white">{c.description}</p>
                  <p className="text-xs text-yellow-300 font-semibold">
                    Reward Badge: {c.rewardBadge}
                  </p>
                </div>
                {c.completed ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    Completed
                  </span>
                ) : (
                  <span className="text-xs font-bold text-slate-300">
                    {c.progress} / {c.target}
                  </span>
                )}
              </div>

              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  style={{ width: `${pct}%` }}
                  className={`h-full ${c.completed ? 'bg-emerald-400' : 'bg-yellow-400'}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
