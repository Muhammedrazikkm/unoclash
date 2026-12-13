import type {
  AIDifficulty,
  GameMode,
  GameState,
  HouseRules,
  MatchFormat,
  MatchSettings,
  PlayerStatsSnapshot,
  RoundSummary,
  ScoringMethod,
  TurnTimerOption,
} from '@/game-engine/types';

export type TableThemeId =
  | 'classic_green'
  | 'midnight'
  | 'neon_arcade'
  | 'royal_purple'
  | 'ocean_blue'
  | 'retro'
  | 'minimal_light'
  | 'sunset'
  | 'space';

export type CardThemeId =
  | 'classic_inspired'
  | 'modern_minimal'
  | 'neon'
  | 'retro'
  | 'premium_gold'
  | 'dark'
  | 'colorblind_friendly';

export type CardBackId =
  | 'geometric'
  | 'gradient'
  | 'galaxy'
  | 'minimal'
  | 'retro'
  | 'abstract'
  | 'premium';

export type ColorModePreference = 'dark' | 'light' | 'system';
export type AnimationSpeed = 'off' | 'fast' | 'normal' | 'cinematic';
export type CardSizePreference = 'compact' | 'standard' | 'large';
export type LanguageCode = 'en' | 'ml' | 'hi' | 'ar';
export type HandSortMode = 'manual' | 'color' | 'number' | 'action';

export interface UserPreferences {
  // Gameplay
  defaultGameMode: GameMode;
  defaultPlayerCount: number;
  defaultAIDifficulty: AIDifficulty;
  defaultRounds: number;
  defaultTargetScore: number;
  defaultTurnTimer: TurnTimerOption;
  playableHints: boolean;
  unoReminders: boolean;
  confirmCardPlay: boolean;
  doubleTapToPlay: boolean;
  autoSortHand: boolean;
  defaultHandSort: HandSortMode;
  dragAndDrop: boolean;
  aiSpeed: 'fast' | 'normal' | 'relaxed';
  keyboardShortcuts: boolean;
  // Appearance
  colorMode: ColorModePreference;
  tableTheme: TableThemeId;
  cardTheme: CardThemeId;
  cardBack: CardBackId;
  animationSpeed: AnimationSpeed;
  cardSize: CardSizePreference;
  highContrast: boolean;
  reducedMotion: boolean;
  // Audio
  masterVolume: number;
  musicVolume: number;
  effectsVolume: number;
  muted: boolean;
  vibration: boolean;
  // Language
  language: LanguageCode;
  // Quick play preset
  quickPlayConfig: {
    opponents: number;
    aiDifficulty: AIDifficulty;
    rounds: number;
    startingHandSize: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
    turnTimerSeconds: TurnTimerOption;
    houseRules: HouseRules;
  };
}

export interface LocalProfile {
  id: string;
  name: string;
  avatarId: string;
  customAvatarUrl: string | null;
  createdAt: number;
  updatedAt: number;
  favoriteMode?: GameMode;
  favoriteTheme?: TableThemeId;
}

export interface SavedGameRecord {
  saveId: string;
  matchId: string;
  label: string;
  gameMode: GameMode;
  gameState: GameState;
  settings: MatchSettings;
  saveVersion: number;
  revision: number;
  isAutoSave: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface MatchParticipantSummary {
  playerId: string;
  profileId: string | null;
  name: string;
  avatarId: string;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  finalScore: number;
  roundsWon: number;
  isWinner: boolean;
  stats: PlayerStatsSnapshot;
}

export interface MatchHistoryRecord {
  matchId: string;
  matchDate: number;
  gameMode: GameMode;
  format: MatchFormat;
  scoringMethod: ScoringMethod;
  playerCount: number;
  participants: MatchParticipantSummary[];
  aiDifficulty: AIDifficulty | 'mixed' | null;
  settings: MatchSettings;
  roundResults: RoundSummary[];
  finalScores: Record<string, number>;
  winnerIds: string[];
  durationMs: number;
  isPractice: boolean;
}

export interface PlayerStatsRecord {
  profileId: string;
  totalMatches: number;
  totalWins: number;
  totalLosses: number;
  tiedMatches: number;
  totalRoundsWon: number;
  totalPoints: number;
  currentWinStreak: number;
  bestWinStreak: number;
  cardsPlayed: number;
  cardsDrawn: number;
  actionCardsPlayed: number;
  reverseCardsPlayed: number;
  wildCardsPlayed: number;
  unoDeclarations: number;
  unoPenalties: number;
  successfulChallenges: number;
  failedChallenges: number;
  missedUnoCaught: number;
  hardAIWins: number;
  modeCounts: Partial<Record<GameMode, number>>;
}

export interface AchievementProgressRecord {
  id: string; // `${profileId}::${achievementId}`
  profileId: string;
  achievementId: string;
  progress: number;
  unlocked: boolean;
  unlockedAt: number | null;
}

export interface DailyChallengeRecord {
  id: string; // `${profileId}::${challengeDate}::${challengeId}`
  profileId: string;
  challengeDate: string; // YYYY-MM-DD
  challengeId: string;
  titleKey: string;
  description: string;
  progress: number;
  target: number;
  completed: boolean;
  rewardBadge: string;
}

export interface LocalNotificationRecord {
  id: string;
  profileId: string;
  type: 'achievement' | 'challenge' | 'system';
  title: string;
  message: string;
  read: boolean;
  createdAt: number;
}
