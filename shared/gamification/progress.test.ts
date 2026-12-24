import { describe, expect, it } from 'vitest';
import type { ExerciseType, Workout, WorkoutSet } from '../types.ts';
import { computeProgress, sumXp } from './progress.ts';
import { getLevel, LEVELS, XP } from './rules.ts';

let counter = 0;

const makeSet = (weightKg: number | null, reps: number, overrides: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: `s${++counter}`,
  setType: 'normal',
  weightKg,
  reps,
  durationSeconds: null,
  distanceKm: null,
  completed: true,
  notes: '',
  ...overrides,
});

const makeWorkout = (
  day: string,
  sets: WorkoutSet[] = [makeSet(50, 5)],
  { exerciseId = 'bench', name = 'Bankdrücken', type = 'strength' as ExerciseType, ...overrides }: Record<string, any> = {}
): Workout => ({
  id: `w${++counter}`,
  title: 'Workout',
  status: 'completed',
  startedAt: new Date(`${day}T10:00:00`).toISOString(),
  endedAt: new Date(`${day}T11:00:00`).toISOString(),
  activeSeconds: 3600,
  weeklyGoal: null, revision: 'r',
  exercises: [{ id: `e${++counter}`, exerciseId, name, type, image: '', sets }],
  ...overrides,
});

const badgeIds = (workouts: Workout[]) => computeProgress(workouts).badges.map((badge) => badge.badgeId);
const xpTypes = (workouts: Workout[]) => computeProgress(workouts).xpEvents.map((event) => event.type);

describe('XP für Workouts', () => {
  it('vergibt XP und das erste Badge für ein absolviertes Workout', () => {
    const progress = computeProgress([makeWorkout('2026-01-05')]);
    expect(sumXp(progress.xpEvents)).toBe(XP.workout);
    expect(progress.badges.map((badge) => badge.badgeId)).toEqual(['first_workout']);
  });

  it('vergibt nichts für leere, offene oder nicht abgehakte Workouts', () => {
    const workouts = [
      makeWorkout('2026-01-05', []),
      makeWorkout('2026-01-06', [makeSet(50, 5, { completed: false })]),
      makeWorkout('2026-01-07', [makeSet(50, 0)]),
      { ...makeWorkout('2026-01-08'), status: 'active' as const },
    ];
    const progress = computeProgress(workouts);
    expect(progress.xpEvents).toEqual([]);
    expect(progress.badges).toEqual([]);
    expect(progress.stats.workouts).toBe(0);
  });

  it('vergibt den Vielfalt-Bonus erst ab drei absolvierten Übungen', () => {
    const withExercises = (count: number) => {
      const workout = makeWorkout('2026-01-05');
      workout.exercises = Array.from({ length: count }, (_, i) => ({
        id: `x${i}`, exerciseId: `ex${i}`, name: `Übung ${i}`, type: 'strength', image: '', sets: [makeSet(50, 5)],
      }));
      return [workout];
    };
    expect(xpTypes(withExercises(2))).not.toContain('variety');
    expect(xpTypes(withExercises(3))).toContain('variety');
  });

  it('liefert unabhängig von der Reihenfolge dasselbe Ergebnis und eindeutige Event-IDs', () => {
    const workouts = ['2026-01-05', '2026-01-07', '2026-01-09'].map((day, i) => makeWorkout(day, [makeSet(50 + i, 5)], { weeklyGoal: 3 }));
    const progress = computeProgress(workouts);
    expect(computeProgress([...workouts].reverse())).toEqual(progress);
    expect(new Set(progress.xpEvents.map((event) => event.id)).size).toBe(progress.xpEvents.length);
  });
});

