// Lesen und Schreiben ganzer Workouts. Die Regeln dazu stehen in workouts.ts.
import type { DatabaseSync } from 'node:sqlite';
import type { ExerciseType, SetType, Workout, WorkoutExercise, WorkoutSet, WorkoutStatus } from '../../../shared/types.ts';

interface WorkoutRow {
  id: string;
  title: string;
  status: WorkoutStatus;
  started_at: string;
  ended_at: string | null;
  active_seconds: number;
  running_since: string | null;
  weekly_goal: number | null;
  revision: string;
}

interface EntryRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  name: string;
  type: ExerciseType;
  image: string;
}

interface SetRow {
  id: string;
  workout_exercise_id: string;
  set_type: SetType;
  weight_kg: number | null;
  reps: number | null;
  duration_seconds: number | null;
  distance_km: number | null;
  completed: number;
  notes: string;
}

/** Mehr als ein Tag bedeutet, dass jemand vergessen hat, das Training zu beenden. */
export const MAX_ACTIVE_SECONDS = 24 * 3600;

export const secondsBetween = (from: string, to: string): number =>
  Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));

const toSet = (row: SetRow): WorkoutSet => ({
  id: row.id,
  setType: row.set_type,
  weightKg: row.weight_kg,
  reps: row.reps,
  durationSeconds: row.duration_seconds,
  distanceKm: row.distance_km,
  completed: row.completed === 1,
  notes: row.notes,
});

/** Alle Workouts eines Benutzers, das neueste zuerst. */
export const loadWorkouts = (db: DatabaseSync, userId: string): Workout[] => {
  const workouts = db
    .prepare('SELECT * FROM workouts WHERE user_id = ? ORDER BY started_at DESC, id')
    .all(userId) as unknown as WorkoutRow[];
  const entries = db
    .prepare(
      `SELECT entry.id, entry.workout_id, entry.exercise_id, exercises.name, exercises.type, exercises.image
       FROM workout_exercises entry
       JOIN exercises ON exercises.id = entry.exercise_id
       JOIN workouts ON workouts.id = entry.workout_id
       WHERE workouts.user_id = ? ORDER BY entry.position`
    )
    .all(userId) as unknown as EntryRow[];
  const sets = db
    .prepare(
      `SELECT workout_sets.* FROM workout_sets
       JOIN workout_exercises entry ON entry.id = workout_sets.workout_exercise_id
       JOIN workouts ON workouts.id = entry.workout_id
       WHERE workouts.user_id = ? ORDER BY workout_sets.position`
    )
    .all(userId) as unknown as SetRow[];

  const setsByEntry = Map.groupBy(sets, (set) => set.workout_exercise_id);
  const entriesByWorkout = Map.groupBy(entries, (entry) => entry.workout_id);
  const now = new Date().toISOString();

  return workouts.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    activeSeconds: Math.min(
      MAX_ACTIVE_SECONDS,
      row.active_seconds + (row.running_since ? secondsBetween(row.running_since, now) : 0)
    ),
    weeklyGoal: row.weekly_goal,
    revision: row.revision,
    exercises: (entriesByWorkout.get(row.id) ?? []).map((entry) => ({
      id: entry.id,
      exerciseId: entry.exercise_id,
      name: entry.name,
      type: entry.type,
      image: entry.image,
      sets: (setsByEntry.get(entry.id) ?? []).map(toSet),
    })),
  }));
};

export type EntryInput = Pick<WorkoutExercise, 'id' | 'exerciseId' | 'sets'>;

/** Ersetzt sämtliche Übungen und Sätze eines Workouts. Muss in einer Transaktion laufen. */
export const replaceExercises = (db: DatabaseSync, workoutId: string, entries: EntryInput[]): void => {
  db.prepare('DELETE FROM workout_exercises WHERE workout_id = ?').run(workoutId);
  const insertEntry = db.prepare(
    'INSERT INTO workout_exercises (id, workout_id, exercise_id, position) VALUES (?, ?, ?, ?)'
  );
  const insertSet = db.prepare(
    `INSERT INTO workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps, duration_seconds, distance_km, completed, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  entries.forEach((entry, entryPosition) => {
    insertEntry.run(entry.id, workoutId, entry.exerciseId, entryPosition);
    entry.sets.forEach((set, setPosition) =>
      insertSet.run(
        set.id, entry.id, setPosition, set.setType, set.weightKg, set.reps, set.durationSeconds, set.distanceKm, Number(set.completed), set.notes
      )
    );
  });
};
