import { memo } from 'react';
import { Bot, Crown, Play, ShieldAlert } from 'lucide-react';
import { clsx } from 'clsx';
import type { PlayerState } from '@/game-engine/types';
import { AvatarBadge } from '@/components/common/AvatarBadge';
import type { CardBackId } from '@/types/app';
import { CARD_BACKS } from '@/themes';

interface PlayerSeatProps {
  player: PlayerState;
  cardCount: number;
  isCurrentTurn: boolean;
  isDealer?: boolean;
  cardBack?: CardBackId;
  timerPercent?: number | null;
  compact?: boolean;
  onCatchUno?: (targetId: string) => void;
}

export const PlayerSeat = memo(function PlayerSeat({
  player,
  cardCount,
  isCurrentTurn,
  isDealer,
  cardBack = 'geometric',
  timerPercent,
  compact = false,
  onCatchUno,
}: PlayerSeatProps) {
  const backCfg = CARD_BACKS[cardBack] ?? CARD_BACKS.geometric;
  const visibleMiniCards = Math.min(cardCount, compact ? 3 : 5);

  return (
    <div
      data-testid={`player-seat-${player.id}`}
      className={clsx(
        'relative flex flex-col rounded-xl border transition-all backdrop-blur-md overflow-hidden',
        compact ? 'p-1.5 gap-1 min-w-0' : 'p-2.5 gap-1.5 min-w-[140px] max-w-[190px]',
        isCurrentTurn
          ? 'border-yellow-400 bg-slate-900/90 shadow-[0_0_20px_rgba(250,204,21,0.35)] ring-2 ring-yellow-400/70'
          : 'border-white/15 bg-slate-900/75 text-slate-200'
      )}
    >
      {/* Active turn badge (not relying solely on color) */}
      {isCurrentTurn && (
        <span
          aria-label="Active turn"
          className="absolute -top-2.5 left-2 inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950 shadow"
        >
          <Play className="h-2.5 w-2.5 fill-current" />
          Turn
        </span>
      )}

      <div className="flex items-center gap-2 min-w-0">
        <AvatarBadge
          avatarId={player.avatarId}
          customAvatarUrl={player.customAvatarUrl}
          name={player.name}
          size={compact ? 'xs' : 'sm'}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1 min-w-0">
            <span className={clsx('font-bold truncate', compact ? 'text-[11px]' : 'text-xs')}>
              {player.name}
            </span>
            {player.isAI && (
              <Bot
                aria-label={`${player.aiDifficulty} AI`}
                className="h-3 w-3 text-sky-400 shrink-0"
              />
            )}
            {isDealer && (
              <Crown aria-label="Dealer" className="h-3 w-3 text-amber-400 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-300 truncate">
            <span className="font-semibold text-white">
              {compact ? `${cardCount}c` : `${cardCount} cards`}
            </span>
            <span>•</span>
            <span>{compact ? `${player.score}p` : `${player.score} pts`}</span>
          </div>
        </div>
      </div>

      {/* Mini face-down cards + UNO status */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-center -space-x-2 pl-0.5" aria-hidden="true">
          {Array.from({ length: visibleMiniCards }).map((_, idx) => (
            <span
              key={idx}
              style={{
                backgroundColor: backCfg.primary,
                borderColor: backCfg.secondary,
              }}
              className="inline-block w-3.5 h-5 rounded-[3px] border shadow-sm"
            />
          ))}
          {cardCount > visibleMiniCards && (
            <span className="pl-2.5 text-[10px] font-bold text-slate-300">
              +{cardCount - visibleMiniCards}
            </span>
          )}
        </div>

        {player.unoDeclared && cardCount === 1 && (
          <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
            UNO!
          </span>
        )}

        {player.unoVulnerable && cardCount === 1 && onCatchUno && (
          <button
            type="button"
            onClick={() => onCatchUno(player.id)}
            className="inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950 hover:bg-amber-300 animate-pulse"
          >
            <ShieldAlert className="h-3 w-3" />
            Catch!
          </button>
        )}
      </div>

      {/* Turn timer progress bar */}
      {isCurrentTurn && timerPercent !== null && timerPercent !== undefined && (
        <div
          aria-label="Turn timer remaining"
          className="h-1 w-full rounded-full bg-slate-700 overflow-hidden"
        >
          <div
            style={{ width: `${Math.max(0, Math.min(100, timerPercent))}%` }}
            className={clsx(
              'h-full transition-all duration-200',
              timerPercent <= 25 ? 'bg-red-500' : 'bg-yellow-400'
            )}
          />
        </div>
      )}
    </div>
  );
});
