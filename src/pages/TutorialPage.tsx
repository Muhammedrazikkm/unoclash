import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import { ClashCard } from '@/components/cards/ClashCard';
import { CardBack } from '@/components/cards/CardBack';
import type { Card, CardColor } from '@/game-engine/types';
import { useSettingsStore } from '@/stores/useSettingsStore';

interface TutorialLesson {
  stage: number;
  title: string;
  goal: string;
  explanation: string;
  topCard: Card;
  activeColor: CardColor;
  hand: Card[];
  expectedAction:
    | { kind: 'play'; cardId: string; hint: string }
    | { kind: 'draw'; hint: string }
    | { kind: 'pass'; hint: string }
    | { kind: 'select_color'; hint: string }
    | { kind: 'challenge'; decision: 'accept' | 'challenge'; hint: string }
    | { kind: 'uno'; hint: string }
    | { kind: 'catch_uno'; hint: string }
    | { kind: 'info'; hint: string };
}

const TUTORIAL_STORAGE_KEY = 'uno-clash-tutorial-progress-v1';

const LESSONS: TutorialLesson[] = [
  {
    stage: 1,
    title: '1. Understand the Game Table',
    goal: 'Inspect the central Draw Pile, Discard Pile, Active Color, and your Hand.',
    explanation:
      'In UNO Clash, the Discard Pile shows the card to beat. The Active Color pill shows which color is currently active, and the Draw Pile holds face-down cards.',
    topCard: { id: 'tut-1-top', type: 'number', color: 'red', value: 5, points: 5 },
    activeColor: 'red',
    hand: [
      { id: 'tut-1-a', type: 'number', color: 'red', value: 2, points: 2 },
      { id: 'tut-1-b', type: 'number', color: 'blue', value: 8, points: 8 },
    ],
    expectedAction: { kind: 'info', hint: 'Click Complete Stage to continue to your first move.' },
  },
  {
    stage: 2,
    title: '2. Match a Card by Color',
    goal: 'Play the Red card from your hand onto the Red 5.',
    explanation: 'You can play any card that shares the current active color (Red).',
    topCard: { id: 'tut-2-top', type: 'number', color: 'red', value: 5, points: 5 },
    activeColor: 'red',
    hand: [
      { id: 'tut-2-wrong', type: 'number', color: 'blue', value: 9, points: 9 },
      { id: 'tut-2-right', type: 'number', color: 'red', value: 3, points: 3 },
    ],
    expectedAction: {
      kind: 'play',
      cardId: 'tut-2-right',
      hint: 'Tap Red 3 because it matches the active Red color.',
    },
  },
  {
    stage: 3,
    title: '3. Match a Card by Number',
    goal: 'Play a card that matches the number 7.',
    explanation: 'Even when colors differ, you may match the top card by its exact number.',
    topCard: { id: 'tut-3-top', type: 'number', color: 'blue', value: 7, points: 7 },
    activeColor: 'blue',
    hand: [
      { id: 'tut-3-wrong', type: 'number', color: 'yellow', value: 4, points: 4 },
      { id: 'tut-3-right', type: 'number', color: 'green', value: 7, points: 7 },
    ],
    expectedAction: {
      kind: 'play',
      cardId: 'tut-3-right',
      hint: 'Tap Green 7 to match the number 7 and switch the active color to Green.',
    },
  },
  {
    stage: 4,
    title: '4. Match an Action Symbol',
    goal: 'Match the top Skip card with a Skip card of another color.',
    explanation:
      'Action cards match other action cards with the same symbol (Skip on Skip, Reverse on Reverse, Draw Two on Draw Two).',
    topCard: { id: 'tut-4-top', type: 'skip', color: 'yellow', value: null, points: 20 },
    activeColor: 'yellow',
    hand: [
      { id: 'tut-4-wrong', type: 'reverse', color: 'blue', value: null, points: 20 },
      { id: 'tut-4-right', type: 'skip', color: 'red', value: null, points: 20 },
    ],
    expectedAction: {
      kind: 'play',
      cardId: 'tut-4-right',
      hint: 'Blue Reverse cannot play on Yellow Skip. Play Red Skip instead!',
    },
  },
  {
    stage: 5,
    title: '5. Draw a Card',
    goal: 'Draw from the Draw Pile when you have no matching card.',
    explanation: 'When no card in your hand matches, click Draw to take one card from the Draw Pile.',
    topCard: { id: 'tut-5-top', type: 'number', color: 'green', value: 9, points: 9 },
    activeColor: 'green',
    hand: [
      { id: 'tut-5-a', type: 'number', color: 'red', value: 2, points: 2 },
      { id: 'tut-5-b', type: 'number', color: 'blue', value: 4, points: 4 },
    ],
    expectedAction: { kind: 'draw', hint: 'Click the Draw button or Draw Pile.' },
  },
  {
    stage: 6,
    title: '6. Play a Newly Drawn Card',
    goal: 'Play the newly drawn Green 6 immediately.',
    explanation:
      'If the single card you just drew is playable, you may play it immediately—but you cannot play older cards from your hand.',
    topCard: { id: 'tut-6-top', type: 'number', color: 'green', value: 9, points: 9 },
    activeColor: 'green',
    hand: [
      { id: 'tut-6-old', type: 'number', color: 'red', value: 1, points: 1 },
      { id: 'tut-6-drawn', type: 'number', color: 'green', value: 6, points: 6 },
    ],
    expectedAction: {
      kind: 'play',
      cardId: 'tut-6-drawn',
      hint: 'Tap the newly drawn Green 6 card.',
    },
  },
  {
    stage: 7,
    title: '7. Keep a Drawn Card and Pass',
    goal: 'Choose to keep your drawn playable card and pass your turn.',
    explanation:
      'In Classic rules, even if your drawn card is playable, you are allowed to keep it and click Pass / Keep.',
    topCard: { id: 'tut-7-top', type: 'number', color: 'blue', value: 5, points: 5 },
    activeColor: 'blue',
    hand: [{ id: 'tut-7-drawn', type: 'wild', color: null, value: null, points: 50 }],
    expectedAction: {
      kind: 'pass',
      hint: 'Click Pass / Keep to save the Wild card for later.',
    },
  },
  {
    stage: 8,
    title: '8. Play Skip',
    goal: 'Play Skip to make the next player lose their turn.',
    explanation:
      'Skip forces the next player in turn order to miss their turn. In 2-player games, you immediately go again!',
    topCard: { id: 'tut-8-top', type: 'number', color: 'red', value: 4, points: 4 },
    activeColor: 'red',
    hand: [
      { id: 'tut-8-skip', type: 'skip', color: 'red', value: null, points: 20 },
      { id: 'tut-8-num', type: 'number', color: 'blue', value: 1, points: 1 },
    ],
    expectedAction: { kind: 'play', cardId: 'tut-8-skip', hint: 'Play Red Skip.' },
  },
  {
    stage: 9,
    title: '9. Play Reverse',
    goal: 'Play Reverse to flip the turn direction.',
    explanation:
      'Reverse changes clockwise to counterclockwise (and vice versa). In 2-player games, Reverse acts like Skip!',
    topCard: { id: 'tut-9-top', type: 'number', color: 'blue', value: 6, points: 6 },
    activeColor: 'blue',
    hand: [{ id: 'tut-9-rev', type: 'reverse', color: 'blue', value: null, points: 20 }],
    expectedAction: { kind: 'play', cardId: 'tut-9-rev', hint: 'Play Blue Reverse.' },
  },
  {
    stage: 10,
    title: '10. Play Draw Two',
    goal: 'Play Draw Two to force the next player to draw 2 and skip their turn.',
    explanation:
      'In Classic mode, the affected player cannot stack another +2; they must draw 2 cards and lose their turn.',
    topCard: { id: 'tut-10-top', type: 'number', color: 'green', value: 2, points: 2 },
    activeColor: 'green',
    hand: [{ id: 'tut-10-d2', type: 'draw_two', color: 'green', value: null, points: 20 }],
    expectedAction: { kind: 'play', cardId: 'tut-10-d2', hint: 'Play Green Draw Two.' },
  },
  {
    stage: 11,
    title: '11. Play Wild',
    goal: 'Play a normal Wild card at any time on your turn.',
    explanation:
      'A normal Wild card can be played even if you hold other matching cards in your hand.',
    topCard: { id: 'tut-11-top', type: 'number', color: 'yellow', value: 8, points: 8 },
    activeColor: 'yellow',
    hand: [
      { id: 'tut-11-wild', type: 'wild', color: null, value: null, points: 50 },
      { id: 'tut-11-y', type: 'number', color: 'yellow', value: 1, points: 1 },
    ],
    expectedAction: { kind: 'play', cardId: 'tut-11-wild', hint: 'Play the Wild card.' },
  },
  {
    stage: 12,
    title: '12. Select a Color',
    goal: 'Pick Blue as the next active color after playing Wild.',
    explanation: 'After playing any Wild card, you must declare the new active color.',
    topCard: { id: 'tut-12-top', type: 'wild', color: null, value: null, points: 50 },
    activeColor: 'yellow',
    hand: [{ id: 'tut-12-b', type: 'number', color: 'blue', value: 5, points: 5 }],
    expectedAction: { kind: 'select_color', hint: 'Click Blue in the color chooser.' },
  },
  {
    stage: 13,
    title: '13. Wild Draw Four Legality',
    goal: 'Play Wild Draw Four legally when you hold no card matching the active color.',
    explanation:
      'Wild Draw Four is legally playable ONLY when you have no card matching the current active color (Red). Matching numbers in other colors are still legal!',
    topCard: { id: 'tut-13-top', type: 'number', color: 'red', value: 5, points: 5 },
    activeColor: 'red',
    hand: [
      { id: 'tut-13-b', type: 'number', color: 'blue', value: 5, points: 5 },
      { id: 'tut-13-wd4', type: 'wild_draw_four', color: null, value: null, points: 50 },
    ],
    expectedAction: {
      kind: 'play',
      cardId: 'tut-13-wd4',
      hint: 'You have no Red cards, so Wild Draw Four is legal! Play it.',
    },
  },
  {
    stage: 14,
    title: '14. Accept a Wild Draw Four Penalty',
    goal: 'Accept +4 when the opponent appears to have played legally.',
    explanation:
      'If you suspect the opponent genuinely had no matching color, accepting +4 draws 4 cards instead of risking 6 on a failed challenge.',
    topCard: { id: 'tut-14-top', type: 'wild_draw_four', color: null, value: null, points: 50 },
    activeColor: 'green',
    hand: [{ id: 'tut-14-a', type: 'number', color: 'red', value: 3, points: 3 }],
    expectedAction: { kind: 'challenge', decision: 'accept', hint: 'Click Accept +4.' },
  },
  {
    stage: 15,
    title: '15. Successfully Challenge a Bluff',
    goal: 'Challenge an illegal Wild Draw Four bluff!',
    explanation:
      'If the offender held a card matching the previous active color, your challenge succeeds: THEY draw 4 cards and you take your turn!',
    topCard: { id: 'tut-15-top', type: 'wild_draw_four', color: null, value: null, points: 50 },
    activeColor: 'blue',
    hand: [{ id: 'tut-15-a', type: 'number', color: 'yellow', value: 7, points: 7 }],
    expectedAction: { kind: 'challenge', decision: 'challenge', hint: 'Click Challenge Bluff!' },
  },
  {
    stage: 16,
    title: '16. Understand a Failed Challenge',
    goal: 'Learn the 6-card penalty for an unsuccessful challenge.',
    explanation:
      'If the offender truly had no card matching the previous color, your challenge fails: you draw 6 cards (instead of 4) and lose your turn.',
    topCard: { id: 'tut-16-top', type: 'wild_draw_four', color: null, value: null, points: 50 },
    activeColor: 'red',
    hand: [{ id: 'tut-16-a', type: 'number', color: 'green', value: 1, points: 1 }],
    expectedAction: { kind: 'info', hint: 'Click Complete Stage once you understand the 6-card risk.' },
  },
  {
    stage: 17,
    title: '17. Declare UNO',
    goal: 'Press the UNO! button right before or after dropping to 1 card.',
    explanation:
      'When playing down to 1 card, declare UNO! before an opponent catches you to avoid a 2-card penalty.',
    topCard: { id: 'tut-17-top', type: 'number', color: 'red', value: 4, points: 4 },
    activeColor: 'red',
    hand: [
      { id: 'tut-17-a', type: 'number', color: 'red', value: 9, points: 9 },
      { id: 'tut-17-b', type: 'number', color: 'blue', value: 1, points: 1 },
    ],
    expectedAction: { kind: 'uno', hint: 'Click the UNO! button.' },
  },
  {
    stage: 18,
    title: '18. Catch Missed UNO',
    goal: 'Catch Nova who reached 1 card without declaring UNO!',
    explanation:
      'If an opponent drops to 1 card and forgets to shout UNO before the next turn commits, click Catch UNO to give them +2 penalty cards.',
    topCard: { id: 'tut-18-top', type: 'number', color: 'yellow', value: 2, points: 2 },
    activeColor: 'yellow',
    hand: [{ id: 'tut-18-a', type: 'number', color: 'yellow', value: 8, points: 8 }],
    expectedAction: { kind: 'catch_uno', hint: 'Click Catch Nova!' },
  },
  {
    stage: 19,
    title: '19. Finish a Round',
    goal: 'Play your final card to clear your hand and win the round!',
    explanation:
      'You can win a round with any legal final card (Number, Action, or Wild). Final Draw Two or Wild Draw Four penalties apply before scoring.',
    topCard: { id: 'tut-19-top', type: 'number', color: 'blue', value: 3, points: 3 },
    activeColor: 'blue',
    hand: [{ id: 'tut-19-last', type: 'number', color: 'blue', value: 9, points: 9 }],
    expectedAction: { kind: 'play', cardId: 'tut-19-last', hint: 'Play your final Blue 9 card!' },
  },
  {
    stage: 20,
    title: '20. Understand Official Scoring',
    goal: 'Review how points are awarded at the end of a round.',
    explanation:
      'The round winner earns the sum of all cards left in opponents’ hands: Numbers = face value (0–9), Skip/Reverse/Draw Two = 20 pts, Wild/Wild Draw Four = 50 pts. First to 500 wins!',
    topCard: { id: 'tut-20-top', type: 'wild', color: null, value: null, points: 50 },
    activeColor: 'green',
    hand: [],
    expectedAction: { kind: 'info', hint: 'Click Complete Stage to graduate from the Tutorial!' },
  },
];

