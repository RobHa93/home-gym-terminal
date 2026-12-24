import { describe, expect, it } from 'vitest';
import type { Exercise, Workout } from './types.ts';
import { addExercise, addSet, countOpenSets, countPerformedSets, newId, removeExercise, removeSet, updateSet } from './workout.ts';

const bench: Exercise = { id: 'bench', name: 'Bankdrücken', muscleGroup: 'Brust', equipment: 'Langhantel', type: 'strength', notes: '', image: '', isActive: true };

const emptyWorkout = (status: Workout['status'] = 'active'): Workout => ({
  id: 'w', title: '', status, startedAt: '2026-01-05T10:00:00.000Z', endedAt: null, activeSeconds: 0, weeklyGoal: null, revision: 'r', exercises: [],
});

describe('Übungen im Workout', () => {
  it('fügt jede Übung nur einmal hinzu und entfernt sie wieder', () => {
    const workout = addExercise(addExercise(emptyWorkout(), bench), bench);
    expect(workout.exercises).toHaveLength(1);
    expect(removeExercise(workout, workout.exercises[0].id).exercises).toEqual([]);
  });
});

describe('Sätze', () => {
  it('startet leer und übernimmt danach die Werte des vorherigen Satzes', () => {
    let workout = addExercise(emptyWorkout(), bench);
    const entryId = workout.exercises[0].id;
    workout = addSet(workout, entryId);
    expect(workout.exercises[0].sets[0]).toMatchObject({ weightKg: null, reps: null, completed: false });

    workout = updateSet(workout, entryId, workout.exercises[0].sets[0].id, { weightKg: 60, reps: 10, completed: true, notes: 'gut' });
    workout = addSet(workout, entryId);
    expect(workout.exercises[0].sets[1]).toMatchObject({ weightKg: 60, reps: 10, completed: false, notes: '' });

    workout = removeSet(workout, entryId, workout.exercises[0].sets[0].id);
    expect(workout.exercises[0].sets).toHaveLength(1);
  });

  it('schlägt Satz für Satz die Werte des letzten Trainings vor', () => {
    let last = addExercise(emptyWorkout(), bench);
    const lastId = last.exercises[0].id;
    for (const weightKg of [60, 65]) {
      last = addSet(last, lastId);
      last = updateSet(last, lastId, last.exercises[0].sets.at(-1)!.id, { weightKg, reps: 8 });
    }
    let workout = addExercise(emptyWorkout(), bench);
    const entryId = workout.exercises[0].id;
    for (let i = 0; i < 3; i++) workout = addSet(workout, entryId, last.exercises[0].sets);
    expect(workout.exercises[0].sets.map((set) => set.weightKg)).toEqual([60, 65, 65]);
  });

  it('markiert nachträglich ergänzte Sätze als absolviert', () => {
    const workout = addExercise(emptyWorkout('completed'), bench);
    expect(addSet(workout, workout.exercises[0].id).exercises[0].sets[0].completed).toBe(true);
  });

  it('zählt nur vollständige, abgehakte Sätze', () => {
    let workout = addExercise(emptyWorkout(), bench);
    const entryId = workout.exercises[0].id;
    workout = addSet(addSet(workout, entryId), entryId);
    workout = updateSet(workout, entryId, workout.exercises[0].sets[0].id, { weightKg: 60, reps: 10, completed: true });
    workout = updateSet(workout, entryId, workout.exercises[0].sets[1].id, { weightKg: 60, completed: true });
    expect(countPerformedSets(workout)).toBe(1);
    expect(countOpenSets(workout)).toBe(1);
  });
});

describe('newId', () => {
  it('erzeugt eindeutige IDs', () => {
    expect(new Set(Array.from({ length: 1000 }, newId)).size).toBe(1000);
  });
});
