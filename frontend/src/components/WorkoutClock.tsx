import { useEffect, useState } from 'react';
import type { Workout } from '../../../shared/types';
import { formatTimer } from '../utils/format';

/** Aktuelle Zeit, im Sekundentakt aktualisiert, solange `isRunning` gilt */
export const useNow = (isRunning: boolean): number => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);
  return now;
};

interface WorkoutClockProps {
  workout: Workout;
  syncedAt: number;
  className?: string;
}

export const WorkoutClock = ({ workout, syncedAt, className = '' }: WorkoutClockProps) => {
  const isRunning = workout.status === 'active';
  const now = useNow(isRunning);
  const seconds = workout.activeSeconds + (isRunning ? Math.max(0, now - syncedAt) / 1000 : 0);
  return (
    <span role="timer" aria-label="Trainingsdauer" className={`font-bold tabular-nums ${isRunning ? 'text-accent' : 'text-warning'} ${className}`}>
      {formatTimer(seconds)}
    </span>
  );
};
