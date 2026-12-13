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
    const titles: Record<string, string> = {
      '/': 'UNO Clash — Classic 108-Card Strategy Game',
      '/how-to-play': 'How to Play — UNO Clash',
      '/rules': 'Official Rules — UNO Clash',
      '/about': 'About — UNO Clash',
      '/faq': 'FAQ — UNO Clash',
      '/privacy': 'Privacy Policy — UNO Clash',
      '/terms': 'Terms of Use — UNO Clash',
      '/leaderboard': 'Local Leaderboard — UNO Clash',
      '/achievements': 'Achievements — UNO Clash',
      '/challenges': 'Daily Challenges — UNO Clash',
      '/settings': 'Settings — UNO Clash',
    };
    document.title = titles[pathname] ?? 'UNO Clash — Card Game';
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
