import Dexie, { type Table } from 'dexie';
import type {
  AchievementProgressRecord,
  DailyChallengeRecord,
  LocalNotificationRecord,
  LocalProfile,
  MatchHistoryRecord,
  PlayerStatsRecord,
  SavedGameRecord,
} from '@/types/app';

export class UnoClashDatabase extends Dexie {
  profiles!: Table<LocalProfile, string>;
  savedGames!: Table<SavedGameRecord, string>;
  matchHistory!: Table<MatchHistoryRecord, string>;
  playerStats!: Table<PlayerStatsRecord, string>;
  achievements!: Table<AchievementProgressRecord, string>;
  dailyChallenges!: Table<DailyChallengeRecord, string>;
  notifications!: Table<LocalNotificationRecord, string>;

  constructor() {
    super('UnoClashDB');
    this.version(1).stores({
      profiles: 'id, name, createdAt, updatedAt',
      savedGames: 'saveId, matchId, gameMode, isAutoSave, updatedAt',
      matchHistory: 'matchId, matchDate, gameMode, isPractice',
      playerStats: 'profileId, totalWins, totalPoints',
      achievements: 'id, profileId, achievementId, unlocked',
      dailyChallenges: 'id, profileId, challengeDate, [profileId+challengeDate]',
      notifications: 'id, profileId, read, createdAt',
    });
  }
}

export const db = new UnoClashDatabase();

export function isIndexedDBSupported(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}
