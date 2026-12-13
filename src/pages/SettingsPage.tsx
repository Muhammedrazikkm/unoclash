import { useState } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Database,
  Download,
  Gamepad2,
  Globe,
  Palette,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  clearAllSavedGames,
  clearMatchHistory,
  exportAllLocalData,
  importAllLocalData,
  resetAllLocalData,
  resetAllStatisticsAndAchievements,
  sanitizeExportFilename,
} from '@/database/repository';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useToastStore } from '@/stores/useToastStore';
import { CARD_BACKS, CARD_THEMES, TABLE_THEMES } from '@/themes';
import type {
  AnimationSpeed,
  CardBackId,
  CardSizePreference,
  CardThemeId,
  ColorModePreference,
  HandSortMode,
  LanguageCode,
  TableThemeId,
} from '@/types/app';
import type { AIDifficulty, AISpeed, GameMode, TurnTimerOption } from '@/game-engine/types';
import { soundEngine } from '@/audio/soundEngine';

type SettingsTab = 'gameplay' | 'appearance' | 'audio' | 'language' | 'data';

export function SettingsPage() {
  const { tab } = useParams<{ tab?: SettingsTab }>();
  const activeTab: SettingsTab =
    tab && ['gameplay', 'appearance', 'audio', 'language', 'data'].includes(tab)
      ? tab
      : 'gameplay';

  const preferences = useSettingsStore((s) => s.preferences);
  const updatePreferences = useSettingsStore((s) => s.updatePreferences);
  const resetPreferences = useSettingsStore((s) => s.resetPreferences);
  const pushToast = useToastStore((s) => s.pushToast);

  const [confirmAction, setConfirmAction] = useState<
    null | 'clear_saves' | 'clear_history' | 'reset_stats' | 'reset_all'
  >(null);

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Gamepad2; to: string }> = [
    { id: 'gameplay', label: 'Gameplay', icon: Gamepad2, to: '/settings/gameplay' },
    { id: 'appearance', label: 'Appearance', icon: Palette, to: '/settings/appearance' },
    { id: 'audio', label: 'Audio', icon: Volume2, to: '/settings/audio' },
    { id: 'language', label: 'Language', icon: Globe, to: '/settings/language' },
    { id: 'data', label: 'Data Management', icon: Database, to: '/settings/data' },
  ];

  const handleExportBackup = async () => {
    const json = await exportAllLocalData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeExportFilename(
      `uno-clash-backup-${new Date().toISOString().slice(0, 10)}.json`
    );
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      type: 'info',
      title: 'Backup Exported',
      message: 'Note: Exported saves may contain private card hands from active games.',
    });
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importAllLocalData(text);
    if (!res.success) {
      pushToast({
        type: 'error',
        title: 'Import Rejected',
        message: res.error ?? 'Invalid backup file.',
      });
      return;
    }
    pushToast({ type: 'success', title: 'Backup Restored', message: 'Local data imported.' });
  };

  const runDestructiveAction = async () => {
    const kind = confirmAction;
    setConfirmAction(null);
    if (kind === 'clear_saves') {
      await clearAllSavedGames();
      pushToast({ type: 'success', title: 'Saved Games Cleared' });
    } else if (kind === 'clear_history') {
      await clearMatchHistory();
      pushToast({ type: 'success', title: 'Match History Cleared' });
    } else if (kind === 'reset_stats') {
      await resetAllStatisticsAndAchievements();
      pushToast({ type: 'success', title: 'Statistics & Achievements Reset' });
    } else if (kind === 'reset_all') {
      await resetAllLocalData();
      resetPreferences();
      pushToast({ type: 'success', title: 'Application Data Reset' });
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-black text-white">Settings</h1>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <NavLink
              key={item.id}
              to={item.to}
              className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold border ${
                isActive
                  ? 'bg-yellow-400 text-slate-950 border-yellow-400'
                  : 'bg-slate-900 text-slate-300 border-white/15 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          );
        })}
      </div>

      <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 sm:p-6 space-y-5">
        {activeTab === 'gameplay' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-white">Gameplay &amp; Controls</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Default Game Mode
                </label>
                <select
                  value={preferences.defaultGameMode}
                  onChange={(e) =>
                    updatePreferences({ defaultGameMode: e.target.value as GameMode })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="single">Single Player</option>
                  <option value="local">Local Pass &amp; Play</option>
                  <option value="mixed">Mixed</option>
                  <option value="practice">Practice</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Default Player Count
                </label>
                <select
                  value={preferences.defaultPlayerCount}
                  onChange={(e) =>
                    updatePreferences({ defaultPlayerCount: Number(e.target.value) })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Default AI Difficulty
                </label>
                <select
                  value={preferences.defaultAIDifficulty}
                  onChange={(e) =>
                    updatePreferences({ defaultAIDifficulty: e.target.value as AIDifficulty })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  AI Thinking Speed
                </label>
                <select
                  value={preferences.aiSpeed}
                  onChange={(e) => updatePreferences({ aiSpeed: e.target.value as AISpeed })}
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="fast">Fast (200–500ms)</option>
                  <option value="normal">Normal (500–1200ms)</option>
                  <option value="relaxed">Relaxed (1000–2000ms)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Default Hand Sort
                </label>
                <select
                  value={preferences.defaultHandSort}
                  onChange={(e) =>
                    updatePreferences({ defaultHandSort: e.target.value as HandSortMode })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="color">By Color</option>
                  <option value="number">By Number</option>
                  <option value="action">By Type</option>
                  <option value="manual">Manual</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Default Turn Timer
                </label>
                <select
                  value={preferences.defaultTurnTimer ?? 'unlimited'}
                  onChange={(e) =>
                    updatePreferences({
                      defaultTurnTimer:
                        e.target.value === 'unlimited'
                          ? null
                          : (Number(e.target.value) as TurnTimerOption),
                    })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="unlimited">Unlimited</option>
                  <option value="15">15s</option>
                  <option value="30">30s</option>
                  <option value="45">45s</option>
                  <option value="60">60s</option>
                  <option value="90">90s</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {(
                [
                  ['playableHints', 'Highlight Playable Cards'],
                  ['unoReminders', 'UNO Reminders'],
                  ['confirmCardPlay', 'Confirm Before Playing Card'],
                  ['doubleTapToPlay', 'Double-Tap to Play Card'],
                  ['autoSortHand', 'Auto-Sort Hand on Deal'],
                  ['dragAndDrop', 'Drag & Drop onto Discard Pile'],
                  ['keyboardShortcuts', 'Keyboard Shortcuts (Arrows, Enter, D, P, U)'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs font-bold cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={preferences[key]}
                    onChange={(e) => updatePreferences({ [key]: e.target.checked })}
                    className="h-5 w-5 accent-yellow-400"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'appearance' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-white">Themes &amp; Accessibility Visuals</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Color Mode</label>
                <select
                  value={preferences.colorMode}
                  onChange={(e) =>
                    updatePreferences({ colorMode: e.target.value as ColorModePreference })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="dark">Dark Mode</option>
                  <option value="light">Light Mode</option>
                  <option value="system">System Preference</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Table Theme</label>
                <select
                  value={preferences.tableTheme}
                  onChange={(e) =>
                    updatePreferences({ tableTheme: e.target.value as TableThemeId })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  {Object.values(TABLE_THEMES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Card Theme</label>
                <select
                  value={preferences.cardTheme}
                  onChange={(e) =>
                    updatePreferences({ cardTheme: e.target.value as CardThemeId })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  {Object.values(CARD_THEMES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Card Back</label>
                <select
                  value={preferences.cardBack}
                  onChange={(e) =>
                    updatePreferences({ cardBack: e.target.value as CardBackId })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  {Object.values(CARD_BACKS).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Animation Speed
                </label>
                <select
                  value={preferences.animationSpeed}
                  onChange={(e) =>
                    updatePreferences({ animationSpeed: e.target.value as AnimationSpeed })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="off">Off</option>
                  <option value="fast">Fast</option>
                  <option value="normal">Normal</option>
                  <option value="cinematic">Cinematic</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Card Size</label>
                <select
                  value={preferences.cardSize}
                  onChange={(e) =>
                    updatePreferences({ cardSize: e.target.value as CardSizePreference })
                  }
                  className="w-full min-h-[42px] rounded-xl border border-white/15 bg-slate-950 px-3 text-white"
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="large">Large</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs font-bold cursor-pointer">
                <span>High Contrast Focus &amp; Borders</span>
                <input
                  type="checkbox"
                  checked={preferences.highContrast}
                  onChange={(e) => updatePreferences({ highContrast: e.target.checked })}
                  className="h-5 w-5 accent-yellow-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs font-bold cursor-pointer">
                <span>Reduced Motion</span>
                <input
                  type="checkbox"
                  checked={preferences.reducedMotion}
                  onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
                  className="h-5 w-5 accent-yellow-400"
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'audio' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-white">Audio &amp; Haptics</h2>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-slate-200">
                  Master Volume ({Math.round(preferences.masterVolume * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={preferences.masterVolume}
                  onChange={(e) => updatePreferences({ masterVolume: Number(e.target.value) })}
                  className="w-full accent-yellow-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-slate-200">
                  Sound Effects ({Math.round(preferences.effectsVolume * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={preferences.effectsVolume}
                  onChange={(e) => updatePreferences({ effectsVolume: Number(e.target.value) })}
                  className="w-full accent-yellow-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-slate-200">
                  Background Music ({Math.round(preferences.musicVolume * 100)}%)
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={preferences.musicVolume}
                  onChange={(e) => updatePreferences({ musicVolume: Number(e.target.value) })}
                  className="w-full accent-yellow-400"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.muted}
                  onChange={(e) => updatePreferences({ muted: e.target.checked })}
                  className="h-5 w-5 accent-yellow-400"
                />
                Mute All Audio
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.vibration}
                  onChange={(e) => updatePreferences({ vibration: e.target.checked })}
                  className="h-5 w-5 accent-yellow-400"
                />
                Vibration / Haptics (when supported)
              </label>

              <button
                type="button"
                onClick={() => soundEngine.play('uno')}
                className="min-h-[42px] rounded-xl bg-slate-800 px-4 text-xs font-bold hover:bg-slate-700"
              >
                Test Sound
              </button>
            </div>
          </div>
        )}

        {activeTab === 'language' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-white">Interface Language</h2>
            <p className="text-xs text-slate-300">
              All languages work offline. Selecting Arabic switches menus to right-to-left while
              keeping card table turn order consistent.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  data-testid={`lang-${lang.code}`}
                  onClick={() => updatePreferences({ language: lang.code as LanguageCode })}
                  className={`min-h-[54px] flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-bold ${
                    preferences.language === lang.code
                      ? 'border-yellow-400 bg-yellow-400/15 text-yellow-300'
                      : 'border-white/10 bg-slate-950/70 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>{lang.label}</span>
                  <span>{lang.nativeLabel}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'data' && (
          <div className="space-y-5">
            <h2 className="text-lg font-extrabold text-white">Local Data Management</h2>

            <div className="rounded-xl border border-amber-400/30 bg-amber-950/30 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <p>
                Exported backup files include profiles, match history, achievements, and active
                saved games (which may contain cards from ongoing matches). Keep backup files
                private.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-4 text-xs font-black text-slate-950 hover:bg-yellow-300"
              >
                <Download className="h-4 w-4" />
                Export Backup
              </button>

              <label className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-white/15 bg-slate-800 px-4 text-xs font-bold cursor-pointer hover:bg-slate-700">
                <Upload className="h-4 w-4" />
                Import Backup
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportBackup}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setConfirmAction('clear_saves')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-4 text-xs font-bold text-red-200 hover:bg-red-900/40"
              >
                <Trash2 className="h-4 w-4" />
                Clear Saved Games
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('clear_history')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-4 text-xs font-bold text-red-200 hover:bg-red-900/40"
              >
                <Trash2 className="h-4 w-4" />
                Clear Match History
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('reset_stats')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-4 text-xs font-bold text-red-200 hover:bg-red-900/40"
              >
                <Trash2 className="h-4 w-4" />
                Reset Statistics &amp; Achievements
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction('reset_all')}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-xs font-black text-white hover:bg-red-500"
              >
                <Trash2 className="h-4 w-4" />
                Reset Entire Application
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title="Confirm Destructive Action"
        description="This action permanently deletes local data stored in your browser and cannot be undone."
        confirmLabel="Yes, Delete"
        destructive
        onCancel={() => setConfirmAction(null)}
        onConfirm={runDestructiveAction}
      />
    </div>
  );
}
