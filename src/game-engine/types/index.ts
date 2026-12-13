export type CardColor = 'red' | 'blue' | 'green' | 'yellow';

export type CardType =
  | 'number'
  | 'skip'
  | 'reverse'
  | 'draw_two'
  | 'wild'
  | 'wild_draw_four';

export interface Card {
  id: string;
  type: CardType;
  color: CardColor | null;
  value: number | null;
  points: number;
}

export type PlayDirection = 1 | -1; // 1 = clockwise, -1 = counterclockwise

export type GameMode =
  | 'single'
  | 'local'
  | 'mixed'
  | 'quick'
  | 'practice'
  | 'tutorial'
  | 'online';

export type MatchFormat =
  | 'single_round'
  | 'fixed_rounds'
  | 'official_500'
  | 'custom_target';

export type ScoringMethod = 'winner_awarded' | 'alternative_lowest';

export type AIDifficulty = 'easy' | 'medium' | 'hard';

export type AIPersonality =
  | 'balanced'
  | 'aggressive'
  | 'defensive'
  | 'strategic'
  | 'unpredictable';

export type AISpeed = 'fast' | 'normal' | 'relaxed';

export type MixedStackingPolicy = 'none' | 'same_type' | 'increasing' | 'any_draw';

export type StartingHandSize = 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type TurnTimerOption = null | 15 | 30 | 45 | 60 | 90;

export type MatchDurationOption = null | 5 | 10 | 15 | 30;

export type GamePhase =
  | 'HOME'
  | 'GAME_SETUP'
  | 'MATCH_INITIALIZING'
  | 'ROUND_INITIALIZING'
  | 'DEALING'
  | 'PLAYER_HANDOVER'
  | 'WAITING_FOR_TURN'
  | 'AI_THINKING'
  | 'WAITING_FOR_DRAWN_CARD_DECISION'
  | 'WAITING_FOR_COLOR_SELECTION'
  | 'WAITING_FOR_SWAP_SELECTION'
  | 'WAITING_FOR_CHALLENGE'
  | 'WAITING_FOR_STACK_RESPONSE'
  | 'UNO_REACTION_WINDOW'
  | 'JUMP_IN_REACTION_WINDOW'
  | 'RESOLVING_ACTION'
  | 'PAUSED'
  | 'ROUND_ENDING'
  | 'ROUND_RESULTS'
  | 'WAITING_FOR_NEXT_ROUND'
  | 'MATCH_ENDING'
  | 'MATCH_RESULTS'
  | 'CANCELLED';

export interface HouseRules {
  enabled: boolean; // false = strict Classic mode
  drawTwoStacking: boolean;
  wildDrawFourStacking: boolean;
  mixedStackingPolicy: MixedStackingPolicy;
  sevenZero: boolean;
  jumpIn: boolean;
  drawUntilPlayable: boolean;
  forcePlayDrawn: boolean;
  noBluffing: boolean;
  multipleCardPlay: boolean;
  startingHandSize: StartingHandSize;
}

export interface PlayerConfig {
  id: string;
  profileId?: string | null;
  name: string;
  avatarId: string;
  customAvatarUrl?: string | null;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
  aiPersonality?: AIPersonality;
  isGuest?: boolean;
}

export interface MatchSettings {
  mode: GameMode;
  format: MatchFormat;
  scoringMethod: ScoringMethod;
  totalRounds: number; // 1 for single_round, 2..16 for fixed_rounds
  targetScore: number; // 500 for official_500, 100..2000 for custom_target
  turnTimerSeconds: TurnTimerOption;
  matchDurationMinutes?: MatchDurationOption;
  aiSpeed: AISpeed;
  unoReactionWindowMs: number;
  houseRules: HouseRules;
  enableTiebreakerRound: boolean;
  isTutorial?: boolean;
  practiceShowHints?: boolean;
  practiceTrackStats?: boolean;
}

export interface MatchConfig {
  matchId?: string;
  players: PlayerConfig[];
  settings: MatchSettings;
  seed?: number;
}

export interface PlayerStatsSnapshot {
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
}

export interface PlayerState {
  id: string;
  profileId: string | null;
  name: string;
  avatarId: string;
  customAvatarUrl: string | null;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  aiPersonality: AIPersonality;
  isGuest: boolean;
  seatIndex: number;
  score: number;
  roundsWon: number;
  unoDeclared: boolean;
  unoVulnerable: boolean; // true when hand size === 1 and !unoDeclared
  unoPreDeclared: boolean; // declared right before playing 2nd-to-last card
  roundStats: PlayerStatsSnapshot;
  matchStats: PlayerStatsSnapshot;
}

