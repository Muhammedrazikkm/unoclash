import { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  HashRouter,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { PWAUpdateBanner } from '@/components/common/PWAUpdateBanner';
import { ToastContainer } from '@/components/common/ToastContainer';
import { AppLayout } from '@/layouts/AppLayout';
import { useSettingsStore } from '@/stores/useSettingsStore';

const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const GameSetupPage = lazy(() =>
  import('@/pages/GameSetupPage').then((m) => ({ default: m.GameSetupPage }))
);
const GameArenaPage = lazy(() =>
  import('@/pages/GameArenaPage').then((m) => ({ default: m.GameArenaPage }))
);
const RoundResultsPage = lazy(() =>
  import('@/pages/RoundResultsPage').then((m) => ({ default: m.RoundResultsPage }))
);
const MatchResultsPage = lazy(() =>
  import('@/pages/MatchResultsPage').then((m) => ({ default: m.MatchResultsPage }))
);
const TutorialPage = lazy(() =>
  import('@/pages/TutorialPage').then((m) => ({ default: m.TutorialPage }))
);
const OnlineRoomPage = lazy(() =>
  import('@/pages/OnlineRoomPage').then((m) => ({ default: m.OnlineRoomPage }))
);
const SavedGamesPage = lazy(() =>
  import('@/pages/SavedGamesPage').then((m) => ({ default: m.SavedGamesPage }))
);
const ProfilesPage = lazy(() =>
  import('@/pages/ProfilesPage').then((m) => ({ default: m.ProfilesPage }))
);
const MatchHistoryPage = lazy(() =>
  import('@/pages/MatchHistoryPage').then((m) => ({ default: m.MatchHistoryPage }))
);
const LeaderboardPage = lazy(() =>
  import('@/pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage }))
);
const AchievementsPage = lazy(() =>
  import('@/pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const DailyChallengesPage = lazy(() =>
  import('@/pages/DailyChallengesPage').then((m) => ({ default: m.DailyChallengesPage }))
);
const NotificationsPage = lazy(() =>
  import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const HowToPlayPage = lazy(() =>
  import('@/pages/HowToPlayPage').then((m) => ({ default: m.HowToPlayPage }))
);
const PlayHubPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.PlayHubPage }))
);
const QuickPlayLaunchPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.QuickPlayLaunchPage }))
);
const AboutPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.AboutPage }))
);
const FaqPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.FaqPage }))
);
const PrivacyPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.TermsPage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/PublicInfoPage').then((m) => ({ default: m.NotFoundPage }))
);

function RouteMetadataUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    const metaMap: Record<string, { title: string; description: string }> = {
      '/': {
        title: 'UNO Clash — Play Free UNO Card Game Online & Offline',
        description:
          'Play UNO Clash free online or offline! Classic 108-card UNO rules, smart AI bots, 2–8 player pass-and-play, and live online rooms.',
      },
      '/play': {
        title: 'Play Free UNO Card Game Modes — UNO Clash',
        description:
          'Choose Quick Play, Single Player vs AI, Local Pass & Play, Online Room, Practice, or the 20-stage Interactive Tutorial.',
      },
      '/online': {
        title: 'Play UNO Free Online with Friends — UNO Clash',
        description:
          'Create a private online UNO room with a 6-character code or join friends live from any browser.',
      },
      '/how-to-play': {
        title: 'How to Play UNO — Rules & Card Guide | UNO Clash',
        description:
          'Learn how to play classic 108-card UNO: matching, Skip, Reverse, Draw Two, Wild Draw Four challenges, UNO calls, and scoring.',
      },
      '/rules': {
        title: 'Official Classic UNO Rules & House Rules — UNO Clash',
        description:
          'Complete classic UNO rules, 500-point scoring, and optional custom house rules like Stacking, Seven-Zero, and Jump-In.',
      },
      '/about': {
        title: 'About UNO Clash — Free Browser Card Game',
        description:
          'Learn about UNO Clash, a free, fast, offline-ready UNO-style card game for solo and multiplayer play.',
      },
      '/faq': {
        title: 'UNO Clash FAQ — Frequently Asked Questions',
        description:
          'Answers about free UNO gameplay, online room codes, offline mode, rules, and local saves.',
      },
      '/privacy': {
        title: 'Privacy Policy — UNO Clash',
        description: 'Privacy policy for UNO Clash.',
      },
      '/terms': {
        title: 'Terms of Use — UNO Clash',
        description: 'Terms of use for UNO Clash.',
      },
      '/leaderboard': {
        title: 'Leaderboard — UNO Clash',
        description: 'View player rankings, win rates, points, and win streaks.',
      },
      '/achievements': {
        title: 'Achievements — UNO Clash',
        description: 'Track all 19 UNO Clash milestones and badges.',
      },
      '/challenges': {
        title: 'Daily Challenges — UNO Clash',
        description: 'Complete daily UNO Clash challenges and earn reward badges.',
      },
      '/settings': {
        title: 'Settings — UNO Clash',
        description: 'Customize themes, gameplay rules, audio, and language.',
      },
    };

    const entry = metaMap[pathname];
    document.title = entry?.title ?? 'UNO Clash — Play Free UNO Card Game';

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl && entry?.description) {
      descEl.setAttribute('content', entry.description);
    }

    const isPrivateRoute =
      pathname.startsWith('/game/') ||
      pathname.startsWith('/continue') ||
      pathname.startsWith('/saved-games') ||
      pathname.startsWith('/profile') ||
      pathname.startsWith('/history') ||
      pathname.startsWith('/settings') ||
      pathname.startsWith('/notifications');

    const robotsEl = document.querySelector('meta[name="robots"]');
    if (robotsEl) {
      robotsEl.setAttribute('content', isPrivateRoute ? 'noindex, nofollow' : 'index, follow');
    }

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl && typeof window !== 'undefined') {
      canonicalEl.setAttribute('href', `${window.location.origin}${pathname}`);
    }
  }, [pathname]);

  return null;
}

function AppRoutes() {
  return (
    <>
      <RouteMetadataUpdater />
      <Suspense
        fallback={
          <div className="min-h-[100dvh] grid place-items-center bg-[#0B1020] text-slate-300 text-sm font-bold">
            Loading UNO Clash...
          </div>
        }
      >
        <Routes>
          {/* Fullscreen Game Arena & Results Routes */}
          <Route path="/game/:matchId" element={<GameArenaPage />} />
          <Route path="/game/:matchId/round-results" element={<RoundResultsPage />} />
          <Route path="/game/:matchId/results" element={<MatchResultsPage />} />

          {/* Standard Shell Routes */}
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/play" element={<PlayHubPage />} />
            <Route path="/play/quick" element={<QuickPlayLaunchPage />} />
            <Route path="/play/single" element={<GameSetupPage initialMode="single" />} />
            <Route path="/play/local" element={<GameSetupPage initialMode="local" />} />
            <Route path="/play/mixed" element={<GameSetupPage initialMode="mixed" />} />
            <Route path="/play/practice" element={<GameSetupPage initialMode="practice" />} />
            <Route path="/play/tutorial" element={<TutorialPage />} />
            <Route path="/online" element={<OnlineRoomPage />} />
            <Route path="/game/setup" element={<GameSetupPage initialMode="single" />} />

            <Route path="/continue" element={<SavedGamesPage />} />
            <Route path="/saved-games" element={<SavedGamesPage />} />

            <Route path="/profiles" element={<ProfilesPage />} />
            <Route path="/profile/:profileId" element={<ProfilesPage />} />
            <Route path="/history" element={<MatchHistoryPage />} />
            <Route path="/history/:matchId" element={<MatchHistoryPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/challenges" element={<DailyChallengesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />

            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/settings/:tab" element={<SettingsPage />} />

            <Route path="/how-to-play" element={<HowToPlayPage />} />
            <Route path="/rules" element={<HowToPlayPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
      <ToastContainer />
      <PWAUpdateBanner />
    </>
  );
}

export function App() {
  const hydratePreferences = useSettingsStore((s) => s.hydratePreferences);

  useEffect(() => {
    hydratePreferences();
  }, [hydratePreferences]);

  const useHash = import.meta.env.VITE_USE_HASH_ROUTER === 'true';

  return useHash ? (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  ) : (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
