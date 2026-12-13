import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap } from 'lucide-react';
import { ClashCard } from '@/components/cards/ClashCard';
import type { Card } from '@/game-engine/types';
import { useSettingsStore } from '@/stores/useSettingsStore';

const SAMPLE_CARDS: Array<{ card: Card; title: string; points: string; desc: string }> = [
  {
    card: { id: 'ex-num', type: 'number', color: 'red', value: 7, points: 7 },
    title: 'Number Cards (0–9)',
    points: 'Face value (0–9 pts)',
    desc: '76 cards total (one 0 and two each of 1–9 per color). Match by color or number.',
  },
  {
    card: { id: 'ex-skip', type: 'skip', color: 'blue', value: null, points: 20 },
    title: 'Skip',
    points: '20 pts',
    desc: 'Next player loses their turn. In 2-player games, you immediately take another turn.',
  },
  {
    card: { id: 'ex-rev', type: 'reverse', color: 'green', value: null, points: 20 },
    title: 'Reverse',
    points: '20 pts',
    desc: 'Flips play direction (Clockwise ↔ Counterclockwise). Acts like Skip in 2-player games.',
  },
  {
    card: { id: 'ex-d2', type: 'draw_two', color: 'yellow', value: null, points: 20 },
    title: 'Draw Two (+2)',
    points: '20 pts',
    desc: 'Next player draws 2 cards and loses their turn. No stacking in Classic mode.',
  },
  {
    card: { id: 'ex-wild', type: 'wild', color: null, value: null, points: 50 },
    title: 'Wild',
    points: '50 pts',
    desc: 'Playable at any time on your turn. Choose the next active color (Red, Blue, Green, or Yellow).',
  },
  {
    card: { id: 'ex-wd4', type: 'wild_draw_four', color: null, value: null, points: 50 },
    title: 'Wild Draw Four (+4)',
    points: '50 pts',
    desc: 'Legally playable only when you hold NO cards matching the current active color. Subject to Challenge!',
  },
];

export function HowToPlayPage() {
  const cardTheme = useSettingsStore((s) => s.preferences.cardTheme);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black text-white flex items-center gap-2.5">
            <BookOpen className="h-8 w-8 text-yellow-400" />
            How to Play &amp; Official Rules
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Complete 108-card Classic rules, scoring, and optional Custom House Rules.
          </p>
        </div>
        <Link
          to="/play/tutorial"
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-yellow-400 px-4 text-sm font-black text-slate-950"
        >
          <GraduationCap className="h-4 w-4" />
          Try Interactive Tutorial
        </Link>
      </div>

      {/* Interactive Card Showcase */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-white">The 108-Card Deck</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SAMPLE_CARDS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 flex items-center gap-4"
            >
              <ClashCard card={item.card} themeId={cardTheme} size="sm" interactive={false} />
              <div className="space-y-1">
                <h3 className="font-extrabold text-white">{item.title}</h3>
                <p className="text-xs font-bold text-yellow-400">{item.points}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Classic Rules Breakdown */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm text-slate-300">
        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-2">
          <h2 className="text-lg font-extrabold text-white">Setup &amp; Opening Discard</h2>
          <p>• Dealer is selected by highest number drawn (action/wild = 0; ties redraw), then rotates clockwise each round.</p>
          <p>• Each player receives 7 cards. Opening discard effects apply before the first turn:</p>
          <p className="text-xs text-slate-400">
            Skip: left of dealer skipped • Reverse: dealer starts counterclockwise • Draw Two: left of
            dealer draws 2 &amp; skipped • Wild: left of dealer picks color • Wild Draw Four:
            returned to deck &amp; reshuffled.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-2">
          <h2 className="text-lg font-extrabold text-white">Drawing &amp; Passing</h2>
          <p>• On your turn, play 1 matching card (color, number, symbol, or Wild) or draw 1 card.</p>
          <p>• If the drawn card is playable, you may play ONLY that newly drawn card immediately or keep it and Pass.</p>
          <p>• If the draw pile runs out, the top discard stays and the rest are reshuffled.</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-2">
          <h2 className="text-lg font-extrabold text-white">Wild Draw Four Challenge</h2>
          <p>• Wild Draw Four is legal only when you hold NO cards matching the current active color.</p>
          <p>• You may bluff in Classic mode. The affected player may Accept +4 or Challenge:</p>
          <p className="text-xs text-slate-400">
            Challenge succeeds (bluff caught): Offender draws 4, challenger takes turn. Challenge
            fails (legal play): Challenger draws 6 and loses turn.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 space-y-2">
          <h2 className="text-lg font-extrabold text-white">UNO! Declaration &amp; Catching</h2>
          <p>• Press <strong>UNO!</strong> right before playing your second-to-last card, or while at 1 card before being caught.</p>
          <p>• Any opponent who catches a missed UNO before the next player commits an action forces a +2 card penalty.</p>
        </div>
      </section>

      {/* Digital Conventions */}
      <section className="rounded-2xl border border-sky-400/25 bg-slate-900/80 p-5 space-y-2 text-xs sm:text-sm text-slate-300">
        <h2 className="text-lg font-extrabold text-white">
          Digital Pass-and-Play &amp; Edge-Case Conventions
        </h2>
        <p>
          <strong>Pass-and-Play Privacy:</strong> Between human turns, a full-screen handover shields
          all private hands. UNO catches, Wild Draw Four challenges, and Jump-In prompts open neutral
          reaction screens without revealing unrelated hands.
        </p>
        <p>
          <strong>Catch-Window Boundary:</strong> In digital play, the UNO catch window stays open
          during the dedicated UNO reaction window and until the next player commits their first turn
          action.
        </p>
        <p>
          <strong>Stalemate Policy:</strong> If both draw pile and recyclable discard pile are
          exhausted and all players pass consecutively without progress, the round ends as a
          zero-point stalemate.
        </p>
        <p>
          <strong>Custom House Rules:</strong> Stacking (+2/+4/mixed), Seven–Zero hand transfers,
          Jump-In, Draw Until Playable, Force Play, No Bluffing, Multiple Identical Number Cards,
          and Custom Starting Hands (3–10) are cleanly separated from Classic rules.
        </p>
      </section>
    </div>
  );
}
