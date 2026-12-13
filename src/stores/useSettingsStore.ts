import { create } from 'zustand';
import { soundEngine } from '@/audio/soundEngine';
import { DEFAULT_PROFILE_ID } from '@/database/repository';
import { DEFAULT_CLASSIC_HOUSE_RULES } from '@/game-engine/house-rules';
import i18n, { applyLanguageDirection } from '@/i18n';
import type { UserPreferences } from '@/types/app';

const STORAGE_KEY = 'uno-clash-preferences-v1';
const ACTIVE_PROFILE_KEY = 'uno-clash-active-profile-v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultGameMode: 'single',
  defaultPlayerCount: 4,
  defaultAIDifficulty: 'medium',
  defaultRounds: 3,
  defaultTargetScore: 500,
  defaultTurnTimer: null,
  playableHints: true,
  unoReminders: true,
  confirmCardPlay: false,
  doubleTapToPlay: false,
  autoSortHand: false,
  defaultHandSort: 'color',
  dragAndDrop: true,
  aiSpeed: 'normal',
  keyboardShortcuts: true,
  colorMode: 'dark',
  tableTheme: 'classic_green',
  cardTheme: 'classic_inspired',
  cardBack: 'geometric',
  animationSpeed: 'normal',
  cardSize: 'standard',
  highContrast: false,
  reducedMotion: false,
  masterVolume: 0.8,
  musicVolume: 0.25,
  effectsVolume: 0.85,
  muted: false,
  vibration: true,
  language: 'en',
  quickPlayConfig: {
    opponents: 3,
    aiDifficulty: 'medium',
    rounds: 1,
    startingHandSize: 7,
    turnTimerSeconds: null,
    houseRules: { ...DEFAULT_CLASSIC_HOUSE_RULES },
  },
};

function loadInitialPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      quickPlayConfig: {
        ...DEFAULT_PREFERENCES.quickPlayConfig,
        ...(parsed.quickPlayConfig ?? {}),
        houseRules: {
          ...DEFAULT_CLASSIC_HOUSE_RULES,
          ...(parsed.quickPlayConfig?.houseRules ?? {}),
        },
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function loadActiveProfileId(): string {
  try {
    return localStorage.getItem(ACTIVE_PROFILE_KEY) || DEFAULT_PROFILE_ID;
  } catch {
    return DEFAULT_PROFILE_ID;
  }
}

export function applyVisualPreferences(prefs: UserPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const useDark =
    prefs.colorMode === 'dark' || (prefs.colorMode === 'system' && prefersDark);

  root.classList.toggle('dark', useDark);
  root.classList.toggle('light', !useDark);
  root.classList.toggle('high-contrast', prefs.highContrast);

  soundEngine.configure({
    masterVolume: prefs.masterVolume,
    musicVolume: prefs.musicVolume,
    effectsVolume: prefs.effectsVolume,
    muted: prefs.muted,
    vibration: prefs.vibration,
  });

  if (i18n.language !== prefs.language) {
    void i18n.changeLanguage(prefs.language);
  }
  applyLanguageDirection(prefs.language);
}

interface SettingsStoreState {
  preferences: UserPreferences;
  activeProfileId: string;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  resetPreferences: () => void;
  setActiveProfileId: (profileId: string) => void;
  hydratePreferences: () => void;
}

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  preferences: loadInitialPreferences(),
  activeProfileId: loadActiveProfileId(),

  hydratePreferences: () => {
    const prefs = get().preferences;
    applyVisualPreferences(prefs);
  },

  updatePreferences: (patch) => {
    const next = { ...get().preferences, ...patch };
    set({ preferences: next });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    applyVisualPreferences(next);
  },

  resetPreferences: () => {
    set({ preferences: DEFAULT_PREFERENCES });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_PREFERENCES));
    } catch {
      // Ignore
    }
    applyVisualPreferences(DEFAULT_PREFERENCES);
  },

  setActiveProfileId: (profileId) => {
    set({ activeProfileId: profileId });
    try {
      localStorage.setItem(ACTIVE_PROFILE_KEY, profileId);
    } catch {
      // Ignore
    }
  },
}));
