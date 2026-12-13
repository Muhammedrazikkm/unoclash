import { useEffect, useState } from 'react';
import { Award, Lock } from 'lucide-react';
import {
  ensureDefaultProfile,
  getAchievementsForProfile,
} from '@/database/repository';
import { ACHIEVEMENTS } from '@/services/achievements';
import { useSettingsStore } from '@/stores/useSettingsStore';
import type { AchievementProgressRecord } from '@/types/app';

export function AchievementsPage() {
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const [records, setRecords] = useState<Record<string, AchievementProgressRecord>>({});

  useEffect(() => {
    const load = async () => {
      const def = await ensureDefaultProfile();
      const list = await getAchievementsForProfile(activeProfileId || def.id);
      setRecords(Object.fromEntries(list.map((r) => [r.achievementId, r])));
    };
    void load();
  }, [activeProfileId]);

  const unlockedCount = Object.values(records).filter((r) => r.unlocked).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Award className="h-7 w-7 text-yellow-400" />
            Achievements
          </h1>
          <p className="text-sm text-slate-300">
            Unlocked {unlockedCount} of {ACHIEVEMENTS.length} local milestones.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACHIEVEMENTS.map((def) => {
          const rec = records[def.id];
          const progress = Math.min(def.target, rec?.progress ?? 0);
          const unlocked = Boolean(rec?.unlocked);
          const pct = Math.round((progress / def.target) * 100);

          return (
            <div
              key={def.id}
              className={`rounded-2xl border p-4 space-y-3 ${
                unlocked
                  ? 'border-yellow-400/50 bg-gradient-to-br from-slate-900 to-amber-950/30'
                  : 'border-white/10 bg-slate-900/65 opacity-85'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-2xl" aria-hidden="true">
                    {def.icon}
                  </span>
                  <div>
                    <h2 className="font-extrabold text-white text-sm">{def.title}</h2>
                    <p className="text-xs text-slate-300">{def.description}</p>
                  </div>
                </div>
                {!unlocked && <Lock className="h-4 w-4 text-slate-500 shrink-0" />}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>
                    {progress} / {def.target}
                  </span>
                  <span>
                    {unlocked && rec?.unlockedAt
                      ? `Unlocked ${new Date(rec.unlockedAt).toLocaleDateString()}`
                      : `${pct}%`}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full ${unlocked ? 'bg-yellow-400' : 'bg-sky-500'}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
