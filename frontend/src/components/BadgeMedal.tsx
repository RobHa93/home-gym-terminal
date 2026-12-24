import { CalendarDays, Clock, Dumbbell, Flag, Flame, Target, Trophy } from 'lucide-react';
import type { Badge, BadgeIcon } from '../../../shared/gamification/rules';

const ICONS: Record<BadgeIcon, typeof Flag> = {
  flag: Flag,
  dumbbell: Dumbbell,
  calendar: CalendarDays,
  clock: Clock,
  trophy: Trophy,
  target: Target,
  flame: Flame,
};

interface BadgeMedalProps {
  badge: Badge;
  isUnlocked?: boolean;
  className?: string;
}

export const BadgeMedal = ({ badge, isUnlocked = true, className = 'size-10' }: BadgeMedalProps) => {
  const Icon = ICONS[badge.icon];
  return (
    <span
      role="img"
      aria-label={badge.name}
      className={`grid shrink-0 place-items-center rounded-full ${isUnlocked ? 'bg-accent/15 text-accent' : 'bg-raised text-muted'} ${className}`}
    >
      <Icon className="size-1/2" />
    </span>
  );
};