describe('Persönliche Rekorde', () => {
  const records = (first: WorkoutSet[], second: WorkoutSet[], options = {}) =>
    computeProgress([makeWorkout('2026-01-05', first), makeWorkout('2026-01-07', second, options)]).records;

  it('zählt höheres Gewicht, aber weder das erste Mal noch gleiches Gewicht', () => {
    expect(records([makeSet(50, 5)], [makeSet(55, 5)])).toMatchObject([{ exerciseId: 'bench', weightKg: 55, reps: 5 }]);
    expect(records([makeSet(50, 5)], [makeSet(50, 12)])).toEqual([]);
  });

  it('ignoriert Aufwärmsätze', () => {
    expect(records([makeSet(50, 5)], [makeSet(60, 5, { setType: 'warmup' })])).toEqual([]);
  });

  it('erkennt Rekorde nach dem Umbenennen einer Übung', () => {
    expect(records([makeSet(50, 5)], [makeSet(55, 5)], { name: 'Bankdrücken LH' })).toHaveLength(1);
  });

  it('zählt den ersten Satz ohne Gewicht nicht als Rekord', () => {
    expect(records([makeSet(50, 5)], [makeSet(null, 1)], { type: 'bodyweight' })).toEqual([]);
  });

  it('zählt mehr Wiederholungen mit Körpergewicht', () => {
    const type = 'bodyweight';
    const progress = computeProgress([
      makeWorkout('2026-01-05', [makeSet(null, 8)], { type }),
      makeWorkout('2026-01-07', [makeSet(null, 10)], { type }),
    ]);
    expect(progress.records).toMatchObject([{ weightKg: null, reps: 10 }]);
  });

  it('vergibt höchstens einen Rekord pro Übung und Workout', () => {
    expect(records([makeSet(50, 5)], [makeSet(55, 5), makeSet(60, 5)])).toMatchObject([{ weightKg: 60 }]);
  });

  it('zeigt als Bestleistung das höchste Gewicht mit den meisten Wiederholungen', () => {
    const workouts = [
      makeWorkout('2026-01-05', [makeSet(60, 5)]),
      makeWorkout('2026-01-07', [makeSet(60, 8)]),
      makeWorkout('2026-01-09', [makeSet(55, 12)]),
    ];
    expect(computeProgress(workouts).bests).toMatchObject([{ weightKg: 60, reps: 8 }]);
  });

  it('ändert sich, wenn ein früheres Workout korrigiert wird', () => {
    const first = makeWorkout('2026-01-05', [makeSet(50, 5)]);
    const second = makeWorkout('2026-01-07', [makeSet(55, 5)]);
    expect(badgeIds([first, second])).toContain('first_record');
    first.exercises[0].sets[0].weightKg = 70;
    expect(badgeIds([first, second])).not.toContain('first_record');
  });

  it('behandelt Cardio nicht als Rekord', () => {
    const cardio = (seconds: number) => [makeSet(null, 0, { reps: null, durationSeconds: seconds })];
    const progress = computeProgress([
      makeWorkout('2026-01-05', cardio(600), { type: 'cardio' }),
      makeWorkout('2026-01-07', cardio(1200), { type: 'cardio' }),
    ]);
    expect(progress.records).toEqual([]);
    expect(progress.stats.workouts).toBe(2);
  });
});

describe('Wochenziele', () => {
  const weekly = (days: string[], weeklyGoal = 1) => days.map((day) => makeWorkout(day, undefined, { weeklyGoal }));

  it('zählt Trainingstage statt Workouts', () => {
    expect(xpTypes(weekly(['2026-01-05', '2026-01-05'], 2))).not.toContain('weekly_goal');
    expect(xpTypes(weekly(['2026-01-05', '2026-01-06'], 2)).filter((type) => type === 'weekly_goal')).toHaveLength(1);
  });

  it('belohnt vier Zielwochen nur, wenn sie aufeinanderfolgen', () => {
    expect(badgeIds(weekly(['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']))).toContain('weeks_goal_4');
    expect(badgeIds(weekly(['2026-01-05', '2026-01-19', '2026-02-02', '2026-02-16']))).not.toContain('weeks_goal_4');
  });

  it('zählt die Serie über die Umstellungen auf Sommer- und Winterzeit weiter', () => {
    const spring = weekly(['2026-03-17', '2026-03-24', '2026-03-31', '2026-04-07']);
    const autumn = weekly(['2026-10-13', '2026-10-20', '2026-10-27', '2026-11-03']);
    expect(computeProgress(spring).stats.bestGoalStreak).toBe(4);
    expect(computeProgress(autumn).stats.bestGoalStreak).toBe(4);
  });

  it('lässt vergangene Wochen von einem neuen Ziel unberührt', () => {
    const workouts = [...weekly(['2026-01-05'], 1), ...weekly(['2026-01-12'], 5)];
    expect(computeProgress(workouts).stats.goalWeeks).toBe(1);
  });
});

describe('Badges nach Umfang', () => {
  it('schaltet Workout-, Tage- und Zeitabzeichen frei', () => {
    const days = Array.from({ length: 10 }, (_, i) => `2026-01-${String(i + 5).padStart(2, '0')}`);
    const ids = badgeIds(days.map((day) => makeWorkout(day)));
    expect(ids).toEqual(expect.arrayContaining(['workouts_5', 'workouts_10', 'active_days_7', 'hours_10']));
    expect(ids).not.toContain('workouts_25');
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('getLevel', () => {
  it('wechselt genau an der Schwelle', () => {
    expect(getLevel(0).level).toBe(1);
    expect(getLevel(LEVELS[1].xp - 1).level).toBe(1);
    expect(getLevel(LEVELS[1].xp).level).toBe(2);
  });

  it('bleibt auf dem höchsten Level', () => {
    expect(getLevel(1_000_000)).toMatchObject({ level: 12, xpForNextLevel: null, percent: 100 });
  });
});
