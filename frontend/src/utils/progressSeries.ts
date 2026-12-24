import type { ExerciseSession, ExerciseType, WorkoutSet } from '../../../shared/types';
import { formatNumber } from './format';

export interface Metric {
  id: string;
  label: string;
  unit: string;
  /** Wert einer Einheit oder null, wenn sie dazu nichts enthält */
  read: (sets: WorkoutSet[]) => number | null;
}

const max = (values: number[]): number | null => (values.length > 0 ? Math.max(...values) : null);
const sum = (values: (number | null)[]): number | null => values.reduce<number>((total, value) => total + (value ?? 0), 0) || null;

/** Sinnvolle Auswertungen für die vorhandenen Einheiten einer Übung */
export const getMetrics = (sessions: ExerciseSession[], type: ExerciseType): Metric[] => {
  if (type === 'cardio') {
    return [
      { id: 'duration', label: 'Dauer', unit: 'min', read: (sets) => sum(sets.map((set) => set.durationSeconds && set.durationSeconds / 60)) },
      { id: 'distance', label: 'Distanz', unit: 'km', read: (sets) => sum(sets.map((set) => set.distanceKm)) },
    ];
  }
  const weights = [...new Set(sessions.flatMap(({ sets }) => sets.map((set) => set.weightKg || 0)))].sort((a, b) => b - a);
  const metrics: Metric[] = weights.map((weight) => ({
    id: `reps:${weight}`,
    label: weight > 0 ? `Wiederholungen bei ${formatNumber(weight)} kg` : 'Wiederholungen ohne Gewicht',
    unit: 'Wdh.',
    read: (sets) => max(sets.filter((set) => (set.weightKg || 0) === weight).map((set) => set.reps ?? 0)),
  }));
  if (weights.some((weight) => weight > 0)) {
    metrics.unshift({ id: 'weight', label: 'Höchstes Gewicht', unit: 'kg', read: (sets) => max(sets.map((set) => set.weightKg ?? 0)) });
  }
  return metrics;
};

/** Verlauf vom ältesten zum neuesten Training */
export const getSeries = (sessions: ExerciseSession[], metric: Metric): { date: string; value: number }[] =>
  sessions
    .flatMap(({ startedAt, sets }) => {
      const value = metric.read(sets);
      return value === null ? [] : [{ date: startedAt, value }];
    })
    .reverse();
