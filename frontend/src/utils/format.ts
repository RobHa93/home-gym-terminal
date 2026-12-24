import type { ExerciseType, WorkoutSet } from '../../../shared/types';

const pad = (value: number): string => String(value).padStart(2, '0');

export const formatNumber = (value: number): string =>
  value.toLocaleString('de-CH', { maximumFractionDigits: 2, useGrouping: false }).replace('.', ',');

/** Laufende Uhr, z. B. 1:05:09 */
export const formatTimer = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(total % 60)}` : `${pad(minutes)}:${pad(total % 60)}`;
};

/** Gerundete Dauer, z. B. 1 h 5 min */
export const formatDuration = (seconds: number): string => {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export const formatShortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('de-CH', { day: 'numeric', month: 'numeric', year: '2-digit' });

/** Wert für <input type="datetime-local"> in lokaler Zeit */
export const toLocalInput = (iso: string): string => {
  const date = new Date(iso);
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const formatSet = (set: Pick<WorkoutSet, 'weightKg' | 'reps' | 'durationSeconds' | 'distanceKm'>, type: ExerciseType): string => {
  if (type === 'cardio') {
    const duration = `${formatNumber((set.durationSeconds ?? 0) / 60)} min`;
    return set.distanceKm ? `${duration} · ${formatNumber(set.distanceKm)} km` : duration;
  }
  return set.weightKg ? `${formatNumber(set.weightKg)} kg × ${set.reps}` : `${set.reps} Wdh.`;
};
