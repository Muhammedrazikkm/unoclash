import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Award,
  BookOpen,
  History,
  Home,
  Menu,
  Play,
  Settings,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ensureDefaultProfile } from '@/database/repository';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import type { LocalProfile } from '@/types/app';

export function AppLayout() {
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const activeProfileId = useSettingsStore((s) => s.activeProfileId);
  const setActiveProfileId = useSettingsStore((s) => s.setActiveProfileId);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const def = await ensureDefaultProfile();
      if (!active) return;
      const targetId = activeProfileId || def.id;
      setProfile(def.id === targetId ? def : def);
      if (!activeProfileId) setActiveProfileId(def.id);
    };
    void load();
    return () => {
      active = false;
    };
  }, [activeProfileId, setActiveProfileId]);

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/play', label: t('nav.play'), icon: Play },
    { to: '/leaderboard', label: t('nav.leaderboard'), icon: Trophy },
    { to: '/achievements', label: t('nav.achievements'), icon: Award },
    { to: '/how-to-play', label: t('nav.howToPlay'), icon: BookOpen },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#0B1020] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1020]/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/icons/icon.svg" alt="" className="h-9 w-9 rounded-lg" />
            <span className="text-lg font-black tracking-tight text-yellow-400">
              {t('app.name')}
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                      isActive
                        ? 'bg-yellow-400 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/profiles"
              aria-label={`${profile?.name ?? 'Player 1'} (${t('nav.profiles')})`}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900 px-2.5 py-1.5 hover:bg-slate-800"
            >
              {profile ? (
                <AvatarBadge
                  avatarId={profile.avatarId}
                  customAvatarUrl={profile.customAvatarUrl}
                  name={profile.name}
                  size="xs"
                />
              ) : (
                <User className="h-4 w-4 text-slate-300" />
              )}
              <span className="hidden sm:inline text-xs font-bold max-w-[90px] truncate">
                {profile?.name ?? 'Player 1'}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="xl:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-slate-100"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="xl:hidden border-t border-white/10 bg-slate-950 px-4 py-3 grid grid-cols-2 sm:grid-cols-3 gap-2"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
                      isActive
                        ? 'bg-yellow-400 text-slate-950'
                        : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <NavLink
              to="/history"
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200"
            >
              <History className="h-4 w-4" />
              <span>{t('nav.history')}</span>
            </NavLink>
            <NavLink
              to="/profiles"
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200"
            >
              <User className="h-4 w-4" />
              <span>{t('nav.profiles')}</span>
            </NavLink>
          </nav>
        )}
      </header>

      <main className="flex-1 w-full">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-slate-950/70 py-6 px-4 text-xs text-slate-400">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
            <span className="font-bold text-slate-200">{t('app.name')}</span>
            <span className="hidden sm:inline">•</span>
            <span>{t('app.tagline')}</span>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/challenges" className="hover:text-white">
              {t('nav.challenges')}
            </Link>
            <Link to="/how-to-play" className="hover:text-white">
              How to Play
            </Link>
            <Link to="/rules" className="hover:text-white">
              Rules
            </Link>
            <Link to="/about" className="hover:text-white">
              About
            </Link>
            <Link to="/faq" className="hover:text-white">
              FAQ
            </Link>
            <Link to="/privacy" className="hover:text-white">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-white">
              Terms
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
