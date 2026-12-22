import { PlayerAvatar } from '../types';

interface AvatarBadgeProps {
  avatar: PlayerAvatar;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 32,
  md: 42,
  lg: 60,
};

export function AvatarBadge({ avatar, size = 'md', className = '' }: AvatarBadgeProps) {
  const px = SIZE_MAP[size];
  return (
    <div
      className={`avatar-badge ${className}`}
      style={{
        width: px,
        height: px,
        backgroundColor: avatar.color,
        fontSize: Math.round(px * 0.54),
      }}
      aria-hidden="true"
    >
      {avatar.emoji}
    </div>
  );
}