export interface PendingPenalty {
  targetPlayerId: string;
  sourcePlayerId: string;
  count: number;
  cardType: 'draw_two' | 'wild_draw_four';
  stackDepth: number;
}

export interface PendingChallenge {
  offenderId: string;
  victimId: string;
  cardId: string;
  previousActiveColor: CardColor;
  selectedColor: CardColor;
  wasIllegalBluff: boolean;
  offenderHandSnapshot: Card[]; // shown privately ONLY to challenger after committing challenge
}

export interface PendingColorSelection {
  playerId: string;
  cardId: string;
  reason: 'wild' | 'wild_draw_four' | 'opening_wild';
  advanceAfterSelection: boolean;
  pendingStepsAfter: number;
  nextIsPenalty: boolean;
}

export interface PendingSwapSelection {
  playerId: string;
  reason: 'seven_card';
}

export interface UnoReactionState {
  targetPlayerId: string; // player with 1 card who hasn't declared UNO
  openedAt: number;
  eligibleCatcherIds: string[];
}

export interface JumpInWindowState {
  topCard: Card;
  openedAt: number;
  eligiblePlayerIds: string[];
}

export interface TimerState {
  enabled: boolean;
  durationSeconds: number;
  remainingMs: number;
  lastTickAt: number | null;
  paused: boolean;
}

export interface RoundPlayerResult {
  playerId: string;
  name: string;
  avatarId: string;
  remainingCards: Card[];
  remainingPoints: number;
  awardedPoints: number;
  previousScore: number;
  newScore: number;
  roundsWon: number;
  stats: PlayerStatsSnapshot;
}

export interface RoundSummary {
  roundNumber: number;
  winnerId: string | null; // null if stalemate
  isStalemate: boolean;
  isTiebreaker?: boolean;
  durationMs: number;
  playerResults: RoundPlayerResult[];
}

export interface GameLogEntry {
  id: string;
  timestamp: number;
  roundNumber: number;
  type:
    | 'system'
    | 'play'
    | 'draw'
    | 'skip'
    | 'reverse'
    | 'color'
    | 'uno'
    | 'uno_catch'
    | 'challenge'
    | 'penalty'
    | 'swap'
    | 'rotate'
    | 'jump_in'
    | 'round_end'
    | 'match_end';
  actorId?: string;
  targetId?: string;
  messageKey: string;
  params?: Record<string, string | number>;
  fallbackText: string;
}

export interface DealerSelectionDraw {
  playerId: string;
  card: Card;
  rank: number;
}

export interface GameState {
  schemaVersion: number;
  matchId: string;
  stateVersion: number;
  phase: GamePhase;
  phaseBeforePause: GamePhase | null;
  settings: MatchSettings;
  players: PlayerState[];
  hands: Record<string, Card[]>;
  drawPile: Card[];
  discardPile: Card[];
  activeColor: CardColor;
  direction: PlayDirection;
  dealerIndex: number;
  currentPlayerIndex: number;
  roundNumber: number;
  roundStartedAt: number;
  matchStartedAt: number;
  roundStartScores: Record<string, number>;
  roundStartRoundsWon: Record<string, number>;
  dealerDraws: DealerSelectionDraw[];
  pendingPenalty: PendingPenalty | null;
  pendingChallenge: PendingChallenge | null;
  pendingColorSelection: PendingColorSelection | null;
  pendingSwapSelection: PendingSwapSelection | null;
  unoReaction: UnoReactionState | null;
  jumpInWindow: JumpInWindowState | null;
  newlyDrawnCardId: string | null;
  consecutivePassesWithoutProgress: number;
  handoverTargetPlayerId: string | null;
  lastChallengeOutcome: {
    challengerId: string;
    offenderId: string;
    success: boolean;
    penaltyPlayerId: string;
    cardsDrawn: number;
    revealedHand: Card[];
  } | null;
  lastActionNotice: {
    id: string;
    kind:
      | 'skip'
      | 'reverse'
      | 'draw_two'
      | 'wild_draw_four'
      | 'wild'
      | 'uno'
      | 'uno_penalty'
      | 'challenge_success'
      | 'challenge_fail'
      | 'swap'
      | 'rotate'
      | 'jump_in'
      | 'reshuffle';
    actorId?: string;
    targetId?: string;
    color?: CardColor;
    count?: number;
  } | null;
  timer: TimerState;
  matchRemainingMs: number | null;
  roundHistory: RoundSummary[];
  winnerIds: string[];
  isTiebreakerRound: boolean;
  stalemateCount: number;
  logs: GameLogEntry[];
  seed?: number;
}

