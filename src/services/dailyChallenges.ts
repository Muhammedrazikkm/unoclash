import type { DailyChallengeRecord, MatchHistoryRecord } from '@/types/app';

export interface DailyChallengeTemplate {
  id: string;
  titleKey: string;
  description: string;
  target: number;
  rewardBadge: string;
  evaluateMatchDelta: (match: MatchHistoryRecord, profileId: string) => number;
}

const DAILY_CHALLENGE_POOL: readonly DailyChallengeTemplate[] = [
  {
    id: 'win_rounds_3',
    titleKey: 'challenges.win_rounds_3',
    description: 'Win 3 rounds in any non-practice mode.',
    target: 3,
    rewardBadge: '🏅 Round Striker',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      return p?.roundsWon ?? 0;
    },
  },
  {
    id: 'play_actions_5',
    titleKey: 'challenges.play_actions_5',
    description: 'Play 5 action or Wild cards.',
    target: 5,
    rewardBadge: '⚡ Action Tactician',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      return p?.stats.actionCardsPlayed ?? 0;
    },
  },
  {
    id: 'declare_uno_3',
    titleKey: 'challenges.declare_uno_3',
    description: 'Declare UNO 3 times.',
    target: 3,
    rewardBadge: '📢 Voice of Clash',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      return p?.stats.unoDeclarations ?? 0;
    },
  },
  {
    id: 'challenge_wd4',
    titleKey: 'challenges.challenge_wd4',
    description: 'Successfully challenge a Wild Draw Four.',
    target: 1,
    rewardBadge: '⚖️ Bluff Buster',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      return p?.stats.successfulChallenges ?? 0;
    },
  },
  {
    id: 'win_medium_ai',
    titleKey: 'challenges.win_medium_ai',
    description: 'Win a match against Medium or Hard AI.',
    target: 1,
    rewardBadge: '🎯 Bot Challenger',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      const hasMedOrHard = match.participants.some(
        (x) => x.isAI && (x.aiDifficulty === 'medium' || x.aiDifficulty === 'hard')
      );
      return p?.isWinner && hasMedOrHard ? 1 : 0;
    },
  },
  {
    id: 'win_hard_ai',
    titleKey: 'challenges.win_hard_ai',
    description: 'Win a match against Hard AI.',
    target: 1,
    rewardBadge: '🧠 Grand Tactician',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      const hasHard = match.participants.some((x) => x.isAI && x.aiDifficulty === 'hard');
      return p?.isWinner && hasHard ? 1 : 0;
    },
  },
  {
    id: 'complete_8_player',
    titleKey: 'challenges.complete_8_player',
    description: 'Complete an 8-player match.',
    target: 1,
    rewardBadge: '🌐 Full Table',
    evaluateMatchDelta: (match, profileId) => {
      const p = match.participants.find((x) => x.profileId === profileId);
      return p && match.playerCount === 8 ? 1 : 0;
    },
  },
];

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMsUntilNextLocalMidnight(now = new Date()): number {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateDailyChallengesForDate(
  profileId: string,
  dateKey = getLocalDateKey()
): DailyChallengeRecord[] {
  const seed = hashDateKey(dateKey);
  const indices: number[] = [];
  let cursor = seed;

  while (indices.length < 3) {
    const idx = cursor % DAILY_CHALLENGE_POOL.length;
    if (!indices.includes(idx)) {
      indices.push(idx);
    }
    cursor = Math.imul(cursor + 1013904223, 1664525) >>> 0;
  }

  return indices.map((idx) => {
    const tmpl = DAILY_CHALLENGE_POOL[idx];
    return {
      id: `${profileId}::${dateKey}::${tmpl.id}`,
      profileId,
      challengeDate: dateKey,
      challengeId: tmpl.id,
      titleKey: tmpl.titleKey,
      description: tmpl.description,
      progress: 0,
      target: tmpl.target,
      completed: false,
      rewardBadge: tmpl.rewardBadge,
    };
  });
}

export function getDailyChallengeTemplate(challengeId: string): DailyChallengeTemplate | undefined {
  return DAILY_CHALLENGE_POOL.find((t) => t.id === challengeId);
}
