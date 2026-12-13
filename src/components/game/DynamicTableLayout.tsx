import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { PlayDirection, PlayerState } from '@/game-engine/types';
import type { CardBackId } from '@/types/app';
import { PlayerSeat } from '@/components/players/PlayerSeat';

interface DynamicTableLayoutProps {
  players: PlayerState[];
  handsCount: Record<string, number>;
  bottomPlayerId: string;
  currentPlayerId: string;
  dealerId: string;
  direction: PlayDirection;
  cardBack: CardBackId;
  timerPercent: number | null;
  onCatchUno?: (targetId: string) => void;
  centerTable: ReactNode;
}

function getOrderedOpponents(players: PlayerState[], bottomPlayerId: string): PlayerState[] {
  const bottomIdx = Math.max(
    0,
    players.findIndex((p) => p.id === bottomPlayerId)
  );
  const rotated: PlayerState[] = [];
  for (let i = 1; i < players.length; i++) {
    rotated.push(players[(bottomIdx + i) % players.length]);
  }
  return rotated;
}

export function DynamicTableLayout({
  players,
  handsCount,
  bottomPlayerId,
  currentPlayerId,
  dealerId,
  direction,
  cardBack,
  timerPercent,
  onCatchUno,
  centerTable,
}: DynamicTableLayoutProps) {
  const opponents = getOrderedOpponents(players, bottomPlayerId);
  const total = players.length;

  const renderSeat = (p: PlayerState, compact = false) => (
    <PlayerSeat
      key={p.id}
      player={p}
      cardCount={handsCount[p.id] ?? 0}
      isCurrentTurn={p.id === currentPlayerId}
      isDealer={p.id === dealerId}
      cardBack={cardBack}
      timerPercent={p.id === currentPlayerId ? timerPercent : null}
      compact={compact}
      onCatchUno={onCatchUno}
    />
  );

  // Split opponents into desktop left / top / right slots (rendered only >= md)
  let leftSeats: PlayerState[] = [];
  let topSeats: PlayerState[] = [];
  let rightSeats: PlayerState[] = [];

  if (total === 2) {
    topSeats = [opponents[0]];
  } else if (total === 3) {
    topSeats = opponents;
  } else if (total === 4) {
    leftSeats = [opponents[0]];
    topSeats = [opponents[1]];
    rightSeats = [opponents[2]];
  } else {
    const leftCount = total >= 7 ? 2 : 1;
    const rightCount = total >= 8 ? 2 : 1;
    leftSeats = opponents.slice(0, leftCount);
    topSeats = opponents.slice(leftCount, opponents.length - rightCount);
    rightSeats = opponents.slice(opponents.length - rightCount);
  }

  return (
    <div className="w-full min-w-0 flex flex-col gap-2">
      {/* Mobile-first compact opponent grid (< 768px) */}
      <div className="md:hidden flex flex-col gap-2 w-full min-w-0">
        <div
          className={`grid gap-1.5 w-full ${
            opponents.length === 1
              ? 'grid-cols-1 max-w-[240px] mx-auto'
              : opponents.length <= 4
                ? 'grid-cols-2'
                : 'grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-4'
          }`}
        >
          {opponents.map((p) => renderSeat(p, true))}
        </div>

        <div
          aria-label="Turn order"
          className="flex items-center justify-center gap-1 text-[10px] text-slate-300 min-w-0 w-full px-1"
        >
          {direction === 1 ? (
            <ArrowRight className="h-3 w-3 text-yellow-400 shrink-0" />
          ) : (
            <ArrowLeft className="h-3 w-3 text-yellow-400 shrink-0" />
          )}
          <span className="truncate">
            Order: {players.map((p) => (p.id === currentPlayerId ? `[${p.name}]` : p.name)).join(' → ')}
          </span>
        </div>
      </div>

      {/* Unified Table Layout (renders centerTable exactly once across all viewports) */}
      <div
        className={`w-full items-center gap-3 ${
          total >= 4
            ? 'grid grid-cols-1 md:grid-cols-[170px_1fr_170px]'
            : 'flex flex-col'
        }`}
      >
        {total >= 4 && (
          <div className="hidden md:flex flex-col gap-3 items-start justify-center">
            {leftSeats.map((p) => renderSeat(p, total >= 7))}
          </div>
        )}

        <div className="flex flex-col items-center gap-3 min-w-0 w-full">
          {topSeats.length > 0 && (
            <div
              className={`hidden md:flex flex-wrap gap-2.5 w-full ${
                total === 3 ? 'justify-between px-6 lg:px-16' : 'justify-center'
              }`}
            >
              {topSeats.map((p) => renderSeat(p, total >= 6))}
            </div>
          )}

          <div className="w-full flex justify-center">{centerTable}</div>
        </div>

        {total >= 4 && (
          <div className="hidden md:flex flex-col gap-3 items-end justify-center">
            {rightSeats.map((p) => renderSeat(p, total >= 7))}
          </div>
        )}
      </div>
    </div>
  );
}
