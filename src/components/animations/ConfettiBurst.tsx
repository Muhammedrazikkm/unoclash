import { useMemo } from 'react';
import { motion } from 'framer-motion';

interface ConfettiBurstProps {
  active: boolean;
  reducedMotion?: boolean;
}

const COLORS = ['#FACC15', '#DC2626', '#2563EB', '#16A34A', '#F472B6', '#38BDF8'];

export function ConfettiBurst({ active, reducedMotion }: ConfettiBurstProps) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: ((i * 7) % 15) * 0.08,
        duration: 2.2 + ((i * 3) % 10) * 0.15,
        color: COLORS[i % COLORS.length],
        rotate: (i % 2 === 0 ? 1 : -1) * (180 + i * 24),
      })),
    []
  );

  if (!active || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: -20, opacity: 1, rotate: 0 }}
          animate={{ y: '105vh', opacity: [1, 1, 0], rotate: p.rotate }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            ease: 'easeIn',
          }}
          style={{ left: p.left, backgroundColor: p.color }}
          className="absolute top-0 h-3 w-2 rounded-sm"
        />
      ))}
    </div>
  );
}
