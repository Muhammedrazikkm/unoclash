import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bot,
  Play,
  Sliders,
  User,
} from 'lucide-react';
import { assignUniqueBotNames } from '@/ai-engine/personalities';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import { AVATAR_PRESETS } from '@/constants/avatars';
import { ensureDefaultProfile, listProfiles } from '@/database/repository';
import {
  DEFAULT_CLASSIC_HOUSE_RULES,
  validateHouseRulesCompatibility,
} from '@/game-engine/house-rules';
import type {
  AIDifficulty,
  AIPersonality,
  GameMode,
  HouseRules,
  MatchConfig,
  MatchDurationOption,
  MatchFormat,
  MixedStackingPolicy,
  PlayerConfig,
  ScoringMethod,
  StartingHandSize,
  TurnTimerOption,
} from '@/game-engine/types';
import { useGameStore } from '@/stores/useGameStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useToastStore } from '@/stores/useToastStore';
import { CARD_THEMES, TABLE_THEMES } from '@/themes';
import type { CardThemeId, LocalProfile, TableThemeId } from '@/types/app';

interface GameSetupPageProps {
  initialMode?: GameMode;
}

const FIXED_ROUND_PRESETS = [2, 3, 4, 5, 6, 8, 10, 12, 16];

export function GameSetupPage({ initialMode = 'single' }: GameSetupPageProps) {
  const navigate = useNavigate();
  const startMatch = useGameStore((s) => s.startMatch);
  const preferences = useSettingsStore((s) => s.preferences);
  const updatePreferences = useSettingsStore((s) => s.updatePreferences);
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const pushToast = useToastStore((s) => s.pushToast);

  const [profiles, setProfiles] = useState<LocalProfile[]>([]);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [playerCount, setPlayerCount] = useState<number>(
    initialMode === 'local' ? 2 : preferences.defaultPlayerCount
  );
  const [globalAiDifficulty, setGlobalAiDifficulty] = useState<AIDifficulty>(
    preferences.defaultAIDifficulty
  );
  const [format, setFormat] = useState<MatchFormat>('single_round');
  const [scoringMethod, setScoringMethod] = useState<ScoringMethod>('winner_awarded');
  const [totalRounds, setTotalRounds] = useState<number>(preferences.defaultRounds);
  const [targetScore, setTargetScore] = useState<number>(preferences.defaultTargetScore);
  const [turnTimer, setTurnTimer] = useState<TurnTimerOption>(preferences.defaultTurnTimer);
  const [matchDuration, setMatchDuration] = useState<MatchDurationOption>(null);
  const [houseRules, setHouseRules] = useState<HouseRules>({ ...DEFAULT_CLASSIC_HOUSE_RULES });
  const [players, setPlayers] = useState<PlayerConfig[]>([]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const def = await ensureDefaultProfile();
      const all = await listProfiles();
      if (!active) return;
      setProfiles(all.length > 0 ? all : [def]);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  // Build seat list whenever mode or playerCount changes
  useEffect(() => {
    const activeProf = profiles.find((p) => p.id === activeProfileId) ?? profiles[0];
    const botNames = assignUniqueBotNames(8, [activeProf?.name ?? 'Player 1']);

    setPlayers((prev) => {
      const next: PlayerConfig[] = [];
      for (let i = 0; i < playerCount; i++) {
        const existing = prev[i];
        let isAI = existing?.isAI ?? true;
        if (mode === 'single' || mode === 'practice' || mode === 'quick') {
          isAI = i !== 0;
        } else if (mode === 'local') {
          isAI = false;
        } else if (mode === 'mixed' && !existing) {
          isAI = i >= Math.ceil(playerCount / 2);
        }

        if (i === 0 && !isAI) {
          next.push({
            id: `p-${i + 1}`,
            profileId: existing?.profileId ?? activeProf?.id ?? null,
            name: existing?.name || activeProf?.name || 'Player 1',
            avatarId: existing?.avatarId || activeProf?.avatarId || 'av-fox',
            customAvatarUrl: activeProf?.customAvatarUrl ?? null,
            isAI: false,
            isGuest: false,
          });
        } else if (!isAI) {
          next.push({
            id: `p-${i + 1}`,
            profileId: existing?.profileId ?? null,
            name: existing?.name && !botNames.includes(existing.name) ? existing.name : `Player ${i + 1}`,
            avatarId: existing?.avatarId ?? AVATAR_PRESETS[i % AVATAR_PRESETS.length].id,
            isAI: false,
            isGuest: !existing?.profileId,
          });
        } else {
          next.push({
            id: `p-${i + 1}`,
            profileId: null,
            name: existing?.isAI ? existing.name : botNames[i] ?? `Bot ${i}`,
            avatarId: existing?.avatarId ?? AVATAR_PRESETS[(i + 6) % AVATAR_PRESETS.length].id,
            isAI: true,
            aiDifficulty: existing?.aiDifficulty ?? globalAiDifficulty,
            aiPersonality: existing?.aiPersonality ?? 'balanced',
          });
        }
      }
      return next;
    });
  }, [playerCount, mode, profiles, activeProfileId, globalAiDifficulty]);

  const compatibility = useMemo(
    () => validateHouseRulesCompatibility(houseRules, playerCount),
    [houseRules, playerCount]
  );

  const duplicateNames = useMemo(() => {
    const seen = new Set<string>();
    const dupes: string[] = [];
    for (const p of players) {
      const key = p.name.trim().toLowerCase();
      if (!key) continue;
      if (seen.has(key)) dupes.push(p.name);
      seen.add(key);
    }
    return dupes;
  }, [players]);

  const duplicateProfiles = useMemo(() => {
    const seen = new Set<string>();
    for (const p of players) {
      if (p.profileId) {
        if (seen.has(p.profileId)) return true;
        seen.add(p.profileId);
      }
    }
    return false;
  }, [players]);

  const hasEmptyName = players.some((p) => !p.name.trim());
  const canStart =
    compatibility.valid && !hasEmptyName && duplicateNames.length === 0 && !duplicateProfiles;

  const moveSeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= players.length) return;
    const copy = [...players];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    setPlayers(copy);
  };

  const applyGlobalDifficulty = (diff: AIDifficulty) => {
    setGlobalAiDifficulty(diff);
    setPlayers((prev) =>
      prev.map((p) => (p.isAI ? { ...p, aiDifficulty: diff } : p))
    );
  };

  const handleStart = async () => {
    if (!canStart) {
      pushToast({
        type: 'error',
        title: 'Invalid Match Configuration',
        message: 'Please resolve duplicate names, profiles, or rule conflicts.',
      });
      return;
    }

    const config: MatchConfig = {
      players,
      settings: {
        mode,
        format,
        scoringMethod,
        totalRounds: format === 'single_round' ? 1 : totalRounds,
        targetScore: format === 'official_500' ? 500 : targetScore,
        turnTimerSeconds: turnTimer,
        matchDurationMinutes: matchDuration,
        aiSpeed: preferences.aiSpeed,
        unoReactionWindowMs: 1800,
        houseRules,
        enableTiebreakerRound: true,
        practiceShowHints: mode === 'practice',
        practiceTrackStats: false,
      },
    };

    const state = await startMatch(config);
    navigate(`/game/${state.matchId}`);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">Match Setup</h1>
          <p className="text-sm text-slate-300">
            Configure players, rules, scoring format, and table themes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['single', 'local', 'mixed', 'practice'] as GameMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`min-h-[40px] rounded-xl px-3.5 py-1.5 text-xs font-bold capitalize border ${
                mode === m
                  ? 'bg-yellow-400 text-slate-950 border-yellow-400'
                  : 'bg-slate-900 text-slate-300 border-white/15 hover:bg-slate-800'
              }`}
            >
              {m === 'local' ? 'Local Pass & Play' : m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-6">
        <div className="space-y-6">
          {/* Players & Seats */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold text-white">
                Players &amp; Seating ({playerCount})
              </h2>

              <div className="flex items-center gap-1.5">
                {[2, 3, 4, 5, 6, 7, 8].map((count) => (
                  <button
                    key={count}
                    type="button"
                    data-testid={`player-count-${count}`}
                    onClick={() => setPlayerCount(count)}
                    className={`min-h-[38px] min-w-[38px] rounded-lg text-xs font-black border ${
                      playerCount === count
                        ? 'bg-yellow-400 text-slate-950 border-yellow-400'
                        : 'bg-slate-800 text-slate-200 border-white/10 hover:bg-slate-700'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            {mode !== 'local' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-300 font-semibold">Default AI Difficulty:</span>
                {(['easy', 'medium', 'hard'] as AIDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => applyGlobalDifficulty(diff)}
                    className={`rounded-lg px-3 py-1.5 font-bold capitalize border ${
                      globalAiDifficulty === diff
                        ? 'bg-sky-400 text-slate-950 border-sky-400'
                        : 'bg-slate-800 text-slate-300 border-white/10'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              {players.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center gap-2.5 rounded-xl border border-white/10 bg-slate-950/70 p-3"
                >
                  <span className="text-xs font-bold text-slate-400 w-6">#{idx + 1}</span>
                  <AvatarBadge avatarId={p.avatarId} name={p.name} size="sm" />

                  <input
                    type="text"
                    aria-label={`Seat ${idx + 1} name`}
                    value={p.name}
                    maxLength={24}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlayers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: val } : x))
                      );
                    }}
                    className="min-h-[40px] flex-1 min-w-[130px] rounded-lg border border-white/15 bg-slate-900 px-3 text-sm text-white"
                  />

                  <select
                    aria-label={`Seat ${idx + 1} avatar`}
                    value={p.avatarId}
                    onChange={(e) => {
                      const avatarId = e.target.value;
                      setPlayers((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, avatarId } : x))
                      );
                    }}
                    className="min-h-[40px] rounded-lg border border-white/15 bg-slate-900 px-2 text-xs text-slate-200"
                  >
                    {AVATAR_PRESETS.map((av) => (
                      <option key={av.id} value={av.id}>
                        {av.glyph} {av.label}
                      </option>
                    ))}
                  </select>

                  {mode === 'mixed' && (
                    <button
                      type="button"
                      onClick={() =>
                        setPlayers((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  isAI: !x.isAI,
                                  aiDifficulty: !x.isAI ? globalAiDifficulty : undefined,
                                  aiPersonality: !x.isAI ? 'balanced' : undefined,
                                }
                              : x
                          )
                        )
                      }
                      className={`min-h-[40px] inline-flex items-center gap-1 rounded-lg px-2.5 text-xs font-bold border ${
                        p.isAI
                          ? 'border-sky-400/30 bg-sky-500/15 text-sky-300'
                          : 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {p.isAI ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                      {p.isAI ? 'AI' : 'Human'}
                    </button>
                  )}

                  {!p.isAI && profiles.length > 0 && (
                    <select
                      aria-label={`Seat ${idx + 1} local profile`}
                      value={p.profileId ?? ''}
                      onChange={(e) => {
                        const pid = e.target.value || null;
                        const prof = profiles.find((pr) => pr.id === pid);
                        setPlayers((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  profileId: pid,
                                  isGuest: !pid,
                                  name: prof ? prof.name : x.name,
                                  avatarId: prof ? prof.avatarId : x.avatarId,
                                }
                              : x
                          )
                        );
                      }}
                      className="min-h-[40px] rounded-lg border border-white/15 bg-slate-900 px-2 text-xs text-slate-200"
                    >
                      <option value="">Guest</option>
                      {profiles.map((pr) => (
                        <option key={pr.id} value={pr.id}>
                          Profile: {pr.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {p.isAI && (
                    <>
                      <select
                        aria-label={`Seat ${idx + 1} AI difficulty`}
                        value={p.aiDifficulty ?? 'medium'}
                        onChange={(e) => {
                          const aiDifficulty = e.target.value as AIDifficulty;
                          setPlayers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, aiDifficulty } : x))
                          );
                        }}
                        className="min-h-[40px] rounded-lg border border-white/15 bg-slate-900 px-2 text-xs text-slate-200"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                      <select
                        aria-label={`Seat ${idx + 1} AI personality`}
                        value={p.aiPersonality ?? 'balanced'}
                        onChange={(e) => {
                          const aiPersonality = e.target.value as AIPersonality;
                          setPlayers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, aiPersonality } : x))
                          );
                        }}
                        className="min-h-[40px] rounded-lg border border-white/15 bg-slate-900 px-2 text-xs text-slate-200"
                      >
                        <option value="balanced">Balanced</option>
                        <option value="aggressive">Aggressive</option>
                        <option value="defensive">Defensive</option>
                        <option value="strategic">Strategic</option>
                        <option value="unpredictable">Unpredictable</option>
                      </select>
                    </>
                  )}

                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label={`Move seat ${idx + 1} up`}
                      onClick={() => moveSeat(idx, -1)}
                      disabled={idx === 0}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/10 bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move seat ${idx + 1} down`}
                      onClick={() => moveSeat(idx, 1)}
                      disabled={idx === players.length - 1}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-white/10 bg-slate-800 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {(hasEmptyName || duplicateNames.length > 0 || duplicateProfiles) && (
              <p className="text-xs text-red-400 font-semibold">
                {hasEmptyName
                  ? 'Every player must have a non-empty name.'
                  : duplicateNames.length > 0
                    ? `Duplicate player names are not allowed: ${duplicateNames.join(', ')}`
                    : 'Each local profile can only occupy one seat per match.'}
              </p>
            )}
          </section>

          {/* Match Format & Timers */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-4">
            <h2 className="text-lg font-extrabold text-white">Match Format &amp; Scoring</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Match Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as MatchFormat)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
                >
                  <option value="single_round">Single Round</option>
                  <option value="fixed_rounds">Fixed Rounds (2–16)</option>
                  <option value="official_500">Official 500 Points</option>
                  <option value="custom_target">Custom Target Score (100–2000)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Scoring Method
                </label>
                <select
                  value={scoringMethod}
                  onChange={(e) => setScoringMethod(e.target.value as ScoringMethod)}
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
                >
                  <option value="winner_awarded">Classic Winner Awarded (Highest Wins)</option>
                  <option value="alternative_lowest">Alternative Hand Penalty (Lowest Wins)</option>
                </select>
              </div>

              {format === 'fixed_rounds' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Number of Rounds ({totalRounds})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {FIXED_ROUND_PRESETS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setTotalRounds(r)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold border ${
                          totalRounds === r
                            ? 'bg-yellow-400 text-slate-950 border-yellow-400'
                            : 'bg-slate-800 text-slate-200 border-white/10'
                        }`}
                      >
                        {r} Rounds
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {format === 'custom_target' && (
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Target Score (100–2000)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={2000}
                    step={50}
                    value={targetScore}
                    onChange={(e) =>
                      setTargetScore(Math.max(100, Math.min(2000, Number(e.target.value) || 500)))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Turn Timer
                </label>
                <select
                  value={turnTimer === null ? 'unlimited' : String(turnTimer)}
                  onChange={(e) =>
                    setTurnTimer(
                      e.target.value === 'unlimited'
                        ? null
                        : (Number(e.target.value) as TurnTimerOption)
                    )
                  }
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
                >
                  <option value="unlimited">Unlimited</option>
                  <option value="15">15 seconds</option>
                  <option value="30">30 seconds</option>
                  <option value="45">45 seconds</option>
                  <option value="60">60 seconds</option>
                  <option value="90">90 seconds</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Match Duration Limit
                </label>
                <select
                  value={matchDuration === null ? 'unlimited' : String(matchDuration)}
                  onChange={(e) =>
                    setMatchDuration(
                      e.target.value === 'unlimited'
                        ? null
                        : (Number(e.target.value) as MatchDurationOption)
                    )
                  }
                  className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
                >
                  <option value="unlimited">No Time Limit</option>
                  <option value="5">5 minutes</option>
                  <option value="10">10 minutes</option>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                </select>
              </div>
            </div>
          </section>

          {/* Classic vs Custom House Rules */}
          <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Sliders className="h-5 w-5 text-yellow-400" />
                  Rule Mode
                </h2>
                <p className="text-xs text-slate-400">
                  Classic mode keeps all optional house rules strictly disabled.
                </p>
              </div>

              <div className="flex rounded-xl border border-white/15 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setHouseRules({ ...DEFAULT_CLASSIC_HOUSE_RULES })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    !houseRules.enabled ? 'bg-yellow-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Classic
                </button>
                <button
                  type="button"
                  onClick={() => setHouseRules((hr) => ({ ...hr, enabled: true }))}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    houseRules.enabled ? 'bg-yellow-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Custom Rules
                </button>
              </div>
            </div>

            {houseRules.enabled && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                {(
                  [
                    ['drawTwoStacking', 'Draw Two (+2) Stacking', 'Respond to a +2 with another +2 to pass the cumulative penalty.'],
                    ['wildDrawFourStacking', 'Wild Draw Four (+4) Stacking', 'Stack +4 cards to accumulate penalties (requires No Bluffing).'],
                    ['sevenZero', 'Seven–Zero Rule', 'Playing 7 swaps hands with a chosen player; playing 0 rotates all hands.'],
                    ['jumpIn', 'Jump-In', 'Play an exact matching colored card immediately out of turn.'],
                    ['drawUntilPlayable', 'Draw Until Playable', 'Keep drawing until you pick up a playable card.'],
                    ['forcePlayDrawn', 'Force Play Drawn Card', 'Must play a newly drawn playable card immediately.'],
                    ['noBluffing', 'No Bluffing', 'Disallow illegal Wild Draw Four plays and disable challenges.'],
                    ['multipleCardPlay', 'Multiple Identical Cards', 'Play multiple identical colored number cards together on your turn.'],
                  ] as const
                ).map(([key, title, desc]) => (
                  <label
                    key={key}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3 cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{title}</p>
                      <p className="text-xs text-slate-400">{desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={houseRules[key]}
                      onChange={(e) =>
                        setHouseRules((hr) => ({ ...hr, [key]: e.target.checked }))
                      }
                      className="mt-1 h-5 w-5 accent-yellow-400"
                    />
                  </label>
                ))}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Mixed Stacking Policy
                    </label>
                    <select
                      value={houseRules.mixedStackingPolicy}
                      onChange={(e) =>
                        setHouseRules((hr) => ({
                          ...hr,
                          mixedStackingPolicy: e.target.value as MixedStackingPolicy,
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-xs text-white"
                    >
                      <option value="none">None</option>
                      <option value="same_type">Same card type only (+2 on +2, +4 on +4)</option>
                      <option value="increasing">Increasing only (+4 on +2 allowed; +2 on +4 blocked)</option>
                      <option value="any_draw">Any enabled draw card</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">
                      Starting Hand Size
                    </label>
                    <select
                      value={houseRules.startingHandSize}
                      onChange={(e) =>
                        setHouseRules((hr) => ({
                          ...hr,
                          startingHandSize: Number(e.target.value) as StartingHandSize,
                        }))
                      }
                      className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-xs text-white"
                    >
                      {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} cards
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {compatibility.conflicts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200"
                  >
                    <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">{c.message}</p>
                      <p className="text-red-300/90 mt-0.5">{c.suggestion}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Themes & Live Summary */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-4">
            <h2 className="text-lg font-extrabold text-white">Themes</h2>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Table Theme
              </label>
              <select
                value={preferences.tableTheme}
                onChange={(e) =>
                  updatePreferences({ tableTheme: e.target.value as TableThemeId })
                }
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
              >
                {Object.values(TABLE_THEMES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Card Theme
              </label>
              <select
                value={preferences.cardTheme}
                onChange={(e) =>
                  updatePreferences({ cardTheme: e.target.value as CardThemeId })
                }
                className="w-full min-h-[44px] rounded-xl border border-white/15 bg-slate-950 px-3 text-sm text-white"
              >
                {Object.values(CARD_THEMES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="rounded-2xl border border-yellow-400/25 bg-slate-900/90 p-5 space-y-3">
            <h2 className="text-lg font-extrabold text-white">Configuration Summary</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Mode</dt>
                <dd className="font-bold text-white capitalize">{mode}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Players</dt>
                <dd className="font-bold text-white">
                  {players.filter((p) => !p.isAI).length} Human,{' '}
                  {players.filter((p) => p.isAI).length} AI
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Format</dt>
                <dd className="font-bold text-white">
                  {format === 'single_round'
                    ? 'Single Round'
                    : format === 'fixed_rounds'
                      ? `${totalRounds} Rounds`
                      : format === 'official_500'
                        ? 'Official 500 pts'
                        : `Target ${targetScore} pts`}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Rules</dt>
                <dd className="font-bold text-white">
                  {houseRules.enabled ? 'Custom House Rules' : 'Official Classic'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Starting Cards</dt>
                <dd className="font-bold text-white">
                  {houseRules.enabled ? houseRules.startingHandSize : 7}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Turn Timer</dt>
                <dd className="font-bold text-white">
                  {turnTimer ? `${turnTimer}s` : 'Unlimited'}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              data-testid="start-game-btn"
              disabled={!canStart}
              onClick={handleStart}
              className="mt-4 w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-yellow-400 px-6 py-3 text-base font-black text-slate-950 shadow-lg hover:bg-yellow-300 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Play className="h-5 w-5 fill-current" />
              Start Game
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
