import type {
  Card,
  HouseRules,
  PendingPenalty,
  RuleCompatibilityResult,
  RuleConflict,
} from '../types';

export const DEFAULT_CLASSIC_HOUSE_RULES: HouseRules = {
  enabled: false,
  drawTwoStacking: false,
  wildDrawFourStacking: false,
  mixedStackingPolicy: 'none',
  sevenZero: false,
  jumpIn: false,
  drawUntilPlayable: false,
  forcePlayDrawn: false,
  noBluffing: false,
  multipleCardPlay: false,
  startingHandSize: 7,
};

export function normalizeClassicHouseRules(rules: HouseRules): HouseRules {
  if (!rules.enabled) {
    return { ...DEFAULT_CLASSIC_HOUSE_RULES };
  }
  return { ...rules };
}

export function validateHouseRulesCompatibility(
  rules: HouseRules,
  playerCount: number
): RuleCompatibilityResult {
  if (!rules.enabled) {
    return { valid: true, conflicts: [], warnings: [] };
  }

  const conflicts: RuleConflict[] = [];
  const warnings: RuleConflict[] = [];

  if (rules.wildDrawFourStacking && !rules.noBluffing) {
    conflicts.push({
      id: 'wd4_stack_requires_no_bluffing',
      message:
        'Wild Draw Four stacking requires "No Bluffing" to be enabled because stacked challenge chains are not supported simultaneously.',
      affectedRules: ['wildDrawFourStacking', 'noBluffing'],
      suggestion: 'Enable "No Bluffing" or disable Wild Draw Four stacking.',
    });
  }

  if (rules.mixedStackingPolicy !== 'none' && !rules.drawTwoStacking && !rules.wildDrawFourStacking) {
    conflicts.push({
      id: 'mixed_stack_without_stacking',
      message:
        'Mixed stacking policy requires Draw Two stacking and/or Wild Draw Four stacking to be enabled.',
      affectedRules: ['mixedStackingPolicy', 'drawTwoStacking', 'wildDrawFourStacking'],
      suggestion: 'Enable Draw Two or Wild Draw Four stacking, or set mixed policy to None.',
    });
  }

  if (
    (rules.mixedStackingPolicy === 'increasing' || rules.mixedStackingPolicy === 'any_draw') &&
    (!rules.drawTwoStacking || !rules.wildDrawFourStacking)
  ) {
    conflicts.push({
      id: 'mixed_cross_requires_both',
      message:
        'Increasing and Any-Draw stacking policies require both Draw Two stacking and Wild Draw Four stacking.',
      affectedRules: ['mixedStackingPolicy', 'drawTwoStacking', 'wildDrawFourStacking'],
      suggestion: 'Enable both stacking rules or choose "Same card type only".',
    });
  }

  if (playerCount * rules.startingHandSize > 100) {
    conflicts.push({
      id: 'insufficient_deck_capacity',
      message: `Starting hand size (${rules.startingHandSize}) with ${playerCount} players leaves too few draw cards.`,
      affectedRules: ['startingHandSize'],
      suggestion: 'Lower starting hand size or player count.',
    });
  }

  if (rules.jumpIn && rules.multipleCardPlay) {
    warnings.push({
      id: 'jump_in_single_card_only',
      message:
        'Jump-In plays a single matching card out of turn; multi-card combos apply only on regular turns.',
      affectedRules: ['jumpIn', 'multipleCardPlay'],
      suggestion: 'Both rules can remain enabled with this behavior.',
    });
  }

  return {
    valid: conflicts.length === 0,
    conflicts,
    warnings,
  };
}

export function canStackCard(
  card: Card,
  pendingPenalty: PendingPenalty,
  rules: HouseRules
): boolean {
  if (!rules.enabled) return false;

  const isDrawTwo = card.type === 'draw_two';
  const isWd4 = card.type === 'wild_draw_four';
  if (!isDrawTwo && !isWd4) return false;

  if (isDrawTwo && !rules.drawTwoStacking) return false;
  if (isWd4 && !rules.wildDrawFourStacking) return false;

  const policy = rules.mixedStackingPolicy;

  if (policy === 'none' || policy === 'same_type') {
    return card.type === pendingPenalty.cardType;
  }

  if (policy === 'increasing') {
    if (pendingPenalty.cardType === 'draw_two') {
      return isDrawTwo || isWd4;
    }
    return isWd4; // +2 cannot follow +4 in increasing mode
  }

  if (policy === 'any_draw') {
    return isDrawTwo || isWd4;
  }

  return false;
}
