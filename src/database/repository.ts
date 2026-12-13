import { z } from 'zod';
import { validateSavedGame } from '@/game-engine/validation';
import type { GameState } from '@/game-engine/types';
import { ACHIEVEMENTS } from '@/services/achievements';
import {
  generateDailyChallengesForDate,
  getDailyChallengeTemplate,
  getLocalDateKey,
} from '@/services/dailyChallenges';
import type {
  AchievementProgressRecord,
  DailyChallengeRecord,
  LocalNotificationRecord,
  LocalProfile,
  MatchHistoryRecord,
  MatchParticipantSummary,
  PlayerStatsRecord,
  SavedGameRecord,
} from '@/types/app';
import { db, isIndexedDBSupported } from './db';

export const DEFAULT_PROFILE_ID = 'profile-default';
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const channel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('uno-clash-db-sync')
    : null;

export function broadcastDbChange(kind: string, id?: string): void {
  try {
    channel?.postMessage({ kind, id, at: Date.now() });
  } catch {
    // Ignore broadcast failures
  }
}

export function subscribeDbChanges(handler: (msg: { kind: string; id?: string }) => void): () => void {
  if (!channel) return () => {};
  const listener = (ev: MessageEvent<{ kind: string; id?: string }>) => {
    handler(ev.data);
  };
  channel.addEventListener('message', listener);
  return () => channel.removeEventListener('message', listener);
}

export function createEmptyPlayerStats(profileId: string): PlayerStatsRecord {
  return {
    profileId,
    totalMatches: 0,
    totalWins: 0,
    totalLosses: 0,
    tiedMatches: 0,
    totalRoundsWon: 0,
    totalPoints: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    cardsPlayed: 0,
    cardsDrawn: 0,
    actionCardsPlayed: 0,
    reverseCardsPlayed: 0,
    wildCardsPlayed: 0,
    unoDeclarations: 0,
    unoPenalties: 0,
    successfulChallenges: 0,
    failedChallenges: 0,
    missedUnoCaught: 0,
    hardAIWins: 0,
    modeCounts: {},
  };
}

// In-memory fallback when IndexedDB is unavailable (e.g., restricted environments)
const memoryStore = {
  profiles: new Map<string, LocalProfile>(),
  savedGames: new Map<string, SavedGameRecord>(),
  matchHistory: new Map<string, MatchHistoryRecord>(),
  playerStats: new Map<string, PlayerStatsRecord>(),
  achievements: new Map<string, AchievementProgressRecord>(),
  dailyChallenges: new Map<string, DailyChallengeRecord>(),
  notifications: new Map<string, LocalNotificationRecord>(),
};

async function safeDb<T>(op: () => Promise<T>, fallback: () => T): Promise<T> {
  if (!isIndexedDBSupported()) {
    return fallback();
  }
  try {
    return await op();
  } catch (err) {
    console.warn('[UnoClash DB] Falling back after storage error:', err);
    return fallback();
  }
}

export async function ensureDefaultProfile(): Promise<LocalProfile> {
  const profiles = await listProfiles();
  if (profiles.length > 0) return profiles[0];

  const now = Date.now();
  const defaultProfile: LocalProfile = {
    id: DEFAULT_PROFILE_ID,
    name: 'Player 1',
    avatarId: 'av-fox',
    customAvatarUrl: null,
    createdAt: now,
    updatedAt: now,
  };
  await createOrUpdateProfile(defaultProfile);
  return defaultProfile;
}

export async function listProfiles(): Promise<LocalProfile[]> {
  return safeDb(
    () => db.profiles.orderBy('createdAt').toArray(),
    () => Array.from(memoryStore.profiles.values()).sort((a, b) => a.createdAt - b.createdAt)
  );
}

export async function getProfile(profileId: string): Promise<LocalProfile | undefined> {
  return safeDb(
    () => db.profiles.get(profileId),
    () => memoryStore.profiles.get(profileId)
  );
}

export async function createOrUpdateProfile(profile: LocalProfile): Promise<void> {
  await safeDb(
    async () => {
      await db.transaction('rw', db.profiles, db.playerStats, async () => {
        await db.profiles.put(profile);
        const existingStats = await db.playerStats.get(profile.id);
        if (!existingStats) {
          await db.playerStats.put(createEmptyPlayerStats(profile.id));
        }
      });
    },
    () => {
      memoryStore.profiles.set(profile.id, profile);
      if (!memoryStore.playerStats.has(profile.id)) {
        memoryStore.playerStats.set(profile.id, createEmptyPlayerStats(profile.id));
      }
    }
  );
  broadcastDbChange('profiles', profile.id);
}

