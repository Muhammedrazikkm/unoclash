import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Grid, HelpCircle, Layers, X } from 'lucide-react';
import { clsx } from 'clsx';
import type { Card, CardColor } from '@/game-engine/types';
import type { AnimationSpeed, CardSizePreference, CardThemeId, HandSortMode } from '@/types/app';
import { ClashCard } from '@/components/cards/ClashCard';
import { soundEngine } from '@/audio/soundEngine';

interface PlayerHandProps {
  hand: Card[];
  playableCardIds: Set<string>;
  isMyTurn: boolean;
  cardTheme: CardThemeId;
  cardSizePref: CardSizePreference;
  animationSpeed: AnimationSpeed;
  playableHints: boolean;
  confirmCardPlay: boolean;
  doubleTapToPlay: boolean;
  dragAndDrop: boolean;
  keyboardShortcuts: boolean;
  multipleCardPlayEnabled: boolean;
  isPracticeMode: boolean;
  activeColor: CardColor;
  topDiscard: Card | null;
  sortMode: HandSortMode;
  onChangeSortMode: (mode: HandSortMode) => void;
  onPlayCard: (card: Card) => void;
  onPlayMultiple: (cardIds: string[]) => void;
}

const COLOR_ORDER: Record<string, number> = {
  red: 0,
  blue: 1,
  green: 2,
  yellow: 3,
  wild: 4,
};

const TYPE_ORDER: Record<string, number> = {
  number: 0,
  skip: 1,
  reverse: 2,
  draw_two: 3,
  wild: 4,
  wild_draw_four: 5,
};

export function sortHandCards(cards: readonly Card[], mode: HandSortMode): Card[] {
  if (mode === 'manual') return [...cards];
  const copy = [...cards];

  if (mode === 'color') {
    return copy.sort((a, b) => {
      const ca = COLOR_ORDER[a.color ?? 'wild'];
      const cb = COLOR_ORDER[b.color ?? 'wild'];
      if (ca !== cb) return ca - cb;
      const ta = TYPE_ORDER[a.type];
      const tb = TYPE_ORDER[b.type];
      if (ta !== tb) return ta - tb;
      return (a.value ?? 99) - (b.value ?? 99);
    });
  }

  if (mode === 'number') {
    return copy.sort((a, b) => {
      const va = a.type === 'number' ? (a.value ?? 0) : 10 + TYPE_ORDER[a.type];
      const vb = b.type === 'number' ? (b.value ?? 0) : 10 + TYPE_ORDER[b.type];
      if (va !== vb) return va - vb;
      return COLOR_ORDER[a.color ?? 'wild'] - COLOR_ORDER[b.color ?? 'wild'];
    });
  }

  // action
  return copy.sort((a, b) => {
    const ta = TYPE_ORDER[a.type];
    const tb = TYPE_ORDER[b.type];
    if (ta !== tb) return tb - ta; // Actions & Wilds first
    return COLOR_ORDER[a.color ?? 'wild'] - COLOR_ORDER[b.color ?? 'wild'];
  });
}

function explainInvalidCard(
  activeColor: CardColor,
  topDiscard: Card | null
): string {
  const topLabel = topDiscard
    ? `${topDiscard.color ?? ''} ${topDiscard.type === 'number' ? topDiscard.value : topDiscard.type}`.trim()
    : 'the discard card';
  return `Cannot play this card right now: it does not match active color (${activeColor}) or ${topLabel}.`;
}

