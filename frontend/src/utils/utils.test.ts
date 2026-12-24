import { describe, expect, it } from 'vitest';
import type { ExerciseSession, WorkoutSet } from '../../../shared/types';
import { formatDuration, formatNumber, formatSet, formatTimer, toLocalInput } from './format';
import { getMetrics, getSeries } from './progressSeries';

const makeSet = (values: Partial<WorkoutSet>): WorkoutSet => ({
  id: 's', setType: 'normal', weightKg: null, reps: null, durationSeconds: null, distanceKm: null, completed: true, notes: '', ...values,
});

describe('Formatierung', () => {
  it('formatiert Zeiten und Zahlen', () => {
    expect(formatTimer(65)).toBe('01:05');
    expect(formatTimer(3909)).toBe('1:05:09');
    expect(formatDuration(3900)).toBe('1 h 5 min');
    expect(formatNumber(62.5)).toBe('62,5');
    expect(formatNumber(1000)).toBe('1000');
  });

  it('formatiert Sätze nach Übungstyp', () => {
    expect(formatSet(makeSet({ weightKg: 60, reps: 12 }), 'strength')).toBe('60 kg × 12');
    expect(formatSet(makeSet({ reps: 12 }), 'bodyweight')).toBe('12 Wdh.');
    expect(formatSet(makeSet({ durationSeconds: 1800, distanceKm: 5.2 }), 'cardio')).toBe('30 min · 5,2 km');
  });

  it('gibt Datum und Uhrzeit in lokaler Zeit für Eingabefelder aus', () => {
    expect(toLocalInput(new Date(2026, 0, 5, 9, 7).toISOString())).toBe('2026-01-05T09:07');
  });
});

describe('Fortschritt', () => {
  const sessions: ExerciseSession[] = [
    { workoutId: 'b', startedAt: '2026-01-07', sets: [makeSet({ weightKg: 60, reps: 10 }), makeSet({ weightKg: 65, reps: 6 })] },
    { workoutId: 'a', startedAt: '2026-01-05', sets: [makeSet({ weightKg: 60, reps: 8 })] },
  ];

  it('bietet höchstes Gewicht und Wiederholungen je Gewicht an', () => {
    const metrics = getMetrics(sessions, 'strength');
    expect(metrics.map(({ id }) => id)).toEqual(['weight', 'reps:65', 'reps:60']);
    expect(getSeries(sessions, metrics[0]).map(({ value }) => value)).toEqual([60, 65]);
    expect(getSeries(sessions, metrics[1]).map(({ value }) => value)).toEqual([6]);
    expect(getSeries(sessions, metrics[2]).map(({ value }) => value)).toEqual([8, 10]);
  });

  it('summiert Cardio pro Training und lässt fehlende Distanzen weg', () => {
    const cardio: ExerciseSession[] = [
      { workoutId: 'a', startedAt: '2026-01-05', sets: [makeSet({ durationSeconds: 600 }), makeSet({ durationSeconds: 900 })] },
    ];
    const [duration, distance] = getMetrics(cardio, 'cardio');
    expect(getSeries(cardio, duration)).toEqual([{ date: '2026-01-05', value: 25 }]);
    expect(getSeries(cardio, distance)).toEqual([]);
  });
});
