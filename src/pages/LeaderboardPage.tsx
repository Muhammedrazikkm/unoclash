import { useEffect, useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import {
  listAllPlayerStats,
  listMatchHistory,
  listProfiles,
} from '@/database/repository';
import type { LocalProfile, MatchHistoryRecord, PlayerStatsRecord } from '@/types/app';

type TimeFilter = 'all' | 'today' | 'week' | 'month';
type ScopeFilter = 'all' | 'single' | 'local' | 'mixed' | 'hard_ai';

export function LeaderboardPage() {
  const [profiles, setProfiles] = useState<LocalProfile[]>([]);
  const [history, setHistory] = useState<MatchHistoryRecord[]>([]);
  const [stats, setStats] = useState<PlayerStatsRecord[]>([]);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');

  useEffect(() => {
    const load = async () => {
      const [p, h, s] = await Promise.all([
        listProfiles(),
        listMatchHistory(),
        listAllPlayerStats(),
      ]);
      setProfiles(p);
      setHistory(h.filter((m) => !m.isPractice));
      setStats(s);
    };
    void load();
  }, []);

  const rows = useMemo(() => {
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const filteredMatches = history.filter((m) => {
      if (timeFilter === 'today' && m.matchDate < startOfToday.getTime()) return false;
      if (timeFilter === 'week' && m.matchDate < now - 7 * 86400000) return false;
      if (timeFilter === 'month' && m.matchDate < now - 30 * 86400000) return false;

      if (scopeFilter === 'single' && m.gameMode !== 'single' && m.gameMode !== 'quick') return false;
      if (scopeFilter === 'local' && m.gameMode !== 'local') return false;
      if (scopeFilter === 'mixed' && m.gameMode !== 'mixed') return false;
      if (
        scopeFilter === 'hard_ai' &&
        !m.participants.some((p) => p.isAI && p.aiDifficulty === 'hard')
      ) {
        return false;
      }
      return true;
    });

    const useGlobalStats = timeFilter === 'all' && scopeFilter === 'all';

    return profiles
      .map((prof) => {
        if (useGlobalStats) {
          const st = stats.find((x) => x.profileId === prof.id);
          const matches = st?.totalMatches ?? 0;
          const wins = st?.totalWins ?? 0;
          return {
            profile: prof,
            matches,
            wins,
            winPct: matches > 0 ? Math.round((wins / matches) * 100) : 0,
            totalPoints: st?.totalPoints ?? 0,
            roundsWon: st?.totalRoundsWon ?? 0,
            bestStreak: st?.bestWinStreak ?? 0,
          };
        }

        let matches = 0;
        let wins = 0;
        let totalPoints = 0;
        let roundsWon = 0;
        let currentStreak = 0;
        let bestStreak = 0;

        for (const m of [...filteredMatches].sort((a, b) => a.matchDate - b.matchDate)) {
          const part = m.participants.find((p) => p.profileId === prof.id);
          if (!part) continue;
          matches++;
          totalPoints += part.finalScore;
          roundsWon += part.roundsWon;
          if (part.isWinner) {
            wins++;
            currentStreak++;
            bestStreak = Math.max(bestStreak, currentStreak);
          } else {
            currentStreak = 0;
          }
        }

        return {
          profile: prof,
          matches,
          wins,
          winPct: matches > 0 ? Math.round((wins / matches) * 100) : 0,
          totalPoints,
          roundsWon,
          bestStreak,
        };
      })
      .sort((a, b) => b.wins - a.wins || b.totalPoints - a.totalPoints);
  }, [profiles, history, stats, timeFilter, scopeFilter]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
            <Trophy className="h-7 w-7 text-yellow-400" />
            Local Device Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Rankings are calculated from local profiles and non-practice matches on this device.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-white/10 bg-slate-900/75 p-4 text-xs">
        <select
          aria-label="Time period filter"
          value={timeFilter}
          onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
          className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
        >
          <option value="all">All Time</option>
          <option value="today">Today</option>
          <option value="week">This Week</option>
          <option value="month">This Month</option>
        </select>

        <select
          aria-label="Mode scope filter"
          value={scopeFilter}
          onChange={(e) => setScopeFilter(e.target.value as ScopeFilter)}
          className="min-h-[40px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
        >
          <option value="all">All Competitive Modes</option>
          <option value="single">Single Player</option>
          <option value="local">Local Multiplayer</option>
          <option value="mixed">Mixed Games</option>
          <option value="hard_ai">Hard AI Matches</option>
        </select>
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/80 overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-white/10 text-slate-400">
              <th className="p-3">#</th>
              <th className="p-3">Player</th>
              <th className="p-3 text-right">Matches</th>
              <th className="p-3 text-right">Wins</th>
              <th className="p-3 text-right">Win %</th>
              <th className="p-3 text-right">Total Pts</th>
              <th className="p-3 text-right">Rounds</th>
              <th className="p-3 text-right">Best Streak</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.profile.id} className="border-b border-white/5">
                <td className="p-3 font-black text-yellow-400">#{idx + 1}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2.5">
                    <AvatarBadge
                      avatarId={r.profile.avatarId}
                      customAvatarUrl={r.profile.customAvatarUrl}
                      name={r.profile.name}
                      size="xs"
                    />
                    <span className="font-bold text-white">{r.profile.name}</span>
                  </div>
                </td>
                <td className="p-3 text-right text-slate-300">{r.matches}</td>
                <td className="p-3 text-right font-bold text-emerald-400">{r.wins}</td>
                <td className="p-3 text-right text-slate-300">{r.winPct}%</td>
                <td className="p-3 text-right text-slate-200">{r.totalPoints}</td>
                <td className="p-3 text-right text-slate-300">{r.roundsWon}</td>
                <td className="p-3 text-right text-slate-300">{r.bestStreak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