export function PlayerHand({
  hand,
  playableCardIds,
  isMyTurn,
  cardTheme,
  cardSizePref,
  animationSpeed,
  playableHints,
  confirmCardPlay,
  doubleTapToPlay,
  dragAndDrop,
  keyboardShortcuts,
  multipleCardPlayEnabled,
  isPracticeMode,
  activeColor,
  topDiscard,
  sortMode,
  onChangeSortMode,
  onPlayCard,
  onPlayMultiple,
}: PlayerHandProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);
  const [shakingCardId, setShakingCardId] = useState<string | null>(null);
  const [practiceHintText, setPracticeHintText] = useState<string | null>(null);
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [confirmPendingCard, setConfirmPendingCard] = useState<Card | null>(null);
  const lastTapRef = useRef<{ id: string; at: number } | null>(null);

  const sortedHand = useMemo(() => sortHandCards(hand, sortMode), [hand, sortMode]);

  useEffect(() => {
    setSelectedIds((prev) => prev.filter((id) => hand.some((c) => c.id === id)));
    if (focusedIndex >= sortedHand.length) {
      setFocusedIndex(Math.max(0, sortedHand.length - 1));
    }
  }, [hand, sortedHand.length, focusedIndex]);

  const cardSize =
    cardSizePref === 'compact'
      ? 'sm'
      : cardSizePref === 'large'
        ? 'lg'
        : 'md';

  const triggerShake = (card: Card) => {
    soundEngine.play('invalid');
    setShakingCardId(card.id);
    if (isPracticeMode) {
      setPracticeHintText(explainInvalidCard(activeColor, topDiscard));
    }
    setTimeout(() => {
      setShakingCardId((curr) => (curr === card.id ? null : curr));
    }, 450);
  };

  const handleCardPress = (card: Card, index: number) => {
    setFocusedIndex(index);
    if (!isMyTurn) return;

    const isPlayable = playableCardIds.has(card.id);

    // Multi-card play mode when selecting identical numbers
    if (multipleCardPlayEnabled && selectedIds.length > 0) {
      const firstSelected = hand.find((c) => c.id === selectedIds[0]);
      if (
        firstSelected &&
        firstSelected.id !== card.id &&
        firstSelected.type === 'number' &&
        card.type === 'number' &&
        firstSelected.color === card.color &&
        firstSelected.value === card.value
      ) {
        if (selectedIds.includes(card.id)) {
          setSelectedIds(selectedIds.filter((id) => id !== card.id));
        } else {
          setSelectedIds([...selectedIds, card.id]);
        }
        return;
      }
    }

    if (!isPlayable) {
      triggerShake(card);
      return;
    }

    if (doubleTapToPlay) {
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (prevTap && prevTap.id === card.id && now - prevTap.at < 400) {
        lastTapRef.current = null;
        if (confirmCardPlay) setConfirmPendingCard(card);
        else onPlayCard(card);
      } else {
        lastTapRef.current = { id: card.id, at: now };
        setSelectedIds([card.id]);
      }
      return;
    }

    if (multipleCardPlayEnabled) {
      const matchingOthers = hand.filter(
        (c) =>
          c.id !== card.id &&
          c.type === 'number' &&
          card.type === 'number' &&
          c.color === card.color &&
          c.value === card.value
      );
      if (matchingOthers.length > 0 && !selectedIds.includes(card.id)) {
        setSelectedIds([card.id]);
        return;
      }
    }

    if (confirmCardPlay && !selectedIds.includes(card.id)) {
      setSelectedIds([card.id]);
      setConfirmPendingCard(card);
      return;
    }

    setPracticeHintText(null);
    setSelectedIds([]);
    onPlayCard(card);
  };

  // Keyboard navigation Left / Right / Enter
  useEffect(() => {
    if (!keyboardShortcuts || !isMyTurn || sortedHand.length === 0) return;

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedIndex((idx) => (idx + 1) % sortedHand.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedIndex((idx) => (idx - 1 + sortedHand.length) % sortedHand.length);
      } else if (e.key === 'Enter') {
        const card = sortedHand[focusedIndex];
        if (card) {
          e.preventDefault();
          if (playableCardIds.has(card.id)) {
            onPlayCard(card);
          } else {
            triggerShake(card);
          }
        }
      }
    };

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keyboardShortcuts, isMyTurn, sortedHand, focusedIndex, playableCardIds]);

  const playableCount = sortedHand.filter((c) => playableCardIds.has(c.id)).length;

  return (
    <section
      aria-label="Your hand"
      className="w-full flex flex-col gap-2 rounded-2xl border border-white/10 bg-slate-950/80 backdrop-blur-md p-2.5 sm:p-3"
    >
      {/* Hand toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-200">
            Your Hand ({hand.length})
          </span>
          {isMyTurn && (
            <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
              {playableCount > 0 ? `${playableCount} playable` : 'Draw a card'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {selectedIds.length >= 2 && multipleCardPlayEnabled && (
            <button
              type="button"
              onClick={() => {
                onPlayMultiple(selectedIds);
                setSelectedIds([]);
              }}
              className="min-h-[34px] inline-flex items-center gap-1 rounded-lg bg-yellow-400 px-3 py-1 font-bold text-slate-950 hover:bg-yellow-300"
            >
              <Layers className="h-3.5 w-3.5" />
              Play {selectedIds.length} Cards
            </button>
          )}

          {selectedIds.length === 1 && (doubleTapToPlay || multipleCardPlayEnabled) && (
            <button
              type="button"
              onClick={() => {
                const card = hand.find((c) => c.id === selectedIds[0]);
                if (card && playableCardIds.has(card.id)) {
                  setSelectedIds([]);
                  onPlayCard(card);
                }
              }}
              className="min-h-[34px] rounded-lg bg-yellow-400 px-3 py-1 font-bold text-slate-950 hover:bg-yellow-300"
            >
              Play Selected
            </button>
          )}

          <div className="flex items-center rounded-lg border border-white/10 bg-slate-900 p-0.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 mx-1.5" aria-hidden="true" />
            {(['color', 'number', 'action', 'manual'] as HandSortMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeSortMode(mode)}
                className={clsx(
                  'px-2 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors',
                  sortMode === mode
                    ? 'bg-yellow-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10'
                )}
              >
                {mode}
              </button>
            ))}
          </div>

          {hand.length >= 10 && (
            <button
              type="button"
              onClick={() => setExpandedOpen(true)}
              className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
            >
              <Grid className="h-3.5 w-3.5" />
              Expand All
            </button>
          )}
        </div>
      </div>

      {/* Practice Mode Guidance Banner */}
      {isPracticeMode && isMyTurn && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-400/25 bg-sky-950/50 px-3 py-1.5 text-xs text-sky-200">
          <HelpCircle className="h-4 w-4 text-sky-400 shrink-0" />
          <span>
            {practiceHintText ??
              (playableCount > 0
                ? 'Practice Hint: Highlighted cards match the active color, number, symbol, or are Wild.'
                : 'Practice Hint: No card matches right now — click Draw to draw one card.')}
          </span>
        </div>
      )}

      {/* Confirmation prompt if confirmCardPlay is enabled */}
      {confirmPendingCard && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-yellow-400/40 bg-yellow-400/10 px-3 py-2 text-xs text-yellow-100">
          <span>Play selected card?</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmPendingCard(null);
                setSelectedIds([]);
              }}
              className="rounded-lg border border-white/15 bg-slate-800 px-3 py-1 font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const c = confirmPendingCard;
                setConfirmPendingCard(null);
                setSelectedIds([]);
                onPlayCard(c);
              }}
              className="rounded-lg bg-yellow-400 px-3 py-1 font-bold text-slate-950"
            >
              Confirm Play
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Fanned Card Row */}
      <div
        data-testid="player-hand-cards"
        className="clash-scroll flex items-end gap-1.5 sm:gap-2 overflow-x-auto pt-4 pb-2 px-1"
      >
        {sortedHand.map((card, idx) => {
          const isPlayable = isMyTurn && playableCardIds.has(card.id);
          const isSelected = selectedIds.includes(card.id) || (keyboardShortcuts && isMyTurn && idx === focusedIndex);
          return (
            <div
              key={card.id}
              className={clsx(
                'shrink-0 transition-transform',
                sortedHand.length > 14 && idx > 0 ? '-ml-3 sm:-ml-2' : ''
              )}
            >
              <ClashCard
                card={card}
                themeId={cardTheme}
                size={cardSize}
                playable={isMyTurn && playableHints ? isPlayable : undefined}
                selected={isSelected}
                shaking={shakingCardId === card.id}
                animationSpeed={animationSpeed}
                onClick={() => handleCardPress(card, idx)}
                draggable={dragAndDrop && isPlayable}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', card.id);
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Expanded Large-Hand Viewer Modal */}
      {expandedOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All cards in your hand"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-4xl max-h-[85dvh] flex flex-col rounded-2xl border border-white/15 bg-slate-900 p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <h2 className="text-lg font-bold text-white">
                All Cards in Hand ({sortedHand.length})
              </h2>
              <button
                type="button"
                onClick={() => setExpandedOpen(false)}
                aria-label="Close expanded hand"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="clash-scroll mt-4 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-3 overflow-y-auto p-1">
              {sortedHand.map((card, idx) => {
                const isPlayable = isMyTurn && playableCardIds.has(card.id);
                return (
                  <div key={card.id} className="flex justify-center">
                    <ClashCard
                      card={card}
                      themeId={cardTheme}
                      size="sm"
                      playable={isMyTurn ? isPlayable : undefined}
                      shaking={shakingCardId === card.id}
                      onClick={() => {
                        handleCardPress(card, idx);
                        if (isPlayable) setExpandedOpen(false);
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
