import type { MatchHistoryRecord, PlayerStatsRecord } from '@/types/app';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  target: number;
  getProgress: (stats: PlayerStatsRecord, latestMatch?: MatchHistoryRecord, profileId?: string) => number;
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'first_victory',
    title: 'First Victory',
    description: 'Win your first match.',
    icon: '🏆',
    target: 1,
    getProgress: (s) => s.totalWins,
  },
  {
    id: 'first_uno',
    title: 'First UNO',
    description: 'Declare UNO at least once.',
    icon: '📢',
    target: 1,
    getProgress: (s) => s.unoDeclarations,
  },
  {
    id: 'first_challenge',
    title: 'First Challenge',
    description: 'Complete a Wild Draw Four challenge.',
    icon: '⚖️',
    target: 1,
    getProgress: (s) => s.successfulChallenges + s.failedChallenges,
  },
  {
    id: 'sharp_eye',
    title: 'Sharp Eye',
    description: 'Successfully catch an opponent who missed UNO.',
    icon: '👁️',
    target: 1,
    getProgress: (s) => s.missedUnoCaught,
  },
  {
    id: 'ten_wins',
    title: 'Ten Wins',
    description: 'Win 10 matches.',
    icon: '🥇',
    target: 10,
    getProgress: (s) => s.totalWins,
  },
  {
    id: 'fifty_wins',
    title: 'Fifty Wins',
    description: 'Win 50 matches.',
    icon: '🎖️',
    target: 50,
    getProgress: (s) => s.totalWins,
  },
  {
    id: 'hundred_wins',
    title: 'Hundred Wins',
    description: 'Win 100 matches.',
    icon: '👑',
    target: 100,
    getProgress: (s) => s.totalWins,
  },
  {
    id: 'winning_streak',
    title: 'Winning Streak',
    description: 'Win 3 consecutive matches.',
    icon: '🔥',
    target: 3,
    getProgress: (s) => s.bestWinStreak,
  },
  {
    id: 'unstoppable',
    title: 'Unstoppable',
    description: 'Win 5 consecutive matches.',
    icon: '⚡',
    target: 5,
    getProgress: (s) => s.bestWinStreak,
  },
  {
    id: 'ai_master',
    title: 'AI Master',
    description: 'Defeat a Hard AI opponent.',
    icon: '🧠',
    target: 1,
    getProgress: (s) => s.hardAIWins,
  },
  {
    id: 'eight_player_champion',
    title: 'Eight-Player Champion',
    description: 'Win an 8-player match.',
    icon: '🌟',
    target: 1,
    getProgress: (_s, match, profileId) => {
      if (!match || !profileId) return 0;
      const won = match.participants.some((p) => p.profileId === profileId && p.isWinner);
      return won && match.playerCount === 8 ? 1 : 0;
    },
  },
  {
    id: 'reverse_master',
    title: 'Reverse Master',
    description: 'Play 50 Reverse cards.',
    icon: '🔄',
    target: 50,
    getProgress: (s) => s.reverseCardsPlayed,
  },
  {
    id: 'wild_master',
    title: 'Wild Master',
    description: 'Play 50 Wild or Wild Draw Four cards.',
    icon: '🎨',
    target: 50,
    getProgress: (s) => s.wildCardsPlayed,
  },
  {
    id: 'action_master',
    title: 'Action Master',
    description: 'Play 100 action cards.',
    icon: '💥',
    target: 100,
    getProgress: (s) => s.actionCardsPlayed,
  },
  {
    id: 'comeback_king',
    title: 'Comeback King',
    description: 'Win a multi-round match after trailing in score.',
    icon: '🦅',
    target: 1,
    getProgress: (_s, match, profileId) => {
      if (!match || !profileId || match.roundResults.length < 2) return 0;
      const participant = match.participants.find((p) => p.profileId === profileId);
      if (!participant || !participant.isWinner) return 0;
      // Check if they trailed after any intermediate round
      for (let i = 0; i < match.roundResults.length - 1; i++) {
        const round = match.roundResults[i];
        const myRound = round.playerResults.find((r) => r.playerId === participant.playerId);
        const maxOther = Math.max(
          ...round.playerResults
            .filter((r) => r.playerId !== participant.playerId)
            .map((r) => r.newScore)
        );
        if (myRound && myRound.newScore < maxOther) return 1;
      }
      return 0;
    },
  },
  {
    id: 'marathon_player',
    title: 'Marathon Player',
    description: 'Complete a 16-round match.',
    icon: '🏃',
    target: 1,
    getProgress: (_s, match) => (match && match.roundResults.length >= 16 ? 1 : 0),
  },
  {
    id: 'perfect_declaration',
    title: 'Perfect Declaration',
    description: 'Win a round where you declared UNO without any UNO penalty.',
    icon: '✨',
    target: 1,
    getProgress: (_s, match, profileId) => {
      if (!match || !profileId) return 0;
      const participant = match.participants.find((p) => p.profileId === profileId);
      if (!participant) return 0;
      const wonRoundClean = match.roundResults.some((round) => {
        if (round.winnerId !== participant.playerId) return false;
        const res = round.playerResults.find((r) => r.playerId === participant.playerId);
        return res ? res.stats.unoDeclarations > 0 && res.stats.unoPenalties === 0 : false;
      });
      return wonRoundClean ? 1 : 0;
    },
  },
  {
    id: 'challenge_expert',
    title: 'Challenge Expert',
    description: 'Successfully challenge 10 Wild Draw Four cards.',
    icon: '🛡️',
    target: 10,
    getProgress: (s) => s.successfulChallenges,
  },
  {
    id: 'card_veteran',
    title: 'Card Veteran',
    description: 'Play 1,000 cards across matches.',
    icon: '🃏',
    target: 1000,
    getProgress: (s) => s.cardsPlayed,
  },
];
