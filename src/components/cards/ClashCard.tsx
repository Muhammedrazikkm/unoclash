import { memo } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import type { Card, CardColor } from '@/game-engine/types';
import { CARD_THEMES, COLOR_SYMBOLS } from '@/themes';
import type { AnimationSpeed, CardThemeId } from '@/types/app';

interface ClashCardProps {
  card: Card;
  themeId?: CardThemeId;
  activeColorOverride?: CardColor;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  playable?: boolean;
  selected?: boolean;
  shaking?: boolean;
  disabled?: boolean;
  animationSpeed?: AnimationSpeed;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLButtonElement>) => void;
  className?: string;
  interactive?: boolean;
}

const SIZE_CLASSES = {
  xs: 'w-11 h-16 rounded-lg text-xs',
  sm: 'w-14 h-20 rounded-xl text-sm',
  md: 'w-[74px] h-[108px] sm:w-[84px] sm:h-[122px] rounded-xl text-base',
  lg: 'w-24 h-[138px] sm:w-28 sm:h-40 rounded-2xl text-lg',
};

function getCornerLabel(card: Card): string {
  switch (card.type) {
    case 'number':
      return String(card.value ?? 0);
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw_two':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild_draw_four':
      return '+4';
  }
}

export function getAccessibleCardLabel(card: Card, playable?: boolean): string {
  const colorName = card.color ? `${card.color[0].toUpperCase()}${card.color.slice(1)} ` : '';
  let name = '';
  switch (card.type) {
    case 'number':
      name = `${colorName}${card.value ?? 0}`;
      break;
    case 'skip':
      name = `${colorName}Skip`;
      break;
    case 'reverse':
      name = `${colorName}Reverse`;
      break;
    case 'draw_two':
      name = `${colorName}Draw Two`;
      break;
    case 'wild':
      name = 'Wild';
      break;
    case 'wild_draw_four':
      name = 'Wild Draw Four';
      break;
  }
  if (playable === true) return `${name}, playable`;
  if (playable === false) return `${name}, not playable`;
  return name;
}

function CenterArtwork({
  card,
  textColor,
  colors,
}: {
  card: Card;
  textColor: string;
  colors: Record<CardColor, { bg: string }>;
}) {
  if (card.type === 'number') {
    const val = card.value ?? 0;
    const needsUnderline = val === 6 || val === 9;
    return (
      <span
        className={clsx(
          'font-black tracking-tight leading-none drop-shadow-sm',
          needsUnderline && 'underline decoration-2 underline-offset-4',
          'text-3xl sm:text-4xl'
        )}
        style={{ color: textColor }}
      >
        {val}
      </span>
    );
  }

  if (card.type === 'skip') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-11 sm:h-11" aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="none" stroke={textColor} strokeWidth="5" />
        <line x1="12" y1="36" x2="36" y2="12" stroke={textColor} strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }

  if (card.type === 'reverse') {
    return (
      <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-11 sm:h-11" aria-hidden="true">
        <path
          d="M12 18 H32 L26 11 M36 30 H16 L22 37"
          fill="none"
          stroke={textColor}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (card.type === 'draw_two') {
    return (
      <div className="flex flex-col items-center leading-none" style={{ color: textColor }}>
        <svg viewBox="0 0 48 36" className="w-9 h-7 sm:w-10 sm:h-8" aria-hidden="true">
          <rect x="8" y="8" width="16" height="22" rx="3" fill="none" stroke={textColor} strokeWidth="3" />
          <rect x="22" y="4" width="16" height="22" rx="3" fill={textColor} fillOpacity="0.22" stroke={textColor} strokeWidth="3" />
        </svg>
        <span className="text-sm sm:text-base font-black -mt-0.5">+2</span>
      </div>
    );
  }

  if (card.type === 'wild') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 sm:w-12 sm:h-12" aria-hidden="true">
        <circle cx="24" cy="24" r="19" fill="#0F172A" stroke="#F8FAFC" strokeWidth="2.5" />
        <path d="M24 24 L24 7 A17 17 0 0 1 41 24 Z" fill={colors.blue.bg} />
        <path d="M24 24 L41 24 A17 17 0 0 1 24 41 Z" fill={colors.green.bg} />
        <path d="M24 24 L24 41 A17 17 0 0 1 7 24 Z" fill={colors.yellow.bg} />
        <path d="M24 24 L7 24 A17 17 0 0 1 24 7 Z" fill={colors.red.bg} />
        <circle cx="24" cy="24" r="5" fill="#0F172A" stroke="#F8FAFC" strokeWidth="2" />
      </svg>
    );
  }

  // wild_draw_four
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 56 42" className="w-11 h-8 sm:w-12 sm:h-9" aria-hidden="true">
        <rect x="6" y="10" width="14" height="20" rx="2.5" fill={colors.red.bg} stroke="#F8FAFC" strokeWidth="1.5" />
        <rect x="16" y="6" width="14" height="20" rx="2.5" fill={colors.blue.bg} stroke="#F8FAFC" strokeWidth="1.5" />
        <rect x="26" y="12" width="14" height="20" rx="2.5" fill={colors.yellow.bg} stroke="#F8FAFC" strokeWidth="1.5" />
        <rect x="35" y="7" width="14" height="20" rx="2.5" fill={colors.green.bg} stroke="#F8FAFC" strokeWidth="1.5" />
      </svg>
      <span className="text-xs sm:text-sm font-black text-white leading-none">+4</span>
    </div>
  );
}

