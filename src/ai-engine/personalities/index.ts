import type { AIPersonality } from '@/game-engine/types';

export interface PersonalityWeights {
  aggressionWeight: number; // preference for +2, +4, Skip, Reverse
  defenseWeight: number; // preference for holding wilds, keeping options open
  pointDumpWeight: number; // preference for shedding high-point cards
  bluffTendency: number; // 0..1 tendency to bluff Wild Draw Four
  challengeTendency: number; // 0..1 tendency to challenge Wild Draw Four
  catchUnoProbability: number; // 0..1 likelihood of catching opponent missed UNO
  forgetUnoProbability: number; // 0..1 chance of forgetting to pre-declare UNO (easy AI)
  noiseFactor: number; // randomness in score evaluation
}

export const AI_BOT_NAMES = [
  'Nova',
  'Blaze',
  'Shadow',
  'Luna',
  'Ace',
  'Pixel',
  'Storm',
  'Echo',
  'Bolt',
  'Titan',
  'Frost',
  'Raven',
] as const;

export const PERSONALITY_WEIGHTS: Record<AIPersonality, PersonalityWeights> = {
  balanced: {
    aggressionWeight: 1.0,
    defenseWeight: 1.0,
    pointDumpWeight: 1.0,
    bluffTendency: 0.2,
    challengeTendency: 0.45,
    catchUnoProbability: 0.85,
    forgetUnoProbability: 0.08,
    noiseFactor: 0.08,
  },
  aggressive: {
    aggressionWeight: 1.65,
    defenseWeight: 0.7,
    pointDumpWeight: 1.15,
    bluffTendency: 0.45,
    challengeTendency: 0.65,
    catchUnoProbability: 0.95,
    forgetUnoProbability: 0.05,
    noiseFactor: 0.1,
  },
  defensive: {
    aggressionWeight: 0.8,
    defenseWeight: 1.55,
    pointDumpWeight: 0.9,
    bluffTendency: 0.08,
    challengeTendency: 0.3,
    catchUnoProbability: 0.9,
    forgetUnoProbability: 0.05,
    noiseFactor: 0.05,
  },
  strategic: {
    aggressionWeight: 1.25,
    defenseWeight: 1.3,
    pointDumpWeight: 1.35,
    bluffTendency: 0.25,
    challengeTendency: 0.55,
    catchUnoProbability: 0.96,
    forgetUnoProbability: 0.02,
    noiseFactor: 0.02,
  },
  unpredictable: {
    aggressionWeight: 1.2,
    defenseWeight: 0.9,
    pointDumpWeight: 1.0,
    bluffTendency: 0.5,
    challengeTendency: 0.55,
    catchUnoProbability: 0.8,
    forgetUnoProbability: 0.12,
    noiseFactor: 0.35,
  },
};

export function assignUniqueBotNames(count: number, exclude: string[] = []): string[] {
  const used = new Set(exclude.map((n) => n.toLowerCase()));
  const chosen: string[] = [];
  for (const name of AI_BOT_NAMES) {
    if (chosen.length >= count) break;
    if (!used.has(name.toLowerCase())) {
      chosen.push(name);
      used.add(name.toLowerCase());
    }
  }
  let suffix = 1;
  while (chosen.length < count) {
    const candidate = `Bot ${suffix++}`;
    if (!used.has(candidate.toLowerCase())) {
      chosen.push(candidate);
      used.add(candidate.toLowerCase());
    }
  }
  return chosen;
}