export function TutorialPage() {
  const preferences = useSettingsStore((s) => s.preferences);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [completedStages, setCompletedStages] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(TUTORIAL_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [];
    } catch {
      return [];
    }
  });
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(completedStages));
    } catch {
      // Ignore
    }
  }, [completedStages]);

  const lesson = LESSONS[currentIdx];
  const isStageCompleted = completedStages.includes(lesson.stage);

  const markComplete = (msg: string) => {
    setFeedback({ type: 'ok', msg });
    setCompletedStages((prev) =>
      prev.includes(lesson.stage) ? prev : [...prev, lesson.stage]
    );
  };

  const handleRestartTutorial = () => {
    setCompletedStages([]);
    setCurrentIdx(0);
    setFeedback(null);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
            <GraduationCap className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-black text-white">Interactive Tutorial</h1>
            <p className="text-xs text-slate-300">
              Completed {completedStages.length} / {LESSONS.length} stages
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleRestartTutorial}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3 text-xs font-bold hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart Tutorial
          </button>
          <Link
            to="/play/single"
            className="min-h-[40px] inline-flex items-center rounded-xl bg-yellow-400 px-4 text-xs font-black text-slate-950 hover:bg-yellow-300"
          >
            Skip to Match
          </Link>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {LESSONS.map((l, idx) => {
          const done = completedStages.includes(l.stage);
          return (
            <button
              key={l.stage}
              type="button"
              onClick={() => {
                setCurrentIdx(idx);
                setFeedback(null);
              }}
              aria-label={`Stage ${l.stage}: ${l.title}`}
              className={`min-w-[34px] h-8 rounded-lg text-xs font-bold border transition-colors ${
                idx === currentIdx
                  ? 'bg-yellow-400 text-slate-950 border-yellow-400'
                  : done
                    ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/40'
                    : 'bg-slate-900 text-slate-400 border-white/10'
              }`}
            >
              {l.stage}
            </button>
          );
        })}
      </div>

      {/* Stage Workspace */}
      <div className="rounded-3xl border border-white/15 bg-slate-900/90 p-5 sm:p-8 space-y-6 shadow-2xl">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-black text-white">{lesson.title}</h2>
            {isStageCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Completed
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-yellow-300">Goal: {lesson.goal}</p>
          <p className="text-sm text-slate-300 leading-relaxed">{lesson.explanation}</p>
        </div>

        {/* Controlled Table Preview */}
        <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-900/60 to-slate-950 p-5 flex flex-col items-center gap-5">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                if (lesson.expectedAction.kind === 'draw') {
                  markComplete('Great! You drew a card from the Draw Pile.');
                } else {
                  setFeedback({
                    type: 'err',
                    msg: `Not quite: ${lesson.expectedAction.hint}`,
                  });
                }
              }}
              className="flex flex-col items-center gap-1"
            >
              <CardBack backId={preferences.cardBack} size="md" />
              <span className="text-xs font-bold text-slate-200">Draw Pile</span>
            </button>

            <div className="flex flex-col items-center gap-1">
              <ClashCard
                card={lesson.topCard}
                themeId={preferences.cardTheme}
                activeColorOverride={lesson.activeColor}
                size="md"
                interactive={false}
              />
              <span className="text-xs font-bold text-slate-200 capitalize">
                Active: {lesson.activeColor}
              </span>
            </div>
          </div>

          {/* Interactive Controls depending on lesson type */}
          {lesson.expectedAction.kind === 'select_color' && (
            <div className="flex flex-wrap justify-center gap-2">
              {(['red', 'blue', 'green', 'yellow'] as CardColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    if (c === 'blue') markComplete('Nice! Active color changed to Blue.');
                    else setFeedback({ type: 'err', msg: 'Pick Blue for this lesson.' });
                  }}
                  className="min-h-[44px] rounded-xl border border-white/20 bg-slate-900 px-4 py-2 text-sm font-bold capitalize hover:bg-slate-800"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {lesson.expectedAction.kind === 'challenge' && (
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (
                    lesson.expectedAction.kind === 'challenge' &&
                    lesson.expectedAction.decision === 'accept'
                  ) {
                    markComplete('Smart! Accepting +4 avoids risking a 6-card penalty.');
                  } else {
                    setFeedback({ type: 'err', msg: lesson.expectedAction.hint });
                  }
                }}
                className="min-h-[44px] rounded-xl border border-white/20 bg-slate-900 px-4 py-2 text-sm font-bold"
              >
                Accept +4
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    lesson.expectedAction.kind === 'challenge' &&
                    lesson.expectedAction.decision === 'challenge'
                  ) {
                    markComplete('Challenge Successful! The offender bluffed and draws 4.');
                  } else {
                    setFeedback({ type: 'err', msg: lesson.expectedAction.hint });
                  }
                }}
                className="min-h-[44px] rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-slate-950"
              >
                Challenge Bluff
              </button>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3">
            {lesson.expectedAction.kind === 'pass' && (
              <button
                type="button"
                onClick={() => markComplete('Correct! You kept the Wild card and passed.')}
                className="min-h-[44px] rounded-xl bg-yellow-400 px-4 py-2 text-sm font-black text-slate-950"
              >
                Pass / Keep
              </button>
            )}
            {lesson.expectedAction.kind === 'uno' && (
              <button
                type="button"
                onClick={() => markComplete('UNO! You protected yourself from a 2-card penalty.')}
                className="min-h-[44px] rounded-xl bg-red-600 px-5 py-2 text-sm font-black text-white"
              >
                UNO!
              </button>
            )}
            {lesson.expectedAction.kind === 'catch_uno' && (
              <button
                type="button"
                onClick={() => markComplete('Caught! Nova drew 2 penalty cards.')}
                className="min-h-[44px] rounded-xl bg-amber-400 px-5 py-2 text-sm font-black text-slate-950"
              >
                Catch Nova!
              </button>
            )}
            {lesson.expectedAction.kind === 'info' && (
              <button
                type="button"
                onClick={() => markComplete('Stage completed!')}
                className="min-h-[44px] rounded-xl bg-emerald-500 px-5 py-2 text-sm font-black text-slate-950"
              >
                Complete Stage
              </button>
            )}
          </div>

          {/* Tutorial Hand */}
          {lesson.hand.length > 0 && (
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {lesson.hand.map((card) => (
                <ClashCard
                  key={card.id}
                  card={card}
                  themeId={preferences.cardTheme}
                  playable={
                    lesson.expectedAction.kind === 'play' &&
                    lesson.expectedAction.cardId === card.id
                  }
                  onClick={() => {
                    if (
                      lesson.expectedAction.kind === 'play' &&
                      lesson.expectedAction.cardId === card.id
                    ) {
                      markComplete('Well played! That move is legal and completes this lesson.');
                    } else {
                      setFeedback({
                        type: 'err',
                        msg: `That card is not the right move here. ${lesson.expectedAction.hint}`,
                      });
                    }
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Hint & Feedback */}
        <div className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-950/70 p-3 text-xs text-slate-300">
          <HelpCircle className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
          <span>Hint: {lesson.expectedAction.hint}</span>
        </div>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border p-3.5 text-sm font-bold ${
              feedback.type === 'ok'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-red-400/40 bg-red-500/15 text-red-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => {
              setCurrentIdx((i) => Math.max(0, i - 1));
              setFeedback(null);
            }}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-800 px-4 text-sm font-bold disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </button>

          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold text-slate-400 hover:text-white"
          >
            Repeat Lesson
          </button>

          {currentIdx < LESSONS.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                setCurrentIdx((i) => Math.min(LESSONS.length - 1, i + 1));
                setFeedback(null);
              }}
              className="min-h-[44px] inline-flex items-center gap-1 rounded-xl bg-yellow-400 px-5 text-sm font-black text-slate-950 hover:bg-yellow-300"
            >
              Next Lesson
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <Link
              to="/play/single"
              className="min-h-[44px] inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-5 text-sm font-black text-slate-950 hover:bg-emerald-400"
            >
              Start Playing!
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