export async function deleteProfile(profileId: string): Promise<void> {
  await safeDb(
    async () => {
      await db.transaction(
        'rw',
        [db.profiles, db.playerStats, db.achievements, db.dailyChallenges, db.notifications],
        async () => {
          await db.profiles.delete(profileId);
          await db.playerStats.delete(profileId);
          await db.achievements.where('profileId').equals(profileId).delete();
          await db.dailyChallenges.where('profileId').equals(profileId).delete();
          await db.notifications.where('profileId').equals(profileId).delete();
        }
      );
    },
    () => {
      memoryStore.profiles.delete(profileId);
      memoryStore.playerStats.delete(profileId);
    }
  );
  broadcastDbChange('profiles', profileId);
}

export async function getPlayerStats(profileId: string): Promise<PlayerStatsRecord> {
  return safeDb(
    async () => (await db.playerStats.get(profileId)) ?? createEmptyPlayerStats(profileId),
    () => memoryStore.playerStats.get(profileId) ?? createEmptyPlayerStats(profileId)
  );
}

export async function listAllPlayerStats(): Promise<PlayerStatsRecord[]> {
  return safeDb(
    () => db.playerStats.toArray(),
    () => Array.from(memoryStore.playerStats.values())
  );
}

export async function saveGameState(
  state: GameState,
  options?: { saveId?: string; label?: string; isAutoSave?: boolean; expectedRevision?: number }
): Promise<{ record?: SavedGameRecord; error?: string }> {
  const saveId = options?.saveId ?? `autosave-${state.matchId}`;
  const isAutoSave = options?.isAutoSave ?? true;
  const now = Date.now();

  return safeDb(
    async () => {
      const existing = await db.savedGames.get(saveId);
      if (
        options?.expectedRevision !== undefined &&
        existing &&
        existing.revision > options.expectedRevision
      ) {
        return { error: 'Another tab modified this saved match.' };
      }

      const record: SavedGameRecord = {
        saveId,
        matchId: state.matchId,
        label:
          options?.label ??
          existing?.label ??
          `${state.settings.mode.toUpperCase()} • Round ${state.roundNumber}`,
        gameMode: state.settings.mode,
        gameState: state,
        settings: state.settings,
        saveVersion: state.schemaVersion,
        revision: (existing?.revision ?? 0) + 1,
        isAutoSave,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await db.savedGames.put(record);
      broadcastDbChange('savedGames', saveId);
      return { record };
    },
    () => {
      const existing = memoryStore.savedGames.get(saveId);
      const record: SavedGameRecord = {
        saveId,
        matchId: state.matchId,
        label:
          options?.label ??
          existing?.label ??
          `${state.settings.mode.toUpperCase()} • Round ${state.roundNumber}`,
        gameMode: state.settings.mode,
        gameState: state,
        settings: state.settings,
        saveVersion: state.schemaVersion,
        revision: (existing?.revision ?? 0) + 1,
        isAutoSave,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      memoryStore.savedGames.set(saveId, record);
      return { record };
    }
  );
}

export async function listSavedGames(): Promise<SavedGameRecord[]> {
  return safeDb(
    () => db.savedGames.orderBy('updatedAt').reverse().toArray(),
    () => Array.from(memoryStore.savedGames.values()).sort((a, b) => b.updatedAt - a.updatedAt)
  );
}

export async function loadSavedGameByMatchOrSaveId(
  id: string
): Promise<{ record?: SavedGameRecord; error?: string }> {
  const found = await safeDb(
    async () => {
      const bySave = await db.savedGames.get(id);
      if (bySave) return bySave;
      return db.savedGames.where('matchId').equals(id).first();
    },
    () => {
      const bySave = memoryStore.savedGames.get(id);
      if (bySave) return bySave;
      return Array.from(memoryStore.savedGames.values()).find((s) => s.matchId === id);
    }
  );

  if (!found) return { error: 'Saved game not found.' };

  const validation = validateSavedGame(found.gameState);
  if (!validation.valid) {
    return { error: `Corrupted saved game: ${validation.reason}` };
  }
  return { record: found };
}

export async function renameSavedGame(saveId: string, label: string): Promise<void> {
  await safeDb(
    async () => {
      const existing = await db.savedGames.get(saveId);
      if (existing) {
        await db.savedGames.put({ ...existing, label: label.trim() || existing.label, updatedAt: Date.now() });
      }
    },
    () => {
      const existing = memoryStore.savedGames.get(saveId);
      if (existing) {
        memoryStore.savedGames.set(saveId, { ...existing, label: label.trim() || existing.label, updatedAt: Date.now() });
      }
    }
  );
  broadcastDbChange('savedGames', saveId);
}

export async function deleteSavedGame(saveId: string): Promise<void> {
  await safeDb(
    () => db.savedGames.delete(saveId),
    () => {
      memoryStore.savedGames.delete(saveId);
    }
  );
  broadcastDbChange('savedGames', saveId);
}

export async function clearAllSavedGames(): Promise<void> {
  await safeDb(
    () => db.savedGames.clear(),
    () => memoryStore.savedGames.clear()
  );
  broadcastDbChange('savedGames');
}

export async function getAchievementsForProfile(
  profileId: string
): Promise<AchievementProgressRecord[]> {
  return safeDb(
    () => db.achievements.where('profileId').equals(profileId).toArray(),
    () => Array.from(memoryStore.achievements.values()).filter((a) => a.profileId === profileId)
  );
}

export async function getDailyChallengesForProfile(
  profileId: string,
  dateKey = getLocalDateKey()
): Promise<DailyChallengeRecord[]> {
  const existing = await safeDb(
    () =>
      db.dailyChallenges
        .where('[profileId+challengeDate]')
        .equals([profileId, dateKey])
        .toArray(),
    () =>
      Array.from(memoryStore.dailyChallenges.values()).filter(
        (c) => c.profileId === profileId && c.challengeDate === dateKey
      )
  );

  if (existing.length > 0) return existing;

  const generated = generateDailyChallengesForDate(profileId, dateKey);
  await safeDb(
    async () => {
      await db.dailyChallenges.bulkPut(generated);
    },
    () => {
      for (const g of generated) memoryStore.dailyChallenges.set(g.id, g);
    }
  );
  return generated;
}

export async function listNotifications(profileId: string): Promise<LocalNotificationRecord[]> {
  return safeDb(
    async () => {
      const list = await db.notifications.where('profileId').equals(profileId).toArray();
      return list.sort((a, b) => b.createdAt - a.createdAt);
    },
    () =>
      Array.from(memoryStore.notifications.values())
        .filter((n) => n.profileId === profileId)
        .sort((a, b) => b.createdAt - a.createdAt)
  );
}

export async function markAllNotificationsRead(profileId: string): Promise<void> {
  await safeDb(
    async () => {
      await db.notifications.where('profileId').equals(profileId).modify({ read: true });
    },
    () => {
      for (const [k, v] of memoryStore.notifications.entries()) {
        if (v.profileId === profileId) memoryStore.notifications.set(k, { ...v, read: true });
      }
    }
  );
}

export interface CompletedMatchOutcome {
  newlyUnlockedAchievements: Array<{ profileId: string; achievementId: string; title: string; icon: string }>;
}

/**
 * Transactionally records a completed match into history, updates profile statistics,
 * evaluates achievements (unlocking each exactly once), and updates daily challenges.
 */
export async function recordCompletedMatch(state: GameState): Promise<CompletedMatchOutcome> {
  const isPractice =
    (state.settings.mode === 'practice' && !state.settings.practiceTrackStats) ||
    state.settings.mode === 'tutorial';

  const now = Date.now();
  const participants: MatchParticipantSummary[] = state.players.map((p) => ({
    playerId: p.id,
    profileId: p.profileId,
    name: p.name,
    avatarId: p.avatarId,
    isAI: p.isAI,
    aiDifficulty: p.isAI ? p.aiDifficulty : undefined,
    finalScore: p.score,
    roundsWon: p.roundsWon,
    isWinner: state.winnerIds.includes(p.id),
    stats: { ...p.matchStats },
  }));

  const aiDiffs = new Set(state.players.filter((p) => p.isAI).map((p) => p.aiDifficulty));
  const aiDifficulty =
    aiDiffs.size === 0 ? null : aiDiffs.size === 1 ? Array.from(aiDiffs)[0] : 'mixed';

  const historyRecord: MatchHistoryRecord = {
    matchId: state.matchId,
    matchDate: now,
    gameMode: state.settings.mode,
    format: state.settings.format,
    scoringMethod: state.settings.scoringMethod,
    playerCount: state.players.length,
    participants,
    aiDifficulty,
    settings: state.settings,
    roundResults: state.roundHistory,
    finalScores: Object.fromEntries(state.players.map((p) => [p.id, p.score])),
    winnerIds: state.winnerIds,
    durationMs: Math.max(0, now - state.matchStartedAt),
    isPractice,
  };

  const newlyUnlockedAchievements: CompletedMatchOutcome['newlyUnlockedAchievements'] = [];

  await safeDb(
    async () => {
      await db.transaction(
        'rw',
        [
          db.matchHistory,
          db.playerStats,
          db.achievements,
          db.dailyChallenges,
          db.notifications,
          db.savedGames,
        ],
        async () => {
          // Guard against duplicate recording of the same matchId
          const alreadyRecorded = await db.matchHistory.get(state.matchId);
          if (alreadyRecorded) return;

          await db.matchHistory.put(historyRecord);
          // Remove autosave for completed match
          await db.savedGames.delete(`autosave-${state.matchId}`);

          if (isPractice) return;

          const hasHardAI = state.players.some((p) => p.isAI && p.aiDifficulty === 'hard');
          const dateKey = getLocalDateKey();

          for (const participant of participants) {
            if (!participant.profileId) continue;
            const pid = participant.profileId;

            const current = (await db.playerStats.get(pid)) ?? createEmptyPlayerStats(pid);
            const isTie = state.winnerIds.length > 1 && participant.isWinner;
            const isSoleWin = state.winnerIds.length === 1 && participant.isWinner;
            const isLoss = !participant.isWinner && state.winnerIds.length > 0;

            const nextStreak = isSoleWin || isTie ? current.currentWinStreak + 1 : isLoss ? 0 : current.currentWinStreak;
            const updatedStats: PlayerStatsRecord = {
              ...current,
              totalMatches: current.totalMatches + 1,
              totalWins: current.totalWins + (participant.isWinner ? 1 : 0),
              totalLosses: current.totalLosses + (isLoss ? 1 : 0),
              tiedMatches: current.tiedMatches + (isTie ? 1 : 0),
              totalRoundsWon: current.totalRoundsWon + participant.roundsWon,
              totalPoints: current.totalPoints + participant.finalScore,
              currentWinStreak: nextStreak,
              bestWinStreak: Math.max(current.bestWinStreak, nextStreak),
              cardsPlayed: current.cardsPlayed + participant.stats.cardsPlayed,
              cardsDrawn: current.cardsDrawn + participant.stats.cardsDrawn,
              actionCardsPlayed: current.actionCardsPlayed + participant.stats.actionCardsPlayed,
              reverseCardsPlayed: current.reverseCardsPlayed + participant.stats.reverseCardsPlayed,
              wildCardsPlayed: current.wildCardsPlayed + participant.stats.wildCardsPlayed,
              unoDeclarations: current.unoDeclarations + participant.stats.unoDeclarations,
              unoPenalties: current.unoPenalties + participant.stats.unoPenalties,
              successfulChallenges:
                current.successfulChallenges + participant.stats.successfulChallenges,
              failedChallenges: current.failedChallenges + participant.stats.failedChallenges,
              missedUnoCaught: current.missedUnoCaught + participant.stats.missedUnoCaught,
              hardAIWins:
                current.hardAIWins + (participant.isWinner && hasHardAI ? 1 : 0),
              modeCounts: {
                ...current.modeCounts,
                [state.settings.mode]: (current.modeCounts[state.settings.mode] ?? 0) + 1,
              },
            };

            await db.playerStats.put(updatedStats);

            // Evaluate achievements (award exactly once)
            for (const def of ACHIEVEMENTS) {
              const achKey = `${pid}::${def.id}`;
              const prevAch = await db.achievements.get(achKey);
              if (prevAch?.unlocked) continue;

              const progress = Math.min(def.target, def.getProgress(updatedStats, historyRecord, pid));
              const unlocked = progress >= def.target;

              await db.achievements.put({
                id: achKey,
                profileId: pid,
                achievementId: def.id,
                progress: Math.max(prevAch?.progress ?? 0, progress),
                unlocked,
                unlockedAt: unlocked ? now : null,
              });

              if (unlocked) {
                newlyUnlockedAchievements.push({
                  profileId: pid,
                  achievementId: def.id,
                  title: def.title,
                  icon: def.icon,
                });
                await db.notifications.put({
                  id: `notif-${now}-${pid}-${def.id}`,
                  profileId: pid,
                  type: 'achievement',
                  title: `Achievement Unlocked: ${def.title}`,
                  message: def.description,
                  read: false,
                  createdAt: now,
                });
              }
            }

            // Update Daily Challenges
            let todaysChallenges = await db.dailyChallenges
              .where('[profileId+challengeDate]')
              .equals([pid, dateKey])
              .toArray();
            if (todaysChallenges.length === 0) {
              todaysChallenges = generateDailyChallengesForDate(pid, dateKey);
            }
            for (const ch of todaysChallenges) {
              if (ch.completed) continue;
              const tmpl = getDailyChallengeTemplate(ch.challengeId);
              if (!tmpl) continue;
              const delta = tmpl.evaluateMatchDelta(historyRecord, pid);
              if (delta <= 0) {
                await db.dailyChallenges.put(ch);
                continue;
              }
              const nextProg = Math.min(ch.target, ch.progress + delta);
              const completed = nextProg >= ch.target;
              await db.dailyChallenges.put({
                ...ch,
                progress: nextProg,
                completed,
              });
              if (completed) {
                await db.notifications.put({
                  id: `notif-ch-${now}-${pid}-${ch.challengeId}`,
                  profileId: pid,
                  type: 'challenge',
                  title: 'Daily Challenge Completed!',
                  message: `${ch.description} (${ch.rewardBadge})`,
                  read: false,
                  createdAt: now,
                });
              }
            }
          }
        }
      );
    },
    () => {
      memoryStore.matchHistory.set(historyRecord.matchId, historyRecord);
    }
  );

  broadcastDbChange('history', state.matchId);
  return { newlyUnlockedAchievements };
}

export async function listMatchHistory(): Promise<MatchHistoryRecord[]> {
  return safeDb(
    () => db.matchHistory.orderBy('matchDate').reverse().toArray(),
    () => Array.from(memoryStore.matchHistory.values()).sort((a, b) => b.matchDate - a.matchDate)
  );
}

export async function getMatchHistoryById(matchId: string): Promise<MatchHistoryRecord | undefined> {
  return safeDb(
    () => db.matchHistory.get(matchId),
    () => memoryStore.matchHistory.get(matchId)
  );
}

export async function deleteMatchHistoryItem(matchId: string): Promise<void> {
  await safeDb(
    () => db.matchHistory.delete(matchId),
    () => {
      memoryStore.matchHistory.delete(matchId);
    }
  );
  broadcastDbChange('history', matchId);
}

export async function clearMatchHistory(): Promise<void> {
  await safeDb(
    () => db.matchHistory.clear(),
    () => memoryStore.matchHistory.clear()
  );
  broadcastDbChange('history');
}

export async function resetAllStatisticsAndAchievements(): Promise<void> {
  await safeDb(
    async () => {
      await db.transaction('rw', [db.playerStats, db.achievements, db.dailyChallenges], async () => {
        const profiles = await db.profiles.toArray();
        await db.playerStats.clear();
        await db.achievements.clear();
        await db.dailyChallenges.clear();
        for (const p of profiles) {
          await db.playerStats.put(createEmptyPlayerStats(p.id));
        }
      });
    },
    () => {
      memoryStore.playerStats.clear();
      memoryStore.achievements.clear();
      memoryStore.dailyChallenges.clear();
    }
  );
  broadcastDbChange('stats');
}

export async function resetAllLocalData(): Promise<void> {
  await safeDb(
    async () => {
      await db.transaction(
        'rw',
        [
          db.profiles,
          db.savedGames,
          db.matchHistory,
          db.playerStats,
          db.achievements,
          db.dailyChallenges,
          db.notifications,
        ],
        async () => {
          await db.profiles.clear();
          await db.savedGames.clear();
          await db.matchHistory.clear();
          await db.playerStats.clear();
          await db.achievements.clear();
          await db.dailyChallenges.clear();
          await db.notifications.clear();
        }
      );
    },
    () => {
      memoryStore.profiles.clear();
      memoryStore.savedGames.clear();
      memoryStore.matchHistory.clear();
      memoryStore.playerStats.clear();
      memoryStore.achievements.clear();
      memoryStore.dailyChallenges.clear();
      memoryStore.notifications.clear();
    }
  );
  await ensureDefaultProfile();
  broadcastDbChange('all');
}

const BackupExportSchema = z.object({
  app: z.literal('uno-clash'),
  exportVersion: z.literal(1),
  exportedAt: z.number(),
  profiles: z.array(z.any()),
  savedGames: z.array(z.any()),
  matchHistory: z.array(z.any()),
  playerStats: z.array(z.any()),
  achievements: z.array(z.any()),
  dailyChallenges: z.array(z.any()),
});

export async function exportAllLocalData(): Promise<string> {
  const [profiles, savedGames, matchHistory, playerStats, achievements, dailyChallenges] =
    await safeDb(
      () =>
        Promise.all([
          db.profiles.toArray(),
          db.savedGames.toArray(),
          db.matchHistory.toArray(),
          db.playerStats.toArray(),
          db.achievements.toArray(),
          db.dailyChallenges.toArray(),
        ]),
      () => [
        Array.from(memoryStore.profiles.values()),
        Array.from(memoryStore.savedGames.values()),
        Array.from(memoryStore.matchHistory.values()),
        Array.from(memoryStore.playerStats.values()),
        Array.from(memoryStore.achievements.values()),
        Array.from(memoryStore.dailyChallenges.values()),
      ]
    );

  return JSON.stringify(
    {
      app: 'uno-clash',
      exportVersion: 1,
      exportedAt: Date.now(),
      profiles,
      savedGames,
      matchHistory,
      playerStats,
      achievements,
      dailyChallenges,
    },
    null,
    2
  );
}

export function sanitizeExportFilename(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
}

export async function importAllLocalData(
  rawJson: string
): Promise<{ success: boolean; error?: string }> {
  if (new Blob([rawJson]).size > MAX_IMPORT_FILE_BYTES) {
    return { success: false, error: 'Import file exceeds 5 MB size limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { success: false, error: 'File is not valid JSON.' };
  }

  const check = BackupExportSchema.safeParse(parsed);
  if (!check.success) {
    return { success: false, error: 'Unsupported or corrupted UNO Clash backup format.' };
  }

  const data = check.data;

  // Validate every saved game inside the backup
  for (const sg of data.savedGames) {
    if (!sg || typeof sg !== 'object' || !('gameState' in sg)) {
      return { success: false, error: 'Backup contains an invalid saved game entry.' };
    }
    const val = validateSavedGame((sg as SavedGameRecord).gameState);
    if (!val.valid) {
      return { success: false, error: `Invalid saved game in backup: ${val.reason}` };
    }
  }

  await safeDb(
    async () => {
      await db.transaction(
        'rw',
        [
          db.profiles,
          db.savedGames,
          db.matchHistory,
          db.playerStats,
          db.achievements,
          db.dailyChallenges,
        ],
        async () => {
          if (data.profiles.length > 0) await db.profiles.bulkPut(data.profiles as LocalProfile[]);
          if (data.savedGames.length > 0)
            await db.savedGames.bulkPut(data.savedGames as SavedGameRecord[]);
          if (data.matchHistory.length > 0)
            await db.matchHistory.bulkPut(data.matchHistory as MatchHistoryRecord[]);
          if (data.playerStats.length > 0)
            await db.playerStats.bulkPut(data.playerStats as PlayerStatsRecord[]);
          if (data.achievements.length > 0)
            await db.achievements.bulkPut(data.achievements as AchievementProgressRecord[]);
          if (data.dailyChallenges.length > 0)
            await db.dailyChallenges.bulkPut(data.dailyChallenges as DailyChallengeRecord[]);
        }
      );
    },
    () => {
      for (const p of data.profiles as LocalProfile[]) memoryStore.profiles.set(p.id, p);
      for (const s of data.savedGames as SavedGameRecord[]) memoryStore.savedGames.set(s.saveId, s);
      for (const h of data.matchHistory as MatchHistoryRecord[])
        memoryStore.matchHistory.set(h.matchId, h);
    }
  );

  await ensureDefaultProfile();
  broadcastDbChange('import');
  return { success: true };
}