export const ClashCard = memo(function ClashCard({
  card,
  themeId = 'classic_inspired',
  activeColorOverride,
  size = 'md',
  playable,
  selected = false,
  shaking = false,
  disabled = false,
  animationSpeed = 'normal',
  onClick,
  onDoubleClick,
  onKeyDown,
  draggable = false,
  onDragStart,
  className,
  interactive = true,
}: ClashCardProps) {
  const theme = CARD_THEMES[themeId] ?? CARD_THEMES.classic_inspired;
  const effectiveColor = card.color ?? activeColorOverride;
  const palette = effectiveColor ? theme.colors[effectiveColor] : null;
  const bg = card.color ? palette!.bg : theme.wildBg;
  const bgDark = card.color ? palette!.bgDark : '#020617';
  const textColor = card.color ? palette!.text : '#F8FAFC';
  const colorSymbol = card.color ? COLOR_SYMBOLS[card.color] : '✦';
  const corner = getCornerLabel(card);
  const ariaLabel = getAccessibleCardLabel(card, playable);

  const animDuration =
    animationSpeed === 'off'
      ? 0
      : animationSpeed === 'fast'
        ? 0.12
        : animationSpeed === 'cinematic'
          ? 0.35
          : 0.2;

  const content = (
    <div
      style={{
        background: `linear-gradient(155deg, ${bg} 0%, ${bgDark} 100%)`,
        borderColor: selected ? '#FACC15' : theme.cardFrame,
      }}
      className={clsx(
        'relative flex flex-col justify-between p-1.5 border-[3px] shadow-card overflow-hidden select-none',
        SIZE_CLASSES[size],
        playable === true && 'ring-2 ring-yellow-300/90 shadow-card-glow',
        playable === false && interactive && 'opacity-75 saturate-75',
        selected && '-translate-y-3 ring-4 ring-yellow-400',
        className
      )}
    >
      {/* Subtle tilted central oval */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-2 inset-y-4 rounded-[999px] bg-white/10 -rotate-12 border border-white/15"
      />

      {/* Top-left corner */}
      <div
        className="relative z-10 flex items-center gap-0.5 leading-none font-extrabold text-[11px] sm:text-xs"
        style={{ color: textColor }}
      >
        <span>{corner}</span>
        <span aria-hidden="true" className="text-[9px] opacity-90">
          {colorSymbol}
        </span>
      </div>

      {/* Center artwork */}
      <div className="relative z-10 flex items-center justify-center flex-1">
        <CenterArtwork card={card} textColor={textColor} colors={theme.colors} />
      </div>

      {/* Bottom-right corner */}
      <div
        className="relative z-10 flex items-center justify-end gap-0.5 leading-none font-extrabold text-[11px] sm:text-xs rotate-180"
        style={{ color: textColor }}
      >
        <span>{corner}</span>
        <span aria-hidden="true" className="text-[9px] opacity-90">
          {colorSymbol}
        </span>
      </div>
    </div>
  );

  if (!interactive) {
    return (
      <div role="img" aria-label={ariaLabel} className="inline-block">
        {content}
      </div>
    );
  }

  return (
    <span
      draggable={draggable}
      onDragStart={onDragStart as unknown as React.DragEventHandler<HTMLSpanElement>}
      className="inline-block shrink-0"
    >
      <motion.button
        type="button"
        aria-label={ariaLabel}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        animate={
          shaking
            ? { x: [0, -7, 7, -5, 5, 0] }
            : selected
              ? { y: -12, scale: 1.04 }
              : { y: 0, scale: 1 }
        }
        whileHover={playable && animationSpeed !== 'off' ? { y: -8, scale: 1.03 } : undefined}
        transition={{ duration: animDuration }}
        className="relative inline-block rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 cursor-pointer disabled:cursor-not-allowed shrink-0"
      >
        {content}
      </motion.button>
    </span>
  );
});
