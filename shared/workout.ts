import type { Exercise, ExerciseType, Workout, WorkoutExercise, WorkoutSet } from './types.ts';

// crypto.randomUUID fehlt im Browser, sobald die App über http://<pi> statt localhost läuft.
export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Hat der Satz die Werte, die für diese Übungsart nötig sind? */
export const isSetFilled = (set: WorkoutSet, type: ExerciseType): boolean => {
  if (type === 'cardio') return (set.durationSeconds ?? 0) > 0;
  if (type === 'strength' && set.weightKg === null) return false;
  return (set.reps ?? 0) > 0;
};

export const getPerformedSets = (exercise: WorkoutExercise): WorkoutSet[] =>
  exercise.sets.filter((set) => set.completed && isSetFilled(set, exercise.type));

export const getPerformedExercises = (workout: Workout): WorkoutExercise[] =>
  workout.exercises.filter((exercise) => getPerformedSets(exercise).length > 0);

export const countPerformedSets = (workout: Workout): number =>
  workout.exercises.reduce((sum, exercise) => sum + getPerformedSets(exercise).length, 0);

/** Sätze, die beim Abschluss nicht zählen würden. */
export const countOpenSets = (workout: Workout): number =>
  workout.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0) - countPerformedSets(workout);

export const addExercise = (workout: Workout, exercise: Exercise): Workout => {
  if (workout.exercises.some((entry) => entry.exerciseId === exercise.id)) return workout;
  const entry: WorkoutExercise = {
    id: newId(),
    exerciseId: exercise.id,
    name: exercise.name,
    type: exercise.type,
    image: exercise.image,
    sets: [],
  };
  return { ...workout, exercises: [...workout.exercises, entry] };
};

export const removeExercise = (workout: Workout, entryId: string): Workout => ({
  ...workout,
  exercises: workout.exercises.filter((entry) => entry.id !== entryId),
});

const updateExercise = (
  workout: Workout,
  entryId: string,
  update: (entry: WorkoutExercise) => WorkoutExercise
): Workout => ({
  ...workout,
  exercises: workout.exercises.map((entry) => (entry.id === entryId ? update(entry) : entry)),
});

const EMPTY_SET: Omit<WorkoutSet, 'id'> = {
  setType: 'normal',
  weightKg: null,
  reps: null,
  durationSeconds: null,
  distanceKm: null,
  completed: false,
  notes: '',
};

/** Neuer Satz mit den Werten des vorherigen Satzes, sonst denen des letzten Trainings. */
export const addSet = (workout: Workout, entryId: string, lastSession: WorkoutSet[] = []): Workout =>
  updateExercise(workout, entryId, (entry) => {
    const template = lastSession[entry.sets.length] ?? entry.sets.at(-1) ?? EMPTY_SET;
    const set: WorkoutSet = {
      ...template,
      id: newId(),
      notes: '',
      // Beim nachträglichen Bearbeiten ist der Satz bereits absolviert.
      completed: workout.status === 'completed',
    };
    return { ...entry, sets: [...entry.sets, set] };
  });

export const updateSet = (
  workout: Workout,
  entryId: string,
  setId: string,
  patch: Partial<Omit<WorkoutSet, 'id'>>
): Workout =>
  updateExercise(workout, entryId, (entry) => ({
    ...entry,
    sets: entry.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
  }));

export const removeSet = (workout: Workout, entryId: string, setId: string): Workout =>
  updateExercise(workout, entryId, (entry) => ({
    ...entry,
    sets: entry.sets.filter((set) => set.id !== setId),
  }));
