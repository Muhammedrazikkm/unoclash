import { getAvatarPreset } from '@/constants/avatars';
import { clsx } from 'clsx';

interface AvatarBadgeProps {
  avatarId: string;
  customAvatarUrl?: string | null;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-sm',
  sm: 'w-9 h-9 text-base',
  md: 'w-11 h-11 text-xl',
  lg: 'w-14 h-14 text-2xl',
  xl: 'w-20 h-20 text-4xl',
};

export function AvatarBadge({
  avatarId,
  customAvatarUrl,
  name,
  size = 'md',
  className,
}: AvatarBadgeProps) {
  const preset = getAvatarPreset(avatarId);

  if (customAvatarUrl) {
    return (
      <img
        src={customAvatarUrl}
        alt={name ? `${name} avatar` : preset.label}
        className={clsx(
          'rounded-full object-cover border-2 border-white/20 shrink-0 shadow',
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name ? `${name} avatar` : preset.label}
      style={{ backgroundColor: preset.bg, borderColor: preset.accent }}
      className={clsx(
        'inline-flex items-center justify-center rounded-full border-2 shrink-0 select-none shadow',
        SIZE_CLASSES[size],
        className
      )}
    >
      <span aria-hidden="true">{preset.glyph}</span>
    </span>
  );
}
