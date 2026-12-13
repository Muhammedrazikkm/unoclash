import { CARD_BACKS } from '@/themes';
import type { CardBackId } from '@/types/app';
import { clsx } from 'clsx';

interface CardBackProps {
  backId?: CardBackId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

const DIMS = {
  xs: 'w-8 h-11 rounded-md',
  sm: 'w-12 h-[68px] rounded-lg',
  md: 'w-[74px] h-[106px] sm:w-20 sm:h-28 rounded-xl',
  lg: 'w-24 h-36 rounded-2xl',
};

export function CardBack({
  backId = 'geometric',
  size = 'md',
  className,
  label = 'Face-down card',
}: CardBackProps) {
  const cfg = CARD_BACKS[backId] ?? CARD_BACKS.geometric;

  return (
    <div
      role="img"
      aria-label={label}
      style={{
        backgroundColor: cfg.primary,
        borderColor: cfg.secondary,
      }}
      className={clsx(
        'relative overflow-hidden border-2 shadow-card select-none flex items-center justify-center shrink-0',
        DIMS[size],
        className
      )}
    >
      <svg
        viewBox="0 0 80 112"
        className="w-full h-full"
        aria-hidden="true"
      >
        <rect
          x="5"
          y="5"
          width="70"
          height="102"
          rx="8"
          fill="none"
          stroke={cfg.secondary}
          strokeOpacity="0.4"
          strokeWidth="1.5"
        />
        {backId === 'galaxy' && (
          <>
            <circle cx="20" cy="24" r="1.8" fill={cfg.secondary} opacity="0.8" />
            <circle cx="60" cy="30" r="1.4" fill="#FFF" opacity="0.7" />
            <circle cx="25" cy="86" r="1.5" fill="#FFF" opacity="0.7" />
            <circle cx="58" cy="82" r="2" fill={cfg.secondary} opacity="0.8" />
          </>
        )}
        {backId === 'retro' && (
          <>
            <line x1="8" y1="20" x2="72" y2="20" stroke={cfg.secondary} strokeOpacity="0.25" strokeWidth="3" />
            <line x1="8" y1="92" x2="72" y2="92" stroke={cfg.secondary} strokeOpacity="0.25" strokeWidth="3" />
          </>
        )}
        <ellipse
          cx="40"
          cy="56"
          rx="23"
          ry="33"
          transform="rotate(-18 40 56)"
          fill={cfg.secondary}
          fillOpacity="0.16"
          stroke={cfg.secondary}
          strokeWidth="2"
        />
        <text
          x="40"
          y="62"
          textAnchor="middle"
          fill={cfg.secondary}
          fontFamily="system-ui, sans-serif"
          fontWeight="900"
          fontSize="20"
          letterSpacing="-1"
        >
          UC
        </text>
      </svg>
    </div>
  );
}