export type GameAction =
  | { type: 'PLAY_CARD'; playerId: string; cardId: string; declaredColor?: CardColor }
  | { type: 'PLAY_MULTIPLE_CARDS'; playerId: string; cardIds: string[] }
  | { type: 'DRAW_CARD'; playerId: string }
  | { type: 'KEEP_DRAWN_CARD'; playerId: string }
  | { type: 'PASS_TURN'; playerId: string }
  | { type: 'SELECT_WILD_COLOR'; playerId: string; color: CardColor }
  | { type: 'SELECT_SWAP_TARGET'; playerId: string; targetPlayerId: string }
  | { type: 'RESPOND_CHALLENGE'; playerId: string; decision: 'accept' | 'challenge' }
  | { type: 'ACCEPT_STACK_PENALTY'; playerId: string }
  | { type: 'DECLARE_UNO'; playerId: string }
  | { type: 'CATCH_UNO'; catcherId: string; targetId: string }
  | { type: 'CLOSE_UNO_WINDOW' }
  | { type: 'JUMP_IN'; playerId: string; cardId: string }
  | { type: 'CLOSE_JUMP_IN_WINDOW' }
  | { type: 'COMPLETE_HANDOVER'; playerId: string }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'START_NEXT_ROUND' }
  | { type: 'START_TIEBREAKER' }
  | { type: 'END_MATCH_STALEMATE' }
  | { type: 'RESTART_ROUND' }
  | { type: 'RESTART_MATCH' }
  | { type: 'TURN_TIMEOUT' }
  | { type: 'MATCH_TIMEOUT' };

export interface ActionValidationResult {
  valid: boolean;
  reasonCode?: string;
  reason?: string;
}

export interface RuleConflict {
  id: string;
  message: string;
  affectedRules: string[];
  suggestion: string;
}

export interface RuleCompatibilityResult {
  valid: boolean;
  conflicts: RuleConflict[];
  warnings: RuleConflict[];
}

export interface AIObservation {
  aiPlayerId: string;
  phase: GamePhase;
  myHand: Card[];
  playableCardIds: string[];
  topDiscard: Card | null;
  discardHistory: Card[];
  drawPileCount: number;
  activeColor: CardColor;
  direction: PlayDirection;
  currentPlayerId: string;
  players: Array<{
    id: string;
    name: string;
    seatIndex: number;
    cardCount: number;
    score: number;
    unoDeclared: boolean;
    unoVulnerable: boolean;
  }>;
  pendingPenalty: PendingPenalty | null;
  pendingChallenge: {
    offenderId: string;
    victimId: string;
    previousActiveColor: CardColor;
    selectedColor: CardColor;
  } | null;
  unoReaction: UnoReactionState | null;
  newlyDrawnCardId: string | null;
  settings: MatchSettings;
}

export interface PlayerView {
  matchId: string;
  stateVersion: number;
  viewerId: string | null;
  phase: GamePhase;
  settings: MatchSettings;
  activeColor: CardColor;
  direction: PlayDirection;
  topDiscard: Card | null;
  drawPileCount: number;
  dealerIndex: number;
  currentPlayerIndex: number;
  currentPlayerId: string;
  viewerHand: Card[];
  playableCardIds: string[];
  newlyDrawnCardId: string | null;
  opponentCardCounts: Record<string, number>;
  players: PlayerState[];
  pendingPenalty: PendingPenalty | null;
  pendingChallenge: Omit<PendingChallenge, 'offenderHandSnapshot'> | null;
  pendingColorSelection: PendingColorSelection | null;
  pendingSwapSelection: PendingSwapSelection | null;
  unoReaction: UnoReactionState | null;
  jumpInWindow: JumpInWindowState | null;
  handoverTargetPlayerId: string | null;
  lastChallengeOutcome: GameState['lastChallengeOutcome'];
  lastActionNotice: GameState['lastActionNotice'];
  timer: TimerState;
  matchRemainingMs: number | null;
  roundNumber: number;
  roundHistory: RoundSummary[];
  winnerIds: string[];
  stalemateCount: number;
  isTiebreakerRound: boolean;
  logs: GameLogEntry[];
}

export type RngFn = (maxExclusive: number) => number;
export type NowFn = () => number;
