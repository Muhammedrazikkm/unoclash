import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bot, GraduationCap, HelpCircle, Radio, Sparkles, Users, Zap } from 'lucide-react';
import { assignUniqueBotNames } from '@/ai-engine/personalities';
import { ensureDefaultProfile, getProfile } from '@/database/repository';
import type { MatchConfig } from '@/game-engine/types';
import { useGameStore } from '@/stores/useGameStore';
import { useSettingsStore } from '@/stores/useSettingsStore';

export function PlayHubPage() {
  const cards = [
    { to: '/play/quick', title: 'Quick Play', desc: 'Instant 4-player classic match vs Medium AI.', icon: Zap },
    { to: '/play/single', title: 'Single Player', desc: 'Customize 1–7 AI opponents, personalities & rules.', icon: Bot },
    { to: '/play/local', title: 'Local Pass & Play', desc: '2–8 human friends on one device with privacy shields.', icon: Users },
    { to: '/play/mixed', title: 'Mixed Humans & AI', desc: 'Any mix of humans and AI bots across 2–8 seats.', icon: Sparkles },
    { to: '/online', title: 'Play Online', desc: 'Create a private room or join friends live using a room code.', icon: Radio },
    { to: '/play/practice', title: 'Practice Mode', desc: 'Noncompetitive play with live hints & rule explanations.', icon: HelpCircle },
    { to: '/play/tutorial', title: 'Interactive Tutorial', desc: '20 guided stages covering every classic rule.', icon: GraduationCap },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-black text-white">Play UNO Clash</h1>
        <p className="text-sm text-slate-300">Select a local or AI game mode to begin.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.to}
              to={c.to}
              className="rounded-2xl border border-white/15 bg-slate-900/80 p-5 hover:border-yellow-400/50 space-y-3"
            >
              <Icon className="h-7 w-7 text-yellow-400" />
              <h2 className="text-lg font-extrabold text-white">{c.title}</h2>
              <p className="text-xs text-slate-300">{c.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function QuickPlayLaunchPage() {
  const navigate = useNavigate();
  const startMatch = useGameStore((s) => s.startMatch);
  const preferences = useSettingsStore((s) => s.preferences);
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);

  useEffect(() => {
    let active = true;
    const launch = async () => {
      const def = await ensureDefaultProfile();
      const prof = (await getProfile(activeProfileId)) ?? def;
      const qp = preferences.quickPlayConfig;
      const botNames = assignUniqueBotNames(qp.opponents, [prof.name]);
      const config: MatchConfig = {
        players: [
          {
            id: 'p-1',
            profileId: prof.id,
            name: prof.name,
            avatarId: prof.avatarId,
            customAvatarUrl: prof.customAvatarUrl,
            isAI: false,
          },
          ...botNames.map((name, i) => ({
            id: `ai-${i + 1}`,
            name,
            avatarId: 'av-robot',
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
      if (active) navigate(`/game/${state.matchId}`, { replace: true });
    };
    void launch();
    return () => {
      active = false;
    };
  }, [activeProfileId, navigate, preferences, startMatch]);

  return (
    <div className="min-h-[60dvh] grid place-items-center text-sm font-bold text-slate-300">
      Launching Quick Play...
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-4 text-sm text-slate-300">
      <h1 className="text-3xl font-black text-white">About UNO Clash</h1>
      <p>
        UNO Clash is an instant-play strategy card game built around classic 108-card rules.
        Play solo against smart bots, pass-and-play with up to 8 friends on one device, or host a
        private online room with a shareable code.
      </p>
      <p>
        Every game save, profile, achievement, and sound effect works smoothly right on your device
        without requiring accounts or sign-ups.
      </p>
    </div>
  );
}

export function FaqPage() {
  const items = [
    {
      q: 'Does UNO Clash require an internet connection?',
      a: 'No for solo, local pass-and-play, and tutorial modes—once loaded, they work offline! An internet connection is only needed when creating or joining an online room with friends.',
    },
    {
      q: 'Can I play online with friends on separate devices?',
      a: 'Yes! Go to Play Online to create a room and share the 6-character code. Your friends can join live from their own phones or computers with no account needed.',
    },
    {
      q: 'Does the Hard AI peek at my hidden cards?',
      a: 'Never. Bots only see the cards on the table and how many cards each player holds, just like a human opponent.',
    },
    {
      q: 'Where are my profiles, saves, and match history stored?',
      a: 'All game data stays saved privately on your device. You can export or reset your data anytime in Settings > Data Management.',
    },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-5">
      <h1 className="text-3xl font-black text-white">Frequently Asked Questions</h1>
      <div className="space-y-3">
        {items.map((it) => (
          <div key={it.q} className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 space-y-1">
            <h2 className="font-extrabold text-white">{it.q}</h2>
            <p className="text-sm text-slate-300">{it.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-4 text-sm text-slate-300">
      <h1 className="text-3xl font-black text-white">Privacy Policy (Local-Only Template)</h1>
      <p className="text-xs text-amber-300">
        Operator Review Notice: Review and customize this template before public deployment.
      </p>
      <p>
        UNO Clash operates entirely in your web browser. We do not operate a backend database,
        require user accounts, or transmit gameplay data, profiles, avatars, or match history to
        external servers.
      </p>
      <p>
        All local profiles, saved games, statistics, and preferences are stored privately on your
        device. Clearing your browser site data or using Settings &gt; Data Management permanently
        removes this data.
      </p>
      <p>No third-party analytics or advertising trackers are included by default.</p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-4 text-sm text-slate-300">
      <h1 className="text-3xl font-black text-white">Terms of Use (Template)</h1>
      <p className="text-xs text-amber-300">
        Operator Review Notice: Review and customize this template before public deployment.
      </p>
      <p>
        UNO Clash is provided as an original, entertainment-only digital card game with no
        real-money wagering, gambling, or monetary prizes.
      </p>
      <p>
        Local leaderboards, achievements, and daily challenges are stored client-side in your
        browser and are not tamper-proof or externally verified competitive rankings.
      </p>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-[60dvh] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <h1 className="text-4xl font-black text-yellow-400">404</h1>
      <p className="text-slate-300">That page or route does not exist in UNO Clash.</p>
      <Link
        to="/"
        className="min-h-[44px] inline-flex items-center rounded-xl bg-yellow-400 px-5 font-black text-slate-950"
      >
        Return Home
      </Link>
    </div>
  );
}
