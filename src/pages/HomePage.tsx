import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  GraduationCap,
  History,
  PlayCircle,
  Radio,
  Settings,
  Sparkles,
  Trophy,
  Users,
  Zap,
  HelpCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { assignUniqueBotNames } from '@/ai-engine/personalities';
import { ClashCard } from '@/components/cards/ClashCard';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import {
  ensureDefaultProfile,
  getProfile,
  listSavedGames,
} from '@/database/repository';
import type { Card, MatchConfig } from '@/game-engine/types';
import { useGameStore } from '@/stores/useGameStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import type { LocalProfile, SavedGameRecord } from '@/types/app';

const HERO_CARDS: Card[] = [
  { id: 'hero-1', type: 'number', color: 'red', value: 7, points: 7 },
  { id: 'hero-2', type: 'reverse', color: 'blue', value: null, points: 20 },
  { id: 'hero-3', type: 'wild_draw_four', color: null, value: null, points: 50 },
  { id: 'hero-4', type: 'draw_two', color: 'yellow', value: null, points: 20 },
];

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const startMatch = useGameStore((s) => s.startMatch);
  const preferences = useSettingsStore((s) => s.preferences);
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);

  const [latestSave, setLatestSave] = useState<SavedGameRecord | null>(null);
  const [profile, setProfile] = useState<LocalProfile | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const def = await ensureDefaultProfile();
      const prof = (await getProfile(activeProfileId)) ?? def;
      const saves = await listSavedGames();
      if (!active) return;
      setProfile(prof);
      setLatestSave(saves[0] ?? null);
    };
    void load();
    return () => {
      active = false;
    };
  }, [activeProfileId]);

  const handleQuickPlay = async () => {
    const qp = preferences.quickPlayConfig;
    const botNames = assignUniqueBotNames(qp.opponents, [profile?.name ?? 'Player 1']);
    const config: MatchConfig = {
      players: [
        {
          id: 'p-1',
          profileId: profile?.id ?? null,
          name: profile?.name ?? 'Player 1',
          avatarId: profile?.avatarId ?? 'av-fox',
          customAvatarUrl: profile?.customAvatarUrl ?? null,
          isAI: false,
        },
        ...botNames.map((name, i) => ({
          id: `ai-${i + 1}`,
          name,
          avatarId: ['av-robot', 'av-owl', 'av-phoenix', 'av-wolf', 'av-bolt', 'av-star', 'av-hawk'][i % 7],
          isAI: true,
          aiDifficulty: qp.aiDifficulty,
          aiPersonality: 'balanced' as const,
        })),
      ],
      settings: {
        mode: 'quick',
        format: qp.rounds === 1 ? 'single_round' : 'fixed_rounds',
        scoringMethod: 'winner_awarded',
        totalRounds: qp.rounds,
        targetScore: 500,
        turnTimerSeconds: qp.turnTimerSeconds,
        aiSpeed: preferences.aiSpeed,
        unoReactionWindowMs: 1800,
        houseRules: { ...qp.houseRules, startingHandSize: qp.startingHandSize },
        enableTiebreakerRound: true,
      },
    };
    const state = await startMatch(config);
    navigate(`/game/${state.matchId}`);
  };

  const modes = [
    {
      title: t('home.quickPlay'),
      desc: t('home.quickPlayDesc'),
      icon: Zap,
      accent: 'from-yellow-500/20 to-amber-500/5 border-yellow-400/35',
      iconColor: 'text-yellow-400',
      onClick: handleQuickPlay,
      testId: 'quick-play-card',
    },
    {
      title: t('home.singlePlayer'),
      desc: t('home.singlePlayerDesc'),
      icon: Bot,
      accent: 'from-sky-500/20 to-blue-500/5 border-sky-400/30',
      iconColor: 'text-sky-400',
      to: '/play/single',
      testId: 'single-player-card',
    },
    {
      title: t('home.localMultiplayer'),
      desc: t('home.localMultiplayerDesc'),
      icon: Users,
      accent: 'from-emerald-500/20 to-green-500/5 border-emerald-400/30',
      iconColor: 'text-emerald-400',
      to: '/play/local',
      testId: 'local-multiplayer-card',
    },
    {
      title: t('home.mixedGame'),
      desc: t('home.mixedGameDesc'),
      icon: Sparkles,
      accent: 'from-purple-500/20 to-fuchsia-500/5 border-purple-400/30',
      iconColor: 'text-purple-400',
      to: '/play/mixed',
      testId: 'mixed-mode-card',
    },
    {
      title: t('home.practice'),
      desc: t('home.practiceDesc'),
      icon: HelpCircle,
      accent: 'from-teal-500/20 to-cyan-500/5 border-teal-400/30',
      iconColor: 'text-teal-400',
      to: '/play/practice',
      testId: 'practice-mode-card',
    },
    {
      title: 'Play Online',
      desc: 'Create a private room or join friends live using a short room code.',
      icon: Radio,
      accent: 'from-cyan-500/20 to-sky-500/5 border-cyan-400/35',
      iconColor: 'text-cyan-400',
      to: '/online',
      testId: 'online-room-card',
    },
    {
      title: t('home.tutorial'),
      desc: t('home.tutorialDesc'),
      icon: GraduationCap,
      accent: 'from-rose-500/20 to-orange-500/5 border-rose-400/30',
      iconColor: 'text-rose-400',
      to: '/play/tutorial',
      testId: 'tutorial-mode-card',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:py-10 space-y-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-slate-900 via-[#0F1E3A] to-[#14532D]/50 p-6 sm:p-10 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-8 items-center">
          <div className="space-y-4">
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
              {t('app.name')}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Experience authentic 108-card classic strategy with smart bots, 2–8 player local
              pass-and-play, live online rooms with shareable codes, and offline play anytime.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleQuickPlay}
                className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl bg-yellow-400 px-6 py-3 text-sm sm:text-base font-black text-slate-950 shadow-lg hover:bg-yellow-300 transition-transform active:scale-95"
              >
                <Zap className="h-5 w-5" />
                {t('home.quickPlay')}
              </button>

              {latestSave && (
                <Link
                  to={`/game/${latestSave.matchId}`}
                  className="min-h-[48px] inline-flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-600/20 px-5 py-3 text-sm font-bold text-emerald-200 hover:bg-emerald-600/30"
                >
                  <PlayCircle className="h-5 w-5 text-emerald-400" />
                  {t('home.continueGame')}
                </Link>
              )}

              <Link
                to="/profiles"
                className="min-h-[48px] inline-flex items-center gap-2.5 rounded-2xl border border-white/15 bg-slate-900/70 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                {profile && (
                  <AvatarBadge
                    avatarId={profile.avatarId}
                    customAvatarUrl={profile.customAvatarUrl}
                    name={profile.name}
                    size="xs"
                  />
                )}
                <span>{profile?.name ?? 'Player 1'}</span>
              </Link>
            </div>
          </div>

          {/* Animated Decorative Card Fan */}
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center justify-center py-4"
          >
            <div className="relative flex items-center justify-center">
              {HERO_CARDS.map((card, i) => {
                const rot = (i - 1.5) * 11;
                const y = Math.abs(i - 1.5) * 10;
                return (
                  <motion.div
                    key={card.id}
                    initial={{ rotate: rot, y: y + 10, opacity: 0 }}
                    animate={{ rotate: rot, y, opacity: 1 }}
                    transition={{ delay: i * 0.08, duration: 0.4 }}
                    className="-ml-6 first:ml-0"
                  >
                    <ClashCard
                      card={card}
                      themeId={preferences.cardTheme}
                      size="md"
                      interactive={false}
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Game Modes Grid */}
      <section aria-labelledby="modes-heading" className="space-y-4">
        <h2 id="modes-heading" className="text-xl font-black text-white">
          Choose Your Mode
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modes.map((m) => {
            const Icon = m.icon;
            const inner = (
              <div
                className={`h-full rounded-2xl border bg-gradient-to-br p-5 transition-all hover:scale-[1.01] hover:shadow-xl flex flex-col justify-between gap-4 ${m.accent}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950/60 ${m.iconColor}`}>
                    <Icon className="h-6 w-6" />
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-white">{m.title}</h3>
                  <p className="mt-1 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {m.desc}
                  </p>
                </div>
              </div>
            );

            if (m.onClick) {
              return (
                <button
                  key={m.title}
                  type="button"
                  data-testid={m.testId}
                  onClick={m.onClick}
                  className="text-left"
                >
                  {inner}
                </button>
              );
            }
            return (
              <Link key={m.title} to={m.to!} data-testid={m.testId}>
                {inner}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick Navigation Strip */}
      <section aria-label="Player progression and tools" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { to: '/how-to-play', label: t('nav.howToPlay'), icon: BookOpen },
          { to: '/history', label: t('nav.history'), icon: History },
          { to: '/leaderboard', label: t('nav.leaderboard'), icon: Trophy },
          { to: '/achievements', label: t('nav.achievements'), icon: Award },
          { to: '/challenges', label: t('nav.challenges'), icon: Calendar },
          { to: '/settings', label: t('nav.settings'), icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="min-h-[54px] flex items-center gap-2.5 rounded-xl border border-white/10 bg-slate-900/75 px-4 py-3 text-xs sm:text-sm font-bold text-slate-200 hover:border-yellow-400/40 hover:bg-slate-800"
            >
              <Icon className="h-4 w-4 text-yellow-400 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
